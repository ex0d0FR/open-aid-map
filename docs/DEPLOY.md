# Deploying on Cloudflare

One Cloudflare **Worker** serves the website (static assets from `site/`) and the API (`/api/*`). The free Workers plan is enough to start; Workers AI has a free daily allowance.

## 1. First deploy

```bash
npm install
npx wrangler login
npm run deploy          # = npm run build && wrangler deploy
```

Wrangler prints a `*.workers.dev` address. Open it: the map works, `/api/health` answers.

## 2. AI Gateway

1. Cloudflare dashboard → **AI → AI Gateway → Create gateway**, name it `open-aid-map` (the name in `wrangler.toml` → `AI_GATEWAY_ID`).
2. In the gateway settings:
   - **Caching**: on. The Worker asks for 24 h caching on "Ask the map" and turns caching off for contribution reviews.
   - **Rate limiting**: e.g. 300 requests per 10 minutes, as a second safety net behind the Worker's own per-visitor limits.
   - **Spend limit** (policies): set a daily cap and a spend alert.
   - **Logs**: keep them short-lived, or turn off request/response bodies, so that questions are not stored longer than needed.
   - **DLP** (optional, free): add the "Social / Insurance / National Identifier Numbers" and "Financial Information" profiles in *flag* or *block* mode.
3. Models: the default is `@cf/google/gemma-4-26b-a4b-it` on Workers AI (no extra key, zero data retention). To use another provider (for example `anthropic/claude-haiku-5-5`), store the key in the gateway (BYOK) or use Unified Billing, then change `ASK_MODEL` / `REVIEW_MODEL` in `wrangler.toml`. No code change.

## 3. Contributions → GitHub issues

1. Create the public repository (for example `ex0d0FR/open-aid-map`) and push this folder.
2. GitHub → Settings → Developer settings → **Fine-grained token**: only this repository, permission **Issues: Read and write**, expiry 1 year.
3. `npx wrangler secret put GITHUB_TOKEN` and paste it.
4. Check `GITHUB_REPO` in `wrangler.toml`. Redeploy. `/api/health` now shows `"contribute": true`.

Without the token, the form still works: it opens a pre-filled GitHub issue instead.

Optional anti-spam: create a **Turnstile** widget for your domain, put the site key in `TURNSTILE_SITEKEY` and `npx wrangler secret put TURNSTILE_SECRET`.

## 4. Your domain

Uncomment the `routes` line in `wrangler.toml` (for example `idf.engadi.org`) and redeploy. Cloudflare creates the DNS record and certificate. If the site is currently on Cloudflare Pages with that domain, remove the domain from the Pages project first.

## 5. Weekly watch and refresh

- The Worker's cron (Mondays) checks the sources listed in `data/territory.json → watch` and opens one issue per new release.
- The **Refresh Filosofi** GitHub Action (Mondays, or *Run workflow* by hand) opens a pull request with the new poverty rates. In the repository settings → Actions → General, allow GitHub Actions to create pull requests.

## 6. Automatic deploys (optional)

1. GitHub → Settings → Environments → create an environment (this repository uses `open-aid-map-env`).
2. In that environment, add the secrets `CLOUDFLARE_API_TOKEN` (template "Edit Cloudflare Workers") and `CLOUDFLARE_ACCOUNT_ID`.
3. `.github/workflows/deploy.yml` names the environment (`environment: open-aid-map-env`). If you copy the repository, change that name to yours.

Every merge to `main` then deploys. You can also add protection rules to the environment (for example, a required reviewer) so that deploys wait for approval.

## Without the Worker

`dist/index.html` is the whole site in one file. You can upload it anywhere (Cloudflare Pages direct upload, any web host). Everything works except "Ask the map" and the no-account form, which fall back to GitHub links.
