use anyhow::Result;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use validator::Validate;

#[derive(Debug, Validate, Serialize, Deserialize, Clone)]
#[serde(deny_unknown_fields)]
pub struct Flow {
    pub key: String,
    pub rate: u64,
    pub period: u64,
    pub concurrency: Option<usize>,
}

impl Flow {
    pub fn hash(&self) -> Result<String> {
        Ok(hex::encode(Sha256::digest(
            serde_json::to_string(self)?.as_bytes(),
        )))
    }
}
