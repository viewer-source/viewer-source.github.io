// S, outside editing, flips Settings' Source (the map's own file or its SBGN-ML) on a map that has both: a GraphML or
// CellDesigner map with an SBGN-ML version; the map drawn from the other file, Source's row shown and set. On a map
// that is SBGN-ML itself there is nothing to flip: the row hidden and S changes nothing, as designed. Gestures and keys
// says so in its S line, so a press that changes nothing is not read as a fault.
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
    var row = document.querySelector('.m2-set-source'), on = document.querySelector('#m2-set-source button.m2-on'), img = document.getElementById('m2-img');
    return { row: !!row && row.style.display !== 'none', source: on ? on.dataset.source : null, pic: img ? (img.getAttribute('src') || (img.querySelector('image') || { getAttribute: function () { return ''; } }).getAttribute('href') || img.outerHTML.length) : '' };
  }); };
  await page.goto(await mapAddr.url(base + '#test-glycolysis-graphml'), { waitUntil: 'load' });
  await page.waitForSelector('#m2-img', { state: 'attached', timeout: 30000 }); await settle(page, 2000);
  await page.mouse.click(700, 500); await settle(page, 300);
  var s0 = await st(); await page.keyboard.press('s'); await settle(page, 2500); var s1 = await st();
  ok('a GraphML map with an SBGN-ML version: Source shown in Settings', s0.row, JSON.stringify(s0));
  ok('S flips Source and the map is drawn from the other file', s0.source !== s1.source && s1.source && String(s0.pic) !== String(s1.pic), JSON.stringify([s0, s1]));
  await page.keyboard.press('s'); await settle(page, 2500); var s2 = await st();
  ok('S again: back to the map\u2019s file', s2.source === s0.source, JSON.stringify(s2));
  await page.goto(await mapAddr.url(base + '#insulin-signalling-lines-2'), { waitUntil: 'load' }); await settle(page, 2500);
  await page.mouse.click(700, 500); await settle(page, 300);
  var t0 = await st(); await page.keyboard.press('s'); await settle(page, 1500); var t1 = await st();
  ok('an SBGN-ML map: no Source row, S changes nothing', !t0.row && !t1.row && String(t0.pic) === String(t1.pic), JSON.stringify([t0, t1]));
  await page.keyboard.press('?'); await settle(page, 600);
  var line = await page.evaluate(function () { var t = document.getElementById('m2-tips'); if (!t) return ''; var r = [].filter.call(t.querySelectorAll('tr'), function (x) { return /^\s*S\s*$/.test((x.cells[0] || {}).textContent || ''); })[0]; return r ? r.textContent : ''; });
  ok('Gestures and keys: the S line says it is for a map that also has an SBGN-ML version', /also has an SBGN-ML/i.test(line), line);
  ok('no script error', !errs.length, errs.join(' | '));
  console.log(bad ? bad + ' wrong' : 'all ok');
  await b.close(); process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('WRONG ' + e.message); process.exit(1); });
