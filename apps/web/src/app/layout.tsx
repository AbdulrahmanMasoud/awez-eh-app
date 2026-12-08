import './globals.css';

import { createTranslator, dictionaries, direction } from '@awez/i18n';
import { colors } from '@awez/tokens';
import type { Metadata, Viewport } from 'next';
import { Readex_Pro } from 'next/font/google';
import type { ReactNode } from 'react';

import { BottomNav } from '@/components/bottom-nav';
import { ErrorReporter } from '@/components/error-reporter';
import { OfflineBanner } from '@/components/offline-banner';
import { ServiceWorker } from '@/components/service-worker';
import { Toaster } from '@/components/toaster';
import { serverConfig } from '@/config';
import { currentLocale } from '@/server/locale';

import { Providers } from './providers';

// Downloaded at build time and served from the app: the browser never asks a font CDN.
const readex = Readex_Pro({ subsets: ['arabic', 'latin'], variable: '--font-readex', display: 'swap' });

export async function generateMetadata(): Promise<Metadata> {
  const locale = await currentLocale();
  const t = createTranslator(locale);
  const title = `${t('app.name')}${t('app.mark')}`;

  return {
    metadataBase: new URL(serverConfig().siteUrl),
    title: { default: title, template: `%s | ${title}` },
    description: t('app.description'),
    applicationName: title,
    appleWebApp: { capable: true, title, statusBarStyle: 'default' },
    formatDetection: { telephone: false },
    icons: { icon: '/icons/favicon-48.png', apple: '/icons/apple-touch-icon.png' },
    openGraph: { siteName: title, locale: locale === 'ar' ? 'ar_EG' : 'en_GB', type: 'website' },
  };
}

export const viewport: Viewport = { themeColor: colors.green, width: 'device-width', initialScale: 1 };

export default async function RootLayout({ children }: { children: ReactNode }): Promise<ReactNode> {
  const locale = await currentLocale();
  const t = createTranslator(locale);
  const config = serverConfig();

  return (
    <html
      lang={locale}
      dir={direction(locale)}
      className={readex.variable}
      // The page's errors go to `/api/errors` only when the server forwards them to Sentry.
      data-report-errors={config.sentry === null ? undefined : 'on'}
    >
      <body className="bg-background font-sans text-ink antialiased">
        <a
          href="#content"
          className="sr-only z-20 rounded-md bg-card px-4 py-3 font-semibold text-ink focus:not-sr-only focus:fixed focus:start-3 focus:top-3"
        >
          {t('app.skipToContent')}
        </a>
        <Providers locale={locale} dictionary={dictionaries[locale]} push={config.push}>
          <div className="mx-auto flex min-h-dvh w-full max-w-xl flex-col pb-24">
            <OfflineBanner />
            <main id="content" className="flex flex-1 flex-col">
              {children}
            </main>
          </div>
          <BottomNav />
          <Toaster />
          <ServiceWorker />
          <ErrorReporter />
        </Providers>
      </body>
    </html>
  );
}
