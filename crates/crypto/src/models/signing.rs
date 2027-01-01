use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize)]
pub struct CustomClaims {
    pub hash: Option<String>,
}

pub struct SigningConfig {
    pub key: String,
}
