# RepoRescue

**Understand any codebase.** Paste a public GitHub repository and get an interactive first-pass map: likely entry points, source files, local imports, dependency manifests, file explanations, and downloadable onboarding notes.

## Why this exists

Joining an unfamiliar repository creates a navigation problem before it creates a coding problem. RepoRescue makes a quick map of the project's observable structure, then points the developer to source files and evidence to read next.

## Features

- Analyze public GitHub repositories by URL or `owner/repository`.
- Show file counts, language mix, likely launch files, manifest dependencies, and relative import links.
- Explore Graph, Files, Flow, and generated Guide views.
- Inspect source signals: detected imports, common function/class declarations, and a short source excerpt.
- Ask a question and search the sampled files for matching lines with file paths as evidence.
- Export a Markdown onboarding guide.
- Use local browser timing/error signals from the Performance button.

## Start locally

Requires Node.js 18+ and network access to GitHub for repository scans.

```sh
npm start
```

Open [http://localhost:4173](http://localhost:4173), paste a public repository URL, and select **Analyze**. The **Sample repo** button loads `sindresorhus/ky`.

## Tests and performance

```sh
npm test
npm run test:perf
```

The tests cover path indexing, entry-point heuristics, dependency links, file explanations, question evidence, and generated onboarding notes. The performance script measures static source size and enforces an 80 KB budget with no third-party JavaScript. Browser timing and errors are exposed in `window.__reporescueMetrics`; signals stay local to the open tab.

## Boundaries

- This build analyzes public GitHub repositories only and uses GitHub's unauthenticated API. API rate limits apply.
- Source files are fetched from GitHub and analyzed in the browser. RepoRescue does not upload or store source.
- The Q&A panel is deterministic lexical search with citations to matching files and lines, not an LLM answer.
- Import analysis is a first-pass heuristic and supports common JavaScript/TypeScript relative imports. It is not a complete build graph.
- The orientation score counts README, manifests, conventional starts, tests, and CI files. It is not a code quality or security grade.

## Project map

- `src/github.js` — GitHub API and raw file fetch
- `src/core.js` — path analysis, import graph, file explanations, search, onboarding generator
- `src/app.js` — browser interface and interactions
- `src/monitor.js` — local performance/error signals
- `docs/` — project scope, architecture, validation, and demo script

## License

MIT. See [LICENSE](LICENSE).
