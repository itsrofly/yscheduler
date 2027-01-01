use crate::models::api::V1State;

use axum::{
    Json, Router,
    extract::{Path as RoutePath, State},
    http::StatusCode,
    routing::{delete, post},
};

use shared::models::{
    event::{Event, QueuedData},
    message::{Message, MessageId},
};
use validator::Validate;

pub fn messages_routes() -> Router<V1State> {
    Router::new()
        .route("/", post(create_message))
        .route("/{id}", delete(cancel_message))
}

#[cfg_attr(feature = "profiling", hotpath::measure)]
pub async fn create_message(
    State(state): State<V1State>,
    Json(request): Json<Message>,
) -> Result<(StatusCode, Json<MessageId>), (StatusCode, String)> {
    let message = request;

    message
        .validate()
        .map_err(|error| (StatusCode::BAD_REQUEST, error.to_string()))?;

    // Create message, must expire by default
    let message_id = state
        .database
        .insert_message(message.clone())
        .await
        .map(|id| id)
        .map_err(|error| {
            eprintln!("Internal Server Error: {error:#}");
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                "An internal error occurred.".to_string(),
            )
        })?;

    // Create job
    let queue_name = state
        .workers
        .create_job(&message_id, message)
        .await
        .map(|queue_name| queue_name)
        .map_err(|error| {
            eprintln!("Internal Server Error: {error:#}");
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                "An internal error occurred.".to_string(),
            )
        })?;

    // Insert event
    state
        .database
        .insert_event(&message_id, Event::Queued(QueuedData { queue_name }))
        .await
        .map(|id| id)
        .map_err(|error| {
            eprintln!("Internal Server Error: {error:#}");
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                "An internal error occurred.".to_string(),
            )
        })?;

    Ok((StatusCode::CREATED, Json(MessageId { id: message_id })))
}

#[cfg_attr(feature = "profiling", hotpath::measure)]
pub async fn cancel_message(
    State(state): State<V1State>,
    RoutePath(id): RoutePath<String>,
) -> Result<StatusCode, (StatusCode, String)> {
    if id.len() != 24 || !id.bytes().all(|byte| byte.is_ascii_hexdigit()) {
        return Err((StatusCode::BAD_REQUEST, "Invalid message ID".to_string()));
    }

    // Get latest event event, must be queued
    let Some(latest_event) = state
        .database
        .find_latest_event(&id, Some("queued"))
        .await
        .map(|e| e)
        .map_err(|error| {
            eprintln!("Internal Server Error: {error:#}");
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                "An internal error occurred.".to_string(),
            )
        })?
    else {
        return Err((StatusCode::NOT_FOUND, "Message not found".to_string()));
    };

    // Get event data
    let Event::Queued(data) = latest_event.event else {
        return Err((StatusCode::NOT_FOUND, "Message data not found".to_string()));
    };

    // Cancel job
    let result = state
        .workers
        .cancel_job(&id, &data.queue_name)
        .await
        .map(|r| r)
        .map_err(|error| {
            eprintln!("Internal Server Error: {error:#}");
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                "An internal error occurred.".to_string(),
            )
        })?;

    if result {
        state
            .database
            .insert_event(&id, Event::Canceled)
            .await
            .map(|id| id)
            .map_err(|error| {
                eprintln!("Internal Server Error: {error:#}");
                (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    "An internal error occurred.".to_string(),
                )
            })?;
    }

    Ok(StatusCode::NO_CONTENT)
}
