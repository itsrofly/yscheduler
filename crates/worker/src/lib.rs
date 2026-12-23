mod utils;

use crypto::Signing;
use database::Database;

use anyhow::{Ok, Result};
use bullmq::{Queue, QueueOptions, Worker, worker::ProcessorFn};
use dashmap::DashMap;
use reqwest::Client as Reqwest;
use std::sync::Arc;
use tokio::sync::OnceCell;
use utils::{
    gate::AtomicGate,
    processor::{Dependencies, create_processor},
};

type WorkerCell = OnceCell<Arc<(Queue, Worker, AtomicGate)>>;

pub struct Workers {
    workers: DashMap<String, WorkerCell>,
    processor: ProcessorFn,
}

impl Workers {
    pub fn new(prefix: &String, database: Arc<Database>, signing: Arc<Signing>) -> Self {
        let processor = create_processor(Dependencies {
            reqwest: Reqwest::new(),
            prefix: prefix.clone(),
            database,
            signing,
        });

        Self {
            processor,
            workers: DashMap::new(),
        }
    }

    pub async fn create_job(&self, key: &String) -> Result<Arc<(Queue, Worker, AtomicGate)>> {
        let cell = self
            .workers
            .entry(key.clone())
            .or_insert_with(|| OnceCell::new());

        let worker = cell
            .get_or_try_init(|| async {
                Ok(Arc::new((
                    self.create_queue().await?,
                    self.create_worker().await?,
                    AtomicGate::new(),
                )))
            })
            .await?;

        return Ok(worker.clone());
    }

    pub async fn cancel_job(&self) {
        todo!()
    }

    pub async fn close(&self) -> Result<()> {
        for cell in self.workers.iter_mut() {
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
        Ok(())
    }

    async fn create_queue(&self) -> Result<Queue> {
        todo!()
    }

    async fn create_worker(&self) -> Result<Worker> {
        todo!()
    }
}
