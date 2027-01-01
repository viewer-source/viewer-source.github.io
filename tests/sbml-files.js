// SBML files as a person outside brings them (book/sbml-first-edition.md, piece 2): each added through Add map from
// file, never through the build, then edited for its layout alone and kept, by two ways of keeping maps:
// A. no token (this browser): added, its list row tagged SBML (BioModels' Ota 2015 has CellDesigner's extension
//    besides its layout: a CellDesigner map, its palette shown); no palette (layout only); everything moved by the arrow
//    keys changes the file only in numbers; undo gives the file as added; kept: after a reload the map is in the list
//    and opens with the move;
// B. with a token (GitHub played by tests/lib/gh-mock.js): the file sent as maps/<id>.sbml, its text unchanged; a move
//    saved into that same file, only in numbers; after a reload read back from GitHub (own.js privRead) and opened as
//    saved, layout only; Move to website on its right-click (the build draws a published SBML map: build.py published);
// C. a model with no layout (a file given with none, and the first model given with its layout taken out) added and
//    opened with a first layout (book/sbml-first-layout.html): the file's text whole inside what is edited, a layout
//    added; A and B run on it as on any file, saved with its layout.
//   node tests/sbml-files.js <files ...> [--base=address] [--local]    (--local: the working tree's editor and renderers)
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var path = require('path'), fs = require('fs'), os = require('os'), { chromium } = require('playwright');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0, base = 'https://viewer-source.github.io/';
args = args.filter(function (a) { var m = a.match(/^--base=(.+)$/); if (m) base = m[1]; return a !== '--local' && !m; });
var here = path.join(__dirname, '..'), bad = 0, errs = [];
var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
var within = function (a, b) { var i = 0; a = a.replace(/^\ufeff/, ''); for (var j = 0; i < a.length && j < b.length; j++) if (a[i] === b[j]) i++; return i === a.length; };   // every byte of a kept, in order, in b
var words = function (t) { return t.replace(/^﻿/, '').replace(/-?\d+(\.\d+)?([eE][-+]?\d+)?/g, '#').replace(/<([\w.-]+:)?boundingBox><([\w.-]+:)?position [^>]*\/><([\w.-]+:)?dimensions [^>]*\/><\/([\w.-]+:)?boundingBox>/g, '').replace(/\s+/g, ' '); };
async function page(b, token) {
  var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), p = await ctx.newPage();
  p.setDefaultTimeout(60000);
  p.on('pageerror', function (e) { errs.push(e.message); });
  if (local) {
    var ed = require('./editor-now.js')(here);
    await p.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    await p.route(/\/renderers\/(converter|yrender|layout)\/[^?]+\.(js|py)/, function (r) {
      var m = new URL(r.request().url()).pathname.match(/\/renderers\/(.+)$/), fp = path.join(here, 'renderers', m[1]);
      if (fs.existsSync(fp)) r.fulfill({ contentType: /\.py$/.test(fp) ? 'text/plain' : 'application/javascript', body: fs.readFileSync(fp, 'utf8') }); else r.continue();
    });
  }
  var S = token ? await require('./lib/gh-mock.js')(p, ctx, base, []) : null;
  if (S) S.listing = [];
  await p.goto(base, { waitUntil: 'networkidle' });
  if (token) { await p.evaluate(function () { localStorage.setItem('atlas-edit-token', 'test-token'); }); await p.reload({ waitUntil: 'networkidle' }); }
  return { p: p, ctx: ctx, S: S };
}
var now = function (p) { return p.evaluate(function () { var n = window.m2EditNow && window.m2EditNow(); return n ? n.text : null; }); };
async function add(p, f) {   // through the picker, as a person does; 'added' or the reason it was refused
  await p.waitForSelector('input[type=file][accept*=".sbml"]', { state: 'attached' });
  await p.setInputFiles('input[type=file][accept*=".sbml"]', f);
  var stem = path.basename(f).replace(/\.[^.]+$/, '');
  return (await p.waitForFunction(function (stem) {
    if (/^mine-/.test((document.querySelector('#m2-list .m2-map.m2-on') || { dataset: {} }).dataset.stem || '')) return 'added';   // this browser's map
    var on = document.querySelector('#m2-list .m2-map.m2-on'), nm = on && on.querySelector('.m2-name');
    if (on && nm && nm.textContent === stem && on.classList.contains('m2-mine') && location.hash.length > 1) return 'added';   // a GitHub map: shown at its ID (the address is the ID alone)
    var bad = Array.prototype.filter.call(document.querySelectorAll('#m2-list .m2-wait-bad'), function (e) { return e.textContent.indexOf(stem) >= 0; })[0];
    return bad ? 'refused: ' + (bad.querySelector('.m2-wait-why') || bad).textContent : false;
  }, stem, { polling: 200, timeout: 120000 })).jsonValue();
}
async function edit(p) {   // editing started on the map shown; the text it would save
  if (!(await p.evaluate(function () { return document.querySelector('.m2').classList.contains('m2-editing'); }))) await p.click('.m2-ri[data-win="edit"]');
  await p.waitForFunction(function () { return !!(window.m2EditNow && window.m2EditNow()); }, null, { timeout: 60000 }).catch(function () {});
  await settle(p, 1500);
  return now(p);
}
async function nudge(p) {   // everything selected and moved five steps right
  await p.mouse.click(700, 450);
  await p.keyboard.press((process.platform === 'darwin' ? 'Meta' : 'Control') + '+a');
  for (var k = 0; k < 5; k++) await p.keyboard.press('ArrowRight');
  await settle(p, 2000);
  return true;
}
var palette = function (p) { return p.evaluate(function () { var x = document.querySelector('#m2-editwin [data-make]'); return !!(x && x.offsetParent); }); };
var fmtTag = function (p) { return p.evaluate(function () { var r = document.querySelector('#m2-list .m2-map.m2-on, #m2-list .m2-map[aria-current]'); var x = r && r.querySelector('.m2-fx'); return x ? x.textContent : r ? r.textContent : ''; }); };   // the row's extension, shown without its dot (sbml, xml)
(async function () {
  var b = await chromium.launch(), files = args.filter(function (f) { return fs.existsSync(f); });
  for (var f of files) {
    var name = path.basename(f), orig = fs.readFileSync(f, 'utf8'), cd = /celldesigner/.test(orig), lay = /listOfLayouts/.test(orig);
    var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sbml-')), copy = path.join(dir, name); fs.copyFileSync(f, copy);
    console.log('-- ' + name + (cd ? ' (CellDesigner)' : lay ? '' : ' (no layout)'));
    // A. this browser
    var A = await page(b, false), got = await add(A.p, copy);
    ok('A. added', got === 'added', got);
    if (got !== 'added') { await A.ctx.close(); continue; }
    ok('A. its row says ' + (cd ? 'CellDesigner' : 'SBML'), new RegExp(cd ? '^xml$' : '^(sbml|xml)$').test(await fmtTag(A.p)), await fmtTag(A.p));
    var t0 = await edit(A.p);
    if (lay) ok('A. editing starts on the file as added', t0 === orig.replace(/^﻿/, '') || words(t0) === words(orig));
    else ok('C. opened with a first layout: the file whole in it, a layout added', !!t0 && t0 !== orig && within(orig, t0) && /listOfLayouts/.test(t0), t0 ? t0.length + ' against ' + orig.length : 'not opened');
    ok('A. ' + (cd ? 'the palette shown (CellDesigner)' : 'no palette (layout only)'), (await palette(A.p)) === cd);
    if (!(await nudge(A.p))) { ok('A. a node in view', false); await A.ctx.close(); continue; }
    var t1 = await now(A.p);
    ok('A. moved: the file changed, only in numbers', t1 && t1 !== t0 && words(t1) === words(t0), t1 === t0 ? 'unchanged' : '');
    if (process.env.SBML_DUMP && t1) { fs.writeFileSync(path.join(process.env.SBML_DUMP, name + '.0'), t0); fs.writeFileSync(path.join(process.env.SBML_DUMP, name + '.1'), t1); }
    for (var u = 0; u < 5; u++) { await A.p.keyboard.press('Control+z'); await settle(A.p, 500); }
    ok('A. undone: the file as added', (await now(A.p)) === t0);
    for (var r = 0; r < 5; r++) { await A.p.keyboard.press('Control+Shift+z'); await settle(A.p, 500); }
    ok('A. redone: the move back', (await now(A.p)) === t1);
    await A.p.keyboard.press('Escape'); await A.p.click('.m2-ri[data-win="list"]').catch(function () {}); await settle(A.p, 3000);
    await A.p.reload({ waitUntil: 'networkidle' }); await settle(A.p, 2500);
    var kept = await edit(A.p);
    ok('A. kept in this browser: after a reload it opens with the move', kept === t1, kept ? kept.length + ' against ' + t1.length : 'not opened');
    await A.ctx.close();
    if (cd) continue;
    // B. GitHub
    var B = await page(b, true), gotB = await add(B.p, copy), S = B.S;
    var sent = Object.keys(S.files).filter(function (k) { return /^maps\/[^/]+\.sbml$/.test(k); });
    ok('B. sent as maps/<id>.sbml, unchanged', gotB === 'added' && sent.length === 1 && S.files[sent[0]] === orig.replace(/^﻿/, ''), gotB + ' ' + sent.join(' '));
    if (sent.length === 1) {
      var tb = await edit(B.p);
      if (tb && await nudge(B.p)) {
        await B.p.keyboard.press('Meta+s').catch(function () {}); await settle(B.p, 6000);
        var tb1 = await now(B.p), saved = S.files[sent[0]];
        ok('B. the move saved into the same file, ' + (lay ? 'only in numbers' : 'with its first layout'), saved === tb1 && saved !== orig && (lay ? words(saved) === words(orig) : within(orig, saved) && /listOfLayouts/.test(saved)), [saved === tb1, saved !== orig, words(saved) === words(orig)].join(' ') + ' ' + S.puts.slice(-3).join(' '));
      } else ok('B. editing started with a node in view', false);
      await B.p.keyboard.press('Escape');
      await B.p.click('.m2-ri[data-win="list"]').catch(function () {}); await settle(B.p, 800);
      // read back from GitHub as the owner's map of the data repository (own.js privRead), after a reload
      var md = sent[0].replace(/\.sbml$/, '.md'), savedNow = S.files[sent[0]];
      S.listing = [sent[0], md];
      await B.p.reload({ waitUntil: 'networkidle' }); await settle(B.p, 4000);
      // listed by the name its file holds (the model's name, since Add map from file and Download carry it), else its file's
      var listed = require('./lib/open-map.js').heldName(orig) || name.replace(/\.[^.]+$/, '');
      var back = await B.p.$('#m2-list .m2-map:has-text("' + listed + '")');
      if (back) { await back.click(); await settle(B.p, 1500); }
      var tr = back ? await edit(B.p) : null;
      ok('B. read back from GitHub after a reload: opens as saved, layout only', tr === savedNow && !(await palette(B.p)), back ? (tr ? tr.length + ' against ' + savedNow.length : 'not opened') : 'not in the list');
      await B.p.keyboard.press('Escape');
      await B.p.click('.m2-ri[data-win="list"]').catch(function () {}); await settle(B.p, 800);
      var row = await B.p.$('#m2-list .m2-map:has-text("' + listed + '")');
      if (row) { await row.click({ button: 'right' }); await settle(B.p, 600); }
      var items = await require('./lib/menu-read.js').items(B.p, '.m2-cx button').catch(function () { return []; });
      ok('B. Move to website on its right-click, its file downloaded as SBML', row && items.length && items.indexOf('Move to website') >= 0 && items.indexOf('Download SBML') >= 0, items.join('|'));
    }
    await B.ctx.close();
  }
  // C. the first SBML model with a layout, its layout taken out, added: opened with a first layout
  var src = files.filter(function (f) { var t = fs.readFileSync(f, 'utf8'); return /listOfLayouts/.test(t) && !/celldesigner/.test(t); })[0];
  if (src) {
    var nd = fs.mkdtempSync(path.join(os.tmpdir(), 'sbml-')), nf = path.join(nd, 'no-layout-' + path.basename(src)), nt = fs.readFileSync(src, 'utf8').replace(/<([\w.-]+:)?listOfLayouts[\s\S]*?<\/([\w.-]+:)?listOfLayouts>/g, '');
    fs.writeFileSync(nf, nt);
    var C = await page(b, false), gotC = await add(C.p, nf), tc = gotC === 'added' ? await edit(C.p) : null;
    ok('C. a model with no layout (' + path.basename(src) + ' without it) opened with a first layout', gotC === 'added' && !!tc && within(nt, tc) && /listOfLayouts/.test(tc), gotC);
    await C.ctx.close();
  }
  ok('no script error', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all right');
  process.exit(bad ? 1 : 0);
})();
