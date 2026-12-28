// Overlays on a map whose elements carry no identifiers (the owner's XpoMap-V071 with two name,value files,
// 0 of 1160 and 0 of 3331 rows matched where MINERVA matches them by name): the site's build leaves an element with no
// annotations out of the click data (build.py), so its data was matched against processes alone. Played here on the eNOS
// CellDesigner map with its click data cut to its processes: the data is matched by the names drawn, as on a reader's
// own map (own.js clickOf) and in MINERVA; a name not on the map stays unmatched.
//   node tests/overlay-unannotated.js [base] [--local]
//   --local: the working tree's overlay/ routed in
var mapAddr = require('./lib/map-id.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0, here = path.join(__dirname, '..');
var base = args.filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/';
(async function () {
  var b = await chromium.launch(), page = await (await b.newContext({ viewport: { width: 1500, height: 950 } })).newPage(), errs = [], bad = 0;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  page.on('pageerror', function (e) { errs.push(e.message); });
  await page.route(/atlas-data\/test-enos-celldesigner\.json/, async function (r) {
    var res = await r.fetch(), d = await res.json();
    d.nodes = d.nodes.filter(function (n) { return /Process/.test(n['class']); });
    r.fulfill({ response: res, body: JSON.stringify(d) });
  });
  if (local) await page.route(/\/overlay\/[a-z]+\.js/, function (r) {
    r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(path.join(here, 'overlay', new URL(r.request().url()).pathname.split('/').pop()), 'utf8') });
  });
  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.setItem('atlas-list-width:' + location.pathname, '440'); });
  await page.goto(await mapAddr.url(base + '#test-enos-celldesigner'), { waitUntil: 'load' });
  await page.waitForFunction(function () { return /test-enos-celldesigner/.test(document.getElementById('m2-img').dataset.dkBase || document.getElementById('m2-img').src || ''); }, null, { timeout: 30000 });
  await page.waitForTimeout(3000);
  await page.click('#m2-rail .m2-ri[data-win="plug"]');
  await page.waitForSelector('#m2-info .m2-ov-drop', { timeout: 30000 });
  var csv = path.join(require('os').tmpdir(), 'enos-names-values.csv');
  fs.writeFileSync(csv, 'name,value\nCAV1,-0.6\neNOS,0.4\nNOSTRIN,-0.7\nCYGB,0.9\nZZTP53,0.5\n');   // two columns, as MINERVA takes them
  await page.setInputFiles('#m2-info .m2-ov-file', csv);
  await page.waitForFunction(function () { var c = document.querySelector('#m2-info .m2-ov-n'); return c && /^[1-9]/.test(c.textContent); }, null, { timeout: 20000 }).catch(function () {});
  var count = await page.$eval('#m2-info .m2-ov-n', function (x) { return x.textContent; }).catch(function () { return ''; });
  ok('the rows matched by the names drawn: 4 of 5 (' + count + ')', count === '4 of 5');
  var pic = await page.evaluate(async function () {
    var t = await (await fetch(document.getElementById('m2-img').src)).text(), d = new DOMParser().parseFromString(t, 'image/svg+xml');
    return Array.prototype.map.call(d.querySelectorAll('g[data-ov="on"]'), function (g) { return Array.prototype.map.call(g.querySelectorAll('text'), function (x) { return x.textContent.trim(); }).join(' '); }).join('|');
  });
  ok('CAV1, NOSTRIN and CYGB drawn with the data', /CAV1/.test(pic) && /NOSTRIN/.test(pic) && /CYGB/.test(pic), pic.slice(0, 300));
  await page.click('#m2-info .m2-ov-more'); await page.waitForSelector('#m2-info .m2-ov-count');
  ok('the details say how many rows are not on the map', await page.$eval('#m2-info .m2-ov-count', function (x) { return x.textContent; }) === '1 row not on this map');
  await page.click('#m2-info .m2-ov-count');
  var lost = await page.$$eval('#m2-info .m2-ov-lost li', function (l) { return l.map(function (x) { return x.textContent; }); });
  ok('the name not on the map listed as unmatched', lost.length === 1 && /^ZZTP53: not on this map/.test(lost[0]), JSON.stringify(lost));
  ok('no page error', !errs.length, errs.join('; '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
