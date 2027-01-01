// Search on a map added from a file (release review C, fault 1): a CellDesigner map made here with eNOS, CAV1 and CYGB,
// added by Add map from file. Typing each name in Search lists the molecule under the map's name, never No match; a
// name drawn on no map still says No match; a click on the hit chooses that molecule on the map (its annotation shown).
//   node tests/search-own-map.js [base address] [--local]
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
var settle = require('./lib/settle.js');
var OM = require('./lib/open-map.js');
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0 ? path.join(__dirname, '..') : null;
var CD = require('../renderers/converter/cd_make.js');
function TX(r) { return r && r.text != null ? r.text : r; }
var M = TX(CD.compartment(CD.empty({ id: 'search_own', W: 700, H: 300 }), { name: 'cytosol', box: [20, 20, 660, 260] }));
[['PROTEIN', 'eNOS', [60, 80, 90, 40]], ['PROTEIN', 'CAV1', [240, 80, 90, 40]], ['PROTEIN', 'CYGB', [420, 80, 90, 40]]].forEach(function (s) {
  M = CD.species(M, { cls: s[0], name: s[1], box: s[2] }).text;
});
var file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'search-own-')), 'search-own-map.xml');
fs.writeFileSync(file, M);
function pageHunks(dir) {
  var rev = process.env.REV; if (!rev) try { rev = cp.execFileSync('git', ['merge-base', 'HEAD', 'origin/main'], { cwd: dir }).toString().trim(); } catch (e) { rev = 'HEAD'; }
  return require('./lib/page-hunks.js')(dir, rev);
}
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, serviceWorkers: 'block' });
  var page = await ctx.newPage(), errs = [], bad = 0;
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('dialog', function (d) { d.dismiss(); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  if (local) {
    var ed = require('./editor-now.js')(local), hunks = pageHunks(local);
    await page.route(function (u) { return u.href.split('#')[0].split('?')[0] === base.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) console.log('WRONG the page\'s changes did not apply to the live page (' + miss + ' of ' + hunks.length + ')');
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
    await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
  }
  var s = await OM.byFile(page, base, file);
  await settle(page, 1500);
  var search = async function (q) {
    await page.evaluate(function (q) { var f = document.getElementById('m2-search'); f.value = q; f.dispatchEvent(new Event('input')); }, q);
    await page.waitForFunction(function () { return !document.querySelector('#m2-list .m2-none') || !/Searching/.test(document.querySelector('#m2-list .m2-none').textContent); }, null, { timeout: 15000 }).catch(function () {});
    await settle(page, 800);
    return page.evaluate(function () {
      return { none: (document.querySelector('#m2-list .m2-none') || {}).textContent || '', mols: Array.prototype.map.call(document.querySelectorAll('#m2-list .m2-mol'), function (e) { return e.textContent.trim(); }),
        hits: Array.prototype.map.call(document.querySelectorAll('#m2-list .m2-hit'), function (e) { return e.textContent.trim(); }) };
    });
  };
  for (var q of ['eNOS', 'CAV1', 'CYGB', 'cygb']) {
    var r = await search(q);
    ok('Search "' + q + '" lists it on the added map', !r.none && r.mols.some(function (t) { return t.toLowerCase().indexOf(q.toLowerCase()) === 0; }) && r.hits.length >= 1, JSON.stringify(r));
  }
  var z = await search('Zqxwv');
  ok('a name on no map: No match', /No match/.test(z.none), JSON.stringify(z));
  await search('CYGB');
  await page.click('#m2-list .m2-hit');
  await settle(page, 1200);
  var info = await page.evaluate(function () { var i = document.getElementById('m2-info'); return i ? i.textContent : ''; });
  ok('a click on the hit chooses CYGB on the map', /CYGB/.test(info), info.slice(0, 200));
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
