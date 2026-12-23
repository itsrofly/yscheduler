use crypto::Encryption;

pub struct DatabaseConfig {
    pub uri: String,
    pub name: String,
    pub encryption: Encryption,
    pub options: Option<DatabaseOptions>,
}

pub struct DatabaseOptions {
    pub documents_age_days: u64,
}
