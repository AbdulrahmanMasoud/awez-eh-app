# Deploying the Awez Eh website

How the website and PWA reach the server, what the owner sets up once, and what to do on every later deploy. Written with task 008 (BUILD_PLAN W8), which stops before any real deployment: nothing here has been run on a server yet. What was run is the same image on a laptop, against the local backend (the report `docs/reports/008-release.md`).

The backend deploys the same way, from its own repository: read its `docs/DEPLOY.md` first. Names in angle brackets are the owner's to choose: `<app domain>` is the website's address (for example `awezeh.com`), `<api domain>` the backend's (for example `api.awezeh.com`).

## What runs

One image, `ghcr.io/abdulrahmanmasoud/awez-eh-app`: Next.js's standalone server on Node 24, as the `node` user, on port 3000, with a health check (`/manifest.webmanifest`). GitHub Actions builds it after `CI` passes on `main` (`.github/workflows/deploy.yml`) and tags it `sha-<short sha>`, `main` and `latest`. Nothing secret is built in: every value below is read when the container starts, so one image serves every environment.

It keeps nothing on disk: no volume, no database. The browser talks only to it; it talks to the API (`AWEZ_API_URL`) for the browser through `/api/proxy`, with the session token from an httpOnly cookie.

**Deploying is manual**, as for the backend: the workflow builds and pushes; the owner presses Deploy in Dokploy.

## Before the first deploy: accounts and values

Each line is one thing the owner creates, and the names it fills. Only the first two are needed for the site to run; the others turn features on.

1. **The backend deployed** and answering on `https://<api domain>` (its `docs/DEPLOY.md`).
2. **A DNS name** `<app domain>` pointing at the same Dokploy server.
3. **Google sign-in** (optional; without it the sign-in screen offers no Google button): Google Cloud console → APIs & Services → Credentials → OAuth client ID → **Web application**, with `https://<app domain>` as an authorized JavaScript origin → `AWEZ_GOOGLE_CLIENT_ID` here, and the same id added to the backend's `AWEZ_GOOGLE_CLIENT_IDS`.
4. **Firebase web push** (optional; without it nothing offers push): in the backend's Firebase project → Project settings → Your apps → **Add app → Web**. Its config gives `AWEZ_FIREBASE_API_KEY`, `AWEZ_FIREBASE_PROJECT_ID`, `AWEZ_FIREBASE_APP_ID` and `AWEZ_FIREBASE_SENDER_ID` (`messagingSenderId`); Cloud Messaging → Web Push certificates → **Generate key pair** gives `AWEZ_FIREBASE_VAPID_KEY` (the public key). All five, or push stays off. The backend must send with `AWEZ_PUSH_DRIVER=fcm` (its step 4).
5. **Sentry** (optional; without it no error report leaves the server): a **Next.js** project → its DSN → `AWEZ_SENTRY_DSN`. Only errors are sent (no tracing, replays or sessions), scrubbed of users, cookies, headers, query strings, bodies, phone numbers, e-mail addresses and tokens (DECISIONS 108).
6. **Photos on R2** (when the backend moves them there, its step 6): the bucket's public domain (the backend's `R2_PUBLIC_URL`) → `AWEZ_MEDIA_ORIGINS`, or the browser's security policy refuses the photos.

## First deploy, step by step

### 1. GHCR access on the server

The image is private, as the repository is. If the backend's registry entry in Dokploy (Settings → Registry, `ghcr.io`) uses a token with `read:packages`, it already reads this image too: nothing to do. Otherwise add one as the backend's `docs/DEPLOY.md` says (step 1).

### 2. The image

GitHub → Actions → `deploy`: the run after the latest merge to `main` must be green; its summary names the tag. The first run happens by itself after the merge of task 008.

### 3. The Dokploy application

1. A new **Application**, provider **Docker**, image `ghcr.io/abdulrahmanmasoud/awez-eh-app:latest`, the registry of step 1.
2. **Environment:** the variables of the next section, in the Environment tab.
3. **Domain:** Domains → `<app domain>`, container port `3000`, HTTPS on (Let's Encrypt). DNS must already point at the server.
4. **Health check:** the image has its own (`wget` on `/manifest.webmanifest` every 30 s); Dokploy and Docker read it. Nothing to add.
5. One replica is enough: the server keeps no state, and the error reports' rate limit is per container.

### 4. Environment variables

**Never commit any of these** (`.env.local` and `.env.production.local` are ignored by git). The server reads them in `apps/web/src/config.ts` only.

| Name | Value |
| --- | --- |
| `AWEZ_API_URL` | **Required.** `https://<api domain>`. The server refuses to start without it (DECISIONS 107). |
| `AWEZ_SITE_URL` | **Required.** `https://<app domain>`: canonical links, the sitemap, Open Graph, and the https-only headers (HSTS, `upgrade-insecure-requests`). |
| `AWEZ_GOOGLE_CLIENT_ID` | The web OAuth client id (step 3). Empty: no Google button. |
| `AWEZ_FIREBASE_API_KEY`, `AWEZ_FIREBASE_PROJECT_ID`, `AWEZ_FIREBASE_APP_ID`, `AWEZ_FIREBASE_SENDER_ID`, `AWEZ_FIREBASE_VAPID_KEY` | The Firebase web app (step 4). Public by nature (the browser receives them), but set here, not built in. All five or none. |
| `AWEZ_MEDIA_ORIGINS` | Comma separated origins photos come from besides the API (step 6). |
| `AWEZ_SENTRY_DSN` | Sentry's DSN (step 5). Empty: no reports. |
| `AWEZ_SENTRY_ENVIRONMENT` | `production` (the default), or `staging` for a staging copy. |
| `AWEZ_FAKE_SIGN_IN`, `AWEZ_PUSH_FAKE` | **Leave unset.** Local work and the test suite only. Fake sign-in never works in a production build whatever the value; fake push would make residents "turn on" a push that never comes (DECISIONS 96). |

`NODE_ENV=production`, `PORT=3000` and `HOSTNAME=0.0.0.0` are set by the image.

### 5. What the backend must be told

In the backend's environment (its `docs/DEPLOY.md`, step 4), then redeploy it:

| Backend name | Value |
| --- | --- |
| `AWEZ_WEB_APP_ORIGINS` | `https://<app domain>` |
| `AWEZ_WEB_APP_URL` | `https://<app domain>`: where its "open in the app" links and notifications lead. |
| `AWEZ_GOOGLE_CLIENT_IDS` | Add the website's client id (step 3). |
| `AWEZ_WEB_REDIRECT_SHARE_PAGES` | `true` once the website is live and checked: the backend's share pages `/p|c|s|u/{id}` then send visitors to the website's pages (awez-eh#43). The website answers those addresses too. |

### 6. Deploy

Dokploy → the application → **Deploy**. The container is healthy within about 20 seconds. A container that stops at once printed why: `The site cannot start: AWEZ_API_URL is not set…` (Logs tab).

### 7. Checks after the deploy

In a private browser window, on a phone if possible:

1. `https://<app domain>` shows the home in Arabic; a listing, a craftsman and a place open with their photos.
2. `curl -sI https://<app domain>/` shows `content-security-policy` with a nonce, `strict-transport-security`, `x-content-type-options: nosniff`, `x-frame-options: DENY`, and no `x-powered-by`.
3. The browser's console shows no "Content Security Policy" error on the home, a listing, the map (`/real-estate?view=map`) and the sign-in screen.
4. Sign in with Google; confirm the phone number; open "حسابي".
5. With Firebase set: open a request of yours, allow notifications from "تحب نبلغك؟", and from another account reply to it: the push arrives, and a tap opens the request.
6. `https://<app domain>/sitemap.xml` lists the published listings at `https://<app domain>/…`; `robots.txt` names it.
7. Lighthouse (Chrome DevTools → Lighthouse → Mobile) on the home: LCP under 2.5 s.
8. With Sentry set: in the browser's console on the home run `setTimeout(() => { throw new Error('deploy check') })`; the error appears in Sentry within a minute, with the page's path and no query string.
9. Install the PWA from the browser's menu (Android Chrome) or Share → Add to Home Screen (iPhone), and open it offline: the last pages visited open, others show the offline page.

## Every later deploy

1. Merge to `main`; wait for `CI`, then `deploy`, to finish green.
2. Dokploy → the application → **Deploy** (it pulls `latest`).
3. Checks 1 to 3 above.

A new release replaces the service worker: open pages pick it up on their next visit, and the offline page is cached again under the new commit.

## Rollback

Dokploy → the application → General → image tag `sha-<short sha>` of the previous good build (GitHub → Packages → `awez-eh-app`, or the `deploy` run's summary) → **Deploy**. Back to `latest` once the fix is merged. The website keeps no data, so a rollback never needs a database step; check only that the backend's API still answers what the older build asks (the API is versioned, `/api/v1`).

## Running it locally

The same image, against the local backend:

```bash
docker build --build-arg AWEZ_REVISION=$(git rev-parse HEAD) -t awez-eh-app .
docker run --rm -p 3030:3000 -e AWEZ_API_URL=http://host.docker.internal:8020 -e AWEZ_SITE_URL=http://localhost:3030 awez-eh-app
```

Then `http://localhost:3030`. Without `AWEZ_API_URL` or `AWEZ_SITE_URL` the container stops at once and says which is missing.
