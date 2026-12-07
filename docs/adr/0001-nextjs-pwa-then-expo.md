# 0001. Next.js website as the PWA, Expo app later, one monorepo

## Context

The owner launches a first public version as a PWA, spread by links in Sadat City's Facebook and WhatsApp groups. The website stays after native apps exist. Listing pages must be readable by search engines and show a photo and title when shared. A React Native app follows.

## Decision

- `apps/web` is a Next.js App Router application: public pages server-rendered with Open Graph metadata; signed-in screens client-rendered through a proxy that keeps the API token in an httpOnly cookie; a Serwist service worker and a manifest make it installable.
- `apps/mobile` will be Expo, added in phase M.
- Shared code lives in `packages/*` from the start: generated API client and hooks, strings, tokens, pure rules.

## Consequences

- Two sets of screens (web and native), one set of everything else.
- The web app needs a Node server (Dokploy), not static hosting.
- iOS web push works only when the PWA is added to the home screen; the native app later covers the rest.
- The backend's own share pages become redirects to the site's pages.
