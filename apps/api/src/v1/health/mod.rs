use crate::models::api::ApiState;
use axum::{Router, http::StatusCode, routing::get};

pub fn health_routes() -> Router<ApiState> {
    Router::new().route("/", get(health))
}

pub async fn health() -> StatusCode {
    StatusCode::OK
}
