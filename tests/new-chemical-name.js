// A new simple chemical holds its name (release review C, proposal 5): on a new SBGN-ML map, a simple chemical placed
// from the palette (a circle of 40) and named "glucose" grows to the width Standard sizes gives the name (on one line), its height and
// centre kept (drawn as SBGN's stretched circle); a short name ("NO") keeps the circle; one undo takes the name and
// the width back together. Nothing is saved (no token: the map is kept in this browser).
//   node tests/new-chemical-name.js [base] [viewer folder: its editor and the converter's scripts routed in]
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');
var { chromium } = require('playwright');
var argv = process.argv.slice(2), base = argv[0] || 'https://viewer-source.github.io/', local = argv[1];
(async function () {
  var b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1280, height: 800 } }), bad = 0, errs = [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  p.on('pageerror', function (e) { errs.push(e.message); });
  if (local) {
    var ed = require('./editor-now.js')(local), fs = require('fs'), path = require('path');
    await p.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    await p.route('**/renderers/converter/*.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'renderers/converter', new URL(r.request().url()).pathname.split('/').pop()), 'utf8') }); });
  }
  await p.goto(await mapAddr.url(base + '#test-glycolysis-sbgn'), { waitUntil: 'load' });
  await p.waitForSelector('#m2-img', { timeout: 30000 }); await settle(p, 3000);
  var lst = await p.locator('#m2-list').boundingBox();
  var y = Math.min(770, await p.evaluate(function () { var r = [].slice.call(document.querySelectorAll('#m2-list .m2-item')).filter(function (e) { return e.offsetParent; }).pop(); return r ? r.getBoundingClientRect().bottom : 100; }) + 60);
  await p.mouse.click(lst.x + 80, y, { button: 'right' }); await settle(p, 700);
  await p.locator('.m2-cx button').filter({ hasText: /^New SBGN-ML map$/ }).last().click();
  await p.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text && !!document.querySelector('#m2-editwin .m2-ed-palette button'); }, null, { timeout: 60000 }); await settle(p, 2000);
  var text = function () { return p.evaluate(function () { return window.m2EditNow().text; }); };
  var nodes = function () { return p.evaluate(function () { var o = {}; document.querySelectorAll('#m2-img [data-n]').forEach(function (g) { var r = g.getBoundingClientRect(); o[g.getAttribute('data-n')] = [r.left + r.width / 2, r.top + r.height / 2]; }); return o; }); };
  var bbox = async function (id) { var t = await text(), m = new RegExp('<glyph [^>]*id="' + id + '"[^>]*>[\\s\\S]*?<bbox ([^>]*)>').exec(t); if (!m) return null; var g = function (a) { return +(new RegExp('\\b' + a + '="([-\\d.]+)"').exec(m[1]) || [])[1]; }; return [g('x'), g('y'), g('w'), g('h')]; };
  var view = await p.evaluate(function () { var v = document.getElementById('m2-view').getBoundingClientRect(), e = document.getElementById('m2-editwin').getBoundingClientRect(); return [v.left + (Math.min(v.right, e.left) - v.left) / 2, v.top + v.height / 2]; });
  async function place(x, name) {
    await p.keyboard.press('Escape'); await settle(p, 200);
    var had = await nodes();
    var pb = await p.evaluate(function () { var b = [].slice.call(document.querySelectorAll('#m2-editwin .m2-ed-palette button')).filter(function (x) { return x.offsetParent && /^Simple chemical( \(|:| \/|$)/.test(x.title); })[0]; var q = b.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; });
    await p.mouse.click(pb[0], pb[1]); await settle(p, 300);
    await p.mouse.click(x, view[1]); await settle(p, 1200); await p.keyboard.press('Escape'); await settle(p, 300);
    var now = await nodes(), id = Object.keys(now).filter(function (k) { return !had[k]; })[0];
    var b0 = await bbox(id);
    await p.mouse.dblclick(now[id][0], now[id][1]); await settle(p, 700);
    await p.keyboard.type(name); await p.keyboard.press('Enter'); await settle(p, 1500);
    return { id: id, b0: b0, b1: await bbox(id) };
  }
  var g = await place(view[0] - 120, 'glucose');
  ok('placed as a circle of 40', !!g.b0 && g.b0[2] === 40 && g.b0[3] === 40, JSON.stringify(g.b0));
  ok('glucose: wider than its circle', !!g.b1 && g.b1[2] > 52, JSON.stringify(g.b1));
  ok('glucose: its height kept', !!g.b1 && g.b1[3] === 40, JSON.stringify(g.b1));
  ok('glucose: its centre kept', !!g.b1 && Math.abs(g.b1[0] + g.b1[2] / 2 - (g.b0[0] + g.b0[2] / 2)) < 0.6 && Math.abs(g.b1[1] - g.b0[1]) < 0.6, JSON.stringify([g.b0, g.b1]));
  await p.keyboard.press('Control+z'); await settle(p, 1500);
  var u = await bbox(g.id), tu = await text();
  ok('one undo takes the name and the width back', !!u && u[2] === 40 && !/>glucose</.test(tu), JSON.stringify(u));
  await p.keyboard.press('Control+Shift+z'); await settle(p, 1500);
  var a = await place(view[0] + 120, 'NO');
  ok('NO: the circle kept', !!a.b1 && a.b1[2] === 40 && a.b1[3] === 40, JSON.stringify(a.b1));
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
