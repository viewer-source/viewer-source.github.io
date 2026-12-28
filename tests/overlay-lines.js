// Overlays, lines and processes by rule G2 (book #/viewer/overlays-11, the owner's rule; #/viewer/overlays-14): a
// process and every one of its lines black or grey together; grey when nothing in it is measured, or when its
// measured elements sit on one side only and each keeps another black process. With the stand-in data of overlays-11
// (tools/overlays7/enos.csv, glyco11.csv): eNOS (CellDesigner) leaves 12 of 17 processes black, the glycolysis map
// (SBGN-ML) 6 of 10; every line of a process in its state; every measured element keeps a black line; grey drawn
// #A6A6A6; with Overlays off nothing marked.
//   node tests/overlay-lines.js [base] [--local]
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0, here = path.join(__dirname, '..');
var base = args.filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/';
var CASES = [
  { map: 'test-enos-celldesigner', data: 'enos.csv', black: 12, all: 17 },   // 5 before a complex counted as measured by its members (HSP90, AKT1, CAV1, NOSTRIN sit in most of its complexes)
  { map: 'sbgn-glycolysis-lines-2', data: 'glyco11.csv', black: 6, all: 10 },
  // a complex counts as measured when a member is: CaM:iNOS with iNOS measured keeps arginine to NO black
  { map: 'inos-pathway', file: path.join(here, 'overlay', 'test-data', 'inos', 'artificial-1-lps-ifng-fold-change.tsv'), procs: { re_n15: 'black' }, say: 'arginine to NO, modified by CaM:iNOS with iNOS measured' }
];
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
          var ids = Object.keys(procs);
          box.remove();
          var at = {}; Array.prototype.forEach.call(svg.querySelectorAll('g[data-ov-proc]'), function (g) { at[g.getAttribute('data-ov-proc')] = g.getAttribute('data-ov-line'); });
          return { at: at, marked: svg.querySelectorAll('[data-ov-line]').length, procs: ids.length, black: ids.filter(function (k) { return procs[k] === 'black'; }).length,
            greyStrokes: Object.keys(colours), lines: { black: lines.filter(function (x) { return x === 'black'; }).length, grey: lines.filter(function (x) { return x === 'grey'; }).length, none: lines.filter(function (x) { return !x; }).length } };
        });
      });
    };
    var off = await read();
    ok('Overlays off: no line or process marked', off.marked === 0, String(off.marked));
    await page.click('#m2-rail .m2-ri[data-win="plug"]'); await page.waitForSelector('#m2-info .m2-ov-head', { timeout: 30000 });
    await page.setInputFiles('#m2-info .m2-ov-file', c.file || path.join(here, '..', 'tools', 'overlays7', c.data));
    await page.waitForFunction(function () { return /^blob:/.test(document.getElementById('m2-img').src); }, null, { timeout: 30000 }); await settle(page, 1500);
    var r = await read();
    if (c.black != null) ok(c.black + ' of ' + c.all + ' processes left black (' + r.black + ' of ' + r.procs + ')', r.black === c.black && r.procs === c.all, JSON.stringify(r));
    Object.keys(c.procs || {}).forEach(function (k) { ok(c.say + ': ' + c.procs[k], r.at[k] === c.procs[k], k + ' ' + r.at[k]); });
    ok('some lines grey, some black, none left out (' + JSON.stringify(r.lines) + ')', r.lines.grey > 0 && r.lines.black > 0);
    ok('grey lines drawn #A6A6A6', r.greyStrokes.length > 0 && r.greyStrokes.every(function (s) { return s.replace(/\s/g, '') === 'rgb(166,166,166)'; }), r.greyStrokes.join(','));
    var each = await page.evaluate(function () {   // every measured element touched by a black line
      return fetch(document.getElementById('m2-img').src).then(function (r) { return r.text(); }).then(function (t) {
        var box = document.createElement('div'); box.style.cssText = 'position:absolute;left:-100000px;top:0;visibility:hidden'; document.body.appendChild(box);
        var svg = document.importNode(new DOMParser().parseFromString(t, 'image/svg+xml').documentElement, true); box.appendChild(svg);
        var bb = function (x) { var b = x.getBBox(), m = x.getCTM(); return [m.a * b.x + m.e, m.d * b.y + m.f, b.width * m.a, b.height * m.d]; };
        var endsOf = function (sel) { var ends = []; Array.prototype.forEach.call(svg.querySelectorAll(sel), function (g) {
          Array.prototype.forEach.call(g.querySelectorAll('path,polyline,line,circle,polygon'), function (x) { var b = bb(x); ends.push(b); });
        }); return ends; };
        var black = endsOf('g[data-ov-line="black"][data-e]'), any = endsOf('g[data-ov-line][data-e]');
        var hit = function (l, b) { return l.some(function (q) { return q[0] <= b[0] + b[2] + 7 && q[0] + q[2] >= b[0] - 7 && q[1] <= b[1] + b[3] + 7 && q[1] + q[3] >= b[1] - 7; }); };
        var lone = Array.prototype.filter.call(svg.querySelectorAll('g[data-ov="on"]'), function (g) {   // touched by a line of a process, none of them black
          var b = bb(g); return hit(any, b) && !hit(black, b);
        }).map(function (g) { return g.textContent.trim().slice(0, 20); });
        box.remove(); return lone;
      });
    });
    ok('every measured element on a process keeps a black line', !each.length, each.join(', '));
    await page.click('#m2-info .m2-ov-more').catch(function () {}); await settle(page, 300); await page.click('#m2-info .m2-ov-remove').catch(function () {}); await settle(page, 800);
  }
  ok('no page errors', !errs.length, errs.slice(0, 2).join(' | '));
  console.log(bad ? bad + ' WRONG' : 'all ok');
  await b.close(); process.exit(bad ? 1 : 0);
})();
