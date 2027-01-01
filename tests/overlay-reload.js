// Overlays across a reload and a close (book #/viewer/overlays-panel-1, section 4): with a dataset ticked and the Overlays
// panel open, a reload opens the panel again with the same tick and the map coloured; closing the panel (its cross; the rail button keeps it open)
// draws the map plain and keeps the tick; opening it brings the colours back; a reload with the panel closed shows
// the map plain, and opening the panel colours it. A ratio file is drawn as given: its legend has 0 in its middle, its p column a dataset of its own (no value type, no significance).
//   node tests/overlay-reload.js [base] [--local]   (--local: the working tree's overlay/ and its changes to
//   _includes/atlas-app.html since REV, default origin/main, put into the live page)
var mapAddr = require('./lib/map-id.js'), settle = require('./lib/settle.js'), ovAdd = require('./lib/ov-add.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0, here = path.join(__dirname, '..');
var base = args.filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/';
var MAP = 'inos-pathway', DATA = path.join(here, 'overlay', 'test-data', 'inos', 'artificial-1-lps-ifng-fold-change.tsv');
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1500, height: 950 } }), page = await ctx.newPage(), bad = 0, errs = [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  page.on('pageerror', function (e) { errs.push(e.message); });
  if (local) {
    await ctx.route(/\/overlay\/[a-z]+\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(path.join(here, 'overlay', new URL(r.request().url()).pathname.split('/').pop()), 'utf8') }); });
    var hunks = require('./lib/page-hunks.js')(here, process.env.REV || 'origin/main');
    if (hunks.length) await ctx.route(function (u) { return u.origin + u.pathname === base.replace(/\/$/, '') + '/'; }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) ok('the working tree\'s page changes applied', false, miss + ' of ' + hunks.length);
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
  }
  var url = await mapAddr.url(base + '#' + MAP);
  var load = async function (fresh) {
    if (fresh) await page.goto('about:blank');
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForFunction(function () { return /\.svg|^blob:/.test(document.getElementById('m2-img').src || ''); }, null, { timeout: 30000 });
    await settle(page, 3500);
  };
  var state = function () { return page.evaluate(function () {
    return fetch(document.getElementById('m2-img').src).then(function (r) { return r.text(); }).then(function (t) {
      return { panel: !!document.querySelector('#m2-info .m2-ov-head'), ticked: document.querySelectorAll('#m2-info .m2-ov-set input:checked').length,
        coloured: /data-ov="on"/.test(t), pressed: (document.querySelector('#m2-rail .m2-ri[data-win="plug"]') || {}).getAttribute('aria-pressed') };
    });
  }); };
  // the state awaited up to 8 s: the picture changes once it is drawn again, which reads the map's picture anew (at once
  // from the browser's cache; a route in the test turns the cache off, so it waits for the network)
  var until = async function (want) { var t0 = Date.now(), s; for (s = await state(); !want(s) && Date.now() - t0 < 8000; s = await state()) await settle(page, 200); return s; };
  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { Object.keys(localStorage).filter(function (k) { return /^atlas-overlays/.test(k); }).forEach(function (k) { localStorage.removeItem(k); }); localStorage.setItem('atlas-list-width:' + location.pathname, '440'); });
  await load(true);
  await page.click('#m2-rail .m2-ri[data-win="plug"]'); await page.waitForSelector('#m2-info .m2-ov-head', { timeout: 30000 });
  await page.setInputFiles('#m2-info .m2-ov-file', DATA);
  await page.waitForFunction(function () { return /^blob:/.test(document.getElementById('m2-img').src); }, null, { timeout: 30000 }); await settle(page, 1500);
  var s = await state();
  ok('ticked, panel open: the map coloured', s.panel && s.ticked === 1 && s.coloured, JSON.stringify(s));
  console.log('-- a reload with the panel open');
  await load(true); s = await state();
  ok('the panel open again, the same tick, the map coloured', s.panel && s.ticked === 1 && s.coloured && s.pressed === 'true', JSON.stringify(s));
  console.log('-- the panel closed');
  await page.click('#m2-rail .m2-ri[data-win="plug"]'); await settle(page, 2500); s = await until(function (s) { return !s.coloured; });   // closed by its icon (no cross in its head: book viewer/interface-recipe-5)
  ok('closed: the map plain', !s.panel && !s.coloured, JSON.stringify(s));
  await page.click('#m2-rail .m2-ri[data-win="plug"]'); await page.waitForSelector('#m2-info .m2-ov-head', { timeout: 30000 }); await settle(page, 2500); s = await until(function (s) { return s.coloured; });
  ok('opened again: the same tick, the colours back', s.panel && s.ticked === 1 && s.coloured, JSON.stringify(s));
  await page.click('#m2-rail .m2-ri[data-win="plug"]');
  s = await until(function (s) { return !s.coloured; });
  ok('closed again: the map plain', !s.panel && !s.coloured, JSON.stringify(s));
  console.log('-- a reload with the panel closed');
  await load(true); s = await state();
  ok('the panel closed, the map plain', !s.panel && !s.coloured, JSON.stringify(s));
  await page.click('#m2-rail .m2-ri[data-win="plug"]'); await page.waitForSelector('#m2-info .m2-ov-head', { timeout: 30000 }); await settle(page, 3000); s = await until(function (s) { return s.coloured; });
  ok('opened: the tick kept, the map coloured', s.panel && s.ticked === 1 && s.coloured, JSON.stringify(s));
  console.log('-- a ratio file, drawn as given');
  await ovAdd(page);
  await page.setInputFiles('#m2-info .m2-ov-file', path.join(here, 'overlay', 'test-data', 'inos', 'artificial-5-knockout-ratio-pvalue.csv'));
  await page.waitForSelector('#m2-info .m2-ov-set[data-file="artificial-5-knockout-ratio-pvalue.csv"]', { timeout: 30000 }); await settle(page, 1500);
  await page.click('#m2-info .m2-ov-set[data-file="artificial-5-knockout-ratio-pvalue.csv"] .m2-ov-more'); await settle(page, 600);
  var ends = await page.$$eval('#m2-info .m2-ov-set[data-file="artificial-5-knockout-ratio-pvalue.csv"] .m2-ov-ends span', function (l) { return l.map(function (x) { return x.textContent; }); });
  ok('ratios as given: the middle of the colours is 0, the ends the largest value either side (' + ends.join(' ') + ')', ends.length === 3 && ends[1] === '0' && ends[0] === '\u2212' + ends[2]);
  ok('its p column a dataset of its own', !!(await page.$('#m2-info .m2-ov-set[data-file="artificial-5-knockout-ratio-pvalue.csv"][data-set="1"]')));
  await page.click('#m2-info .m2-ov-set[data-file="artificial-5-knockout-ratio-pvalue.csv"] .m2-ov-remove'); await settle(page, 800);
  await page.click('#m2-info .m2-ov-more').catch(function () {}); await settle(page, 300); await page.click('#m2-info .m2-ov-remove').catch(function () {}); await settle(page, 800);
  ok('no page errors', !errs.length, errs.slice(0, 2).join(' | '));
  console.log(bad ? bad + ' WRONG' : 'all ok');
  await b.close(); process.exit(bad ? 1 : 0);
})();
