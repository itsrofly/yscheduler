use shared::models::event::Event;

use mongodb::bson::{DateTime, oid::ObjectId};
use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize)]
pub struct EventDocument {
    pub message_id: ObjectId,
    pub occurred_at: DateTime,
    pub event: Event,
    pub expires_at: Option<DateTime>,
}
