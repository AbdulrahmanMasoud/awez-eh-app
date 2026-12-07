# Build plan

The order in which the Awez Eh clients are built. Each step ends with something that runs against the local backend and is verified before the next step starts. Every step follows the definition of done in `CLAUDE.md`. A step's acceptance is written here before its work starts; the task that builds it expands it into **Acceptance** and **Verify** lines.

The look, words and flows follow `docs/design/demo/index.html`.

## Phase W — the website and PWA

- [ ] **W1 Foundation.** pnpm monorepo (`apps/web`, `packages/api|i18n|tokens|logic|config`); Next.js App Router with TypeScript strict; Tailwind with `@awez/tokens`; Readex Pro self-hosted; RTL Arabic layout with English switch; `@awez/i18n` wired with typed keys; `pnpm api:generate` from the backend's OpenAPI file and the typed client with `ApiError`; the proxy route and the cookie-based sign-in (fake driver locally); lint rules (no `left/right` utilities, no literal UI text, no hex colors, packages never import apps); Vitest, Playwright with MSW and axe; the PWA shell (manifest, icons, Serwist, offline page); CI running `pnpm check` and the e2e suite; a `Dockerfile` with Next.js standalone output. A first screen: the home page shell with the bottom navigation of the demo.
- [ ] **W2 Sign-in and account.** Sign-in screen (Google button; fake in local), onboarding of the demo, phone confirmation (WhatsApp link method and typed-code method, whichever `GET /app/config` says), profile (name, district, language, avatar), sign-out, delete account with its warning, notification preferences.
- [ ] **W3 Browse and search.** Home (search box with suggestions, the areas, quick chips, sections fed by the API), global search, and for each area (real estate, services, places, used): list with filters and sorts, a map view (MapLibre), "near me" (browser location with a clear permission flow), detail page server-rendered with Open Graph, photos gallery, contact reveal (non-brokered) or viewing request (brokered), share, favorite, report, block. Area and district index pages. Favorites screen.
- [ ] **W4 Publishing.** Add and edit for a property, a used item, a craftsman profile (trades, prices, work photos, verification request) and a place (hours, items, offers, claim an existing place); uploads ahead of the form with progress and retry; "my listings" with statuses, rejection reasons and the API's `allowed_actions`; drafts kept offline.
- [ ] **W5 Requests.** Write a request (area, trade or category, text, budget, place, photos; the contact-details filter's messages), my requests with replies, requests for me, reply and edit my reply, the public feed, requests I replied to.
- [ ] **W6 Bookings, urgent and reviews.** Book a viewing or a visit, my bookings and incoming, each move from `allowed_actions`, reschedule, the timeline; the urgent flow for residents (live offers, accept, cancel) and craftsman mode (availability with location, answering offers in time); reviews after a completed visit, the craftsman's reply, badges shown.
- [ ] **W7 Notifications and PWA polish.** Web push permission at the right moment (not on first load), token registration, the notifications screen with unread count and deep links, install prompt, offline states everywhere, error and empty states, the about, privacy and terms pages (texts from the owner), sitemap and robots for the site, redirects from the backend's share pages.
- [ ] **W8 Release.** Production build in Docker for Dokploy, environment names, security headers (CSP without third-party scripts beyond Google sign-in and Firebase), Sentry (errors only, personal data scrubbed), Lighthouse and budgets measured on the production build, `docs/DEPLOY.md`.

## Phase M — the mobile app (after phase W)

- [ ] **M1** Expo app in `apps/mobile` with Expo Router, the shared packages, native sign-in, secure token storage.
- [ ] **M2…** The screens of W2 to W7 in React Native, then store builds.
