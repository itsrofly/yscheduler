mod macros;
pub mod models;
mod utils;

use anyhow::{Ok, Result};
use bullmq::{
    Queue, QueueOptions, RateLimiterOptions, Worker, WorkerOptions,
    options::RedisConnectionOptions, types::RemoveOnFinish, worker::ProcessorFn,
};
use dashmap::DashMap;
use models::{WorkerContext, WorkerRegistry, WorkersConfig};
use shared::models::{flow::Flow, message::Message};
use std::{sync::Arc, time::Duration};
use tokio::sync::OnceCell;
pub use utils::processor::Processor;
use utils::{cleanup::CleanUp, gate::AtomicGate};

pub struct Workers {
    registry: WorkerRegistry,
    processor: ProcessorFn,
    config: WorkersConfig,
    connection: RedisConnectionOptions,
}

#[cfg_attr(feature = "profiling", hotpath::measure_all)]
impl Workers {
    pub fn new(config: WorkersConfig) -> Self {
        Self {
            registry: Arc::new(DashMap::new()),
            processor: config.processor.get(),
            connection: RedisConnectionOptions {
                url: config.redis_url.clone(),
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

                    worker.close(self.config.idle_grace_period).await?;
                    queue.close().await;
                    break 'retry;
                }
            }
        }

        self.registry.clear();
        Ok(())
    }

    pub async fn create_job(&self, id: &String, msg: Message) -> Result<String> {
        let queue_name = match msg.flow.clone() {
            Some(f) => f.hash(),
            None => Ok("default".to_string()),
        }?;

        profile_block!("worker::Workers::create_job::retry", {
            'retry: loop {
                let cell = profile_block!("worker::Workers::create_job::or_insert_with", {
                    self.registry
                        .entry(queue_name.clone())
                        .or_insert_with(|| OnceCell::new())
                });

                let context = profile_block!("worker::Workers::create_job::get_or_try_init", {
                    cell.get_or_try_init(|| async {
                        let context: WorkerContext = Arc::new((
                            self.create_queue(&queue_name).await?,
                            self.create_worker(&queue_name, &msg.flow).await?,
                            AtomicGate::new(),
                        ));

                        CleanUp::set_idle_cleanup(
                            queue_name.clone(),
                            context.clone(),
                            self.registry.clone(),
                            Duration::from_millis(self.config.idle_grace_period),
                        );
                        Ok(context)
                    })
                    .await?
                });

                let (queue, _, gate) = context.as_ref();

                let guard = gate.enter();
                if guard.is_none() {
                    continue 'retry;
                }

                let retry = msg
                    .retry
                    .clone()
                    .unwrap_or(self.config.default_options.retry.clone());

                let delay =
                    Duration::from_millis(msg.delay.unwrap_or(self.config.default_options.delay));

                queue
                    .add("message", &msg)
                    .job_id(id.to_string())
                    .delay(delay)
                    .attempts(retry.attempts.clone())
                    .backoff(retry.get_backoff())
                    .remove_on_complete(RemoveOnFinish::Bool(true))
                    .remove_on_fail(RemoveOnFinish::Bool(true))
                    .await?;

                return Ok(queue_name);
            }
        })
    }

    pub async fn cancel_job(&self, id: &String, queue_name: &String) -> Result<bool> {
        let queue = self.create_queue(queue_name).await?;
        let result = queue.remove(&id.to_string()).await?;
        queue.close().await;

        Ok(result)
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
            Some(f) => f
                .concurrency
                .unwrap_or(self.config.default_options.concurrency),
            None => self.config.default_options.concurrency,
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
