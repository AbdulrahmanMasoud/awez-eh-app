# Report 007: W7 Notifications and PWA polish

- PR: [AbdulrahmanMasoud/awez-eh-app#7](https://github.com/AbdulrahmanMasoud/awez-eh-app/pull/7)
- Branch: task/007-notifications-pwa.

## What changed

- **The notifications screen (`/notifications`)**, from the home's bell and the account menu ("الإشعارات"):
  - "جديدة" (unread, green, marked "جديد") above "قبل كده", newest first, page after page as the API's cursor goes;
  - each row has its group's icon (requests, bookings, reviews, listings, account), the title, the body and how long ago;
  - opening one marks it read and goes straight to its screen on this site; "علّم الكل كمقروء" shows while anything is unread;
  - empty: what will come here, with "إعدادات الإشعارات" as the next step; skeleton, the API's error with retry, and the offline note.
- **The unread count.** The home's bell shows it (drawn on the server, so the public home page loads no script for it) and says it to a screen reader ("الإشعارات، اتنين جداد"); the account menu's row shows the same count. Marking read updates it from the API's answer. Past nine it shows "9+".
- **Web push, behind configuration.** With the five Firebase web settings in the server's environment, a resident can turn push on; with none, nothing about push shows. `AWEZ_PUSH_FAKE=true` gives a made-up token for local work and the tests.
  - **A card "تحب نبلغك؟"** at the moments it matters: the owner's open request, a requested or confirmed booking, an urgent request searching or choosing, and the notifications screen. Only when the browser has not been asked yet; "مش دلوقتي" keeps it away for 14 days on that browser. The browser's own question comes only from the card's button, never on first load.
  - **"الجهاز ده"** in the notification settings: on, off, blocked (with how to unblock it in the browser) or not supported (with the iPhone's "install first"), and the button to turn it on.
  - **Allowed:** the token goes to `PUT /me/device-token` (`platform: web`), and again once a day, or after signing in again, with no question asked.
  - **The service worker** shows a push (title, body, the app's icon; one per notification), and a tap marks it read through the proxy and opens its screen (an open tab is focused and moved there). Open pages read their data again when a push arrives.
- **Install card** on the account screen: the browser's own install question where it has one, the two steps on an iPhone, nothing inside the installed app.
- **Offline data.** The signed-in screens keep their last answers on this browser, per account, for a week: offline, a list or a booking shows its last data with the offline note instead of an error. The copy goes at sign-out, account deletion, and when another account signs in.
- **Errors:** a screen that fails to draw shows the error state with "حاول تاني" (`error.tsx`), never a blank page.
- **About, privacy and terms (`/about`, `/privacy`, `/terms`):** server-drawn and indexed, linked from the account menu, the sign-in screen ("بالدخول انت موافق على الشروط وسياسة الخصوصية") and each other. Their texts are drafts (decision 91).
- **`/sitemap.xml` and `/robots.txt`:** the home, the areas and their districts, the published listings from the backend's own sitemap at the site's addresses, and the three pages; robots keeps crawlers out of the signed-in screens and `/api/`.
- **Redirects:** the paths the API, its share pages and its index pages use lead to the site's pages, permanently (`/p/{id}` and `/properties/{id}` to `/real-estate/{id}`, `/c/{id}` and `/providers/{id}` to `/services/{id}`, `/s/{id}` to `/places/{id}`, `/u/{id}` and `/used-items/{id}` to `/used/{id}`, the index sections to the area lists, a craftsman's reviews and urgent job to craftsman mode).
- **Lighter guest pages:** `/requests`, `/bookings` and `/urgent` load their signed-in part as its own chunk, so a guest's page carries none of it.
- **A kept copy never hides "gone":** a 403, 404 or 410 from the API is shown even while a screen holds an older copy (decision 104). The live run found it: a replier reopening a request closed meanwhile saw the kept copy instead of "not found".

## Screens

Against the real backend (`localhost:8020`) and its demo city, in Arabic, with two new accounts (one asks, one replies):

| The push card on my open request (390)    | The home's bell with the count (390) | The notifications (390)           | This device, push on (390)         |
| ----------------------------------------- | ------------------------------------ | --------------------------------- | ---------------------------------- |
| ![](img/007/push-card-request-390.png)    | ![](img/007/home-bell-390.png)       | ![](img/007/notifications-390.png) | ![](img/007/device-push-390.png)   |

Desktop, 1280 px:

![](img/007/notifications-1280.png)

![](img/007/home-bell-1280.png)

![](img/007/device-push-1280.png)

The other states, and a list with older notifications, from the stand-in API (the live run's accounts are new, with one notification each):

| New and earlier (stand-in)                | Nothing yet                        | The API's error                    | The kept list, offline                  |
| ----------------------------------------- | ---------------------------------- | ---------------------------------- | --------------------------------------- |
| ![](img/007/notifications-mock-390.png)   | ![](img/007/empty-mock-390.png)    | ![](img/007/error-mock-390.png)    | ![](img/007/offline-list-mock-390.png)  |

| The push card                         | This device, from the settings          | Install, on an iPhone                   | Privacy (draft)                      |
| ------------------------------------- | --------------------------------------- | --------------------------------------- | ------------------------------------ |
| ![](img/007/push-card-mock-390.png)   | ![](img/007/device-push-mock-390.png)   | ![](img/007/install-card-mock-390.png)  | ![](img/007/privacy-mock-390.png)    |

English, left-to-right (stand-in):

![](img/007/notifications-en-mock-390.png)

## Decisions for the owner

All are in `DECISIONS.md` under "W7 Notifications and PWA polish" (91 to 105). These are marked Review:

1. **The about, privacy and terms texts are drafts** (91), written from what the app does. Cost: wording nobody approved is public until a lawyer or the owner gives the final texts.
2. **Old and API paths redirect permanently to the site's pages** (92), so notification routes, the backend's "open in the app" links and its index pages land here. Cost: the backend's district slugs must keep a hyphen and a letter from g to z (all of them do).
3. **Push settings come from the server's environment** (95), not `NEXT_PUBLIC_*`: one image, configured where it runs. Cost: none at runtime; the owner creates the Firebase web app and its five values.
4. **A fake push mode works in a production build** (96), for the end-to-end suite. Cost: if `AWEZ_PUSH_FAKE=true` were left on in production without Firebase, residents would "turn on" a push that never arrives. The release checklist (task 008) leaves it unset.
5. **The push card shows at the moments it matters** (97), only before the browser has been asked, and "not now" hides it for 14 days. Cost: a resident who said "not now" turns push on from the settings.
6. **The live screens keep asking every 4 seconds** (99) even with push on. Cost: as in decision 84, one request every 4 seconds while such a screen is open.
7. **The signed-in screens' last data is kept in this browser** (100), per account, for a week. Cost: someone using the same browser before sign-out can read the last lists offline, as they could online; the copy holds the account's name and phone, never the token.
8. **The install card is on the account screen** (101), not a banner on every page. Cost: fewer people see it.

Also worth knowing:

- **Notifications group by read, not by day** (93), and the bell's count is drawn on the server (94).
- **Our own service worker shows the pushes** (98): one worker, a tap marks read through the proxy and opens the screen.
- **The error page loads its body only when a screen fails** (105), to keep every public page within its budget.

## Backend changes

- [awez-eh#42](https://github.com/AbdulrahmanMasoud/awez-eh/pull/42), merged (`8168950`): the account examples carry `unread_notifications`, checked against a real answer. Before it, the generated `Account` type had no unread count. `packages/api` regenerated after it.
- [awez-eh#43](https://github.com/AbdulrahmanMasoud/awez-eh/pull/43), merged (`df33858`): the backend's share pages (`/p`, `/c`, `/s`, `/u/{id}`) can send visitors to the website with a 301, behind `AWEZ_WEB_REDIRECT_SHARE_PAGES` (off by default); unpublished listings still get the 404 page. The site already redirects those addresses itself.
- Both listed in `docs/BACKEND_REQUESTS.md` (8 and 9).

## Verification

- **`pnpm check`: green.** 494 Vitest tests (437 before). New tests cover:
  - `@awez/logic`: the badge's count ("9+" past nine, none at zero);
  - `@awez/api`: `isGone` for 403, 404 and 410 only;
  - the push configuration from the environment (Firebase, fake, off);
  - the service worker's notification and its target (a path on this site only: `//host` and `/\host` are refused);
  - the offline copy: kept per account, dropped at sign-out, after a week and for another account;
  - components: the notifications list (groups, opening one marks it read, mark all, empty, error, offline, more), the push card and "this device" (allowed, refused, not now for 14 days, blocked, not supported), the install card (the browser's question, the iPhone steps, nothing when installed), the bells' counts, a request the API now answers as not found over a kept copy;
  - the redirects (and what they leave alone: `/places/nope` stays a 404).
- **`pnpm build`: green.**
- **`pnpm test:e2e`: 159 passed** (136 before the task), at 390 px and 1280 px, against the production build with the stand-in API: the guest's bell; the counts and groups, opening one, mark all; push turned on from the settings with the token handed to the API; "not now"; empty and error; the install steps on an iPhone; English; the sitemap, robots and a redirect; about, privacy and terms; a signed-in list offline with its last data. axe runs on each screen.
- **`pnpm e2e:live`: all passed** against `localhost:8020`, at both widths for the new notifications flow and requests. Two new accounts confirm their phones (the code read from the backend's log, never printed): one writes a request and sees the push card; the other replies; the first sees the count on the bell and the account menu, opens the notification, lands on the request with the reply, and it is read; push is turned on for the device (fake token) and the API answers it saved. Both accounts are deleted at the end. The other live specs (account, browse, publish, requests, bookings, session) pass too.
- **Budgets** (production build):
  - First-load JavaScript (budget 150 KB): home 144.4 KB, sign-in 144.8 KB, `/real-estate` 147.8 KB, a property's page 148.9 KB, a craftsman's page 148.9 KB, a place's page 148.4 KB, search 145.9 KB, categories 141.6 KB.
  - For a guest, `/requests`, `/bookings` and `/urgent` are now 143.5 KB each (164.6, 162.9 and 213.6 KB before) and in the budget test. `/notifications` is 144.9 KB and `/privacy` 141.8 KB.
  - LCP at 4x CPU, 1.6 Mbps and 150 ms, three cold loads each (budget 2.5 s): home 0.68 to 0.70 s, a property's page 0.70 to 0.74 s, a craftsman's page 0.74 to 1.26 s, `/notifications` 0.82 s, `/requests`, `/bookings`, `/urgent` and `/privacy` 0.66 s.
- **Self-review** (as a strict reviewer):
  - The token stays in its cookie: the service worker marks read through `/api/proxy` with the cookie; the offline copy and the push record hold no session token. The push record keeps the push token in `localStorage`: it is not a credential (sending needs the backend's Firebase key), and Firebase keeps it in the browser too.
  - Types are generated only (`AppNotification`, `DeviceTokenBody` and the others are picked from the generated schema); no literal strings (lint); logical CSS only; dates through `formatRelative`, counts through `formatBadge`.
  - A notification shows only the API's title and body: no owner or number is added; a brokered listing's route opens its page, which shows the platform.
  - Found and fixed in the review: the offline copy hid "not found" (decision 104); the error page pushed two public pages over budget (105); the guest pages still loaded the signed-in code through a metadata import (102); `/places/<anything>` was redirected as a district (92).

## Not done and follow-ups

- **Firebase is not set up**: the owner creates a Firebase project with a web app and gives the five `AWEZ_FIREBASE_*` values, and the backend its service account; until then push is off and nothing offers it. The real Firebase path (`getToken` with our service worker) is built but has only run with the fake.
- **The legal texts** wait for the owner or a lawyer (decision 91).
- **Turning on the backend's share redirect** (`AWEZ_WEB_REDIRECT_SHARE_PAGES`) waits until the site is public (task 008's checklist).
- **A real push on a phone** (Android Chrome, and an installed iPhone app on iOS 16.4+) needs the Firebase values; it goes in task 008's release checks.
- **Some backend examples are still not compared with real answers** (own listings, blocked users, devices, app configuration, share links): a later documentation pass in the backend.
- The live run leaves no account behind.
