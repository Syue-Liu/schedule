/* Mobile smoke test of the actual garden. Only the in-memory flora fixture
 * is used. No user sessions, remote saves, or game source overrides.
 */
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const port = 18796;
const origin = 'http://127.0.0.1:' + port;
const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'],
  { cwd: root, stdio: 'ignore' });
const errors = [];
let browser;

async function checkGarden(fail) {
  const page = await browser.newPage({ isMobile: true, hasTouch: true,
    viewport: { width: 390, height: 844 }, ignoreHTTPSErrors: true });
  const fallback = fail && page.waitForEvent('console', {
    predicate: msg => msg.type() === 'warning' && msg.text().includes('花園人物使用輕量版'),
    timeout: 90000
  });
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', msg => {
    if (msg.text().includes('人物模型套用失敗')) errors.push(msg.text());
  });
  await page.addInitScript(() => {
    localStorage.setItem('catMe', 'syue');
    localStorage.setItem('gardenQ', '2');
  });
  let release;
  const delay = new Promise(resolve => { release = resolve; });
  await page.route('**/*', async route => {
    const url = route.request().url();
    if (url.includes('/garden-characters.glb')) {
      if (fail) return route.fulfill({ status: 503, body: '' });
      await delay;
    }
    if (url.startsWith(origin + '/') || url.startsWith('https://cdn.jsdelivr.net/npm/three@')) {
      return route.continue();
    }
    if (url.includes('api.open-meteo.com')) {
      return route.fulfill({ json: { current: { weather_code: 0 } }, headers: { 'Access-Control-Allow-Origin': '*' } });
    }
    return route.fulfill({ body: '', contentType: url.includes('fonts') ? 'text/css' : 'application/javascript' });
  });
  await page.goto(origin + '/games/garden.html?preview=flora&time=day', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.g3 && Garden3D.poses().length === 2, null, { timeout: 90000 });
  assert.deepEqual(await page.evaluate(() => {
    Garden3D.hold(true);
    D.outfit = { syue: 'puffer', ling: 'floral' };
    D.look = { syue: { hair: 'curly', face: 'laugh' }, ling: { hair: 'pony', hat: 'crown', face: 'wink' } };
    paintPlots();
    return Garden3D.poses().map(p => p.model);
  }), ['basic', 'basic']);
  release();
  if (fail) {
    await fallback;
    assert.deepEqual(await page.evaluate(() => Garden3D.poses().map(p => p.model)), ['basic', 'basic']);
  } else {
    await page.waitForFunction(() => Garden3D.poses().every(p => p.model === 'clay'), null, { timeout: 60000 });
  }
  const result = await page.evaluate(() => {
    const saved = [Garden3D.lookOf('syue').hair, Garden3D.personInfo('syue').outfit,
      Garden3D.lookOf('ling').hair, Garden3D.hatOf('ling').sel, Garden3D.lookOf('ling').sel];
    Garden3D.peekHair('ling');
    Garden3D.peekHair(null);
    D.outfit = {};
    D.look = {};
    paintPlots();
    const defaults = [Garden3D.lookOf('ling').hair, Garden3D.hatOf('ling').outfitHat,
      Garden3D.personInfo('syue').outfit, Garden3D.personInfo('ling').outfit];
    const stop = Garden3D.personCmd('ling', 'stop');
    const water = Garden3D.personCmd('syue', 'water');
    return { saved, defaults, stop, water, target: Garden3D.personInfo('syue').d, drawn: Garden3D.power().drawn };
  });
  assert.deepEqual(result.saved, ['curly', 'puffer', 'pony', 'crown', 'wink']);
  assert.deepEqual(result.defaults, ['default', false, 'daily', 'daily']);
  assert.equal(result.stop, 'ok');
  assert.equal(result.water, 'ok');
  assert.equal(result.target, 'water');
  await page.waitForFunction(count => Garden3D.power().drawn > count, result.drawn);
  await page.close();
  console.log(fail ? 'Garden fallback passed' : 'Garden model swap and saved looks passed');
}

(async () => {
  await new Promise((resolve, reject) => { server.once('error', reject); setTimeout(resolve, 500); });
  browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || '/usr/bin/chromium',
    args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  await checkGarden(false);
  await checkGarden(true);
  assert.deepEqual(errors, []);
})().catch(error => {
  console.error(error, errors);
  process.exitCode = 1;
}).finally(async () => {
  if (browser) await browser.close();
  server.kill();
});
