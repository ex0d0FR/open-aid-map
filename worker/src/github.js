// Minimal GitHub REST client (issues only). Token: a fine-grained token with "Issues: read and write" on the one repo.
const API = "https://api.github.com";
function headers(env) {
  return { "authorization": `Bearer ${env.GITHUB_TOKEN}`, "accept": "application/vnd.github+json", "x-github-api-version": "2022-11-28", "user-agent": "open-aid-map-worker", "content-type": "application/json" };
}
export async function createIssue(env, { title, body, labels }, fetchImpl = fetch) {
  const r = await fetchImpl(`${API}/repos/${env.GITHUB_REPO}/issues`, { method: "POST", headers: headers(env), body: JSON.stringify({ title, body, labels }) });
  if (!r.ok) throw new Error(`GitHub issue: ${r.status} ${(await r.text()).slice(0, 200)}`);
  const j = await r.json();
  return { number: j.number, url: j.html_url };
}
export async function findOpenIssue(env, label, title, fetchImpl = fetch) {
  const r = await fetchImpl(`${API}/repos/${env.GITHUB_REPO}/issues?state=open&labels=${encodeURIComponent(label)}&per_page=100`, { headers: headers(env) });
  if (!r.ok) throw new Error(`GitHub list: ${r.status}`);
  return (await r.json()).find(i => i.title === title) || null;
}
