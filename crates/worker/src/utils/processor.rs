use crate::{models::ProcessorConfig, profile_block};

use anyhow::Result;
use bullmq::worker::ProcessorFn;
use reqwest::Client as Reqwest;

use http::{HeaderMap, HeaderName, HeaderValue};
use reqwest::Method;
use shared::models::{
    event::{CompletedData, Event, FailedData, ProcessingData},
    message::Message,
};
use std::{cmp, collections::HashMap, sync::Arc};

#[derive(Clone)]
pub struct Processor {
    pub reqwest: Reqwest,
    pub config: ProcessorConfig,
}

#[cfg_attr(feature = "profiling", hotpath::measure_all)]
impl Processor {
    pub fn new(config: ProcessorConfig) -> Self {
        Self {
            reqwest: Reqwest::new(),
            config,
        }
    }

    pub fn get(&self) -> ProcessorFn {
        let reqwest = self.reqwest.clone();
        let config = self.config.clone();

        Arc::new(move |job, _token| {
            profile_block!("worker::utils::processor::Processor::Arc::new", {
                let dep = config.clone();
                let reqwest = reqwest.clone();

                Box::pin(async move {
                    profile_block!("worker::utils::processor::Processor::Arc::new::Box::pin", {
                        let job_id = job.id().to_string();
                        let job_options = job.opts();
                        let attempts_limit = job_options.attempts.unwrap_or_default();
                        let attempts_made = job.attempts_made();
                        let attempt = attempts_made + 1;

                        let msg: Message = serde_json::from_value(job.data().clone())?;

                        let handle_error = async |reason: String| {
                            let _ = (dep.event)(
                                &job_id,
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

                        let _ = (dep.event)(&job_id, Event::Processing(ProcessingData { attempt }))
                            .await;

                        let mut headers = HeaderMap::new();

                        if let Some(headers_map) = msg.headers {
                            try_processing!(insert_map_headers(
                                &mut headers,
                                headers_map,
                                &dep.prefix
                            ));
                        }

                        headers.insert(
                            try_processing!(get_header_name("Message-Id", &dep.prefix)),
                            try_processing!(job_id.parse::<HeaderValue>()),
                        );

                        headers.insert(
                            try_processing!(get_header_name("Attempts-Made", &dep.prefix)),
                            attempts_made.into(),
                        );

                        headers.insert(
                            try_processing!(get_header_name("Delay", &dep.prefix)),
                            msg.delay.unwrap_or_default().into(),
                        );

                        let attempts_made = try_processing!(i32::try_from(attempts_made));
                        headers.insert(
                            try_processing!(get_header_name("Retry-Delay", &dep.prefix)),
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
                            try_processing!(get_header_name("Rate-Period", &dep.prefix)),
                            msg.flow.map_or_default(|f| f.period).into(),
                        );

                        let token = try_processing!((dep.signing)(&msg.url, msg.body.clone()));

                        headers.insert(
                            try_processing!(get_header_name("Authorization", &dep.prefix)),
                            try_processing!(token.parse::<HeaderValue>()),
                        );

                        let method = try_processing!(Method::from_bytes(msg.method.as_bytes()));

                        let request = reqwest.request(method, msg.url.clone()).headers(headers);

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

                        let _ = (dep.event)(
                            &job_id,
                            Event::Completed(CompletedData {
                                attempts: attempt,
                                response: response_body,
                                status: status.to_string(),
                            }),
                        )
                        .await;

                        Ok(serde_json::json!(null))
                    })
                })
            })
        })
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
