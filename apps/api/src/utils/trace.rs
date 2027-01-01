use axum::{body::Body, http::Request};
use tower_http::{
    classify::{ServerErrorsAsFailures, SharedClassifier},
    trace::{DefaultOnRequest, DefaultOnResponse, TraceLayer},
};
use tracing::{Level, Span, span};
use tracing_subscriber::{
    EnvFilter, fmt, fmt::format::FmtSpan, layer::SubscriberExt, util::SubscriberInitExt,
};

pub fn trace_layer(
    key: &str,
) -> TraceLayer<SharedClassifier<ServerErrorsAsFailures>, impl Fn(&Request<Body>) -> Span + Clone> {
    let filter = EnvFilter::try_from_env(key).unwrap_or_else(|_| EnvFilter::new("info"));

    tracing_subscriber::registry()
        .with(fmt::layer().with_span_events(FmtSpan::CLOSE))
        .with(filter)
        .init();

    let trace_level = std::env::var(key)
        .unwrap_or_else(|_| "INFO".to_string())
        .parse()
        .unwrap_or(Level::INFO);

    TraceLayer::new_for_http()
        .make_span_with(move |request: &Request<Body>| {
            let request_id = uuid::Uuid::new_v4();

            macro_rules! request_span {
                ($level:expr) => {
                    span!(
                        $level,
                        "request",
                        method = tracing::field::display(request.method()),
                        uri = tracing::field::display(request.uri()),
                        version = tracing::field::debug(request.version()),
                        request_id = tracing::field::display(request_id)
                    )
                };
            }

            match trace_level {
                Level::TRACE => request_span!(Level::TRACE),
                Level::DEBUG => request_span!(Level::DEBUG),
                Level::INFO => request_span!(Level::INFO),
                Level::WARN => request_span!(Level::WARN),
                Level::ERROR => request_span!(Level::ERROR),
            }
        })
        .on_request(DefaultOnRequest::new().level(Level::INFO))
        .on_response(DefaultOnResponse::new().level(Level::INFO))
}
