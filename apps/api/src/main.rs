mod endpoints;
mod models;
mod utils;

use axum::{
    Router,
    middleware::{self},
    routing::{delete, get, post},
};

use engine::{
    DatabaseConfig, EncryptionConfig, Engine, EngineConfig, EngineOptions, SigningConfig,
    models::retry::Retry,
};
use models::api::ApiState;

use std::{error::Error, sync::Arc};

use tracing::info;

use utils::{
    env::{optional_env, required_env},
    trace::trace_layer,
};

use endpoints::{
    health::health,
    jwks::jwks,
    messages::{cancel_message, create_message},
    middlewares::authorize,
};

#[tokio::main]
async fn main() -> Result<(), Box<dyn Error>> {
    if std::env::var("APP_ENV").as_deref() == Ok("development") {
        dotenvy::dotenv()?;
    }

    let api_token = required_env("API_TOKEN_KEY")?;
    let decryption_keys = optional_env("DECRYPTION_KEYS")?;
    let engine = Engine::new(EngineConfig {
        redis_url: required_env("REDIS_URL")?,
        database_config: DatabaseConfig {
            uri: required_env("MONGODB_URI")?,
            database_name: "scheduler".to_string(),
            encryption_config: EncryptionConfig {
                active_key: required_env("ACTIVE_KEY")?,
                decryption_keys,
            },
            options: None,
        },
        signing_config: SigningConfig {
            key: required_env("JWT_SIGNING_KEY")?,
        },
        options: EngineOptions {
            default_prefix: "scheduler".to_string(),
            default_concurrency: 1,
            default_delay: 0,
            default_retry: Retry {
                attempts: 3,
                delay: 5000,
                strategy: Some("exponential".to_string()),
            },
        },
    })
    .await?;

    let state = ApiState {
        api_token: Arc::from(api_token),
        engine: Arc::new(engine),
    };

    let trace_layer = trace_layer("RUST_LOG");

    let protected_routes = Router::new()
        .route("/api/v1/messages", post(create_message))
        .route("/api/v1/messages/{id}", delete(cancel_message))
        .route_layer(middleware::from_fn_with_state(state.clone(), authorize));

    let app = Router::new()
        .route("/api/v1/health", get(health))
        .route("/api/v1/.well-known/jwks.json", get(jwks))
        .merge(protected_routes)
        .layer(trace_layer)
        .with_state(state.clone());

    let listener = tokio::net::TcpListener::bind("0.0.0.0:3000").await?;
    info!("Server is running at http://0.0.0.0:3000");
    let serve_result = axum::serve(listener, app).await;
    state.engine.close().await?;
    serve_result?;
    Ok(())
}
