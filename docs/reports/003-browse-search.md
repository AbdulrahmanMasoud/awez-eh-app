# Report 003: W3 Browse and search

- PR: #3 (https://github.com/AbdulrahmanMasoud/awez-eh-app/pull/3). CI: see the PR (green on the last commit before the merge).
- Branch: task/003-browse-search.

## What changed

- **Home** now has the demo's shortcuts (rent, craftsmen, open now, land, for sale, used), the emergency card, the four areas, and four sections fed by the API: new properties, best-rated craftsmen, places open now, used items. A section with nothing in it is left out.
- **Four lists** (`/real-estate`, `/services`, `/places`, `/used`) with the demo's cards, a search box within the area, quick chips, and a "filter and sort" panel holding every filter the API takes for that area. The address holds all of it, so a filtered list can be shared and opens the same for anyone. "More" follows the API's pages. An empty result says so and offers to clear the filters or write a request.
- **A map** of any list (`?view=map`): the items as pins with their price or name, an approximate location drawn as a ringed pin; a pin opens the item.
- **"Near me"** explains first, then asks the browser, then orders the list from the nearest. A refusal says how to carry on.
- **Four pages** (property, craftsman, place, used item): the photos, the details the API gives, the place's week of opening hours with today marked, its offers and menu, a craftsman's prices, work photos and reviews with replies, the seller, the approximate location (or directions for a place with an exact point), share, save, report, and block.
- **Brokered properties** show "listed through Awez Eh" and only "request a viewing" (a day within 30, an hour from 9 to 21). No owner, no number, no block anywhere on them (rule 4, tested on the card and the page, against the stand-in and the real API).
- **"Show the number"** for an owner's property, a craftsman and a used item: signed out goes to sign-in and back; without a confirmed phone the API's refusal links to the phone confirmation; then call and WhatsApp. A place's number is shown as is.
- **Search** (`/search`): suggestions as you type, recent searches kept on the device, and the API's results grouped (trades, place categories and districts as chips; properties, craftsmen, places and used items as cards with "see all").
- **`/categories`**: each area with the API's own subdivisions, each a link to its list. **District pages** (`/real-estate/district/[id]`, …) for search engines.
- **`/me/favorites`** with a filter by kind; an item no longer public is greyed with "remove". **`/me/blocks`** lists blocked accounts and unblocks them.
- Every public page is drawn on the server with its title, description, canonical address and a photo for sharing.

## Screens

Against the real backend (`localhost:8020`) and its demo city, Arabic, 390 px. Every screen also exists at 1280 px in `img/003/` (`*-1280.png`).

| Home                      | Real estate                      | Filters                                  | Map                                  |
| ------------------------- | -------------------------------- | ---------------------------------------- | ------------------------------------ |
| ![](img/003/home-390.png) | ![](img/003/real-estate-390.png) | ![](img/003/real-estate-filters-390.png) | ![](img/003/real-estate-map-390.png) |

| Brokered property                      | Owner's property                    | Request a viewing            | Viewing sent                      |
| -------------------------------------- | ----------------------------------- | ---------------------------- | --------------------------------- |
| ![](img/003/property-brokered-390.png) | ![](img/003/property-owner-390.png) | ![](img/003/viewing-390.png) | ![](img/003/viewing-sent-390.png) |

| Craftsmen                     | Craftsman                     | Places                      | Place                      |
| ----------------------------- | ----------------------------- | --------------------------- | -------------------------- |
| ![](img/003/services-390.png) | ![](img/003/provider-390.png) | ![](img/003/places-390.png) | ![](img/003/place-390.png) |

| Used                      | Used item                      | Search: suggestions                     | Search: results                     |
| ------------------------- | ------------------------------ | --------------------------------------- | ----------------------------------- |
| ![](img/003/used-390.png) | ![](img/003/used-item-390.png) | ![](img/003/search-suggestions-390.png) | ![](img/003/search-results-390.png) |

| Categories                      | Number: confirm phone first                 | Number: refused by the API               | Report                      |
| ------------------------------- | ------------------------------------------- | ---------------------------------------- | --------------------------- |
| ![](img/003/categories-390.png) | ![](img/003/contact-phone-required-390.png) | ![](img/003/contact-unavailable-390.png) | ![](img/003/report-390.png) |

| Favorites                      | Blocked accounts            |
| ------------------------------ | --------------------------- |
| ![](img/003/favorites-390.png) | ![](img/003/blocks-390.png) |

Desktop, 1280 px:

![](img/003/real-estate-1280.png)

![](img/003/real-estate-map-1280.png)

![](img/003/place-1280.png)

English, left-to-right:

| Real estate                         | Brokered property                         |
| ----------------------------------- | ----------------------------------------- |
| ![](img/003/real-estate-en-390.png) | ![](img/003/property-brokered-en-390.png) |

## Decisions for the owner

All are in `DECISIONS.md` under "W3 Browse and search" (35 to 49); the ones marked Review:

1. **No "available now" filter for craftsmen** (37). The API has none; availability shows on each card. Cost of adding it: one small filter in the backend.
2. **Map pins open the item** (38) instead of the demo's pin plus a card under the map. Cost of the card: a client-side selection state on the map view.
3. **"Near me" puts a rounded position (about 100 m) in the address** (39), so the server draws the list. Cost: a shared "near me" link carries that rounded position. The other way: keep it in the browser and draw the list there (more script on a public page).
4. **"Directions" goes to Google Maps** (41), as a plain link, only for exact points. The other way: OpenStreetMap's directions.
5. **Home sections** (42): the demo's "for you", requests and city guide sections are not built (requests come in W5; the others have no API). The emergency card leads to a "coming soon" page until task 006.
6. **Nullable fields are typed as always present** (46): the screens guard them; asked of the backend as request 3, not made (a wide docs change).
7. **Three cuts to stay under 150 KB** (47): Zod off public pages, Serwist's window library off every page (the page registers the worker itself), and pictures through `next/image`'s `getImageProps` from its own module, drawn as plain `<img>`. Cost: an internal Next.js import path that an upgrade may move (the build and a unit test would catch it). The other way: raise the budget.

## Backend changes

- [awez-eh#37](https://github.com/AbdulrahmanMasoud/awez-eh/pull/37), merged (`c0c650b`): the browsing endpoints' documented answers carry every field their resources send (`is_favorite`, the account ids to block or report, a craftsman's badges, avatar and `price_to`, `distance_m`, a place's cover, photos and category parent). Listed in `docs/BACKEND_REQUESTS.md` (2).
- Not made, listed (3): nullable fields in the OpenAPI file.

## Verification

- **`pnpm check`: green.** 316 Vitest tests (272 before). New: `@awez/logic` browse helpers (distance, rounded coordinates, short prices, opening hours, the Cairo weekday, viewing days and hours, the viewing and report schemas); `serializeQuery` (arrays as `name[]`); the list filters from the address; recent searches; and component tests for the cards (brokered and not), favorite, share, contact (phone required, brokered refusal), report (and a second report refused), block (none offered on a brokered listing), viewing (sent, and what is missing), home sections and the search box (suggestions, keyboard, recent).
- **`pnpm build`: green.**
- **`pnpm test:e2e`: 94 passed** (50 before), at 390 px and 1280 px against the production build with the stand-in API: lists drawn on the server and narrowed by chips and the filter form; the empty and error states; district pages and 404s; **a brokered page with no owner, no number, no block, only a viewing request (rule 4)**; an owner's page giving the number; the heart for a guest and for an account; favorites and blocks; the craftsman, place and used-item pages; search and suggestions; near me with a granted position; the map loaded only when asked; English; axe on every new page; the JavaScript budget on home, a list, three item pages, search and categories.
- **`pnpm e2e:live`: 8 browse flows passed** at both widths against `localhost:8020`: home, every list, the filter form, the map with OpenFreeMap tiles, a brokered page (rule 4 on the real data) and an owner's page, a craftsman, a place, a used item, suggestions and results, categories; a new account asked to confirm its phone before a number, saving and removing a favorite, blocking a seller and unblocking; a confirmed account (code from the backend's log) whose "show the number" the API refuses with its message (see below), a report sent, a viewing requested; English. Each account it made is deleted at the end.
- **Accessibility:** axe reports no serious or critical violation on home, the lists, the four pages, search, categories, favorites and blocks.
- **Performance, production build:** first-load JavaScript home 142.2 KB, `/real-estate` 145.2 KB, a property 146.5 KB, a craftsman and a place 146.1 KB, search 143.7 KB, categories 139.5 KB (budget 150; before the cuts of decision 47 they were 151 to 176 KB). LCP at 4x CPU, 1.6 Mbps, 150 ms, three cold loads each: home 0.62 to 0.65 s, `/real-estate` 0.62 to 0.63 s, a property 0.63 to 0.64 s, a craftsman 0.62 s, a place 0.61 to 0.64 s, `/used` 0.61 s, search 0.62 to 0.63 s (budget 2.5 s).
- **Self-review, as a strict reviewer.** Found and fixed:
  - choosing a chip after opening the filter panel kept the panel's old values (uncontrolled fields survive a client navigation), so "apply" dropped the chip's filter; both forms are now keyed by the address, with an end-to-end test;
  - four public pages were over the 150 KB budget (decision 47);
  - the list cards were drawn from rows cast `as never`; each area now binds its rows to its own card and pin, with no cast;
  - from task 002: a long name or email without spaces made `/me` wider than a phone, which pushed the delete sheet off the screen; the lines now truncate, with a test that failed before the fix;
  - two status regions (the offline banner and the new toasts) made older tests ambiguous; they now name the text they wait for.
    Checked and clean: no token in any browser call (the actions go through the proxy; the server reads the cookie); every response type is the generated one (the interfaces added are view models); no literal string, hex colour or left/right utility (lint); money, dates, times and distances through `@awez/logic`; brokered cards and pages tested against both APIs; nothing logs a number, a code or a token; recent searches stay on the device.

## Not done and follow-ups

- **"Show the number" cannot succeed in the demo city:** its advertisers have no phone on their accounts, so the API answers `contact_unavailable` (decision 49). The number, call and WhatsApp are tested against the stand-in API. A backend seed with numbers would show it live; noted, not asked.
- The emergency card leads to a "coming soon" page until task 006 builds the urgent flow; "write a request" links to `/requests` until task 005.
- Lists keep no data for offline use yet (the service worker never keeps `/api/*`); that is task 007.
- The production site address must be set (`AWEZ_SITE_URL`) for canonical addresses and sharing images; the map style can be changed with `NEXT_PUBLIC_MAP_STYLE_URL` (OpenFreeMap by default, no key).
