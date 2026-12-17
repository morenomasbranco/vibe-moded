//! The encoder one chunk at a time, with the caches a cache-aware FastConformer keeps.
//!
//! Each layer's attention sees its own chunk and the 56 frames before it (`chunk_mask(_, 56, 13)`)
//! and its depthwise convolution is causal over 9 frames. So per layer a stream keeps the
//! attention input of the last 56 frames and the gated convolution input of the last 8: with
//! them, encoding a chunk alone gives the frames that encoding the whole recording would.

use crate::encoder::positional_embedding;
use crate::ops::{attention_kv, conv_module_with, layer_norm, macaron, Context, Tensor};
use crate::runtime::Graph;
use crate::{sys, Error, Model, Result};

/// Frames of left context each attention layer sees.
pub(crate) const ATTENTION_CACHE: usize = 56;
/// Frames of left context each causal depthwise convolution sees (kernel 9).
pub(crate) const CONV_KERNEL: usize = 9;
pub(crate) const CONV_CACHE: usize = CONV_KERNEL - 1;

/// What the encoder remembers between chunks.
#[derive(Debug, Clone, PartialEq)]
pub struct EncoderCache {
    /// Per layer: the normalised attention input of the last frames, `[dimension, 56]`.
    attention: Vec<Vec<f32>>,
    /// Per layer: the gated convolution input of the last frames, `[8, dimension]` (time first).
    conv: Vec<Vec<f32>>,
    /// How many of the attention cache's frames are real audio (the rest is the start).
    valid: usize,
}

impl EncoderCache {
    pub fn new(model: &Model) -> Self {
        let layers = model.info().encoder_layers as usize;
        let dimension = model.info().encoder_dimension as usize;
        Self {
            attention: vec![vec![0.0; dimension * ATTENTION_CACHE]; layers],
            conv: vec![vec![0.0; dimension * CONV_CACHE]; layers],
            valid: 0,
        }
    }
}

/// `[keys, queries]` additive mask: the cache frames that are not real audio yet are hidden.
pub(crate) fn step_mask(valid: usize, queries: usize) -> Vec<f32> {
    let keys = ATTENTION_CACHE + queries;
    let hidden = ATTENTION_CACHE - valid.min(ATTENTION_CACHE);
    let mut mask = vec![0.0f32; keys * queries];
    for query in 0..queries {
        for key in 0..hidden {
            mask[query * keys + key] = f32::NEG_INFINITY;
        }
    }
    mask
}

struct LayerIo {
    attention_in: Tensor,
    conv_in: Tensor,
    attention_out: Tensor,
    conv_out: Tensor,
}

unsafe fn weight(model: &Model, name: &str) -> Tensor {
    model.tensor(name).expect("validated tensor catalog")
}

/// The last `count` frames along dimension `axis` (1: frames are columns, 0: frames are rows).
unsafe fn tail(ctx: Context, x: Tensor, count: i64, axis: usize) -> Tensor {
    let ne = (*x).ne;
    let view = if axis == 1 {
        sys::ggml_view_3d(
            ctx,
            x,
            ne[0],
            count,
            ne[2],
            (*x).nb[1],
            (*x).nb[2],
            (ne[1] - count) as usize * (*x).nb[1],
        )
    } else {
        sys::ggml_view_3d(
            ctx,
            x,
            count,
            ne[1],
            ne[2],
            (*x).nb[1],
            (*x).nb[2],
            (ne[0] - count) as usize * (*x).nb[0],
        )
    };
    sys::ggml_cont(ctx, view)
}

#[allow(clippy::too_many_arguments)]
unsafe fn block(
    ctx: Context,
    model: &Model,
    mut x: Tensor,
    pos: Tensor,
    mask: Tensor,
    layer: i32,
    promote_pointwise: bool,
) -> (Tensor, LayerIo) {
    let n = |suffix: &str| format!("enc.blocks.{layer}.{suffix}");
    let w = |suffix: &str| weight(model, &n(suffix));
    let dimension = model.info().encoder_dimension as i64;
    let null = std::ptr::null_mut();
    let f32_type = sys::ggml_type_GGML_TYPE_F32;
    let attention_in = sys::ggml_new_tensor_3d(ctx, f32_type, dimension, ATTENTION_CACHE as i64, 1);
    let conv_in = sys::ggml_new_tensor_3d(ctx, f32_type, CONV_CACHE as i64, dimension, 1);
    x = macaron(
        ctx,
        x,
        w("norm_ff1.weight"),
        w("norm_ff1.bias"),
        w("ff1.linear1.weight"),
        null,
        w("ff1.linear2.weight"),
        null,
    );
    let norm = layer_norm(ctx, x, w("norm_attn.weight"), w("norm_attn.bias"));
    let keys = sys::ggml_concat(ctx, attention_in, norm, 1);
    let attention = attention_kv(
        ctx,
        norm,
        keys,
        pos,
        mask,
        w("attn.linear_q.weight"),
        w("attn.linear_k.weight"),
        w("attn.linear_v.weight"),
        w("attn.linear_out.weight"),
        w("attn.linear_pos.weight"),
        w("attn.pos_bias_u"),
        w("attn.pos_bias_v"),
        dimension,
        model.info().encoder_heads as i64,
    );
    let attention_out = tail(ctx, keys, ATTENTION_CACHE as i64, 1);
    x = sys::ggml_add(ctx, x, attention);
    let norm = layer_norm(ctx, x, w("norm_conv.weight"), w("norm_conv.bias"));
    let (conv, padded) = conv_module_with(
        ctx,
        norm,
        conv_in,
        w("conv.pointwise1.weight"),
        w("conv.depthwise.weight"),
        w("conv.bn.weight"),
        w("conv.bn.bias"),
        w("conv.pointwise2.weight"),
        dimension,
        CONV_KERNEL as i64,
        promote_pointwise,
    );
    let padded = sys::ggml_reshape_3d(ctx, padded, (*padded).ne[0], (*padded).ne[1], (*padded).ne[2]);
    let conv_out = tail(ctx, padded, CONV_CACHE as i64, 0);
    x = sys::ggml_add(ctx, x, conv);
    x = macaron(
        ctx,
        x,
        w("norm_ff2.weight"),
        w("norm_ff2.bias"),
        w("ff2.linear1.weight"),
        null,
        w("ff2.linear2.weight"),
        null,
    );
    let x = layer_norm(ctx, x, w("norm_out.weight"), w("norm_out.bias"));
    (
        x,
        LayerIo {
            attention_in,
            conv_in,
            attention_out,
            conv_out,
        },
    )
}

impl Model {
    /// Encode `frames` pre-encoded frames (`[dimension, frames]`) that follow what `cache`
    /// remembers. Returns the encoder output (`[dimension, frames]`) and, if `keep`, the cache
    /// to give the next frames.
    pub(crate) fn encode_step(
        &self,
        pre: &[f32],
        frames: usize,
        cache: &EncoderCache,
        prompt_id: usize,
        keep: bool,
    ) -> Result<(Vec<f32>, Option<EncoderCache>)> {
        let dimension = self.info().encoder_dimension as usize;
        if frames == 0 || pre.len() != dimension * frames {
            return Err(Error::Ggml("encoder step input shape"));
        }
        if prompt_id >= self.info().prompt_count as usize {
            return Err(Error::Ggml("prompt id out of range"));
        }
        let keys = ATTENTION_CACHE + frames;
        unsafe {
            let runtime = crate::runtime::accelerated_runtime(self.device_backend())?;
            let mut graph = Graph::new()?;
            let ctx = graph.ctx;
            let f32_type = sys::ggml_type_GGML_TYPE_F32;
            let input = sys::ggml_new_tensor_3d(ctx, f32_type, dimension as i64, frames as i64, 1);
            let position = sys::ggml_new_tensor_2d(ctx, f32_type, dimension as i64, 2 * keys as i64 - 1);
            let mask = sys::ggml_new_tensor_4d(ctx, f32_type, keys as i64, frames as i64, 1, 1);
            let mut x = input;
            let mut layers = Vec::new();
            for layer in 0..self.info().encoder_layers {
                let (next, io) = block(ctx, self, x, position, mask, layer, self.device_backend().is_none());
                x = next;
                layers.push(io);
            }
            let prompts = self.info().prompt_count as i64;
            let prompt = sys::ggml_new_tensor_4d(ctx, f32_type, prompts, frames as i64, 1, 1);
            let joined = sys::ggml_concat(ctx, x, prompt, 0);
            let mut h = sys::ggml_mul_mat(ctx, weight(self, "prompt.mlp.0.weight"), joined);
            h = sys::ggml_relu(ctx, sys::ggml_add(ctx, h, weight(self, "prompt.mlp.0.bias")));
            let output = sys::ggml_add(
                ctx,
                sys::ggml_mul_mat(ctx, weight(self, "prompt.mlp.2.weight"), h),
                weight(self, "prompt.mlp.2.bias"),
            );
            graph.output(output);
            if keep {
                for io in &layers {
                    graph.output(io.attention_out);
                    graph.output(io.conv_out);
                }
            }
            let positions = positional_embedding(dimension, keys);
            let mask_values = step_mask(cache.valid, frames);
            let mut prompt_values = vec![0.0f32; prompts as usize * frames];
            for t in 0..frames {
                prompt_values[t * prompts as usize + prompt_id] = 1.0;
            }
            let mut inputs: Vec<(Tensor, &[f32])> = vec![
                (input, pre),
                (position, &positions),
                (mask, &mask_values),
                (prompt, &prompt_values),
            ];
            for (io, (attention, conv)) in layers.iter().zip(cache.attention.iter().zip(cache.conv.iter())) {
                inputs.push((io.attention_in, attention));
                inputs.push((io.conv_in, conv));
            }
            runtime.execute(&mut graph, &inputs)?;
            let out_dimension = (*output).ne[0] as usize;
            let mut encoded = vec![0.0f32; out_dimension * frames];
            sys::ggml_backend_tensor_get(output, encoded.as_mut_ptr().cast(), 0, encoded.len() * 4);
            let next = keep.then(|| {
                let mut next = cache.clone();
                for (layer, io) in layers.iter().enumerate() {
                    let attention = &mut next.attention[layer];
                    sys::ggml_backend_tensor_get(io.attention_out, attention.as_mut_ptr().cast(), 0, attention.len() * 4);
                    let conv = &mut next.conv[layer];
                    sys::ggml_backend_tensor_get(io.conv_out, conv.as_mut_ptr().cast(), 0, conv.len() * 4);
                }
                next.valid = (cache.valid + frames).min(ATTENTION_CACHE);
                next
            });
            Ok((encoded, next))
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_start_hides_the_empty_cache() {
        let mask = step_mask(0, 2);
        let keys = ATTENTION_CACHE + 2;
        assert!(mask[..ATTENTION_CACHE].iter().all(|value| value.is_infinite()));
        assert!(mask[ATTENTION_CACHE..keys].iter().all(|value| *value == 0.0));
        assert!(mask[keys..keys + ATTENTION_CACHE].iter().all(|value| value.is_infinite()));
    }

    #[test]
    fn a_partly_filled_cache_shows_its_newest_frames() {
        let mask = step_mask(14, 1);
        let open = mask.iter().filter(|value| **value == 0.0).count();
        assert_eq!(open, 14 + 1);
        assert_eq!(mask[ATTENTION_CACHE - 14], 0.0);
        assert!(mask[ATTENTION_CACHE - 15].is_infinite());
    }

    #[test]
    fn a_full_cache_hides_nothing() {
        assert!(step_mask(56, 14).iter().all(|value| *value == 0.0));
        assert!(step_mask(500, 3).iter().all(|value| *value == 0.0));
    }
}
