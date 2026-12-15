use crate::models::api::ApiState;

use axum::{
    Json,
    extract::{Path as RoutePath, State},
    http::StatusCode,
};
use engine::models::message::{Message, MessageId};
use validator::Validate;

pub async fn create_message(
    State(state): State<ApiState>,
    Json(request): Json<Message>,
) -> Result<(StatusCode, Json<MessageId>), (StatusCode, String)> {
    let message = request;

    message
        .validate()
        .map_err(|error| (StatusCode::BAD_REQUEST, error.to_string()))?;

    state
        .engine
        .create_message(message)
        .await
        .map(|id| (StatusCode::CREATED, Json(id)))
        .map_err(|error| {
            eprintln!("Internal Server Error: {error:#}");
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                "An internal error occurred.".to_string(),
            )
        })
}

pub async fn cancel_message(
    State(state): State<ApiState>,
    RoutePath(id): RoutePath<String>,
) -> Result<StatusCode, (StatusCode, String)> {
    if id.len() != 24 || !id.bytes().all(|byte| byte.is_ascii_hexdigit()) {
        return Err((StatusCode::BAD_REQUEST, "Invalid message ID".to_string()));
    }

    match state.engine.cancel_message(MessageId { id }).await {
        Ok(true) => Ok(StatusCode::NO_CONTENT),
        Ok(false) => Err((StatusCode::NOT_FOUND, "Message not found".to_string())),
        Err(error) => {
            eprintln!("Internal Server Error: {error:#}");
            Err((
                StatusCode::INTERNAL_SERVER_ERROR,
                "An internal error occurred.".to_string(),
            ))
        }
    }
}
