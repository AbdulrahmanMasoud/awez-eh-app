import { createTranslator, direction } from '@awez/i18n';
import { colors, fontFamily, radii } from '@awez/tokens';

import { currentLocale } from '@/server/locale';

function escape(text: string): string {
  return text.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);
}

/**
 * What the service worker shows for a page it could not fetch and has no copy of.
 *
 * A plain document, not a React page: the worker serves it under whatever address was asked
 * for, and a hydrated page would then try to load that address's data, which is exactly what
 * cannot be reached. It needs nothing but itself.
 */
export async function GET(): Promise<Response> {
  const locale = await currentLocale();
  const t = createTranslator(locale);
  const title = escape(t('state.offlineTitle'));

  const html = `<!doctype html>
<html lang="${locale}" dir="${direction(locale)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<meta name="theme-color" content="${colors.green}">
<title>${title}</title>
<style>
  body { margin: 0; min-height: 100dvh; display: flex; flex-direction: column; align-items: center; justify-content: center;
    gap: 12px; padding: 24px; box-sizing: border-box; text-align: center;
    font: 15px/1.55 '${fontFamily}', system-ui, sans-serif; background: ${colors.background}; color: ${colors.ink}; }
  h1 { margin: 0; font-size: 22px; }
  p { margin: 0; color: ${colors.muted}; }
  a { display: inline-flex; align-items: center; min-height: 44px; padding: 0 20px; border-radius: ${radii.md}px;
    background: ${colors.green}; color: ${colors.card}; font-weight: 600; text-decoration: none; }
  a:focus-visible { outline: 3px solid ${colors.ink}; outline-offset: 2px; }
</style>
</head>
<body>
<main>
<h1>${title}</h1>
<p>${escape(t('state.offlineBody'))}</p>
</main>
<a href="">${escape(t('state.retry'))}</a>
</body>
</html>`;

  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}
