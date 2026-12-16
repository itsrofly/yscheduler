pub mod health;
pub mod jwks;
pub mod messages;

pub mod middlewares {
    use crate::models::api::ApiState;
    use tracing::info;

    use axum::{
        body::Body,
        extract::State,
        http::{Request, StatusCode, header::AUTHORIZATION},
        middleware::Next,
        response::{IntoResponse, Response},
    };

    pub async fn authorize(
        State(state): State<ApiState>,
        request: Request<Body>,
        next: Next,
    ) -> Response {
        let token = request
            .headers()
            .get(AUTHORIZATION)
            .and_then(|value| value.to_str().ok())
            .and_then(|value| value.split_once(' '))
            .filter(|(scheme, token)| scheme.eq_ignore_ascii_case("Bearer") && !token.is_empty())
            .map(|(_, token)| token);

        if token == Some(state.api_token.as_ref()) {
            info!("authorized request");
            next.run(request).await
        } else {
            info!("unauthorized request");
            StatusCode::UNAUTHORIZED.into_response()
        }
    }
}
