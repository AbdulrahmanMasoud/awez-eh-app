# Task 009: launch switches (W9)

Section 7 of the backend's brief `awez-eh/docs/tasks/022-launch-switches.md` (its step 4.5), which adds phone sign-in, the panel's sign-in settings (Google, Apple and phone each on or off; numbers confirmed on WhatsApp or with a static code) and a `none` push driver, so production can start before Google, Meta and Firebase exist.

- The sign-in screen shows the methods `GET /app/config` turns on: the phone form of the approved design (number, then the code; or the WhatsApp button and waiting, polling the challenge) and/or the Google button. Through the site's own route handlers, the token in the httpOnly cookie, as for Google.
- Phone confirmation in the account follows the confirmation method the config gives.
- Push: when the server says push is off, the app does not ask for notification permission.
- Update `docs/DEPLOY.md`: what may stay unset for a first deploy (Google client id, Firebase, Sentry).

Acceptance and Verify: `docs/BUILD_PLAN.md`, W9.
