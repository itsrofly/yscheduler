use std::{env, error::Error, io};

pub fn optional_env(name: &str) -> Result<Option<String>, Box<dyn Error>> {
    match env::var(name) {
        Ok(value) if value.trim().is_empty() => Ok(None),
        Ok(value) => Ok(Some(value)),
        Err(env::VarError::NotPresent) => Ok(None),
        Err(error) => Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            format!("Invalid environment variable {name}: {error}"),
        )
        .into()),
    }
}

pub fn required_env(name: &str) -> Result<String, Box<dyn Error>> {
    env::var(name).map_err(|error| {
        io::Error::new(
            io::ErrorKind::InvalidInput,
            format!("Invalid environment variable {name}: {error}"),
        )
        .into()
    })
}
