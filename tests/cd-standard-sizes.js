// Standard sizes on a CellDesigner map (release review B, 17): on iNOS pathway (CellDesigner), whose species are not at those sizes, the right-click on
// empty space offers Standard sizes; chosen, every species alias not inside a complex takes its class's new size
// (cd_make LOOK: a protein 80 by 40, a simple molecule 40 by 40, ...), its centre kept, in one undo step; a second run
// is not offered (nothing left to change). On GraphML maps it is not offered (their nodes are not resized in the editor). Nothing is saved (no token).
//   node tests/cd-standard-sizes.js [base] [viewer folder: its editor and the converter's scripts routed in]
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var argv = process.argv.slice(2), base = argv[0] || 'https://viewer-source.github.io/', local = argv[1];
var LOOK = { PROTEIN: [80, 40], GENE: [80, 40], RNA: [80, 40], ANTISENSE_RNA: [80, 40], SIMPLE_MOLECULE: [40, 40], UNKNOWN: [70, 25], PHENOTYPE: [80, 40], DEGRADED: [30, 30] };
function aliases(t) {   // species aliases outside complexes: id, class, box
  var out = [];
  (t.match(/<celldesigner:speciesAlias\b[\s\S]*?<\/celldesigner:speciesAlias>/g) || []).forEach(function (a) {
    if (/complexSpeciesAlias="/.test(a.slice(0, a.indexOf('>')))) return;
    var id = /\sid="([^"]+)"/.exec(a)[1], sp = /\sspecies="([^"]+)"/.exec(a)[1], b = /<celldesigner:bounds ([^>]*)>/.exec(a)[1], g = function (k) { return +(new RegExp('\\b' + k + '="([-\\d.]+)"').exec(b) || [])[1]; };
    var s = new RegExp('<species [^>]*id="' + sp + '"[\\s\\S]*?<celldesigner:class>([A-Z_]+)<').exec(t);
    out.push({ id: id, cls: s ? s[1] : null, box: [g('x'), g('y'), g('w'), g('h')] });
  });
  return out;
}
(async function () {
  var b = await chromium.launch(), bad = 0, errs = [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  async function open(m) {
    var p = await b.newPage({ viewport: { width: 1400, height: 900 } });
    p.on('pageerror', function (e) { errs.push(e.message); });
    if (local) {
      var ed = require('./editor-now.js')(local);
      await p.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
      await p.route('**/renderers/converter/*.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'renderers/converter', new URL(r.request().url()).pathname.split('/').pop()), 'utf8') }); });
    }
    await p.goto(await mapAddr.url(base + '#' + m), { waitUntil: 'load' });
    await p.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 }); await settle(p, 1500);
    await p.click('.m2-ri[data-win="edit"]');
    await p.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text; }, null, { timeout: 60000 }); await settle(p, 2500);
    return p;
  }
  async function emptyMenu(p) {   // the right-click on empty map space: the menu's items
    var spot = await p.evaluate(function () {
      var v = document.getElementById('m2-view'), r = v.getBoundingClientRect();
      for (var y = r.top + 60; y < r.bottom - 20; y += 17) for (var x = r.left + 30; x < r.right - 30; x += 23) {
        var el = document.elementFromPoint(x, y);
        if (el && v.contains(el) && !el.closest('[data-n], [data-e], button, .m2-win, #m2-editwin')) return [x, y];
      }
      return null;
    });
    await p.keyboard.press('Escape'); await p.mouse.click(spot[0], spot[1], { button: 'right' }); await settle(p, 600);
    return p.evaluate(function () { var m = document.querySelectorAll('.m2-cx'); m = m[m.length - 1]; return m ? [].map.call(m.querySelectorAll('button'), function (x) { return x.textContent.trim(); }) : []; });
  }
  var p = await open('inos-pathway');
  var items = await emptyMenu(p);
  ok('CellDesigner: Standard sizes on empty space', items.some(function (x) { return /^Standard sizes/.test(x); }), JSON.stringify(items));
  var now0 = await p.evaluate(function () { return window.m2EditNow(); });
  var key = 'text';
  ok('the CellDesigner file read', /<celldesigner:speciesAlias/.test(now0.text || ''));
  var a0 = aliases(now0[key]);
  ok('some species not at their class\'s size before', a0.some(function (a) { var L = LOOK[a.cls]; return L && (Math.abs(a.box[2] - L[0]) > 0.01 || Math.abs(a.box[3] - L[1]) > 0.01); }));
  await p.locator('.m2-cx button').filter({ hasText: /^Standard sizes/ }).last().click().catch(function () {}); await settle(p, 2500);
  var now1 = await p.evaluate(function (k) { return window.m2EditNow()[k]; }, key), a1 = aliases(now1);
  var wrong = a1.filter(function (a) { var L = LOOK[a.cls]; return L && (Math.abs(a.box[2] - L[0]) > 0.01 || Math.abs(a.box[3] - L[1]) > 0.01); });
  ok('every species at its class\'s size', a1.length > 0 && !wrong.length, wrong.length + ' of ' + a1.length + ': ' + JSON.stringify(wrong.slice(0, 3)));
  var moved = a1.filter(function (a) { var o = a0.filter(function (x) { return x.id === a.id; })[0]; return o && (Math.abs(a.box[0] + a.box[2] / 2 - o.box[0] - o.box[2] / 2) > 0.02 || Math.abs(a.box[1] + a.box[3] / 2 - o.box[1] - o.box[3] / 2) > 0.02); });
  ok('their centres kept', !moved.length, JSON.stringify(moved.slice(0, 3)));
  ok('the file changed', now1 !== now0[key]);
  var again = await emptyMenu(p);
  ok('not offered again once done', !again.some(function (x) { return /^Standard sizes/.test(x); }), JSON.stringify(again));
  await p.keyboard.press('Escape'); await p.keyboard.press('Control+z'); await settle(p, 2500);
  ok('one undo puts the file back', (await p.evaluate(function (k) { return window.m2EditNow()[k]; }, key)) === now0[key]);
  await p.close();
  var g = await open('test-glycolysis-graphml');
  var gi = await emptyMenu(g);
  ok('GraphML: not offered', gi.length > 0 && !gi.some(function (x) { return /^Standard sizes/.test(x); }), JSON.stringify(gi));
  await g.close();
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
