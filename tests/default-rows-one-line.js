// Default widths hold every top row on one line: with no width dragged or kept in the browser, at 1512 by 860 (a 15-inch
// laptop), the left column's icons (Maps to Full screen) and the Edit window's tools (Undo to ?) each lie on one line,
// in every theme. Measured: the icons need 257 px (256 in Manga), the tools 263, the
// defaults 260 and 266 (book viewer/panel-widths-1).
//   node tests/default-rows-one-line.js [base]
var settle = require('./lib/settle.js');
var { chromium } = require('playwright');
var base = process.argv.slice(2).filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/';
(async function () {
  var b = await chromium.launch(), bad = 0;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var p = await b.newPage({ viewport: { width: 1512, height: 860 } });
  await p.addInitScript(function () { Object.keys(localStorage).forEach(function (k) { if (/^atlas-(list|info)-width:|^atlas-dev-widths/.test(k)) localStorage.removeItem(k); }); });
  await p.goto(base + '#rcrkbg8v', { waitUntil: 'load' });
  await p.waitForSelector('#m2-rail .m2-ri[data-win="edit"]', { state: 'visible', timeout: 30000 });
  await settle(p, 1200);
  await p.click('#m2-rail .m2-ri[data-win="edit"]');
  await p.waitForSelector('#m2-editwin .m2-ed-tools #m2-ed-help', { state: 'visible', timeout: 30000 });
  await p.click('#m2-rail .m2-ri[data-win="set"]');
  await p.waitForSelector('#m2-set-theme', { state: 'visible', timeout: 30000 });
  var themes = await p.evaluate(function () { return [].map.call(document.getElementById('m2-set-theme').options, function (o) { return o.value; }); });
  for (var th of themes) {
    await p.selectOption('#m2-set-theme', th); await settle(p, 600);
    var r = await p.evaluate(function () {
      var lines = function (els) { return els.filter(function (e) { return e.offsetParent; }).map(function (e) { return Math.round(e.getBoundingClientRect().top); }).filter(function (y, i, a) { return a.indexOf(y) === i; }).length; };
      return { icons: lines([].slice.call(document.querySelectorAll('#m2-rail .m2-ri'))), tools: lines([].slice.call(document.querySelectorAll('#m2-editwin .m2-ed-tools button'))) };
    });
    ok(th + ': the left icons on one line', r.icons === 1, r.icons + ' lines');
    ok(th + ': the Edit window\'s tools on one line', r.tools === 1, r.tools + ' lines');
  }
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
