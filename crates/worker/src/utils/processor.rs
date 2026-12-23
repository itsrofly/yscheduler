use crypto::Signing;
use database::Database;
use shared::models::{
    event::{CompletedData, Event, FailedData, ProcessingData},
    message::Message,
};

use anyhow::Result;
use bullmq::worker::ProcessorFn;
use http::{HeaderMap, HeaderName, HeaderValue};
use mongodb::bson::oid::ObjectId;
use reqwest::{Client as Reqwest, Method};
use std::{cmp, collections::HashMap, sync::Arc};

pub struct Dependencies {
    pub reqwest: Reqwest,
    pub prefix: String,
    pub database: Arc<Database>,
    pub signing: Arc<Signing>,
}

pub fn create_processor(dependencies: Dependencies) -> ProcessorFn {
    Arc::new(move |job, _token| {
        let reqwest = dependencies.reqwest.clone();
        let signing = dependencies.signing.clone();
        let database = dependencies.database.clone();
        let prefix = dependencies.prefix.clone();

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
                                u64::pow(2, cmp::max(attempts_made - 1, 0) as u32) * r.delay as u64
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
    })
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
