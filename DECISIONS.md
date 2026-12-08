# Decisions log

Decisions taken while executing `docs/BUILD_PLAN.md`: what was chosen and why, so it can be reviewed and reversed. Significant ones also get an ADR in `docs/adr/`. Entries marked **Review** need the owner's eyes.

## Before W1

1. **The website is Next.js and is also the PWA** (owner's choice, ADR 0001). It stays after the mobile app exists.
2. **The mobile app comes later, in React Native with Expo,** in this repository (`apps/mobile`), sharing `packages/*`.
3. **One monorepo with pnpm workspaces** for both clients.
4. **The token never reaches browser JavaScript:** an httpOnly cookie and a proxy route (CLAUDE.md rule 3).
5. **API types are generated** from the backend's OpenAPI file.
6. **The design is the approved interactive demo** (`docs/design/demo/`).
7. **Digits:** Western digits (0–9) in the app, as in the admin panel, until the owner decides otherwise (backend OPEN_QUESTIONS 7). **Review.**
8. **Hosting:** a Docker image run by Dokploy next to the backend, as the owner runs SellBubble.

## W1 Foundation (task 001)

9. **TypeScript 5.9, not 7.** TypeScript 7 is the latest release, but `typescript-eslint`, Next.js' lint plugin and `openapi-typescript` do not accept it yet. Move up when they do. **Review.**
10. **Strings: our own typed dictionary, neither i18next nor next-intl.** `@awez/i18n` is two objects (`ar` is the source, `en` must match its shape or the typecheck fails), a `createTranslator` with `{name}` filling and plural forms by `Intl.PluralRules`, and a small React context (`@awez/i18n/react`). It adds no dependency, works the same on the server, in the browser and in React Native, and adds almost nothing to the first load. Cost: no message-format features beyond plurals; if they are needed later, the dictionary moves to a library behind the same `t()`. **Review.**
11. **Money from the API is a decimal string, not minor units.** The API answers `{ "amount": "6500.00", "currency": "EGP" }`. `@awez/logic` reads the string into piasters with `BigInt` and formats from there, so there is still no float arithmetic; `CLAUDE.md` rule 6 says "minor units" and is left as written. **Review** (the rule's wording, or the API's shape).
12. **The service worker is built by webpack.** Serwist's Next.js integration (`@serwist/next`) needs webpack; its Turbopack variant needs two packages the rules do not name. So `pnpm build` is `next build --webpack`, and `pnpm dev` runs on Turbopack with no service worker. Cost: a slower production build than Turbopack's. **Review.**
13. **The session cookie is `Secure` everywhere except on `localhost`.** A browser drops a `Secure` cookie on plain local HTTP, so the flag follows the host, not `NODE_ENV`; every real host gets it. `httpOnly` and `SameSite=Lax` always.
14. **The proxy refuses the API's own sign-in endpoints** (`/api/v1/auth/*`) as well as everything outside `/api/v1`: their answer carries the token, which must not reach browser JavaScript. Sign-in and sign-out go through `/api/auth/*`. It also refuses a write whose `Origin` is another site, and forwards none of the browser's cookies.
15. **Public pages are drawn on the server and do not load the query cache.** The home page asks `GET /app/config` on the server and streams the rest behind a skeleton; TanStack Query and the proxied client load only on interactive screens (`ApiProvider`), and the hooks live in `@awez/api/react`. Reason: Next.js 16 with React 19 is 134 KB of compressed JavaScript before any of our code, so the 150 KB budget leaves 16 KB. The home page is at 145 KB. **Review:** the budget will be tight on public pages with interactive parts (a favourite button, a map); the choice then is to load those parts after the first paint, or to raise the budget.
16. **The header has one round button, not the demo's two.** The demo shows messages and notifications; the API has no conversations, so only the bell is there. The demo's voice-search button is left out for the same reason (no endpoint). The city is a label, not a chooser: the API serves one city. **Review.**
17. **The offline page is a plain document** (`/offline`, a route handler), not a React page: the service worker serves it under whatever address was asked for, and a hydrated page would try to load that address's data.
18. **The service worker never keeps `/api/*` answers** for now: they belong to one account. "The last data while offline" comes with the lists (W7).
19. **The first-load JavaScript budget is a test** (`e2e/home.spec.ts`), and performance is measured without Lighthouse (it is not a named dependency): LCP by `PerformanceObserver` on the production build under Lighthouse's mobile throttling (4x CPU, 1.6 Mbps, 150 ms). **Review** if Lighthouse itself is wanted in CI.
20. **Readex Pro comes through `next/font/google`:** the files are downloaded when the app is built and served from the app; a browser never asks a font host. Cost: the build needs the network. An end-to-end test checks that every font request goes to the app's own origin.
21. **The app's icons are drawn by a script** (`apps/web/scripts/make-icons.mjs`): the yellow Arabic question mark on the brand green. A placeholder until the owner has a logo. **Review.**

## W2 Sign-in and account (task 002)

22. **Sign-in is Google, not the demo's phone-first form.** The API signs in with a Google account and confirms the phone afterwards, so the screen keeps the demo's look (brand mark, one button, the line about the terms) with Google's button. The button is Google Identity Services, the one third-party script, loaded only on `/sign-in` and only when `AWEZ_GOOGLE_CLIENT_ID` is set (a server value handed to the page at run time, so one image serves every environment). **Review:** it needs the owner's Google OAuth client; until then the screen shows a notice (and the local form in development).
23. **The phone is confirmed after sign-in and can be left for later.** The API asks for a phone only when publishing, requesting or booking (`phone_required`), so the screen has "later"; those steps will send the resident back to it.
24. **Onboarding is `/welcome`, shown once after a new account** (the API answers 201), and can be opened again from the account screen. Its slides are drawn with Lucide icons, not the demo's illustrations (no artwork files exist), and the demo's "what do you look for" chips are not built: the API has no such field. **Review:** artwork from the owner, and whether interests are wanted (a backend change).
25. **Districts come from `GET /places/options`.** There is no endpoint for the city's districts alone; the places options carry the same list. A small `districts` list in `GET /app/config` would be cleaner (noted in the report, not asked for yet). **Review.**
26. **Left out of the account screen:** dark mode (not in the brand tokens) and the demo's counters and menus of later steps, which come with their steps. **Review** for dark mode.
27. **The language is chosen on the account screen** and, when signed in, saved to the account first (`PATCH /me` `locale`) and then to the cookie, so the API's messages and notifications follow it.
28. **Notification settings live at `/me/settings/notifications`;** a switch is sent at once and goes back if the API refuses.
29. **Deleting the account and signing in are routes of the app** (`/api/auth/delete-account`, `/api/auth/google`), not proxied calls: the cookie changes in the same answer. Both refuse cross-site requests; the Google route answers 404 without a client id and refuses `fake:` credentials.
30. **The bottom navigation is hidden on `/sign-in` and `/welcome`,** as in the demo.
31. **The sign-in screen does not load the query cache,** and the shared packages are marked free of side effects so a page ships only what it imports: `/sign-in` is 147.4 KB of the 150 KB budget, now a test for both public pages. The signed-in screens (not under the public budget) load 165 to 210 KB. **Review** with decision 15.
32. **Forms: React Hook Form with a 20-line Zod resolver of our own** instead of `@hookform/resolvers` (not a named dependency). Schemas in `@awez/logic` give message keys (`form.*`), which the screen translates; the API's `errors` are set on their fields. Zod, React Hook Form and Radix Dialog were added, all named in `CLAUDE.md`.
33. **Guards are two:** the server sends a signed-out visitor of a signed-in page to `/sign-in?next=...` (`requireSession`), and in the browser any 401 from the API drops the session and lands there too. `next` is only ever a path of this site.
34. **The WhatsApp method asks `GET /me` every 3 seconds, only while the tab is visible,** until the number is confirmed or the confirmation expires. Cost: a few requests per confirmation; the API has no push for it.
