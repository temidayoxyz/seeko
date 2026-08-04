use crate::models::{
    AppSnapshot, CreateProviderProfile, Message, MessagePart, Project, ProviderProfile,
    ThreadSummary,
};
use chrono::Utc;
use rusqlite::{Connection, OptionalExtension, params};
use serde_json::Value;
use std::{path::Path, sync::Mutex};
use thiserror::Error;
use ulid::Ulid;

const MIGRATION: &str = include_str!("../../../migrations/0001_initial.sql");

#[derive(Debug, Error)]
pub enum StoreError {
    #[error("local data store error: {0}")]
    Database(#[from] rusqlite::Error),
    #[error("invalid local data: {0}")]
    Data(#[from] serde_json::Error),
    #[error("project folder is unavailable: {0}")]
    InvalidProject(String),
    #[error("local data store is busy")]
    Busy,
}

pub struct Store {
    connection: Mutex<Connection>,
}

impl Store {
    pub fn open(path: &Path) -> Result<Self, StoreError> {
        if let Some(parent) = path.parent() {
            std::fs::create_dir_all(parent)
                .map_err(|error| StoreError::InvalidProject(error.to_string()))?;
        }
        let connection = Connection::open(path)?;
        connection.busy_timeout(std::time::Duration::from_secs(3))?;
        connection.execute_batch(MIGRATION)?;
        Ok(Self {
            connection: Mutex::new(connection),
        })
    }

    pub fn add_project(&self, path: &Path) -> Result<Project, StoreError> {
        let canonical = path
            .canonicalize()
            .map_err(|error| StoreError::InvalidProject(error.to_string()))?;
        if !canonical.is_dir() {
            return Err(StoreError::InvalidProject(
                "the selected path is not a folder".into(),
            ));
        }
        let root_path = canonical.to_string_lossy().to_string();
        let display_name = canonical
            .file_name()
            .and_then(|name| name.to_str())
            .unwrap_or("Project")
            .to_string();
        let now = Utc::now().to_rfc3339();
        let is_git = canonical.join(".git").exists();
        let connection = self.connection.lock().map_err(|_| StoreError::Busy)?;
        connection.execute(
            "INSERT INTO projects (id, display_name, root_path, is_git, created_at, last_opened_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?5)
             ON CONFLICT(root_path) DO UPDATE SET last_opened_at = excluded.last_opened_at, is_git = excluded.is_git",
            params![Ulid::new().to_string(), display_name, root_path, is_git, now],
        )?;
        Self::project_by_path(&connection, &root_path)?.ok_or_else(|| {
            StoreError::InvalidProject("project could not be loaded after saving".into())
        })
    }

    pub fn remove_project(&self, project_id: &str) -> Result<(), StoreError> {
        let connection = self.connection.lock().map_err(|_| StoreError::Busy)?;
        connection.execute("DELETE FROM projects WHERE id = ?1", params![project_id])?;
        Ok(())
    }

    pub fn project(&self, project_id: &str) -> Result<Option<Project>, StoreError> {
        let connection = self.connection.lock().map_err(|_| StoreError::Busy)?;
        connection
            .query_row(
                "SELECT id, display_name, root_path, is_git, pinned, trusted, last_opened_at
                 FROM projects WHERE id = ?1",
                params![project_id],
                |row| {
                    Ok(Project {
                        id: row.get(0)?,
                        display_name: row.get(1)?,
                        root_path: row.get(2)?,
                        is_git: row.get(3)?,
                        pinned: row.get(4)?,
                        trusted: row.get(5)?,
                        last_opened_at: row.get(6)?,
                    })
                },
            )
            .optional()
            .map_err(Into::into)
    }

    pub fn set_project_pinned(&self, project_id: &str, pinned: bool) -> Result<(), StoreError> {
        let connection = self.connection.lock().map_err(|_| StoreError::Busy)?;
        connection.execute(
            "UPDATE projects SET pinned = ?2 WHERE id = ?1",
            params![project_id, pinned],
        )?;
        Ok(())
    }

    pub fn create_thread(
        &self,
        project_id: &str,
        title: &str,
        provider: Option<&str>,
        model: Option<&str>,
        parent: Option<&str>,
    ) -> Result<ThreadSummary, StoreError> {
        let id = Ulid::new().to_string();
        let now = Utc::now().to_rfc3339();
        let title = if title.trim().is_empty() {
            "New thread"
        } else {
            title.trim()
        };
        let mut connection = self.connection.lock().map_err(|_| StoreError::Busy)?;
        let transaction = connection.transaction()?;
        transaction.execute(
            "INSERT INTO threads (id, project_id, title, selected_provider, selected_model, created_at, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6)",
            params![id, project_id, title, provider, model, now],
        )?;
        if let Some(parent_id) = parent {
            transaction.execute(
                "INSERT INTO thread_relationships (parent_thread_id, child_thread_id, relationship_type)
                 VALUES (?1, ?2, 'fork')",
                params![parent_id, id],
            )?;
        }
        transaction.commit()?;
        Ok(ThreadSummary {
            id,
            project_id: project_id.into(),
            title: title.into(),
            selected_provider: provider.map(str::to_string),
            selected_model: model.map(str::to_string),
            runtime_thread_id: None,
            parent_thread_id: parent.map(str::to_string),
            updated_at: now,
        })
    }

    pub fn rename_thread(&self, thread_id: &str, title: &str) -> Result<(), StoreError> {
        let connection = self.connection.lock().map_err(|_| StoreError::Busy)?;
        connection.execute(
            "UPDATE threads SET title = ?2, updated_at = ?3 WHERE id = ?1",
            params![thread_id, title.trim(), Utc::now().to_rfc3339()],
        )?;
        Ok(())
    }

    pub fn archive_thread(&self, thread_id: &str) -> Result<(), StoreError> {
        let connection = self.connection.lock().map_err(|_| StoreError::Busy)?;
        connection.execute(
            "UPDATE threads SET archived = 1, updated_at = ?2 WHERE id = ?1",
            params![thread_id, Utc::now().to_rfc3339()],
        )?;
        Ok(())
    }

    pub fn set_runtime_thread(
        &self,
        thread_id: &str,
        runtime_thread_id: &str,
    ) -> Result<(), StoreError> {
        let connection = self.connection.lock().map_err(|_| StoreError::Busy)?;
        connection.execute(
            "INSERT INTO runtime_threads (thread_id, runtime_name, runtime_thread_id, runtime_build)
             VALUES (?1, 'seeko-agent', ?2, '0.146.0-e363b08')
             ON CONFLICT(thread_id) DO UPDATE SET runtime_thread_id = excluded.runtime_thread_id,
               runtime_build = excluded.runtime_build, restored_at = excluded.restored_at",
            params![thread_id, runtime_thread_id],
        )?;
        Ok(())
    }

    pub fn save_message(
        &self,
        thread_id: &str,
        role: &str,
        parts: &[MessagePart],
    ) -> Result<Message, StoreError> {
        let id = Ulid::new().to_string();
        let now = Utc::now().to_rfc3339();
        let mut connection = self.connection.lock().map_err(|_| StoreError::Busy)?;
        let transaction = connection.transaction()?;
        transaction.execute(
            "INSERT INTO messages (id, thread_id, role, created_at) VALUES (?1, ?2, ?3, ?4)",
            params![id, thread_id, role, now],
        )?;
        for (ordinal, part) in parts.iter().enumerate() {
            transaction.execute(
                "INSERT INTO message_parts (id, message_id, ordinal, part_type, content_json)
                 VALUES (?1, ?2, ?3, ?4, ?5)",
                params![
                    Ulid::new().to_string(),
                    id,
                    ordinal as i64,
                    part.part_type,
                    serde_json::to_string(&part.content)?
                ],
            )?;
        }
        transaction.execute(
            "UPDATE threads SET updated_at = ?2 WHERE id = ?1",
            params![thread_id, now],
        )?;
        transaction.commit()?;
        Ok(Message {
            id,
            thread_id: thread_id.into(),
            role: role.into(),
            parts: parts.to_vec(),
            created_at: now,
        })
    }

    pub fn load_snapshot(
        &self,
        selected_project: Option<&str>,
        selected_thread: Option<&str>,
    ) -> Result<AppSnapshot, StoreError> {
        let connection = self.connection.lock().map_err(|_| StoreError::Busy)?;
        let projects = Self::list_projects(&connection)?;
        let project_id = selected_project
            .map(str::to_string)
            .or_else(|| projects.first().map(|project| project.id.clone()));
        let threads = match project_id.as_deref() {
            Some(project_id) => Self::list_threads(&connection, project_id)?,
            None => Vec::new(),
        };
        let thread_id = selected_thread
            .map(str::to_string)
            .or_else(|| threads.first().map(|thread| thread.id.clone()));
        let messages = match thread_id.as_deref() {
            Some(thread_id) => Self::list_messages(&connection, thread_id)?,
            None => Vec::new(),
        };
        Ok(AppSnapshot {
            projects,
            threads,
            messages,
        })
    }

    pub fn record_agent_event(
        &self,
        thread_id: Option<&str>,
        turn_id: Option<&str>,
        event_type: &str,
        payload: &Value,
    ) -> Result<(), StoreError> {
        let connection = self.connection.lock().map_err(|_| StoreError::Busy)?;
        connection.execute(
            "INSERT INTO agent_events (id, thread_id, turn_id, event_type, payload_json, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            params![
                Ulid::new().to_string(),
                thread_id,
                turn_id,
                event_type,
                serde_json::to_string(payload)?,
                Utc::now().to_rfc3339()
            ],
        )?;
        connection.execute(
            "DELETE FROM agent_events WHERE id IN (
               SELECT id FROM agent_events ORDER BY created_at DESC LIMIT -1 OFFSET 10000
             )",
            [],
        )?;
        Ok(())
    }

    pub fn save_provider_profile(
        &self,
        input: &CreateProviderProfile,
        secret_reference: Option<&str>,
    ) -> Result<ProviderProfile, StoreError> {
        let id = Ulid::new().to_string();
        let now = Utc::now().to_rfc3339();
        let connection = self.connection.lock().map_err(|_| StoreError::Busy)?;
        connection.execute(
            "INSERT INTO provider_profiles
             (id, name, provider_type, base_url, secret_reference, created_at, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6)",
            params![
                id,
                input.name,
                input.provider_type,
                input.base_url,
                secret_reference,
                now
            ],
        )?;
        Ok(ProviderProfile {
            id,
            name: input.name.clone(),
            provider_type: input.provider_type.clone(),
            base_url: input.base_url.clone(),
            enabled: true,
            is_default: false,
            has_secret: secret_reference.is_some(),
        })
    }

    pub fn list_provider_profiles(&self) -> Result<Vec<ProviderProfile>, StoreError> {
        let connection = self.connection.lock().map_err(|_| StoreError::Busy)?;
        let mut statement = connection.prepare(
            "SELECT id, name, provider_type, base_url, enabled, is_default,
                    secret_reference IS NOT NULL
             FROM provider_profiles ORDER BY is_default DESC, name",
        )?;
        let rows = statement.query_map([], |row| {
            Ok(ProviderProfile {
                id: row.get(0)?,
                name: row.get(1)?,
                provider_type: row.get(2)?,
                base_url: row.get(3)?,
                enabled: row.get(4)?,
                is_default: row.get(5)?,
                has_secret: row.get(6)?,
            })
        })?;
        rows.collect::<Result<Vec<_>, _>>().map_err(Into::into)
    }

    fn project_by_path(
        connection: &Connection,
        root_path: &str,
    ) -> Result<Option<Project>, StoreError> {
        connection
            .query_row(
                "SELECT id, display_name, root_path, is_git, pinned, trusted, last_opened_at
                 FROM projects WHERE root_path = ?1",
                params![root_path],
                |row| {
                    Ok(Project {
                        id: row.get(0)?,
                        display_name: row.get(1)?,
                        root_path: row.get(2)?,
                        is_git: row.get(3)?,
                        pinned: row.get(4)?,
                        trusted: row.get(5)?,
                        last_opened_at: row.get(6)?,
                    })
                },
            )
            .optional()
            .map_err(Into::into)
    }

    fn list_projects(connection: &Connection) -> Result<Vec<Project>, StoreError> {
        let mut statement = connection.prepare(
            "SELECT id, display_name, root_path, is_git, pinned, trusted, last_opened_at
             FROM projects ORDER BY pinned DESC, last_opened_at DESC",
        )?;
        let rows = statement.query_map([], |row| {
            Ok(Project {
                id: row.get(0)?,
                display_name: row.get(1)?,
                root_path: row.get(2)?,
                is_git: row.get(3)?,
                pinned: row.get(4)?,
                trusted: row.get(5)?,
                last_opened_at: row.get(6)?,
            })
        })?;
        rows.collect::<Result<Vec<_>, _>>().map_err(Into::into)
    }

    fn list_threads(
        connection: &Connection,
        project_id: &str,
    ) -> Result<Vec<ThreadSummary>, StoreError> {
        let mut statement = connection.prepare(
            "SELECT t.id, t.project_id, t.title, t.selected_provider, t.selected_model,
                    r.runtime_thread_id, rel.parent_thread_id, t.updated_at
             FROM threads t
             LEFT JOIN runtime_threads r ON r.thread_id = t.id
             LEFT JOIN thread_relationships rel ON rel.child_thread_id = t.id
             WHERE t.project_id = ?1 AND t.archived = 0
             ORDER BY t.updated_at DESC",
        )?;
        let rows = statement.query_map(params![project_id], |row| {
            Ok(ThreadSummary {
                id: row.get(0)?,
                project_id: row.get(1)?,
                title: row.get(2)?,
                selected_provider: row.get(3)?,
                selected_model: row.get(4)?,
                runtime_thread_id: row.get(5)?,
                parent_thread_id: row.get(6)?,
                updated_at: row.get(7)?,
            })
        })?;
        rows.collect::<Result<Vec<_>, _>>().map_err(Into::into)
    }

    fn list_messages(connection: &Connection, thread_id: &str) -> Result<Vec<Message>, StoreError> {
        let mut statement = connection.prepare(
            "SELECT id, role, created_at FROM messages WHERE thread_id = ?1 ORDER BY created_at, id",
        )?;
        let message_rows = statement.query_map(params![thread_id], |row| {
            Ok((
                row.get::<_, String>(0)?,
                row.get::<_, String>(1)?,
                row.get::<_, String>(2)?,
            ))
        })?;
        let mut messages = Vec::new();
        for row in message_rows {
            let (id, role, created_at) = row?;
            let mut parts_statement = connection.prepare(
                "SELECT part_type, content_json FROM message_parts WHERE message_id = ?1 ORDER BY ordinal",
            )?;
            let part_rows = parts_statement.query_map(params![id], |row| {
                Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?))
            })?;
            let mut parts = Vec::new();
            for part in part_rows {
                let (part_type, content_json) = part?;
                parts.push(MessagePart {
                    part_type,
                    content: serde_json::from_str(&content_json)?,
                });
            }
            messages.push(Message {
                id,
                thread_id: thread_id.into(),
                role,
                parts,
                created_at,
            });
        }
        Ok(messages)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn creates_structured_messages() {
        let store = Store::open(Path::new(":memory:")).unwrap();
        let root = std::env::current_dir().unwrap();
        let project = store.add_project(&root).unwrap();
        let thread = store
            .create_thread(&project.id, "Test", None, None, None)
            .unwrap();
        store
            .save_message(
                &thread.id,
                "user",
                &[MessagePart {
                    part_type: "text".into(),
                    content: serde_json::json!({ "text": "Hello" }),
                }],
            )
            .unwrap();
        let snapshot = store
            .load_snapshot(Some(&project.id), Some(&thread.id))
            .unwrap();
        assert_eq!(snapshot.messages.len(), 1);
        assert_eq!(snapshot.messages[0].parts[0].part_type, "text");
    }
}
