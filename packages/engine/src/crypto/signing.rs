use super::key_parser::KeyParser;

use anyhow::Result;
use base64::{Engine as _, engine::general_purpose};
use jwt_simple::prelude::*;
use sha2::{Digest, Sha256};

#[derive(Serialize, Deserialize)]
pub struct CustomClaims {
    hash: Option<String>,
}

pub struct SigningConfig {
    pub key: String,
}

pub struct Signing {
    signing_key: ES256KeyPair,
    public_key: ES256PublicKey,
}

impl Signing {
    pub fn new(config: SigningConfig) -> Result<Self> {
        let signing_key = Self::load_key(config.key)?;
        let public_key = signing_key.public_key();

        Ok(Self {
            signing_key,
            public_key,
        })
    }

    fn load_key(key: String) -> Result<ES256KeyPair> {
        let data = KeyParser::import(key);
        let bytes = general_purpose::STANDARD.decode(data.encoded_key)?;
        ES256KeyPair::from_jwk(&String::from_utf8(bytes)?)
    }

    pub fn generate_key() -> String {
        let key = ES256KeyPair::generate();
        let encoded_key = general_purpose::STANDARD.encode(key.to_jwk());
        KeyParser::new("S", encoded_key).export()
    }

    pub fn public_jwt(&self) -> String {
        self.public_key.to_jwk()
    }

    pub fn sign_jwt(&self, audience: &String, body: Option<String>) -> Result<String> {
        let hash = match body {
            Some(body) => Some(hex::encode(Sha256::digest(body.as_bytes()))),
            None => None,
        };

        let claims = Claims::with_custom_claims(CustomClaims { hash }, Duration::from_mins(5))
            .with_audience(audience);

        Ok(self.signing_key.sign(claims)?)
    }

    pub fn verify_jwt(&self, token: &String) -> Result<JWTClaims<CustomClaims>> {
        let claims: JWTClaims<CustomClaims> = self.public_key.verify_token(token, None)?;
        Ok(claims)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn it_works() {
        let config = SigningConfig {
            key: Signing::generate_key(),
        };

        let signing = Signing::new(config).unwrap();

        let body = "Hello, World!".to_string();
        let audience = "https://example.com".to_string();
        let token = signing.sign_jwt(&audience, Some(body.clone())).unwrap();

        let claims = signing.verify_jwt(&token).unwrap();
        let claims_audiences = claims.audiences.unwrap();

        assert_eq!(
            hex::encode(Sha256::digest(body.as_bytes())),
            claims.custom.hash.unwrap()
        );
        assert_eq!(true, claims_audiences.is_string());
        assert_eq!(audience, claims_audiences.into_string().unwrap());
    }
}
