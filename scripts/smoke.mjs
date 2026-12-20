// Browser smoke test: opens every game at desktop and phone size in your
// installed Chrome, plays it with keys or touch, and fails on console errors.
//
//   npm run smoke                 dev server
//   npm run smoke -- --preview    built site (run `npm run build` first)
//   npm run smoke -- pong snake   only these games
import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { createServer, preview } from 'vite';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'smoke-output');
const args = process.argv.slice(2);
const usePreview = args.includes('--preview');
const only = args.filter((a) => !a.startsWith('--'));

const GAMES = ['pong', 'snake', 'breakout', 'stackfall', 'skyhop', 'orbit', 'echo', 'chroma', 'beam', 'tether'];
const games = only.length ? GAMES.filter((g) => only.includes(g)) : GAMES;

const CHROME_PATHS = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean);

const KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'KeyW', 'KeyS', 'KeyC', 'KeyZ'];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function startServer() {
  if (usePreview) {
    const server = await preview({ root, preview: { port: 4180, strictPort: false }, logLevel: 'error' });
    return { url: server.resolvedUrls.local[0], close: () => server.close() };
  }
  const server = await createServer({ root, server: { port: 5180, strictPort: false }, logLevel: 'error' });
  await server.listen();
  return { url: server.resolvedUrls.local[0], close: () => server.close() };
}

async function playKeys(page, ms) {
  const end = Date.now() + ms;
  let i = 0;
  while (Date.now() < end) {
    const key = KEYS[(i * 7 + Math.floor(i / 3)) % KEYS.length];
    await page.keyboard.down(key);
    await sleep(60 + (i % 4) * 40);
    await page.keyboard.up(key);
    i++;
  }
}

async function playTouch(page, ms) {
  const canvas = await page.locator('.screen canvas').boundingBox();
  const buttons = page.locator('.touch-btn');
  const nButtons = await buttons.count();
  const end = Date.now() + ms;
  let i = 0;
  while (Date.now() < end) {
    if (nButtons && i % 2 === 0) {
      await buttons.nth(i % nButtons).tap();
    } else {
      const x = canvas.x + canvas.width * (0.2 + 0.6 * ((i * 37) % 10) / 10);
      const y = canvas.y + canvas.height * (0.2 + 0.6 * ((i * 53) % 10) / 10);
      await page.touchscreen.tap(x, y);
    }
    await sleep(120);
    i++;
  }
}

async function run() {
  const executablePath = CHROME_PATHS.find((p) => existsSync(p));
  if (!executablePath) throw new Error('No Chrome or Edge found. Set CHROME_PATH.');
  mkdirSync(out, { recursive: true });
  const server = await startServer();
  const browser = await chromium.launch({ executablePath, headless: true });
  const failures = [];

  const views = [
    { name: 'desktop', viewport: { width: 1280, height: 800 } },
    { name: 'phone', viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  ];

  try {
    for (const view of views) {
      const context = await browser.newContext({ viewport: view.viewport, deviceScaleFactor: view.deviceScaleFactor ?? 1, isMobile: view.isMobile, hasTouch: view.hasTouch });
      const page = await context.newPage();
      const errors = [];
      page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
      page.on('pageerror', (e) => errors.push(String(e)));

      await page.goto(server.url);
      await page.waitForSelector('.cart');
      await page.screenshot({ path: path.join(out, `${view.name}-home.png`), fullPage: true });

      for (const id of games) {
        errors.length = 0;
        await page.goto(`${server.url}#/play/${id}`);
        await page.waitForSelector('.screen canvas');
        await page.waitForSelector('.panel');
        await sleep(200);
        await page.screenshot({ path: path.join(out, `${view.name}-${id}-ready.png`) });
        if (view.hasTouch) await page.locator('.panel .btn-primary').tap();
        else await page.keyboard.press('Enter');
        await sleep(300);
        if (view.hasTouch) await playTouch(page, 4000);
        else await playKeys(page, 4000);
        await page.screenshot({ path: path.join(out, `${view.name}-${id}-play.png`) });
        // Pause, then check the pause menu opens.
        if (!view.hasTouch) {
          await page.keyboard.press('KeyP');
          await sleep(100);
          const paused = await page.locator('#pause-title').count();
          // A run that just ended can't be paused; its game-over panel follows within a second.
          if (!paused) await sleep(1100);
          const over = await page.locator('#over-title').count();
          if (!paused && !over) failures.push(`${view.name}/${id}: pause menu did not open`);
        }
        if (errors.length) failures.push(`${view.name}/${id}: ${errors.join(' | ')}`);
        console.log(`${errors.length ? 'FAIL' : 'ok  '} ${view.name} ${id}`);
      }

      await page.goto(`${server.url}#/trophies`);
      await page.waitForSelector('.trophy');
      await page.screenshot({ path: path.join(out, `${view.name}-trophies.png`), fullPage: true });
      await page.goto(`${server.url}#/settings`);
      await page.waitForSelector('.settings');
      await page.screenshot({ path: path.join(out, `${view.name}-settings.png`), fullPage: true });
      if (errors.length) failures.push(`${view.name}/pages: ${errors.join(' | ')}`);
      await context.close();
    }

    // Persistence: a saved score survives a reload.
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    await page.goto(server.url);
    await page.evaluate(() => {
      const key = 'pixel-arcade:v1';
      const data = JSON.parse(localStorage.getItem(key) || 'null') ?? { version: 1 };
      data.version = 1;
      data.best = { ...(data.best ?? {}), snake: 4321 };
      localStorage.setItem(key, JSON.stringify(data));
    });
    await page.reload();
    await page.waitForSelector('.cart');
    const text = await page.locator('.cart', { hasText: 'Snake' }).innerText();
    if (!text.includes('4321')) failures.push('persistence: saved best score not shown after reload');
    else console.log('ok   persistence');

    // Beam: solve level 1 from the keyboard, then check the stars were saved.
    await page.evaluate(() => localStorage.clear());
    await page.goto(`${server.url}#/play/beam`);
    await page.waitForSelector('.panel .btn-primary');
    await page.keyboard.press('Enter'); // start
    await sleep(150);
    await page.keyboard.press('Space'); // open level 1
    await sleep(150);
    await page.keyboard.press('Space'); // turn the mirror under the cursor
    await sleep(300);
    await page.screenshot({ path: path.join(out, 'desktop-beam-solved.png') });
    await page.goto(server.url);
    await page.waitForSelector('.cart');
    const beamCard = await page.locator('.cart', { hasText: 'Beam' }).innerText();
    if (!beamCard.includes('Stars: 3')) failures.push(`beam: solved level not saved (card says "${beamCard.replace(/\s+/g, ' ')}")`);
    else console.log('ok   beam progress saved');
    await context.close();
  } finally {
    await browser.close();
    await server.close();
  }

  console.log(`\nScreenshots: ${out}`);
  if (failures.length) {
    console.error(`\n${failures.length} problem(s):\n- ${failures.join('\n- ')}`);
    process.exit(1);
  }
  console.log('Smoke test passed.');
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
