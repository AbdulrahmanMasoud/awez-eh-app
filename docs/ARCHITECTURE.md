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
| `@awez/api` | `schema.d.ts` generated from the backend's OpenAPI file; a typed fetch client (`openapi-fetch`) whose base URL and auth are injected by the app; `ApiError` from `{message, code, errors}`; query keys; TanStack Query hooks per endpoint group in `@awez/api/react`, apart, so a server-drawn page does not ship them | web, mobile |
| `@awez/i18n` | `ar` and `en` dictionaries, typed keys, plural rules, a translator with no dependency (`@awez/i18n/react` gives it to components); Arabic is the default | web, mobile |
| `@awez/tokens` | brand colors, spacing, radii, type scale; exports TS values and a CSS file of variables for Tailwind | web, mobile |
| `@awez/logic` | money formatting from minor units, Cairo dates and relative times, Egyptian phone formatting, opening-hours display (`formatClock`, the Cairo weekday, the week from Saturday), distances and short prices for map pins, Zod schemas for every form (mirroring the backend's Form Requests). Schemas live in their own modules (`forms.ts`, `browse-forms.ts`): a schema is built when its module loads, so a helper a public page needs never brings Zod | web, mobile |
| `@awez/config` | tsconfig and the lint rules of the brand (no left/right utilities, no literal text, no hex colours) | all |

## 3. The web app

- **Routes** (Arabic UI, Latin paths): `/` home; `/search`; `/real-estate`, `/real-estate/[id]`; `/services`, `/services/[id]`; `/places`, `/places/[id]`; `/used`, `/used/[id]`; `/requests?tab=open|for-me|mine|replied`, `/requests/new`, `/requests/[id]`; `/urgent`; `/bookings`, `/bookings/[id]`; `/me` and its pages (listings, favorites, notifications, settings, provider profile, place management); `/sign-in`; area and district index pages for search engines (`/real-estate/district/[id]`, …); `/categories`; `/me/favorites`, `/me/blocks`.
- **Public pages** are Server Components fetching the API anonymously, with `generateMetadata` for titles and Open Graph images (the API's photos). The backend's own share pages (`/p/{id}` …, backend task 020) redirect here once the site is live.
- **Browsing** (task 003): a list is a Server Component whose state is its address. Filters and sorts are links and one plain `GET` form (keyed by the address, so a client navigation redraws it); `cursor` pages; `view=map`; `lat`/`lng` from "near me", rounded to about 100 m. The server asks the API with the session's token when there is one (`viewer()`, so `is_favorite` is right), option lists are cached for five minutes only when anonymous, and a filtered, mapped or paged list is `noindex, follow` with its plain list as canonical. What needs a script is a small client island (favorite, share, contact, more actions, viewing, near me, search suggestions); the action itself (`lib/browse/actions.ts`, the proxied client) and its dialog load when used. The map (`map-view.tsx`, MapLibre with OpenFreeMap tiles) is a dynamic import with no server render, loaded only on `view=map`. Pictures are `next/image`'s `getImageProps` drawn as a plain `<img>` (`components/ui/picture.tsx`, DECISIONS 47), so a page carries no image script. Short confirmations go to one polite live region (`Toaster`) through a window event. Rule 4 is drawn in one place per screen: a brokered card or page has `data-brokered="true"`, no advertiser and only the viewing request, and a test checks both.
- **Signed-in screens** are client components using `@awez/api` hooks through `/api/proxy/[...path]`, a route handler that forwards method, query, JSON or multipart body, `Accept-Language` and `X-Request-Id`, and adds `Authorization: Bearer <token>` from the cookie. It refuses paths outside `/api/v1`, the API's own sign-in endpoints (their answer carries the token) and writes asked by another site; it forwards none of the browser's cookies, and a 401 from the API clears the session cookie. Only these screens load the query cache (`ApiProvider`).
- **Publishing** (task 004): `/add` chooses the kind; `/add/property?purpose=`, `/add/used`, `/add/place`, `/me/provider`, `/places/[id]/claim`, and the owner's `/me/listings?kind=` with its edit pages `/me/listings/{properties|used-items|places}/[id]` are signed-in client screens framed by `SignedInScreen` (guard, header, `ApiProvider`). The forms' schemas and the money, number and day helpers are in `@awez/logic` (`publish-forms.ts`, `publish.ts`), the hooks in `@awez/api` (`publish-hooks.tsx`). Photos go ahead of the form to `POST /uploads` (`lib/publish/uploads.ts`, an `XMLHttpRequest` through the proxy for its progress, DECISIONS 51) and the form sends their ids; ID cards and proof of ownership go in one multipart form instead (DECISIONS 63). A new listing's draft is kept on the device per account (`lib/publish/draft.ts`, DECISIONS 53). The buttons of a listing are its `allowed_actions`; an edit sends only what changed (DECISIONS 55). The map to set a place (`pin-map.tsx`) is a dynamic import like the browse map.
- **Requests** (task 005): `/requests` (four tabs as addresses, the feed's search, area and district in the address too), `/requests/new` and `/requests/[id]` are signed-in client screens; a guest sees an intro. The hooks are `@awez/api`'s `request-hooks.tsx` (the four cursor lists, a request, write, close, reply and edit), the schemas `@awez/logic`'s `request-forms.ts`. The form reuses the publishing kit (phone gate, photos ahead, device draft). A request's page is one component for both readers: the owner's fields (`replies`, `allowed_actions`) or the reader's (`my_reply`), as the API sends them.
- **Sign-in:** Google Identity Services gives an ID token in the browser (the script loads only on `/sign-in`, only when `AWEZ_GOOGLE_CLIENT_ID` is set); it is posted to `/api/auth/google`, which calls the API and sets the cookie. Locally `/api/auth/fake` (only when `NODE_ENV !== 'production'` and the backend has the fake driver). Sign-out and account deletion (`/api/auth/sign-out`, `/api/auth/delete-account`) end the API token and the cookie in one answer. A new account goes to `/welcome`, one without a phone is offered `/me/phone`, then back to `next` (a path of this site only).
- **Guards:** signed-in pages call `requireSession(path)` on the server (no cookie: redirect to `/sign-in?next=`), and `ApiProvider` drops the session on any 401 from the API, which sends the screen to the same place (`SignedIn`).
- **Forms:** React Hook Form, the schemas of `@awez/logic` through a small resolver (`lib/form.ts`); schema messages are i18n keys, the API's `errors` are set on their fields, its `message` is shown as it came. Phone numbers are normalized on the device (`normalizeEgyptianMobile`) before the API sees them.
- **PWA:** Serwist service worker (built by webpack, DECISIONS 12; registered by the page itself, `components/service-worker.tsx`, DECISIONS 47): app shell and fonts precached, a plain `/offline` document for a page it cannot fetch, `/api/*` never kept until the lists come (W7: API GETs network-first with a short cache for lists), images cache-first; a manifest with Arabic name and brand icons; web push through Firebase messaging, the token registered with `PUT /me/device-token` (`platform: web`).

## 4. The mobile app (later)

Expo Router, the same packages, the token in `expo-secure-store`, native Google and Apple sign-in, push through FCM. Screens are written for React Native; logic, strings, types and API hooks are not rewritten.

## 5. Contract with the backend

- The OpenAPI file comes from the backend's Scribe (`/docs.openapi` locally). `pnpm api:generate` fetches it and writes `packages/api/src/schema.d.ts`, committed.
- When the client needs something the API lacks, the change is made in the backend repository by its own rules (a small PR there), never worked around in the client. `docs/BACKEND_REQUESTS.md` lists what was asked and where it landed.

## 6. Checks

- `pnpm check`: Prettier, ESLint (with the brand's rules from `@awez/config`), TypeScript in every package, Vitest (packages in Node; `apps/web` components in jsdom with the API mocked by MSW), and `scripts/check-architecture.mjs` (packages never import apps, Next.js or React DOM; apps use packages through their exports; the API types are the generated file).
- `pnpm test:e2e`: Playwright against the production build, whose API is `apps/web/e2e/mock-api.ts`, a small server answering from the same MSW handlers and fixtures. It checks the flows, axe (no serious or critical violation), the first-load JavaScript budget and the offline fallback, at 390 px and 1280 px.
- `pnpm e2e:live`: the smaller suite against the real backend on `localhost:8020`.
- CI (`.github/workflows/ci.yml`) runs the gate, the build, the end-to-end suite, and builds the Docker image and starts it.

