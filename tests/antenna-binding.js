// Association and dissociation take a process's Properties (create.js HUB_KINDS, sbcreate.js hubGroup): selected, each
// shows Size (one measure, always square, as a process) and Antenna with Set as default, Apply to all of this kind and Standard size; Antenna typed sets
// its ports only and Undo takes it back; Standard size gives what a process gets (20 by 20, antenna 10, at the map's scale). On the neuro-muscular
// junction (SBGN-ML, two associations and a dissociation with ports). Read from the SBGN-ML text the editor would save.
// Nothing is saved (no token). No script error.
//   node tests/antenna-binding.js --data=<clone of the data repository> [address] [viewer folder: its editor and renderers served in place of the page's]
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var { chromium } = require('playwright');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var OM = require('./lib/open-map.js'), argv = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });   // --data=... is no address or folder
var url = argv[0] || 'https://viewer-source.github.io/#neuronal-muscle-signalling-sbgn', local = argv[1], base = url.split('#')[0], ref = url.split('#')[1] || '', fs = require('fs'), path = require('path');
var X = require('@xmldom/xmldom');
function hubs(s) {   // { id: { cls, w, h, ant, font } } of the processes and gates of SBGN-ML text s
  var d = new X.DOMParser().parseFromString(s, 'application/xml'), out = {}, font = {};
  var att = function (el, k) { var a = Array.prototype.filter.call(el.attributes, function (q) { return q.localName === k; })[0]; return a ? a.value : null; };   // a render attribute, prefixed or not
  Array.prototype.forEach.call(d.getElementsByTagNameNS('*', 'style'), function (st) {
    var g = st.getElementsByTagNameNS('*', 'g')[0], f = g && att(g, 'font-size');
    if (f) (att(st, 'idList') || '').split(/\s+/).forEach(function (i) { font[i] = +f; });
  });
  Array.prototype.forEach.call(d.getElementsByTagNameNS('*', 'glyph'), function (g) {
    var c = g.getAttribute('class') || '';
    if (!/^(process|association|dissociation)$/.test(c)) return;
    var b = Array.prototype.filter.call(g.childNodes, function (k) { return k.localName === 'bbox'; })[0], x = +b.getAttribute('x'), y = +b.getAttribute('y'), w = +b.getAttribute('w'), h = +b.getAttribute('h');
    var ant = null;
    Array.prototype.filter.call(g.childNodes, function (k) { return k.localName === 'port'; }).forEach(function (p) {
      var dx = Math.abs(+p.getAttribute('x') - x - w / 2), dy = Math.abs(+p.getAttribute('y') - y - h / 2), L = dx >= dy ? dx - w / 2 : dy - h / 2;
      if (ant == null || L > ant) ant = Math.round(L * 100) / 100;
    });
    out[g.getAttribute('id')] = { cls: c, w: w, h: h, ant: ant, font: font[g.getAttribute('id')] };
  });
  return out;
}
(async function () {
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [], bad = 0;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  if (local) {
    var ed = require('./editor-now.js')(local);
    await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
    await page.route('**/renderers/converter/*.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'renderers/converter', new URL(r.request().url()).pathname.split('/').pop()), 'utf8') }); });
    await page.route('**/renderers/yrender/yrender.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'renderers/yrender/yrender.js'), 'utf8') }); });
  }
  page.on('pageerror', function (e) { errs.push(e.message); });
  var now = async function () { return hubs(await page.evaluate(function () { return window.m2EditNow().text; })); };
  await OM.open(page, base, ref);
  await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
  if (!(await page.$('#m2-editwin:visible'))) await page.click('.m2-ri[data-win="edit"]');
  await page.waitForFunction(function () { return !!(window.m2EditNow && window.m2EditNow()); }, null, { timeout: 30000 }); await settle(page, 3000);
  var spot = function (id) { return page.$eval('#m2-img [data-n="' + id + '"]', function (g) { var r = g.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); };
  var pick = async function (id) { await page.keyboard.press('Escape'); await page.mouse.click(10, 880); var P = await spot(id); await page.mouse.click(P[0], P[1]); await settle(page, 500); };
  var shown = function (sel) { return page.$eval(sel, function (x) { return !x.hidden && !x.closest('[hidden]'); }); };
  var rows = function () { return page.$$eval('.m2-ed-pnode tr[data-k]', function (l) { return l.filter(function (r) { return !r.hidden && !r.closest('[hidden]'); }).map(function (r) { return r.dataset.k; }); }); };
  var type = async function (k, v) { await page.fill('#m2-ed-' + k, v); await page.press('#m2-ed-' + k, 'Enter'); await settle(page, 1500); };
  var undo = async function () { await page.keyboard.press('Escape'); await page.mouse.click(10, 880); await page.keyboard.press('Control+z'); await settle(page, 1500); };
  var H0 = await now(), bind = Object.keys(H0).filter(function (i) { return /^(association|dissociation)$/.test(H0[i].cls) && H0[i].ant != null; }), procs = Object.keys(H0).filter(function (i) { return H0[i].cls === 'process' && H0[i].ant != null; });
  ok('the map has an association and a dissociation with ports', bind.some(function (i) { return H0[i].cls === 'association'; }) && bind.some(function (i) { return H0[i].cls === 'dissociation'; }), JSON.stringify(H0));
  for (var a of [bind.filter(function (i) { return H0[i].cls === 'association'; })[0], bind.filter(function (i) { return H0[i].cls === 'dissociation'; })[0]]) {
    await pick(a);
    var r = await rows();
    ok((H0[a].cls === 'association' ? 'an ' : 'a ') + H0[a].cls + ' shows Size and Antenna, no Height', ['w', 'ant'].every(function (k) { return r.indexOf(k) >= 0; }) && r.indexOf('h') < 0 && (await page.$eval('label[for="m2-ed-w"]', function (l) { return l.textContent; })) === 'Size', r.join(','));
    ok('its Antenna shows its length', (await page.inputValue('#m2-ed-ant')) === String(H0[a].ant), await page.inputValue('#m2-ed-ant'));
    ok('Set as default, Apply to all of this kind and Standard size shown', (await shown('.m2-ed-pdef')) && (await shown('.m2-ed-pall')) && (await shown('.m2-ed-pstd')));
  }
  a = bind[0];
  await pick(a); await type('ant', '10'); var H = await now();
  ok('Antenna 10 set on it', H[a].ant === 10, JSON.stringify(H[a]));
  ok('the others keep theirs', bind.concat(procs).filter(function (i) { return i !== a; }).every(function (i) { return H[i].ant === H0[i].ant; }));
  await undo(); H = await now();
  ok('Undo takes it back', H[a].ant === H0[a].ant, JSON.stringify(H[a]));
  await pick(a); await page.click('.m2-ed-pstd'); await settle(page, 1500); H = await now();
  var q = procs[0]; await pick(q); await page.click('.m2-ed-pstd'); await settle(page, 1500); var Q = (await now())[q]; await undo(); await undo();
  ok('Standard size: the size and antenna a process gets (20 and 10 at the map\u2019s scale)', H[a].w === Q.w && H[a].h === Q.h && H[a].ant === Q.ant && Math.abs(H[a].ant * 2 - H[a].w) < 0.01, JSON.stringify([H[a], Q]));
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
