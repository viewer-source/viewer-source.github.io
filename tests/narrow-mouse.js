// A narrow window with a mouse keeps the two columns and the editor: a laptop window of 800 CSS px (a 1440 screen at
// browser zoom 175 %, a window at half a screen) shows the icon row with its Edit icon, the list beside the map and no
// ⋮ menu, and E enters edit mode; the same width on a touch screen (an iPad in portrait, a phone turned) keeps the
// phone layout, as does a mouse window of 700 px: one column, the ⋮ menu, no icon row. No script error.
//   node tests/narrow-mouse.js [base address] [--local]   (--local: the working tree's page and style changes)
var mapAddr = require('./lib/map-id.js'), settle = require('./lib/settle.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), cp = require('child_process');
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
function hunks(file) {   // a file's changes since REV with two lines round each
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', file], { cwd: here, maxBuffer: 1 << 26 }).toString();
  return d.split(/\n(?=@@ )/).slice(1).map(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    return [o.join('\n'), n.join('\n')];
  });
}
(async function () {
  var bad = 0, ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var b = await chromium.launch(), errs = [];
  var H = local ? [].concat.apply([], fs.readdirSync(path.join(here, '_includes')).filter(function (f) { return /\.(html|css)$/.test(f); }).map(function (f) { return hunks('_includes/' + f); })) : [];
  var open = async function (opts) {
    var ctx = await b.newContext(opts), page = await ctx.newPage();
    page.on('pageerror', function (e) { errs.push(e.message); });
    if (local) await page.route(function (u) { return u.href.split('#')[0] === base.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      H.forEach(function (h) { if (t.indexOf(h[0]) >= 0) t = t.split(h[0]).join(h[1]); else miss++; });
      if (miss) console.log('note  ' + miss + ' of ' + H.length + ' changes not found in the live page');
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
    await page.goto(await mapAddr.url(base + '#test-glycolysis-sbgn'), { waitUntil: 'load' });
    await page.waitForFunction(function () { var i = document.getElementById('m2-img'); return i && document.getElementById('m2-title').textContent; }, null, { timeout: 30000 }); await settle(page, 2000);
    return { ctx: ctx, page: page };
  };
  var look = function (page) { return page.evaluate(function () {
    var vis = function (e) { return !!e && !!e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden'; };
    var nav = document.querySelector('.m2-nav'), view = document.getElementById('m2-view'), a = nav.getBoundingClientRect(), v = view.getBoundingClientRect();
    return { rail: vis(document.getElementById('m2-rail')), edit: vis(document.querySelector('.m2-ri[data-win="edit"]')), pm: vis(document.getElementById('m2-pm-btn')),
      beside: a.right <= v.left + 2 && a.bottom > v.top, under: a.top >= v.bottom - 2 };
  }); };
  // 1. a mouse, 800 px
  var P = await open({ viewport: { width: 800, height: 800 } }), s = await look(P.page);
  ok('mouse, 800 px: the icon row with Edit, the list beside the map, no \u22ee menu', s.rail && s.edit && s.beside && !s.pm, JSON.stringify(s));
  await P.page.mouse.click(500, 400); await P.page.keyboard.press('e'); await settle(P.page, 3000);
  ok('mouse, 800 px: E enters edit mode', await P.page.evaluate(function () { return !!document.querySelector('.m2-editing, #m2-editwin:not([hidden])') && !!document.getElementById('m2-editwin') && !!document.getElementById('m2-editwin').offsetParent; }));
  await P.ctx.close();
  // 2. touch, 800 px
  P = await open({ viewport: { width: 800, height: 1100 }, hasTouch: true, isMobile: true }); s = await look(P.page);
  ok('touch, 800 px: the phone layout (\u22ee menu, no icon row, the list under the map)', !s.rail && s.pm && s.under, JSON.stringify(s));
  await P.ctx.close();
  // 3. a mouse, 700 px
  P = await open({ viewport: { width: 700, height: 800 } }); s = await look(P.page);
  ok('mouse, 700 px: the phone layout', !s.rail && s.pm && s.under, JSON.stringify(s));
  await P.ctx.close();
  ok('no script error', !errs.length, errs.join(' | '));
  console.log(bad ? bad + ' wrong' : 'all ok');
  await b.close(); process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('WRONG ' + e.message); process.exit(1); });
