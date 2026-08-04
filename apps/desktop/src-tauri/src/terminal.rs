use portable_pty::{Child, CommandBuilder, MasterPty, PtySize, native_pty_system};
use serde::Serialize;
use std::{
    collections::HashMap,
    io::{Read, Write},
    path::Path,
    sync::{Arc, Mutex},
    thread,
};
use tauri::{AppHandle, Emitter};
use ulid::Ulid;

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TerminalOutput {
    pub session_id: String,
    pub data: String,
}

pub struct TerminalSession {
    master: Box<dyn MasterPty + Send>,
    writer: Arc<Mutex<Box<dyn Write + Send>>>,
    child: Box<dyn Child + Send + Sync>,
}

#[derive(Default)]
pub struct TerminalManager {
    sessions: Mutex<HashMap<String, TerminalSession>>,
}

impl TerminalManager {
    pub fn start(&self, app: AppHandle, cwd: &Path) -> Result<String, String> {
        let pair = native_pty_system()
            .openpty(PtySize {
                rows: 28,
                cols: 120,
                pixel_width: 0,
                pixel_height: 0,
            })
            .map_err(|error| error.to_string())?;
        let shell = default_shell();
        let mut command = CommandBuilder::new(shell);
        command.cwd(cwd);
        let child = pair
            .slave
            .spawn_command(command)
            .map_err(|error| error.to_string())?;
        let mut reader = pair
            .master
            .try_clone_reader()
            .map_err(|error| error.to_string())?;
        let writer = Arc::new(Mutex::new(
            pair.master
                .take_writer()
                .map_err(|error| error.to_string())?,
        ));
        let session_id = Ulid::new().to_string();
        let event_session_id = session_id.clone();
        thread::spawn(move || {
            let mut buffer = [0_u8; 8_192];
            loop {
                match reader.read(&mut buffer) {
                    Ok(0) => break,
                    Ok(read) => {
                        let _ = app.emit(
                            "seeko://terminal-output",
                            TerminalOutput {
                                session_id: event_session_id.clone(),
                                data: String::from_utf8_lossy(&buffer[..read]).to_string(),
                            },
                        );
                    }
                    Err(_) => break,
                }
            }
        });
        self.sessions
            .lock()
            .map_err(|_| "terminal state is busy".to_string())?
            .insert(
                session_id.clone(),
                TerminalSession {
                    master: pair.master,
                    writer,
                    child,
                },
            );
        Ok(session_id)
    }

    pub fn write(&self, session_id: &str, data: &str) -> Result<(), String> {
        let sessions = self
            .sessions
            .lock()
            .map_err(|_| "terminal state is busy".to_string())?;
        let session = sessions
            .get(session_id)
            .ok_or_else(|| "terminal session no longer exists".to_string())?;
        let mut writer = session
            .writer
            .lock()
            .map_err(|_| "terminal input is busy".to_string())?;
        writer
            .write_all(data.as_bytes())
            .and_then(|_| writer.flush())
            .map_err(|error| error.to_string())
    }

    pub fn resize(&self, session_id: &str, rows: u16, cols: u16) -> Result<(), String> {
        let sessions = self
            .sessions
            .lock()
            .map_err(|_| "terminal state is busy".to_string())?;
        let session = sessions
            .get(session_id)
            .ok_or_else(|| "terminal session no longer exists".to_string())?;
        session
            .master
            .resize(PtySize {
                rows,
                cols,
                pixel_width: 0,
                pixel_height: 0,
            })
            .map_err(|error| error.to_string())
    }

    pub fn terminate(&self, session_id: &str) -> Result<(), String> {
        let mut session = self
            .sessions
            .lock()
            .map_err(|_| "terminal state is busy".to_string())?
            .remove(session_id)
            .ok_or_else(|| "terminal session no longer exists".to_string())?;
        session.child.kill().map_err(|error| error.to_string())?;
        let _ = session.child.wait();
        Ok(())
    }
}

fn default_shell() -> String {
    if cfg!(windows) {
        std::env::var("COMSPEC").unwrap_or_else(|_| "powershell.exe".into())
    } else {
        std::env::var("SHELL").unwrap_or_else(|_| "/bin/sh".into())
    }
}
