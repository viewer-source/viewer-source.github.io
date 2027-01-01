// The panels' usual widths, with no width dragged or kept in the browser, at 1512 by 860 (a 15-inch laptop), in every
// theme: the left column's 7 icons (Maps to Full screen) lie on one line (260 px); the right panel (230 px) holds exactly
// 6 of the Edit window's tools on its first line, the rest on the rows below on the same columns, left-aligned, 2.3 px
// apart; with three dummy tools added the rows still line up the same way; the notation signs sit 6 to a row
// (book viewer/panel-widths-5).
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
  // rows of visible elements: [[left, ...] per row], screen px
  var ROWS = function (sel) {
    return p.evaluate(function (s) {
      var rows = {};
      [].forEach.call(document.querySelectorAll(s), function (e) { if (!e.offsetParent) return; var r = e.getBoundingClientRect(), k = Math.round(r.top); (rows[k] = rows[k] || []).push(Math.round(r.left * 10) / 10); });
      return Object.keys(rows).sort(function (a, c) { return a - c; }).map(function (k) { return rows[k]; });
    }, sel);
  };
  var sameColumns = function (rows) {   // every later row starts at the first row's left and keeps its pitch
    var f = rows[0]; return rows.every(function (r) { return r.every(function (x, i) { return Math.abs(x - f[i]) <= 1; }); });
  };
  var pal = await p.evaluate(function () {
    return [].filter.call(document.querySelectorAll('#m2-editwin .m2-ed-palette'), function (e) { return e.offsetParent; }).map(function (g) {
      var rows = {}; [].forEach.call(g.querySelectorAll('button[data-make]'), function (e) { if (!e.offsetParent) return; var k = Math.round(e.getBoundingClientRect().top); rows[k] = (rows[k] || 0) + 1; });
      return Object.keys(rows).map(function (k) { return rows[k]; });
    });
  });
  var full = [].concat.apply([], pal);
  ok('the notation signs 6 to a row', full.length && full.every(function (n) { return n <= 6; }) && full.some(function (n) { return n === 6; }), JSON.stringify(pal));
  await p.click('#m2-rail .m2-ri[data-win="set"]');
  await p.waitForSelector('#m2-set-theme', { state: 'visible', timeout: 30000 });
  var themes = await p.evaluate(function () { return [].map.call(document.getElementById('m2-set-theme').options, function (o) { return o.value; }); });
  for (var th of themes) {
    await p.selectOption('#m2-set-theme', th); await settle(p, 600);
    var icons = await ROWS('#m2-rail .m2-ri');
    ok(th + ': the left icons on one line', icons.length === 1, icons.length + ' lines');
    var t = await ROWS('#m2-editwin .m2-ed-tools > button');
    ok(th + ': the Edit window\'s tools 6 on the first line', t[0] && t[0].length === 6, JSON.stringify(t));
    ok(th + ': the tools\' later rows on the first row\'s columns', sameColumns(t), JSON.stringify(t));
  }
  if (!(await p.locator('#m2-editwin .m2-ed-tools').isVisible())) { await p.click('#m2-rail .m2-ri[data-win="edit"]'); await settle(p, 800); }
  // more tools later: three dummies added beside the others still wrap onto the same columns
  await p.evaluate(function () { var row = document.querySelector('#m2-editwin .m2-ed-tools'), one = row.querySelector('button'); for (var i = 0; i < 3; i++) { var d = one.cloneNode(true); d.id = ''; d.className += ' m2-test-dummy'; row.appendChild(d); } });
  await settle(p, 300);
  var d = await ROWS('#m2-editwin .m2-ed-tools > button');
  ok('with three more tools: 6 a row, the rows on the same columns', d.every(function (r, i) { return i === d.length - 1 ? r.length <= 6 : r.length === 6; }) && sameColumns(d), JSON.stringify(d));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
