// CellDesigner's Curve line on an added reactant or product (cdrender curveIn, cd_make linkInfo and linkLine, cdcreate's
// line menu), on notes/check-files/curve-cases-celldesigner-v01.xml (its ATP and ADP lines Curve, no bend points) added
// by Add map from file:
//   1. in the editor, the reactant's line drawn as a curve (many points);
//   2. its right-click on the bend, away from the straight line between its ends, offers Make line straight: written as type="Straight" in the file, drawn as one straight piece;
//   3. then Make line curved: the file back as it was (the map's size apart, fitted on every edit); undone twice, as it was opened. No script error.
//   node tests/cd-curve-live.js [base address] [viewer folder: its editor, renderers and page served in place of the site's]
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), cp = require('child_process');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var OM = require('./lib/open-map.js'), argv = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });
var base = argv[0] || 'https://viewer-source.github.io/', local = argv[1], here = path.join(__dirname, '..');
(async function () {
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [], bad = 0;
  page.on('pageerror', function (e) { errs.push(e.message); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  if (local) {
    var ed = require('./editor-now.js')(local);
    await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
    await page.route('**/renderers/converter/*.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'renderers/converter', new URL(r.request().url()).pathname.split('/').pop()), 'utf8') }); });
    var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: local, maxBuffer: 1 << 26 }).toString();
    var hunks = d.split(/\n(?=@@ )/).slice(1).map(function (h) {
      var o = [], n = [];
      h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
      return [o.join('\n'), n.join('\n')]; });
    await page.route(function (u) { return u.href.split('#')[0] === base.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text();
      hunks.forEach(function (h) { if (t.indexOf(h[0]) >= 0) t = t.replace(h[0], function () { return h[1]; }); });
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) }); });
  }
  await OM.byFile(page, base, path.join(here, '..', 'notes', 'check-files', 'curve-cases-celldesigner-v01.xml'));
  await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
  if (!(await page.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }))) await page.click('.m2-ri[data-win="edit"]');
  await page.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text; }, null, { timeout: 60000 }); await settle(page, 2500);
  var now = function () { return page.evaluate(function () { var n = window.m2EditNow(); return n ? n.text : null; }); };
  var L = 're_c1|r0', t0 = await now();
  var drawn = function () { return page.evaluate(function (id) {   // the points of the line's drawn polyline
    var q = document.querySelector('#m2-img [data-e="' + id + '"] polyline'); return q ? q.getAttribute('points').trim().split(/\s+/).length : 0; }, L); };
  var along = function (f) { return page.evaluate(function (a) {   // a point a fraction along the drawn line, on screen
    var q = document.querySelector('#m2-img [data-e="' + a[0] + '"] polyline'), pt = q.getPointAtLength(q.getTotalLength() * a[1]), m = q.getScreenCTM();
    return [m.a * pt.x + m.c * pt.y + m.e, m.b * pt.x + m.d * pt.y + m.f]; }, [L, f]); };
  var menuAt = async function (p) { await page.mouse.click(p[0], p[1], { button: 'right' }); await settle(page, 400);
    return page.$$eval('.m2-cx button, .m2-cx .m2-cx-item', function (l) { return l.map(function (x) { return x.textContent.replace(/[⌘].*$|Ctrl\+.*$/, '').trim(); }); }); };
  var click = async function (label) { await page.click('.m2-cx >> text="' + label + '"'); await settle(page, 1500); };
  var typeOf = function (t) { var m = /<celldesigner:reaction\b[\s\S]*?<\/celldesigner:reaction>|<reaction [^>]*id="re_c1"[\s\S]*?<\/reaction>/.exec(t), r = m ? /<celldesigner:reactantLink [\s\S]*?type="(\w+)"/.exec(m[0]) : null; return r && r[1]; };
  ok('the Curve line drawn as a curve', (await drawn()) > 6, String(await drawn()));
  var p = await along(0.7);   // on the bend, away from a straight line between its ends
  var m1 = await menuAt(p);
  ok('its right-click offers Make line straight', m1.indexOf('Make line straight') >= 0, JSON.stringify(m1));
  if (m1.indexOf('Make line straight') >= 0) {
    await click('Make line straight');
    ok('written as Straight', typeOf(await now()) === 'Straight', typeOf(await now()));
    ok('drawn straight', (await drawn()) === 2, String(await drawn()));
    var m2 = await menuAt(await along(0.5));
    ok('then offers Make line curved', m2.indexOf('Make line curved') >= 0, JSON.stringify(m2));
    if (m2.indexOf('Make line curved') >= 0) { await click('Make line curved'); var t3 = await now();
      var size = function (t) { return t.replace(/<celldesigner:modelDisplay [^>]*>/, ''); };   // the map's size fitted on every edit
      ok('the file as it was, but for the map size', size(t3) === size(t0)); }
    // the keys to the map's own undo (the last press there, from the menu): no click elsewhere, which on the map list
    // would give them to the list (undo by place) and undo the map's adding
    await page.keyboard.press('Escape'); await page.evaluate(function () { if (document.activeElement) document.activeElement.blur(); });
    for (var u = 0; u < 2 && (await now()) !== t0; u++) { await page.keyboard.press('Control+z'); await settle(page, 1500); }
    ok('undone to the file as opened', (await now()) === t0);
  }
  ok('no script error', !errs.length, errs.join(' / '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
