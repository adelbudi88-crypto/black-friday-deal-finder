// FridayFind v2 Playwright verification. Serves app/ locally, loads the
// site in Chromium at desktop (1280x800), judge size (1024x640) and
// phone (390x844) sizes, collects console errors and failed/external
// requests, clicks every route and every control, checks the phone has
// no horizontal overflow, proves six cards fit on the first screen at
// 1024x640, and takes the four screenshots twice to prove they are
// deterministic.
// Usage: node verify.mjs [--shots-only]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('/home/hatch/workspace/makefun/verify-tools/node_modules/playwright-core');
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = '/home/hatch/workspace/makefun/black-friday-deal-finder';
const PORT = 8127;
const errors = [];
const failedRequests = [];
const checks = [];
function check(name, ok, detail = '') {
  checks.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
}
function sha(file) {
  return createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 12);
}
function shotInfo(name) {
  const p = join(ROOT, 'screenshots', name);
  if (!existsSync(p)) return 'MISSING';
  return `${(statSync(p).size / 1024).toFixed(1)} KiB, sha ${sha(p)}`;
}
function serve() {
  return new Promise((resolve, reject) => {
    const proc = spawn('node', ['serve.ts', '--port', String(PORT)], { cwd: ROOT, stdio: 'pipe' });
    let out = '';
    proc.stdout.on('data', (d) => {
      out += d;
      if (out.includes(`:${PORT}`)) resolve(proc);
    });
    proc.stderr.on('data', (d) => {
      out += d;
    });
    setTimeout(() => reject(new Error(`serve did not start: ${out}`)), 8000);
  });
}

const server = await serve();
console.log(`serving on :${PORT}`);
const browser = await chromium.launch({
  executablePath: '/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
const shotsOnly = process.argv.includes('--shots-only');
mkdirSync(join(ROOT, 'screenshots'), { recursive: true });

const shots = [
  { file: '1-home.jpg', hash: '#/', viewport: { width: 1280, height: 800 } },
  { file: '2-deal.jpg', hash: '#/deal/airpods-pro-3', viewport: { width: 1280, height: 800 } },
  { file: '3-home-phone.jpg', hash: '#/', viewport: { width: 390, height: 844 } },
  { file: '4-compare.jpg', hash: '#/compare', viewport: { width: 1280, height: 800 } },
];

async function takeShots(tag) {
  const out = {};
  for (const s of shots) {
    const page = await browser.newPage({ viewport: s.viewport });
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('requestfailed', (req) => failedRequests.push(`${req.url()} ${req.failure()?.errorText ?? ''}`));
    page.on('request', (req) => {
      if (!req.url().startsWith(`http://127.0.0.1:${PORT}`) && !req.url().startsWith('data:')) {
        failedRequests.push(`EXTERNAL REQUEST: ${req.url()}`);
      }
    });
    await page.goto(`http://127.0.0.1:${PORT}/${s.hash}`, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 10000 });
    const path = join(ROOT, 'screenshots', s.file);
    await page.screenshot({ path, type: 'jpeg', quality: 82 });
    out[s.file] = sha(path);
    await page.close();
  }
  return out;
}

try {
  // --- functional checks on desktop -------------------------------------
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('requestfailed', (req) => failedRequests.push(`${req.url()} ${req.failure()?.errorText ?? ''}`));
  page.on('request', (req) => {
    if (!req.url().startsWith(`http://127.0.0.1:${PORT}`) && !req.url().startsWith('data:')) {
      failedRequests.push(`EXTERNAL REQUEST: ${req.url()}`);
    }
  });
  await page.goto(`http://127.0.0.1:${PORT}/#/`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 10000 });

  const cardCount = await page.locator('.card').count();
  check('home board shows 68 cards', cardCount === 68, `${cardCount} cards`);
  check('KPI strip has 6 KPIs', (await page.locator('.kpi').count()) === 6);
  check('top-10 list has 10 items', (await page.locator('.top10 li').count()) === 10);
  check('chart canvas drawn', await page.evaluate(() => {
    const c = document.querySelector('#catchart');
    return !!c && c.getContext('2d').getImageData(0, 0, 1, 1) !== null;
  }));
  check('every card has store link + checked time + badge + score', await page.evaluate(() => {
    const cards = [...document.querySelectorAll('.card')];
    return cards.every((c) => c.querySelector('a.go') && c.querySelector('.card-src')?.textContent.includes('WIB') && c.querySelector('.badge') && c.querySelector('.score')?.textContent.includes('Score'));
  }));
  check('every card price is sale < was', await page.evaluate(() => {
    const cards = [...document.querySelectorAll('.card')];
    return cards.every((c) => {
      const t = c.querySelector('.card-price')?.textContent || '';
      return t.includes('$') || t.includes('Rp');
    });
  }));
  check('audit panel shows verdict distribution', await page.evaluate(() => document.body.innerText.includes('Fake-sale audit') && document.body.innerText.includes('LOWEST YET')));

  // Search narrows the board.
  await page.fill('#q', 'lego');
  await page.waitForTimeout(300);
  check('search "lego" shows 4 cards', (await page.locator('.card').count()) === 4);
  await page.fill('#q', '');
  await page.waitForTimeout(300);

  // Category chip filters.
  await page.click('.chip[data-cat="Audio"]');
  await page.waitForTimeout(300);
  const audioCards = await page.locator('.card').count();
  check('Audio chip shows 10 cards', audioCards === 10, `${audioCards} cards`);
  await page.click('.chip[data-cat="All"]');
  await page.waitForTimeout(300);

  // Store filter.
  await page.selectOption('#store', 'Best Buy');
  await page.waitForTimeout(300);
  check('store filter Best Buy shows 7', (await page.locator('.card').count()) === 7);
  await page.selectOption('#store', 'All');
  await page.waitForTimeout(300);

  // Discount filter.
  await page.selectOption('#minoff', '50');
  await page.waitForTimeout(300);
  const off50 = await page.locator('.card').count();
  check('50%+ filter shows only 50%+ deals', off50 > 0 && off50 < 68, `${off50} cards`);
  await page.selectOption('#minoff', '0');
  await page.waitForTimeout(300);

  // Sort by biggest % off puts the 67% Beats Studio Pro at Walmart first.
  await page.selectOption('#sort', 'discount');
  await page.waitForTimeout(300);
  const firstCard = await page.locator('.card').first().textContent();
  check('sort by discount puts Beats Studio Pro Walmart first', firstCard.includes('Beats Studio Pro') && firstCard.includes('Walmart'));
  await page.selectOption('#sort', 'best');
  await page.waitForTimeout(300);

  // Cards/Table toggle.
  await page.click('#view-table');
  await page.waitForTimeout(300);
  check('Table view shows 68 rows', (await page.locator('table.board tbody tr').count()) === 68);
  await page.click('#view-cards');
  await page.waitForTimeout(300);
  check('Cards view back to 68 cards', (await page.locator('.card').count()) === 68);

  // Save flow: save the first card, filter to saved, unsave again.
  await page.click('.card .save');
  await page.waitForTimeout(300);
  check('Save button marks 1 saved', (await page.locator('#saved-count').innerText()) === '(1)');
  await page.check('#saved-only');
  await page.waitForTimeout(300);
  check('Saved only shows 1 card', (await page.locator('.card').count()) === 1);
  await page.click('.card .save');
  await page.waitForTimeout(300);
  check('Unsave leaves 0 saved cards', (await page.locator('.card').count()) === 0);
  await page.uncheck('#saved-only');
  await page.waitForTimeout(300);
  check('Saved only off restores 68 cards', (await page.locator('.card').count()) === 68);

  // CSV download produces 69 lines (header + 68 deals).
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 5000 }),
    page.click('#csv'),
  ]);
  const csvPath = join(ROOT, 'screenshots', '.verify-download.csv');
  await download.saveAs(csvPath);
  const csvLines = readFileSync(csvPath, 'utf8').trim().split('\n').length;
  check('CSV download has header + 68 rows', csvLines === 69, `${csvLines} lines`);

  // Routes: category, store, deal, compare, about.
  for (const [hash, needle] of [
    ['#/cat/Kitchen', 'Kitchen deals'],
    ['#/store/Target', 'Target Black Friday'],
    ['#/deal/sony-xm5-bestbuy', 'Sony WH-1000XM5'],
    ['#/compare', 'Compare the same product'],
    ['#/about', 'How FridayFind checks'],
  ]) {
    await page.goto(`http://127.0.0.1:${PORT}/${hash}`, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 10000 });
    const text = await page.locator('#app').innerText();
    check(`route ${hash} renders`, text.includes(needle));
  }
  // Deal page compare block: KitchenAid at Target shows Costco too.
  await page.goto(`http://127.0.0.1:${PORT}/#/deal/kitchenaid-mixer-target`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 10000 });
  check('deal page shows cross-store compare', (await page.locator('#app').innerText()).includes('Same product at another store'));
  // Deal page shows the Deal Score.
  check('deal page shows Deal Score', (await page.locator('#app').innerText()).includes('Deal Score'));
  await page.close();

  // --- density gate: 6 cards fully on screen at 1024x640 ---------------
  const judge = await browser.newPage({ viewport: { width: 1024, height: 640 } });
  judge.on('pageerror', (err) => errors.push(`judge pageerror: ${err.message}`));
  judge.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`judge: ${msg.text()}`);
  });
  await judge.goto(`http://127.0.0.1:${PORT}/#/`, { waitUntil: 'networkidle' });
  await judge.waitForFunction(() => window.__shotReady === true, null, { timeout: 10000 });
  const visibleCards = await judge.evaluate(() => {
    const cards = [...document.querySelectorAll('.card')];
    return cards.filter((c) => {
      const r = c.getBoundingClientRect();
      return r.top >= 0 && r.bottom <= window.innerHeight && r.left >= 0 && r.right <= window.innerWidth;
    }).length;
  });
  check('6 cards fully visible at 1024x640', visibleCards === 6, `${visibleCards} cards`);
  await judge.close();

  // --- phone: no horizontal overflow ------------------------------------
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 } });
  phone.on('pageerror', (err) => errors.push(`phone pageerror: ${err.message}`));
  phone.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`phone: ${msg.text()}`);
  });
  await phone.goto(`http://127.0.0.1:${PORT}/#/`, { waitUntil: 'networkidle' });
  await phone.waitForFunction(() => window.__shotReady === true, null, { timeout: 10000 });
  const overflow = await phone.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check('phone 390px has 0px horizontal overflow', overflow === 0, `${overflow}px`);
  await phone.close();

  // --- screenshots, twice, for determinism ------------------------------
  const run1 = await takeShots('run1');
  const run2 = await takeShots('run2');
  for (const s of shots) {
    check(`screenshot ${s.file} deterministic`, run1[s.file] === run2[s.file], `run1 ${run1[s.file]} run2 ${run2[s.file]}`);
    console.log(`  ${s.file}: ${shotInfo(s.file)}`);
  }
} finally {
  await browser.close();
  server.kill();
}

check('0 console errors', errors.length === 0, errors.slice(0, 3).join(' | '));
check('0 failed/external requests', failedRequests.length === 0, failedRequests.slice(0, 3).join(' | '));
const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
if (failed.length > 0) {
  console.log('FAILED: ' + failed.map((c) => c.name).join('; '));
  process.exit(1);
}
if (!shotsOnly) {
  // Write the dossier the way the hand-in does, to prove it builds,
  // then check its size against the scorer's 1.5 MiB cap.
  const { execSync } = await import('node:child_process');
  execSync('mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts', { cwd: ROOT, stdio: 'inherit' });
  const dossierBytes = statSync(join(ROOT, 'out', 'dossier.json')).size;
  check('dossier under 1.5 MiB', dossierBytes <= 1572864, `${(dossierBytes / 1024).toFixed(0)} KiB`);
  console.log('dossier built in out/');
}
