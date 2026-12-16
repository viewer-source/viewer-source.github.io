// The map's name, ID and description below the map keep one right edge, the map's room, whether the panel on the right
// (annotations) is open or shut: shut, they keep free the room the viewer keeps for the panel when it places the map (freeRight); open, the panel
// takes that room. The same with the panel dragged wider (360 px). On regulation-of-glycogen-metabolism-muscle; no script error.
//   node tests/text-width.js [base address] [viewer folder: its page's hunks applied to the page served]
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), cp = require('child_process');
var argv = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });
var base = argv[0] || 'https://viewer-source.github.io/', local = argv[1];
(async function () {
  var b = await chromium.launch(), bad = 0, errs = [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
  var page = await b.newPage({ viewport: { width: 1512, height: 900 } });
  page.on('pageerror', function (e) { errs.push(e.message); });
  if (local) {
    var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: local, maxBuffer: 1 << 26 }).toString();
    var hunks = d.split(/\n(?=@@ )/).slice(1).map(function (h) {
      var o = [], n = [];
      h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
      return [o.join('\n'), n.join('\n')]; });
    await page.route(function (u) { return u.href.split('#')[0] === base.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      hunks.forEach(function (h) { if (t.indexOf(h[0]) >= 0) t = t.replace(h[0], function () { return h[1]; }); else miss++; });
      if (miss) console.log('note: ' + miss + ' of ' + hunks.length + ' hunks of the page not applied');
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) }); });
  }
  await page.goto(base + '#9drtc1.1', { waitUntil: 'networkidle' }); await page.waitForTimeout(2500);
  var edge = function () { return page.evaluate(function () {
    var r = function (id) { var e = document.getElementById(id), s = getComputedStyle(e), b = e.getBoundingClientRect(); return Math.round(b.right - parseFloat(s.paddingRight) * b.width / e.offsetWidth); };   // the padding in the page's pixels (the page's zoom)
    return { text: r('m2-text'), title: r('m2-title'), open: !!document.querySelector('#m2-info').getBoundingClientRect().width }; }); };
  // a node to click: the first annotated box's middle, from the map's click data, in the page's pixels
  var clickNode = async function () {
    var pt = await page.evaluate(function () { var v = document.getElementById('m2-view').getBoundingClientRect(); return [v.left + v.width * 0.33, v.top + 130]; });
    await page.mouse.click(pt[0], pt[1]); await page.waitForTimeout(1000);
  };
  for (var w of [null, 360]) {
    if (w) { await page.keyboard.press('Escape'); await page.evaluate(function (w) { document.querySelector('.m2').style.setProperty('--m2-info-w', w + 'px'); }, w); await page.waitForTimeout(600); }
    var shut = await edge();
    await page.mouse.click(700, 175); await page.waitForTimeout(1000);
    var open = await edge();
    if (!open.open) { await clickNode(); open = await edge(); }
    var tag = w ? 'panel ' + w + ' px' : 'usual panel';
    ok(tag + ': the panel opened by a click on the map', open.open);
    ok(tag + ': the description ends at one place, shut and open', Math.abs(shut.text - open.text) <= 2, shut.text + ' / ' + open.text);
    ok(tag + ': the title too', Math.abs(shut.title - open.title) <= 2, shut.title + ' / ' + open.title);
  }
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close(); console.log(bad ? bad + ' WRONG' : 'all ok'); process.exit(bad ? 1 : 0);
})();
