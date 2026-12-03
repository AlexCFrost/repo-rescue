import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { analyzePublicRepository, HttpError, loadPublicFile } from "./repository-service.js";

const CONTENT_TYPES = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
  ".svg": "image/svg+xml",
  ".json": "application/json",
  ".md": "text/markdown",
};
const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "Content-Security-Policy": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; base-uri 'self'; frame-ancestors 'none'",
};

function json(res, status, body) {
  res.writeHead(status, { ...SECURITY_HEADERS, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(body));
}

async function readBody(req, maxBytes = 4096) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) throw new HttpError("Request body is too large.", 413);
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); }
  catch { throw new HttpError("Send a valid JSON request body."); }
}

function createRateLimiter({ maxRequests = 30, windowMs = 60000 } = {}) {
  const clients = new Map();
  return ip => {
    const now = Date.now();
    const entry = clients.get(ip);
    if (!entry || now - entry.started > windowMs) {
      clients.set(ip, { started: now, count: 1 });
      return true;
    }
    entry.count++;
    return entry.count <= maxRequests;
  };
}

export function createApplicationHandler({ root = process.cwd(), fetchImpl = fetch, rateLimit = {} } = {}) {
  const limiter = createRateLimiter(rateLimit);
  const metrics = { startedAt: Date.now(), requests: 0, scans: 0, filesLoaded: 0, errors: 0, totalRequestMs: 0 };
  return async (req, res) => {
    const started = Date.now();
    metrics.requests++;
    try {
      const url = new URL(req.url, "http://localhost");
      if (url.pathname.startsWith("/api/")) {
        if (!limiter(req.socket.remoteAddress || "local")) throw new HttpError("Too many requests. Wait a minute and try again.", 429);
        if (req.method === "GET" && url.pathname === "/api/health") {
          json(res, 200, { status: "ok", service: "repo-rescue", uptimeSeconds: Math.floor((Date.now() - metrics.startedAt) / 1000) });
        } else if (req.method === "GET" && url.pathname === "/api/metrics") {
          json(res, 200, { ...metrics, averageRequestMs: metrics.requests ? Math.round(metrics.totalRequestMs / metrics.requests) : 0 });
        } else if (req.method === "POST" && url.pathname === "/api/analyze") {
          const body = await readBody(req);
          const analysis = await analyzePublicRepository(body.repository, { fetchImpl });
          metrics.scans++;
          json(res, 200, analysis);
        } else if (req.method === "GET" && url.pathname === "/api/file") {
          const file = await loadPublicFile({
            repository: url.searchParams.get("repository"),
            branch: url.searchParams.get("branch"),
            path: url.searchParams.get("path"),
          }, { fetchImpl });
          metrics.filesLoaded++;
          json(res, 200, file);
        } else {
          throw new HttpError("API route not found.", 404);
        }
        return;
      }

      if (req.method !== "GET" && req.method !== "HEAD") throw new HttpError("Method not allowed.", 405);
      let pathname;
      try { pathname = decodeURIComponent(url.pathname); }
      catch { throw new HttpError("Invalid URL path.", 400); }
      const filePath = resolve(root, `.${pathname === "/" ? "/index.html" : pathname}`);
      if (filePath !== root && !filePath.startsWith(root + sep)) throw new HttpError("Forbidden.", 403);
      if (!(await stat(filePath)).isFile()) throw new HttpError("Not found.", 404);
      res.writeHead(200, {
        ...SECURITY_HEADERS,
        "Content-Type": `${CONTENT_TYPES[extname(filePath)] || "application/octet-stream"}; charset=utf-8`,
        "Cache-Control": "no-store",
      });
      if (req.method === "HEAD") res.end();
      else res.end(await readFile(filePath));
    } catch (error) {
      metrics.errors++;
      const status = error instanceof HttpError ? error.status : 500;
      json(res, status, { error: status === 500 ? "RepoRescue encountered a server error. Please retry." : error.message });
    } finally {
      metrics.totalRequestMs += Date.now() - started;
    }
  };
}

export function createApplicationServer(options) {
  return createServer(createApplicationHandler(options));
}
