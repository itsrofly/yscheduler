use crate::models::{encryption::EncryptionData, flow::Flow, retry::Retry};

use mongodb::bson::DateTime;
use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize)]
pub struct MessageDocument {
    pub url: String,
    pub method: String,
    pub body: Option<EncryptionData>,
    pub headers: Option<EncryptionData>,
    pub flow: Option<Flow>,

    pub retry: Option<Retry>,
    pub delay: Option<u64>,
    pub created_at: DateTime,
    pub expires_at: Option<DateTime>,
}
