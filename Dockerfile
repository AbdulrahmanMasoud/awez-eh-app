# The website and PWA as one small Node server (Next.js standalone output), for Dokploy.
#
#   docker build --build-arg AWEZ_REVISION=$(git rev-parse HEAD) -t awez-eh-app .
#   docker run -p 3000:3000 -e AWEZ_API_URL=https://api.example awez-eh-app
#
# Nothing secret is built in: the API's address is read when the container starts.

FROM node:24-alpine AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH NEXT_TELEMETRY_DISABLED=1
RUN corepack enable
WORKDIR /repo

FROM base AS build
# Manifests first: the install is cached until a dependency changes.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/web/package.json apps/web/
COPY packages/api/package.json packages/api/
COPY packages/config/package.json packages/config/
COPY packages/i18n/package.json packages/i18n/
COPY packages/logic/package.json packages/logic/
COPY packages/tokens/package.json packages/tokens/
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile
COPY . .
# What the service worker caches the offline page under: the commit being built.
ARG AWEZ_REVISION=unknown
ENV AWEZ_REVISION=$AWEZ_REVISION
RUN pnpm build

FROM node:24-alpine AS run
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
ARG AWEZ_REVISION=unknown
ENV AWEZ_REVISION=$AWEZ_REVISION
WORKDIR /app
COPY --from=build --chown=node:node /repo/apps/web/.next/standalone ./
COPY --from=build --chown=node:node /repo/apps/web/.next/static ./apps/web/.next/static
COPY --from=build --chown=node:node /repo/apps/web/public ./apps/web/public
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:3000/manifest.webmanifest || exit 1
CMD ["node", "apps/web/server.js"]
