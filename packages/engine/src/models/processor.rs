use bullmq::{Queue, Worker};
use tokio::sync::Mutex;

#[derive(PartialEq)]
pub enum ProcessorState {
    Open,
    Opening,
    Closed,
}

pub struct Processor {
    pub queue: Queue,
    pub worker: Worker,
    pub lifecycle: Mutex<ProcessorState>,
}
