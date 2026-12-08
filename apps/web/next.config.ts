import { spawnSync } from 'node:child_process';
import path from 'node:path';

import withSerwistInit from '@serwist/next';
import type { NextConfig } from 'next';

/** What the offline page is cached under: the commit, so a release replaces it. */
const revision =
  process.env.AWEZ_REVISION ??
  (spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf-8' }).stdout.trim() || crypto.randomUUID());

const withSerwist = withSerwistInit({
  swSrc: 'src/app/sw.ts',
  swDest: 'public/sw.js',
  additionalPrecacheEntries: [{ url: '/offline', revision }],
  // The worker is built by webpack (`next build --webpack`); development runs without one.
  disable: process.env.NODE_ENV !== 'production',
});

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Development runs on Turbopack with no service worker; Serwist's webpack step is for the build.
  turbopack: {},
  agentRules: false,
  devIndicators: false,
  poweredByHeader: false,
  // One small server for the Docker image.
  output: 'standalone',
  outputFileTracingRoot: path.join(import.meta.dirname, '../..'),
  // The packages are TypeScript sources, compiled with the app.
  transpilePackages: ['@awez/api', '@awez/i18n', '@awez/logic', '@awez/tokens'],
};

export default withSerwist(nextConfig);
