use crate::models::{GitCommit, GitFileStatus, GitSnapshot};
use std::{path::Path, process::Command};
use thiserror::Error;

#[derive(Debug, Error)]
pub enum GitError {
    #[error("Git is unavailable: {0}")]
    Unavailable(String),
    #[error("Git operation failed: {0}")]
    Failed(String),
    #[error("refusing an empty commit message")]
    EmptyCommitMessage,
}

#[derive(Default)]
pub struct GitService;

impl GitService {
    pub fn snapshot(&self, root: &Path) -> Result<GitSnapshot, GitError> {
        if !root.join(".git").exists() {
            return Ok(GitSnapshot {
                is_repository: false,
                branch: None,
                remote: None,
                files: Vec::new(),
                recent_commits: Vec::new(),
            });
        }
        let status = run(root, &["status", "--porcelain=v1", "--branch"])?;
        let mut branch = None;
        let mut files = Vec::new();
        for line in status.lines() {
            if let Some(value) = line.strip_prefix("## ") {
                branch = Some(value.split(['.', ' ']).next().unwrap_or(value).to_string());
                continue;
            }
            if line.len() < 4 {
                continue;
            }
            files.push(GitFileStatus {
                index_status: line[0..1].to_string(),
                worktree_status: line[1..2].to_string(),
                path: line[3..].trim_matches('"').to_string(),
            });
        }
        let remote = run(root, &["remote", "get-url", "origin"])
            .ok()
            .filter(|value| !value.is_empty());
        let log = run(root, &["log", "-8", "--pretty=format:%h%x1f%s%x1f%cr"]).unwrap_or_default();
        let recent_commits = log
            .lines()
            .filter_map(|line| {
                let mut parts = line.split('\u{1f}');
                Some(GitCommit {
                    sha: parts.next()?.into(),
                    subject: parts.next()?.into(),
                    relative_time: parts.next()?.into(),
                })
            })
            .collect();
        Ok(GitSnapshot {
            is_repository: true,
            branch,
            remote,
            files,
            recent_commits,
        })
    }

    pub fn diff(&self, root: &Path, path: Option<&str>, staged: bool) -> Result<String, GitError> {
        let mut args = vec!["diff", "--no-ext-diff", "--no-color"];
        if staged {
            args.push("--cached");
        }
        if let Some(path) = path {
            args.extend(["--", path]);
        }
        run(root, &args)
    }

    pub fn stage(&self, root: &Path, paths: &[String]) -> Result<(), GitError> {
        if paths.is_empty() {
            return Ok(());
        }
        let mut args = vec!["add", "--"];
        args.extend(paths.iter().map(String::as_str));
        run(root, &args).map(|_| ())
    }

    pub fn unstage(&self, root: &Path, paths: &[String]) -> Result<(), GitError> {
        if paths.is_empty() {
            return Ok(());
        }
        let mut args = vec!["restore", "--staged", "--"];
        args.extend(paths.iter().map(String::as_str));
        run(root, &args).map(|_| ())
    }

    pub fn restore(&self, root: &Path, paths: &[String]) -> Result<(), GitError> {
        if paths.is_empty() {
            return Ok(());
        }
        let mut args = vec!["restore", "--"];
        args.extend(paths.iter().map(String::as_str));
        run(root, &args).map(|_| ())
    }

    pub fn commit(&self, root: &Path, message: &str) -> Result<String, GitError> {
        if message.trim().is_empty() {
            return Err(GitError::EmptyCommitMessage);
        }
        run(root, &["commit", "-m", message.trim()])?;
        run(root, &["rev-parse", "HEAD"])
    }

    pub fn push(&self, root: &Path) -> Result<(), GitError> {
        run(root, &["push"]).map(|_| ())
    }
}

fn run(root: &Path, args: &[&str]) -> Result<String, GitError> {
    let output = Command::new("git")
        .arg("-C")
        .arg(root)
        .args(args)
        .stdin(std::process::Stdio::null())
        .output()
        .map_err(|error| GitError::Unavailable(error.to_string()))?;
    if !output.status.success() {
        let message = String::from_utf8_lossy(&output.stderr).trim().to_string();
        return Err(GitError::Failed(if message.is_empty() {
            format!("git exited with {}", output.status)
        } else {
            message
        }));
    }
    Ok(String::from_utf8_lossy(&output.stdout).trim().to_string())
}
