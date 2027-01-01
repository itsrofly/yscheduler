mod models;
mod utils;
mod v1;

use axum::Router;
use std::error::Error;
use tracing::info;
use utils::trace::trace_layer;

use v1::get_v1_routes;

#[tokio::main]
#[cfg_attr(feature = "profiling", hotpath::main(
    format = "json-pretty",
    output_path = "reports/hotpath/report.json",
    percentiles = [0.0, 50.0, 95.0, 100.0],
    report = "functions-timing,functions-alloc",
    limit = 0
))]
async fn main() -> Result<(), Box<dyn Error>> {
    if std::env::var("APP_ENV").as_deref() == Ok("development") {
        dotenvy::dotenv()?;
    }

    let trace_layer = trace_layer("RUST_LOG");
    let (v1_routes, v1_state) = get_v1_routes().await?;
    let app = Router::new().nest("/api/v1", v1_routes).layer(trace_layer);

    let listener = tokio::net::TcpListener::bind("0.0.0.0:3000").await?;
    info!("Server is running at http://0.0.0.0:3000");
    let serve_result = axum::serve(listener, app)
        .with_graceful_shutdown(shutdown_signal())
        .await;
    v1_state.workers.close().await?;
    serve_result?;
    Ok(())
}

async fn shutdown_signal() {
    let ctrl_c = async {
        tokio::signal::ctrl_c()
            .await
            .expect("failed to install Ctrl+C handler");
    };

    #[cfg(unix)]
    let terminate = async {
        tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate())
            .expect("failed to install signal handler")
            .recv()
            .await;
    };

    #[cfg(not(unix))]
    let terminate = std::future::pending::<()>();

    tokio::select! {
        _ = ctrl_c => {},
        _ = terminate => {},
    }

    tracing::info!("Shutdown signal received");
}
