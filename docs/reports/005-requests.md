# Report 005: W5 Requests

- PR: #5 (https://github.com/AbdulrahmanMasoud/awez-eh-app/pull/5). CI: see the PR (green on the last commit before the merge).
- Branch: task/005-requests.

## What changed

- **The requests screen (`/requests`, "الطلبات" in the bottom bar)** has four tabs, each with its own address (`?tab=`):
  - "الناس عاوزة إيه": the open feed of used-item and "other" requests, with a search box, the two area chips and a district select;
  - "ليك": the requests matched to the account, the new ones marked;
  - "طلباتي": the account's own requests with their status, replies and views;
  - "رديت عليها": the requests the account answered, each with its reply.

  Every tab shows a skeleton, an empty text with one next step, the API's error with "try again", the offline note, and "more" by the API's cursor. The feed shows the API's hint when the search words are too short. A guest is told what requests are and is asked to sign in, or to write a request.

- **Writing a request (`/requests/new`)**, from the bottom bar's "+", the home banner, search and the account screen ("طلباتي"):
  - the area as chips (the API's five); a craftsman request asks the trade and a place request asks the place category;
  - the text with a counter and the API's "no phone or link" rule, shown under the field when it refuses;
  - an optional budget in pounds, up to three photos uploaded as soon as they are chosen, and a district or a pin;
  - a confirmed phone is asked first, with a way back;
  - the draft stays on the device;
  - the API's limits (`too_many_open_requests`, `too_many_new_requests`) are shown with a link to "طلباتي".

  After sending, the request's page opens with a toast.

- **A request's page (`/requests/[id]`)**:
  - its area, status, time, text, budget, district, views, "open until", photos, and where it is in words;
  - **its owner** sees every reply: the replier's name, picture, "member since", the offered price, and links to their craftsman profile (with the verified mark) or place. No phone and no WhatsApp. The owner can close the request after a confirmation;
  - **anyone else** sees who asks, and either the reply form (text and an optional price) or their own reply with "edit" while the request is open. `already_replied`, `request_not_open` and the contact filter show the API's message;
  - a request the API will not show (another's closed request, a hidden one, a wrong address) is "not found", with a way back.
- **A closed or expired request someone else wrote** cannot be read any more (the API answers 404). In "رديت عليها" it stays as a card with its status and the account's reply, and it is not a link.

## Screens

Against the real backend (`localhost:8020`) and its demo city, Arabic, 390 px, with two new accounts (an asker and a replier). Every screen also exists at 1280 px in `img/005/` (`*-1280.png`).

| Write: empty                    | Refused (a number in the text)    | Filled, photo uploaded           | My requests                   |
| ------------------------------- | --------------------------------- | -------------------------------- | ----------------------------- |
| ![](img/005/form-empty-390.png) | ![](img/005/form-refused-390.png) | ![](img/005/form-filled-390.png) | ![](img/005/tab-mine-390.png) |

| The feed (replier)            | Reply form                      | The replier's page after editing  | Replied tab                      |
| ----------------------------- | ------------------------------- | --------------------------------- | -------------------------------- |
| ![](img/005/tab-open-390.png) | ![](img/005/reply-form-390.png) | ![](img/005/replier-page-390.png) | ![](img/005/tab-replied-390.png) |

| The owner's page with the reply | Closed, in the replier's "replied"  |
| ------------------------------- | ----------------------------------- |
| ![](img/005/owner-page-390.png) | ![](img/005/replier-closed-390.png) |

Desktop, 1280 px:

![](img/005/form-filled-1280.png)

![](img/005/owner-page-1280.png)

![](img/005/tab-open-1280.png)

English, left-to-right:

| My requests                      | The owner's page                   |
| -------------------------------- | ---------------------------------- |
| ![](img/005/tab-mine-en-390.png) | ![](img/005/owner-page-en-390.png) |

## Decisions for the owner

All are in `DECISIONS.md` under "W5 Requests" (66 to 76). These are marked Review:

1. **Four tabs, not the demo's two** (67): the API has four lists, so "ليك" and "رديت عليها" are tabs next to the demo's "الناس عاوزة إيه" and "طلباتي". Cost: four chips at 390 px, which scroll sideways. The other way: the demo's two tabs, and the matched and replied lists reached some other way (or not at all).
2. **The areas are the API's five, not the demo's six** (68): restaurants and shops are one "places" area, and the form asks the place category after it. Cost: one more tap for a place request. The other way: a backend change splitting the area.
3. **A request's pin is shown in words, not on a map** (70): "about here" for others, "place set" for its owner. Cost: no map on the page. The other way: MapLibre (about 250 KB) on a page whose point is the text.

Also worth knowing:

- **No "urgent" checkbox** (69): in the API an urgent need is a booking ("a craftsman in 30 minutes"), built in task 006.
- **Someone else's closed request is not opened** (76): the API's policy reads a request to a non-owner only while it is open. The replier still sees it, closed, with their reply, in "رديت عليها".

## Backend changes

- [awez-eh#40](https://github.com/AbdulrahmanMasoud/awez-eh/pull/40), merged (`faf65d8`): the request endpoints' documented examples carry every field and their objects. Before it, the generated types had `my_reply`, `place_category` and a replier's `place` as strings, and the photos as `unknown`. The backend's documented-answers test now checks the six request answers. Listed in `docs/BACKEND_REQUESTS.md` (6).
- `packages/api` regenerated from the backend's OpenAPI file after it.

## Verification

- **`pnpm check`: green.** 399 Vitest tests (367 before). New tests cover:
  - the `@awez/logic` request and reply schemas: the area's trade or category, a district or a pin, the budget and the price in pounds, the lengths;
  - the tabs' addresses and filters;
  - components:
    - the form (phone gate, what is missing, trade and category per area, the API's refusal under the text, the limits, sent then the page, the device draft);
    - the lists (four tabs, the feed's hint, status and counts, the new mark, empty and error with retry, a closed request in "replied" that is not a link);
    - the page (the owner's replies with profile links and no number, closing, reply then edit, the contact filter, a closed request of someone else's and a wrong address answered as "not found").
- **`pnpm build`: green.**
- **`pnpm test:e2e`: 122 passed** (108 before), at 390 px and 1280 px, against the production build with the stand-in API: the four tabs and the feed's filters, writing a request (refused, then sent), the owner closing, a reader replying and editing, "replied" with a closed request, the account and add screens' links, English, and axe on each screen.
- **`pnpm e2e:live` (requests): passed** at both widths against `localhost:8020`, with two new accounts that confirm their phones (codes read from the backend's log, never printed):
  - the asker is refused for a number in the text, then sends a used-item request with a real photo and a budget, and a craftsman request with its trade;
  - the replier finds the first in the feed by a word, replies with a price, then edits the reply and the price;
  - the asker sees the reply with its price on the request's page and closes the request;
  - the replier then gets "not found" on its page, and finds it closed, with the reply, under "رديت عليها";
  - the asker switches to English once;
  - both accounts are deleted. The run fails on any console error other than the API's expected answers.
- **Accessibility:** axe reports no serious or critical violation on the four tabs, the form, the owner's page and the reader's page.
- **Performance, production build:**
  - First-load JavaScript (budget 150 KB): home 142.3 KB, `/search` 143.8 KB, `/add` 139.5 KB (the public pages this task touched: their links now lead to `/requests/new`).
  - `/requests` for a guest is 164.6 KB: it is a signed-in screen (`noindex`), and the page brings TanStack Query and the list code for the signed-in case. It is not one of the public pages the budget covers, and its LCP is 0.65 s. Splitting the guest's part from the lists would bring it to about 143 KB; see the follow-ups.
  - LCP at 4x CPU, 1.6 Mbps and 150 ms, three cold loads each (budget 2.5 s): home 0.66 to 0.72 s, `/search` 0.64 to 0.65 s, `/requests` 0.65 to 0.67 s, `/add` 0.65 to 0.67 s.
- **Self-review, as a strict reviewer.** Found and fixed:
  - **The generated types were wrong for the requests**, which made a fixture typed as a string pass where the API sends an object. The backend's examples were fixed (awez-eh#40) and the types regenerated. The reply type is now taken from `my_reply`, so it carries `hidden`.
  - **The replier was sent to a page the API refuses:** the first plan showed "this request is closed" to a replier on the page, but the API answers 404 for someone else's closed request. The live run caught it. The card in "رديت عليها" now shows the status and the reply without a link, the stand-in API answers 404 as the real one does, and the page's "closed" note for readers is gone (decision 76).
  - **"Expires on" was a fact with the label "open"**, which read oddly. It is now a line under the facts ("open until 15 December 2026").
  - **The retry test waited less than the query's own two retries**; it now waits for them.

  Checked and clean:
  - no token in the browser: every call goes through `/api/proxy` with the `packages/api` hooks;
  - every body, query and answer is a generated type (`RowOf`, `DataOf`, `BodyOf`, `QueryOf`);
  - no literal string, hex colour or left/right utility (lint);
  - money (budget, offered price) through `formatMoney` and pounds in the forms; dates and "how long ago" in Cairo through `@awez/logic`;
  - `allowed_actions` decides "close"; "edit" on a reply shows only while the request is open;
  - no phone, WhatsApp or owner contact on any request or reply (replies link to a profile or a place); brokered listings are untouched;
  - nothing logs a phone number, a code or a token.

## Not done and follow-ups

- **The guest `/requests` page loads the signed-in lists' code** (164.6 KB). It is under the LCP budget, but the bottom bar's "الطلبات" is a main tab, so splitting the guest part to its own light page is worth it. Task 007 (PWA polish) is the place.
- **A request's `hidden` state (after reports)** was checked on the stand-in API only: hiding needs reports from several accounts or the admin panel.
- **Notifications for a new reply** come with task 007; the empty-replies text already promises one ("هنبعتلك إشعار").
- **The "urgent" checkbox of the demo** is task 006's urgent booking (decision 69).
- The live run leaves no account behind. Two accounts from the run that found the 404 were deleted through the API's own account deletion.
