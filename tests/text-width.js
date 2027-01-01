// The map's name, ID and description below the map at one width: the map column's with the list and the panel on the
// right at their usual widths (260 and 230 px). With both there they line up with the map window (its left edge, and its right edge with the
// panel open); the panel shut, opened or dragged wider (360 px) and the list dragged wider (420 px) leave their place and
// width on the page as they are. On test-glycogen-muscle-graphml (the glycogen muscle map that left the website had it before); no script error.
//   node tests/text-width.js [base address] [viewer folder: its page's hunks applied to the page served]
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var { chromium } = require('playwright'), cp = require('child_process');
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
  await page.addInitScript(function () { localStorage.setItem('atlas-map-text', 'below'); });   // the text under the map, kept in code with its Settings row hidden
  await page.goto(await mapAddr.url(base + '#test-glycogen-muscle-graphml'), { waitUntil: 'networkidle' });   // by its list id, turned into its ID (map-id.js) await settle(page, 2500);
  var at = function () { return page.evaluate(function () {
    var r = function (id) { var b = document.getElementById(id).getBoundingClientRect(); return [Math.round(b.left), Math.round(b.right)]; };
    return { text: r('m2-text'), title: r('m2-title'), view: r('m2-view'), page: document.documentElement.clientWidth,
      open: !!document.getElementById('m2-info').getBoundingClientRect().width }; }); };
  var near = function (a, b) { return Math.abs(a - b) <= 2; };
  var shut = await at();
  // an element of the map, found where it is drawn at any panel width: (700, 175) on the page when the map's picture
  // was 1039 by 811 from (234, 66)
  var ib = await page.locator('#m2-img').boundingBox();
  await page.mouse.click(ib.x + ib.width * 466 / 1039, ib.y + ib.height * 109 / 811); await settle(page, 1000);
  var open = await at();
  ok('the panel opened by a click on the map', open.open);
  ok('usual widths, panel open: the description lines up with the map window', near(open.text[0], open.view[0]) && near(open.text[1], open.view[1]), JSON.stringify([open.text, open.view]));
  ok('panel shut: the same place and width', near(shut.text[0], open.text[0]) && near(shut.text[1], open.text[1]), JSON.stringify([shut.text, open.text]));
  ok('the title the same', near(open.title[0], open.text[0]) && near(open.title[1], open.text[1]), JSON.stringify(open.title));
  await page.evaluate(function () { document.querySelector('.m2').style.setProperty('--m2-info-w', '360px'); }); await settle(page, 600);
  var wide = await at();
  ok('panel dragged to 360 px: the same place and width', near(wide.text[0], open.text[0]) && near(wide.text[1], open.text[1]), JSON.stringify(wide.text));
  await page.evaluate(function () { var g = document.querySelector('.m2'); g.style.removeProperty('--m2-info-w'); g.style.setProperty('--m2-list-w', '420px'); }); await settle(page, 600);
  var list = await at();
  ok('list dragged to 420 px: the same place and width', near(list.text[0], open.text[0]) && near(list.text[1], open.text[1]), JSON.stringify(list.text));
  // centred as the map column is between the two usual widths, the list's 260 and the panel's 230 px (0.9 as seen):
  // right of the page's middle by half their difference
  ok('the text centred on the map column', Math.abs((open.text[0] + open.text[1]) / 2 - (open.page / 2 + (260 - 230) * 0.9 / 2)) <= 12, JSON.stringify([open.text, open.page]));
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close(); console.log(bad ? bad + ' WRONG' : 'all ok'); process.exit(bad ? 1 : 0);
})();
