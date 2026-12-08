# Report 001: W1 Foundation

- PR: #1 (https://github.com/AbdulrahmanMasoud/awez-eh-app/pull/1). CI: see the PR (green on the last commit before the merge).
- Branch: task/001-foundation.

## What changed

- The website exists: `pnpm dev` serves it on `http://localhost:3020` against the backend on `localhost:8020`.
- A resident sees the home shell of the demo in Arabic, right-to-left: the green header with the city the API serves, the name, notifications, the greeting by Cairo's hour, the search box, "write your request", and the bottom navigation with its five places and the yellow add button.
- Choosing English on the account screen turns every page to English, left-to-right, and the choice is remembered.
- A resident can sign in locally (`fake:<email>`, development only) and sign out. The Sanctum token lives in an httpOnly cookie; no page script, response body or readable cookie ever holds it.
- The site installs as an app (manifest, icons) and has a service worker: a visited page opens offline, an unvisited one gets an offline page, and a banner says when the connection is gone.
- Nothing else is built yet: the other four places of the navigation and search say "coming soon" and lead back home.

## Screens

Against the real backend and its demo city.

| Home, Arabic, 390 px         | Home, English, 390 px        |
| ---------------------------- | ---------------------------- |
| ![](img/001/home-ar-390.png) | ![](img/001/home-en-390.png) |

Home, Arabic, 1280 px:

![](img/001/home-ar-1280.png)

| Account, guest                        | Account, signed in                        | Not found                         | Offline                         |
| ------------------------------------- | ----------------------------------------- | --------------------------------- | ------------------------------- |
| ![](img/001/account-guest-ar-390.png) | ![](img/001/account-signed-in-ar-390.png) | ![](img/001/not-found-ar-390.png) | ![](img/001/offline-ar-390.png) |

## Decisions for the owner

All are in `DECISIONS.md` under "W1 Foundation"; the ones marked Review:

1. **TypeScript 5.9, not 7** (9). The lint and type-generation tools do not accept 7 yet. Cost of waiting: none now; an upgrade later.
2. **Our own typed dictionary instead of i18next or next-intl** (10). No dependency and the same code on web and mobile; cost: only plurals and `{name}` filling, no richer message format.
3. **Money is a decimal string in the API, not minor units** (11). The client parses it with `BigInt`, no floats. Either `CLAUDE.md` rule 6 is reworded or the API changes; nothing breaks meanwhile.
4. **The production build uses webpack** (12), because Serwist's Turbopack variant needs two unnamed packages. Cost: a slower build. Alternative: approve `@serwist/turbopack` and `esbuild`.
5. **The JavaScript budget is tight** (15). Next.js and React alone are 134 KB of the 150 KB. The home page is at 145 KB because public pages are drawn on the server and skip the query cache. Later public pages with interactive parts will need those parts loaded after the first paint, or a higher budget.
6. **One round button in the header, no voice search, the city is a label** (16): the API has no conversations, no voice endpoint and one city.
7. **No Lighthouse in CI** (19): it is not a named dependency. The budget is a Playwright test and LCP was measured by hand under the same throttling.
8. **The icons are a placeholder** (21): a yellow Arabic question mark on green, drawn by a script, until there is a logo.

## Backend changes

- [awez-eh#36](https://github.com/AbdulrahmanMasoud/awez-eh/pull/36), merged as `9eda896`: every operation in the OpenAPI file has a unique `operationId`. Without it `openapi-typescript` refused the file. Additive: no endpoint or answer changed.
- Not a code change: the backend's git-ignored local `.env` got `AWEZ_API_DOCS=true` and `AWEZ_SIGN_IN_FAKE=true`, which local work on the clients needs.

## Verification

- **`pnpm check`: green.** Prettier, ESLint, TypeScript in 6 packages, 180 Vitest tests in 13 files, the architecture check.
  - Packages: tokens (TypeScript and CSS equal), i18n (key parity, plurals), logic (money without floats, Cairo dates, digits), the API client and `ApiError`, the three lint rules, the architecture check.
  - Web: 14 proxy tests (path, query, token, JSON and multipart bodies, what is not forwarded, the refused paths, cross-site writes, 401, an unreachable API), 19 tests of the sign-in, session, sign-out and language routes (the token is in no body and no `Set-Cookie` the test can read), and the components (header, sections, navigation, offline banner, language switch, account panel).
- **`pnpm build`: green** (`next build --webpack`, standalone output).
- **`pnpm test:e2e`: 24 passed** against the production build with the API mocked by MSW handlers, at 390 px and 1280 px: Arabic and RTL, the demo's header and navigation, fonts only from the app's origin, no sideways scroll, the skeleton while the API is slow, the API's error message and a retry that works, every place of the navigation, the skip link, 404, the account screens, the token in no script-readable place, a stale token dropped, the proxy's refusals, English and back, the manifest and icons, the offline fallback, the JavaScript budget.
- **Accessibility:** axe reports no serious or critical violation on the home page (Arabic, English, error state) and the account page. One was found and fixed on the way: the subtitle in the "write your request" card did not reach 4.5:1 in the demo's colour, so it is white.
- **Performance, production build:** first-load JavaScript of `/` is 145.1 KB compressed (budget 150). LCP 0.58 to 0.60 s over three cold loads at 4x CPU, 1.6 Mbps, 150 ms (budget 2.5 s).
- **Real run against `localhost:8020`** (`pnpm e2e:live`, 1 passed, and by hand for the screenshots): local sign-in from the browser, the account shows, the cookie is httpOnly and `SameSite=Lax`, `document.cookie` and storage hold no token, no `/api/*` answer contains it, `GET /api/proxy/v1/me` answers the account, sign-out removes the cookie and the same call then answers 401.
- **Docker:** `docker build` succeeds (230 MB). The container answers `/` with 200, runs as uid 1000, proxies the API, serves `/sw.js` and `/offline`, and answers 404 to `/api/auth/fake`.
- **Self-review, as a strict reviewer.** Found and fixed: the proxy would have passed the API's sign-in endpoints through, whose answer carries the token (now refused, tested); the query library was shipped to every page through the package's single entry (hooks moved to `@awez/api/react`); the low-contrast subtitle. Checked and clean: no hand-written response type, no literal string or hex colour in a component (lint), logical CSS only (lint), money and dates only in `@awez/logic`. No brokered screen exists yet (rule 4 starts with task 003).

## Not done and follow-ups

- The demo was followed from its source (`docs/design/demo/index.html`), not from a browser at phone width.
- The bell links to the account screen and the search box to a "coming soon" page until tasks 003 and 007 build them.
- The proxy does not pass the resident's IP address to the API, so the API's rate limits would see one address for everyone. Task 008 (release) must forward it and the backend must trust the web server as a proxy.
- No security headers (CSP and the like) yet: task 008.
- The home page's API call is not cached; a short `revalidate` belongs with the public pages of task 003.
- One Playwright check (the offline fallback) retries its navigation: when the connection drops, the router of the page being left rewrites its history entry, which can cancel a scripted navigation. A resident's tap is not affected.
