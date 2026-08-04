use keyring::Entry;
use thiserror::Error;
use zeroize::Zeroizing;

const SERVICE: &str = "dev.seeko.desktop";

#[derive(Debug, Error)]
pub enum CredentialError {
    #[error("secure credential storage is unavailable: {0}. Use a session-only key instead.")]
    Unavailable(String),
}

#[derive(Default)]
pub struct CredentialStore;

impl CredentialStore {
    pub fn save(&self, reference: &str, secret: String) -> Result<(), CredentialError> {
        let secret = Zeroizing::new(secret);
        let entry = Entry::new(SERVICE, reference)
            .map_err(|error| CredentialError::Unavailable(error.to_string()))?;
        entry
            .set_password(secret.as_str())
            .map_err(|error| CredentialError::Unavailable(error.to_string()))
    }

    pub fn get(&self, reference: &str) -> Result<Zeroizing<String>, CredentialError> {
        let entry = Entry::new(SERVICE, reference)
            .map_err(|error| CredentialError::Unavailable(error.to_string()))?;
        entry
            .get_password()
            .map(Zeroizing::new)
            .map_err(|error| CredentialError::Unavailable(error.to_string()))
    }

    pub fn delete(&self, reference: &str) -> Result<(), CredentialError> {
        let entry = Entry::new(SERVICE, reference)
            .map_err(|error| CredentialError::Unavailable(error.to_string()))?;
        entry
            .delete_credential()
            .map_err(|error| CredentialError::Unavailable(error.to_string()))
    }
}
