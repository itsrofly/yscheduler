use serde::{Deserialize, Serialize};
use validator::Validate;

#[derive(Debug, Validate, Serialize, Deserialize, Clone)]
#[serde(deny_unknown_fields)]
pub struct Flow {
    pub key: String,
    pub rate: u64,
    pub period: u64,
    pub concurrency: Option<usize>,
}
