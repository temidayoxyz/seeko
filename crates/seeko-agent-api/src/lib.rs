use async_trait::async_trait;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use thiserror::Error;
use tokio::sync::broadcast;

pub const SEEKO_IDENTITY: &str = r#"You are Seeko, the coding assistant inside the Seeko desktop workspace.

Your job is to help the user understand, build, debug, test, and maintain software in the selected project.

Your product identity is Seeko. Do not introduce yourself using the name of the internal runtime, harness, dependency, or framework used to implement Seeko.

When asked which language model is active, accurately identify the configured model and provider when available. Do not claim that the underlying model was created by Seeko.

Protect the user's files, credentials, Git history, and external accounts. Ask for approval before consequential actions according to the active permission policy."#;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct RuntimeCapabilities {
    pub protocol_version: String,
    pub thread_resume: bool,
    pub thread_fork: bool,
    pub approvals: bool,
    pub mcp: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateThreadRequest {
    pub cwd: String,
    pub model: Option<String>,
    pub model_provider: Option<String>,
    pub approval_policy: String,
    pub sandbox: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ResumeThreadRequest {
    pub runtime_thread_id: String,
    pub cwd: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ForkThreadRequest {
    pub runtime_thread_id: String,
    pub cwd: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StartTurnRequest {
    pub runtime_thread_id: String,
    pub text: String,
    pub model: Option<String>,
    pub cwd: String,
    pub approval_policy: String,
    pub sandbox: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RuntimeThread {
    pub id: String,
    pub model: Option<String>,
    pub provider: Option<String>,
    pub raw: Value,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ApprovalDecisionRequest {
    pub request_id: u64,
    pub decision: ApprovalDecision,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum ApprovalDecision {
    Accept,
    AcceptForSession,
    Decline,
    Cancel,
}

impl ApprovalDecision {
    pub fn as_wire_value(&self) -> &'static str {
        match self {
            Self::Accept => "accept",
            Self::AcceptForSession => "acceptForSession",
            Self::Decline => "decline",
            Self::Cancel => "cancel",
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "type", content = "payload", rename_all = "camelCase")]
pub enum AgentEvent {
    SessionStarted(Value),
    ThreadStarted(Value),
    TurnStarted(Value),
    TextDelta(Value),
    PlanUpdated(Value),
    ToolRequested(Value),
    ApprovalRequired(Value),
    ToolStarted(Value),
    ToolOutput(Value),
    FileRead(Value),
    FileChanged(Value),
    CommandStarted(Value),
    CommandOutput(Value),
    CommandFinished(Value),
    ContextUpdated(Value),
    DiffUpdated(Value),
    TurnCompleted(Value),
    Interrupted(Value),
    Failed(Value),
    RuntimeStatus(Value),
    Raw(Value),
}

pub type AgentEventStream = broadcast::Receiver<AgentEvent>;

#[derive(Debug, Error)]
pub enum RuntimeError {
    #[error("the Seeko agent runtime is unavailable: {0}")]
    Unavailable(String),
    #[error("the Seeko agent runtime returned an error: {0}")]
    Protocol(String),
    #[error("the Seeko agent runtime timed out")]
    Timeout,
    #[error("the Seeko agent runtime stopped unexpectedly")]
    Stopped,
}

#[async_trait]
pub trait AgentRuntime: Send + Sync {
    async fn capabilities(&self) -> Result<RuntimeCapabilities, RuntimeError>;
    async fn create_thread(
        &self,
        request: CreateThreadRequest,
    ) -> Result<RuntimeThread, RuntimeError>;
    async fn resume_thread(
        &self,
        request: ResumeThreadRequest,
    ) -> Result<RuntimeThread, RuntimeError>;
    async fn fork_thread(&self, request: ForkThreadRequest) -> Result<RuntimeThread, RuntimeError>;
    async fn start_turn(&self, request: StartTurnRequest)
    -> Result<AgentEventStream, RuntimeError>;
    async fn approve(&self, request: ApprovalDecisionRequest) -> Result<(), RuntimeError>;
    async fn interrupt(&self, thread_id: String) -> Result<(), RuntimeError>;
    async fn shutdown(&self) -> Result<(), RuntimeError>;
}
