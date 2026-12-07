# CLAUDE.md

Rules for AI coding assistants and humans working on the Awez Eh clients. Read all of it before changing code. If a request conflicts with a rule here, stop and explain the conflict instead of breaking the rule.

## Project in one paragraph

Awez Eh ("What do you want?") is a city app for Sadat City, Egypt: real estate (the platform brokers some listings and takes a commission), craftsmen and home services, restaurants, shops and pharmacies, second-hand items, requests ("write what you want and the right people answer"), bookings, "a craftsman in 30 minutes", reviews and notifications. The backend is a separate repository, `awez-eh` (Laravel 13, a versioned JSON API under `/api/v1`, Sanctum tokens, docs by Scribe with an OpenAPI file). **This repository holds the clients:** the website, a Next.js app that is also the installable PWA, now; and a React Native (Expo) app later, sharing packages with it. Design: `docs/ARCHITECTURE.md`. Build order: `docs/BUILD_PLAN.md`. The approved look: `docs/design/`.

**Versions** follow the latest stable releases (Node LTS, pnpm, Next.js, React, TypeScript, Tailwind CSS). Ask before changing a major version. Confirm APIs of the installed versions from their documentation, not from memory: Next.js changes between majors.

## Layout

```
apps/
  web/                 # Next.js (App Router), the website and the PWA
  mobile/              # Expo, later (BUILD_PLAN phase M)
packages/
  api/                 # generated API types, the typed client, query keys and hooks (TanStack Query)
  i18n/                # every user-facing string, ar and en, one source for web and mobile
  tokens/              # colors, spacing, radii, type scale (the brand), as TS and CSS variables
  logic/               # pure rules shared by both apps: money, dates in Cairo, phone numbers, "open now", form schemas (Zod)
  config/              # shared tsconfig, lint and test configuration
docs/
```

- **Packages never import from apps.** `packages/*` contain no React DOM or Next.js code (`api` may use React Query, which both apps use). An architecture check enforces it.
- Code that both apps will need goes in a package from the first day, even while only `web` uses it.

## Commands

```bash
pnpm install
pnpm dev            # apps/web on http://localhost:3020, against the backend at http://localhost:8020
pnpm check          # THE gate: format check, lint, typecheck, unit tests, architecture checks
pnpm test           # unit and component tests (Vitest)
pnpm test:e2e       # Playwright against apps/web (mocked API by default)
pnpm api:generate   # regenerate packages/api from the backend's OpenAPI file
pnpm build
```

The backend runs in its own repository with Sail (`localhost:8020`). For local work it has `AWEZ_SIGN_IN_FAKE=true` (sign in with `fake:<email>`) and the `log` phone-verification driver; its demo city is the data to develop against.

## Definition of done (every step)

1. **Scope written first** in `docs/BUILD_PLAN.md`: acceptance criteria before code.
2. **Tests first** for logic and behavior: unit tests for `packages/logic`, component tests for interactive components, Playwright for each user flow.
3. **`pnpm check` green.** No `any`, no `@ts-ignore` / `@ts-expect-error` without a written reason, no skipped tests.
4. **Real run** against the local backend with its demo city, in a browser, at phone width (390 px) and desktop (1280 px), in Arabic. Screenshots in the report.
5. **Accessibility and performance** checked for the pages the step touches (section below).
6. **Docs updated:** this file if a rule changed, `ARCHITECTURE.md` if the design changed, `BUILD_PLAN.md`, `DECISIONS.md`.
7. **Commit** with a Conventional Commit (`feat(web): property list with filters`).
8. **Report** in `docs/reports/` (template in `docs/tasks/README.md`).

Never say a step works without having run it.

## Non-negotiable rules

1. **The API is the only source of truth.** No business rule is re-decided in the client: prices, statuses, allowed actions (`allowed_actions`), who may see what. The client shows what the API returns and hides buttons the API did not allow.
2. **Types come from the API.** `packages/api` is generated from the backend's OpenAPI file (`openapi-typescript`); never hand-write a response type. When the backend changes, regenerate and fix what breaks.
3. **The token never reaches browser JavaScript.** Sign-in goes through Next.js route handlers that store the Sanctum token in an `httpOnly`, `Secure`, `SameSite=Lax` cookie. The browser calls the API through the app's own proxy route (`/api/proxy/...`), which adds the token server-side; server components read it from the cookie. No token in `localStorage`, `sessionStorage` or a readable cookie.
4. **Brokered listings never show an owner.** The API already hides it; the client never adds a "call the owner" path for `brokered = true` (viewing request only). A test checks each brokered screen.
5. **Arabic first, RTL first.** `lang="ar" dir="rtl"` by default; English from the user's choice. Logical CSS only (`ms-*`, `pe-*`, `start-*`, `text-start`); no `left`/`right` utilities (lint rule). Every user-facing string comes from `packages/i18n`; no literal text in components (lint rule).
6. **Money, dates and digits** go through `packages/logic`: money from the API's minor units (piasters) with `Intl.NumberFormat`, never float arithmetic; times are UTC from the API and shown in `Africa/Cairo`; the digit style is one setting (`DECISIONS.md`).
7. **Privacy.** No analytics or third-party script without the owner's yes. Never log phone numbers, tokens or codes (client or server). Photos are uploaded to the API, which strips their metadata.
8. **Public pages are server-rendered.** Listing, craftsman, place and used-item pages, and the area/district index pages, render on the server with Open Graph tags, so they are readable by search engines and show a photo when shared. Signed-in screens may render on the client.
9. **The PWA works on a bad connection.** The app shell is cached; lists show the last data with a clear "offline" state; forms keep their draft. No screen is a blank spinner.

## Next.js practices we follow

- App Router. Server Components by default; `"use client"` only for interactivity, as low in the tree as possible.
- Data: public pages fetch on the server (with `revalidate` where safe, never for personal data); interactive screens use TanStack Query through `packages/api` hooks, via the proxy.
- Mutations: through `packages/api` mutation hooks calling the proxy; no Server Actions that bypass the typed client.
- Forms: React Hook Form with Zod schemas from `packages/logic`; the API's `errors` object mapped onto the fields; the API's `message` shown as is (it is already translated).
- The API's error shape is `{ message, code, errors }`; `packages/api` turns it into a typed `ApiError` with `code`. Handle codes, never message text.
- Images: `next/image` with the API's `width`/`height`; the API gives `thumb_url` (480) and `large_url` (1600).
- Maps: MapLibre GL with OpenFreeMap tiles (the backend's ADR 0005), loaded only on screens with a map.
- PWA: a service worker with Serwist, a web app manifest (Arabic name, brand colors, icons), install prompt, web push through Firebase Cloud Messaging (the backend sends; the client registers its token with the API's `web` platform).
- Environment: `NEXT_PUBLIC_*` only for values safe to publish; read once in `apps/web/src/config.ts`.

## Design

- The approved look is the interactive demo in `docs/design/demo/index.html` (open it in a browser, phone width). Screens, words and flows follow it; where the real API differs, the API wins and `DECISIONS.md` records the difference.
- Brand tokens in `packages/tokens`: green `#0B6B37` (dark `#08522A`, light `#E8F4EC`), yellow `#FFC93C`, ink `#14201A`, muted `#5C6B63`, background `#F5F7F4`, orange `#C2410C`; font Readex Pro, self-hosted (no font CDN).
- Tailwind CSS with the tokens as its theme; no hex values in components (lint rule).
- Components: accessible primitives (Radix through shadcn/ui is fine on the web), restyled to the brand. Icons: Lucide (the backend names trades and categories by Lucide names).
- Icon-only buttons have `aria-label`; touch targets at least 44 px; text contrast at least 4.5:1.

## Accessibility and performance budgets

- Each touched page: no critical axe violations (Playwright + axe), keyboard reachable, visible focus.
- Mobile: first load JS of a public page under 150 KB gzipped; LCP under 2.5 s on Lighthouse's mobile profile against a production build; numbers in the report.

## Tests

- Vitest for `packages/*` and components (Testing Library). Playwright for flows, with the API mocked by MSW from fixtures shaped by the generated types; a smaller `e2e:live` suite runs against the local backend.
- A bug fix starts with a failing test.

## Git

- `main` is the only long-lived branch; short branches per task, merged by pull request once the definition of done holds.
- Conventional Commits, one concern per PR.
- Commit messages and PR bodies carry no AI attribution lines (no `Co-Authored-By`, session links or "Generated with"): the owner's rule.
- No secrets in the repository; `.env.local` is ignored. Before every commit, scan the staged diff for keys (`AIza`, `ghp_`, private keys).
- Never force-push or rewrite pushed history.
- Significant decisions get an ADR in `docs/adr/`.

## Language

Everything in the repository is English (code, comments, docs, commits), except `packages/i18n`'s Arabic strings, test fixtures, and the design reference.

## When unsure

Read the backend's `docs/ARCHITECTURE.md` and API docs (`http://localhost:8020/docs`), and the closest existing screen here. Choose the boring, explicit option. Ask before adding a dependency that is not named here.
