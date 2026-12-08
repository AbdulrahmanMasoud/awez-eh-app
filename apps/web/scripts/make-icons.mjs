// Draws the app's icons (the Arabic question mark of the name, in the brand's colours) (`node apps/web/scripts/make-icons.mjs`), with
// the browser Playwright already installs. Run it again when the mark or the colours change;
// the PNG files it writes to public/icons are committed.
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { chromium } from '@playwright/test';

const colors = { green: '#0B6B37', yellow: '#FFC93C' };
const out = fileURLToPath(new URL('../public/icons/', import.meta.url));

/** `scale` is how much of the square the mark fills: smaller for a maskable icon's safe zone. */
const icons = [
  { file: 'icon-192.png', size: 192, scale: 0.62, radius: 0.22 },
  { file: 'icon-512.png', size: 512, scale: 0.62, radius: 0.22 },
  { file: 'maskable-512.png', size: 512, scale: 0.46, radius: 0 },
  { file: 'apple-touch-icon.png', size: 180, scale: 0.6, radius: 0 },
  { file: 'favicon-48.png', size: 48, scale: 0.7, radius: 0.22 },
];

function page({ size, scale, radius }) {
  return `<!doctype html><html><body style="margin:0;background:transparent">
<div style="width:${size}px;height:${size}px;border-radius:${size * radius}px;background:${colors.green};display:flex;align-items:center;justify-content:center">
<svg width="${size * scale}" height="${size * scale}" viewBox="0 0 24 24" fill="none" stroke="${colors.yellow}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
<path d="M16.5 9.2a4.5 4.5 0 1 0-6.9 3.8c1.4.9 2.4 1.9 2.4 3.5"/><circle cx="12" cy="20.6" r="1.7" fill="${colors.yellow}" stroke="none"/>
</svg></div></body></html>`;
}

await mkdir(out, { recursive: true });

const browser = await chromium.launch();

for (const icon of icons) {
  const tab = await browser.newPage({ viewport: { width: icon.size, height: icon.size } });

  await tab.setContent(page(icon));
  await tab.screenshot({ path: `${out}${icon.file}`, omitBackground: true });
  await tab.close();
  console.log(`Wrote public/icons/${icon.file}`);
}

await browser.close();
