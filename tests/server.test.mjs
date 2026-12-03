import test from "node:test";
import assert from "node:assert/strict";
import { createApplicationServer } from "../src/server.js";

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function githubFixture(url) {
  const target = String(url);
  if (target === "https://api.github.com/repos/demo/app") {
    return jsonResponse({ name: "app", full_name: "demo/app", default_branch: "main", description: "Fixture repo", html_url: "https://github.com/demo/app", private: false });
  }
  if (target.includes("/git/trees/main?recursive=1")) {
    return jsonResponse({ truncated: false, tree: [
      { type: "blob", path: "README.md", size: 20 },
      { type: "blob", path: "package.json", size: 40 },
      { type: "blob", path: "src/main.ts", size: 60 },
      { type: "blob", path: "src/util.ts", size: 30 },
    ] });
  }
  if (target.endsWith("/README.md")) return new Response("# Demo app\nA fixture.");
  if (target.endsWith("/package.json")) return new Response('{"name":"app","dependencies":{"tiny":"1.0.0"}}');
  if (target.endsWith("/src/main.ts")) return new Response("import { add } from './util.js';\nexport const result = add(1, 2);");
  if (target.endsWith("/src/util.ts")) return new Response("export function add(a, b) { return a + b; }");
  return new Response("Not found", { status: 404 });
}

async function withServer(t, fetchImpl = githubFixture) {
  const server = createApplicationServer({ root: process.cwd(), fetchImpl });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  return `http://127.0.0.1:${server.address().port}`;
}

test("serves the UI and backend health status", async t => {
  const base = await withServer(t);
  const [home, health] = await Promise.all([fetch(base), fetch(`${base}/api/health`)]);
  assert.equal(home.status, 200);
  assert.match(await home.text(), /Understand any codebase/);
  assert.equal(home.headers.get("x-frame-options"), "DENY");
  assert.deepEqual(await health.json().then(data => data.status), "ok");
});

test("analyzes a public repository through the backend API", async t => {
  const base = await withServer(t);
  const response = await fetch(`${base}/api/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ repository: "https://github.com/demo/app" }),
  });
  const result = await response.json();
  assert.equal(response.status, 200);
  assert.equal(result.repo.full_name, "demo/app");
  assert.ok(result.sources["src/main.ts"]);
  assert.ok(result.manifests[0].dependencies.tiny);
});

test("validates input and loads a source file via the backend", async t => {
  const base = await withServer(t);
  const invalid = await fetch(`${base}/api/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ repository: "not a repository" }),
  });
  assert.equal(invalid.status, 400);
  const params = new URLSearchParams({ repository: "demo/app", branch: "main", path: "src/util.ts" });
  const loaded = await fetch(`${base}/api/file?${params}`);
  assert.match((await loaded.json()).content, /function add/);
  const traversal = new URLSearchParams({ repository: "demo/app", branch: "main", path: "../secret" });
  assert.equal((await fetch(`${base}/api/file?${traversal}`)).status, 400);
});
