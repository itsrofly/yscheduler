use crate::models::{api::ApiState, messages::CreateMessageRequest};

use axum::{
    Json,
    extract::{Path as RoutePath, State},
    http::StatusCode,
};
use engine::models::message::MessageId;
use validator::Validate;

pub async fn create_message(
    State(state): State<ApiState>,
    Json(request): Json<CreateMessageRequest>,
) -> Result<(StatusCode, Json<MessageId>), (StatusCode, String)> {
    let message = request.into_message();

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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn method_is_required() {
        let request = serde_json::from_value::<CreateMessageRequest>(serde_json::json!({
            "url": "https://example.com"
        }));

        assert!(request.is_err());
    }

    #[test]
    fn omitted_retry_and_delay_use_engine_defaults() {
        let request: CreateMessageRequest = serde_json::from_value(serde_json::json!({
            "url": "https://example.com",
            "method": "GET"
        }))
        .unwrap();

        let message = request.into_message();

        assert_eq!(message.retry.attempts, 3);
        assert_eq!(message.retry.delay, 5000);
        assert_eq!(message.retry.strategy.as_deref(), Some("exponential"));
        assert_eq!(message.delay, 0);
    }

    #[test]
    fn supplied_retry_and_delay_are_preserved() {
        let request: CreateMessageRequest = serde_json::from_value(serde_json::json!({
            "url": "https://example.com",
            "method": "GET",
            "retry": {
                "attempts": 5,
                "delay": 1000,
                "strategy": "fixed"
            },
            "delay": 250
        }))
        .unwrap();

        let message = request.into_message();

        assert_eq!(message.retry.attempts, 5);
        assert_eq!(message.retry.delay, 1000);
        assert_eq!(message.retry.strategy.as_deref(), Some("fixed"));
        assert_eq!(message.delay, 250);
    }

    #[test]
    fn flow_concurrency_cannot_be_set_by_request() {
        let request = serde_json::from_value::<CreateMessageRequest>(serde_json::json!({
            "url": "https://example.com",
            "method": "GET",
            "flowControl": {
                "key": "orders",
                "rate": 10,
                "period": 1000,
                "concurrency": 2
            }
        }));

        assert!(request.is_err());
    }
}
