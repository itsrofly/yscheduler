mod health;
mod messages;
mod middlewares;
mod well_know;

use crate::{
    models::api::ApiState,
    v1::{health::health_routes, well_know::wellk_now_routes},
};

use messages::messages_routes;
use middlewares::authorize;

use axum::{
    Router,
    middleware::{self},
};

pub fn v1_routes(state: ApiState) -> Router<ApiState> {
    let protected_routes = Router::<ApiState>::new()
        .nest("/messages", messages_routes())
        .route_layer(middleware::from_fn_with_state(state.clone(), authorize))
        .with_state(state);

    Router::new()
        .nest("/.well-known", wellk_now_routes())
        .nest("/health", health_routes())
        .merge(protected_routes)
}
