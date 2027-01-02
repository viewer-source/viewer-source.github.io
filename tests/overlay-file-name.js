// Overlays: a data file's name reads whole in its group's row (wrapped onto a second line where the row is too
// narrow, never cut with an ellipsis), at the right panel's usual width (230 px) and at its floor (200 px); the row's
// count, chevron and ··· stay on its first line, inside the panel. The file: 13 rows, its name 29 characters
// (enos-expression-day3-day7.csv, as the release review's journey C03). On the eNOS CellDesigner map of the test set.
//   node tests/overlay-file-name.js [base address] [viewer folder: its page's changes and overlay/ served in place of the site's]
require('./lib/show-hidden.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), os = require('os');
var settle = require('./lib/settle.js'), OM = require('./lib/open-map.js'), hunks = require('./lib/page-hunks.js');
var argv = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });
var base = argv[0] || 'https://viewer-source.github.io/', local = argv[1], SHOT = process.env.SHOT;
var CSV = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ovname-')), 'enos-expression-day3-day7.csv');
fs.writeFileSync(CSV, 'name,day 3,day 7,q\nCAV1,-1.6,-1.2,0.001\neNOS,1.4,0.9,0.003\nNOSTRIN,-0.7,-0.5,0.01\nCaM,0.1,0.05,0.6\nHSP90,0.2,0.3,0.4\n' +
  'AKT1,0.6,0.4,0.02\nDNM2,0.5,0.7,0.03\nN-WASP,,0.2,0.2\nCYGB,1.9,0.8,0.002\nDDAH1,-2.2,-1.0,0.0005\nDDAH2,-0.4,-0.3,0.04\nZZTP53,1.1,0.6,0.01\nZZMYC,-0.9,-0.4,0.02\n');
(async function () {
  var b = await chromium.launch(), bad = 0, errs = [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var page = await (await b.newContext({ viewport: { width: 1512, height: 860 } })).newPage();
  page.on('pageerror', function (e) { errs.push(e.message); }); page.on('dialog', function (d) { d.dismiss().catch(function () {}); });
  if (local) {
    var H = hunks(local, process.env.REV);
    await page.route(function (u) { return u.href.split('#')[0] === base.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text();
      H.forEach(function (h) { if (t.indexOf(h[0]) >= 0) t = t.replace(h[0], function () { return h[1]; }); });
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) }); });
    await page.route(/\/overlay\/[a-z]+\.js/, function (r) {
      r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'overlay', new URL(r.request().url()).pathname.split('/').pop()), 'utf8') }); });
  }
  await OM.byAddress(page, base, 'test-enos-celldesigner'); await settle(page, 3000);
  await page.click('#m2-rail .m2-ri[data-win="plug"]'); await settle(page, 600);
  var fc = page.waitForEvent('filechooser', { timeout: 8000 });
  await page.click('#m2-info :text("Drop a file or click to choose")'); (await fc).setFiles(CSV);
  await page.waitForSelector('#m2-info .m2-ov-gname .m2-ov-title', { timeout: 20000 }).catch(function () {}); await settle(page, 1000);
  var read = function () { return page.evaluate(function () {
    var info = document.getElementById('m2-info'), g = info.querySelector('.m2-ov-gname .m2-ov-title'), head = g && g.closest('.m2-ov-ghead'), ir = info.getBoundingClientRect();
    if (!g) return null;
    var gr = g.getBoundingClientRect(), parts = [].slice.call(head.querySelectorAll('.m2-ov-gmore, .m2-ov-n, .m2-ov-dots, button')).filter(function (x) { return x.offsetParent; });
    var tick = head.querySelector('.m2-ov-gtick').getBoundingClientRect();
    return { text: g.textContent, cut: g.scrollWidth > g.clientWidth + 1, width: Math.round(ir.width), inside: [gr].concat(parts.map(function (x) { return x.getBoundingClientRect(); })).every(function (r) { return r.left >= ir.left - 0.5 && r.right <= ir.right + 0.5; }),
      firstLine: parts.every(function (x) { var r = x.getBoundingClientRect(); return r.top < tick.bottom + 2; }), lines: Math.round(gr.height / parseFloat(getComputedStyle(g).lineHeight || '16')) };
  }); };
  for (var w of [230, 200]) {
    if (w !== 230) { await page.evaluate(function (w) { var i = document.getElementById('m2-info'); i.style.width = w + 'px'; }, w); await settle(page, 300); }
    var r = await read();
    if (!r) { ok(w + ' px: the file\u2019s group shown', false); continue; }
    ok(w + ' px: the file\u2019s name read whole (' + r.text + ', ' + r.width + ' px)', !r.cut && /day3-day7/.test(r.text), JSON.stringify(r));
    ok(w + ' px: the name, count, chevron and \u00b7\u00b7\u00b7 inside the panel', r.inside, JSON.stringify(r));
    ok(w + ' px: the chevron, the count and the \u00b7\u00b7\u00b7 on the row\u2019s first line', r.firstLine, JSON.stringify(r));
    if (SHOT) { await page.mouse.move(700, 500); await settle(page, 300); } if (SHOT) await page.locator('#m2-info').screenshot({ path: SHOT.replace(/\.png$/, '-' + w + '.png') });
  }
  ok('no script error', !errs.length, errs.join(' | '));
  console.log(bad ? bad + ' wrong' : 'all ok');
  await b.close(); process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('WRONG ' + e.message); process.exit(1); });
