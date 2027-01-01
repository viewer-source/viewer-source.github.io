// No Source switch: a map opens as its own file, always. A GraphML map that also has an SBGN-ML
// version shows no Source row in Settings, S changes nothing (the same picture, nothing kept in the browser), a key
// a browser kept from before (atlas-map-source) is let go and draws nothing from the SBGN-ML, and Gestures and keys
// has no S line.
//   node tests/source-key.js [base address] [--local]
var mapAddr = require('./lib/map-id.js'), settle = require('./lib/settle.js'), hunks = require('./lib/page-hunks.js');
var { chromium } = require('playwright'), path = require('path');
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
(async function () {
  var bad = 0, errs = [], ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage();
  page.on('pageerror', function (e) { errs.push(e.message); });
  if (local) {
    var hs = hunks(here, process.env.REV), root = base.split('#')[0];
    await ctx.route(function (u) { return u.href.split('#')[0].split('?')[0] === root; }, async function (r) {
      var res = await r.fetch(), t = await res.text();
      hs.forEach(function (h) { if (t.indexOf(h[0]) >= 0) t = t.replace(h[0], function () { return h[1]; }); });
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
  }
  var st = function () { return page.evaluate(function () {
    var row = document.querySelector('.m2-set-source, #m2-set-source'), img = document.getElementById('m2-img');
    return { row: !!row, kept: localStorage.getItem('atlas-map-source'), pic: img ? (img.getAttribute('src') || (img.querySelector('image') || { getAttribute: function () { return ''; } }).getAttribute('href') || img.outerHTML.length) : '' };
  }); };
  await page.addInitScript(function () { if (!sessionStorage.getItem('sk-once')) { sessionStorage.setItem('sk-once', '1'); localStorage.setItem('atlas-map-source', 'sbgn'); } });   // a browser that had SBGN-ML chosen
  await page.goto(await mapAddr.url(base + '#test-glycolysis-graphml'), { waitUntil: 'load' });
  await page.waitForSelector('#m2-img', { state: 'attached', timeout: 30000 }); await settle(page, 2000);
  await page.mouse.click(700, 500); await settle(page, 300);
  var s0 = await st(); await page.keyboard.press('s'); await settle(page, 2500); var s1 = await st();
  ok('a GraphML map with an SBGN-ML version: no Source row in Settings', !s0.row && !s1.row, JSON.stringify(s0));
  ok('the key kept from before is let go', s0.kept === null, JSON.stringify(s0));
  ok('drawn from its own file, not the SBGN-ML drawing', !/-sbgnml\.svg/.test(String(s0.pic)), JSON.stringify(s0));
  ok('S changes nothing: the same picture, nothing kept', String(s0.pic) === String(s1.pic) && s1.kept === null, JSON.stringify([s0, s1]));
  await page.keyboard.press('?'); await settle(page, 600);
  var line = await page.evaluate(function () { var t = document.getElementById('m2-tips'); if (!t) return null; var r = [].filter.call(t.querySelectorAll('tr'), function (x) { return /^\s*S\s*$/.test((x.cells[0] || {}).textContent || ''); })[0]; return r ? r.textContent : ''; });
  ok('Gestures and keys shown, with no S line', line === '', String(line));
  ok('no script error', !errs.length, errs.join(' | '));
  console.log(bad ? bad + ' wrong' : 'all ok');
  await b.close(); process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('WRONG ' + e.message); process.exit(1); });
