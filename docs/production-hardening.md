# Production Hardening

- Renderer runs with context isolation, sandboxing, disabled Node integration, navigation blocking, and strict IPC allowlists.
- Python workers bind to 127.0.0.1 and require a per-session token.
- macOS releases require Developer ID signing, hardened runtime, notarization, and signed updates.
- Windows releases require Authenticode signing, timestamping, and installer reputation planning.
- SQLite, asset manifests, plugin manifests, and model cache formats must be migrated with a backup-before-migrate policy.
- Runtime packaging must verify Python, FFmpeg, native binaries, model downloads, signatures, checksums, and extraction safety.
