import test from "node:test";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { createApplicationHandler } from "../src/server.js";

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

function createRequest(handler, method, url, body) {
  const req = Readable.from(body === undefined ? [] : [Buffer.from(JSON.stringify(body))]);
  Object.assign(req, { method, url, socket: { remoteAddress: "127.0.0.1" } });
  const res = {
    status: 0,
    headers: {},
    body: "",
    writeHead(status, headers) { this.status = status; this.headers = headers; },
    end(body = "") { this.body = Buffer.isBuffer(body) ? body.toString("utf8") : String(body); },
  };
  return handler(req, res).then(() => res);
}

test("serves the UI and backend health status", async () => {
  const handler = createApplicationHandler({ root: process.cwd(), fetchImpl: githubFixture });
  const home = await createRequest(handler, "GET", "/");
  const health = await createRequest(handler, "GET", "/api/health");
  assert.equal(home.status, 200);
  assert.match(home.body, /Understand any codebase/);
  assert.equal(home.headers["X-Frame-Options"], "DENY");
  assert.equal(JSON.parse(health.body).status, "ok");
});

test("analyzes a public repository through the backend API", async () => {
  const handler = createApplicationHandler({ root: process.cwd(), fetchImpl: githubFixture });
  const response = await createRequest(handler, "POST", "/api/analyze", { repository: "https://github.com/demo/app" });
  const result = JSON.parse(response.body);
  assert.equal(response.status, 200);
  assert.equal(result.repo.full_name, "demo/app");
  assert.ok(result.sources["src/main.ts"]);
  assert.ok(result.manifests[0].dependencies.tiny);
});

test("validates input and loads a source file via the backend", async () => {
  const handler = createApplicationHandler({ root: process.cwd(), fetchImpl: githubFixture });
  const invalid = await createRequest(handler, "POST", "/api/analyze", { repository: "not a repository" });
  assert.equal(invalid.status, 400);
  const params = new URLSearchParams({ repository: "demo/app", branch: "main", path: "src/util.ts" });
  const loaded = await createRequest(handler, "GET", `/api/file?${params}`);
  assert.match(JSON.parse(loaded.body).content, /function add/);
  const traversal = new URLSearchParams({ repository: "demo/app", branch: "main", path: "../secret" });
  assert.equal((await createRequest(handler, "GET", `/api/file?${traversal}`)).status, 400);
});
