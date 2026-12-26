// The icon column (Icons: Left) stays when the list's separator is dragged out of sight; a second drag further left from
// the closed list hides it; a click on the separator brings both back. The column is in the panels' colour (--m2-side)
// in every light theme, with Washi's and Manga's paper.
//   node tests/rail-stays.js [base address] [--local]
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');
var { chromium } = require('playwright'), path = require('path'), cp = require('child_process');
var NOISE = require('./lib/noise.js');
var args = process.argv.slice(2).filter(function (a) { return a !== '--local'; });
var base = args[0] || 'https://viewer-source.github.io/', MAP = 'test-glycolysis-sbgn';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
function viewerHunks() {
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString();
  var out = [];
  d.split(/\n(?=@@ )/).slice(1).forEach(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) {
      if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1));
    });
    out.push([o.join('\n'), n.join('\n')]);
  });
  return out;
}
var bad = 0, errs = [];
function ok(what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); }
(async function () {
  var b = await chromium.launch();
  var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage();
  page.on('pageerror', function (e) { if (!NOISE.test(e.message)) errs.push(e.message); });
  await page.addInitScript(function () { if (!sessionStorage.getItem('rs-set')) { sessionStorage.setItem('rs-set', '1'); localStorage.setItem('atlas-icon-bar', 'left'); localStorage.setItem('atlas-theme', 'fog'); } });
  if (local) {
    var hunks = viewerHunks();
    await page.route(function (u) { return u.href.split('#')[0] === base.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) console.log('WRONG the viewer\'s changes did not apply to the page (' + miss + ' of ' + hunks.length + ')');
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
  }
  await page.goto(await mapAddr.url(base + '#' + MAP), { waitUntil: 'load' });
  await page.waitForFunction(function () { var i = document.getElementById('m2-img'); return i && i.style.width && document.getElementById('m2-title').textContent; }, null, { timeout: 30000 });
  await settle(page, 1500);
  var st = function () {
    return page.evaluate(function () {
      var g = document.querySelector('.m2'), r = document.getElementById('m2-rail'), s = document.getElementById('m2-split').getBoundingClientRect();
      var nav = document.querySelector('.m2-nav');
      return { rail: getComputedStyle(r).display !== 'none' && r.getBoundingClientRect().width > 0, shut: g.classList.contains('m2-list-shut'),
        sx: s.left + s.width / 2, sy: s.top + Math.min(200, s.height / 2), railBg: getComputedStyle(r).backgroundColor,
        side: getComputedStyle(nav).backgroundColor, row: g.classList.contains('m2-icon-row') };
    });
  };
  var drag = async function (dx) {
    var s = await st();
    await page.mouse.move(s.sx, s.sy); await page.mouse.down();
    for (var i = 1; i <= 10; i++) await page.mouse.move(s.sx + dx * i / 10, s.sy);
    await page.mouse.up(); await settle(page, 400);
  };
  var s0 = await st();
  ok('icon column shown on the left, list open', s0.rail && !s0.shut && !s0.row, JSON.stringify(s0));
  ok('icon column in the panels\' colour (Fog)', s0.railBg === s0.side && s0.railBg !== 'rgb(255, 255, 255)', s0.railBg + ' vs ' + s0.side);
  await drag(-600);
  var s1 = await st();
  ok('dragged to the left edge: list closed', s1.shut);
  ok('dragged to the left edge: icon column stays', s1.rail);
  await drag(-60);
  var s2 = await st();
  ok('second drag further left: icon column hidden', !s2.rail && s2.shut);
  await page.reload({ waitUntil: 'load' }); await settle(page, 1500);
  ok('hidden column kept over a reload', !(await st()).rail);
  var s3 = await st();
  await page.mouse.click(s3.sx, s3.sy); await settle(page, 500);
  var s4 = await st();
  ok('a click on the separator brings both back', s4.rail && !s4.shut, JSON.stringify(s4));
  for (var th of ['', 'linen-blue', 'washi', 'manga', 'cast-iron', 'dark-flat']) {
    await page.evaluate(function (t) { if (t) document.documentElement.setAttribute('data-theme', t); else document.documentElement.removeAttribute('data-theme'); }, th);
    var c = await page.evaluate(function () {
      var r = getComputedStyle(document.getElementById('m2-rail')), n = getComputedStyle(document.querySelector('.m2-nav'));
      return { r: r.backgroundColor, n: n.backgroundColor, ri: r.backgroundImage, ni: n.backgroundImage };
    });
    ok('theme ' + (th || 'default') + ': column as the panel', c.r === c.n && (c.ni === 'none') === (c.ri === 'none'), JSON.stringify(c));
  }
  ok('no page errors', !errs.length, errs.join(' | '));
  console.log(bad ? bad + ' WRONG' : 'all ok');
  await b.close(); process.exit(bad ? 1 : 0);
})();
