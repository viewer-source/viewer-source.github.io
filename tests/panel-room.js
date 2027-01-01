// The panel on the right opens clear of the map: a map is placed (Fit, Read, the zoom keys' centre) in the map window
// less the room the right panel will take, so annotations or the Edit panel open beside it without covering it, and the
// map does not move when they open. Wide window: the map's middle is the middle of the map window as it is once the
// panel is open; annotations open, then the Edit panel, the map unmoved and wholly in sight. A narrower window (the
// annotations' card over the map): the map ends before the card. Left chosen, and a phone: no room kept, the map in
// the window's middle. View only, no data repository.
//   node tests/panel-room.js <base address> [--local]
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var { chromium } = require('playwright'), path = require('path'), cp = require('child_process');
var base = process.argv[2] || 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
function viewerHunks() {   // [old, new] pieces of the page's include changed since REV (default HEAD), to apply to the live page's text
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString();
  var out = [];
  d.split(/\n(?=@@ )/).slice(1).forEach(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) {
      if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1));
    });
    out.push([o.join('\n'), n.join('\n')]);
  });
  return out;
}
var bad = 0, errs = [];
function ok(what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); }
async function open(b, width, store, map) {
  var ctx = await b.newContext({ viewport: { width: width, height: 860 } }), page = await ctx.newPage();
  page.on('pageerror', function (e) { errs.push(e.message); });
  await page.addInitScript(function (s) { if (!sessionStorage.getItem('pr-set')) { sessionStorage.setItem('pr-set', '1'); Object.keys(s).forEach(function (k) { localStorage.setItem(k, s[k]); }); } }, store);
  if (local) {
    var hunks = viewerHunks();
    await page.route(function (u) { return u.href.split('#')[0] === base.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) console.log('WRONG the viewer\'s changes did not apply to the page (' + miss + ' of ' + hunks.length + ')');
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
  }
  await page.goto(await mapAddr.url(base + '#' + map), { waitUntil: 'networkidle' });
  await page.waitForFunction(function () { var i = document.querySelector('#m2-view img'); return i && i.complete && i.naturalWidth > 0; });
  await settle(page, 1200);
  return page;
}
function rects(page) {
  return page.evaluate(function () {
    var r = function (s) { var e = document.querySelector(s); if (!e || !e.getClientRects().length) return null; var b = e.getBoundingClientRect(); return { l: b.left, r: b.right, w: b.width }; };
    var info = document.getElementById('m2-info');
    return { view: r('#m2-view'), map: r('#m2-img'), info: info.childNodes.length ? r('#m2-info') : null, ep: r('#m2-epanel') };
  });
}
async function annotate(page) {   // a click on the map until an element's annotations open
  var v = await page.evaluate(function () { var b = document.getElementById('m2-img').getBoundingClientRect(); return [b.left, b.top, b.width, b.height]; });
  for (var fy = 0.15; fy < 0.9; fy += 0.05) for (var fx = 0.15; fx < 0.9; fx += 0.05) {
    await page.mouse.click(v[0] + v[2] * fx, v[1] + v[3] * fy); await settle(page, 60);
    if (await page.evaluate(function () { return document.getElementById('m2-info').childNodes.length > 0; })) { await settle(page, 600); return true; }
  }
  return false;
}
var near = function (a, b, d) { return Math.abs(a - b) <= (d || 2); };
var mid = function (x) { return (x.l + x.r) / 2; };
(async function () {
  var b = await chromium.launch();
  // wide window, Fit: placed for the window as it will be with the panel open
  var p = await open(b, 1440, { 'atlas-view': 'fit' }, 'glycolysis'), a = await rects(p);
  ok('wide, no panel: the map left of the map window\'s middle', mid(a.map) < mid(a.view) - 60, 'map ' + mid(a.map).toFixed(0) + ', window ' + mid(a.view).toFixed(0));
  ok('wide, no panel: room for the panel kept at the right', a.view.r - a.map.r >= 232 - 2, (a.view.r - a.map.r).toFixed(0) + ' px');
  ok('annotations open', await annotate(p));
  var c = await rects(p);
  ok('annotations beside the map, not over it', c.info && c.info.l >= c.view.r - 1);
  ok('the map not moved', near(c.map.l, a.map.l) && near(c.map.r, a.map.r));
  ok('the map centred in the narrowed map window', near(mid(c.map), mid(c.view), 3), 'map ' + mid(c.map).toFixed(0) + ', window ' + mid(c.view).toFixed(0));
  ok('the map wholly in sight', c.map.r <= c.view.r + 1);
  await p.close();
  // the Edit panel on the right (the default side)
  p = await open(b, 1440, { 'atlas-view': 'fit' }, 'glycolysis'); a = await rects(p);
  await p.click('#m2-rail .m2-ri[data-win="edit"]'); await settle(p, 2500);
  c = await rects(p);
  ok('Edit: the panel open on the right', !!c.ep && c.ep.l >= c.view.r - 1);
  ok('Edit: the map not moved', near(c.map.l, a.map.l) && near(c.map.r, a.map.r));
  ok('Edit: the map centred in the narrowed map window', near(mid(c.map), mid(c.view), 3), 'map ' + mid(c.map).toFixed(0) + ', window ' + mid(c.view).toFixed(0));
  // Fit pressed while the panel is open: the window is already narrowed, nothing more kept
  await p.click('#m2-in'); await settle(p, 200);   // zoomed: no longer the mode's view
  await p.click('#m2-mode'); await settle(p, 400);   // Fit again
  var d = await rects(p);
  ok('Edit open, map placed again: centred in the map window', near(mid(d.map), mid(d.view), 3), 'map ' + mid(d.map).toFixed(0) + ', window ' + mid(d.view).toFixed(0));
  await p.close();
  // Read: a map starts at its top, centred left to right in the same room
  p = await open(b, 1440, { 'atlas-view': 'read' }, 'glycolysis'); a = await rects(p);
  // the room as the panel takes it when it opens (the map window narrowed), not a number of its own: the usual width changes
  ok('annotations open (Read)', await annotate(p)); c = await rects(p);
  ok('Read, no panel: the map left of the middle by the panel\'s half', near(mid(a.map), (a.view.l + c.view.r) / 2, 3), 'map ' + mid(a.map).toFixed(0) + ', the map window with the panel open ' + c.view.l.toFixed(0) + ' to ' + c.view.r.toFixed(0));
  await p.close();
  // Left chosen: no room on the right
  p = await open(b, 1440, { 'atlas-view': 'fit', 'atlas-info-side': 'left' }, 'glycolysis'); a = await rects(p);
  ok('Left: no room kept on the right, the map in the map window\'s middle', near(mid(a.map), mid(a.view), 3), 'map ' + mid(a.map).toFixed(0) + ', window ' + mid(a.view).toFixed(0));
  await p.close();
  // a narrower window: the annotations as a card over the map
  p = await open(b, 1000, { 'atlas-view': 'fit' }, 'glycolysis'); a = await rects(p);
  ok('narrower, no card: room kept at the right', a.view.r - a.map.r >= 230, (a.view.r - a.map.r).toFixed(0) + ' px');
  ok('narrower: annotations open', await annotate(p));
  c = await rects(p);
  ok('narrower: the card over the map, the map ending before it', c.info && c.info.l < c.view.r && c.map.r <= c.info.l + 1, c.info ? 'map ' + c.map.r.toFixed(0) + ', card ' + c.info.l.toFixed(0) : '');
  await p.close();
  // a phone: the annotations come up from the bottom; the map in the middle
  p = await open(b, 600, { 'atlas-view': 'fit' }, 'glycolysis'); a = await rects(p);
  ok('phone: the map in the window\'s middle', near(mid(a.map), mid(a.view), 3), 'map ' + mid(a.map).toFixed(0) + ', window ' + mid(a.view).toFixed(0));
  await p.close();
  ok('no page errors', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
