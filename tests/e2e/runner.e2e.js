// Browser test for the Scenario Runner, with axe-core accessibility checks.
// Run: node tests/e2e/runner.e2e.js   (set SHOTS=dir to save screenshots)
const http = require('http');
const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..', '..');
const AXE = require.resolve('axe-core/axe.min.js');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png' };
const SHOTS = process.env.SHOTS;
const PREVIEW = '/runner/?preview=runner';

function serve() {
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const f = path.join(ROOT, p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.writeHead(404); return res.end('nf'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  });
  return new Promise(r => srv.listen(0, () => r(srv)));
}

const steps = [];
async function step(name, fn) {
  try { await fn(); steps.push(['ok', name]); console.log('ok   ' + name); }
  catch (e) { steps.push(['FAIL', name]); console.log('FAIL ' + name + '\n     ' + e.message); }
}

async function axe(page, label) {
  await page.addScriptTag({ path: AXE });
  const res = await page.evaluate(() => window.axe.run(document, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] }
  }));
  const v = res.violations.map(x => `${x.id} (${x.nodes.length}): ${x.nodes.slice(0, 2).map(n => n.target.join(' ')).join(', ')}`);
  assert.deepEqual(v, [], `${label}: axe violations`);
}

(async () => {
  const srv = await serve();
  const base = `http://localhost:${srv.address().port}`;
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base });
  const page = await ctx.newPage();
  const errors = [];
  const offsite = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', r => { if (!r.url().startsWith(base) && !r.url().startsWith('data:')) offsite.push(r.url()); });
  const shot = async name => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, name + '.png'), fullPage: true }); } };

  await step('flag off: the page says it is not open yet and builds nothing', async () => {
    await page.goto(base + '/runner/');
    await page.waitForSelector('#closed');
    assert.equal(await page.locator('#runner-form').count(), 0);
    await axe(page, 'closed page');
  });

  await step('preview: six scenarios, example filled, axe clean', async () => {
    await page.goto(base + PREVIEW);
    await page.waitForSelector('#runner-form');
    assert.equal(await page.locator('input[name=scenario]').count(), 6);
    assert.equal(await page.inputValue('#f-offer'), '$78,000');
    await axe(page, 'start');
    await shot('runner-01-start');
  });

  await step('switching scenario swaps the fields and keeps the address in step', async () => {
    await page.click('[data-scenario=rent]');
    await page.waitForSelector('#f-current');
    assert.equal(await page.locator('#f-offer').count(), 0);
    assert.match(page.url(), /\?preview=runner#rent$/);
  });

  await step('clearing the example and submitting names the missing fields', async () => {
    await page.click('#clear-example');
    assert.equal(await page.inputValue('#f-current'), '');
    await page.click('#runner-form button[type=submit]');
    assert.match(await page.textContent('#form-error'), /Current rent, What you want/);
    assert.equal(await page.getAttribute('#f-current', 'aria-invalid'), 'true');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'f-current');
    assert.equal(await page.locator('#prompt-out:not([hidden])').count(), 0);
    await axe(page, 'form error');
  });

  let prompt = '';
  await step('building the prompt uses your numbers, style and pushbacks, and copies', async () => {
    await page.fill('#f-current', '$1,850 a month');
    await page.fill('#f-target', 'Hold it at $1,850');
    await page.fill('#f-evidence', 'Five years, always on time <b>bold</b>');
    await page.check('input[name=style][value=evasive]');
    await page.selectOption('#pushbacks', '5');
    await page.click('#runner-form button[type=submit]');
    await page.waitForSelector('#prompt');
    prompt = await page.textContent('#prompt');
    assert.match(prompt, /landlord or property manager/);
    assert.match(prompt, /My rent is \$1,850 a month\. I want Hold it at \$1,850\./);
    assert.match(prompt, /always on time <b>bold<\/b>/, 'typed text shows as text, not markup');
    assert.match(prompt, /My walk-away is \(not stated\)/);
    assert.match(prompt, /\(Evasive\)/);
    assert.match(prompt, /at least 5 times/);
    assert.equal(await page.locator('#prompt-out b').filter({ hasText: 'bold' }).count(), 0);
    assert.equal(await page.locator('.moments li').count(), 4);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'prompt-h');
    await page.click('#copy-prompt');
    await page.waitForFunction(() => document.getElementById('sr-status').textContent === 'Copied.');
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), prompt);
    await axe(page, 'prompt built');
    await shot('runner-02-prompt');
  });

  await step('pasted grades fill the ratings; a missing one blocks the card', async () => {
    await page.fill('#paste', 'Grades:\n- **anchor**: 3/3 | clear number\nevidence: 2/3 | good\nprobe: 1/3\nhold: 3/3\ntrade: 0/3 | gave it away\nwalkaway: 2/3\nclose: 1/3');
    await page.click('#fill');
    assert.match(await page.textContent('#fill-msg'), /Filled 7 of 8/);
    assert.equal(await page.isChecked('input[name=r-anchor][value="3"]'), true);
    await page.click('#score-form button[type=submit]');
    assert.match(await page.textContent('#score-error'), /Still to rate: Warm tone, firm number\./);
    assert.equal(await page.locator('#card:not([hidden])').count(), 0);
  });

  await step('the scorecard totals the weights and points at drills, tool and scripts', async () => {
    await page.check('input[name=r-composure][value="2"]');
    await page.click('#score-form button[type=submit]');
    await page.waitForSelector('#total');
    // rent weights: anchor 15, evidence 15, probe 10, hold 15, trade 15, walkaway 10, close 10, composure 10
    // 15 + 10 + 3.3 + 15 + 0 + 6.7 + 3.3 + 6.7 = 60
    assert.equal(await page.textContent('#total'), '60');
    assert.equal(await page.textContent('#grade'), 'Getting there');
    assert.equal(await page.locator('table.rubric tbody tr').count(), 8);
    const recs = await page.locator('#recs li').allTextContents();
    assert.equal(recs.length, 2);
    assert.match(recs[0], /Traded, did not give/);
    assert.match(recs[1], /Asked what is behind their no|Locked it in/);
    assert.equal(await page.locator('#recs a[href="../gym/#/drill/trade"]').count(), 1);
    assert.equal(await page.locator('#recs a[href="../tool/#rent"]').count(), 2);
    assert.equal(await page.locator('#kit-link').count(), 0, 'no pack link while the storefront is on hold');
    assert.equal(await page.locator('#kit a[href="../gym/#/setup/heat"]').count(), 1);
    assert.equal(await page.locator('#history li').count(), 1);
    await page.click('#copy-card');
    await page.waitForFunction(() => document.getElementById('sr-status').textContent === 'Copied.');
    assert.match(await page.evaluate(() => navigator.clipboard.readText()), /Total: 60\/100 \(Getting there\)/);
    await axe(page, 'scorecard');
    await shot('runner-03-card');
  });

  await step('a second card on the same scenario shows the change from last time', async () => {
    for (const id of ['anchor', 'evidence', 'probe', 'hold', 'trade', 'walkaway', 'close', 'composure']) await page.check(`input[name=r-${id}][value="3"]`);
    await page.click('#score-form button[type=submit]');
    await page.waitForFunction(() => document.getElementById('total').textContent === '100');
    assert.match(await page.textContent('#card .score'), /Up from 60 last time/);
    assert.match(await page.textContent('#recs'), /Nothing lost/);
    assert.equal(await page.locator('#history li').count(), 2);
  });

  await step('saved cards survive a reload and can be cleared', async () => {
    await page.reload();
    await page.waitForSelector('#history');
    assert.equal(await page.locator('#history li').count(), 2);
    await page.click('#clear-history');
    assert.equal(await page.locator('#history').count(), 0);
  });

  await step('the drill link from a scorecard opens a real Gym drill', async () => {
    await page.goto(base + '/gym/#/drill/trade');
    await page.waitForSelector('h1');
    assert.doesNotMatch(await page.textContent('h1'), /Not found/);
  });

  await step('a scenario hash preselects it', async () => {
    await page.goto(base + PREVIEW + '#bill');
    await page.waitForSelector('#f-service');
    assert.equal(await page.isChecked('input[name=scenario][value=bill]'), true);
  });

  await step('dark mode is axe clean with a scorecard showing', async () => {
    const d = await browser.newContext({ colorScheme: 'dark' });
    const p = await d.newPage();
    await p.goto(base + PREVIEW + '#deadline');
    await p.click('#runner-form button[type=submit]');
    await p.waitForSelector('#score-form');
    for (const id of ['anchor', 'evidence', 'probe', 'hold', 'trade', 'walkaway', 'close', 'composure']) await p.check(`input[name=r-${id}][value="1"]`);
    await p.click('#score-form button[type=submit]');
    await p.waitForSelector('#total');
    await axe(p, 'dark scorecard');
    await d.close();
  });

  await step('blocked storage still builds and scores, with a warning', async () => {
    const c2 = await browser.newContext();
    await c2.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }); });
    const p2 = await c2.newPage();
    const errs2 = [];
    p2.on('pageerror', e => errs2.push(e.message));
    await p2.goto(base + PREVIEW);
    assert.match(await p2.textContent('.notice'), /blocking storage/);
    await p2.click('#runner-form button[type=submit]');
    await p2.waitForSelector('#score-form');
    for (const id of ['anchor', 'evidence', 'probe', 'hold', 'trade', 'walkaway', 'close', 'composure']) await p2.check(`input[name=r-${id}][value="2"]`);
    await p2.click('#score-form button[type=submit]');
    await p2.waitForSelector('#total');
    assert.deepEqual(errs2, []);
    await c2.close();
  });

  await step('phone width has no horizontal scroll and is axe clean', async () => {
    const m = await browser.newContext({ viewport: { width: 375, height: 800 } });
    const p3 = await m.newPage();
    await p3.goto(base + PREVIEW + '#offer');
    await p3.click('#runner-form button[type=submit]');
    await p3.waitForSelector('#score-form');
    for (const id of ['anchor', 'evidence', 'probe', 'hold', 'trade', 'walkaway', 'close', 'composure']) await p3.check(`input[name=r-${id}][value="0"]`);
    await p3.click('#score-form button[type=submit]');
    await p3.waitForSelector('#total');
    const over = await p3.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(over <= 0, 'overflow ' + over);
    await axe(p3, 'phone scorecard');
    if (SHOTS) await p3.screenshot({ path: path.join(SHOTS, 'runner-04-phone.png'), fullPage: true });
    await m.close();
  });

  await step('nothing is requested from another host', async () => { assert.deepEqual(offsite, []); });
  await step('no page errors', async () => { assert.deepEqual(errors.filter(e => !/favicon|404/.test(e)), []); });

  await browser.close(); srv.close();
  const failed = steps.filter(s => s[0] === 'FAIL').length;
  console.log(`\n${steps.length - failed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
