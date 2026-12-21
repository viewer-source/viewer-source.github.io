// The left panel's window kept over a reload of the tab: Settings (and Info, Downloads, Search) open, the page reloaded,
// the same window open; back on Maps, a reload shows Maps; a new visit (not a reload) opens Maps. Runs on the live page by default.
//   node tests/left-win-reload.js [address] [--local]
// --local: the viewer of the working tree routed into the live page (the page's changes since REV, default HEAD;
// build the editor first)
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var { chromium } = require('playwright'), path = require('path'), cp = require('child_process');
var url = process.argv.slice(2).filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
function viewerHunks() {
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString(), out = [];
  d.split(/\n(?=@@ )/).slice(1).forEach(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    out.push([o.join('\n'), n.join('\n')]);
  });
  return out;
}
(async function () {
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1600, height: 900 } }), bad = 0, errs = [];
  page.on('pageerror', function (e) { errs.push(e.message); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
  if (local) {
    var hunks = viewerHunks();
    await page.route(function (u) { return u.href.split('#')[0] === url.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) console.log('WRONG the viewer\'s changes did not apply to the page (' + miss + ' of ' + hunks.length + ')');
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
  }
  var shown = function () { return page.evaluate(function () { var g = document.querySelector('.m2'); return ['list', 'search', 'info', 'dl', 'ext', 'set'].filter(function (w) { return g.classList.contains('m2-win-' + w); }).join(',') + (g.classList.contains('m2-list-shut') ? ' shut' : ''); }); };
  var load = async function (how) { if (how === 'reload') await page.reload({ waitUntil: 'load' }); else { await page.goto('about:blank'); await page.goto(await mapAddr.url(url), { waitUntil: 'load' }); } await page.waitForSelector('#m2-list .m2-on', { state: 'attached', timeout: 30000 }); await settle(page, 1500); };
  var click = async function (w) { await page.click('#m2-rail .m2-ri[data-win="' + w + '"]'); await settle(page, 400); };
  await load('visit');
  ok('a first visit: Maps', (await shown()) === 'list', await shown());
  var wins = await page.evaluate(function () { return Array.prototype.map.call(document.querySelectorAll('#m2-rail .m2-ri'), function (b) { return b.offsetParent ? b.dataset.win : null; }).filter(function (w) { return ['set', 'info', 'dl', 'search'].indexOf(w) >= 0; }); });
  for (var i = 0; i < wins.length; i++) {
    await click(wins[i]);
    var before = await shown();
    await load('reload');
    ok('reloaded with ' + wins[i] + ' open: the same window', (await shown()) === before && before === wins[i], before + ' -> ' + (await shown()));
    await click('list');
  }
  await click('set'); await click('list');
  await load('reload');
  ok('back on Maps, reloaded: Maps', (await shown()) === 'list', await shown());
  await click('set');
  await load('visit');
  ok('Settings open, a new visit: Maps', (await shown()) === 'list', await shown());
  // editing on the right with Settings on the left (a wide window): both back after a reload
  await load('visit');
  await click('edit'); await settle(page, 2500);
  var right = await page.evaluate(function () { var g = document.querySelector('.m2'); return g.classList.contains('m2-edit-right') && g.classList.contains('m2-win-edit'); });
  if (right) {
    await click('set');
    var b2 = await shown();
    await load('reload'); await settle(page, 2500);
    var r2 = await page.evaluate(function () { var g = document.querySelector('.m2'); return g.classList.contains('m2-edit-right') && g.classList.contains('m2-win-edit'); });
    ok('editing on the right and Settings on the left, reloaded: both back', b2 === 'set' && (await shown()) === 'set' && r2, b2 + ' -> ' + (await shown()) + ', editing on the right ' + r2);
  } else console.log('skip  editing on the right not opened on this page');
  ok('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? 'FAIL' : 'all ok'); process.exit(bad ? 1 : 0);
})();
