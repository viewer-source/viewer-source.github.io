// Touch on a phone (iPhone 13, one column): one finger on the map scrolls the page and leaves the map still, with a short
// hint over the map; two fingers move the map and a pinch zooms it, the page still. After the swipe the download row and
// the list are in reach. A wide touch screen (one finger moves the map, as before) and a desktop mouse drag are unchanged.
//   node tests/phone-gestures.js [site address] [--local]
// --local: the viewer of the working tree routed into the live page (tests/lib/page-hunks.js; LOCAL_REV=<commit> for changes
// already committed, against that commit)
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var path = require('path');
const { chromium, devices } = require('playwright');
const args = process.argv.slice(2), local = args.indexOf('--local') >= 0;
const SITE = args.filter(a => a[0] !== '-')[0] || 'https://viewer-source.github.io/#test-glycolysis-sbgn';
let bad = 0;
const ok = (c, m, more) => { if (!c) bad++; console.log((c ? 'ok    ' : 'WRONG ') + m + (more && !c ? '  ' + more : '')); };
(async () => {
  const b = await chromium.launch(), errs = [];
  const hunks = local ? require('./lib/page-hunks.js')(path.join(__dirname, '..'), process.env.LOCAL_REV) : [];
  const url = await mapAddr.url(SITE);
  async function open(opts) {
    const ctx = await b.newContext(opts), p = await ctx.newPage();
    p.on('pageerror', e => errs.push(e.message));
    if (local) await p.route(u => u.href.split('#')[0] === url.split('#')[0], async r => {
      const res = await r.fetch(); let t = await res.text(), miss = 0;
      hunks.forEach(h => { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], () => h[1]); });
      if (miss) console.log('WRONG the viewer\'s changes did not apply to the page (' + miss + ' of ' + hunks.length + ')');
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
    await p.goto(url, { waitUntil: 'load' });
    await p.waitForFunction(() => { const i = document.getElementById('m2-img'); return i && i.style.width; }, null, { timeout: 30000 });
    await settle(p, 2500);
    return p;
  }
  const tf = p => p.$eval('#m2-img', i => i.style.transform + ' ' + i.style.width);
  const touch = async (p, starts, ends, steps) => {   // fingers from starts to ends ([[x, y], ...]), all down at once
    const cdp = await p.context().newCDPSession(p), n = steps || 10;
    const at = k => starts.map((s, i) => ({ x: s[0] + (ends[i][0] - s[0]) * k / n, y: s[1] + (ends[i][1] - s[1]) * k / n, id: i }));
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) });
    for (let k = 1; k <= n; k++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(k) }); await p.waitForTimeout(16); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const hint = p => p.evaluate(() => { const h = document.getElementById('m2-coop'); return !!h && getComputedStyle(h).opacity > 0.5 && h.offsetWidth > 0 ? h.textContent : ''; });

  // the phone
  const p = await open({ ...devices['iPhone 13'] });
  const H = p.viewportSize().height;
  await p.evaluate(() => scrollTo(0, 0)); await settle(p, 300);
  let v = await p.locator('#m2-view').boundingBox();
  const cx = v.x + v.width / 2, cy = v.y + Math.min(v.height, H - v.y) / 2;
  let t0 = await tf(p);
  await touch(p, [[cx, cy + 120]], [[cx, cy - 120]]);
  const h1 = await hint(p);
  await settle(p, 900);
  let y1 = await p.evaluate(() => scrollY), t1 = await tf(p);
  ok(y1 > 100, 'one finger up on the map: the page scrolls (' + Math.round(y1) + ' px)');
  ok(t1 === t0, 'one finger up on the map: the map stays', t0 + ' -> ' + t1);
  ok(!!h1, 'one finger on the map: the hint shows (' + h1 + ')');
  await p.waitForTimeout(2500);
  ok(!(await hint(p)), 'the hint goes after a moment');
  for (let k = 0; k < 4; k++) {   // swipe on until the list is in sight, from wherever the finger lands (the map or below it)
    if (await p.evaluate(() => document.getElementById('m2-list').getBoundingClientRect().top < innerHeight - 60)) break;
    await touch(p, [[cx, H - 120]], [[cx, 120]]); await settle(p, 700);
  }
  const reach = await p.evaluate(() => { const d = document.getElementById('m2-downloads').getBoundingClientRect(), l = document.getElementById('m2-list').getBoundingClientRect();
    return { dl: d.height > 0 && d.top < innerHeight && d.bottom > 0, list: l.height > 0 && l.top < innerHeight - 60 }; });
  ok(reach.dl, 'after the swipes: the download row is reached');
  ok(reach.list, 'after the swipes: the list is reached');
  await p.evaluate(() => scrollTo(0, 0)); await settle(p, 400);
  t0 = await tf(p); let y0 = await p.evaluate(() => scrollY);
  await touch(p, [[cx - 60, cy - 40], [cx + 60, cy - 40]], [[cx - 60, cy + 80], [cx + 60, cy + 80]]); await settle(p, 500);
  t1 = await tf(p); y1 = await p.evaluate(() => scrollY);
  ok(t1 !== t0, 'two fingers: the map moves', t0 + ' -> ' + t1);
  ok(Math.abs(y1 - y0) < 2, 'two fingers: the page stays (' + y0 + ' -> ' + y1 + ')');
  const w0 = parseFloat(await p.$eval('#m2-img', i => i.style.width));
  await touch(p, [[cx - 30, cy], [cx + 30, cy]], [[cx - 110, cy], [cx + 110, cy]]); await settle(p, 500);
  const w1 = parseFloat(await p.$eval('#m2-img', i => i.style.width));
  ok(w1 > w0 * 1.5, 'a pinch zooms in (' + Math.round(w0) + ' -> ' + Math.round(w1) + ' px wide)');
  ok(Math.abs((await p.evaluate(() => scrollY)) - y0) < 2, 'a pinch: the page stays');

  // a wide touch screen (two columns): one finger still moves the map
  const t = await open({ viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true });
  v = await t.locator('#m2-view').boundingBox();
  t0 = await tf(t);
  await touch(t, [[v.x + v.width / 2, v.y + v.height / 2]], [[v.x + v.width / 2 + 120, v.y + v.height / 2 + 90]]); await settle(t, 500);
  ok((await tf(t)) !== t0, 'wide touch screen: one finger moves the map');
  ok(!(await hint(t)), 'wide touch screen: no hint');

  // the desktop: a mouse drag moves the map as before
  const d = await open({ viewport: { width: 1400, height: 900 } });
  v = await d.locator('#m2-view').boundingBox();
  t0 = await tf(d);
  await d.mouse.move(v.x + v.width / 2 - 100, v.y + v.height / 2); await d.mouse.down(); await d.mouse.move(v.x + v.width / 2 + 100, v.y + v.height / 2 + 60, { steps: 10 }); await d.mouse.up(); await settle(d, 400);
  ok((await tf(d)) !== t0, 'desktop: a mouse drag moves the map');
  ok(!(await hint(d)), 'desktop: no hint');

  ok(!errs.length, 'no page errors', errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exitCode = bad ? 1 : 0;
})();
