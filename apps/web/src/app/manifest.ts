import { createTranslator, defaultLocale, direction } from '@awez/i18n';
import { colors } from '@awez/tokens';
import type { MetadataRoute } from 'next';

/** The installed app: Arabic name, brand colours, the icons of `public/icons`. */
export default function manifest(): MetadataRoute.Manifest {
  const t = createTranslator(defaultLocale);
  const name = `${t('app.name')}${t('app.mark')}`;

  return {
    id: '/',
    name,
    short_name: name,
    description: t('app.description'),
    lang: defaultLocale,
    dir: direction(defaultLocale),
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: colors.background,
    theme_color: colors.green,
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
