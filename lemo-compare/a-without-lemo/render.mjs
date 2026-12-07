// Render film.html frame by frame to frames/, then stills at chosen times.
// usage: node render.mjs [fps] | node render.mjs still t1 t2 ...
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { mkdirSync } from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';

const dir = path.dirname(fileURLToPath(import.meta.url));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.goto('file://' + path.join(dir, 'film.html'));
await page.waitForFunction('window.ready');
const canvas = await page.$('canvas');

if (process.argv[2] === 'still') {
  for (const t of process.argv.slice(3)) {
    await page.evaluate(t => renderFrame(+t), t);
    await canvas.screenshot({ path: path.join(dir, `still-${t}.png`) });
  }
} else {
  const fps = +(process.argv[2] || 24), dur = await page.evaluate('DUR');
  mkdirSync(path.join(dir, 'frames'), { recursive: true });
  for (let i = 0; i < Math.round(dur * fps); i++) {
    await page.evaluate(t => renderFrame(t), i / fps);
    await canvas.screenshot({ path: path.join(dir, 'frames', String(i).padStart(5, '0') + '.png') });
  }
}
await browser.close();
