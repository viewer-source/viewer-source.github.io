// Confetti on an SBGN-ML map (sbcreate.js sbConfLine, create.js defOf): every process and logic gate stays white and its
// outline gets a colour of its own, of the lines' kind (create.js confettiLine, HSL 70% / 42%), never black; empty sets,
// compartments and entities as before. On SREBP signalling, in a fresh page: Confetti chosen, every process outlined so;
// then a process and an AND gate placed: each white with an outline of its own. Mist and sage puts the outlines back to
// black. Read from the map's SBGN-ML (its render styles). Nothing is saved (no token). No script error.
//   node tests/confetti-outlines.js [base address] [viewer folder: its editor served in place of the page's]
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');
require('./lib/side-left.js');
var chromium = require('playwright').chromium, fs = require('fs'), path = require('path');
var base = process.argv[2] || 'https://viewer-source.github.io/', local = process.argv[3], bad = 0;
var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
var LINE = function (x) { var c = [1, 3, 5].map(function (k) { return parseInt(x.substr(k, 2), 16) / 255; }), mx = Math.max.apply(0, c), mn = Math.min.apply(0, c), l = (mx + mn) / 2; return Math.abs(l - .42) < .01; };
(async function () {
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [];
  if (local) {
    var ed = require('./editor-now.js')(local);
    await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
    await page.route(/\/renderers\/converter\/(sbgn_edit|cd_make)\.js/, function (r) { var f = /(sbgn_edit|cd_make)\.js/.exec(r.request().url())[0]; r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'renderers/converter', f), 'utf8') }); });
  }
  page.on('pageerror', function (e) { errs.push(e.message); });
  await page.goto(await mapAddr.url(base + '#test-srebp-sbgn'), { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.removeItem('atlas-edit-map-choices'); });
  await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 });
  await page.click('.m2-ri[data-win="edit"]');
  var dd = '#m2-editwin .m2-ed-pmap tr[data-k="cols"] .m2-ed-pdd';
  await page.waitForSelector(dd, { state: 'visible', timeout: 30000 }); await settle(page, 2000);
  var pick = async function (name) { await page.click(dd); await settle(page, 200); await page.click('body > .m2-ed-pdl button:has-text("' + name + '")'); await settle(page, 2500); };
  // { glyph id: [class, fill, stroke] } for the glyphs of the classes asked, from the SBGN-ML's render styles
  var looks = function (classes) { return page.evaluate(function (cl) {
    var d = new DOMParser().parseFromString(window.m2EditNow().text, 'application/xml'), all = Array.from(d.getElementsByTagName('*'));
    var attr = function (e, n) { var a = Array.from(e.attributes).filter(function (x) { return x.localName === n; })[0]; return a && a.value; };
    var col = {}; all.filter(function (e) { return e.localName === 'colorDefinition'; }).forEach(function (e) { col[attr(e, 'id')] = attr(e, 'value'); });
    var val = function (v) { return v == null ? null : String(col[v] || v).toLowerCase().slice(0, 7); };
    var st = all.filter(function (e) { return e.localName === 'style'; }), o = {};
    all.filter(function (e) { return e.localName === 'glyph' && cl.indexOf(attr(e, 'class')) >= 0; }).forEach(function (g) {
      var id = attr(g, 'id'), s = st.filter(function (e) { return (' ' + (attr(e, 'idList') || '') + ' ').indexOf(' ' + id + ' ') >= 0; }).pop(), gg = s && s.firstElementChild;
      o[id] = [attr(g, 'class'), gg ? val(attr(gg, 'fill')) : null, gg ? val(attr(gg, 'stroke')) : null];
    });
    return o;
  }, classes); };
  var PROC = ['process', 'omitted process', 'uncertain process', 'association', 'dissociation', 'and', 'or', 'not'];
  await pick('Confetti');
  var L = await looks(PROC), ids = Object.keys(L), strokes = ids.map(function (k) { return L[k][2]; });
  ok('Confetti: the map has processes', ids.length >= 5, String(ids.length));
  ok('Confetti: every process white', ids.every(function (k) { return !L[k][1] || L[k][1] === '#ffffff'; }), ids.map(function (k) { return L[k][1]; }).join(' '));
  ok('Confetti: every process outlined in a line colour (lightness 42%)', strokes.every(function (s) { return s && s !== '#000000' && LINE(s); }), strokes.join(' '));
  ok('Confetti: each outline its own', new Set(strokes).size === strokes.length, strokes.join(' '));
  var E = await looks(['source and sink', 'compartment']);
  ok('Confetti: empty sets and compartments black-outlined', Object.keys(E).every(function (k) { return !E[k][2] || E[k][2] === '#000000' || E[k][2] === '#555555'; }), Object.keys(E).map(function (k) { return E[k][2]; }).join(' '));
  var placed = async function (sign, x) {
    var b4 = await page.$$eval('#m2-img [data-n]', function (l) { return l.map(function (n) { return n.getAttribute('data-n'); }); });
    await page.click('#m2-editwin button[data-make="' + sign + '"]'); await page.mouse.click(x, 820); await settle(page, 1000); await page.keyboard.press('Escape');
    return (await page.$$eval('#m2-img [data-n]', function (l) { return l.map(function (n) { return n.getAttribute('data-n'); }); })).filter(function (n) { return b4.indexOf(n) < 0; })[0];
  };
  var pid = await placed('process', 900), gid = await placed('and', 1000);
  var N = await looks(PROC);
  [['a process placed', pid], ['an AND gate placed', gid]].forEach(function (q) {
    var v = N[q[1]];
    ok('Confetti: ' + q[0] + ', white with an outline of its own', !!v && (!v[1] || v[1] === '#ffffff') && !!v[2] && v[2] !== '#000000' && LINE(v[2]) && strokes.indexOf(v[2]) < 0, q[1] + ' ' + JSON.stringify(v));
  });
  await pick('Mist and sage');
  var M = await looks(PROC);
  ok('Mist and sage: process and gate outlines black again', Object.keys(M).every(function (k) { return !M[k][2] || M[k][2] === '#000000'; }), Object.keys(M).map(function (k) { return M[k][2]; }).join(' '));
  ok('no script error', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok'); process.exit(bad ? 1 : 0);
})();
