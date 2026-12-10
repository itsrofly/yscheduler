use engine::Engine;
use std::sync::Arc;

#[derive(Clone)]
pub struct ApiState {
    pub api_token: Arc<str>,
    pub engine: Arc<Engine>,
}
