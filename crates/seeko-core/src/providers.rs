use crate::models::LocalProvider;
use reqwest::Client;
use serde_json::Value;
use std::time::Duration;

#[derive(Clone)]
pub struct ProviderDetector {
    client: Client,
}

impl Default for ProviderDetector {
    fn default() -> Self {
        Self {
            client: Client::builder()
                .timeout(Duration::from_millis(900))
                .build()
                .expect("provider detection HTTP client uses static configuration"),
        }
    }
}

impl ProviderDetector {
    pub async fn detect(&self) -> Vec<LocalProvider> {
        let (ollama, lm_studio) = tokio::join!(
            self.detect_ollama(),
            self.detect_openai_compatible("LM Studio", "http://127.0.0.1:1234/v1/models")
        );
        vec![ollama, lm_studio]
    }

    async fn detect_ollama(&self) -> LocalProvider {
        let base_url = "http://127.0.0.1:11434";
        match self.client.get(format!("{base_url}/api/tags")).send().await {
            Ok(response) if response.status().is_success() => {
                let value = response.json::<Value>().await.unwrap_or_default();
                let models = value
                    .get("models")
                    .and_then(Value::as_array)
                    .into_iter()
                    .flatten()
                    .filter_map(|model| model.get("name").and_then(Value::as_str))
                    .map(str::to_string)
                    .collect();
                LocalProvider {
                    provider_type: "ollama".into(),
                    name: "Ollama".into(),
                    base_url: base_url.into(),
                    available: true,
                    models,
                    error: None,
                }
            }
            Ok(response) => {
                unavailable("ollama", "Ollama", base_url, response.status().to_string())
            }
            Err(error) => unavailable("ollama", "Ollama", base_url, error.to_string()),
        }
    }

    async fn detect_openai_compatible(&self, name: &str, url: &str) -> LocalProvider {
        let base_url = url.trim_end_matches("/models");
        match self.client.get(url).send().await {
            Ok(response) if response.status().is_success() => {
                let value = response.json::<Value>().await.unwrap_or_default();
                let models = value
                    .get("data")
                    .and_then(Value::as_array)
                    .into_iter()
                    .flatten()
                    .filter_map(|model| model.get("id").and_then(Value::as_str))
                    .map(str::to_string)
                    .collect();
                LocalProvider {
                    provider_type: "openai-compatible".into(),
                    name: name.into(),
                    base_url: base_url.into(),
                    available: true,
                    models,
                    error: None,
                }
            }
            Ok(response) => unavailable(
                "openai-compatible",
                name,
                base_url,
                response.status().to_string(),
            ),
            Err(error) => unavailable("openai-compatible", name, base_url, error.to_string()),
        }
    }
}

fn unavailable(provider_type: &str, name: &str, base_url: &str, error: String) -> LocalProvider {
    LocalProvider {
        provider_type: provider_type.into(),
        name: name.into(),
        base_url: base_url.into(),
        available: false,
        models: Vec::new(),
        error: Some(error),
    }
}
