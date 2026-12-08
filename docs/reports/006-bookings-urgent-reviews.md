# Report 006: W6 Bookings, urgent and reviews

- PR: #6 (https://github.com/AbdulrahmanMasoud/awez-eh-app/pull/6). CI: see the PR (green on the last commit before the merge).
- Branch: task/006-bookings-urgent-reviews.

## What changed

- **Booking a visit from a craftsman's page.** "احجز ميعاد" opens a sheet with:
  - the day and the hour (the API's window, 9 to 21 in Cairo);
  - what is needed;
  - where: an address note, or "use my location" from the browser.

  The API's refusals show under their fields. After sending, a link leads to the booking. The viewing sheet of a property (task 003) now leads to its booking the same way. Both sheets load only when opened, so the public pages stay light.

- **My bookings (`/bookings`)**, from the account menu ("حجوزاتي"), has two tabs, each with its own address:
  - "حجوزاتي": what the account asked for;
  - "الواردة": what was asked of it (its craftsman profile's visits, its properties' viewings).

  Each card shows the kind, an "urgent" mark, the time, the other side and "waiting for your rating". Both tabs have the usual states: skeleton, empty with one next step, the API's error with retry, offline, and "more". A guest is told what bookings are and asked to sign in.

- **A booking's page (`/bookings/[id]`)** shows:
  - where it stands, in one sentence;
  - what was booked (a link to the property or the craftsman), when, the price, the note, and the address. The address is hidden from a craftsman until they confirm, and the page says so;
  - the other side. For a brokered viewing that is the platform ("عاوز إيه"), never the owner, and no number;
  - the moves the API allows (`allowed_actions`):
    - confirm, on the way, start and complete are main buttons;
    - decline, cancel and no-show ask first, with an optional reason;
    - reschedule opens a sheet that needs a reason;
  - the timeline of every step, with reasons;
  - after a completed visit, "قيّم الخدمة": five stars and a comment, then "قيّمت 4 من 5".

  A booking that is not the account's is "not found", with a way back.

- **"A craftsman in 30 minutes" (`/urgent`)**, from the home card. It asks:
  - a confirmed phone first;
  - then the trade, the problem, up to three photos, and the place (the browser's, or an address);
  - the draft stays on the device.

  The request's page (`/urgent/[id]`) follows the API:
  - "looking" (how many craftsmen were asked, the round, until when), with cancel;
  - "offers arrived": each offer with the craftsman's picture, verified mark, rating, jobs, badges, arrival time, price, profile link and "choose";
  - "nobody answered", with "ask again" and "find a craftsman";
  - "cancelled".

  Choosing an offer makes it a booking and opens it. The page asks the API again every 4 seconds while it waits (no push until task 007).

- **Craftsman mode (`/me/provider/urgent`)**, from a published craftsman profile:
  - an "available for emergencies" switch, which sends the browser's place each time it is turned on;
  - the record (offered, won, missed, average time);
  - the open jobs: the note, photos and distance, a countdown to answer, and an offer form (minutes and an optional price) or "decline".
- **The craftsman's reviews (`/me/provider/reviews`)**: each review with its stars and comment, a "hidden" note when the platform hid it, and a reply form while the API allows one (`can_reply`).
- **Fixed on the way (task 004):** the craftsman profile's own picture preview read the picture object instead of its address, so it never showed. It now reads `avatar.thumb_url`.

## Screens

Against the real backend (`localhost:8020`) and its demo city, in Arabic at 390 px, with a new resident account. Every screen also exists at 1280 px in `img/006/` (`*-1280.png`).

| No bookings yet                     | Visit: refused (no address)               | Visit sent                        | The booking, waiting                   |
| ----------------------------------- | ----------------------------------------- | --------------------------------- | -------------------------------------- |
| ![](img/006/bookings-empty-390.png) | ![](img/006/visit-sheet-refused-390.png) | ![](img/006/visit-sent-390.png) | ![](img/006/booking-requested-390.png) |

| Reschedule, with a reason              | Moved                                    | Cancel, with a reason              | Cancelled                              |
| -------------------------------------- | ---------------------------------------- | ---------------------------------- | -------------------------------------- |
| ![](img/006/reschedule-sheet-390.png) | ![](img/006/booking-rescheduled-390.png) | ![](img/006/cancel-dialog-390.png) | ![](img/006/booking-cancelled-390.png) |

| A brokered viewing: the platform, no number | My bookings                        | Urgent: the form                 | Urgent: nobody available                  |
| ------------------------------------------- | ---------------------------------- | -------------------------------- | ----------------------------------------- |
| ![](img/006/viewing-booking-390.png)        | ![](img/006/bookings-list-390.png) | ![](img/006/urgent-form-390.png) | ![](img/006/urgent-waiting-390.png) |

The demo city has no craftsman available for emergencies, so the real API answered "nobody answered" at once. The offers, and the craftsman's side, come from the stand-in API (decision 77):

| Urgent: offers (stand-in)                 | Craftsman mode (stand-in)                    | The craftsman's reviews (stand-in)            |
| ----------------------------------------- | -------------------------------------------- | --------------------------------------------- |
| ![](img/006/urgent-offers-mock-390.png) | ![](img/006/provider-urgent-mock-390.png) | ![](img/006/provider-reviews-mock-390.png) |

Desktop, 1280 px:

![](img/006/booking-rescheduled-1280.png)

![](img/006/visit-sheet-refused-1280.png)

![](img/006/provider-urgent-mock-1280.png)

English, left-to-right (stand-in):

![](img/006/booking-en-mock-390.png)

## Decisions for the owner

All are in `DECISIONS.md` under "W6 Bookings, urgent and reviews" (77 to 90). These are marked Review:

1. **The craftsman's side was run against the stand-in API only** (77): a craftsman profile needs the admin panel's approval, whose sign-in has a password and a second factor that an unattended run does not do. Cost: confirm, on the way, offers, availability and replies have not met the real API yet. The other way: an approved demo craftsman account for the live suite, or a check by hand in task 008.
2. **A visit's place is an address note or "use my location", without a map** (79): the sheet sits on the public craftsman page, and MapLibre (about 250 KB) would break its 150 KB budget. Cost: no pin to drag. The other way: a map loaded only when the sheet opens.
3. **Two tabs, "حجوزاتي" and "الواردة"** (82): the demo shows one list, but the API has two. Cost: one more tap for a craftsman or an owner. The other way: one mixed list with a filter.
4. **The urgent page and craftsman mode ask the API every 4 seconds** (84) while they wait, until push comes in task 007. Cost: a request every 4 seconds while such a screen is open.
5. **A craftsman's offer takes its minutes in a field** (86), not chips: the allowed range is a server setting that the app configuration does not carry. Cost: a wrong number costs one round trip, and the API's message states the range.
6. **A review is not edited here** (88), though the API allows it: the booking carries only the review's id and stars. Cost: a resident cannot fix a rating yet. The other way: a review screen of its own.
7. **Craftsman mode and the craftsman's reviews are reached from the craftsman profile** (90), not from the account menu as in the demo: for an account with no published profile both screens only say so. Cost: one more tap for a craftsman.

Also worth knowing:

- **Day and hour are two selects** (78), shared by the viewing and visit sheets, not the demo's chip rows, which take most of a phone's height.
- **The rating has stars and a comment, not the demo's tag chips** (89): the API takes no tags.
- **An urgent request takes up to three photos** (85), the request's limit: the app configuration has no urgent entry.

## Backend changes

- [awez-eh#41](https://github.com/AbdulrahmanMasoud/awez-eh/pull/41), merged (`5e4a36d`): the documented examples of the bookings, urgent and reviews endpoints carry every field and their objects. Before it, the generated types:
  - lacked a booking's `review` and `can_review`, and a review's `can_reply`, `can_edit` and `is_hidden`;
  - had the urgent photos as `unknown` and an offer's `avatar` as a string;
  - had a job's minutes and price as strings.

  Listed in `docs/BACKEND_REQUESTS.md` (7).
- `packages/api` regenerated after it. The craftsman profile's `avatar` became the media object, which is how the task 004 preview bug above was found.

## Verification

- **`pnpm check`: green.** 437 Vitest tests (399 before). New tests cover:
  - the `@awez/logic` schemas: visit, reschedule, a move's note, review, reply, urgent request and offer;
  - the tabs' addresses;
  - components:
    - the booking page: the resident's view; the platform as the other side with no number; cancel with a reason; reschedule that asks for a reason; the craftsman confirming with the address hidden; rating; "not found";
    - the lists: both tabs, the waiting-for-rating mark, empty, error with retry, more;
    - urgent: looking, offers and choosing, cancel, nobody answered;
    - craftsman mode: no published profile, availability with the browser's place, an offer refused then sent, decline, a reply to a review;
    - the craftsman page's visit sheet, and the viewing sheet's link to its booking.
- **`pnpm build`: green.**
- **`pnpm test:e2e`: 136 passed** (122 before the task), at 390 px and 1280 px, against the production build with the stand-in API. It runs: the guest intros; both tabs; a visit cancelled with a reason; the platform's viewing; a visit booked from the craftsman page and opened; a viewing leading to its booking; the urgent flow from the form to the chosen offer's booking; craftsman mode with availability, an offer and a reply; English. axe runs on each screen.
- **`pnpm e2e:live` (bookings): passed** at both widths against `localhost:8020`, with a new account that confirms its phone (the code read from the backend's log, never printed). The account:
  - books a visit with a demo craftsman, is refused without an address, then sends it;
  - moves it with a reason, then cancels it with a reason;
  - asks a viewing of a brokered property: the other side is the platform, no `tel:` or WhatsApp link;
  - sends an urgent request with the browser's place (the demo city answers "nobody answered");
  - is then deleted.

  The run fails on any console error other than the API's expected answers. It found one fault in the run itself: it picked today at 11:00, which had passed, and the API refused it ("اختار ميعاد لسه جاي"). It now picks a later day. Two accounts the failed run left were deleted through the app's own account deletion.
- **Accessibility:** axe reports no serious or critical violation on the bookings lists, a booking's page with its dialogs, the visit sheet, the urgent form and page, craftsman mode and the reviews, in Arabic and English.
- **Performance, production build:**
  - First-load JavaScript (budget 150 KB): home 142.3 KB, a craftsman's page 146.8 KB (the visit sheet loads when opened), a property's page 146.8 KB, `/services` 145.5 KB.
  - For a guest, `/bookings` is 162.9 KB and `/urgent` 213.6 KB. Like `/requests` (164.6 KB), they are signed-in screens (`noindex`), and the guest downloads the signed-in code too. The budget covers public pages, but the home card leads to `/urgent`, so the split is in the follow-ups.
  - LCP at 4x CPU, 1.6 Mbps and 150 ms, three cold loads each (budget 2.5 s): home 0.67 to 0.78 s, a craftsman's page 0.72 to 0.74 s, a property's page 0.68 to 0.74 s, `/bookings` 0.65 to 0.67 s, `/urgent` 0.65 to 0.66 s.
- **Self-review, as a strict reviewer.** Found and fixed:
  - **The generated types were wrong for bookings, urgent requests and reviews**, so a fixture with a string for a picture passed. The backend's examples were fixed (awez-eh#41) and the types regenerated.
  - **The craftsman profile's picture preview (task 004) never showed**, because it read the picture object as an address. Found through the regenerated types; fixed.
  - **The live run asked a time already past.** Fixed in the run (see above). The sheet still offers today's past hours; the API refuses them with a clear message (follow-ups).
  - **The availability switch is controlled by the API's answer**, so it changes only after the API agrees. The end-to-end test clicked it as a checkbox and failed; it now clicks and waits for the heading.

  Checked and clean:
  - no token in the browser: every call goes through `/api/proxy`, by the `packages/api` hooks, or by `lib/browse/actions` on the public pages;
  - every body and answer is a generated type;
  - no literal string, hex colour or left/right utility (lint, and a search of the changed files);
  - money through `formatMoney`; dates, times and countdowns in Cairo through `@awez/logic`;
  - `allowed_actions` decides every move, `can_review` the rating, and `can_reply` the reply;
  - no phone, `tel:` or WhatsApp on any booking; a brokered viewing names the platform only;
  - nothing logs a phone number, a code or a token.

## Not done and follow-ups

- **The guest `/urgent` and `/bookings` pages load the signed-in code** (213.6 KB and 162.9 KB), as `/requests` does. Splitting the guest part of all three is task 007's, with the PWA polish.
- **Push instead of the 4-second poll** on the urgent page and in craftsman mode: task 007 (web push).
- **The craftsman's side against the real API** (decision 77): an approved demo craftsman, or a check by hand, in task 008's release checks.
- **The day and hour selects offer today's past hours.** The API refuses them with its message. Hiding them needs the current time in Cairo in the sheet; small, but it is the client deciding a rule the API already holds, so it waits for the owner's word.
- **Editing a review** (decision 88) waits for a review screen of its own.
- **Some backend examples are still incomplete** (found while making awez-eh#41): the craftsman profile's pause, submit, resume, archive and verification-request answers. Not needed by this task; a later documentation pass in the backend.
- The live run leaves no account behind.
