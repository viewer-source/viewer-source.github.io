// The zoom row's Fit button names where a click takes the map, as a button does, in words read as a size: "Fit" (the
// whole map in view) or "100%" (the reading size, what the % beside it shows there). After zooming or panning it names
// the view a click returns to; from that view, the other one. A map whose whole fits at reading size has one view: the
// button says Fit, greyed while the map is there, and 0 does nothing; zoomed, it brings the whole map back. Gestures and
// keys names the button by the same words.
//   node tests/fit-button.js [base address] [--local]   (--local: the working tree's page changes)
var mapAddr = require('./lib/map-id.js'), settle = require('./lib/settle.js'), hunks = require('./lib/page-hunks.js');
var { chromium } = require('playwright'), path = require('path');
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
var bad = 0, errs = [], ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
async function open(b, vp, map, view) {
  var ctx = await b.newContext({ viewport: vp }), page = await ctx.newPage();
  page.on('pageerror', function (e) { errs.push(e.message); });
  await ctx.addInitScript(function (v) { if (!sessionStorage.getItem('fb-set')) { sessionStorage.setItem('fb-set', '1'); localStorage.setItem('atlas-view', v); } }, view);
  if (local) {
    var hs = hunks(here, process.env.REV), root = base.split('#')[0];
    await ctx.route(function (u) { return u.href.split('#')[0].split('?')[0] === root; }, async function (r) {
      var res = await r.fetch(), t = await res.text();
      hs.forEach(function (h) { if (t.indexOf(h[0]) >= 0) t = t.replace(h[0], function () { return h[1]; }); });
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
  }
  await page.goto(await mapAddr.url(base + '#' + map), { waitUntil: 'load' });
  await page.waitForSelector('#m2-img', { state: 'attached', timeout: 30000 }); await settle(page, 2000);
  return page;
}
var state = function (page) { return page.evaluate(function () {
  var b = document.getElementById('m2-mode'), i = document.getElementById('m2-img').getBoundingClientRect();
  return { label: b.textContent, title: b.title, off: b.disabled, zoom: document.getElementById('m2-zoom').textContent, top: Math.round(i.top), h: Math.round(i.height) };
}); };
(async function () {
  var b = await chromium.launch();
  // a map larger than the window at reading size: two views
  var p = await open(b, { width: 900, height: 520 }, 'glycolysis', 'fit'), s = await state(p);
  ok('large map, whole map shown: under 100%', parseInt(s.zoom) < 100, s.zoom);
  ok('the button names the other view, 100%, and is not greyed', s.label === '100%' && !s.off, JSON.stringify(s));
  ok('its hover says reading size and the key 0', /reading size/i.test(s.title) && /\(0\)/.test(s.title), s.title);
  await p.click('#m2-mode'); await settle(p, 500); s = await state(p);
  ok('a click: reading size, 100%, and the button says Fit', s.zoom === '100%' && s.label === 'Fit', JSON.stringify(s));
  ok('its hover says the whole map and the key 0', /whole map/i.test(s.title) && /\(0\)/.test(s.title), s.title);
  await p.click('#m2-in'); await settle(p, 400); s = await state(p);
  ok('zoomed in at reading size: the button says 100%, the view a click returns to', s.label === '100%' && s.zoom !== '100%', JSON.stringify(s));
  await p.keyboard.press('0'); await settle(p, 400); s = await state(p);
  ok('0: back to 100%, the button says Fit', s.zoom === '100%' && s.label === 'Fit', JSON.stringify(s));
  await p.keyboard.press('0'); await settle(p, 400); s = await state(p);
  ok('0 again: the whole map, the button says 100%', parseInt(s.zoom) < 100 && s.label === '100%', JSON.stringify(s));
  await p.context().close();
  // the same map in a large window: it fits whole at reading size, one view
  p = await open(b, { width: 1600, height: 1000 }, 'glycolysis', 'fit'); s = await state(p);
  ok('map whole at reading size: 100%, the button says Fit and is greyed', s.zoom === '100%' && s.label === 'Fit' && s.off, JSON.stringify(s));
  var t0 = s.top; await p.keyboard.press('0'); await settle(p, 400); s = await state(p);
  ok('0 there: nothing moves', s.top === t0 && s.zoom === '100%', JSON.stringify(s));
  await p.click('#m2-in'); await settle(p, 400); s = await state(p);
  ok('zoomed in: the button says Fit, not greyed', s.label === 'Fit' && !s.off, JSON.stringify(s));
  await p.click('#m2-mode'); await settle(p, 400); s = await state(p);
  ok('a click: the whole map again at 100%, greyed', s.zoom === '100%' && s.off, JSON.stringify(s));
  await p.context().close();
  // reading size kept as the mode: a small map opens at its top, the button greyed there too
  p = await open(b, { width: 1600, height: 1000 }, 'glycolysis', 'read'); s = await state(p);
  ok('read mode, a map whole at reading size: the button greyed, Fit', s.label === 'Fit' && s.off, JSON.stringify(s));
  // Gestures and keys names the button by its words
  await p.keyboard.press('?'); await settle(p, 500);
  var row = await p.evaluate(function () { var t = document.getElementById('m2-tips'); return t ? t.textContent : ''; });
  ok('Gestures and keys: "0, or Fit and 100%"', /0, or Fit and 100%/.test(row) && !/Fit and Read/.test(row));
  ok('no script error', !errs.length, errs.join(' | '));
  console.log(bad ? bad + ' wrong' : 'all ok');
  await b.close(); process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('WRONG ' + e.message); process.exit(1); });
