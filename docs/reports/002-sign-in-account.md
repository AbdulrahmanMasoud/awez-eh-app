# Report 002: W2 Sign-in and account

- PR: #2 (https://github.com/AbdulrahmanMasoud/awez-eh-app/pull/2). CI: see the PR (green on the last commit before the merge).
- Branch: task/002-sign-in-account.

## What changed

- A resident signs in with a Google account on `/sign-in` (the button appears once the owner's Google client id is set; in local development a `fake:<email>` form stands in). Coming from a screen that needed an account, they land back on it.
- A new account sees the three welcome slides and chooses a district; anyone can open them again from the account screen.
- A resident confirms a mobile number, by either way the API is set to: a WhatsApp link (the screen waits and notices the confirmation by itself) or a typed code (tries left, expiry, "ask for a new code"). It can be left for later.
- The account screen shows the picture or first letter, the name, the number with "confirmed" or a prompt to confirm; the profile, notification settings, language, sign-out and delete account.
- The profile changes the name, the district and the picture (JPEG, PNG or WebP up to 10 MB), with the API's messages under their fields.
- Notification settings: the API's five groups as switches, saved at once.
- Deleting the account asks first, with the API's own consequences (listings, requests and favorites go; bookings and reviews stay under "deleted account").
- A signed-in screen opened without a session goes to sign-in and comes back; a session the API no longer accepts is dropped the same way.

## Screens

Against the real backend (`localhost:8020`), Arabic. Every screen also exists at 1280 px in `img/002/` (`*-1280.png`).

| Sign-in (local form)         | Welcome                            | District                              | Account, guest                     |
| ---------------------------- | ---------------------------------- | ------------------------------------- | ---------------------------------- |
| ![](img/002/sign-in-390.png) | ![](img/002/welcome-slide-390.png) | ![](img/002/welcome-district-390.png) | ![](img/002/account-guest-390.png) |

| Phone: number                    | Phone: code                     | Phone: done                     | Account                      |
| -------------------------------- | ------------------------------- | ------------------------------- | ---------------------------- |
| ![](img/002/phone-start-390.png) | ![](img/002/phone-code-390.png) | ![](img/002/phone-done-390.png) | ![](img/002/account-390.png) |

| Profile                      | Notification settings                      | Delete account                      |
| ---------------------------- | ------------------------------------------ | ----------------------------------- |
| ![](img/002/profile-390.png) | ![](img/002/notification-settings-390.png) | ![](img/002/delete-account-390.png) |

Desktop, 1280 px:

![](img/002/account-1280.png)

![](img/002/profile-1280.png)

English, left-to-right:

| Sign-in                         | Welcome                               | Account, guest                        |
| ------------------------------- | ------------------------------------- | ------------------------------------- |
| ![](img/002/sign-in-en-390.png) | ![](img/002/welcome-slide-en-390.png) | ![](img/002/account-guest-en-390.png) |

## Decisions for the owner

All are in `DECISIONS.md` under "W2 Sign-in and account"; the ones marked Review:

1. **Google sign-in, not the demo's phone-first form** (22). The API signs in with Google and confirms the phone afterwards. Cost of the other way: a large backend change (phone sign-in with SMS or WhatsApp codes).
2. **Welcome slides drawn with icons; no "interests" step** (24). There is no artwork and the API has no interests field. Cost of adding them: artwork from the owner; a small backend field for interests.
3. **Districts come from `GET /places/options`** (25). It works, but a `districts` list in `GET /app/config` would be the honest home. Cost: one small additive backend change, not made because nothing is broken.
4. **No dark mode** (26): the brand tokens have no dark palette. Cost: a palette from the owner and a pass over every screen.
5. **The JavaScript budget stays tight** (31, with 15). `/` is 145.7 KB and `/sign-in` 147.4 KB of 150; signed-in screens load 165 to 210 KB and are not under the public budget. Listing pages (task 003) will need their interactive parts loaded after the first paint, or the budget raised.

## What the owner must create for Google sign-in

1. In Google Cloud, an OAuth client of type "Web application", with the site's origin (for example `https://awezeh.example`) under "Authorized JavaScript origins". No redirect URI and no client secret are used.
2. Web app environment: `AWEZ_GOOGLE_CLIENT_ID=<that client id>`.
3. Backend environment: the same id in `AWEZ_GOOGLE_CLIENT_IDS`, and `AWEZ_SIGN_IN_FAKE=false` in production.

Without the client id the sign-in screen says sign-in is not available yet, and `/api/auth/google` answers 404.

## Backend changes

None. The local `.env` of the backend is unchanged since task 001.

## Verification

- **`pnpm check`: green.** 272 Vitest tests (180 before). New: phone numbers and form schemas in `@awez/logic`; the API client's proxied writes and uploads; the Google, fake and delete-account routes; `next` paths; and component tests for sign-in, the welcome flow, both phone methods (wrong code, tries left, expiry, taken number, too many attempts), account, profile and picture, notification switches (a refused change goes back), delete account, and the guard.
- **`pnpm build`: green.**
- **`pnpm test:e2e`: 50 passed** (24 before), at 390 px and 1280 px against the production build with the mocked API: Google sign-in with a stubbed Google script, a new account through welcome and district, both phone methods, profile and picture, notification settings, delete account, guards and `next` (an outside address is refused), the token in no body, cookie or storage, axe on every new screen, the JavaScript budget for `/` and `/sign-in`.
- **`pnpm e2e:live`: 5 passed** against `localhost:8020` at both widths: local sign-in, welcome and a district, a phone confirmed with the code the backend wrote to its log, name and picture changed, a notification group switched off and read back from the API, sign-out, sign-in again, account deleted; and the English screens.
- **Accessibility:** axe reports no serious or critical violation on sign-in, welcome, phone, account, profile, notification settings and the delete dialog. Found and fixed on the way: the switches took their whole row's text as their name (now `aria-labelledby`).
- **Performance, production build:** first-load JavaScript 145.7 KB (`/`) and 147.4 KB (`/sign-in`), budget 150. LCP at 4x CPU, 1.6 Mbps, 150 ms, three cold loads: `/` 0.59 to 0.71 s, `/sign-in` 1.50 to 1.52 s (budget 2.5 s).
- **Self-review, as a strict reviewer.** Found and fixed:
  - the browser client rebuilt a proxied request in a way that lost the method and body of a write (`PATCH` arrived as `GET`); the request is now rebuilt field by field, with tests;
  - `/sign-in` was 162 KB: it loaded the query cache and every export of the shared packages; it now uses plain state, the packages are marked free of side effects, and the budget test covers it;
  - a mirrored chevron class did nothing on an SVG, so "back" pointed the wrong way in English.
    Checked and clean: the token is in no response body, readable cookie or storage (tested on the new routes too); every sign-in, sign-out and delete route refuses cross-site requests; no hand-written response type; no literal string, hex colour or left/right utility (lint); phone numbers through `@awez/logic`; nothing logs a number, a code or a token. No brokered screen exists yet (rule 4 starts with task 003).

## Not done and follow-ups

- The real Google button could not be exercised without the owner's client id: it is tested with a stubbed Google script and the API's fake sign-in.
- The support link on the account screen shows only when `GET /app/config` carries `support.whatsapp_url`; locally it is empty.
- The terms and privacy pages named on the sign-in screen come with task 007 (texts from the owner).
- The Content-Security-Policy that allows only Google's sign-in script comes with task 008.
- "Confirm your number first" from publishing, requesting and booking (`phone_required`) is wired with those steps (tasks 004 to 006).
