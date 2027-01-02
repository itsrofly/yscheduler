mod health;
mod messages;
mod middlewares;
mod well_know;

use crate::{
    models::api::V1State,
    utils::env::{optional_env, required_env},
};

use anyhow::Result;
use axum::{
    Router,
    middleware::{self},
};
use futures::future::BoxFuture;
use std::{error::Error, sync::Arc};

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

use health::health_routes;
use messages::messages_routes;
use middlewares::authorize;
use well_know::wellk_now_routes;

pub async fn get_v1_routes() -> Result<(Router, V1State), Box<dyn Error>> {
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
        idle_grace_period: 30_000, // optional env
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

    let state = V1State {
        api_token: Arc::from(api_token),
        database,
        workers,
        signing,
    };

    let protected_routes = Router::<V1State>::new()
        .nest("/messages", messages_routes())
        .route_layer(middleware::from_fn_with_state(state.clone(), authorize));

    Ok((
        Router::new()
            .merge(protected_routes)
            .nest("/.well-known", wellk_now_routes())
            .nest("/health", health_routes())
            .with_state(state.clone()),
        state,
    ))
}
