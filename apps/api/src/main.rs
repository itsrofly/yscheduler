mod models;
mod utils;
mod v1;

use axum::Router;
use std::error::Error;
use tracing::info;
use utils::trace::trace_layer;

use v1::get_v1_routes;

#[tokio::main]
async fn main() -> Result<(), Box<dyn Error>> {
    if std::env::var("APP_ENV").as_deref() == Ok("development") {
        dotenvy::dotenv()?;
    }

    let trace_layer = trace_layer("RUST_LOG");
    let (v1_routes, v1_state) = get_v1_routes().await?;
    let app = Router::new().nest("/api/v1", v1_routes).layer(trace_layer);

    let listener = tokio::net::TcpListener::bind("0.0.0.0:3000").await?;
    info!("Server is running at http://0.0.0.0:3000");
    let serve_result = axum::serve(listener, app).await;
    v1_state.workers.close().await?;
    serve_result?;
    Ok(())
}
