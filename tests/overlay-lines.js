// Overlays, lines and processes (book #/viewer/overlays-panel-1, section 2): with an overlay on every line, its heads,
// its label and every process or gate mark are grey (a head drawn outside its line's group too, as a gate's head in
// pictures drawn before the renderer kept it in its group), #8C8C8C, a step darker than the faded shapes (#A6A6A6), whether or
// not their ends are measured; with every dataset unticked each has its own colour again. On eNOS (CellDesigner), the
// glycolysis map (SBGN-ML) and the iNOS pathway (CellDesigner, a complex modifier).
//   node tests/overlay-lines.js [base] [--local]
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0, here = path.join(__dirname, '..');
var base = args.filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/';
var CASES = [
  { map: 'test-enos-celldesigner', file: path.join(here, '..', 'tools', 'overlays7', 'enos.csv') },
  { map: 'sbgn-glycolysis-lines-2', file: path.join(here, '..', 'tools', 'overlays7', 'glyco11.csv') },
  { map: 'inos-pathway', file: path.join(here, 'overlay', 'test-data', 'inos', 'artificial-1-lps-ifng-fold-change.tsv') }
];
var LINE = 'rgb(140,140,140)';
(async function () {
  var b = await chromium.launch(), bad = 0, errs = [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  for (var ci = 0; ci < CASES.length; ci++) {
    var c = CASES[ci], page = await (await b.newContext({ viewport: { width: 1500, height: 950 } })).newPage();
    page.on('pageerror', function (e) { errs.push(e.message); });
    if (local) await page.route(/\/overlay\/[a-z]+\.js/, function (r) {
      r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(path.join(here, 'overlay', new URL(r.request().url()).pathname.split('/').pop()), 'utf8') });
    });
    console.log('-- ' + c.map);
    var open = async function () {
      await page.goto('about:blank'); await page.goto(await mapAddr.url(base + '#' + c.map), { waitUntil: 'load' });
      await page.waitForFunction(function () { return /\.svg|^blob:/.test(document.getElementById('m2-img').src || ''); }, null, { timeout: 30000 }); await settle(page, 2500);
    };
    await open(); await page.evaluate(function () { localStorage.setItem('atlas-list-width:' + location.pathname, '440'); }); await open();
    var read = function () {
      return page.evaluate(function () {
        return fetch(document.getElementById('m2-img').src).then(function (r) { return r.text(); }).then(function (t) {
          var box = document.createElement('div'); box.style.cssText = 'position:absolute;left:-100000px;top:0;visibility:hidden'; document.body.appendChild(box);
          var svg = document.importNode(new DOMParser().parseFromString(t, 'image/svg+xml').documentElement, true); box.appendChild(svg);
          var procs = {}, mixed = 0, colours = {};
          Array.prototype.forEach.call(svg.querySelectorAll('g[data-ov-proc]'), function (g) { var id = g.getAttribute('data-ov-proc'); procs[id] = g.getAttribute('data-ov-line'); });
          Array.prototype.forEach.call(svg.querySelectorAll('g[data-ov-line="grey"]'), function (g) {
            Array.prototype.forEach.call(g.querySelectorAll('path,rect,ellipse,circle,polygon,polyline,line'), function (x) { var s = getComputedStyle(x).stroke; if (s && s !== 'none') colours[s] = 1; });
          });
          var lines = Array.prototype.map.call(svg.querySelectorAll('g[data-e]'), function (g) { return g.getAttribute('data-ov-line'); });
          var ids = Object.keys(procs), blackLeft = 0;
          Array.prototype.forEach.call(svg.querySelectorAll('g[data-ov-line]'), function (g) { Array.prototype.forEach.call(g.querySelectorAll('path,rect,ellipse,circle,polygon,polyline,line,text'), function (x) { var cs = getComputedStyle(x); [cs.stroke, cs.fill].forEach(function (v) { if (/^rgb\(0, ?0, ?0\)$/.test(v || '')) blackLeft++; }); }); });
          var loose = Array.prototype.filter.call(svg.querySelectorAll('polygon,polyline,line'), function (x) { if (x.closest('g[data-n],g[data-e],defs,[data-ov-band]')) return false; var st = getComputedStyle(x).stroke; return st && st !== 'none' && st.replace(/\s/g, '') !== 'rgb(140,140,140)'; }).length;
          box.remove();
          var at = {}; Array.prototype.forEach.call(svg.querySelectorAll('g[data-ov-proc]'), function (g) { at[g.getAttribute('data-ov-proc')] = g.getAttribute('data-ov-line'); });
          return { at: at, loose: loose, blackLeft: blackLeft, marked: svg.querySelectorAll('[data-ov-line]').length, procs: ids.length, black: ids.filter(function (k) { return procs[k] === 'black'; }).length,
            greyStrokes: Object.keys(colours), lines: { black: lines.filter(function (x) { return x === 'black'; }).length, grey: lines.filter(function (x) { return x === 'grey'; }).length, none: lines.filter(function (x) { return !x; }).length } };
        });
      });
    };
    var off = await read();
    ok('Overlays off: no line or process marked', off.marked === 0, String(off.marked));
    await page.click('#m2-rail .m2-ri[data-win="plug"]'); await page.waitForSelector('#m2-info .m2-ov-head', { timeout: 30000 });
    await page.setInputFiles('#m2-info .m2-ov-file', c.file);
    await page.waitForFunction(function () { return /^blob:/.test(document.getElementById('m2-img').src); }, null, { timeout: 30000 }); await settle(page, 1500);
    var r = await read();
    ok('every line marked grey, none black or left out (' + JSON.stringify(r.lines) + ')', r.lines.grey > 0 && r.lines.black === 0 && r.lines.none === 0);
    ok('a head drawn outside its line\'s group grey too (' + r.loose + ' left)', r.loose === 0);
    ok('every process and gate mark grey (' + r.procs + ')', r.procs > 0 && Object.keys(r.at).every(function (k) { return r.at[k] === 'grey'; }), JSON.stringify(r.at));
    ok('lines, heads and marks drawn #8C8C8C', r.greyStrokes.length > 0 && r.greyStrokes.every(function (x) { return x.replace(/\s/g, '') === LINE; }), r.greyStrokes.join(','));
    ok('no black left in a line or a mark', r.blackLeft === 0, String(r.blackLeft));
    await page.uncheck('#m2-info .m2-ov-set input[type=checkbox]'); await settle(page, 1500);
    var back = await read();
    ok('every dataset unticked: no line marked, the map\'s own colours', back.marked === 0, String(back.marked));
    await page.click('#m2-info .m2-ov-more').catch(function () {}); await settle(page, 300); await page.click('#m2-info .m2-ov-remove').catch(function () {}); await settle(page, 800);
  }
  ok('no page errors', !errs.length, errs.slice(0, 2).join(' | '));
  console.log(bad ? bad + ' WRONG' : 'all ok');
  await b.close(); process.exit(bad ? 1 : 0);
})();
