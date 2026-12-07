# Decisions log

Decisions taken while executing `docs/BUILD_PLAN.md`: what was chosen and why, so it can be reviewed and reversed. Significant ones also get an ADR in `docs/adr/`. Entries marked **Review** need the owner's eyes.

## Before W1

1. **The website is Next.js and is also the PWA** (owner's choice, ADR 0001). It stays after the mobile app exists.
2. **The mobile app comes later, in React Native with Expo,** in this repository (`apps/mobile`), sharing `packages/*`.
3. **One monorepo with pnpm workspaces** for both clients.
4. **The token never reaches browser JavaScript:** an httpOnly cookie and a proxy route (CLAUDE.md rule 3).
5. **API types are generated** from the backend's OpenAPI file.
6. **The design is the approved interactive demo** (`docs/design/demo/`).
7. **Digits:** Western digits (0–9) in the app, as in the admin panel, until the owner decides otherwise (backend OPEN_QUESTIONS 7). **Review.**
8. **Hosting:** a Docker image run by Dokploy next to the backend, as the owner runs SellBubble.
