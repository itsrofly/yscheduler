mod models;
mod utils;
mod v1;

use axum::Router;
use futures::future::BoxFuture;
use models::api::ApiState;
use shared::models::{event::Event, retry::Retry};

use crypto::{
    Encryption, Signing,
    models::{encryption::EncryptionConfig, signing::SigningConfig},
};
use database::{
    Database,
    models::database::{DatabaseConfig, DatabaseOptions},
};
use worker::{
    Processor, Workers,
    models::{ProcessorConfig, WorkersConfig, WorkersDefaultOpts},
};

use std::{error::Error, sync::Arc};

use tracing::info;

use utils::{
    env::{optional_env, required_env},
    trace::trace_layer,
};

use crate::v1::v1_routes;

#[tokio::main]
async fn main() -> Result<(), Box<dyn Error>> {
    if std::env::var("APP_ENV").as_deref() == Ok("development") {
        dotenvy::dotenv()?;
    }

    let app_name = "scheduler".to_string(); // otional env
    let api_token = required_env("API_TOKEN_KEY")?;

    let signing = Arc::new(Signing::new(SigningConfig {
        key: required_env("JWT_SIGNING_KEY")?,
    })?);

    let encryption = Encryption::new(EncryptionConfig {
        active_key: required_env("ACTIVE_KEY")?,
        decryption_keys: optional_env("DECRYPTION_KEYS")?,
    })?;

    let database = Arc::new(
        Database::new(DatabaseConfig {
            uri: required_env("MONGODB_URI")?,
            name: app_name.clone(),
            encryption,
            options: Some(DatabaseOptions {
                documents_age_days: 30, // optional env
            }),
        })
        .await?,
    );

    let processor = Processor::new(ProcessorConfig {
        prefix: app_name.clone(),
        signing: {
            let signing = signing.clone();
            Arc::new(move |audience: &String, body: Option<String>| {
                match signing.sign_jwt(audience, body) {
                    Ok(token) => Ok(format!("Bearer {}", token)),
                    Err(e) => Err(e),
                }
            })
        },
        event: {
            let database = database.clone();
            Arc::new(
                move |message_id: &String,
                      event: Event|
                      -> BoxFuture<'static, anyhow::Result<String>> {
                    let database = database.clone();
                    let message_id = message_id.clone();
                    Box::pin(async move { database.insert_event(&message_id, event).await })
                },
            )
        },
    });

    let workers = Arc::new(Workers::new(WorkersConfig {
        redis_url: required_env("REDIS_URL")?,
        prefix: app_name,
        processor,
        default_options: WorkersDefaultOpts {
            // optional env
            delay: 0,
            concurrency: 1,
            retry: Retry {
                attempts: 3,
                delay: 5000,
                strategy: Some("exponential".to_string()),
            },
        },
    }));

    let state = ApiState {
        api_token: Arc::from(api_token),
        database,
        workers,
        signing,
    };

    let workers_handle = state.workers.clone();
    let trace_layer = trace_layer("RUST_LOG");

    let app = Router::new()
        .nest("/api/v1", v1_routes(state.clone()))
        .layer(trace_layer);

    let listener = tokio::net::TcpListener::bind("0.0.0.0:3000").await?;
    info!("Server is running at http://0.0.0.0:3000");
    let serve_result = axum::serve(listener, app).await;
    workers_handle.close().await?;
    serve_result?;
    Ok(())
}
