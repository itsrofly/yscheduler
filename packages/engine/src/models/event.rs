use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize)]
#[serde(tag = "type", content = "data", rename_all = "snake_case")]
pub enum Event {
    Queued(QueuedData),
    Processing(ProcessingData),
    Failed(FailedData),
    Completed(CompletedData),
    UncaughtFailure(UncaughtFailureData),
    Retry(QueuedData),
    Canceled,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct QueuedData {
    pub queue_name: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ProcessingData {
    pub attempt: u32,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct FailedData {
    pub attempt: u32,
    pub remaining_attempts: u32,
    pub reason: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct CompletedData {
    pub attempts: u32,
    pub response: String,
    pub status: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct UncaughtFailureData {
    pub reason: String,
}
