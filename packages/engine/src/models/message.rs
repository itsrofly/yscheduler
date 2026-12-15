use super::{flow::Flow, retry::Retry};

use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use validator::{Validate, ValidationError};

#[derive(Debug, Validate, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Message {
    #[validate(url)]
    pub url: String,

    #[validate(custom(function = "Self::validate_method"))]
    pub method: String,
    pub headers: Option<HashMap<String, Vec<String>>>,
    pub body: Option<String>,
    pub flow: Option<Flow>,

    pub retry: Option<Retry>,
    pub delay: Option<u64>,
}

#[derive(Debug, Validate, Serialize, Deserialize)]
pub struct MessageId {
    pub id: String,
}

impl Message {
    fn validate_method(method: &str) -> Result<(), ValidationError> {
        match method {
            "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "OPTIONS" | "HEAD" => Ok(()),
            _ => Err(ValidationError::new("invalid_method")),
        }
    }
}
