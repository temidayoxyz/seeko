use crate::state::AppState;
use seeko_agent_api::{
    AgentEvent, AgentRuntime, ApprovalDecision, ApprovalDecisionRequest, CreateThreadRequest,
    ResumeThreadRequest, StartTurnRequest,
};
use seeko_agent_codex::CodexRuntime;
use seeko_core::{
    AppSnapshot, CreateProviderProfile, FileContent, FileEntry, GitSnapshot, LocalProvider,
    Message, MessagePart, Project, ProviderProfile, SearchHit, ThreadSummary,
};
use serde::Deserialize;
use serde_json::{Value, json};
use std::{path::PathBuf, sync::Arc};
use tauri::{AppHandle, Emitter, State};

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NewThreadInput {
    pub project_id: String,
    pub title: String,
    pub provider: Option<String>,
    pub model: Option<String>,
    pub parent_thread_id: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SendTurnInput {
    pub thread_id: String,
    pub runtime_thread_id: String,
    pub project_id: String,
    pub text: String,
    pub model: Option<String>,
    pub permission_mode: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RuntimeThreadInput {
    pub thread_id: String,
    pub project_id: String,
    pub runtime_thread_id: Option<String>,
    pub model: Option<String>,
    pub provider: Option<String>,
    pub permission_mode: String,
}

#[tauri::command]
pub fn load_snapshot(
    state: State<'_, AppState>,
    selected_project: Option<String>,
    selected_thread: Option<String>,
) -> Result<AppSnapshot, String> {
    state
        .store
        .load_snapshot(selected_project.as_deref(), selected_thread.as_deref())
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn add_project(state: State<'_, AppState>, path: String) -> Result<Project, String> {
    state
        .store
        .add_project(PathBuf::from(path).as_path())
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn remove_project(state: State<'_, AppState>, project_id: String) -> Result<(), String> {
    state
        .store
        .remove_project(&project_id)
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn set_project_pinned(
    state: State<'_, AppState>,
    project_id: String,
    pinned: bool,
) -> Result<(), String> {
    state
        .store
        .set_project_pinned(&project_id, pinned)
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn create_thread(
    state: State<'_, AppState>,
    input: NewThreadInput,
) -> Result<ThreadSummary, String> {
    state
        .store
        .create_thread(
            &input.project_id,
            &input.title,
            input.provider.as_deref(),
            input.model.as_deref(),
            input.parent_thread_id.as_deref(),
        )
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn rename_thread(
    state: State<'_, AppState>,
    thread_id: String,
    title: String,
) -> Result<(), String> {
    state
        .store
        .rename_thread(&thread_id, &title)
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn archive_thread(state: State<'_, AppState>, thread_id: String) -> Result<(), String> {
    state
        .store
        .archive_thread(&thread_id)
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn save_message(
    state: State<'_, AppState>,
    thread_id: String,
    role: String,
    parts: Vec<MessagePart>,
) -> Result<Message, String> {
    state
        .store
        .save_message(&thread_id, &role, &parts)
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn list_files(
    state: State<'_, AppState>,
    project_id: String,
) -> Result<Vec<FileEntry>, String> {
    let root = project_root(&state, &project_id)?;
    state
        .files
        .list_tree(&root)
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn read_file(
    state: State<'_, AppState>,
    project_id: String,
    path: String,
    sensitive_approved: bool,
) -> Result<FileContent, String> {
    let root = project_root(&state, &project_id)?;
    state
        .files
        .read_text(&root, PathBuf::from(path).as_path(), sensitive_approved)
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn search_project(
    state: State<'_, AppState>,
    project_id: String,
    query: String,
    regex: bool,
    case_sensitive: bool,
) -> Result<Vec<SearchHit>, String> {
    let root = project_root(&state, &project_id)?;
    state
        .files
        .search(&root, &query, regex, case_sensitive)
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn git_snapshot(state: State<'_, AppState>, project_id: String) -> Result<GitSnapshot, String> {
    let root = project_root(&state, &project_id)?;
    state.git.snapshot(&root).map_err(|error| error.to_string())
}

#[tauri::command]
pub fn git_diff(
    state: State<'_, AppState>,
    project_id: String,
    path: Option<String>,
    staged: bool,
) -> Result<String, String> {
    let root = project_root(&state, &project_id)?;
    state
        .git
        .diff(&root, path.as_deref(), staged)
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn git_stage(
    state: State<'_, AppState>,
    project_id: String,
    paths: Vec<String>,
) -> Result<(), String> {
    let root = project_root(&state, &project_id)?;
    state
        .git
        .stage(&root, &paths)
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn git_unstage(
    state: State<'_, AppState>,
    project_id: String,
    paths: Vec<String>,
) -> Result<(), String> {
    let root = project_root(&state, &project_id)?;
    state
        .git
        .unstage(&root, &paths)
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn git_restore(
    state: State<'_, AppState>,
    project_id: String,
    paths: Vec<String>,
) -> Result<(), String> {
    let root = project_root(&state, &project_id)?;
    state
        .git
        .restore(&root, &paths)
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn git_commit(
    state: State<'_, AppState>,
    project_id: String,
    message: String,
) -> Result<String, String> {
    let root = project_root(&state, &project_id)?;
    state
        .git
        .commit(&root, &message)
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn git_push(state: State<'_, AppState>, project_id: String) -> Result<(), String> {
    let root = project_root(&state, &project_id)?;
    state.git.push(&root).map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn detect_local_providers(
    state: State<'_, AppState>,
) -> Result<Vec<LocalProvider>, String> {
    Ok(state.providers.detect().await)
}

#[tauri::command]
pub fn save_provider_profile(
    state: State<'_, AppState>,
    input: CreateProviderProfile,
) -> Result<ProviderProfile, String> {
    let secret_reference =
        if let Some(secret) = input.api_key.clone().filter(|value| !value.is_empty()) {
            let reference = format!("provider:{}", ulid::Ulid::new());
            state
                .credentials
                .save(&reference, secret)
                .map_err(|error| error.to_string())?;
            Some(reference)
        } else {
            None
        };
    state
        .store
        .save_provider_profile(&input, secret_reference.as_deref())
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn list_provider_profiles(state: State<'_, AppState>) -> Result<Vec<ProviderProfile>, String> {
    state
        .store
        .list_provider_profiles()
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn runtime_status(app: AppHandle, state: State<'_, AppState>) -> Result<Value, String> {
    let runtime = ensure_runtime(&app, &state).await?;
    let capabilities = runtime
        .capabilities()
        .await
        .map_err(|error| error.to_string())?;
    serde_json::to_value(capabilities).map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn runtime_create_or_resume_thread(
    app: AppHandle,
    state: State<'_, AppState>,
    input: RuntimeThreadInput,
) -> Result<Value, String> {
    let root = project_root(&state, &input.project_id)?;
    let runtime = ensure_runtime(&app, &state).await?;
    let thread = if let Some(runtime_thread_id) = input.runtime_thread_id {
        runtime
            .resume_thread(ResumeThreadRequest {
                runtime_thread_id,
                cwd: root.to_string_lossy().into(),
            })
            .await
    } else {
        let (approval_policy, sandbox) = permission_policy(&input.permission_mode);
        runtime
            .create_thread(CreateThreadRequest {
                cwd: root.to_string_lossy().into(),
                model: input.model,
                model_provider: input.provider,
                approval_policy: approval_policy.into(),
                sandbox: sandbox.into(),
            })
            .await
    }
    .map_err(|error| error.to_string())?;
    state
        .store
        .set_runtime_thread(&input.thread_id, &thread.id)
        .map_err(|error| error.to_string())?;
    serde_json::to_value(thread).map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn runtime_send_turn(
    app: AppHandle,
    state: State<'_, AppState>,
    input: SendTurnInput,
) -> Result<(), String> {
    let root = project_root(&state, &input.project_id)?;
    let runtime = ensure_runtime(&app, &state).await?;
    state
        .store
        .save_message(
            &input.thread_id,
            "user",
            &[MessagePart {
                part_type: "text".into(),
                content: json!({ "text": input.text }),
            }],
        )
        .map_err(|error| error.to_string())?;
    let (approval_policy, sandbox) = permission_policy(&input.permission_mode);
    runtime
        .start_turn(StartTurnRequest {
            runtime_thread_id: input.runtime_thread_id,
            text: input.text,
            model: input.model,
            cwd: root.to_string_lossy().into(),
            approval_policy: approval_policy.into(),
            sandbox: sandbox.into(),
        })
        .await
        .map_err(|error| error.to_string())?;
    Ok(())
}

#[tauri::command]
pub async fn runtime_approve(
    app: AppHandle,
    state: State<'_, AppState>,
    request_id: u64,
    decision: ApprovalDecision,
) -> Result<(), String> {
    ensure_runtime(&app, &state)
        .await?
        .approve(ApprovalDecisionRequest {
            request_id,
            decision,
        })
        .await
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn runtime_interrupt(
    app: AppHandle,
    state: State<'_, AppState>,
    runtime_thread_id: String,
) -> Result<(), String> {
    ensure_runtime(&app, &state)
        .await?
        .interrupt(runtime_thread_id)
        .await
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn terminal_start(
    app: AppHandle,
    state: State<'_, AppState>,
    project_id: String,
) -> Result<String, String> {
    let root = project_root(&state, &project_id)?;
    state.terminals.start(app, &root)
}

#[tauri::command]
pub fn terminal_write(
    state: State<'_, AppState>,
    session_id: String,
    data: String,
) -> Result<(), String> {
    state.terminals.write(&session_id, &data)
}

#[tauri::command]
pub fn terminal_resize(
    state: State<'_, AppState>,
    session_id: String,
    rows: u16,
    cols: u16,
) -> Result<(), String> {
    state.terminals.resize(&session_id, rows, cols)
}

#[tauri::command]
pub fn terminal_terminate(state: State<'_, AppState>, session_id: String) -> Result<(), String> {
    state.terminals.terminate(&session_id)
}

fn project_root(state: &State<'_, AppState>, project_id: &str) -> Result<PathBuf, String> {
    state
        .store
        .project(project_id)
        .map_err(|error| error.to_string())?
        .map(|project| PathBuf::from(project.root_path))
        .ok_or_else(|| "the selected project no longer exists".to_string())
}

async fn ensure_runtime(
    app: &AppHandle,
    state: &State<'_, AppState>,
) -> Result<CodexRuntime, String> {
    let mut guard = state.runtime.lock().await;
    if let Some(runtime) = guard.as_ref() {
        return Ok(runtime.clone());
    }
    let app_handle = app.clone();
    let store = Arc::clone(&state.store);
    let runtime = CodexRuntime::connect(
        None,
        Arc::new(move |event| {
            let (event_type, payload) = event_parts(&event);
            let thread_id = payload.get("threadId").and_then(Value::as_str);
            let turn_id = payload.get("turnId").and_then(Value::as_str);
            let _ = store.record_agent_event(thread_id, turn_id, event_type, payload);
            let _ = app_handle.emit("seeko://agent-event", &event);
        }),
    )
    .await
    .map_err(|error| error.to_string())?;
    *guard = Some(runtime.clone());
    Ok(runtime)
}

fn permission_policy(mode: &str) -> (&'static str, &'static str) {
    match mode {
        "review" => ("untrusted", "readOnly"),
        "autonomous" => ("never", "dangerFullAccess"),
        _ => ("on-request", "workspaceWrite"),
    }
}

fn event_parts(event: &AgentEvent) -> (&'static str, &Value) {
    match event {
        AgentEvent::SessionStarted(value) => ("sessionStarted", value),
        AgentEvent::ThreadStarted(value) => ("threadStarted", value),
        AgentEvent::TurnStarted(value) => ("turnStarted", value),
        AgentEvent::TextDelta(value) => ("textDelta", value),
        AgentEvent::PlanUpdated(value) => ("planUpdated", value),
        AgentEvent::ToolRequested(value) => ("toolRequested", value),
        AgentEvent::ApprovalRequired(value) => ("approvalRequired", value),
        AgentEvent::ToolStarted(value) => ("toolStarted", value),
        AgentEvent::ToolOutput(value) => ("toolOutput", value),
        AgentEvent::FileRead(value) => ("fileRead", value),
        AgentEvent::FileChanged(value) => ("fileChanged", value),
        AgentEvent::CommandStarted(value) => ("commandStarted", value),
        AgentEvent::CommandOutput(value) => ("commandOutput", value),
        AgentEvent::CommandFinished(value) => ("commandFinished", value),
        AgentEvent::ContextUpdated(value) => ("contextUpdated", value),
        AgentEvent::DiffUpdated(value) => ("diffUpdated", value),
        AgentEvent::TurnCompleted(value) => ("turnCompleted", value),
        AgentEvent::Interrupted(value) => ("interrupted", value),
        AgentEvent::Failed(value) => ("failed", value),
        AgentEvent::RuntimeStatus(value) => ("runtimeStatus", value),
        AgentEvent::Raw(value) => ("raw", value),
    }
}

#[cfg(test)]
mod tests {
    use super::permission_policy;

    #[test]
    fn maps_permission_modes_to_supported_codex_policies() {
        assert_eq!(permission_policy("review"), ("untrusted", "readOnly"));
        assert_eq!(
            permission_policy("balanced"),
            ("on-request", "workspaceWrite")
        );
        assert_eq!(
            permission_policy("autonomous"),
            ("never", "dangerFullAccess")
        );
    }
}
