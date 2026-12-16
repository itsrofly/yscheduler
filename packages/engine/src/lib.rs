pub mod crypto;
pub mod models;

mod database;

pub use crypto::{EncryptionConfig, SigningConfig};
pub use database::{DatabaseConfig, DatabaseOptions};

use anyhow::Result;
use bullmq::RateLimiterOptions;
use bullmq::{
    Queue, QueueOptions, Worker, WorkerOptions, options::RedisConnectionOptions,
    types::RemoveOnFinish, worker::ProcessorFn,
};
use crypto::Signing;
use database::Database;
use hex;
use http::{HeaderMap, HeaderName, HeaderValue};
use models::{
    event::{CompletedData, Event, ProcessingData, QueuedData},
    flow::Flow,
    message::{Message, MessageId},
    processor::{Processor, ProcessorState},
    retry::Retry,
};
use mongodb::bson::oid::ObjectId;
use reqwest::{Client, Method};

use sha2::{Digest, Sha256};
use std::cmp;
use std::sync::Arc;
use std::{collections::HashMap, time::Duration};
use tokio::sync::Mutex;
use validator::Validate;

use crate::models::event::FailedData;

pub struct EngineOptions {
    pub default_prefix: String,
    pub default_concurrency: usize,
    pub default_retry: Retry,
    pub default_delay: u64,
}

pub struct EngineConfig {
    pub redis_url: String,
    pub database_config: DatabaseConfig,
    pub signing_config: SigningConfig,
    pub options: EngineOptions,
}

pub struct Engine {
    processors: Arc<Mutex<HashMap<String, Arc<Processor>>>>,
    database: Arc<Database>,
    signing: Arc<Signing>,
    reqwest_client: Client,
    redis_connection: RedisConnectionOptions,
    options: EngineOptions,
}

impl Engine {
    pub async fn new(config: EngineConfig) -> Result<Self> {
        Ok(Self {
            signing: Arc::new(crypto::Signing::new(config.signing_config)?),
            processors: Arc::new(Mutex::new(HashMap::new())),
            reqwest_client: Client::new(),
            database: Arc::new(Database::new(config.database_config).await?),
            redis_connection: RedisConnectionOptions {
                url: config.redis_url,
                ..Default::default()
            },
            options: config.options,
        })
    }

    async fn create_queue(&self, name: &String) -> Result<Queue> {
        Ok(Queue::with_options(
            name,
            QueueOptions {
                connection: self.redis_connection.clone(),
                prefix: self.options.default_prefix.clone(),
                ..Default::default()
            },
        )
        .await?)
    }

    async fn create_worker(&self, name: &String, flow: &Option<Flow>) -> Result<Worker> {
        let reqwest_client = self.reqwest_client.clone();
        let database = self.database.clone();
        let signing = self.signing.clone();
        let prefix = self.options.default_prefix.clone();

        let processor: ProcessorFn = Arc::new(move |job, _token| {
            let reqwest_client = reqwest_client.clone();
            let signing = signing.clone();
            let database = database.clone();
            let prefix = prefix.clone();

            Box::pin(async move {
                let job_id = job.id();
                let job_options = job.opts();
                let attempts_limit = job_options.attempts.unwrap_or_default();
                let attempts_made = job.attempts_made();
                let attempt = attempts_made + 1;

                let message_id = ObjectId::parse_str(job_id)
                    .map_err(|e| bullmq::Error::ProcessingError(e.to_string()))?;

                let msg: Message = serde_json::from_value(job.data().clone())?;

                let handle_error = async |reason: String| {
                    let _ = database
                        .insert_event(
                            message_id,
                            Event::Failed(FailedData {
                                reason,
                                attempt,
                                remaining_attempts: attempts_limit - attempt,
                            }),
                        )
                        .await;
                };

                macro_rules! try_processing {
                    ($result:expr) => {
                        match $result {
                            Ok(value) => value,
                            Err(error) => {
                                let reason = error.to_string();
                                handle_error(reason.clone()).await;
                                return Err(bullmq::Error::ProcessingError(reason));
                            }
                        }
                    };
                }

                let _ = database
                    .insert_event(message_id, Event::Processing(ProcessingData { attempt }))
                    .await;

                let mut headers = HeaderMap::new();

                if let Some(headers_map) = msg.headers {
                    try_processing!(insert_map_headers(&mut headers, headers_map, &prefix));
                }

                headers.insert(
                    try_processing!(get_header_name("Message-Id", &prefix)),
                    try_processing!(job_id.parse::<HeaderValue>()),
                );

                headers.insert(
                    try_processing!(get_header_name("Attempts-Made", &prefix)),
                    attempts_made.into(),
                );

                headers.insert(
                    try_processing!(get_header_name("Delay", &prefix)),
                    msg.delay.unwrap_or_default().into(),
                );

                let attempts_made = try_processing!(i32::try_from(attempts_made));
                headers.insert(
                    try_processing!(get_header_name("Retry-Delay", &prefix)),
                    msg.retry
                        .map_or_default(|r| {
                            if attempts_made - 1 < 0 {
                                return 0;
                            };

                            match r.strategy.unwrap_or("fixed".to_string()).as_str() {
                                "exponential" => {
                                    u64::pow(2, cmp::max(attempts_made - 1, 0) as u32)
                                        * r.delay as u64
                                }
                                _ => r.delay,
                            }
                        })
                        .into(),
                );

                headers.insert(
                    try_processing!(get_header_name("Rate-Period", &prefix)),
                    msg.flow.map_or_default(|f| f.period).into(),
                );

                let token = format!(
                    "Bearer {}",
                    try_processing!(signing.sign_jwt(&msg.url, msg.body.clone()))
                );

                headers.insert(
                    try_processing!(get_header_name("Authorization", &prefix)),
                    try_processing!(token.parse::<HeaderValue>()),
                );

                let method = try_processing!(Method::from_bytes(msg.method.as_bytes()));

                let request = reqwest_client
                    .request(method, msg.url.clone())
                    .headers(headers);

                let request = match msg.body {
                    Some(body) => request.body(body),
                    None => request,
                };

                let response = try_processing!(request.send().await);

                let status = response.status();
                let response_body = try_processing!(response.text().await);

                if status.is_client_error() || status.is_server_error() {
                    let reason = format!("({}) {}", status.to_string(), response_body);
                    handle_error(reason.clone()).await;
                    return Err(bullmq::Error::ProcessingError(reason));
                }

                let _ = database
                    .insert_event(
                        message_id,
                        Event::Completed(CompletedData {
                            attempts: attempt,
                            response: response_body,
                            status: status.to_string(),
                        }),
                    )
                    .await;

                Ok(serde_json::json!(null))
            })
        });

        Ok(Worker::with_options(
            name,
            processor,
            WorkerOptions {
                connection: self.redis_connection.clone(),
                prefix: self.options.default_prefix.clone(),
                concurrency: match flow {
                    Some(f) => f.concurrency.unwrap_or(self.options.default_concurrency),
                    None => self.options.default_concurrency,
                },
                limiter: match flow {
                    Some(f) => Some(RateLimiterOptions {
                        max: f.rate,
                        duration: f.period,
                    }),
                    None => None,
                },
                ..Default::default()
            },
        )
        .await?)
    }

    async fn create_job(&self, id: ObjectId, msg: Message, manual_retry: bool) -> Result<()> {
        let flow_str = match msg.flow.clone() {
            Some(f) => serde_json::to_string(&f),
            None => Ok("default".to_string()),
        }?;

        let queue_name = hex::encode(Sha256::digest(flow_str.as_bytes()));

        'retry: loop {
            let processor = {
                // Lock Processors to avoid race conditions
                let mut processors = self.processors.lock().await;
                // If exist processor with same queue_name (which is hash of the flow)
                if let Some(processor) = processors.get(&queue_name) {
                    Arc::clone(processor)
                } else {
                    // Creates new processor
                    let queue = self.create_queue(&queue_name).await?;
                    let worker = self.create_worker(&queue_name, &msg.flow).await?;
                    let processor = Arc::new(Processor {
                        queue,
                        worker,
                        lifecycle: Mutex::new(ProcessorState::Opening),
                    });

                    // Start the monitor to remove the process due to inactivity
                    self.idle_worker_cleanup(queue_name.clone(), Arc::clone(&processor));
                    processors.insert(queue_name.clone(), Arc::clone(&processor));
                    processor
                }
                // will unlock Processors
            };

            let mut state = processor.lifecycle.lock().await;

            if *state == ProcessorState::Closed {
                drop(state);

                // Remove processor if it's close and retry to create new one
                let mut processors = self.processors.lock().await;
                if processors
                    .get(&queue_name)
                    .is_some_and(|current| Arc::ptr_eq(current, &processor))
                {
                    processors.remove(&queue_name);
                }

                continue 'retry;
            }

            let retry = msg
                .retry
                .clone()
                .unwrap_or(self.options.default_retry.clone());

            let delay = Duration::from_millis(msg.delay.unwrap_or(self.options.default_delay));

            processor
                .queue
                .add("message", &msg)
                .job_id(id.to_string())
                .delay(delay)
                .attempts(retry.attempts.clone())
                .backoff(retry.get_backoff())
                .remove_on_complete(RemoveOnFinish::Bool(true))
                .remove_on_fail(RemoveOnFinish::Bool(true))
                .await?;

            *state = ProcessorState::Open;

            if manual_retry {
                self.database
                    .insert_event(id, Event::Retry(QueuedData { queue_name }))
                    .await?;
            } else {
                self.database
                    .insert_event(id, Event::Queued(QueuedData { queue_name }))
                    .await?;
            }

            return Ok(());
        }
    }

    async fn cancel_job(&self, id: ObjectId, queue_name: String) -> Result<bool> {
        let queue = self.create_queue(&queue_name).await?;
        let result = queue.remove(&id.to_string()).await;
        queue.close().await;

        if result? {
            self.database.insert_event(id, Event::Canceled).await?;
            Ok(true)
        } else {
            Ok(false)
        }
    }

    fn idle_worker_cleanup(
        &self,
        name: String,
        processor: Arc<Processor>,
    ) -> tokio::task::JoinHandle<anyhow::Result<()>> {
        let processors = self.processors.clone();

        tokio::spawn(async move {
            use bullmq::worker::WorkerEvent;

            while let Some(event) = processor.worker.next_event().await {
                match event {
                    WorkerEvent::Failed { .. }
                    | WorkerEvent::Completed { .. }
                    | WorkerEvent::Drained => {}
                    WorkerEvent::Closed => break,
                    _ => continue,
                }

                let mut state = processor.lifecycle.lock().await;

                if *state == ProcessorState::Opening {
                    continue;
                } else if *state == ProcessorState::Closed {
                    break;
                }

                let counts = processor.queue.get_job_counts().await?;
                if counts.waiting == 0 && counts.delayed == 0 && counts.active == 0 {
                    processor.worker.close(30_000).await?;
                    processor.queue.close().await;
                    *state = ProcessorState::Closed;

                    {
                        drop(state);
                        let mut processors = processors.lock().await;

                        if processors
                            .get(&name)
                            .is_some_and(|current| Arc::ptr_eq(current, &processor))
                        {
                            processors.remove(&name);
                        }
                    }
                    break;
                }
            }

            Ok(())
        })
    }

    pub async fn create_message(&self, msg: Message) -> Result<MessageId> {
        msg.validate()?;

        let id = self.database.insert_message(msg.clone()).await?;
        self.create_job(id, msg, false).await?;

        Ok(MessageId { id: id.to_string() })
    }

    pub async fn retry_message(&self, msg: MessageId, force: bool) -> Result<MessageId> {
        let id = ObjectId::parse_str(&msg.id)?;
        let Some((message, expires_at)) = self.database.find_decrypted_message(id).await? else {
            return Err(anyhow::anyhow!("Message not found"));
        };

        if expires_at.is_none() && !force {
            return Err(anyhow::anyhow!("Message is still pending"));
        }

        self.create_job(id, message, true).await?;

        Ok(msg)
    }

    pub async fn cancel_message(&self, msg: MessageId) -> Result<bool> {
        let id = ObjectId::parse_str(msg.id)?;
        let Some(event) = self.database.find_latest_event(id, Some("queued")).await? else {
            return Ok(false);
        };

        match event.event {
            Event::Queued(data) => self.cancel_job(id, data.queue_name).await,
            _ => Ok(false),
        }
    }

    pub fn signing_public_jwt(&self) -> String {
        self.signing.public_jwt()
    }

    pub async fn close(&self) -> Result<()> {
        let mut processors = self.processors.lock().await;
        for processor in processors.values() {
            let mut state = processor.lifecycle.lock().await;

            if *state == ProcessorState::Closed {
                continue;
            }

            processor.worker.close(30_000).await?;
            processor.queue.close().await;
            *state = ProcessorState::Closed;
        }
        processors.clear();
        Ok(())
    }
}

fn insert_map_headers(
    headers: &mut HeaderMap,
    map: HashMap<String, Vec<String>>,
    prefix: &String,
) -> Result<()> {
    for (key, values) in map {
        if key
            .to_lowercase()
            .starts_with(&(prefix.to_lowercase() + "-"))
        {
            continue;
        }

        let key = HeaderName::from_bytes(key.as_bytes())?;

        for value in values {
            let value = HeaderValue::from_bytes(value.as_bytes())?;
            headers.append(key.clone(), value);
        }
    }

    Ok(())
}

fn get_header_name(name: &'static str, prefix: &String) -> Result<HeaderName> {
    let value = prefix.to_lowercase() + "-" + &name.to_lowercase();
    Ok(HeaderName::from_bytes(value.as_bytes())?)
}
