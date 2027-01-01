// The panels' icon rows wrap from the left (book viewer/panel-icon-rows-1): the left panel narrowed, the icons on top of
// it go onto a second row, every one in sight inside the row's box, the second row starting where the first does; the
// Edit window narrowed, its tools (the ? the last of them, with no place of its own) wrap as the icons do, every line
// from the left.
//   node tests/icon-rows-wrap.js [base]
var settle = require('./lib/settle.js');
var { chromium } = require('playwright');
var base = process.argv.slice(2).filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/';
(async function () {
  var b = await chromium.launch(), bad = 0, errs = [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  async function open(w) {
    var p = await b.newPage({ viewport: { width: 1400, height: 800 } });
    p.on('pageerror', function (e) { errs.push(e.message); });
    await p.addInitScript(function (w) { localStorage.setItem('atlas-list-width:' + location.pathname, String(w)); localStorage.setItem('atlas-info-width:' + location.pathname, String(w)); }, w);
    await p.goto(base + '#fncvwrqj', { waitUntil: 'load' });
    await p.waitForSelector('#m2-rail .m2-ri[data-win="edit"]', { state: 'visible', timeout: 30000 });
    await settle(p, 1200);
    return p;
  }
  for (var w of [258, 220, 170]) {
    var p = await open(w);
    var r = await p.evaluate(function () {
      var rail = document.getElementById('m2-rail'), rb = rail.getBoundingClientRect();
      var t = [].slice.call(rail.querySelectorAll('.m2-ri')).filter(function (e) { return e.offsetParent; }).map(function (e) { var q = e.getBoundingClientRect(); return { x: Math.round(q.left), y: Math.round(q.top), in: q.top >= rb.top - 0.5 && q.bottom <= rb.bottom + 0.5 }; });
      return { n: t.length, hidden: t.filter(function (e) { return !e.in; }).length, rows: t.map(function (e) { return e.y; }).filter(function (y, i, a) { return a.indexOf(y) === i; }).length, starts: t.filter(function (e, i) { return i === 0 || e.y !== t[i - 1].y; }).map(function (e) { return e.x; }) };
    });
    ok('left panel ' + w + ' px: all ' + r.n + ' icons in sight (' + r.rows + ' row' + (r.rows > 1 ? 's' : '') + '), each row from the left', r.hidden === 0 && r.starts.every(function (x) { return x === r.starts[0]; }) && (w > 250 ? r.rows === 1 : r.rows > 1), JSON.stringify(r));
    await p.close();
  }
  for (var w of [258, 240, 200]) {
    var p = await open(w);
    await p.click('#m2-rail .m2-ri[data-win="edit"]');
    await p.waitForSelector('#m2-editwin .m2-ed-tools #m2-ed-help', { state: 'visible', timeout: 30000 });
    await settle(p, 800);
    var t = await p.evaluate(function () {
      var row = document.querySelector('#m2-editwin .m2-ed-tools'), rr = row.getBoundingClientRect();
      var s = [].slice.call(row.querySelectorAll('button')).filter(function (e) { return e.offsetParent; }).map(function (e) { var q = e.getBoundingClientRect(); return { x: Math.round(q.left), r: Math.round(q.right), y: Math.round(q.top) }; });
      var first = s[0], wrapped = s.filter(function (e) { return e.y !== first.y; });
      return { right: Math.round(rr.right), first: first.x, wrapped: wrapped.length, wrappedX: wrapped.map(function (e) { return e.x; }), help: s[s.length - 1], prev: s[s.length - 2] };
    });
    if (!t.wrapped) ok('Edit window ' + w + ' px: one line, the ? after the sign before it, as every tool', t.help.x - t.prev.r <= 3 && t.help.x > t.prev.r, JSON.stringify(t));
    else ok('Edit window ' + w + ' px: ' + t.wrapped + ' wrapped, from the left, the ? at the left', t.wrappedX[0] === t.first && t.wrappedX.every(function (x, i) { return i === 0 || x > t.wrappedX[i - 1]; }) && t.help.x < t.first + 40 * t.wrapped, JSON.stringify(t));
    await p.close();
  }
  ok('no page errors', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
