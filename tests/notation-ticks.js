// The map's own notation ticks in the Edit window (editor/src/sbcreate.js sbNotation): Association and dissociation and
// Clone markers, shown on an SBGN-ML Process Description map where Settings allows them, ticked as the file has them;
// a tick rewrites the file and the drawing in one undo step; clone markers a section of their own, the colour by its
// code or the picker, its transparency in percent (kept in the file as #RRGGBBAA); its eye crossed in Settings,
// Notation, the map's tick is not offered.
//   node tests/notation-ticks.js <base address> <clone of the site's data repository> [map id] [--local]
// --local: the editor, the viewer and the converter's scripts of the working tree routed into the live page.
require('./lib/side-left.js');
require('./lib/show-hidden.js');
require('./lib/notation-open.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), cp = require('child_process');
var args = process.argv.slice(2).filter(function (a) { return a !== '--local'; }), local = process.argv.indexOf('--local') > 0;
var base = args[0] || 'https://viewer-source.github.io/', data = args[1], id = args[2] || 'mapk-cascade-orthogonal', here = path.join(__dirname, '..');
if (!data) { console.log('usage: node tests/notation-ticks.js <base address> <clone of the data repository> [map id] [--local]'); process.exit(2); }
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
  var file = function () { return page.evaluate(function () { var n = window.m2EditNow && window.m2EditNow(); return n ? n.text : ''; }); };
  var ticks = function () { return page.evaluate(function () {
    var q = function (s) { return document.querySelector(s); };
    return { bind: !q('.m2-ed-pbind').hidden, bindOn: q('.m2-ed-pbind input').checked, clone: !q('.m2-ed-pclone').hidden, cloneOn: q('.m2-ed-pclone input[type="checkbox"]').checked, colour: !q('.m2-ed-pccol').hidden, head: q('.m2-ed-pclone .m2-ed-phyb').textContent, swatch: q('.m2-ed-pccol input[type="color"]').value };
  }); };
  var count = function (t, re) { var m = t.match(/<([\w.-]+:)?map[\s>][\s\S]*?<\/([\w.-]+:)?map>/); return ((m ? m[0] : t).match(re) || []).length; };   // the first map: the one the viewer shows
  var svg = function () { return page.evaluate(function () { var n = window.m2EditNow && window.m2EditNow(); return n ? n.svg || '' : ''; }); };
  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.setItem('atlas-edit-token', 'test-token'); localStorage.setItem('atlas-edit-level', 'full'); localStorage.removeItem('atlas-hide-binding'); localStorage.removeItem('atlas-hide-clones'); });
  await require('./lib/open-map.js').byAddress(page, base, id);
  await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 }); await page.waitForTimeout(2500);
  await page.click('.m2-ri[data-win="edit"]');
  await page.waitForFunction(function () { return !!(window.m2EditNow && window.m2EditNow()); }, null, { timeout: 30000 }); await page.waitForTimeout(2000);
  var t0 = await file(), c0 = count(t0, /<clone[\s/>]/g), a0 = count(t0, /class="(association|dissociation)"/g), k = await ticks();
  ok('both ticks offered', k.bind && k.clone, k);
  ok('clone markers apart, one tick line', k.head === 'Show clone markers', k.head);
  ok('ticked as the file has them', k.cloneOn === c0 > 0 && k.bindOn === a0 > 0, { clones: c0, bindings: a0, ticks: k });
  // Association and dissociation: on, then undone
  if (!k.bindOn) {
    await page.click('.m2-ed-pbind input'); await page.waitForTimeout(1500);
    var t1 = await file(), a1 = count(t1, /class="(association|dissociation)"/g);
    ok('ticked: kept in the file', /<drawing [^>]*association="on"/.test(t1), a1 + ' bindings found');
    if (a1) ok('and drawn', /sbgn-association|sbgn-dissociation/.test(await svg()));
    await page.keyboard.press('Meta+z'); await page.waitForTimeout(1500);
    ok('Cmd+Z: the file as before', (await file()) === t0);
    ok('Cmd+Z: unticked again', !(await ticks()).bindOn);
    await page.keyboard.press('Meta+Shift+z'); await page.waitForTimeout(1500);
    ok('redo: ticked again', (await ticks()).bindOn && (await file()) === t1);
    await page.keyboard.press('Meta+z'); await page.waitForTimeout(1500);
  }
  else {
    await page.click('.m2-ed-pbind input'); await page.waitForTimeout(1500);
    var u1 = await file();
    ok('unticked: every binding written as a process', count(u1, /class="(association|dissociation)"/g) === 0 && /<drawing [^>]*association="off"/.test(u1));
    ok('and drawn as one', !/class="sbgn-(association|dissociation)"/.test(await svg()));
    await page.click('.m2-ed-pbind input'); await page.waitForTimeout(1500);
    var u2 = await file();
    ok('ticked again: the same bindings found', count(u2, /class="(association|dissociation)"/g) === a0 && /class="sbgn-(association|dissociation)"/.test(await svg()), count(u2, /class="(association|dissociation)"/g));
    await page.keyboard.press('Meta+z'); await page.waitForTimeout(1500);
    await page.keyboard.press('Meta+z'); await page.waitForTimeout(1500);
    ok('Cmd+Z: the file as before', (await file()) === t0);
  }
  // Clone markers: off and on
  if (k.cloneOn) {
    await page.click('.m2-ed-pclone input[type="checkbox"]'); await page.waitForTimeout(1500);
    var t2 = await file();
    ok('unticked: markers out of the file', count(t2, /<clone[\s/>]/g) === 0 && /<drawing [^>]*clones="off"/.test(t2));
    ok('and out of the drawing', !/sbgn-clone/.test(await svg()));
    ok('the colour field hidden', !(await ticks()).colour);
    await page.click('.m2-ed-pclone input[type="checkbox"]'); await page.waitForTimeout(1500);
    var t3 = await file();
    ok('ticked: markers back', count(t3, /<clone[\s/>]/g) > 0 && /sbgn-clone/.test(await svg()), count(t3, /<clone[\s/>]/g));
  } else {
    await page.click('.m2-ed-pclone input[type="checkbox"]'); await page.waitForTimeout(1500);
    ok('ticked: markers written', count(await file(), /<clone[\s/>]/g) > 0);
  }
  ok('the colour field shown', (await ticks()).colour);
  var T = '.m2-ed-pccol input[type="text"]', N = '.m2-ed-pccol input[type="number"]';
  var setF = async function (sel, v) { await page.fill(sel, v); await page.press(sel, 'Enter'); await page.waitForTimeout(1500); };
  var fields = function () { return page.evaluate(function () { var q = function (s) { return document.querySelector('.m2-ed-pccol ' + s).value; }; return [q('input[type="text"]'), q('input[type="number"]'), q('input[type="color"]')]; }); };
  await setF(T, '#3366CC80');
  ok('a code with opacity kept whole in the file', /clone-colour="#3366CC80"/.test(await file()));
  ok('and drawn', /fill="#3366CC" fill-opacity="0\.5/i.test(await svg()));
  ok('shown as the colour and 50 %', JSON.stringify(await fields()) === JSON.stringify(['#3366CC', '50', '#3366cc']), await fields());
  await setF(T, 'nonsense');
  ok('a wrong colour changes nothing', /clone-colour="#3366CC80"/.test(await file()));
  await setF(N, '25');
  ok('transparency 25 %: alpha BF', /clone-colour="#3366CCBF"/.test(await file()));
  await setF(T, '#CC0000');
  ok('a new colour keeps the transparency', /clone-colour="#CC0000BF"/.test(await file()));
  await page.evaluate(function () { var p = document.querySelector('.m2-ed-pccol input[type="color"]'); p.value = '#00aa00'; p.dispatchEvent(new Event('change', { bubbles: true })); });
  await page.waitForTimeout(1500);
  ok('the picker keeps it too', /clone-colour="#00AA00BF"/.test(await file()));
  await page.keyboard.press('Meta+z'); await page.waitForTimeout(1500);
  ok('Cmd+Z: the colour before', /clone-colour="#CC0000BF"/.test(await file()));
  await setF(N, '0');
  ok('transparency 0: solid, six digits', /clone-colour="#CC0000"/.test(await file()));
  await setF(N, '150');
  ok('above 100 taken as 100', /clone-colour="#CC000000"/.test(await file()));
  await setF(T, '');
  var f0 = await fields();
  ok('emptied: the default grey, solid', !/clone-colour="#/.test(await file()) && f0[1] === '0' && f0[2] === '#bdbdbd', f0);
  await setF(N, '50');
  ok('transparency on the default grey', /clone-colour="#BDBDBD80"/.test(await file()));
  if (process.env.SHOT) await page.locator('#m2-editwin').screenshot({ path: process.env.SHOT });
  // Settings, Notation: its eye crossed, the map's tick not offered (Display's tick draws maps read only)
  await page.evaluate(function () { localStorage.setItem('atlas-notation', JSON.stringify({ show: { bind: false } })); });
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(function () { return !!(window.m2EditNow && window.m2EditNow()); }, null, { timeout: 30000 }).catch(function () {});
  await page.waitForTimeout(2500);
  var k2 = await page.evaluate(function () { var e = document.querySelector('.m2-ed-pbind'); return e ? e.hidden : null; });
  ok('not in the panel (Settings, Notation): no tick', k2 === true || k2 === null, k2);
  await page.evaluate(function () { localStorage.removeItem('atlas-notation'); });
  ok('no page errors', !errs.length, errs.slice(0, 3));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
