# Quality and performance evidence

## Automated checks

- `npm test` — JavaScript syntax checks, core analysis unit tests, and backend HTTP integration tests
- `npm run test:perf` — static asset budget and external-script check
- `GET /api/health` and `GET /api/metrics` — local backend health and aggregate request timings

## Runtime signals

Open the in-app **Performance** panel or inspect `window.__reporescueMetrics` in DevTools. It records navigation TTFB, DOM interactive, LCP, CLS, click latency, and uncaught errors for the current browser session. It does not transmit metrics.

## Manual smoke check

1. Load `sindresorhus/ky` with **Sample repo**.
2. Confirm file and import counts populate and the graph renders nodes.
3. Click a graph node and confirm its neighbors highlight and its import/dependent lists appear.
4. Click a connection to jump to that file and compare its neighborhood.
5. Open **Start here** and select an entry point.
6. Ask “where is request handled?” and open a cited result.
7. Switch to **Guide** and download the generated Markdown.
8. Try an invalid repository URL and confirm the error is readable.

## Monitoring limits

No remote error-reporting or analytics service is configured. Repository samples pass through the local Node process in memory; browser interaction metrics stay in the open tab. For a production pilot, add opt-in aggregate monitoring only after defining retention and privacy expectations.
