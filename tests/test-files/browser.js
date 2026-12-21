// The browser part of the test files' runner (phase B, B5): every group file, and every small file a group leaves alone,
// added by Add map from file as a person outside adds one (lib/open-map.js byFile), opened in the Edit window, and its
// drawing there compared, node by node and line by line (the editor's data-n and data-e groups), with the windowless
// drawing of the same file (draw.js, the build's renderers), both measured in the same page (getBBox, the map's own
// units): a part missing in the editor, its texts other, or the box of its shapes (texts apart: their width is the
// browser's font against the build's estimate) off by more than the row's tolerance (exact: 0.05, else 1), is red.
// A group file's red frame is opened again alone, its small file against its own windowless drawing: red alone is the
// row's red; passing alone, the difference is the group's (said, counted apart). Between cases the Edit window is
// closed and the next file added, with no reload; the page's pending work waited for by settle(page).
// Results per format: passed, red; the run time printed. A red not in tests/known-red.tsv (as test-files/<name>) fails.
//   node tests/test-files/browser.js <the test files' folder> [base address] [--local] [--group=<name>] [--cards] [--json=<out>]
// --local: the editor and the renderers of the working tree routed into the live page (bundled from editor/src/ by
// editor-now.js). --cards: the format cards (<format>/card*.frames.json, C3) in place of the group files, each card
// opened once and every frame compared with its concept file's windowless drawing; a red frame is opened again as its
// concept file, so a fault shows in both (named <card>#<concept>, known as test-files/<card>#<concept>). The quick
// check's browser part (tests/test-files/quick.js).
var fs = require('fs'), path = require('path'), os = require('os');
var { chromium } = require('playwright');
var D = require('./draw.js'), OM = require('../lib/open-map.js'), settle = require('../lib/settle.js');
var args = process.argv.slice(2), pos = args.filter(function (a) { return !a.startsWith('--'); });
function opt(n) { return (args.find(function (a) { return a.startsWith('--' + n + '='); }) || '').slice(n.length + 3); }
var root = pos[0], base = pos[1] || 'https://viewer-source.github.io/', local = args.indexOf('--local') >= 0, cardsOnly = args.indexOf('--cards') >= 0, only = opt('group'), jsonOut = opt('json');
if (!root) { console.log('usage: node tests/test-files/browser.js <the test files\' folder> [base address] [--local] [--group=<name>] [--json=<out>]'); process.exit(2); }
root = path.resolve(root);
var here = path.join(__dirname, '..', '..');

function catalogue() {
  var L = fs.readFileSync(path.join(root, 'catalogue.tsv'), 'utf8').split('\n').filter(Boolean), head = L.shift().split('\t'), out = {};
  L.forEach(function (l) { var f = l.split('\t'), r = {}; head.forEach(function (h, j) { r[h] = f[j] || ''; }); out[r.name] = r; });
  return out;
}
function smallFile(r) {   // <folder>/<name>.<ext>, as groups.py finds it
  var d = path.join(root, r.folder);
  if (!fs.existsSync(d)) return null;
  var hit = fs.readdirSync(d).filter(function (f) { return f.indexOf(r.name + '.') === 0 && f.indexOf('.expected.') < 0 && !/\.frames\.json$/.test(f) && f.slice(r.name.length + 1).indexOf('.') < 0; }).sort()[0];
  return hit ? path.join(d, hit) : null;
}
function tolOf(r) { return /^exact/.test((r && r.tolerance) || '') ? 0.05 : 1; }

// the cases: each group file with its frames, then each small file left alone
function cards(cat) {
  var out = [], EXT = { 'CellDesigner': '.xml', 'SBML': '.xml', 'GraphML': '.graphml' };
  fs.readdirSync(root).filter(function (d) { return fs.existsSync(path.join(root, d)) && fs.statSync(path.join(root, d)).isDirectory(); }).sort().forEach(function (d) {
    fs.readdirSync(path.join(root, d)).filter(function (f) { return /^card.*\.frames\.json$/.test(f); }).sort().forEach(function (f) {
      var fr = JSON.parse(fs.readFileSync(path.join(root, d, f), 'utf8'));
      if (only && fr.group !== only) return;
      var g = path.join(root, fr.group + (EXT[fr.format] || '.sbgn'));
      if (fr.frames.length && fs.existsSync(g)) out.push({ name: fr.group, file: g, format: fr.format, card: true, frames: fr.frames.map(function (x) { return { name: x.name, prefix: x.prefix, file: path.join(root, x.file), tol: tolOf(cat[x.name]) }; }) });
    });
  });
  return out;
}
function cases(cat) {
  if (cardsOnly) return cards(cat);
  var dir = path.join(root, 'ours', 'groups'), out = [];
  if (!fs.existsSync(dir)) return out;
  fs.readdirSync(dir).filter(function (f) { return /\.frames\.json$/.test(f); }).sort().forEach(function (f) {
    var fr = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    if (only && fr.group !== only) return;
    var ext = { 'CellDesigner': '.xml', 'SBML': '.xml', 'GraphML': '.graphml' }[fr.format] || '.sbgn', g = path.join(dir, fr.group + ext);
    if (fr.frames.length && fs.existsSync(g)) out.push({ name: fr.group, file: g, format: fr.format, frames: fr.frames.map(function (x) { return { name: x.name, prefix: x.prefix, file: path.join(root, x.file), tol: tolOf(cat[x.name]) }; }) });
    (fr.alone || []).forEach(function (a) { var r = cat[a.name], p = r && smallFile(r); if (p) out.push({ name: a.name, file: p, format: fr.format, tol: tolOf(r), group: fr.group }); });
  });
  return out;
}

// every data-n and data-e group's box in an svg element of the page: { 'n:<id>': [x, y, w, h] }
function boxesIn(sel) {
  var svg = document.querySelector(sel), out = {};
  if (!svg) return null;
  svg.querySelectorAll('[data-n],[data-e]').forEach(function (g) {
    if (g.parentNode.closest && g.parentNode.closest('[data-n],[data-e]')) return;   // a part inside another's group is its owner's
    if (g.classList && (g.classList.contains('m2-ed-copy') || g.classList.contains('m2-ed-ringlit'))) return;   // the editor's own marks
    var k = (g.hasAttribute('data-n') ? 'n:' + g.getAttribute('data-n') : 'e:' + g.getAttribute('data-e'));
    // the shapes' box with the texts out of it (a text's width is the browser's font, the build's an estimate), the
    // texts by their content
    var ts = Array.prototype.slice.call(g.querySelectorAll('text')), was = ts.map(function (t) { return t.style.display; });
    ts.forEach(function (t) { t.style.display = 'none'; });
    var b = null;
    try { var bb = g.getBBox(); if (bb.width || bb.height) b = [bb.x, bb.y, bb.width, bb.height]; } catch (e) {}
    ts.forEach(function (t, i) { t.style.display = was[i]; });
    out[k] = { box: b, text: ts.map(function (t) { return t.textContent.replace(/\s+/g, ' ').trim(); }).filter(Boolean).join(' | ') };
  });
  return out;
}
// the windowless drawing put in the page out of sight, measured, taken out
async function windowless(page, svg) {
  return page.evaluate(function (a) {
    var d = document.createElement('div'); d.id = 'tf-windowless'; d.style.cssText = 'position:absolute;left:-100000px;top:0;width:10px;height:10px;overflow:hidden';
    d.innerHTML = a.svg; document.body.appendChild(d);
    var out = (new Function('sel', 'return (' + a.fn + ')(sel)'))('#tf-windowless svg');
    d.remove();
    return out;
  }, { svg: svg, fn: boxesIn.toString() });
}
// the parts of want differing in got: [why] (prefix: only those parts)
function compare(want, got, prefix, tol) {
  var bad = [], mine = Object.keys(want).filter(function (k) { return !prefix || k.indexOf(prefix) >= 0; });
  if (!mine.length) return ['no part measured in the windowless drawing'];   // nothing compared never passes
  Object.keys(want).forEach(function (k) {
    if (prefix && k.indexOf(prefix) < 0) return;
    var w = want[k], g = got[k];
    if (g === undefined) { bad.push(k + ' missing in the editor'); return; }
    if (w.text !== g.text) { bad.push(k + ' text "' + g.text.slice(0, 40) + '", windowless "' + w.text.slice(0, 40) + '"'); return; }
    var a = w.box, b = g.box;
    if (!a || !b) { if (!a !== !b) bad.push(k + ' shapes in one drawing only'); return; }
    for (var i = 0; i < 4; i++) if (Math.abs(a[i] - b[i]) > tol) { bad.push(k + ' box ' + b.map(function (v) { return +v.toFixed(2); }).join(',') + ', windowless ' + a.map(function (v) { return +v.toFixed(2); }).join(',')); return; }
  });
  return bad;
}

var uniq = fs.mkdtempSync(path.join(os.tmpdir(), 'test-files-names-'));
async function openInEditor(page, file) {
  // added under a name of its own (its folder in it): two files of one name (sbgn-af/card-2, sbgn-pd/card-2) would
  // otherwise be listed under one name and the second never shown as added
  var named = path.join(uniq, path.relative(root, file).replace(/[\\/]/g, '--'));
  fs.copyFileSync(file, named);
  var s = await OM.byFile(page, base, named);
  await settle(page, 2500);
  await page.click('.m2-ri[data-win="edit"]');
  await page.waitForFunction(function (id) { var n = window.m2EditNow && window.m2EditNow(); return !!(n && n.id === id); }, s.id, { timeout: 60000 });
  await page.waitForSelector('#m2-img [data-n],#m2-img [data-e]', { state: 'attached', timeout: 60000 });
  await settle(page, 2500);
  return s;
}
async function closeEditor(page) {   // the reset between cases: the Edit window closed, the page kept
  if (await page.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); })) {
    await page.click('.m2-ri[data-win="edit"]');
    await page.waitForFunction(function () { return !window.m2EditNow(); }, null, { timeout: 30000 });
    await settle(page, 1500);
  }
}

(async function () {
  var t0 = Date.now(), cat = catalogue(), list = cases(cat), known = {};
  var kr = path.join(__dirname, '..', 'known-red.tsv');
  if (fs.existsSync(kr)) fs.readFileSync(kr, 'utf8').split('\n').forEach(function (l) { var f = l.split('\t'); if (/^test-files\//.test(f[0])) known[f[0].slice(11)] = 1; });
  process.exitCode = 1;   // until the end: a run that stops on the way never passes
  var R = D.renderer(), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'test-files-browser-'));
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage(), errs = [];
  page.on('pageerror', function (e) { errs.push(e.message || String(e)); });
  page.on('dialog', function (d) { d.accept().catch(function () {}); });
  if (local) {
    var ed = require('../editor-now.js')(here);
    await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    await page.route(/\/renderers\/(converter|yrender)\/[a-z_]+\.js/, function (r) {
      var u = new URL(r.request().url()).pathname.split('/'), f = u.pop(), d = u.pop();
      r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(path.join(here, 'renderers', d, f), 'utf8') });
    });
  }
  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.clear(); localStorage.setItem('atlas-edit-level', 'full'); indexedDB.deleteDatabase('atlas-edit-drafts'); });
  var by = {}, reds = [], groupOnly = [], results = [];
  function count(fmt, res) { by[fmt] = by[fmt] || { passed: 0, red: 0 }; by[fmt][res]++; }
  async function one(file, format) {   // [why] for the whole file opened alone, or an error
    var d = await D.drawing(R, file, format, tmp, true);
    if (d.error) return { error: 'windowless: ' + d.error };
    await openInEditor(page, file);
    var got = await page.evaluate(boxesIn, '#m2-img'), want = await windowless(page, d.svg);
    await closeEditor(page);
    if (!got) return { error: 'no drawing in the Edit window' };
    return { want: want, got: got };
  }
  for (var i = 0; i < list.length; i++) {
    var c = list[i], t1 = Date.now(), m;
    try { m = await one(c.file, c.format); } catch (e) { m = { error: String(e.message || e).split('\n')[0] }; await closeEditor(page).catch(function () {}); }
    if (c.frames) {
      for (var k = 0; k < c.frames.length; k++) {
        var f = c.frames[k], bad = m.error ? [m.error] : compare(m.want, m.got, f.prefix, f.tol), res = 'passed', why = '';
        if (m.error) { res = 'red'; why = 'the group file: ' + m.error; }   // a group file refused whole is red, whatever its frames do alone
        else if (bad.length) {   // reopened alone
          var a;
          try { a = await one(f.file, c.format); } catch (e) { a = { error: String(e.message || e).split('\n')[0] }; await closeEditor(page).catch(function () {}); }
          var bad2 = a.error ? [a.error] : compare(a.want, a.got, '', f.tol);
          if (bad2.length) { res = 'red'; why = 'alone: ' + bad2.slice(0, 3).join('; '); }
          else { groupOnly.push({ group: c.name, name: f.name, why: bad.slice(0, 3).join('; ') }); why = 'passed alone; in the group: ' + bad.slice(0, 2).join('; '); }
        }
        count(c.format, res); results.push({ name: f.name, group: c.name, format: c.format, result: res, why: why });
        if (res === 'red') reds.push({ name: c.card ? c.name + '#' + f.name : f.name, why: why });
      }
      console.log(c.name + ': ' + c.frames.length + ' frames in ' + ((Date.now() - t1) / 1000).toFixed(1) + ' s');
    } else {
      var bad3 = m.error ? [m.error] : compare(m.want, m.got, '', c.tol), r3 = bad3.length ? 'red' : 'passed';
      count(c.format, r3); results.push({ name: c.name, group: c.group, format: c.format, result: r3, why: bad3.slice(0, 3).join('; '), alone: true });
      if (r3 === 'red') reds.push({ name: c.name, why: bad3.slice(0, 3).join('; ') });
    }
  }
  R.end(); await b.close(); fs.rmSync(tmp, { recursive: true, force: true }); fs.rmSync(uniq, { recursive: true, force: true });
  var secs = (Date.now() - t0) / 1000;
  console.log('browser part: ' + list.filter(function (c) { return c.frames; }).length + (cardsOnly ? ' cards, ' : ' group files, ') + list.filter(function (c) { return !c.frames; }).length + ' small files alone, in ' + secs.toFixed(1) + ' s');
  Object.keys(by).sort().forEach(function (f) { console.log('  ' + f + ': passed ' + by[f].passed + ', red ' + by[f].red); });
  groupOnly.forEach(function (g) { console.log('  in the group only (passed alone): ' + g.group + ', ' + g.name + ': ' + g.why); });
  var fail = 0;
  reds.forEach(function (x) { if (known[x.name]) console.log('  red, known: ' + x.name + ': ' + x.why); else { fail++; console.log('  red: ' + x.name + ': ' + x.why); } });
  if (errs.length) console.log('page errors: ' + errs.length + ' (' + errs.slice(0, 3).join(' | ') + ')');
  if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify({ seconds: secs, by: by, results: results, groupOnly: groupOnly, pageErrors: errs }, null, 1));
  console.log(fail ? 'red: ' + fail : 'ok');
  process.exitCode = fail ? 1 : 0;
})().catch(function (e) { console.log('stopped: ' + (e.stack || e)); process.exitCode = 1; process.exit(1); });
