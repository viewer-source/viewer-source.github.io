// Map description Floating panel: nothing is under the map, so the map window, the list on the left and the Edit panel on the
// right reach the browser window's bottom, the map window's lower edge not drawn; no separator under the map, the page does not scroll, a height
// dragged under Below the map is not used (and comes back with Below the map); a taller or shorter browser window is
// followed; Cmd+Z of the setting gives the same heights back.
//   node tests/map-full-height.js [base address] [--local]
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var { chromium } = require('playwright'), path = require('path'), cp = require('child_process');
var NOISE = require('./lib/noise.js');
var args = process.argv.slice(2).filter(function (a) { return a !== '--local'; });
var base = args[0] || 'https://viewer-source.github.io/', MAP = 'test-glycolysis-sbgn';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
function viewerHunks() {   // [old, new] pieces of the page's include changed since REV (default HEAD), to apply to the live page's text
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
  var b = await chromium.launch(), H = 900;
  var ctx = await b.newContext({ viewport: { width: 1400, height: H } }), page = await ctx.newPage();
  page.on('pageerror', function (e) { if (!NOISE.test(e.message)) errs.push(e.message); });
  // a height dragged earlier under Below the map, kept in this browser
  await page.addInitScript(function () { if (!sessionStorage.getItem('fh-set')) { sessionStorage.setItem('fh-set', '1'); localStorage.setItem('atlas-view-height:/', '420'); localStorage.setItem('atlas-map-text', 'below'); } });
  if (local) {
    var hunks = viewerHunks();
    await page.route(function (u) { return u.href.split('#')[0] === base.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) console.log('WRONG the viewer\'s changes did not apply to the page (' + miss + ' of ' + hunks.length + ')');
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
  }
  var load = async function (first) {
    if (first) await page.goto(await mapAddr.url(base + '#' + MAP), { waitUntil: 'load' }); else await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(function () { var i = document.getElementById('m2-img'); return i && i.style.width && document.getElementById('m2-title').textContent; }, null, { timeout: 30000 });
    await settle(page, 1500);
  };
  var m = function () {
    return page.evaluate(function () {
      var bot = function (s) { var e = document.querySelector(s); return e && e.getClientRects().length ? Math.round(e.getBoundingClientRect().bottom) : null; };
      var sh = document.querySelector('#m2-split-h > div');
      var vs = getComputedStyle(document.getElementById('m2-view'));
      return { edge: parseFloat(vs.borderBottomWidth) + parseFloat(vs.borderBottomLeftRadius), view: bot('#m2-view'), h: parseFloat(document.getElementById('m2-view').style.height), list: bot('#m2-split'), nav: bot('.m2-nav'),
        ep: bot('#m2-epanel-in'), sep: !!(sh && sh.getClientRects().length && sh.getBoundingClientRect().height),
        scroll: document.documentElement.scrollHeight - window.innerHeight, win: window.innerHeight };
    });
  };
  var openSet = async function () { if (!(await page.$eval('#m2-setwin', function (x) { return !!x.offsetParent; }))) { await page.click('#m2-rail .m2-ri[data-win="set"]'); await settle(page, 300); } };
  var full = function (a, what) {
    ok(what + ': the map window ends at the browser window\'s bottom', a.view === a.win, JSON.stringify(a));
    ok(what + ': no lower edge or corners drawn on the map window', a.edge === 0, JSON.stringify(a));
    ok(what + ': no separator under the map', !a.sep);
    ok(what + ': the page does not scroll', a.scroll <= 1, 'scrolls ' + a.scroll);
  };
  await load(true);
  var a = await m();
  ok('Below the map: the dragged height kept', Math.abs(a.h - 420) <= 2, JSON.stringify(a));
  ok('Below the map: the separator under the map', a.sep);
  await openSet();
  await page.$eval('#m2-set-mtext', function (s, v) { s.value = v; s.dispatchEvent(new Event('change')); }, 'window'); await settle(page, 600);
  a = await m(); full(a, 'Floating panel');
  ok('Floating panel: the left column (Settings open) ends with the map window', a.list !== null && Math.abs(a.list - a.view) <= 2, JSON.stringify(a));
  ok('Floating panel: the left panel reaches no further than the map window', a.nav === null || a.nav <= a.view + 1, JSON.stringify(a));
  // the Edit panel on the right
  await page.click('#m2-rail .m2-ri[data-win="edit"]'); await settle(page, 2500);
  a = await m(); full(a, 'Edit panel open');
  ok('Edit panel open: it reaches no further than the map window', a.ep !== null && a.ep <= a.view + 1, JSON.stringify(a));
  // the wheel over the map does not move the page
  await page.mouse.move(700, 500); await page.mouse.wheel(0, 400); await settle(page, 400);
  ok('the wheel leaves the page where it is', (await page.evaluate(function () { return window.scrollY; })) === 0);
  // the browser window taller, then shorter
  await page.setViewportSize({ width: 1400, height: 1100 }); await settle(page, 600);
  full(await m(), 'browser window taller');
  await page.setViewportSize({ width: 1400, height: 760 }); await settle(page, 600);
  full(await m(), 'browser window shorter');
  await page.setViewportSize({ width: 1400, height: H }); await settle(page, 600);
  // kept on reloading
  await load(false);
  full(await m(), 'after a reload');
  // back to Below the map: the dragged height and the separator come back
  await openSet();
  await page.$eval('#m2-set-mtext', function (s, v) { s.value = v; s.dispatchEvent(new Event('change')); }, 'below'); await settle(page, 600);
  a = await m();
  ok('back to Below the map: the dragged height again', Math.abs(a.h - 420) <= 2, JSON.stringify(a));
  ok('back to Below the map: the separator again', a.sep);
  ok('back to Below the map: the lower edge drawn again', a.edge > 0, JSON.stringify(a));
  // Cmd+Z undoes the setting: full height again
  await page.mouse.click(5, H - 5);
  await page.keyboard.press('Meta+z'); await settle(page, 600);
  if ((await page.$eval('#m2-set-mtext', function (s) { return s.value; })) !== 'window') { await page.keyboard.press('Control+z'); await settle(page, 600); }
  ok('Cmd+Z: Floating panel again', (await page.$eval('#m2-set-mtext', function (s) { return s.value; })) === 'window');
  full(await m(), 'after Cmd+Z');
  ok('no page errors', !errs.length, errs.join(' | '));
  console.log(bad ? bad + ' WRONG' : 'all ok');
  await b.close(); process.exit(bad ? 1 : 0);
})();
