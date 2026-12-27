use crate::{Processor, utils::gate::AtomicGate};

use anyhow::Result;
use bullmq::{Queue, Worker};
use dashmap::DashMap;
use futures::future::BoxFuture;
use reqwest::Client as Reqwest;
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
}

#[derive(Clone)]
pub struct ProcessorConfig {
    pub prefix: String,
    pub reqwest: Reqwest,
    pub event: fn(message_id: &String, event: Event) -> BoxFuture<Result<String>>,
    pub signing: fn(audience: &String, body: Option<String>) -> String,
}

pub type WorkerContext = Arc<(Queue, Worker, AtomicGate)>;
pub type WorkerRegistry = Arc<DashMap<String, OnceCell<WorkerContext>>>;
