pub mod models;

use anyhow::{Result, anyhow};
use crypto::Encryption;
use mongodb::{
    Client, Collection, IndexModel,
    bson::{DateTime, doc, oid::ObjectId},
    options::IndexOptions,
};
use std::{
    collections::HashMap,
    time::{Duration, SystemTime},
};

use models::{
    database::{DatabaseConfig, DatabaseOptions},
    event::EventDocument,
    message::MessageDocument,
};
use shared::models::{event::Event, message::Message};

struct Collections {
    pub messages: Collection<MessageDocument>,
    pub events: Collection<EventDocument>,
}

pub struct Database {
    _client: Client,
    encryption: Encryption,
    collections: Collections,
    options: DatabaseOptions,
}

#[cfg_attr(feature = "profiling", hotpath::measure_all)]
impl Database {
    pub async fn new(config: DatabaseConfig) -> Result<Self> {
        let client = Client::with_uri_str(config.uri).await?;

        let collections = Collections {
            messages: Self::create_expiration_ttl(
                client.database(&config.name).collection("messages"),
            )
            .await?,

            events: Self::create_expiration_ttl(client.database(&config.name).collection("events"))
                .await?,
        };

        Ok(Self {
            _client: client,
            collections,
            encryption: config.encryption,
            options: config.options.unwrap_or(DatabaseOptions {
                documents_age_days: 30, // 30 days
            }),
        })
    }

    async fn create_expiration_ttl<T: Send + Sync>(
        collection: Collection<T>,
    ) -> Result<Collection<T>> {
        let index = IndexModel::builder()
            .keys(doc! { "expires_at": 1 })
            .options(
                IndexOptions::builder()
                    .name("expires_at_ttl".to_string())
                    .expire_after(Duration::ZERO)
                    .build(),
            )
            .build();

        collection.create_index(index).await?;
        Ok(collection)
    }

    async fn set_expiration(&self, message_id: ObjectId) -> Result<DateTime> {
        let date_time = DateTime::from_system_time(
            SystemTime::now() + Duration::from_hours(self.options.documents_age_days * 24),
        );
        let set_expires_at_doc = doc! {
            "$set": {
                "expires_at": date_time
            }
        };

        self.collections
            .messages
            .update_one(doc! { "_id": message_id }, set_expires_at_doc.clone())
            .await?;

        self.collections
            .events
            .update_many(doc! { "message_id": message_id }, set_expires_at_doc)
            .await?;

        Ok(date_time)
    }

    async fn clear_expiration(&self, message_id: ObjectId) -> Result<()> {
        let clear_expiration_doc = doc! { "$unset": { "expires_at": "" } };

        self.collections
            .messages
            .update_one(
                doc! { "_id": message_id, "expires_at": { "$exists": true } },
                clear_expiration_doc.clone(),
            )
            .await?;

        self.collections
            .events
            .update_many(
                doc! { "message_id": message_id, "expires_at": { "$exists": true }, },
                clear_expiration_doc,
            )
            .await?;

        Ok(())
    }

    pub async fn insert_message(&self, msg: Message) -> Result<String> {
        let body = msg
            .body
            .map(|body| self.encryption.encrypt(body))
            .transpose()?;

        let mut headers = None;

        if let Some(headers_map) = msg.headers {
            if headers_map.len() > 0 {
                headers = Some(
                    self.encryption
                        .encrypt(serde_json::to_string(&headers_map)?)?,
                );
            }
        }

        let result = self
            .collections
            .messages
            .insert_one(MessageDocument {
                body,
                headers,
                url: msg.url,
                method: msg.method,
                retry: msg.retry,
                flow: msg.flow,
                delay: msg.delay,
                created_at: DateTime::now(),
                expires_at: None,
            })
            .await?;

        match result.inserted_id.as_object_id() {
            Some(o) => Ok(o.to_hex()),
            None => Err(anyhow!("Failed to get inserted message id as object_id")),
        }
    }

    pub async fn find_decrypted_message(
        &self,
        message_id: &String,
    ) -> Result<Option<(Message, Option<DateTime>)>> {
        let message_id = ObjectId::parse_str(message_id)?;

        let Some(document) = self
            .collections
            .messages
            .find_one(doc! { "_id": message_id })
            .await?
        else {
            return Ok(None);
        };

        let body = document
            .body
            .map(|body| {
                self.encryption
                    .decrypt(body.version, body.nonce, body.ciphertext)
            })
            .transpose()?;

        let mut headers = None;

        if let Some(encrypted_header) = document.headers {
            headers = Some(serde_json::from_str::<HashMap<String, Vec<String>>>(
                &self.encryption.decrypt(
                    encrypted_header.version,
                    encrypted_header.nonce,
                    encrypted_header.ciphertext,
                )?,
            )?);
        }

        Ok(Some((
            Message {
                url: document.url,
                method: document.method,
                body,
                headers,
                flow: document.flow,
                retry: document.retry,
                delay: document.delay,
            },
            document.expires_at,
        )))
    }

    pub async fn insert_event(&self, message_id: &String, event: Event) -> Result<String> {
        let message_id = ObjectId::parse_str(message_id)?;

        let should_delete = match &event {
            Event::Canceled => true,
            Event::Completed(_) => true,
            Event::Failed(e) => e.remaining_attempts == 0,
            _ => false,
        };

        let mut expires_at: Option<DateTime> = None;

        if should_delete {
            expires_at = Some(self.set_expiration(message_id).await?);
        } else {
            self.clear_expiration(message_id).await?;
        }

        let result = self
            .collections
            .events
            .insert_one(EventDocument {
                message_id,
                event,
                expires_at,
                occurred_at: DateTime::now(),
            })
            .await?;

        match result.inserted_id.as_object_id() {
            Some(o) => Ok(o.to_hex()),
            None => Err(anyhow!("Failed to get inserted event id as object_id")),
        }
    }

    pub async fn find_latest_event(
        &self,
        message_id: &String,
        event_type: Option<&str>,
    ) -> Result<Option<EventDocument>> {
        let message_id = ObjectId::parse_str(message_id)?;

        let mut filter = doc! { "message_id": message_id };
        if let Some(event_type) = event_type {
            filter.insert("event.type", event_type);
        }

        Ok(self
            .collections
            .events
            .find_one(filter)
            .sort(doc! { "occurred_at": -1 })
            .await?)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crypto::{Encryption, models::encryption::EncryptionConfig};
    use shared::models::retry::Retry;
    use std::collections::HashMap;

    #[tokio::test]
    async fn inserted_message_can_be_found_and_decrypted() {
        let _ = dotenvy::dotenv();
        let uri = std::env::var("MONGODB_URI")
            .expect("MONGODB_URI must be set in the environment or .env file");
        let original_message = Message {
            url: "https://example.com/webhook".to_string(),
            method: "POST".to_string(),
            headers: Some(HashMap::from([
                (
                    "content-type".to_string(),
                    vec!["application/json".to_string()],
                ),
                ("authorization".to_string(), vec!["Token".to_string()]),
            ])),
            body: Some("{\"event\":\"created\"}".to_string()),
            flow: None,
            retry: Some(Retry {
                attempts: 3,
                delay: 1000,
                strategy: Some("fixed".to_string()),
            }),
            delay: Some(0),
        };

        let database = Database::new(DatabaseConfig {
            uri,
            name: "yscheduler_test".to_string(),
            encryption: Encryption::new(EncryptionConfig {
                active_key: Encryption::generate_key(),
                decryption_keys: None,
            })
            .unwrap(),
            options: None,
        })
        .await
        .unwrap();

        let message_id = database
            .insert_message(original_message.clone())
            .await
            .unwrap();

        let (decrypted_message, expires_at) = database
            .find_decrypted_message(&message_id)
            .await
            .unwrap()
            .unwrap();

        assert_eq!(decrypted_message.url, original_message.url);
        assert_eq!(decrypted_message.method, original_message.method);
        assert_eq!(decrypted_message.headers, original_message.headers);
        assert_eq!(decrypted_message.body, original_message.body);
        assert_eq!(
            decrypted_message.flow.as_ref().map(|flow| (
                &flow.key,
                flow.rate,
                flow.period,
                flow.concurrency
            )),
            original_message.flow.as_ref().map(|flow| (
                &flow.key,
                flow.rate,
                flow.period,
                flow.concurrency
            ))
        );
        assert_eq!(
            decrypted_message.retry.as_ref().map(|retry| (
                retry.attempts,
                retry.delay,
                retry.strategy.as_deref()
            )),
            original_message.retry.as_ref().map(|retry| (
                retry.attempts,
                retry.delay,
                retry.strategy.as_deref()
            ))
        );
        assert_eq!(decrypted_message.delay, original_message.delay);
        assert_eq!(expires_at, None);

        database
            .collections
            .messages
            .delete_one(doc! { "_id": message_id })
            .await
            .unwrap();
    }
}
