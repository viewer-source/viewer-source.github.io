// The viewer on a phone (iPhone 13 size), on the live demo: the annotation panel as a sheet at the screen's foot and
// the list above the text ending at a whole row; wider windows keep the panel as before.
// node tests/phone.js [site address]
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
const { chromium, devices } = require('playwright');
const SITE = process.argv[2] || 'https://viewer-source.github.io/';
const out = []; const ok = (c, m) => out.push((c ? 'ok   ' : 'WRONG ') + m);
(async () => {
  const b = await chromium.launch(); process.on('exit', () => { console.log(out.join('\n')); if (out.some(l => !l.startsWith('ok'))) process.exitCode = 1; });
  async function page(opts) {
    const ctx = await b.newContext(opts);
    const p = await ctx.newPage(); p.on('pageerror', e => out.push('ERR ' + e.message));
    await p.goto(await mapAddr.url(SITE), { waitUntil: 'networkidle' }); await settle(p, 2500); return p; }
  const p = await page({ ...devices['iPhone 13'] });
  const H = p.viewportSize().height;
  const cut = () => p.evaluate(() => { const l = document.getElementById('m2-list'), lb = l.getBoundingClientRect();
    return Array.from(l.querySelectorAll('button')).filter(c => { const r = c.getBoundingClientRect(); return r.height && r.top < lb.bottom - 1 && r.bottom > lb.bottom + 1; }).map(c => c.textContent.trim()); });
  let c0 = await cut(); ok(!c0.length, 'list: no row cut at its foot' + (c0.length ? ' (' + c0.join(', ') + ')' : ''));
  await p.locator('#m2-list .m2-group .m2-gx').first().tap(); await settle(p, 400); c0 = await cut();
  await p.locator('#m2-list .m2-group .m2-gx').first().tap(); await settle(p, 400); c0 = c0.concat(await cut());
  ok(!c0.length, 'list: none cut with a group closed and opened again');
  const cdp0 = await p.context().newCDPSession(p);
  const pinY = () => p.evaluate(() => { const c = document.querySelector('#m2-view circle'); if (!c) return null; const r = c.getBoundingClientRect(); return r.width ? r.bottom : null; });
  const tdrag = async (x, y, dy) => { const ev = (type, yy) => cdp0.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: x - 40, y: yy, id: 0 }, { x: x + 40, y: yy, id: 1 }] });   // two fingers move the map on a phone (one scrolls the page)
    await ev('touchStart', y); for (let k = 1; k <= 8; k++) await ev('touchMove', y + dy * k / 8); await ev('touchEnd', y + dy); await settle(p, 400); };
  await p.fill('#m2-search', 'cAMP'); await settle(p, 1200);
  await p.locator('#m2-list button:not(.m2-group)').first().tap(); await settle(p, 1500);
  await p.evaluate(() => scrollTo(0, 0)); await settle(p, 300);
  const v0 = await p.locator('#m2-view').boundingBox(); const cx = v0.x + v0.width / 2, cy = v0.y + v0.height / 2;
  { const ss = await p.evaluate(() => document.querySelector('.m2-info').getBoundingClientRect().top); const py = await pinY(); ok(py != null && py < ss - 8, 'search result: the element above the sheet (' + Math.round(py) + ' < ' + Math.round(ss) + ')'); }
  await p.locator('.m2-sheet .m2-info-close').tap(); await settle(p, 400);
  await tdrag(cx, cy, 190); await settle(p, 700);   // the map panned down: what was at the middle now sits low, under where the sheet comes
  const t = { name: 'pin', x: cx, y: cy + 190 };
  await p.touchscreen.tap(t.x, t.y); await settle(p, 800);
  const st = () => p.evaluate(() => { const i = document.querySelector('.m2-info'), r = i.getBoundingClientRect(), h = i.querySelector('.m2-info-head');
    return { sheet: i.classList.contains('m2-sheet'), n: i.childNodes.length, top: r.top, h: r.height, bottom: r.bottom, head: h ? h.getBoundingClientRect().top : null, title: h ? h.textContent : '', sh: i.scrollHeight }; });
  let s = await st(); console.log(t.name, JSON.stringify(s));
  ok(s.sheet && s.n, 'tap opens the sheet: ' + s.title);
  ok(Math.abs(s.bottom - H) < 2 && Math.abs(s.h - H * 0.4) < 3, 'at the foot, 40% tall (' + Math.round(s.h) + ' of ' + H + ')');
  const lab = await pinY();
  ok(lab != null && lab < s.top - 8, 'the tapped element (its pin) above the sheet (' + Math.round(lab) + ' < ' + Math.round(s.top) + ')');
  await p.evaluate(() => scrollTo(0, 500)); await settle(p, 300);
  s = await st(); ok(Math.abs(s.bottom - H) < 2 && s.head >= s.top - 1, 'page scrolled 500: sheet and its head still in view');
  // scroll inside the sheet: the head stays, the page does not move
  const y0 = await p.evaluate(() => scrollY);
  await p.evaluate(() => { const i = document.querySelector('.m2-info'); i.scrollTop = 200; }); await settle(p, 200);
  s = await st(); ok(Math.abs(s.head - s.top) < 2, 'inside scrolled: the head stays at the top (' + Math.round(s.head - s.top) + ')');
  ok(await p.evaluate(() => scrollY) === y0, 'inside scrolled: the page did not move');
  // drag the head up and down
  const drag = async (dy) => { const h = await p.locator('.m2-sheet .m2-info-head').boundingBox(); const x = h.x + 40, y = h.y + 10;
    const cdp = await p.context().newCDPSession(p);
    const ev = (type, yy) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: yy }] });
    await ev('touchStart', y); for (let k = 1; k <= 8; k++) await ev('touchMove', y + dy * k / 8); await ev('touchEnd', y + dy); await settle(p, 300); };
  await drag(-150); s = await st(); ok(s.h > H * 0.4 + 120, 'head dragged up 150: taller (' + Math.round(s.h) + ')');
  await drag(100); s = await st(); ok(s.n && s.h < H * 0.4 + 120 && s.h > H * 0.4, 'dragged down 100: shorter, still open (' + Math.round(s.h) + ')');
  await p.evaluate(() => scrollTo(0, 0)); await settle(p, 200);
  const t2 = await p.evaluate(() => { const c = document.querySelector('#m2-view circle'), r = c.getBoundingClientRect(); const pth = c.parentNode.querySelector('path'), q = pth ? pth.getBoundingClientRect() : r; return { x: r.x + r.width / 2, y: q.bottom + 3 }; });
  await drag(H); s = await st(); ok(!s.n, 'dragged to the foot: closed');
  await settle(p, 700); await p.touchscreen.tap(t2.x, t2.y); await settle(p, 800);
  s = await st(); ok(s.n && Math.abs(s.h - H * 0.4) < 3, 'opened again at 40% (' + Math.round(s.h) + ')');
  await p.locator('.m2-sheet .m2-info-close').tap(); await settle(p, 300);
  s = await st(); ok(!s.n, 'the cross closes it');
  // wide window: no sheet
  const w = await page({ viewport: { width: 1400, height: 900 } });
  const wb = await w.locator('#m2-view').boundingBox(); const wt = { x: wb.x + wb.width / 2, y: wb.y + wb.height / 2 };
  if (!(await w.locator('#m2-search').isVisible())) await w.locator('[data-win="search"]:visible').first().click();
  await w.fill('#m2-search', 'cAMP'); await settle(w, 1200); await w.locator('#m2-list button:not(.m2-group)').first().click(); await settle(w, 1500);
  const ws = await w.evaluate(() => { const i = document.querySelector('.m2-info'); return { sheet: i.classList.contains('m2-sheet'), n: i.childNodes.length, pos: getComputedStyle(i).position }; });
  ok(ws.n && !ws.sheet && ws.pos !== 'fixed', 'wide window: the panel as before (' + ws.pos + ')');
  // tablet width 1000: the over panel as before, no sheet
  const m = await page({ viewport: { width: 1000, height: 800 } });
  const mb = await m.locator('#m2-view').boundingBox(); const mt = { x: mb.x + mb.width / 2, y: mb.y + mb.height / 2 };
  if (!(await m.locator('#m2-search').isVisible())) await m.locator('[data-win="search"]:visible').first().click();
  await m.fill('#m2-search', 'cAMP'); await settle(m, 1200); await m.locator('#m2-list button:not(.m2-group)').first().click(); await settle(m, 1500);
  const ms = await m.evaluate(() => { const i = document.querySelector('.m2-info'); return { sheet: i.classList.contains('m2-sheet'), n: i.childNodes.length, over: i.classList.contains('m2-over'), pos: getComputedStyle(i).position }; });
  ok(ms.n && !ms.sheet && ms.pos === 'absolute', '1000 px: the panel over the map as before, no sheet (' + ms.pos + ')');
  await b.close(); })();
