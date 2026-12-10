use crate::models::api::ApiState;
use axum::{Json, extract::State, http::StatusCode};
use serde_json::Value;

pub async fn jwks(State(state): State<ApiState>) -> Result<Json<Value>, StatusCode> {
    let key: Value = serde_json::from_str(&state.engine.signing_public_jwt()).map_err(|error| {
        eprintln!("Failed to parse public signing key: {error}");
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(serde_json::json!({ "keys": [key] })))
}
