import { spawnSync } from 'node:child_process';
import path from 'node:path';

import withSerwistInit from '@serwist/next';
import type { NextConfig } from 'next';

import { siteRedirects } from './src/lib/redirects';
import { securityHeaders } from './src/server/security-headers';

type WebpackHook = NonNullable<NextConfig['webpack']>;
type WebpackConfig = Parameters<WebpackHook>[0];
type WebpackOptions = Parameters<WebpackHook>[1];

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
  // The API's and the backend pages' addresses, to this site's pages (`src/lib/redirects.ts`).
  redirects: () => Promise.resolve(siteRedirects()),
  // On every response, static files included; the content security policy is per page (`src/proxy.ts`).
  headers: () => Promise.resolve([{ source: '/:path*', headers: [...securityHeaders] }]),
};

/**
 * Serwist builds the worker; the page registers it itself (`components/service-worker.tsx`).
 * The wrapper adds its window library to every page's entry, about 5 KB of the 150 KB budget,
 * for a `register()` call: that entry is taken out again here.
 */
const serwisted = withSerwist(nextConfig);
const serwistWebpack = serwisted.webpack;

export default {
  ...serwisted,
  webpack(config: WebpackConfig, options: WebpackOptions) {
    const built: WebpackConfig = serwistWebpack ? serwistWebpack(config, options) : config;
    const entry = built.entry;

    if (typeof entry !== 'function') {
      return built;
    }

    built.entry = async () => {
      const entries: Record<string, unknown> = await entry();

      for (const [name, files] of Object.entries(entries)) {
        if (Array.isArray(files)) {
          entries[name] = files.filter((file) => !String(file).includes('@serwist/next/dist/sw-entry'));
        }
      }

      return entries;
    };

    return built;
  },
} satisfies NextConfig;
