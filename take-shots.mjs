// take-shots.mjs — Tumbleworks screenshot runner (Node 22, stdlib + the
// playwright-core package already on this machine).
// Serves game/ on a local port, opens each ?demo= scene in headless Chrome at
// 1280x720, lets the physics run for a few seconds so structures settle or
// collapse, screenshots as JPEG into screenshots/, and fails loudly on any
// page error or failed network request. Run: node take-shots.mjs
import { createRequire } from 'node:module';
const require = createRequire('/home/hatch/workspace/makefun/.shot/node_modules/playwright-core/package.json');
const { chromium } = require('playwright-core');
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = join(here, 'screenshots');
mkdirSync(outDir, { recursive: true });

const CHROME = '/home/hatch/workspace/makefun/chrome-extract/chrome-linux64/chrome';
const PORT = 8947;
const shots = JSON.parse(readFileSync(join(here, 'shots.json'), 'utf8'));

const server = spawn(process.execPath, ['serve.ts', '--port', String(PORT)], { cwd: here, stdio: 'pipe' });
await new Promise((resolve) => setTimeout(resolve, 1500));

const errors = [];
let browser;
try {
  browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  page.on('requestfailed', (r) => errors.push(`requestfailed: ${r.url()}`));

  for (const shot of shots) {
    await page.goto(`http://127.0.0.1:${PORT}/index.html${shot.query}`, { waitUntil: 'load' });
    await page.waitForTimeout(shot.wait ?? 4500); // let the demo scene run: towers wobble, rockets fly
    const state = await page.evaluate(() => {
      const t = window.__tumbleworks;
      if (!t) return { debug: 'missing' };
      return {
        parts: t.world.bodies.length,
        ropes: t.world.ropes.length,
        time: Math.round(t.world.time * 10) / 10,
        paused: t.world.paused,
      };
    });
    await page.screenshot({ path: join(outDir, shot.name), type: 'jpeg', quality: 82 });
    const size = statSync(join(outDir, shot.name)).size;
    console.log(`shot ${shot.name} ${size} bytes (${(size / 1024).toFixed(1)} KiB)`, JSON.stringify(state));
  }
} finally {
  if (browser) await browser.close();
  server.kill();
}
if (errors.length > 0) {
  process.stderr.write(`page errors:\n${errors.join('\n')}\n`);
  process.exit(1);
}
console.log('all screenshots taken, no page errors');
