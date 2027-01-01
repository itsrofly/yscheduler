use crate::{Processor, utils::gate::AtomicGate};

use anyhow::Result;
use bullmq::{Queue, Worker};
use dashmap::DashMap;
use futures::future::BoxFuture;
use shared::models::{event::Event, retry::Retry};
use std::sync::Arc;
use tokio::sync::OnceCell;

#[derive(Clone)]
pub struct WorkersDefaultOpts {
    pub concurrency: usize,
    pub retry: Retry,
    pub delay: u64,
}

#[derive(Clone)]
pub struct WorkersConfig {
    pub prefix: String,
    pub redis_url: String,
    pub processor: Processor,
    pub default_options: WorkersDefaultOpts,
    pub idle_grace_period: u64,
}

#[derive(Clone)]
pub struct ProcessorConfig {
    pub prefix: String,
    pub event: Arc<dyn Fn(&String, Event) -> BoxFuture<'static, Result<String>> + Send + Sync>,
    pub signing: Arc<dyn Fn(&String, Option<String>) -> Result<String> + Send + Sync>,
}

pub type WorkerContext = Arc<(Queue, Worker, AtomicGate)>;
pub type WorkerRegistry = Arc<DashMap<String, OnceCell<WorkerContext>>>;
