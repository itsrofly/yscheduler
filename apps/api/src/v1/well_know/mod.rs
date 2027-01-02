use crate::models::api::V1State;
use axum::{Json, Router, extract::State, http::StatusCode, routing::get};
use serde_json::Value;

pub fn wellk_now_routes() -> Router<V1State> {
    Router::new().route("/jwks.json", get(jwks))
}

pub async fn jwks(State(state): State<V1State>) -> Result<Json<Value>, StatusCode> {
    let key: Value = serde_json::from_str(&state.signing.public_jwt()).map_err(|error| {
        eprintln!("Failed to parse public signing key: {error}");
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(serde_json::json!({ "keys": [key] })))
}
