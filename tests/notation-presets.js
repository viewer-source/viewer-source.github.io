// Settings, Notation (atlas-app.html, notes/notation-choices.md, the second design): each choice a value
// (its tick) and an eye (in the edit panel or not), three presets (Default, Learning SBGN, CellDesigner) and Custom; the edit panel shows only the rows whose
// eye is open, the preset's name while it is not Default; a hidden choice's value holds; a preset is one undo step; a
// new SBGN-ML map takes association and clone markers from Settings; Demerge links and Replace CellDesigner-only glyphs
// moved here from Editing.
//   node tests/notation-presets.js <base address> <clone of the site's data repository> [map id] [--local]
// --local: the editor, the viewer and the converter's scripts of the working tree routed into the live page.
require('./lib/side-left.js');
require('./lib/show-hidden.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), cp = require('child_process');
var args = process.argv.slice(2).filter(function (a) { return a !== '--local'; }), local = process.argv.indexOf('--local') > 0;
var base = args[0] || 'https://viewer-source.github.io/', data = args[1], id = args[2] || 'mapk-cascade', here = path.join(__dirname, '..');
if (!data) { console.log('usage: node tests/notation-presets.js <base address> <clone of the data repository> [map id] [--local]'); process.exit(2); }
function viewerHunks() {
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString(), out = [];
  d.split(/\n(?=@@ )/).slice(1).forEach(function (h) {
    var o = [], n = [];
    var L = h.split('\n').slice(1).filter(function (l) { return l[0] === ' ' || l[0] === '-' || l[0] === '+'; }), liquid = /\{\{|\{%/;
    while (L.length && L[0][0] === ' ' && liquid.test(L[0])) L.shift();   // a context line Jekyll fills in: not in the served page as written
    while (L.length && L[L.length - 1][0] === ' ' && liquid.test(L[L.length - 1])) L.pop();
    L.forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else n.push(l.slice(1)); });
    var open = function (x) { return x.replace(/\{% if include\.closed %\}[\s\S]*?\{% endif %\}/g, ''); };   // as Jekyll serves the open site
    out.push([open(o.join('\n')), open(n.join('\n'))]);
  });
  return out;
}
(async function () {
  var b = await chromium.launch(), page = await (await b.newContext({ viewport: { width: 1400, height: 900 } })).newPage();
  var errs = [], bad = 0;
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('dialog', function (d) { d.accept().catch(function () {}); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more !== undefined ? '  ' + JSON.stringify(more) : '')); };
  if (local) {
    var ed = require('./editor-now.js')(here), hunks = viewerHunks();
    await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    await page.route(/\/renderers\/(converter\/[\w_]+|yrender\/yrender)\.js(\?|$)/, function (r) {
      var f = path.join(here, 'renderers', new URL(r.request().url()).pathname.split('/renderers/')[1]);
      if (!fs.existsSync(f)) return r.continue();
      r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(f, 'utf8') });
    });
    await page.route(function (u) { return u.href.split('#')[0] === base.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) console.log('WRONG the viewer\'s changes did not apply to the page (' + miss + ' of ' + hunks.length + ')');
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
  }
  await page.route('https://api.github.com/**', async function (route) {
    var r = route.request(), u = new URL(r.url()), m = u.pathname.match(/^\/repos\/[^/]+\/[^/]+(\/.*)?$/), rest = m ? m[1] || '' : '';
    var json = function (s, o) { return route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(o) }); };
    if (!m) return json(404, {});
    if (rest === '') return json(200, { permissions: { push: true } });
    var c = rest.match(/^\/contents\/(.+)$/);
    if (c && r.method() === 'PUT') return json(200, { content: { sha: 'saved' } });
    if (c) {
      var f = path.join(data, decodeURIComponent(c[1].split('?')[0]));
      if (!fs.existsSync(f) || !fs.statSync(f).isFile()) return json(404, { message: 'Not Found' });
      var text = fs.readFileSync(f, 'utf8');
      if (/raw/.test(r.headers().accept || '')) return route.fulfill({ status: 200, contentType: 'text/plain', body: text });
      return json(200, { sha: 'start', content: Buffer.from(text).toString('base64') });
    }
    return json(404, { message: 'Not Found' });
  });
  var shown = async function () { await page.click('.m2-ri[data-win="edit"]'); await page.waitForTimeout(500); var r = await page.evaluate(function () {
    var o = {};
    ['pcdc', 'psbgn', 'pstrict', 'psites', 'pbind', 'pclone', 'pfan'].forEach(function (c) { var e = document.querySelector('.m2-ed-' + c); o[c] = !!e && !e.hidden && !!e.getClientRects().length; });
    var pre = document.querySelector('.m2-ed-ppre'); o.pre = pre && !pre.hidden && pre.getClientRects().length ? pre.textContent.trim() : '';
    return o;
  }); await page.click('.m2-ri[data-win="set"]'); await page.waitForTimeout(400); return r; };
  var set = function () { return page.evaluate(function () {
    var o = { preset: document.getElementById('m2-set-preset').value, rows: {}, eyes: {} };
    Array.prototype.forEach.call(document.querySelectorAll('#m2-setwin input[data-n]'), function (c) { o.rows[c.dataset.n] = c.checked; });
    Array.prototype.forEach.call(document.querySelectorAll('#m2-setwin .m2-set-eye'), function (b) { o.eyes[b.dataset.k] = b.getAttribute('aria-pressed') === 'true'; });
    o.fan = document.getElementById('m2-set-fanout').checked; o.cdsbgn = document.getElementById('m2-set-cdsbgn').checked;
    o.inNot = !!document.getElementById('m2-set-fanout').closest('.m2-set-not') && !!document.getElementById('m2-set-cdsbgn').closest('.m2-set-not');
    o.proposed = Array.prototype.some.call(document.querySelectorAll('#m2-setwin .m2-set-padk'), function (p) { return p.textContent === 'Proposed'; });
    return o;
  }); };
  var choose = async function (name) { await page.selectOption('#m2-set-preset', name); await page.waitForTimeout(500); };
  var undo = async function () { await page.mouse.click(700, 880); await page.keyboard.press('Meta+z'); await page.waitForTimeout(700); };
  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { ['atlas-notation', 'atlas-cd-compatible', 'atlas-show-sites', 'atlas-proposed-fanout', 'atlas-cd-sbgn-open', 'atlas-edit-palette', 'atlas-hide-binding', 'atlas-hide-clones'].forEach(function (k) { localStorage.removeItem(k); }); localStorage.setItem('atlas-edit-token', 'test-token'); localStorage.setItem('atlas-edit-level', 'full'); });
  await require('./lib/open-map.js').byAddress(page, base, id);
  await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 }); await page.waitForTimeout(2500);
  await page.click('.m2-ri[data-win="edit"]'); await page.waitForTimeout(3500);
  await page.click('.m2-ri[data-win="set"]'); await page.waitForTimeout(600);
  var s0 = await set(), p0 = await shown();
  ok('1. Settings, Notation: preset Default, nine rows, eight eyes', s0.preset === 'Default' && Object.keys(s0.rows).length === 7 && Object.keys(s0.eyes).length === 8, s0);
  ok('1. Demerge links and Replace CellDesigner-only glyphs moved into Notation, heading Proposed gone', s0.inNot && !s0.proposed, s0);
  ok('1. Default: every eye open but Demerge links', Object.keys(s0.eyes).every(function (k) { return s0.eyes[k] === (k !== 'fan'); }), s0.eyes);
  ok('2. Default panel: the notation ticks shown, Demerge links and the preset line not', p0.pcdc && p0.psbgn && p0.pstrict && p0.psites && p0.pbind && p0.pclone && !p0.pfan && !p0.pre, p0);
  await choose('Learning SBGN');
  var s1 = await set(), p1 = await shown();
  ok('3. Learning SBGN: every eye crossed, Strict SBGN, sites, association, clone markers on', Object.keys(s1.eyes).every(function (k) { return !s1.eyes[k]; }) && s1.rows.sbgn && s1.rows.sites && s1.rows.bind && s1.rows.clone && s1.cdsbgn && !s1.rows.rn, s1);
  ok('3. Learning SBGN panel: no tick, the line Learning SBGN', !p1.pcdc && !p1.psbgn && !p1.pstrict && !p1.psites && !p1.pbind && !p1.pclone && !p1.pfan && p1.pre === 'Learning SBGN', p1);
  ok('3. Show sites follows (kept)', await page.evaluate(function () { return localStorage.getItem('atlas-show-sites') === 'on' && localStorage.getItem('atlas-cd-sbgn-open') === 'on'; }));
  await undo();
  var s2 = await set(), p2 = await shown();
  ok('4. Cmd+Z: Default again, one step', s2.preset === 'Default' && JSON.stringify(s2.rows) === JSON.stringify(s0.rows) && JSON.stringify(p2) === JSON.stringify(p0), { s: s2, p: p2 });
  await choose('CellDesigner');
  var p4 = await shown();
  ok('6. CellDesigner panel: Show sites alone', p4.psites && !p4.pcdc && !p4.psbgn && !p4.pstrict && !p4.pbind && !p4.pclone && p4.pre === 'CellDesigner', p4);
  await page.click('#m2-setwin .m2-set-eye[data-k="sites"]'); await page.waitForTimeout(500);
  var s5 = await set(), p5 = await shown();
  ok('7. an eye changed: Custom, Show sites out of the panel', s5.preset === 'Custom' && !s5.eyes.sites && !p5.psites && p5.pre === 'Custom', { s: s5, p: p5 });
  await undo();
  ok('7. Cmd+Z: CellDesigner again', (await set()).preset === 'CellDesigner' && (await shown()).psites);
  await choose('Default');
  await page.click('#m2-setwin .m2-set-eye[data-k="fan"]'); await page.waitForTimeout(400);
  var p6 = await shown();
  ok('8. Demerge links eye opened: its tick in the panel', p6.pfan && (await set()).preset === 'Custom', p6);
  await page.click('.m2-ri[data-win="edit"]'); await page.waitForTimeout(400); await page.click('.m2-ed-pfan input'); await page.waitForTimeout(400); await page.click('.m2-ri[data-win="set"]'); await page.waitForTimeout(400);
  ok('8. the panel tick sets Settings, Demerge links', (await set()).fan && await page.evaluate(function () { return localStorage.getItem('atlas-proposed-fanout') === 'on'; }));
  await page.click('#m2-setwin input[data-n="sbgn"]'); await page.waitForTimeout(400);
  await page.click('#m2-setwin .m2-set-eye[data-k="sbgn"]'); await page.waitForTimeout(400);
  ok('9. Strict SBGN on and hidden: the editor keeps to it', await page.evaluate(function () { var n = JSON.parse(localStorage.getItem('atlas-notation') || '{}'); return !!n.val && n.val.sbgn === true && n.show.sbgn === false; }) && !(await shown()).psbgn && (await set()).rows.rn !== undefined);
  ok('9. Reduced notation pale in Settings while Strict SBGN is ticked', await page.evaluate(function () { return document.querySelector('#m2-setwin input[data-n="rn"]').closest('.m2-set-nrow').classList.contains('m2-set-npale'); }));
  await choose('Default');
  ok('10. Display\'s ticks no longer take the panel\'s away', await (async function () {
    await page.click('#m2-set-clones'); await page.waitForTimeout(400);
    var p = await shown(); await page.click('#m2-set-clones'); await page.waitForTimeout(300); return p.pclone;
  })());
  await page.click('#m2-setwin input[data-n="sites"]'); await page.waitForTimeout(400);
  var s7 = await set(); await undo(); var s8 = await set();
  ok('10. Show sites ticked then Cmd+Z: the block follows (tick back, Default again)', s7.rows.sites && s7.preset === 'Custom' && !s8.rows.sites && s8.preset === 'Default', [s7.preset, s8.preset]);
  await choose('Learning SBGN');
  await page.click('.m2-ri[data-win="list"]'); await page.waitForTimeout(600);
  var it = await page.$('#m2-list .m2-li, #m2-list li, #m2-list [data-id]');
  if (it) { await it.click({ button: 'right' }); await page.waitForTimeout(400); }
  var mk = await page.$('text=New SBGN-ML map');
  if (mk) { await mk.click(); await page.waitForTimeout(6000); }
  var nt = await page.evaluate(function () { var n = window.m2EditNow && window.m2EditNow(); return n ? n.text || '' : ''; });
  ok('11. a new SBGN-ML map under Learning SBGN: association and clone markers on in its file', !!mk && /<drawing [^>]*association="on"[^>]*clones="on"/.test(nt), nt.slice(0, 400));
  ok('no page errors', !errs.length, errs.slice(0, 3));
  console.log(bad ? bad + ' wrong' : 'all ok');
  await b.close();
  process.exit(bad ? 1 : 0);
})();
