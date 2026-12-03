# Architecture and scope

RepoRescue is a local full-stack app. The browser UI calls a small Node.js HTTP API on the same localhost origin. The API fetches public GitHub metadata, a recursive file tree, and a capped sample of source files. Analysis stays in process memory for the duration of the request and is returned as JSON; there is no database or disk cache.

```text
Browser UI → local /api/analyze → GitHub public REST API + raw file host
    ↓                                  ↓
Interactive views ← analysis JSON ← sampled source, manifest, README
    ↓
Local /api/file for on-demand source + /api/health and /api/metrics
```

## API

- `POST /api/analyze` with `{"repository":"owner/name"}` returns repository metadata, file paths, sampled source, manifests, and README text.
- `GET /api/file?repository=owner/name&branch=main&path=src/app.ts` fetches one public source file on demand.
- `GET /api/health` reports local service status.
- `GET /api/metrics` reports aggregate request counts and timings. It contains no repository identifiers or source content.

The service binds to `127.0.0.1` by default. It caps request bodies, limits API calls per client, applies fetch timeouts, validates file paths, and serves restrictive security headers. It has no authentication and is intended for a single-user local demo, not public hosting.

## Product limits

- Public repositories only; GitHub API rate limits apply.
- Sampled source is capped at 60 files and 180 KB per file.
- Very large recursive trees may be truncated by GitHub and are declined.
- Internal module links are inferred from common relative import forms. Aliases, generated code, macros, and language-specific resolution are incomplete.
- File explanations describe observable signals, not guaranteed runtime behavior.
- Search matches words in paths and scanned source lines. It does not synthesize or execute code.

These constraints keep the local demo simple, fast, and reviewable.
