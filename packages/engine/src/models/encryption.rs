use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize)]
pub struct EncryptionData {
    pub ciphertext: Vec<u8>,
    pub nonce: Vec<u8>,
    pub version: String,
}
