use engine::models::{flow::Flow, message::Message, retry::Retry};
use serde::Deserialize;
use std::collections::HashMap;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct CreateMessageRequest {
    url: String,
    method: String,
    body: Option<String>,
    headers: Option<HashMap<String, Vec<String>>>,
    flow: Option<Flow>,
    retry: Option<Retry>,
    delay: Option<u64>,
}

impl CreateMessageRequest {
    pub fn into_message(self) -> Message {
        Message {
            url: self.url,
            method: self.method,
            body: self.body,
            headers: self.headers,
            flow: self.flow,
            retry: self.retry.unwrap_or(Retry {
                attempts: 3,
                delay: 5000,
                strategy: Some("exponential".to_string()),
            }),
            delay: self.delay.unwrap_or_default(),
        }
    }
}
