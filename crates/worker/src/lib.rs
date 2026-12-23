pub mod models;
mod utils;

use anyhow::{Ok, Result};
use bullmq::{
    Queue, QueueOptions, RateLimiterOptions, Worker, WorkerOptions,
    options::RedisConnectionOptions, types::RemoveOnFinish, worker::ProcessorFn,
};
use dashmap::DashMap;
use reqwest::Client as Reqwest;
use shared::models::{
    event::{Event, QueuedData},
    flow::Flow,
    message::Message,
};
use std::{sync::Arc, time::Duration};
use tokio::sync::OnceCell;
use utils::{
    cleanup::create_idle_cleanup,
    gate::AtomicGate,
    processor::{ProcessorDeps, create_processor},
};

use models::{WorkerContext, WorkerRegistry, WorkersConfig};

pub struct Workers {
    registry: WorkerRegistry,
    processor: ProcessorFn,
    config: WorkersConfig,
    connection: RedisConnectionOptions,
}

impl Workers {
    pub fn new(config: WorkersConfig) -> Self {
        Self {
            registry: Arc::new(DashMap::new()),
            processor: create_processor(ProcessorDeps {
                reqwest: Reqwest::new(),
                prefix: config.prefix.clone(),
                database: config.database.clone(),
                signing: config.signing.clone(),
            }),
            connection: RedisConnectionOptions {
                url: config.redis.clone(),
                ..Default::default()
            },
            config,
        }
    }

    pub async fn close(&self) -> Result<()> {
        for cell in self.registry.iter_mut() {
            if let Some(worker) = cell.get() {
                let (queue, worker, gate) = worker.as_ref();

                'retry: loop {
                    if !gate.try_unplug() {
                        continue 'retry;
                    }

                    worker.close(60_000).await?;
                    queue.close().await;
                    break 'retry;
                }
            }
        }

        self.registry.clear();
        Ok(())
    }

    pub async fn create_job(&self, id: &String, msg: Message, manual_retry: bool) -> Result<()> {
        let name = match msg.flow.clone() {
            Some(f) => f.hash(),
            None => Ok("default".to_string()),
        }?;

        'retry: loop {
            let cell = self
                .registry
                .entry(name.clone())
                .or_insert_with(|| OnceCell::new());

            let context = cell
                .get_or_try_init(|| async {
                    let context: WorkerContext = Arc::new((
                        self.create_queue(&name).await?,
                        self.create_worker(&name, &msg.flow).await?,
                        AtomicGate::new(),
                    ));

                    create_idle_cleanup(name.clone(), context.clone(), self.registry.clone());
                    Ok(context)
                })
                .await?;

            let (queue, _, gate) = context.as_ref();

            let guard = gate.enter();
            if guard.is_none() {
                continue 'retry;
            }

            let retry = msg
                .retry
                .clone()
                .unwrap_or(self.config.default.retry.clone());

            let delay = Duration::from_millis(msg.delay.unwrap_or(self.config.default.delay));

            queue
                .add("message", &msg)
                .job_id(id.to_string())
                .delay(delay)
                .attempts(retry.attempts.clone())
                .backoff(retry.get_backoff())
                .remove_on_complete(RemoveOnFinish::Bool(true))
                .remove_on_fail(RemoveOnFinish::Bool(true))
                .await?;

            if manual_retry {
                self.config
                    .database
                    .insert_event(id, Event::Retry(QueuedData { queue_name: name }))
                    .await?;
            } else {
                self.config
                    .database
                    .insert_event(id, Event::Queued(QueuedData { queue_name: name }))
                    .await?;
            }

            return Ok(());
        }
    }

    pub async fn cancel_job(&self, id: &String, queue_name: &String) -> Result<bool> {
        let queue = self.create_queue(queue_name).await?;
        let result = queue.remove(&id.to_string()).await;
        queue.close().await;

        if result? {
            self.config
                .database
                .insert_event(id, Event::Canceled)
                .await?;
            Ok(true)
        } else {
            Ok(false)
        }
    }

    async fn create_queue(&self, name: &String) -> Result<Queue> {
        Ok(Queue::with_options(
            name,
            QueueOptions {
                connection: self.connection.clone(),
                prefix: self.config.prefix.clone(),
                ..Default::default()
            },
        )
        .await?)
    }

    async fn create_worker(&self, name: &String, flow: &Option<Flow>) -> Result<Worker> {
        let concurrency = match flow {
            Some(f) => f.concurrency.unwrap_or(self.config.default.concurrency),
            None => self.config.default.concurrency,
        };

        let limiter = match flow {
            Some(f) => Some(RateLimiterOptions {
                max: f.rate,
                duration: f.period,
            }),
            None => None,
        };

        Ok(Worker::with_options(
            name,
            self.processor.clone(),
            WorkerOptions {
                connection: self.connection.clone(),
                prefix: self.config.prefix.clone(),
                concurrency,
                limiter,
                ..Default::default()
            },
        )
        .await?)
    }
}
