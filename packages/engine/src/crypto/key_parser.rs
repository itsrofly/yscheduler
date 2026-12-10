use uuid::Uuid;

pub struct KeyParser {
    pub module: String,
    pub id: String,
    pub encoded_key: String,
}

impl KeyParser {
    pub fn new(module: &str, encoded_key: String) -> Self {
        Self {
            id: Uuid::new_v4().to_string(),
            module: module.to_string(),
            encoded_key,
        }
    }

    pub fn import(key: String) -> Self {
        let data: Vec<&str> = key.split(".").collect();

        assert!(
            data.len() == 3,
            "Invalid key format: expected module.id.key"
        );

        Self {
            module: data[0].to_string(),
            id: data[1].to_string(),
            encoded_key: data[2].to_string(),
        }
    }

    pub fn export(&self) -> String {
        format!("{}.{}.{}", self.module, self.id, self.encoded_key)
    }
}
