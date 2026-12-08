# Report 009: W9 Launch switches

- PR: [AbdulrahmanMasoud/awez-eh-app#10](https://github.com/AbdulrahmanMasoud/awez-eh-app/pull/10)
- Branch: task/009-launch-switches. BUILD_PLAN W9; the backend's side is `awez-eh` task 022 ([AbdulrahmanMasoud/awez-eh#44](https://github.com/AbdulrahmanMasoud/awez-eh/pull/44)).

Nothing was deployed. The real run used this branch's production build against the backend's production-like stack on the laptop (`APP_ENV=production`, the static code, push `none`, no Google, WhatsApp or Firebase). No dependency was added.

## What changed

- **The sign-in screen shows the ways in that the API turns on** (`GET /app/config`'s `sign_in`, read on the server): the mobile number first, as in the approved design, then "أو" and Google when Google is on at the backend and the site has its client id. Its intro line follows: "ادخل برقم موبايلك، من غير كلمة سر." for the number only, "ادخل برقم موبايلك أو بحساب جوجل." for both. Nothing on: "تسجيل الدخول لسه مش متفعّل هنا.". If `app/config` cannot be read, the error state with a retry. Google's script is not even asked for while Google is off.
- **The phone form**, the design's two steps: "ادخل برقم موبايلك", the number, "ابعت الكود"; then by the API's answer:
  - a code: "اكتب الكود", the code of the API's length (the static code may be 6 to 12 digits); a wrong code shows the API's message and the tries left; an expired one offers a new code; "غيّر الرقم" goes back;
  - WhatsApp: "افتح واتساب" with the API's ready message, "مستنيين رسالتك…", the page asking every 3 s while it is visible, signed in as soon as the message arrives; expired: start again.
  - Every refusal is the API's own words: a number outside the static code's list, the method off, too many tries, a suspended account.
- **Three route handlers of the site's own**, as for Google: `/api/auth/phone/start`, `/verify` and `/challenge`. The token goes only into the httpOnly session cookie; the page sees the account. Another site's posts, and a number, code or id of the wrong shape, are refused before the API is asked. The proxy still refuses the API's `auth/*`.
- **A fix found on the way:** the site's sign-in routes passed on the API's field errors but dropped its facts, so "فاضل 4 محاولات" never showed through them (`apiErrorResponse` now passes the API's `errors` as sent).
- **Push follows the API's `push`:** while `app/config` says `false` (the backend's `none` driver), or has not answered, no "تحب نبلغك؟" card, no "الجهاز ده" row and no token handed over, even where the browser already allows notifications.
- **The account's phone confirmation** was already following `phone_confirmation` and the API's code length; its expiry and polling now share their code with the sign-in (`components/phone/phone-parts.tsx`).
- **`docs/DEPLOY.md`:** "The minimum now" (the backend's minimum, the two addresses, nothing else) and "Added later, in this order" (WhatsApp, Google, Firebase, photo origins, Sentry), each with what it needs on the backend's side; the checks after a deploy sign in with the static code.
- Types regenerated from the backend's OpenAPI file (the phone routes, `sign_in`, `push`).

## Screens

The real run: the production build (port 3021) against the production-like backend (port 8088).

| Sign-in, number only (390)                     | A number outside the list (390)               | Notifications, no push card (390)                    | In English (390)                                  |
| ---------------------------------------------- | --------------------------------------------- | ---------------------------------------------------- | ------------------------------------------------- |
| ![](img/009/sign-in-live-390.png)              | ![](img/009/refused-live-390.png)             | ![](img/009/notifications-live-390.png)              | ![](img/009/sign-in-live-390-en.png)              |

| Sign-in, number only (1280)                    | A number outside the list (1280)              |
| ---------------------------------------------- | --------------------------------------------- |
| ![](img/009/sign-in-live-1280.png)             | ![](img/009/refused-live-1280.png)            |

The code step, from the stand-in API (the live run's screenshots of it and of the account show the team's test number, so they are not kept):

| The code (390)                          | The code (1280)                          |
| --------------------------------------- | ---------------------------------------- |
| ![](img/009/sign-in-code-mock-390.png)  | ![](img/009/sign-in-code-mock-1280.png)  |

## Decisions for the owner

DECISIONS 115 to 120:

1. The number first, Google second (115).
2. **Review:** the design's name field is left out, and the code step says "اكتب رقمك، وبعدها كود الدخول." rather than "we'll send you a code", because the static code is not sent (116).
3. The WhatsApp challenge id goes in the body, never the address (117).
4. Push off unless the API says it sends, even with Firebase set here (118).
5. The phone form keeps no query cache (119), and is a plain form instead of React Hook Form with Zod, which put the sign-in screen at 252 KB, over the 150 KB budget (120).

## Backend changes

In task 022's PR: the phone sign-in endpoints, `sign_in` and `push` in `app/config`. Found in this run and fixed there: a new account's default name read "مستخدم أوز إيه"; it is now "مستخدم عاوز إيه".

## Verification

- **`pnpm check`:** format, lint, typecheck, 560 unit and component tests (63 files), architecture check. Tests written first: the three routes (`server/phone-routes.test.ts`: the token only in the cookie, the account answered, the API's errors and tries left passed on, cross-site and malformed input refused), the panel per configuration and every phone path (`sign-in-panel.test.tsx`: phone only, both, none, the code, a wrong code then right, the shape checked first, a refused number, back to the number, WhatsApp waiting then signed in, WhatsApp expired), push with the API's push off (`push-prompt.test.tsx`: no card, no device row, no token handed over; the card back once it sends), and the proxy refusing the phone endpoints.
- **`pnpm build`** and **`pnpm test:e2e`:** 178 passed at 390 and 1280 px. New `e2e/sign-in.spec.ts` on the stand-in API: the minimum (number and static code to "حسابي", the token in no script-readable place, Google never asked), a refused number, WhatsApp to signed in, both methods, none, and push off hiding the card and the device row. The Google flow's check that the local form is absent now names that form, since the number's field is on the screen.
- **First-load JavaScript of `/sign-in`:** 148.6 KB compressed (budget 150 KB; 145.4 KB before this task).
- **Lighthouse 13.6** (mobile profile), `/sign-in` on the production build against the production-like backend, three runs: performance 100, accessibility 100, best practices 100, SEO 63 (`noindex` on purpose, as before), LCP 0.8 s, TBT 60 to 80 ms, CLS 0.
- **The real run**, the production build against the production-like backend, in Playwright's Chromium (the test number and the static code read from the backend's git-ignored `.env.production`, never printed):

  | Check | 390 px | 1280 px |
  | --- | --- | --- |
  | Intro line, number only | "ادخل برقم موبايلك، من غير كلمة سر." | same |
  | Google buttons, requests to Google | 0, 0 | 0, 0 |
  | The allow-listed number with the static code | signed in, on `/me` | signed in, on `/me` |
  | Session cookie | httpOnly, SameSite=Lax; the token in no script-readable place | same |
  | "تحب نبلغك؟" on `/notifications`, "الجهاز ده" in the settings | 0, 0 | 0, 0 |
  | A number outside the list | "هذا الرقم غير مسموح له بالدخول الآن.", no cookie | same |

  In English: `dir="ltr"`, "Sign in with your mobile number, no password needed."

## Not done and follow-ups

- **A new account by phone** was not shown on the website: the static code's list holds one test number, whose account the backend's own real run had made. The path (`created` to the onboarding) is the Google one's, covered by the route and component tests.
- **WhatsApp sign-in** ran on the stand-in only: the production-like stack has no Meta number.
- The production-like stack refused another start of the same number within ten minutes (`too_many_attempts`, "محاولات كثيرة لتأكيد الرقم. حاول مرة أخرى بعد قليل.") during the run: the limit working; the 1280 px run waited it out.
