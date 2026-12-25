// Files from outside (notes/functional-consistency.md, Checks before a release, 0; the hub rule What a person outside
// can do; the first five minutes of the book Strategy): files as other tools wrote them (Newt, CellDesigner, yEd, MINERVA,
// the SBGN website, libsbgn, Reactome, SBML models from COPASI and SBMLNetwork and one with no layout), each added
// on the live site through Add map from file with no token, as a person outside does, never through the build. Per
// file: added or refused (and the words said), drawn, editing started, everything selected and moved by an arrow
// key, the text the editor would save read back (m2EditNow): the move changes only numbers, never names, kinds or what
// is joined to what; a change made on entering edit (a rule kept on purpose, as a line at a complex's member put right) counts
// only when it is said (the status line or a note), or when it changes numbers only (the shift out of negative places). OUTSIDE_DUMP=<folder>: the text on entry and after.
//   node tests/outside-files.js <data clone> [base address] [--local] [files ...]   (default: the list below, from the
//   site's data repository cloned at <data clone>)
// --local: the working tree's editor and renderers routed into the live page.
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var path = require('path'), fs = require('fs'), os = require('os'), { chromium } = require('playwright');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var M = require('./lib/messages.js');   // the editor's messages, wherever they are shown
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0; args = args.filter(function (a) { return a !== '--local'; });
// --refused=<file>: names (one a line) of files whose refusal was decided (the set's expect column): refused, they pass;
// opened, they fall short (a decision no longer true)
var refusedOk = {}; args = args.filter(function (a) { var m = a.match(/^--refused=(.+)$/); if (m) fs.readFileSync(m[1], 'utf8').split('\n').forEach(function (l) { if (l.trim()) refusedOk[l.trim()] = 1; }); return !m; });
var data = args.shift();
var base = args[0] && /^https?:/.test(args[0]) ? args.shift() : 'https://viewer-source.github.io/';
var here = path.join(__dirname, '..');
var T = 'test-maps/test-set/', S = 'test-maps/sbgn-ml/';
var LIST = [   // [file in the data repository, the tool that wrote it]
  [T + 'test-maps/sbgn-ml/pd/newt-unstable/drosophila_cell_cycle.nwt', 'Newt (.nwt)'],
  [S + 'pd/newt-unstable/mammalian_cholesterol.nwt', 'Newt (.nwt)'],
  [S + 'pd/sbgn-website/downloads/examples/Repressilator_PD_v7.sbgn', 'SBGN website, SBGN-ML 0.2'],
  [S + 'pd/sbgn-website/downloads/examples/insulin-like_growth_factor_signaling_withSubmap_mapk_cascade.sbgn', 'SBGN website'],
  [S + 'pd/newt-unstable/glycolysis.sbgn', 'Newt (.sbgn)'],
  [T + 'test-maps/sbgn-ml/af/libsbgn/test-files/AF/AF_Reference_Card.sbgn', 'libsbgn, AF'],
  ['test-maps/sbml/minerva-from-reactome-raf.sbgn', 'MINERVA export'],
  [T + 'maps/f001-glycolysis.xml', 'CellDesigner'],
  [T + 'maps/enos-celldesigner.xml', 'CellDesigner'],
  ['test-maps/sbml/minerva-glycolysis-cardiac-celldesigner-original.xml', 'CellDesigner (on MINERVA)'],
  [T + 'maps/enos-graphml.graphml', 'yEd'],
  [T + 'maps/tag-graphml.graphml', 'yEd'],
  ['test-maps/sbml/R-HSA-70326.sbml', 'Reactome export, SBML'],
  ['examples/sbml/biomodels-BIOMD0000000965-lebeau1999.xml', 'SBML model drawn in COPASI'],
  ['examples/sbml/sbmlnetwork-repressilator.xml', 'SBML model drawn by SBMLNetwork'],
  ['test-maps/sbml-no-layout/biomodels-BIOMD0000000012-elowitz2000.xml', 'SBML model with no layout'],
];
var list = args.length ? args.map(function (f) { return [f, path.extname(f)]; }) : LIST.map(function (l) { return [path.join(data, l[0]), l[1]]; });
// what a move may change: numbers; the rest of the text (names, classes, ids, what is joined) must stay
// (a byte-order mark at the start is dropped by the browser reading any file)
function within(a, b) { var i = 0; for (var j = 0; i < a.length && j < b.length; j++) if (a[i] === b[j]) i++; return i === a.length; }   // every character of a kept, in order, in b
function words(t) { return t.replace(/^\uFEFF/, '').replace(/-?\d+(\.\d+)?(e[+-]?\d+)?/gi, '#').replace(/\s+/g, ' '); }
(async function () {
  var b = await chromium.launch(), rows = [];
  for (var i = 0; i < list.length; i++) {
    var f = list[i][0], tool = list[i][1], name = path.basename(f), row = { name: name, tool: tool };
    rows.push(row);
    if (!fs.existsSync(f)) { row.added = 'no file'; continue; }
    // a file the picker offers: .graphml, .xml, .sbgn, .sbml; a Newt file (.nwt) cannot be picked at all, so it is tried renamed
    var ext = path.extname(f).toLowerCase(), pickable = /^\.(graphml|xml|sbgn|sbml)$/.test(ext);
    row.pickable = pickable;
    var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'outside-')), copy = path.join(dir, pickable ? name : name.replace(/\.[^.]+$/, '') + '.sbgn');
    fs.copyFileSync(f, copy);
    var orig = fs.readFileSync(copy, 'utf8');
    var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage(), errs = [];
    page.setDefaultTimeout(60000);
    page.on('pageerror', function (e) { errs.push(e.message); });
    if (local) {
      var ed = require('./editor-now.js')(here);
      await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
      await page.route(/\/renderers\/(converter|yrender|layout)\/[^?]+\.(js|py)/, function (r) {
        var m = new URL(r.request().url()).pathname.match(/\/renderers\/(.+)$/), fp = path.join(here, 'renderers', m[1]);
        if (fs.existsSync(fp)) r.fulfill({ contentType: /\.py$/.test(fp) ? 'text/plain' : 'application/javascript', body: fs.readFileSync(fp, 'utf8') }); else r.continue();
      });
    }
    try {
      await page.goto(base, { waitUntil: 'networkidle' });
      await page.waitForSelector('input[type=file][accept*=".sbgn"]', { state: 'attached' });
      var t0 = Date.now();
      // a path with a sign outside ASCII (an en dash) gives the page no file at all in Playwright under a container with
      // no locale, though the editor takes such a name: such a file goes as its bytes with its name (Playwright takes
      // bytes up to 50 MB only, so every other file by its path)
      await page.setInputFiles('input[type=file][accept*=".sbgn"]', /^[\x00-\x7f]*$/.test(copy) ? copy : { name: path.basename(copy), mimeType: '', buffer: fs.readFileSync(copy) });
      var got = await page.waitForFunction(function (stem) {
        if (/^mine-/.test((document.querySelector('#m2-list .m2-map.m2-on') || { dataset: {} }).dataset.stem || '')) return 'added';
        // the list marks a refused file (m2-wait-bad) and gives the reason under its name: read the mark, not the wording
        var bad = Array.prototype.filter.call(document.querySelectorAll('#m2-list .m2-wait-bad'), function (e) { return e.textContent.indexOf(stem) >= 0; })[0];
        if (bad) { var why = bad.querySelector('.m2-wait-why'); return 'refused: ' + (why ? why.textContent : bad.title); }
        // the file's own name in the list is not a refusal, even when it holds such a word (libsbgn's pd10103-fail)
        var red = Array.prototype.map.call(document.querySelectorAll('#m2-list *'), function (e) { return e.children.length ? '' : e.textContent; }).filter(function (s) { return s.indexOf(stem) < 0 && /cannot|not |nothing|refused|fail|Error\b/i.test(s); });   // Error: a reader's own words, said as they are
        return red.length ? 'refused: ' + red.join(' | ') : false;
      }, name.replace(/\.[^.]+$/, ''), { polling: 200, timeout: 120000 }).then(function (h) { return h.jsonValue(); }, function () { return 'nothing after 120 s'; });
      row.added = got; row.addMs = Date.now() - t0;
      if (got === 'added') {
        await settle(page, 1500);
        row.drawn = await page.evaluate(function () { var p = document.getElementById('m2-img'); return !!p && (p.tagName.toLowerCase() === 'svg' ? p.querySelectorAll('*').length > 5 : !!p.getAttribute('src')); });
        t0 = Date.now();
        await page.keyboard.press('e');
        var ed2 = await page.waitForFunction(function () { return document.querySelector('.m2-editing') !== null && window.m2EditNow && window.m2EditNow(); }, null, { polling: 200, timeout: 60000 }).then(function () { return true; }, function () { return false; });
        row.edit = ed2; row.editMs = Date.now() - t0;
        row.status = await M.status(page);
        if (ed2) {
          var before = await page.evaluate(function () { return window.m2EditNow().text; });
          row.sameOnEntry = before === orig.replace(/^\uFEFF/, '');
          // what opening changed is said as a plain note, not as a fault in the status line;
          // the shift out of negative places is the design and not said at all: a change of numbers only
          row.notes = (await M.list(page)).map(function (m) { return m.text; }).join(' | ');
          row.shiftOnly = !row.sameOnEntry && words(before) === words(orig);
          // an SBML model with no layout opens with its first layout (book/sbml-first-edition.md): the layout and its
          // package declaration added, every byte of the file kept in order, nothing else changed
          row.laidOnly = !row.sameOnEntry && /<sbml[\s>]/.test(orig.slice(0, 5000)) && !/listOfLayouts/.test(orig) && /listOfLayouts/.test(before) && within(orig.replace(/^\uFEFF/, ''), before);
          // an SBGN-ML file drawn mostly with association and dissociation comes in with that choice written and every
          // binding as the rule says, its own included (sbgn.js sbUpAuto; notes/notation-choices.md): only the choice and
          // processes' classes changed
          var unbind = function (x) { return x.replace(/^\uFEFF/, '').replace(/<drawing xmlns="https:\/\/viewer-source\.github\.io\/ns\/drawing"[^>]*\/>/g, '').replace(/class="(association|dissociation)"/g, 'class="process"'); };
          row.boundOnly = !row.sameOnEntry && /class="(association|dissociation)"/.test(orig) && /<drawing xmlns="https:\/\/viewer-source\.github\.io\/ns\/drawing"[^>]*association="on"/.test(before) && unbind(before) === unbind(orig);
          await page.mouse.click(700, 450);
          await page.keyboard.press((process.platform === 'darwin' ? 'Meta' : 'Control') + '+a');
          await page.keyboard.press('ArrowRight');
          await settle(page, 2500);
          // a very large map (ACSN 2.0's global map, 60 MB) under several browsers at once can take longer: wait for the
          // move to reach the text, up to a minute, before reading it
          await page.waitForFunction(function (n) { return window.m2EditNow().text !== n; }, before, { polling: 1000, timeout: 60000 }).catch(function () {});
          var after = await page.evaluate(function () { return window.m2EditNow().text; });
          row.moved = after !== before;
          row.onlyNumbers = words(after) === words(orig);
          // the move itself, apart from what entering edit changed (a rule kept on purpose, said in the status line)
          row.moveOnlyNumbers = words(after) === words(before);
          if (process.env.OUTSIDE_DUMP) { fs.writeFileSync(path.join(process.env.OUTSIDE_DUMP, name + '.before'), before); fs.writeFileSync(path.join(process.env.OUTSIDE_DUMP, name + '.after'), after); }
          var a = orig.split('\n'), c = after.split('\n'), n = 0;
          for (var k = 0; k < Math.max(a.length, c.length); k++) if (a[k] !== c[k]) n++;
          row.linesChanged = n + ' of ' + a.length;
          row.status = await M.status(page) || row.status;
        }
      }
    } catch (e) { row.error = String(e.message || e).split('\n')[0]; }
    row.errors = errs.slice(0, 2).join(' | ');
    console.log(JSON.stringify(row));
    await ctx.close();
  }
  await b.close();
  // short: not added, not editable, not moved, a move changing more than numbers, a change on entry the status did not
  // say, or an error on the page
  rows.forEach(function (r) { if (refusedOk[r.name]) r.expect = 'refused'; });
  var bad = rows.filter(function (r) { if (r.expect === 'refused') return !/^refused: /.test(r.added || ''); return r.added !== 'added' || !r.edit || !r.moved || !r.moveOnlyNumbers || (!r.sameOnEntry && !r.status && !r.notes && !r.shiftOnly && !r.laidOnly && !r.boundOnly) || /Not drawn|Error/.test(r.status || '') || r.errors; }).length;
  var nr = rows.filter(function (r) { return r.expect === 'refused'; }).length;
  console.log(bad ? bad + ' of ' + rows.length + ' files fall short' : 'all ' + (rows.length - nr) + ' files open, edit and keep their content' + (nr ? '; ' + nr + ' refused as decided' : ''));
  process.exit(bad ? 1 : 0);
})();
