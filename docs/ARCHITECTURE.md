# Architecture

## 1. Where the clients sit

```
Browser / installed PWA ──> apps/web (Next.js, Node server) ──> awez-eh API (/api/v1, Laravel)
                                 │  public pages: server-rendered, anonymous API calls
                                 │  signed-in screens: client components ─> /api/proxy/* ─> API with the token from an httpOnly cookie
                                 └─ sign-in route handlers keep the Sanctum token server-side
Expo app (later) ──────────────────────────────────────────────> awez-eh API directly (token in the device's secure storage)
```

Both apps use the same packages: the generated API client and hooks, the strings, the tokens and the pure rules.

## 2. Packages

| Package | What | Used by |
| --- | --- | --- |
| `@awez/api` | `schema.d.ts` generated from the backend's OpenAPI file; a typed fetch client (`openapi-fetch`) whose base URL and auth are injected by the app; `ApiError` from `{message, code, errors}`; query keys and TanStack Query hooks per endpoint group | web, mobile |
| `@awez/i18n` | `ar` and `en` dictionaries, typed keys, plural rules; Arabic is the default | web, mobile |
| `@awez/tokens` | brand colors, spacing, radii, type scale; exports TS values and a CSS file of variables for Tailwind | web, mobile |
| `@awez/logic` | money formatting from minor units, Cairo dates and relative times, Egyptian phone formatting, opening-hours display, Zod schemas for every form (mirroring the backend's Form Requests) | web, mobile |
| `@awez/config` | tsconfig, lint and Vitest presets | all |

## 3. The web app

- **Routes** (Arabic UI, Latin paths): `/` home; `/search`; `/real-estate`, `/real-estate/[id]`; `/services`, `/services/[id]`; `/places`, `/places/[id]`; `/used`, `/used/[id]`; `/requests/new`, `/requests/[id]`, `/requests/for-me`; `/urgent`; `/bookings`, `/bookings/[id]`; `/me` and its pages (listings, favorites, notifications, settings, provider profile, place management); `/sign-in`; area and district index pages for search engines (`/real-estate/[district]`, …).
- **Public pages** are Server Components fetching the API anonymously, with `generateMetadata` for titles and Open Graph images (the API's photos). The backend's own share pages (`/p/{id}` …, backend task 020) redirect here once the site is live.
- **Signed-in screens** are client components using `@awez/api` hooks through `/api/proxy/[...path]`, a route handler that forwards method, query, JSON or multipart body, `Accept-Language` and `X-Request-Id`, and adds `Authorization: Bearer <token>` from the cookie. It refuses paths outside `/api/v1`.
- **Sign-in:** Google Identity Services gives an ID token in the browser; it is posted to `/api/auth/google`, which calls the API and sets the cookie. Locally `/api/auth/fake` (only when `NODE_ENV !== 'production'` and the backend has the fake driver). Sign-out deletes the API token and the cookie.
- **PWA:** Serwist service worker: app shell and fonts precached, API GETs network-first with a short cache for lists, images cache-first; a manifest with Arabic name and brand icons; web push through Firebase messaging, the token registered with `PUT /me/device-token` (`platform: web`).

## 4. The mobile app (later)

Expo Router, the same packages, the token in `expo-secure-store`, native Google and Apple sign-in, push through FCM. Screens are written for React Native; logic, strings, types and API hooks are not rewritten.

## 5. Contract with the backend

- The OpenAPI file comes from the backend's Scribe (`/docs.openapi` locally). `pnpm api:generate` fetches it and writes `packages/api/src/schema.d.ts`, committed.
- When the client needs something the API lacks, the change is made in the backend repository by its own rules (a small PR there), never worked around in the client. `docs/BACKEND_REQUESTS.md` lists what was asked and where it landed.
