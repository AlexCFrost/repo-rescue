# Architecture and scope

RepoRescue is a static browser application. It requests repository metadata and a recursive file tree from GitHub's public REST API, then reads a small sample of text files from `raw.githubusercontent.com`. The browser builds a path tree, estimates entry points from filenames, parses common relative imports, and indexes source lines for question search.

```text
Browser UI → GitHub repository/tree API → raw public files
    ↓
Path + language index → entry heuristics → import graph → lexical evidence search
    ↓
Interactive views + downloadable onboarding Markdown
```

No server receives repository content. The app intentionally does not request a GitHub token. A deployment can serve the same static files without environment variables.

## Product limits

- Sampled source is capped at 60 files and 180 KB per file.
- Very large recursive trees may be truncated by GitHub and are declined.
- Internal module links are inferred from common relative import forms; aliases, generated code, macros, and language-specific resolution are incomplete.
- File explanations describe observable signals, not a guarantee of actual runtime behavior.
- Search matches words in paths and scanned source lines. It does not synthesize or execute code.

These constraints keep the demo fast and make its outputs reviewable.
