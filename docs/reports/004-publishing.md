# Report 004: W4 Publishing

- PR: #4 (https://github.com/AbdulrahmanMasoud/awez-eh-app/pull/4). CI: see the PR (green on the last commit before the merge).
- Branch: task/004-publishing.

## What changed

- **"Add" (`/add`, the "+" of the bottom bar)** lists what can be added: a request (task 005), a property for sale, a property for rent, a craftsman profile, a place, a used item, and "your shop is already listed?" leading to the places to claim one. A guest sees the choices; each form asks to sign in and comes back.
- **An account without a confirmed phone** is told before it types anything that publishing needs one, with a button to confirm it and come back to the same form. If the API still answers `phone_required` at sending, the form says the same.
- **Photos go up as soon as they are chosen**, each with its progress, the device's own copy while the API prepares its sizes, "try again" with the API's message when one fails, and removal. The first photo is the cover, and any photo can be made first. The count stops at the API's own limit for the kind ("2 of 10"), read from `GET /app/config`.
- **A property** (for sale or rent, with the rent period), **a used item** and **a place** each have their own form with the API's options, its limits and its pin on the map ("use my location" or a tap). They can be sent for review or kept as the API's draft. After sending, "My listings" opens on that kind with a toast.
- **A place's own screen** (`/me/listings/places/[id]`): its details, its week of opening hours (shifts per day), its menu items (add with section, price and photo, mark available or not, delete) and its offers (by Cairo days; running, upcoming or ended; delete).
- **A craftsman profile** (`/me/provider`): become one (name, bio, trades up to the API's limit with the main one, prices with the API's units, district, pin and service radius, years, picture, work photos), then see its status, the rejection reason and the API's moves, edit it, and ask for the verified badge with both sides of the ID card. A pending request shows its date.
- **"This is my place"** on a place page the API marks `claimable`: a note and one to three photos of proof, sent privately. The API's answers (`claim_exists`, `place_already_owned`) are shown as it gives them. Sent claims show in their own tab.
- **"My listings" (`/me/listings`)**: tabs for properties, used items, places and claims, each with its photo, title, status, views, date, the rejection reason, "edit" only where the API says `editable`, and only the moves of `allowed_actions`. Closing, sold and rented ask first. "More" follows the API's cursor. The account screen links here and to the craftsman profile.
- **Drafts stay on the device**: a new property, used item or place keeps what was typed and its uploaded photos while it is being written. Reopening the form brings it back with "start over". Sending, signing out or deleting the account clears it. Offline, the form says so, keeps the draft and waits.

## Screens

Against the real backend (`localhost:8020`) and its demo city, Arabic, 390 px. Every screen also exists at 1280 px in `img/004/` (`*-1280.png`).

| Add                      | Phone needed first              | Property, empty                     | Property, errors                     |
| ------------------------ | ------------------------------- | ----------------------------------- | ------------------------------------ |
| ![](img/004/add-390.png) | ![](img/004/phone-gate-390.png) | ![](img/004/property-empty-390.png) | ![](img/004/property-errors-390.png) |

| Property, filled (photo uploaded)    | My listings                      | Used item, filled                | Craftsman profile, new            |
| ------------------------------------ | -------------------------------- | -------------------------------- | --------------------------------- |
| ![](img/004/property-filled-390.png) | ![](img/004/my-listings-390.png) | ![](img/004/used-filled-390.png) | ![](img/004/provider-new-390.png) |

| Craftsman, in review                  | Verified badge asked                       | Place, filled                     | Place: hours, menu, offers        |
| ------------------------------------- | ------------------------------------------ | --------------------------------- | --------------------------------- |
| ![](img/004/provider-pending-390.png) | ![](img/004/provider-verification-390.png) | ![](img/004/place-filled-390.png) | ![](img/004/place-manage-390.png) |

| Claim a place              | Claims tab                  |
| -------------------------- | --------------------------- |
| ![](img/004/claim-390.png) | ![](img/004/claims-390.png) |

Desktop, 1280 px:

![](img/004/property-filled-1280.png)

![](img/004/my-listings-1280.png)

![](img/004/place-manage-1280.png)

English, left-to-right:

| Add                         | My listings                         |
| --------------------------- | ----------------------------------- |
| ![](img/004/add-en-390.png) | ![](img/004/my-listings-en-390.png) |

## Decisions for the owner

All are in `DECISIONS.md` under "W4 Publishing" (50 to 65). These are marked Review:

1. **Photos upload with `XMLHttpRequest` through the proxy** (51), the one call outside the typed client, because `fetch` cannot report upload progress. Its answer goes through the same `ApiError`, and its type is the generated `Upload`. Cost: one hand-written request to keep in step with the API. The other way: no progress bar.
2. **Unsent drafts are kept in the browser's storage** (53), one per account and kind, cleared on sending, sign-out and account deletion. Cost: on a shared device an unsent draft stays until sign-out. The other way: no draft (loses what was typed on a bad connection, against rule 9).
3. **An edit sends only the fields that changed** (55), because the API sends a listing back to review when some fields change. Cost: the client compares values before sending (`changedFields`, unit-tested). The other way: send the whole form and risk a needless review.
4. **"Edit" shows from My listings, not from the listing's page** (56), because the owner's single `GET` answers with the public shape (no `status`, `editable` or `allowed_actions`). Cost: no "edit" button on the public page. The other way: a backend change giving owners their own shape.
5. **Offers are chosen by whole Cairo days** (60). Cost: no offer for part of a day (a lunch-hour offer). The other way: date and time pickers.
6. **Menu items are not reordered** (61); `PUT /places/{id}/items/order` exists. Cost: items show in the order added. The other way: drag handles, a later small task.

## Backend changes

- [awez-eh#38](https://github.com/AbdulrahmanMasoud/awez-eh/pull/38), merged (`27a1e8e`): `GET /app/config` carries `media`, the API's maximum file size and how many photos each kind takes. Listed in `docs/BACKEND_REQUESTS.md` (4).
- [awez-eh#39](https://github.com/AbdulrahmanMasoud/awez-eh/pull/39), merged (`f6fbf96`): the account's cursor-paged lists (including `/me/favorites`) document their `cursor` query parameter, so "more" is typed. Listed (5).
- `packages/api` regenerated from the backend's OpenAPI file after both.

## Verification

- **`pnpm check`: green.** 367 Vitest tests (316 before). New tests cover:
  - the `@awez/logic` publishing schemas and helpers: each form's schema with the API's limits, a place's hours, items and offers (offer days in Cairo), files sent as they are, edits sending only what changed, money and days back into a form;
  - components:
    - the photo picker (upload ahead, cover, a refused type, the API's reason with retry, removal, the limit, and no more looking at a photo still being prepared once the form is gone or the photo is taken back);
    - the property form (the phone gate, what is missing, sent to review then My listings, the API's draft, the API's refusal under its field, the rent period, the device draft brought back);
    - My listings (statuses, the rejection reason, `allowed_actions` only, a refused move, "more", empty and error);
    - the claim form (proof required, three photos at most, `claim_exists`);
    - the craftsman profile (a new profile with its main trade, the badge with both ID sides then in review, no form once closed).
- **`pnpm build`: green.**
- **`pnpm test:e2e`: 108 passed** (94 before), at 390 px and 1280 px, against the production build with the stand-in API:
  - the add screen, and the sign-in redirect for a guest;
  - the phone gate and its way back;
  - a property with a photo sent to review and shown in My listings;
  - a draft brought back after a reload;
  - the offline note;
  - moves and a rejection;
  - the claim flow;
  - axe on each of these screens.
- **`pnpm e2e:live` (publishing): passed** at both widths against `localhost:8020`. A new account confirms its phone (the code is read from the backend's log, never printed), then:
  - gets the add screen, an empty property form and its errors;
  - sends a property with a real photo, which is shown in My listings;
  - keeps a used item as a draft, then sends it from My listings;
  - becomes a craftsman and asks for the verified badge with both sides of an ID;
  - adds a place, then a menu item and an offer on its screen;
  - claims a claimable demo place, and the claim shows in its tab;
  - switches to English once;
  - deletes the account, with what it published. The run fails on any console error or unexpected 404.
- **Accessibility:** axe reports no serious or critical violation on the add screen, the forms, My listings and the claim.
- **Performance, production build:**
  - First-load JavaScript (budget 150 KB):

    | Page                             | KB    |
    | -------------------------------- | ----- |
    | Home                             | 142.1 |
    | `/add`                           | 139.4 |
    | A place, with "this is my place" | 146.1 |
    | A property                       | 146.5 |
    | A used item                      | 146.1 |
    | `/places`                        | 145.2 |

    The forms load Zod, React Hook Form and the map only on signed-in screens.

  - LCP at 4x CPU, 1.6 Mbps and 150 ms, three cold loads each (budget 2.5 s): home 0.68 to 0.71 s, `/add` 0.64 to 0.67 s, a claimable place 0.67 to 0.72 s, the claim page 0.84 to 0.86 s, a property 0.65 to 0.68 s.
- **Self-review, as a strict reviewer.** Found and fixed:
  - **The draft was never brought back:** the form opened before the session loaded, so its draft key (per account) was empty. The phone gate now waits for the session with a skeleton. The draft test failed before the fix.
  - **A photo kept being asked about after the form was sent:** the picker looks again at a photo the API is still preparing (after 1.5, 4, 9 and 20 seconds), and that loop outlived the form. After sending a property, it asked the API for an upload the listing had already taken, which answered 404. The live run caught it. The loop now stops when the form closes or the photo is taken back, with two tests that failed before the fix.
  - **My listings crashed on the server:** the page called a function exported from a client module ("Attempted to call tabOf() from the server"). The tab list moved to `lib/publish/tabs.ts`. The live run caught it.
  - **React Compiler rules:**
    - refs were written during render in the draft hook, the photo picker and the map pin;
    - `Date.now()` was called in render in the offers list;
    - `form.watch()` was used in render in three forms, which the compiler skips; it is now `useWatch`.
      All of these moved into effects, initial state or `useWatch`, so lint is clean with no warning.
  - `useListingAction` declared its generics by hand. It now infers them from the mutation.

  Checked and clean:
  - no token in the browser: uploads, claims and verification go through `/api/proxy`;
  - every body and answer is a generated type (`Defined<>` keeps the optional fields exact);
  - no literal string, hex colour or left/right utility (lint);
  - money in piasters and dates in Cairo through `@awez/logic`;
  - brokered listings are untouched: the owner's screens show the owner's own listings, and no public page gained a contact path;
  - nothing logs a phone number, a code or a token;
  - the verification and claim photos never become public uploads.

## Not done and follow-ups

- **Pause, resume and archive were checked on the stand-in API only.** On the real API a new listing waits for an admin's review before those moves exist (`allowed_actions` is empty while pending). An admin approval in the live run would need the admin panel; it is left for the release checks of task 008.
- A photo's thumbnail can be missing from its My listings row for a few seconds after sending: the API is still preparing it (`processing`). The row shows the placeholder meanwhile.
- "Write a request", the first choice on `/add`, opens `/requests`, which task 005 builds.
- Menu items are not reordered (decision 61).
- The live run adds a place, a menu item and an offer, but leaves the opening hours empty. The hours editor and its body are covered by unit and component tests against the stand-in API.
- **The API's limit of 60 calls a minute per account** is reached by the live run, which does a resident's half hour of publishing in about a minute. The trace counts 87 requests to the app (43 of them to the API through the proxy) in that minute. Each full page load also asks for the session and the app's config, and each page drawn on the server calls the API too. The screen shows the API's "too many requests" with a retry, and the run's last step waits it out. A person moving between screens of the app (not full reloads) reuses what was loaded, so nothing is changed; worth watching once real accounts use it.
- The live run leaves no account behind. Accounts left by earlier failed runs (six) were deleted through the API's own account deletion. `web-live-check@example.com`, the session spec's account, stays on purpose.
