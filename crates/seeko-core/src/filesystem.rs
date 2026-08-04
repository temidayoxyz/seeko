use crate::models::{FileContent, FileEntry, SearchHit};
use ignore::WalkBuilder;
use regex::RegexBuilder;
use std::{
    fs::File,
    io::{BufRead, BufReader, Read},
    path::{Component, Path, PathBuf},
};
use thiserror::Error;

const MAX_TREE_ENTRIES: usize = 5_000;
const MAX_FILE_BYTES: u64 = 1_048_576;
const MAX_SEARCH_HITS: usize = 500;

#[derive(Debug, Error)]
pub enum FileError {
    #[error("project path is unavailable: {0}")]
    Unavailable(String),
    #[error("path is outside the selected project")]
    OutsideProject,
    #[error("access to likely-secret file '{0}' requires explicit approval")]
    Sensitive(String),
    #[error("file is binary and cannot be shown as text")]
    Binary,
    #[error("search pattern is invalid: {0}")]
    InvalidSearch(String),
}

#[derive(Default)]
pub struct FileService;

impl FileService {
    pub fn list_tree(&self, root: &Path) -> Result<Vec<FileEntry>, FileError> {
        let root = canonical_root(root)?;
        let mut entries = Vec::new();
        let walker = WalkBuilder::new(&root)
            .hidden(false)
            .git_ignore(true)
            .git_global(true)
            .git_exclude(true)
            .parents(true)
            .max_depth(Some(12))
            .filter_entry(|entry| entry.file_name() != ".git")
            .build();
        for result in walker {
            let entry = result.map_err(|error| FileError::Unavailable(error.to_string()))?;
            if entry.path() == root {
                continue;
            }
            let relative = entry
                .path()
                .strip_prefix(&root)
                .map_err(|_| FileError::OutsideProject)?;
            if is_sensitive(relative) {
                continue;
            }
            let metadata = entry
                .metadata()
                .map_err(|error| FileError::Unavailable(error.to_string()))?;
            entries.push(FileEntry {
                path: display_path(relative),
                name: entry.file_name().to_string_lossy().to_string(),
                is_directory: metadata.is_dir(),
                depth: relative.components().count().saturating_sub(1),
                size: metadata.is_file().then_some(metadata.len()),
            });
            if entries.len() >= MAX_TREE_ENTRIES {
                break;
            }
        }
        entries.sort_by_key(|entry| entry.path.to_lowercase());
        Ok(entries)
    }

    pub fn read_text(
        &self,
        root: &Path,
        relative: &Path,
        sensitive_approved: bool,
    ) -> Result<FileContent, FileError> {
        if is_sensitive(relative) && !sensitive_approved {
            return Err(FileError::Sensitive(display_path(relative)));
        }
        let path = resolve_existing(root, relative)?;
        if !path.is_file() {
            return Err(FileError::Unavailable(
                "the selected path is not a file".into(),
            ));
        }
        let file = File::open(&path).map_err(|error| FileError::Unavailable(error.to_string()))?;
        let size = file
            .metadata()
            .map_err(|error| FileError::Unavailable(error.to_string()))?
            .len();
        let mut bytes = Vec::new();
        file.take(MAX_FILE_BYTES + 1)
            .read_to_end(&mut bytes)
            .map_err(|error| FileError::Unavailable(error.to_string()))?;
        if bytes.iter().take(8_192).any(|byte| *byte == 0) {
            return Err(FileError::Binary);
        }
        let truncated = size > MAX_FILE_BYTES;
        if truncated {
            bytes.truncate(MAX_FILE_BYTES as usize);
        }
        Ok(FileContent {
            path: display_path(relative),
            content: String::from_utf8_lossy(&bytes).to_string(),
            truncated,
        })
    }

    pub fn search(
        &self,
        root: &Path,
        query: &str,
        regex: bool,
        case_sensitive: bool,
    ) -> Result<Vec<SearchHit>, FileError> {
        let root = canonical_root(root)?;
        let expression = if regex {
            query.to_string()
        } else {
            regex::escape(query)
        };
        let matcher = RegexBuilder::new(&expression)
            .case_insensitive(!case_sensitive)
            .build()
            .map_err(|error| FileError::InvalidSearch(error.to_string()))?;
        let mut hits = Vec::new();
        let walker = WalkBuilder::new(&root)
            .hidden(false)
            .git_ignore(true)
            .git_exclude(true)
            .filter_entry(|entry| entry.file_name() != ".git")
            .build();
        for result in walker {
            let entry = result.map_err(|error| FileError::Unavailable(error.to_string()))?;
            let path = entry.path();
            if !path.is_file() {
                continue;
            }
            let relative = path
                .strip_prefix(&root)
                .map_err(|_| FileError::OutsideProject)?;
            if is_sensitive(relative) {
                continue;
            }
            if entry.metadata().map(|value| value.len()).unwrap_or(0) > MAX_FILE_BYTES {
                continue;
            }
            let file = match File::open(path) {
                Ok(file) => file,
                Err(_) => continue,
            };
            for (line_number, line) in BufReader::new(file).lines().enumerate() {
                let Ok(line) = line else { break };
                if matcher.is_match(&line) {
                    hits.push(SearchHit {
                        path: display_path(relative),
                        line: line_number + 1,
                        preview: line.trim().chars().take(240).collect(),
                    });
                    if hits.len() >= MAX_SEARCH_HITS {
                        return Ok(hits);
                    }
                }
            }
        }
        Ok(hits)
    }

    pub fn validate_relative_path(
        &self,
        root: &Path,
        relative: &Path,
    ) -> Result<PathBuf, FileError> {
        resolve_existing(root, relative)
    }
}

fn canonical_root(root: &Path) -> Result<PathBuf, FileError> {
    root.canonicalize()
        .map_err(|error| FileError::Unavailable(error.to_string()))
}

fn resolve_existing(root: &Path, relative: &Path) -> Result<PathBuf, FileError> {
    if relative.is_absolute()
        || relative
            .components()
            .any(|component| matches!(component, Component::ParentDir | Component::Prefix(_)))
    {
        return Err(FileError::OutsideProject);
    }
    let canonical_root = canonical_root(root)?;
    let candidate = canonical_root.join(relative);
    let canonical = candidate
        .canonicalize()
        .map_err(|error| FileError::Unavailable(error.to_string()))?;
    if !canonical.starts_with(&canonical_root) {
        return Err(FileError::OutsideProject);
    }
    Ok(canonical)
}

pub fn is_sensitive(path: &Path) -> bool {
    let lower = display_path(path).to_lowercase();
    let file_name = path
        .file_name()
        .and_then(|name| name.to_str())
        .unwrap_or_default()
        .to_lowercase();
    file_name == ".env"
        || file_name.starts_with(".env.")
        || file_name.ends_with(".pem")
        || file_name.ends_with(".key")
        || matches!(
            file_name.as_str(),
            "id_rsa" | "id_ed25519" | ".npmrc" | ".pypirc"
        )
        || file_name.starts_with("credentials.")
        || file_name.starts_with("secrets.")
        || lower.starts_with(".ssh/")
        || lower.starts_with(".aws/")
        || lower.contains("/.ssh/")
        || lower.contains("/.aws/")
        || lower.ends_with("config.json") && lower.contains("docker")
}

fn display_path(path: &Path) -> String {
    path.to_string_lossy().replace('\\', "/")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn marks_likely_secrets() {
        assert!(is_sensitive(Path::new(".env.local")));
        assert!(is_sensitive(Path::new("keys/server.pem")));
        assert!(!is_sensitive(Path::new("src/config.ts")));
    }

    #[test]
    fn blocks_parent_traversal() {
        let service = FileService;
        let result = service.validate_relative_path(Path::new("."), Path::new("../Cargo.toml"));
        assert!(matches!(result, Err(FileError::OutsideProject)));
    }
}
