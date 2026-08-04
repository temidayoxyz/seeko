mod commands;
mod state;
mod terminal;

use state::AppState;
use std::sync::Arc;
use tauri::Manager;
use tracing_subscriber::EnvFilter;

pub fn run() {
    let _ = tracing_subscriber::fmt()
        .with_env_filter(
            EnvFilter::try_from_default_env().unwrap_or_else(|_| EnvFilter::new("info")),
        )
        .try_init();

    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let data_dir = app.path().app_data_dir()?;
            let store = seeko_core::Store::open(&data_dir.join("seeko.sqlite3"))?;
            app.manage(AppState {
                store: Arc::new(store),
                files: seeko_core::FileService,
                git: seeko_core::GitService,
                credentials: seeko_core::CredentialStore,
                providers: seeko_core::ProviderDetector::default(),
                runtime: tokio::sync::Mutex::new(None),
                terminals: terminal::TerminalManager::default(),
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::load_snapshot,
            commands::add_project,
            commands::remove_project,
            commands::set_project_pinned,
            commands::create_thread,
            commands::rename_thread,
            commands::archive_thread,
            commands::save_message,
            commands::list_files,
            commands::read_file,
            commands::search_project,
            commands::git_snapshot,
            commands::git_diff,
            commands::git_stage,
            commands::git_unstage,
            commands::git_restore,
            commands::git_commit,
            commands::git_push,
            commands::detect_local_providers,
            commands::save_provider_profile,
            commands::list_provider_profiles,
            commands::runtime_status,
            commands::runtime_create_or_resume_thread,
            commands::runtime_send_turn,
            commands::runtime_approve,
            commands::runtime_interrupt,
            commands::terminal_start,
            commands::terminal_write,
            commands::terminal_resize,
            commands::terminal_terminate,
        ])
        .run(tauri::generate_context!())
        .expect("Seeko failed to start");
}
