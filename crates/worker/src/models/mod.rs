use crate::utils::gate::AtomicGate;

use bullmq::{Queue, Worker};
use crypto::Signing;
use dashmap::DashMap;
use database::Database;
use shared::models::retry::Retry;
use std::sync::Arc;
use tokio::sync::OnceCell;

#[derive(Clone)]
pub struct WorkersDefault {
    pub concurrency: usize,
    pub retry: Retry,
    pub delay: u64,
}

#[derive(Clone)]
pub struct WorkersConfig {
    pub prefix: String,
    pub redis: String,
    pub database: Arc<Database>,
    pub signing: Arc<Signing>,
    pub default: WorkersDefault,
}

pub type WorkerContext = Arc<(Queue, Worker, AtomicGate)>;
pub type WorkerRegistry = Arc<DashMap<String, OnceCell<WorkerContext>>>;
