use crate::models::api::V1State;
use axum::{Router, http::StatusCode, routing::get};

pub fn health_routes() -> Router<V1State> {
    Router::new().route("/", get(health))
}

pub async fn health() -> StatusCode {
    StatusCode::OK
}
