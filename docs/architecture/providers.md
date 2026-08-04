# Providers

Provider profiles separate user-visible names, provider type, endpoint, headers, default model, compatibility label, and credential reference. Secrets never enter the profile JSON or SQLite.

The alpha detects bounded loopback endpoints for Ollama and LM Studio and records reported models. Cloud/custom profiles can be stored and tested incrementally, but only integrations that pass the compatibility suite may be labelled verified.

Compatibility levels are `Verified`, `Compatible`, `Experimental`, `Chat only`, and `Unavailable`. A compatibility run should exercise tool calls, file reads, search, patch rejection recovery, commands, test interpretation, corrective edits, denied permissions, and context continuation.
