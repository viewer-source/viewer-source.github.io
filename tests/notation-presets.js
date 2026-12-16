// Settings, Notation (atlas-app.html, notes/notation-choices.md, the second and third designs; book/settings-and-maps.md):
// each choice a value (its tick) and an eye (in the edit panel or not), in three groups (Limits, Proposed extensions, New
// maps start with), three presets (All allowed, the default; Learning SBGN; CellDesigner) and Custom; Reduced notation
// shown turned round as Process Description only; no Show sites row (every map drawn as its file says). The edit panel's
// Notation is one folded row naming the preset; open, only the rows whose eye is open. A hidden choice's value holds; a
// preset is one undo step; a new SBGN-ML map takes association and clone markers from Settings.
//   node tests/notation-presets.js <base address> <clone of the site's data repository> [map id] [--local]
// --local: the editor, the viewer and the converter's scripts of the working tree routed into the live page.
require('./lib/side-left.js');
require('./lib/show-hidden.js');
require('./lib/notation-open.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), cp = require('child_process');
var args = process.argv.slice(2).filter(function (a) { return a !== '--local'; }), local = process.argv.indexOf('--local') > 0;
var base = args[0] || 'https://viewer-source.github.io/', data = args[1], id = args[2] || 'mapk-cascade-orthogonal', here = path.join(__dirname, '..');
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
    ['pcdc', 'psbgn', 'pstrict', 'pbind', 'pclone', 'pfan', 'psites'].forEach(function (c) { var e = document.querySelector('.m2-ed-' + c); o[c] = !!e && !e.hidden && !!e.getClientRects().length; });
    var v = document.querySelector('.m2-ed-pfoldv'); o.fold = v && v.getClientRects().length ? v.textContent.trim() : '';
    return o;
  }); await page.click('.m2-ri[data-win="set"]'); await page.waitForTimeout(400); return r; };
  var set = function () { return page.evaluate(function () {
    var o = { preset: document.getElementById('m2-set-preset').value, rows: {}, eyes: {} };
    Array.prototype.forEach.call(document.querySelectorAll('#m2-setwin input[data-n]'), function (c) { o.rows[c.dataset.n] = c.checked; });
    Array.prototype.forEach.call(document.querySelectorAll('#m2-setwin .m2-set-eye'), function (b) { o.eyes[b.dataset.k] = b.getAttribute('aria-pressed') === 'true'; });
    o.fan = document.getElementById('m2-set-fanout').checked; o.bead = document.getElementById('m2-set-bead').checked; o.ring = document.getElementById('m2-set-ring').checked; o.cdsbgn = document.getElementById('m2-set-cdsbgn').checked;
    o.heads = Array.prototype.map.call(document.querySelectorAll('.m2-set-not .m2-set-padk'), function (p) { return p.textContent; }).join('|');
    o.pdo = document.querySelector('#m2-setwin input[data-n="rn"]').closest('label').textContent.trim();
    return o;
  }); };
  var choose = async function (name) { await page.selectOption('#m2-set-preset', name); await page.waitForTimeout(500); };
  var undo = async function () { await page.mouse.click(700, 880); await page.keyboard.press('Meta+z'); await page.waitForTimeout(700); };
  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { ['atlas-notation', 'atlas-cd-compatible', 'atlas-show-sites', 'atlas-hide-sites', 'atlas-proposed-fanout', 'atlas-proposed-bead', 'atlas-proposed-circle', 'atlas-cd-sbgn-open', 'atlas-edit-palette', 'atlas-hide-binding', 'atlas-hide-clones'].forEach(function (k) { localStorage.removeItem(k); }); localStorage.setItem('atlas-edit-token', 'test-token'); localStorage.setItem('atlas-edit-level', 'full'); });
  await require('./lib/open-map.js').byAddress(page, base, id);
  await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 }); await page.waitForTimeout(2500);
  await page.click('.m2-ri[data-win="edit"]'); await page.waitForTimeout(3500);
  await page.click('.m2-ri[data-win="set"]'); await page.waitForTimeout(600);
  var s0 = await set(), p0 = await shown();
  ok('1. Settings, Notation: preset All allowed, six ticks, seven eyes, four headings', s0.preset === 'All allowed' && Object.keys(s0.rows).length === 6 && Object.keys(s0.eyes).length === 7 && s0.heads === 'Limits|New maps start with|Proposed extensions|On CellDesigner maps', s0);
  ok('1. All allowed: every eye open, no limit ticked, Demerging arcs ticked, Process Description only named so', Object.keys(s0.eyes).every(function (k) { return s0.eyes[k]; }) && !s0.rows.cdc && !s0.rows.sbgn && !s0.rows.rn && s0.fan && s0.pdo === 'Process Description only', s0);
  ok('1. All allowed, the default: Process on its line and Circles ticked', s0.bead && s0.ring, s0);
  ok('2. the panel: every notation tick, Demerging arcs, no Show sites; the fold names All allowed', p0.pcdc && p0.psbgn && p0.pstrict && p0.pbind && p0.pclone && p0.pfan && !p0.psites && p0.fold === 'All allowed', p0);
  await page.click('.m2-ri[data-win="edit"]'); await page.waitForTimeout(300);
  await page.click('.m2-ed-pfoldb'); await page.waitForTimeout(300);
  var fc = await page.evaluate(function () { return document.querySelector('.m2-ed-pfoldin').hidden && document.querySelector('.m2-ed-pfoldb').getAttribute('aria-expanded') === 'false' && !localStorage.getItem('atlas-ed-notation-open'); });
  await page.click('.m2-ed-pfoldb'); await page.waitForTimeout(300);
  ok('2. the fold closes and opens again, kept in this browser', fc && await page.evaluate(function () { return !document.querySelector('.m2-ed-pfoldin').hidden && localStorage.getItem('atlas-ed-notation-open') === 'on'; }));
  var ft = function () { return page.evaluate(function () { var n = window.m2EditNow && window.m2EditNow(); return n ? n.text : ''; }); };
  await page.click('.m2-ed-psbgn input'); await page.waitForTimeout(600); var t1 = await ft();
  await page.click('.m2-ed-psbgn input'); await page.waitForTimeout(600);
  await page.click('.m2-ed-pstrict input'); await page.waitForTimeout(600); var t2 = await ft();
  await page.mouse.click(700, 880); await page.keyboard.press('Meta+z'); await page.waitForTimeout(700); var t3 = await ft();
  ok('2b. the limits kept in the SBGN-ML file: Strict SBGN, then Process Description only, Cmd+Z takes the last back', /strict-sbgn="on"/.test(t1) && /strict-sbgn="off"/.test(t2) && /pd-only="on"/.test(t2) && !/pd-only="on"/.test(t3) && !(await page.isChecked('.m2-ed-pstrict input')), [t1.match(/<drawing[^>]*>/), t2.match(/<drawing[^>]*>/), t3.match(/<drawing[^>]*>/)]);
  await page.click('.m2-ri[data-win="set"]'); await page.waitForTimeout(400);
  await choose('Learning SBGN');
  var s1 = await set(), p1 = await shown();
  ok('3. Learning SBGN: every eye crossed; Strict SBGN, Process Description only, association, clone markers, the unit on; Demerging arcs off', Object.keys(s1.eyes).every(function (k) { return !s1.eyes[k]; }) && s1.rows.sbgn && s1.rows.rn && s1.rows.bind && s1.rows.clone && s1.rows.prot && s1.cdsbgn && !s1.fan, s1);
  ok('3. Learning SBGN: Process on its line and Circles off, kept so', !s1.bead && !s1.ring && await page.evaluate(function () { return localStorage.getItem('atlas-proposed-bead') === 'off' && localStorage.getItem('atlas-proposed-circle') === 'off'; }), s1);
  ok('3. Learning SBGN panel: no tick, the fold names Learning SBGN', !p1.pcdc && !p1.psbgn && !p1.pstrict && !p1.pbind && !p1.pclone && !p1.pfan && p1.fold === 'Learning SBGN', p1);
  ok('3. kept: Replace on, Demerging arcs off', await page.evaluate(function () { return localStorage.getItem('atlas-cd-sbgn-open') === 'on' && localStorage.getItem('atlas-proposed-fanout') === 'off'; }));
  await undo();
  var s2 = await set(), p2 = await shown();
  ok('4. Cmd+Z: All allowed again, one step', s2.preset === 'All allowed' && s2.bead && s2.ring && JSON.stringify(s2.rows) === JSON.stringify(s0.rows) && JSON.stringify(p2) === JSON.stringify(p0), { s: s2, p: p2 });
  await choose('CellDesigner');
  var s4b = await set();
  ok('6. CellDesigner: Process on its line and Circles off', !s4b.bead && !s4b.ring, s4b);
  var p4 = await shown();
  ok('6. CellDesigner panel: no tick, the fold names CellDesigner', !p4.pcdc && !p4.psbgn && !p4.pstrict && !p4.pbind && !p4.pclone && !p4.pfan && p4.fold === 'CellDesigner', p4);
  await page.click('#m2-setwin .m2-set-eye[data-k="cdc"]'); await page.waitForTimeout(500);
  var s5 = await set(), p5 = await shown();
  ok('7. an eye changed: Custom, CellDesigner compatible in the panel', s5.preset === 'Custom' && s5.eyes.cdc && p5.pcdc && p5.fold === 'Custom', { s: s5, p: p5 });
  await undo();
  ok('7. Cmd+Z: CellDesigner again', (await set()).preset === 'CellDesigner' && !(await shown()).pcdc);
  await choose('All allowed');
  await page.click('.m2-ri[data-win="edit"]'); await page.waitForTimeout(400); await page.click('.m2-ed-pfan input'); await page.waitForTimeout(400); await page.click('.m2-ri[data-win="set"]'); await page.waitForTimeout(400);
  var s6 = await set();
  ok('8. the panel tick sets Settings, Demerging arcs (off, Custom)', !s6.fan && s6.preset === 'Custom' && await page.evaluate(function () { return localStorage.getItem('atlas-proposed-fanout') === 'off'; }), s6);
  await choose('All allowed');
  await page.click('#m2-set-ring'); await page.waitForTimeout(300);
  var s6b = await set();
  ok('8b. Circles unticked under All allowed: Custom, kept off', !s6b.ring && s6b.bead && s6b.preset === 'Custom' && await page.evaluate(function () { return localStorage.getItem('atlas-proposed-circle') === 'off'; }), s6b);
  await undo();
  var s6c = await set();
  ok('8b. Cmd+Z: Circles ticked, All allowed again', s6c.ring && s6c.preset === 'All allowed', s6c);
  await page.click('#m2-setwin input[data-n="sbgn"]'); await page.waitForTimeout(400);
  await page.click('#m2-setwin .m2-set-eye[data-k="sbgn"]'); await page.waitForTimeout(400);
  ok('9. Strict SBGN on and hidden: the editor keeps to it', await page.evaluate(function () { var n = JSON.parse(localStorage.getItem('atlas-notation') || '{}'); return !!n.val && n.val.sbgn === true && n.show.sbgn === false; }) && !(await shown()).psbgn && (await set()).rows.rn !== undefined);
  ok('9. Process Description only pale in Settings while Strict SBGN is ticked', await page.evaluate(function () { return document.querySelector('#m2-setwin input[data-n="rn"]').closest('.m2-set-nrow').classList.contains('m2-set-npale'); }));
  await choose('All allowed');
  ok('10. Display\'s Hide clone markers does not take the panel\'s tick away', await (async function () {
    await page.click('#m2-set-clones'); await page.waitForTimeout(400);
    var p = await shown(); await page.click('#m2-set-clones'); await page.waitForTimeout(300); return p.pclone;
  })());
  await page.click('#m2-set-hsites'); await page.waitForTimeout(400);
  var h1 = await page.evaluate(function () { return document.getElementById('m2-set-hsites').checked && localStorage.getItem('atlas-hide-sites') === 'on'; }), s7 = await set();
  await undo();
  var h2 = await page.evaluate(function () { return !document.getElementById('m2-set-hsites').checked && !localStorage.getItem('atlas-hide-sites'); });
  ok('10. Hide sites ticked then Cmd+Z: kept and undone, the preset untouched', h1 && h2 && s7.preset === 'All allowed', [h1, h2, s7.preset]);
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
