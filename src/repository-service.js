import { scoreFile } from "./core.js";

const API = "https://api.github.com";
const RAW = "https://raw.githubusercontent.com";
const SOURCE_EXTENSIONS = /\.(js|jsx|ts|tsx|mjs|cjs|py|go|rs|java|rb|php|vue|svelte)$/i;
const MANIFEST_PATH = /(^|\/)(package\.json|composer\.json)$/i;

export class HttpError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

export function parseRepoInput(value) {
  if (typeof value !== "string") throw new HttpError("Enter a public GitHub URL or owner/repository.");
  const input = value.trim().replace(/\.git$/i, "").replace(/\/$/, "");
  const match = input.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/([^/]+)\/([^/?#]+)/i)
    || input.match(/^([^/]+)\/([^/]+)$/);
  if (!match || !/^[A-Za-z0-9_.-]{1,100}$/.test(match[1]) || !/^[A-Za-z0-9_.-]{1,100}$/.test(match[2])) {
    throw new HttpError("Enter a public GitHub URL or owner/repository.");
  }
  return { owner: match[1], name: match[2] };
}

async function githubJson(url, fetchImpl) {
  const response = await fetchImpl(url, {
    headers: { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
    signal: AbortSignal.timeout(12000),
  });
  if (response.status === 404) throw new HttpError("Repository not found or private. Public repositories only.", 404);
  if (response.status === 403 || response.status === 429) throw new HttpError("GitHub's public API rate limit was reached. Try again later.", 429);
  if (!response.ok) throw new HttpError(`GitHub returned ${response.status}. Check the repository URL.`, 502);
  return response.json();
}

function rawUrl(owner, name, branch, path) {
  const safePath = path.split("/").map(encodeURIComponent).join("/");
  return `${RAW}/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/${encodeURIComponent(branch)}/${safePath}`;
}

async function readRaw(owner, name, branch, path, fetchImpl, maxBytes = 180000) {
  const response = await fetchImpl(rawUrl(owner, name, branch, path), { signal: AbortSignal.timeout(12000) });
  if (!response.ok) return "";
  return (await response.text()).slice(0, maxBytes);
}

export async function analyzePublicRepository(input, { fetchImpl = fetch } = {}) {
  const { owner, name } = parseRepoInput(input);
  const repo = await githubJson(`${API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`, fetchImpl);
  if (repo.private) throw new HttpError("Private repositories aren't supported. Use a public repository.", 400);
  const treeResult = await githubJson(`${API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/git/trees/${encodeURIComponent(repo.default_branch)}?recursive=1`, fetchImpl);
  if (treeResult.truncated) throw new HttpError("This repository is too large for a first-pass scan. Try a smaller package.", 413);

  const tree = (treeResult.tree || []).filter(file => file.type === "blob" && !file.path.includes("/node_modules/") && !file.path.startsWith("vendor/"));
  if (!tree.length) throw new HttpError("No files were found on the default branch.", 422);
  const sourcePaths = new Set(tree.filter(file => SOURCE_EXTENSIONS.test(file.path)).map(file => file.path));
  const manifests = tree.filter(file => MANIFEST_PATH.test(file.path)).slice(0, 4);
  const ranked = [...tree].sort((a, b) => scoreFile(b.path, b) - scoreFile(a.path, a));
  const selected = [...new Set([
    ...manifests.map(file => file.path),
    ...ranked.filter(file => sourcePaths.has(file.path)).slice(0, 56).map(file => file.path),
  ])].slice(0, 60);
  const sources = {};
  const queue = [...selected];
  async function worker() {
    while (queue.length) {
      const path = queue.shift();
      try {
        const content = await readRaw(owner, name, repo.default_branch, path, fetchImpl);
        if (content) sources[path] = content;
      } catch {
        // A missing or unavailable sample shouldn't discard the rest of the scan.
      }
    }
  }
  await Promise.all(Array.from({ length: 6 }, worker));

  const readmePath = tree.find(file => /^readme(?:\.[^.]+)?$/i.test(file.path))?.path;
  let readme = "";
  if (readmePath) {
    try { readme = await readRaw(owner, name, repo.default_branch, readmePath, fetchImpl, 60000); } catch { /* optional context */ }
  }
  const manifestData = manifests.map(file => {
    try { return JSON.parse(sources[file.path] || "{}"); } catch { return {}; }
  });
  return {
    repo: {
      name: repo.name,
      full_name: repo.full_name,
      default_branch: repo.default_branch,
      description: repo.description || "",
      html_url: repo.html_url,
    },
    tree,
    sources,
    manifests: manifestData,
    readme,
  };
}

export async function loadPublicFile({ repository, branch, path }, { fetchImpl = fetch } = {}) {
  const { owner, name } = parseRepoInput(repository);
  if (typeof branch !== "string" || !/^[A-Za-z0-9_./-]{1,200}$/.test(branch) || branch.includes("..")) {
    throw new HttpError("Invalid branch name.");
  }
  if (typeof path !== "string" || path.length > 500 || !path || path.startsWith("/") || path.split("/").some(part => part === "..")) {
    throw new HttpError("Invalid repository file path.");
  }
  const content = await readRaw(owner, name, branch, path, fetchImpl);
  if (!content) throw new HttpError("That file could not be loaded. It may be binary, too large, or unavailable.", 404);
  return { path, content };
}
