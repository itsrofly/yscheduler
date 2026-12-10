use engine::models::{flow::Flow, message::Message, retry::Retry};
use serde::Deserialize;
use serde_json::Value;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct CreateMessageRequest {
    url: String,
    method: String,
    body: Option<Value>,
    flow_control: Option<Flow>,
    retry: Option<Retry>,
    delay: Option<u64>,
}

impl CreateMessageRequest {
    pub fn into_message(self) -> Message {
        Message {
            url: self.url,
            method: self.method,
            body: self.body.map(|body| body.to_string()),
            flow: self.flow_control.map(|flow| Flow {
                key: flow.key,
                rate: flow.rate,
                period: flow.period,
            }),
            retry: self.retry.unwrap_or(Retry {
                attempts: 3,
                delay: 5000,
                strategy: Some("exponential".to_string()),
            }),
            delay: self.delay.unwrap_or_default(),
        }
    }
}
