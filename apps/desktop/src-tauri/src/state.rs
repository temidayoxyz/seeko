use seeko_agent_codex::CodexRuntime;
use seeko_core::{CredentialStore, FileService, GitService, ProviderDetector, Store};
use std::sync::Arc;
use tokio::sync::Mutex;

use crate::terminal::TerminalManager;

pub struct AppState {
    pub store: Arc<Store>,
    pub files: FileService,
    pub git: GitService,
    pub credentials: CredentialStore,
    pub providers: ProviderDetector,
    pub runtime: Mutex<Option<CodexRuntime>>,
    pub terminals: TerminalManager,
}
