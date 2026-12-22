use std::sync::Arc;

use axum::body::Bytes;
use axum::extract::{Path, State};
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use axum::Json;

use crate::server::error;
use crate::server::realtime::{samples, Realtime, RealtimeCreateRequest, RealtimeCreateResponse, RealtimeUpdate, Session};

fn not_found(id: &str) -> Response {
    error(StatusCode::NOT_FOUND, "not_found", &format!("no realtime session {id}"))
}

fn failed(err: anyhow::Error) -> Response {
    let message = format!("{err:#}");
    tracing::error!("realtime transcription failed: {message}");
    error(StatusCode::INTERNAL_SERVER_ERROR, "internal_error", &message)
}

#[utoipa::path(
    post,
    path = "/v1/realtime",
    request_body = RealtimeCreateRequest,
    responses(
        (status = 200, description = "Session opened", body = RealtimeCreateResponse),
        (status = 400, description = "Not a Nemotron streaming model, or a language it lacks", body = crate::server::ErrorResponse),
        (status = 500, description = "Load failed", body = crate::server::ErrorResponse)
    )
)]
pub(in crate::server) async fn create(
    State(realtime): State<Arc<Realtime>>,
    Json(request): Json<RealtimeCreateRequest>,
) -> Response {
    if request.model_path.trim().is_empty() {
        return error(StatusCode::BAD_REQUEST, "invalid_request", "model_path is required");
    }
    let result = tokio::task::spawn_blocking(move || realtime.create(&request)).await;
    match result {
        Ok(Ok(session_id)) => (StatusCode::OK, Json(RealtimeCreateResponse { session_id })).into_response(),
        Ok(Err(err)) => {
            let message = format!("{err:#}");
            tracing::error!("realtime session failed to start: {message}");
            let code = if message.contains("unsupported transcription language") {
                "unsupported_language"
            } else if message.contains("Nemotron streaming model") || message.contains("GGUF") {
                "unsupported_model"
            } else {
                return error(StatusCode::INTERNAL_SERVER_ERROR, "load_failed", &message);
            };
            error(StatusCode::BAD_REQUEST, code, &message)
        }
        Err(err) => failed(err.into()),
    }
}

async fn run(
    realtime: &Realtime,
    id: &str,
    work: impl FnOnce(&mut Session) -> anyhow::Result<RealtimeUpdate> + Send + 'static,
) -> Response {
    let Some(session) = realtime.session(id) else {
        return not_found(id);
    };
    let result = tokio::task::spawn_blocking(move || {
        let mut session = session.lock().map_err(|_| anyhow::anyhow!("session lock poisoned"))?;
        work(&mut session)
    })
    .await;
    match result {
        Ok(Ok(update)) => (StatusCode::OK, Json(update)).into_response(),
        Ok(Err(err)) => failed(err),
        Err(err) => failed(err.into()),
    }
}

#[utoipa::path(
    post,
    path = "/v1/realtime/{id}/audio",
    params(("id" = String, Path, description = "Session id")),
    request_body(content = Vec<u8>, content_type = "application/octet-stream", description = "16 kHz mono little-endian f32 samples"),
    responses(
        (status = 200, description = "New final sentences and the current volatile text", body = RealtimeUpdate),
        (status = 400, description = "Not f32 samples, or too long", body = crate::server::ErrorResponse),
        (status = 404, description = "No such session", body = crate::server::ErrorResponse)
    )
)]
pub(in crate::server) async fn audio(State(realtime): State<Arc<Realtime>>, Path(id): Path<String>, body: Bytes) -> Response {
    let audio = match samples(&body) {
        Ok(audio) => audio,
        Err(err) => return error(StatusCode::BAD_REQUEST, "invalid_request", &format!("{err:#}")),
    };
    run(&realtime, &id, move |session| session.push(&audio)).await
}

#[utoipa::path(
    post,
    path = "/v1/realtime/{id}/finish",
    params(("id" = String, Path, description = "Session id")),
    responses(
        (status = 200, description = "Everything heard, as final sentences; the session is closed", body = RealtimeUpdate),
        (status = 404, description = "No such session", body = crate::server::ErrorResponse)
    )
)]
pub(in crate::server) async fn finish(State(realtime): State<Arc<Realtime>>, Path(id): Path<String>) -> Response {
    let response = run(&realtime, &id, |session| session.finish()).await;
    realtime.remove(&id);
    response
}

#[utoipa::path(
    delete,
    path = "/v1/realtime/{id}",
    params(("id" = String, Path, description = "Session id")),
    responses(
        (status = 204, description = "Session closed"),
        (status = 404, description = "No such session", body = crate::server::ErrorResponse)
    )
)]
pub(in crate::server) async fn close(State(realtime): State<Arc<Realtime>>, Path(id): Path<String>) -> Response {
    if realtime.remove(&id) {
        StatusCode::NO_CONTENT.into_response()
    } else {
        not_found(&id)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn state() -> State<Arc<Realtime>> {
        State(Arc::new(Realtime::default()))
    }

    #[tokio::test]
    async fn audio_for_an_unknown_session_is_not_found() {
        let response = audio(state(), Path("rt-9".into()), Bytes::from(vec![0u8; 8])).await;
        assert_eq!(response.status(), StatusCode::NOT_FOUND);
    }

    #[tokio::test]
    async fn audio_that_is_not_f32_is_refused() {
        let response = audio(state(), Path("rt-9".into()), Bytes::from(vec![0u8; 7])).await;
        assert_eq!(response.status(), StatusCode::BAD_REQUEST);
    }

    #[tokio::test]
    async fn finish_and_close_of_an_unknown_session_are_not_found() {
        assert_eq!(finish(state(), Path("rt-9".into())).await.status(), StatusCode::NOT_FOUND);
        assert_eq!(close(state(), Path("rt-9".into())).await.status(), StatusCode::NOT_FOUND);
    }

    #[tokio::test]
    async fn a_model_that_is_not_nemotron_is_refused() {
        let file = tempfile::NamedTempFile::new().unwrap();
        std::fs::write(file.path(), b"lmgg not a gguf").unwrap();
        let request = RealtimeCreateRequest {
            model_path: file.path().to_string_lossy().into_owned(),
            language: "pt".into(),
            no_gpu: Some(true),
            gpu_device: None,
        };
        let response = create(state(), Json(request)).await;
        assert_eq!(response.status(), StatusCode::BAD_REQUEST);
    }

    #[tokio::test]
    async fn a_missing_model_path_is_refused() {
        let request = RealtimeCreateRequest {
            model_path: " ".into(),
            language: "pt".into(),
            no_gpu: None,
            gpu_device: None,
        };
        assert_eq!(create(state(), Json(request)).await.status(), StatusCode::BAD_REQUEST);
    }
}
