export function parseRepoInput(value) {
  const input = typeof value === "string" ? value.trim().replace(/\.git$/i, "").replace(/\/$/, "") : "";
  const match = input.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/([^/]+)\/([^/?#]+)/i)
    || input.match(/^([^/]+)\/([^/]+)$/);
  if (!match) throw Error("Enter a public GitHub URL or owner/repository.");
  return { owner: match[1], name: match[2] };
}

export async function fetchRepository(input, onProgress = () => {}) {
  onProgress("Connecting to the RepoRescue backend…");
  const response = await fetch("/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ repository: input }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Error(data.error || `RepoRescue returned ${response.status}.`);
  onProgress(`Mapping ${data.tree.length} repository files…`);
  return { ...data, sources: new Map(Object.entries(data.sources || {})) };
}

export async function fetchRepositoryFile(repository, branch, path) {
  const params = new URLSearchParams({ repository, branch, path });
  const response = await fetch(`/api/file?${params}`);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Error(data.error || `RepoRescue returned ${response.status}.`);
  return data.content;
}
