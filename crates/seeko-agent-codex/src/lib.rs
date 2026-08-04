use async_trait::async_trait;
use seeko_agent_api::{
    AgentEvent, AgentEventStream, AgentRuntime, ApprovalDecisionRequest, CreateThreadRequest,
    ForkThreadRequest, ResumeThreadRequest, RuntimeCapabilities, RuntimeError, RuntimeThread,
    SEEKO_IDENTITY, StartTurnRequest,
};
use serde_json::{Value, json};
use std::{collections::HashMap, path::PathBuf, process::Stdio, sync::Arc, time::Duration};
use tokio::{
    io::{AsyncBufReadExt, AsyncWriteExt, BufReader},
    process::{Child, ChildStdin, Command},
    sync::{Mutex, broadcast, oneshot},
    time::timeout,
};
use tracing::{debug, error, warn};

type EventSink = Arc<dyn Fn(AgentEvent) + Send + Sync>;
type PendingResponse = oneshot::Sender<Result<Value, String>>;

struct RuntimeProcess {
    stdin: Mutex<ChildStdin>,
    child: Mutex<Option<Child>>,
    pending: Mutex<HashMap<u64, PendingResponse>>,
    next_id: Mutex<u64>,
    events: broadcast::Sender<AgentEvent>,
    sink: EventSink,
}

#[derive(Clone)]
pub struct CodexRuntime {
    process: Arc<RuntimeProcess>,
}

impl CodexRuntime {
    pub async fn connect(
        executable: Option<PathBuf>,
        sink: EventSink,
    ) -> Result<Self, RuntimeError> {
        let executable = executable.unwrap_or_else(resolve_runtime_executable);
        let mut child = Command::new(&executable)
            .arg("app-server")
            .arg("--stdio")
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .kill_on_drop(true)
            .spawn()
            .map_err(|error| {
                RuntimeError::Unavailable(format!("{} ({error})", executable.display()))
            })?;

        let stdin = child
            .stdin
            .take()
            .ok_or_else(|| RuntimeError::Unavailable("runtime stdin could not be opened".into()))?;
        let stdout = child.stdout.take().ok_or_else(|| {
            RuntimeError::Unavailable("runtime stdout could not be opened".into())
        })?;
        let stderr = child.stderr.take().ok_or_else(|| {
            RuntimeError::Unavailable("runtime stderr could not be opened".into())
        })?;
        let (events, _) = broadcast::channel(512);
        let process = Arc::new(RuntimeProcess {
            stdin: Mutex::new(stdin),
            child: Mutex::new(Some(child)),
            pending: Mutex::new(HashMap::new()),
            next_id: Mutex::new(1),
            events,
            sink,
        });

        spawn_stdout_reader(process.clone(), stdout);
        spawn_stderr_reader(stderr);

        let runtime = Self { process };
        let initialized = runtime
            .request(
                "initialize",
                json!({
                    "clientInfo": {
                        "name": "seeko",
                        "title": "Seeko",
                        "version": env!("CARGO_PKG_VERSION")
                    },
                    "capabilities": {
                        "experimentalApi": true
                    }
                }),
            )
            .await?;
        runtime.notify("initialized", json!({})).await?;
        runtime.emit(AgentEvent::SessionStarted(initialized));
        Ok(runtime)
    }

    pub fn subscribe(&self) -> AgentEventStream {
        self.process.events.subscribe()
    }

    async fn request(&self, method: &str, params: Value) -> Result<Value, RuntimeError> {
        let id = {
            let mut next_id = self.process.next_id.lock().await;
            let id = *next_id;
            *next_id += 1;
            id
        };
        let (sender, receiver) = oneshot::channel();
        self.process.pending.lock().await.insert(id, sender);
        let payload = json!({ "id": id, "method": method, "params": params });
        if let Err(error) = self.write_message(&payload).await {
            self.process.pending.lock().await.remove(&id);
            return Err(error);
        }
        match timeout(Duration::from_secs(30), receiver).await {
            Ok(Ok(Ok(value))) => Ok(value),
            Ok(Ok(Err(message))) => Err(RuntimeError::Protocol(message)),
            Ok(Err(_)) => Err(RuntimeError::Stopped),
            Err(_) => {
                self.process.pending.lock().await.remove(&id);
                Err(RuntimeError::Timeout)
            }
        }
    }

    async fn notify(&self, method: &str, params: Value) -> Result<(), RuntimeError> {
        self.write_message(&json!({ "method": method, "params": params }))
            .await
    }

    async fn write_message(&self, payload: &Value) -> Result<(), RuntimeError> {
        let mut line = serde_json::to_vec(payload)
            .map_err(|error| RuntimeError::Protocol(error.to_string()))?;
        line.push(b'\n');
        let mut stdin = self.process.stdin.lock().await;
        stdin
            .write_all(&line)
            .await
            .map_err(|error| RuntimeError::Unavailable(error.to_string()))?;
        stdin
            .flush()
            .await
            .map_err(|error| RuntimeError::Unavailable(error.to_string()))
    }

    fn emit(&self, event: AgentEvent) {
        let _ = self.process.events.send(event.clone());
        (self.process.sink)(event);
    }

    fn runtime_thread(result: Value) -> Result<RuntimeThread, RuntimeError> {
        let thread = result
            .get("thread")
            .cloned()
            .ok_or_else(|| RuntimeError::Protocol("thread response was missing thread".into()))?;
        let id = thread
            .get("id")
            .and_then(Value::as_str)
            .ok_or_else(|| RuntimeError::Protocol("thread response was missing id".into()))?
            .to_string();
        Ok(RuntimeThread {
            id,
            model: result
                .get("model")
                .and_then(Value::as_str)
                .map(str::to_string),
            provider: result
                .get("modelProvider")
                .and_then(Value::as_str)
                .map(str::to_string),
            raw: result,
        })
    }
}

#[async_trait]
impl AgentRuntime for CodexRuntime {
    async fn capabilities(&self) -> Result<RuntimeCapabilities, RuntimeError> {
        Ok(RuntimeCapabilities {
            protocol_version: "app-server-v2".into(),
            thread_resume: true,
            thread_fork: true,
            approvals: true,
            mcp: true,
        })
    }

    async fn create_thread(
        &self,
        request: CreateThreadRequest,
    ) -> Result<RuntimeThread, RuntimeError> {
        let result = self
            .request(
                "thread/start",
                json!({
                    "cwd": request.cwd,
                    "model": request.model,
                    "modelProvider": request.model_provider,
                    "approvalPolicy": request.approval_policy,
                    "approvalsReviewer": "user",
                    "sandbox": sandbox_mode(&request.sandbox),
                    "serviceName": "seeko",
                    "personality": "pragmatic",
                    "developerInstructions": SEEKO_IDENTITY,
                    "sessionStartSource": "startup"
                }),
            )
            .await?;
        Self::runtime_thread(result)
    }

    async fn resume_thread(
        &self,
        request: ResumeThreadRequest,
    ) -> Result<RuntimeThread, RuntimeError> {
        let result = self
            .request(
                "thread/resume",
                json!({
                    "threadId": request.runtime_thread_id,
                    "cwd": request.cwd,
                    "developerInstructions": SEEKO_IDENTITY,
                    "personality": "pragmatic"
                }),
            )
            .await?;
        Self::runtime_thread(result)
    }

    async fn fork_thread(&self, request: ForkThreadRequest) -> Result<RuntimeThread, RuntimeError> {
        let result = self
            .request(
                "thread/fork",
                json!({
                    "threadId": request.runtime_thread_id,
                    "cwd": request.cwd,
                    "developerInstructions": SEEKO_IDENTITY,
                    "personality": "pragmatic"
                }),
            )
            .await?;
        Self::runtime_thread(result)
    }

    async fn start_turn(
        &self,
        request: StartTurnRequest,
    ) -> Result<AgentEventStream, RuntimeError> {
        let stream = self.subscribe();
        self.request(
            "turn/start",
            json!({
                "threadId": request.runtime_thread_id,
                "input": [{ "type": "text", "text": request.text }],
                "cwd": request.cwd,
                "model": request.model,
                "approvalPolicy": request.approval_policy,
                "approvalsReviewer": "user",
                "sandboxPolicy": sandbox_policy(&request.sandbox)
            }),
        )
        .await?;
        Ok(stream)
    }

    async fn approve(&self, request: ApprovalDecisionRequest) -> Result<(), RuntimeError> {
        self.write_message(&json!({
            "id": request.request_id,
            "result": { "decision": request.decision.as_wire_value() }
        }))
        .await
    }

    async fn interrupt(&self, thread_id: String) -> Result<(), RuntimeError> {
        self.request("turn/interrupt", json!({ "threadId": thread_id }))
            .await
            .map(|_| ())
    }

    async fn shutdown(&self) -> Result<(), RuntimeError> {
        let mut child = self.process.child.lock().await;
        if let Some(child) = child.as_mut() {
            child
                .start_kill()
                .map_err(|error| RuntimeError::Unavailable(error.to_string()))?;
            let _ = timeout(Duration::from_secs(3), child.wait()).await;
        }
        *child = None;
        Ok(())
    }
}

fn resolve_runtime_executable() -> PathBuf {
    if let Ok(path) = std::env::var("SEEKO_AGENT_PATH") {
        return PathBuf::from(path);
    }
    if let Ok(current) = std::env::current_exe()
        && let Some(directory) = current.parent()
    {
        let bundled = directory.join(if cfg!(windows) {
            "seeko-agent.exe"
        } else {
            "seeko-agent"
        });
        if bundled.is_file() {
            return bundled;
        }
    }
    PathBuf::from(if cfg!(windows) { "codex.exe" } else { "codex" })
}

fn sandbox_policy(mode: &str) -> Value {
    match mode {
        "readOnly" => json!({ "type": "readOnly", "networkAccess": false }),
        "dangerFullAccess" => json!({ "type": "dangerFullAccess" }),
        _ => json!({ "type": "workspaceWrite", "writableRoots": [], "networkAccess": false }),
    }
}

fn sandbox_mode(mode: &str) -> &'static str {
    match mode {
        "readOnly" => "read-only",
        "dangerFullAccess" => "danger-full-access",
        _ => "workspace-write",
    }
}

fn spawn_stdout_reader(process: Arc<RuntimeProcess>, stdout: tokio::process::ChildStdout) {
    tokio::spawn(async move {
        let mut lines = BufReader::new(stdout).lines();
        loop {
            match lines.next_line().await {
                Ok(Some(line)) => match serde_json::from_str::<Value>(&line) {
                    Ok(message) => handle_message(&process, message).await,
                    Err(error) => warn!(%error, "ignored malformed runtime stdout line"),
                },
                Ok(None) => break,
                Err(error) => {
                    error!(%error, "runtime stdout failed");
                    break;
                }
            }
        }
        let event = AgentEvent::RuntimeStatus(json!({
            "status": "stopped",
            "message": "The Seeko agent runtime stopped. Restart it before sending another turn."
        }));
        let _ = process.events.send(event.clone());
        (process.sink)(event);
        let mut pending = process.pending.lock().await;
        for (_, sender) in pending.drain() {
            let _ = sender.send(Err("runtime stopped".into()));
        }
    });
}

fn spawn_stderr_reader(stderr: tokio::process::ChildStderr) {
    tokio::spawn(async move {
        let mut lines = BufReader::new(stderr).lines();
        while let Ok(Some(line)) = lines.next_line().await {
            debug!(target: "seeko_agent", message = %redact_log_line(&line));
        }
    });
}

async fn handle_message(process: &Arc<RuntimeProcess>, message: Value) {
    if let Some(id) = message.get("id").and_then(Value::as_u64) {
        if message.get("result").is_some() || message.get("error").is_some() {
            if let Some(sender) = process.pending.lock().await.remove(&id) {
                let response = if let Some(error) = message.get("error") {
                    Err(error
                        .get("message")
                        .and_then(Value::as_str)
                        .unwrap_or("unknown runtime error")
                        .to_string())
                } else {
                    Ok(message.get("result").cloned().unwrap_or(Value::Null))
                };
                let _ = sender.send(response);
            }
            return;
        }
        if message.get("method").is_some() {
            let mut params = message.get("params").cloned().unwrap_or_else(|| json!({}));
            if let Some(object) = params.as_object_mut() {
                object.insert("requestId".into(), Value::from(id));
                object.insert(
                    "method".into(),
                    message.get("method").cloned().unwrap_or(Value::Null),
                );
            }
            emit_process(process, AgentEvent::ApprovalRequired(params));
            return;
        }
    }

    let method = message
        .get("method")
        .and_then(Value::as_str)
        .unwrap_or_default();
    let params = message.get("params").cloned().unwrap_or(Value::Null);
    emit_process(process, normalize_event(method, params));
}

fn emit_process(process: &Arc<RuntimeProcess>, event: AgentEvent) {
    let _ = process.events.send(event.clone());
    (process.sink)(event);
}

pub fn normalize_event(method: &str, params: Value) -> AgentEvent {
    match method {
        "thread/started" => AgentEvent::ThreadStarted(params),
        "turn/started" => AgentEvent::TurnStarted(params),
        "item/agentMessage/delta" => AgentEvent::TextDelta(params),
        "item/plan/delta" | "item/plan/updated" => AgentEvent::PlanUpdated(params),
        "item/commandExecution/outputDelta" => AgentEvent::CommandOutput(params),
        "turn/diff/updated" => AgentEvent::DiffUpdated(params),
        "thread/tokenUsage/updated" => AgentEvent::ContextUpdated(params),
        "turn/completed" => AgentEvent::TurnCompleted(params),
        "turn/interrupted" => AgentEvent::Interrupted(params),
        "error" => AgentEvent::Failed(params),
        "item/started" => normalize_item(params, true),
        "item/completed" => normalize_item(params, false),
        _ => AgentEvent::Raw(json!({ "method": method, "params": params })),
    }
}

fn normalize_item(params: Value, started: bool) -> AgentEvent {
    let item_type = params
        .get("item")
        .and_then(|item| item.get("type"))
        .and_then(Value::as_str)
        .unwrap_or_default();
    match (item_type, started) {
        ("commandExecution", true) => AgentEvent::CommandStarted(params),
        ("commandExecution", false) => AgentEvent::CommandFinished(params),
        ("fileChange", _) => AgentEvent::FileChanged(params),
        ("fileRead", _) => AgentEvent::FileRead(params),
        ("mcpToolCall", true) | ("dynamicToolCall", true) => AgentEvent::ToolStarted(params),
        ("mcpToolCall", false) | ("dynamicToolCall", false) => AgentEvent::ToolOutput(params),
        _ if started => AgentEvent::ToolStarted(params),
        _ => AgentEvent::ToolOutput(params),
    }
}

fn redact_log_line(line: &str) -> String {
    let mut redacted = line.to_string();
    for marker in ["sk-", "Bearer ", "api_key=", "apiKey\":\""] {
        if let Some(index) = redacted.find(marker) {
            redacted.truncate(index + marker.len());
            redacted.push_str("[REDACTED]");
        }
    }
    redacted
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normalizes_text_delta() {
        let event = normalize_event(
            "item/agentMessage/delta",
            json!({ "threadId": "thread", "delta": "hello" }),
        );
        assert!(matches!(event, AgentEvent::TextDelta(_)));
    }

    #[test]
    fn redacts_provider_tokens() {
        assert_eq!(
            redact_log_line("Authorization: Bearer secret"),
            "Authorization: Bearer [REDACTED]"
        );
    }

    #[test]
    fn maps_thread_sandbox_modes_to_current_wire_values() {
        assert_eq!(sandbox_mode("readOnly"), "read-only");
        assert_eq!(sandbox_mode("workspaceWrite"), "workspace-write");
        assert_eq!(sandbox_mode("dangerFullAccess"), "danger-full-access");
    }
}
