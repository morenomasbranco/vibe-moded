use crate::model::Model;
use crate::runtime::{CpuRuntime, Graph};
use crate::{sys, Error, Result};

#[derive(Debug, Clone, PartialEq)]
pub struct Token {
    pub id: u32,
    pub frame: usize,
}

struct StepGraph {
    graph: Graph,
    embedding: *mut sys::ggml_tensor,
    encoder: *mut sys::ggml_tensor,
    prev_h: Vec<*mut sys::ggml_tensor>,
    prev_c: Vec<*mut sys::ggml_tensor>,
    next_h: Vec<*mut sys::ggml_tensor>,
    next_c: Vec<*mut sys::ggml_tensor>,
    logits: *mut sys::ggml_tensor,
}

struct EmbeddingGraph {
    graph: Graph,
    id: *mut sys::ggml_tensor,
    output: *mut sys::ggml_tensor,
}

impl EmbeddingGraph {
    unsafe fn new(model: &Model) -> Result<Self> {
        let mut graph = Graph::new()?;
        let id = sys::ggml_new_tensor_1d(graph.ctx, sys::ggml_type_GGML_TYPE_F32, 1);
        let id_i32 = sys::ggml_cast(graph.ctx, id, sys::ggml_type_GGML_TYPE_I32);
        let output = sys::ggml_get_rows(graph.ctx, model.cpu_tensor("pred.embed.weight").unwrap(), id_i32);
        graph.output(output);
        Ok(Self { graph, id, output })
    }

    unsafe fn lookup(&mut self, runtime: &CpuRuntime, token: u32, hidden: usize) -> Result<Vec<f32>> {
        runtime.execute(&mut self.graph, &[(self.id, &[token as f32])])?;
        let mut result = vec![0.0f32; hidden];
        sys::ggml_backend_tensor_get(self.output, result.as_mut_ptr().cast(), 0, result.len() * 4);
        Ok(result)
    }
}

impl StepGraph {
    unsafe fn new(model: &Model) -> Result<Self> {
        let mut graph = Graph::new()?;
        let hidden = model.info().predictor_hidden as i64;
        let layers = model.info().predictor_layers as usize;
        let embedding = sys::ggml_new_tensor_1d(graph.ctx, sys::ggml_type_GGML_TYPE_F32, hidden);
        let encoder = sys::ggml_new_tensor_1d(graph.ctx, sys::ggml_type_GGML_TYPE_F32, model.info().encoder_dimension as i64);
        let mut prev_h = Vec::new();
        let mut prev_c = Vec::new();
        let mut next_h = Vec::new();
        let mut next_c = Vec::new();
        let mut input = embedding;
        for layer in 0..layers {
            let h = sys::ggml_new_tensor_1d(graph.ctx, sys::ggml_type_GGML_TYPE_F32, hidden);
            let c = sys::ggml_new_tensor_1d(graph.ctx, sys::ggml_type_GGML_TYPE_F32, hidden);
            prev_h.push(h);
            prev_c.push(c);
            let wx = model.cpu_tensor(&format!("pred.lstm.{layer}.Wx")).unwrap();
            let wh = model.cpu_tensor(&format!("pred.lstm.{layer}.Wh")).unwrap();
            let bias = model.cpu_tensor(&format!("pred.lstm.{layer}.bias")).unwrap();
            let gates = sys::ggml_add(
                graph.ctx,
                sys::ggml_add(
                    graph.ctx,
                    sys::ggml_mul_mat(graph.ctx, wx, input),
                    sys::ggml_mul_mat(graph.ctx, wh, h),
                ),
                bias,
            );
            let part = |index: usize| {
                sys::ggml_view_1d(
                    graph.ctx,
                    gates,
                    hidden,
                    index * hidden as usize * sys::ggml_element_size(gates),
                )
            };
            let i = sys::ggml_sigmoid(graph.ctx, part(0));
            let f = sys::ggml_sigmoid(graph.ctx, part(1));
            let g = sys::ggml_tanh(graph.ctx, part(2));
            let o = sys::ggml_sigmoid(graph.ctx, part(3));
            let nc = sys::ggml_add(graph.ctx, sys::ggml_mul(graph.ctx, f, c), sys::ggml_mul(graph.ctx, i, g));
            let nh = sys::ggml_mul(graph.ctx, o, sys::ggml_tanh(graph.ctx, nc));
            graph.output(nh);
            graph.output(nc);
            next_h.push(nh);
            next_c.push(nc);
            input = nh;
        }
        let enc = sys::ggml_add(
            graph.ctx,
            sys::ggml_mul_mat(graph.ctx, model.cpu_tensor("joint.enc.weight").unwrap(), encoder),
            model.cpu_tensor("joint.enc.bias").unwrap(),
        );
        let pred = sys::ggml_add(
            graph.ctx,
            sys::ggml_mul_mat(graph.ctx, model.cpu_tensor("joint.pred.weight").unwrap(), input),
            model.cpu_tensor("joint.pred.bias").unwrap(),
        );
        let joined = sys::ggml_relu(graph.ctx, sys::ggml_add(graph.ctx, enc, pred));
        let logits = sys::ggml_add(
            graph.ctx,
            sys::ggml_mul_mat(graph.ctx, model.cpu_tensor("joint.out.weight").unwrap(), joined),
            model.cpu_tensor("joint.out.bias").unwrap(),
        );
        graph.output(logits);
        Ok(Self {
            graph,
            embedding,
            encoder,
            prev_h,
            prev_c,
            next_h,
            next_c,
            logits,
        })
    }
}

/// What the RNN-T predictor remembers between calls: the LSTM state and the
/// embedding of the last emitted token. A stream carries it from one chunk to
/// the next, so decoding a long input chunk by chunk gives the same tokens as
/// decoding it at once.
#[derive(Debug, Clone, PartialEq)]
pub struct DecoderState {
    h: Vec<Vec<f32>>,
    c: Vec<Vec<f32>>,
    embedding: Vec<f32>,
}

impl DecoderState {
    pub fn new(model: &Model) -> Self {
        let hidden = model.info().predictor_hidden as usize;
        let layers = model.info().predictor_layers as usize;
        Self {
            h: vec![vec![0.0; hidden]; layers],
            c: vec![vec![0.0; hidden]; layers],
            embedding: vec![0.0; hidden],
        }
    }
}

/// The greedy RNN-T decoder's graphs and CPU runtime, built once and reused for
/// every call. They point into the model's weights, so a `Decoder` must not
/// outlive the `Model` it was built for.
pub(crate) struct Decoder {
    runtime: CpuRuntime,
    step: StepGraph,
    embedding: EmbeddingGraph,
}

/// Symbols the decoder may emit on one frame before it is forced to move on.
const MAX_SYMBOLS_PER_FRAME: usize = 10;

/// Taken from "nothing was said" at each frame. The model is too quick to say it: shouting, or a
/// voice over music and a crowd, was left out altogether. On a radio commentary of five goals the
/// words around all five came back, and read speech did not get worse (8.5 % of words wrong
/// without, 6.9 % with, over 364 words of FLEURS pt_br).
const BLANK_PENALTY: f32 = 2.0;

/// The token to go on with. Never the unknown one, which would be written as "<unk>".
fn most_likely(logits: &mut [f32], blank: u32, unknown: u32) -> u32 {
    if let Some(blank) = logits.get_mut(blank as usize) {
        *blank -= BLANK_PENALTY;
    }
    if let Some(unknown) = logits.get_mut(unknown as usize) {
        *unknown = f32::NEG_INFINITY;
    }
    logits
        .iter()
        .enumerate()
        .max_by(|a, b| a.1.total_cmp(b.1))
        .map_or(blank, |(token, _)| token as u32)
}

impl Decoder {
    pub(crate) fn new(model: &Model) -> Result<Self> {
        unsafe {
            Ok(Self {
                runtime: CpuRuntime::new()?,
                step: StepGraph::new(model)?,
                embedding: EmbeddingGraph::new(model)?,
            })
        }
    }

    /// Decode `frames` encoder frames starting from `state`, which is left as it
    /// stands after the last frame. Token frames are offset by `frame_offset`.
    pub(crate) fn decode(
        &mut self,
        model: &Model,
        state: &mut DecoderState,
        encoded: &[f32],
        frames: usize,
        frame_offset: usize,
    ) -> Result<Vec<Token>> {
        let dimension = model.info().encoder_dimension as usize;
        if encoded.len() != frames * dimension {
            return Err(Error::Ggml("encoder output shape"));
        }
        let hidden = model.info().predictor_hidden as usize;
        let layers = model.info().predictor_layers as usize;
        let blank = model.tokenizer().blank_id();
        let unknown = model.tokenizer().unknown_id();
        let mut logits = vec![0.0f32; model.info().vocabulary_size as usize];
        let mut output = Vec::new();
        let mut frame = 0;
        let mut symbols = 0;
        let mut iterations = 0;
        let limit = frames * 16 + 1024;
        unsafe {
            while frame < frames && iterations < limit {
                iterations += 1;
                let enc = &encoded[frame * dimension..(frame + 1) * dimension];
                let mut inputs = vec![(self.step.embedding, state.embedding.as_slice()), (self.step.encoder, enc)];
                for layer in 0..layers {
                    inputs.push((self.step.prev_h[layer], state.h[layer].as_slice()));
                    inputs.push((self.step.prev_c[layer], state.c[layer].as_slice()));
                }
                self.runtime.execute(&mut self.step.graph, &inputs)?;
                sys::ggml_backend_tensor_get(self.step.logits, logits.as_mut_ptr().cast(), 0, logits.len() * 4);
                let token = most_likely(&mut logits, blank, unknown);
                if token == blank {
                    frame += 1;
                    symbols = 0;
                } else {
                    for layer in 0..layers {
                        sys::ggml_backend_tensor_get(self.step.next_h[layer], state.h[layer].as_mut_ptr().cast(), 0, hidden * 4);
                        sys::ggml_backend_tensor_get(self.step.next_c[layer], state.c[layer].as_mut_ptr().cast(), 0, hidden * 4);
                    }
                    output.push(Token {
                        id: token,
                        frame: frame + frame_offset,
                    });
                    state.embedding = self.embedding.lookup(&self.runtime, token, hidden)?;
                    symbols += 1;
                    if symbols >= MAX_SYMBOLS_PER_FRAME {
                        frame += 1;
                        symbols = 0;
                    }
                }
            }
        }
        if iterations >= limit {
            return Err(Error::Ggml("RNN-T iteration limit"));
        }
        Ok(output)
    }
}

impl Model {
    pub fn decode(&self, encoded: &[f32], frames: usize) -> Result<Vec<Token>> {
        let mut state = DecoderState::new(self);
        Decoder::new(self)?.decode(self, &mut state, encoded, frames, 0)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_word_nearly_as_likely_as_silence_is_kept() {
        assert_eq!(most_likely(&mut [0.0, 5.0, 6.5], 2, 0), 1);
    }

    #[test]
    fn silence_well_ahead_stays_silence() {
        assert_eq!(most_likely(&mut [0.0, 5.0, 8.0], 2, 0), 2);
    }

    #[test]
    fn the_unknown_token_is_never_chosen() {
        assert_eq!(most_likely(&mut [9.0, 1.0, 2.5], 2, 0), 1);
    }
}
