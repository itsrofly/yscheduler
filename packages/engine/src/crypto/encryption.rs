use super::key_parser::KeyParser;
use crate::models::encryption::EncryptionData;

use aes_gcm::{
    Aes256Gcm, Nonce,
    aead::{Aead, Generate, Key, KeyInit},
};
use anyhow::{Result, anyhow};
use base64::{Engine as _, engine::general_purpose};
use std::collections::HashMap;

pub struct Cipher {
    pub version: String,
    cipher: Aes256Gcm,
}

pub struct EncryptionConfig {
    pub active_key: String,
    pub decryption_keys: Option<String>,
}

pub struct Encryption {
    active_cipher: Cipher,
    decryption_ciphers: HashMap<String, Cipher>,
}

impl Encryption {
    pub fn new(config: EncryptionConfig) -> Result<Self> {
        let active_cipher: Cipher = Self::load_key(config.active_key)?;
        let mut decryption_ciphers: HashMap<String, Cipher> = HashMap::new();

        if let Some(de_keys) = config.decryption_keys {
            let de_keys_vec = de_keys.split(",").collect::<Vec<&str>>();

            for de_key in de_keys_vec {
                let cipher = Self::load_key(de_key.to_string())?;
                decryption_ciphers.insert(cipher.version.clone(), cipher);
            }
        }

        Ok(Self {
            active_cipher,
            decryption_ciphers,
        })
    }

    fn load_key(key: String) -> Result<Cipher> {
        let data = KeyParser::import(key);
        let bytes = general_purpose::STANDARD.decode(data.encoded_key)?;
        let cipher = Aes256Gcm::new(&Key::<Aes256Gcm>::try_from(bytes.as_slice())?);

        Ok(Cipher {
            version: data.id,
            cipher: cipher,
        })
    }

    pub fn generate_key() -> String {
        let key = Key::<Aes256Gcm>::generate();
        let encoded_key = general_purpose::STANDARD.encode(key.to_vec());
        KeyParser::new("E", encoded_key).export()
    }

    pub fn encrypt(&self, text: String) -> Result<EncryptionData> {
        let nonce = Nonce::generate();
        let ciphertext = self.active_cipher.cipher.encrypt(&nonce, text.as_bytes())?;

        return Ok(EncryptionData {
            ciphertext: ciphertext,
            nonce: nonce.to_vec(),
            version: self.active_cipher.version.clone(),
        });
    }

    pub fn decrypt(&self, version: String, nonce: Vec<u8>, ciphertext: Vec<u8>) -> Result<String> {
        let key: &Cipher;
        use std::panic::Location;

        if self.active_cipher.version == version {
            key = &self.active_cipher;
        } else {
            key = match self.decryption_ciphers.get(&version) {
                Some(k) => k,
                None => {
                    let location = Location::caller();
                    return Err(anyhow!(
                        "Decryption key not found: {} \n({}:{}:{})",
                        version,
                        location.file(),
                        location.line(),
                        location.column()
                    ));
                }
            };
        }

        let nonce_array = Nonce::try_from(nonce.as_slice())?;

        let decryption = match key.cipher.decrypt(&nonce_array, ciphertext.as_ref()) {
            Ok(d) => d,
            Err(_) => {
                let location = Location::caller();
                return Err(anyhow!(
                    "Wrong decryption key: {} \n({}:{}:{})",
                    version,
                    location.file(),
                    location.line(),
                    location.column()
                ));
            }
        };

        let result = String::from_utf8(decryption)?;
        return Ok(result);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn it_works() {
        let config = EncryptionConfig {
            active_key: Encryption::generate_key(),
            decryption_keys: None,
        };

        let crypto = Encryption::new(config).unwrap();

        let body = "Hello, World!".to_string();

        let encryption = crypto.encrypt(body.clone()).unwrap();

        let decryption = crypto
            .decrypt(
                crypto.active_cipher.version.clone(),
                encryption.nonce,
                encryption.ciphertext,
            )
            .unwrap();
        println!("Decryption Result: (Body: {})", decryption);
        assert_eq!(decryption, body);
        assert_eq!(crypto.active_cipher.version.clone(), encryption.version);
    }
}
