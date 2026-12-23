use serde::{Deserialize, Serialize};

pub struct EncryptionConfig {
    pub active_key: String,
    pub decryption_keys: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct EncryptionData {
    pub ciphertext: Vec<u8>,
    pub nonce: Vec<u8>,
    pub version: String,
}
