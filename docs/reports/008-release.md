# Report 008: W8 Release

- PR: [AbdulrahmanMasoud/awez-eh-app#8](https://github.com/AbdulrahmanMasoud/awez-eh-app/pull/8)
- Branch: task/008-release.

Nothing was deployed: there is no server, domain or account yet. Everything below ran on this laptop, with the production image against the local backend (`localhost:8020`) and its demo city. `docs/DEPLOY.md` is what the owner follows to put it online.

## What changed

- **One production image for every environment.** The existing `Dockerfile` (Next.js standalone, Node 24, the `node` user, a health check) builds nothing secret in: every value is read when the container starts. GitHub Actions builds it after CI passes on `main` and pushes it to GHCR as `sha-<commit>`, `main` and `latest` (`.github/workflows/deploy.yml`, as the backend's). Dokploy runs it; the owner presses Deploy.
- **A server missing its addresses stops at start and says which.** In production, no `AWEZ_API_URL` or `AWEZ_SITE_URL` (or one that is not an http(s) address): the container prints `The site cannot start: AWEZ_API_URL is not set…` and exits. Before, it silently used `localhost`. Next.js alone would only have logged the error and kept a process that serves no page.
- **Environment names**, one table in `docs/DEPLOY.md` and `apps/web/.env.example`, read only in `src/config.ts`. New: `AWEZ_MEDIA_ORIGINS` (where photos come from when not the API, the backend's R2 domain later), `AWEZ_SENTRY_DSN`, `AWEZ_SENTRY_ENVIRONMENT`.
- **Security headers on every page.**
  - **A content security policy with a fresh nonce per request** (`src/proxy.ts`). Only our scripts run, and what they load (Google's sign-in script). Connections go only to this site, Google sign-in, Firebase's push hosts and the map's tiles; images only from this site, the API and `AWEZ_MEDIA_ORIGINS`. Nobody may frame the site; no plugins; forms post only here. On https: `upgrade-insecure-requests` and HSTS (two years, subdomains).
  - **On every answer, static files too:** `nosniff`, a strict referrer policy, `X-Frame-Options: DENY`, `Cross-Origin-Opener-Policy` (Google's popup still works), a permissions policy that allows only location (the map's "near me"); no `X-Powered-By`.
  - Zod now runs without `new Function`, which the policy forbids (the request form raised a violation).
- **Error reports to Sentry, errors only, scrubbed, behind `AWEZ_SENTRY_DSN`.** The server reports its own errors. The browser's uncaught errors go by `sendBeacon` to the site's `/api/errors` (about 0.5 KB of code; no Sentry script on the page), which takes only this site's reports, at most 5 a minute per address, and forwards them. Every event loses the user, cookies, headers but the browser's name, query strings and bodies; phone numbers, e-mail addresses, tokens and standalone codes in messages become `[phone]`, `[email]`, `[token]`, `[number]`. No tracing, replays or sessions.
- **Search results come with the page** instead of streaming in after a skeleton. Lighthouse measured search's largest paint at 2.7 to 3.0 s on a slow phone, over the 2.5 s budget: the streamed results waited for the scripts. Now it is under (below), and the results show even without JavaScript.
- **`docs/DEPLOY.md`**: the owner's accounts and values, the Dokploy application step by step, the environment table, what the backend must be told, nine checks after a deploy, every later deploy, rollback, and running the image locally.

## Screens

The production image (`docker run` with only `AWEZ_API_URL` and `AWEZ_SITE_URL`), against the local backend's demo city, in Chromium at 390 px. None of these pages raised a policy violation, the map included, with the real OpenFreeMap tiles:

| Home (390)                                  | A listing (390)                                | A craftsman (390)                                | The map (390)                              |
| ------------------------------------------- | ---------------------------------------------- | ------------------------------------------------ | ------------------------------------------ |
| ![](img/008/container-home-390.png)         | ![](img/008/container-listing-390.png)         | ![](img/008/container-craftsman-390.png)         | ![](img/008/container-map-390.png)         |

Desktop, 1280 px:

![](img/008/container-home-1280.png)

The container's headers on the home (`curl -sI http://localhost:3030/`, the nonce shortened):

```
content-security-policy: default-src 'self'; script-src 'self' 'nonce-…' 'strict-dynamic'; style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style; img-src 'self' data: blob: http://host.docker.internal:8020; font-src 'self' data:; connect-src 'self' https://accounts.google.com/gsi/ https://firebaseinstallations.googleapis.com https://fcmregistrations.googleapis.com https://tiles.openfreemap.org; frame-src https://accounts.google.com/gsi/; worker-src 'self' blob:; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'
x-content-type-options: nosniff
referrer-policy: strict-origin-when-cross-origin
x-frame-options: DENY
cross-origin-opener-policy: same-origin-allow-popups
permissions-policy: geolocation=(self), camera=(), microphone=(), payment=(), usb=(), serial=(), bluetooth=(), browsing-topics=()
```

The same container without its addresses:

```
$ docker run --rm awez-eh-app:008
The site cannot start:
- AWEZ_API_URL is not set: the address of the awez-eh API.
- AWEZ_SITE_URL is not set: the public address of this site.
See docs/DEPLOY.md.
(exit code 1)
```

## Decisions for the owner

All are in `DECISIONS.md` under "W8 Release" (106 to 114). These are marked Review:

1. **The content security policy** (106): a nonce per request, only our scripts and what they load; styles still allow inline. Cost: inline styles stay allowed (React's style attributes and the map need them); a new outside service (an analytics tool, another map host) needs a line in `server/security-headers.ts`, and the security test fails until it has one.
2. **Sentry on the server only, the browser's errors through the site** (108). Cost: the browser's stacks arrive minified, as no source maps are uploaded (that needs a Sentry token in the build); Sentry's own browser SDK would have cost about 30 KB on every page, over the budget, and a third-party host in the policy.
3. **The image is built by GitHub Actions and deployed by a press in Dokploy** (110), as the backend. Cost: a deploy is a manual step.
4. **HSTS for two years with subdomains, without `preload`** (112). Cost: every subdomain of the app's domain must serve https; `preload` is the owner's choice later, as it is hard to undo.

Also worth knowing:

- **A production server without its two addresses stops at start** (107), instead of running against `localhost`.
- **Zod runs without `new Function`** (109), which the policy forbids.
- **Photos from another host are allowed by name** (111): when the backend moves photos to R2, its public domain goes in `AWEZ_MEDIA_ORIGINS`, or the browser refuses them.
- **The other headers** (113), and **search results come with the page** (114).

## Backend changes

None. What the backend must be told when the site goes live is in `docs/DEPLOY.md` (step 5): `AWEZ_WEB_APP_ORIGINS`, `AWEZ_WEB_APP_URL`, the website's Google client id in `AWEZ_GOOGLE_CLIENT_IDS`, and `AWEZ_WEB_REDIRECT_SHARE_PAGES=true` once the site is checked.

## Verification

- **`pnpm check`: green.** 529 Vitest tests (494 before). New tests cover:
  - the policy for each configuration (http or https, media origins, the map's host, development), the HSTS rule and the constant headers;
  - the scrubber: users, breadcrumbs, cookies, headers but the user agent, query strings and bodies go; phone numbers (four forms), e-mail addresses, Sanctum and long tokens and standalone codes are replaced in messages, exceptions and extra data; a stack's file names and line numbers stay;
  - the error report's validation (kinds, sizes, a path of this site only), "from this site" (`Sec-Fetch-Site` or `Origin`), the per-address limit;
  - `/api/errors`: forwards this site's report; sends nothing without a DSN; drops another site's or a too large one; five a minute per address;
  - the browser reporter: nothing unless the page says reports are on, at most five a page, the path without its query;
  - the configuration (media origins, Sentry) and the production start-up check, which says what is missing and stops;
  - `@awez/logic`: Zod is configured without `new Function`.
- **`pnpm build`: green.**
- **`pnpm test:e2e`: 166 passed** (159 before), at 390 px and 1280 px, against the production build with the stand-in API. New:
  - every page carries the headers, with a nonce of its own per request;
  - no policy violation on the home, a list, a listing, a craftsman, a place, the map, sign-in (Google stubbed), privacy, and twelve signed-in screens (account, notifications and their settings, requests, a new request, a request, bookings, a booking, urgent, adding a property and a used item, my listings); the scripts carry the nonce;
  - the map draws under the policy;
  - a browser error reaches the stand-in's Sentry endpoint through the site as `e2e boom for [phone] and [email]`, with the environment and the path, and no phone number, e-mail address, query string or session cookie; a report from another site is not forwarded;
  - search results are in the page even without JavaScript.
- **`pnpm e2e:live`:** 21 of 22 passed against `localhost:8020` on the development server, which now runs under the policy too (with `'unsafe-eval'`, development only); no policy error in any of them. The one failure: on desktop, the urgent request in the bookings spec was closed by the backend as "no one answered" before the test cancelled it, while both widths ran at once on the slow development server. Run again alone, it passed. The test and the urgent screens are unchanged by this task.
- **The image** (`docker build`, then `docker run` against `localhost:8020`): it starts with only `AWEZ_API_URL` and `AWEZ_SITE_URL`, serves the home (200), a listing, a craftsman, the map and `/offline` (200), runs as user 1000, and its health check reports `healthy`; without the two addresses it prints which are missing and exits with code 1. CI now checks both: with its addresses the container answers as a user other than root, with `nosniff`; without them it must exit with an error, not hang, and name `AWEZ_API_URL`. The service worker registers and activates in Chromium from the image. The built-in browser of the Claude app refuses service workers on every site, so it was checked in Playwright's Chromium.
- **Budgets** (production build):
  - First-load JavaScript (budget 150 KB, the end-to-end test): home 145.1 KB, sign-in 145.4 KB, `/real-estate` 148.5 KB, a property's page 149.6 KB, a craftsman's page 149.6 KB, a place's page 149.1 KB, search 146.6 KB, categories 142.3 KB, `/requests`, `/bookings` and `/urgent` for a guest 144.2 KB. The error reporter added about 0.7 KB.
  - Lighthouse 13.6 (mobile profile: simulated slow 4G and 4x CPU), on the production image against the local backend, three runs each:

    | Page        | Performance | Accessibility | Best practices | SEO | LCP           | TBT    | CLS |
    | ----------- | ----------- | ------------- | -------------- | --- | ------------- | ------ | --- |
    | Home        | 100         | 100           | 100            | 100 | 1.06–1.07 s   | 70 ms  | 0   |
    | A listing   | 100         | 100           | 100            | 100 | 0.79–0.80 s   | 70 ms  | 0   |
    | A craftsman | 100         | 100           | 100            | 100 | 0.80–0.86 s   | 30 ms  | 0   |
    | Search      | 99–100      | 100           | 100            | 63  | 0.77–0.84 s   | 100 ms | 0   |
    | Sign-in     | 100         | 100           | 100            | 63  | 0.91 s        | 10 ms  | 0   |

    SEO is 63 on search and sign-in only for "page is blocked from indexing": both are `noindex` on purpose. Before decision 114, search measured LCP 2.7 to 3.0 s (performance 94 to 96).
- **Self-review** (as a strict reviewer):
  - The token stays in its cookie: an error report carries only a kind, the message, the stack and the path; Sentry never gets cookies or headers but the user agent, and messages are scrubbed of phone numbers, e-mail addresses, tokens and codes (CLAUDE.md rule 7). `/api/errors` answers 204 to everything, so it tells a caller nothing.
  - No new third-party script: the policy allows only Google's sign-in and Firebase's push hosts (which our own bundled code calls), and the map's tiles.
  - No user-facing strings were added (the start-up message is for the operator's log); no CSS changed.
  - Found and fixed in the review: Zod's `new Function` probe broke the policy on the request form (109); `"sideEffects": false` in `@awez/logic` made the bundler drop that setting, so the package now names the file; the start-up check only logged and left a container serving nothing, so it now stops the process (107); search's largest paint was over budget (114).

## Not done and follow-ups

- **Nothing is deployed.** The owner creates the accounts and follows `docs/DEPLOY.md`: the Dokploy application from the GHCR image, the domain and HTTPS, the environment, then the nine checks after the deploy (sign-in with Google, a real push on a phone, a Sentry event, the PWA installed and offline).
- **Google sign-in, Firebase push and Sentry have only run with fakes**: they need the owner's web OAuth client, the Firebase web app's five values and a Sentry DSN.
- **Photos under the policy were checked only with the stand-in API**: the demo city has no photos. The first deploy's check 1 opens listings with photos.
- **The first-load budget is nearly full** on a listing's and a craftsman's page (149.6 of 150 KB): the next feature on those pages has to remove as much as it adds, or move code behind a dynamic import.
- **Browser stacks are minified in Sentry** (108): uploading source maps needs a Sentry auth token in the image's build, a later step if the owner wants it.
- **Lighthouse ran against the local backend**; on the server the API's distance adds to the time to first byte. Check 7 after the deploy measures the home there.
