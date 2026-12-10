use bullmq::types::BackoffStrategy;
use serde::{Deserialize, Serialize};
use validator::{Validate, ValidationError};

#[derive(Debug, Validate, Serialize, Deserialize, Clone)]
#[serde(deny_unknown_fields)]
pub struct Retry {
    pub attempts: u32,
    pub delay: u64,

    #[validate(custom(function = "Self::validate_strategy"))]
    pub strategy: Option<String>,
}

impl Retry {
    pub fn get_attempts(&self) -> u32 {
        self.attempts.clone()
    }

    pub fn get_backoff(&self) -> BackoffStrategy {
        let default_strategy = "fixed".to_string();
        let strategy = self.strategy.clone().unwrap_or(default_strategy);

        match strategy.as_str() {
            "fixed" => BackoffStrategy::Fixed(self.delay),
            _ => BackoffStrategy::Exponential(self.delay),
        }
    }

    fn validate_strategy(strategy: &str) -> Result<(), ValidationError> {
        match strategy {
            "fixed" | "exponential" => Ok(()),
            _ => Err(ValidationError::new("invalid_retry_strategy")),
        }
    }
}
