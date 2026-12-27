use crypto::Signing;
use database::Database;
use std::sync::Arc;
use worker::Workers;

#[derive(Clone)]
pub struct ApiState {
    pub api_token: Arc<str>,
    pub workers: Arc<Workers>,
    pub database: Arc<Database>,
    pub signing: Arc<Signing>,
}
