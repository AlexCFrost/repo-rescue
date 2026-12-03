# RepoRescue

**Understand any codebase.** Run a local full-stack tool that maps a public GitHub repository, suggests where to start, explains files, and generates onboarding notes.

## Run locally

Requires Node.js 18+ and network access to GitHub.

```sh
npm start
```

Open [http://localhost:4173](http://localhost:4173), enter a public repository such as `sindresorhus/ky`, and select **Analyze**. The **Sample repo** button loads the same repository.

## What it does

- Scans public GitHub repository metadata and file trees through a local Node.js backend.
- Builds an interactive dependency graph, file index, and likely entry-point flow. The graph is grouped into folder clusters. Clicking a node highlights its direct neighbors and opens import/dependent lists; selecting a connection jumps to that node. Clear a selection by clicking the node again, clicking empty map space, pressing Escape, or using Clear.
- Explains selected files using their path, imports, and source symbols.
- Answers questions with matching file paths and line evidence from a capped source sample.
- Generates downloadable Markdown onboarding notes.
- Provides backend health and aggregate request metrics at `/api/health` and `/api/metrics`.
- Shows browser timing and error signals in the **Performance** panel.

## Tests and performance

```sh
npm test
npm run test:perf
```

The test suite checks core analysis, JavaScript syntax, HTTP routes, backend repository analysis, validation, and file loading. The performance script enforces an 80 KB budget for browser assets with no third-party JavaScript.

## Data and limits

- This demo accepts public GitHub repositories and uses the unauthenticated public API. GitHub rate limits apply.
- The local backend fetches a sample of public source files into memory for the request, returns the results to the browser, then discards them. It does not write repository source to disk or provide authentication for remote users.
- Q&A is deterministic lexical search with file and line evidence; it is not an LLM answer.
- Import parsing is a first-pass heuristic for common JavaScript and TypeScript imports; it is not a complete build graph.
- The orientation score counts README, manifests, conventional starts, tests, and CI files. It is not a code quality or security grade.
- Keep the server bound to localhost for this demo. It is not hardened for public deployment.

## Project map

- `src/server.js` — local HTTP API, static app server, request limits, health metrics
- `src/repository-service.js` — public GitHub fetching and repository sampling
- `src/core.js` — path analysis, imports, explanations, search, onboarding generator
- `src/app.js` — browser interface and interactions
- `src/monitor.js` — browser-local performance and error signals
- `docs/` — architecture, quality evidence, sources, and walkthrough script

## License

MIT. See [LICENSE](LICENSE).
