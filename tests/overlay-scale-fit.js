// The Overlays panel's menu Scale reads whole at the right panel's widths (release review B, proposal 12: its entries
// cut at their fifth word once the panel's usual width fell to 200 px, 230 px since): each entry's words, in the
// menu's own font, fit inside the menu beside its label Scale and its arrow, at the usual width (no width kept) and
// at the narrowest (200 px); the full method stays in each entry's hover text. eNOS CellDesigner map, view mode, no token.
//   node tests/overlay-scale-fit.js [base] [--local]
//   --local: the working tree's atlas-app.html (its changes since origin/main, or REV) and overlay/ routed in
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), cp = require('child_process'), os = require('os');
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0, here = path.join(__dirname, '..');
var base = args.filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/';
function liquid(s) { return s.replace(/\{\{ include\.\w+ \| default: "([^"]*)" \}\}/g, '$1'); }
function viewerHunks() {
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'origin/main', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString();
  return d.split(/\n(?=@@ )/).slice(1).map(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    return [liquid(o.join('\n')), liquid(n.join('\n'))];
  });
}
(async function () {
  var b = await chromium.launch(), page = await (await b.newContext({ viewport: { width: 1500, height: 950 } })).newPage(), errs = [], bad = 0, missed = 0;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more !== undefined && !v ? '  ' + more : '')); };
  page.on('pageerror', function (e) { errs.push(e.message); });
  if (local) {
    var hunks = viewerHunks();
    await page.route(function (u) { return u.href.split('#')[0].split('?')[0] === base.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text();
      hunks.forEach(function (h) { if (t.indexOf(h[0]) >= 0) t = t.replace(h[0], function () { return h[1]; }); else missed++; });
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
    await page.route(/\/overlay\/[a-z]+\.js/, function (r) {
      r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(path.join(here, 'overlay', new URL(r.request().url()).pathname.split('/').pop()), 'utf8') });
    });
  }
  var csv = path.join(os.tmpdir(), 'overlay-scale-fit.csv');
  fs.writeFileSync(csv, 'name,value\nCAV1,-1.6\neNOS,1.4\nNOSTRIN,-0.7\nCYGB,1.9\n');
  var stem = 'test-enos-celldesigner';
  for (var w of [null, 200]) {
    await page.goto(base, { waitUntil: 'load' });
    await page.evaluate(function (w) {
      localStorage.clear(); if (w) localStorage.setItem('atlas-info-width:' + location.pathname, String(w));
      return new Promise(function (r) { var q = indexedDB.deleteDatabase('atlas-overlays'); q.onsuccess = q.onerror = q.onblocked = function () { r(); }; });
    }, w);
    await page.goto('about:blank'); await page.goto(await mapAddr.url(base + '#' + stem), { waitUntil: 'load' });
    await page.waitForFunction(function () { var i = document.getElementById('m2-img'); return i && /\.svg|^blob:/.test(i.src || ''); }, null, { timeout: 30000 });
    await settle(page, 2000);
    await page.click('#m2-rail .m2-ri[data-win="plug"]');
    await page.waitForSelector('#m2-info .m2-ov-file', { state: 'attached', timeout: 30000 });
    await page.setInputFiles('#m2-info .m2-ov-file', csv);
    await page.waitForSelector('#m2-info .m2-ov-scale', { timeout: 30000 }); await settle(page, 800);
    var m = await page.evaluate(function () {
      var sel = document.querySelector('#m2-info .m2-ov-scale'), cs = getComputedStyle(sel), c = document.createElement('canvas').getContext('2d');
      c.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
      var room = sel.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 18;   // the arrow's place
      return { panel: Math.round(document.getElementById('m2-info').getBoundingClientRect().width), room: Math.round(room),
        opts: Array.prototype.map.call(sel.options, function (o) { return { text: o.textContent, w: Math.ceil(c.measureText(o.textContent).width), title: o.title || sel.title }; }) };
    });
    m.opts.forEach(function (o) {
      ok('panel ' + m.panel + ' px: "' + o.text + '" whole in the menu', o.w <= m.room, o.w + ' px of text, ' + m.room + ' px of room');
    });
    ok('panel ' + m.panel + ' px: each entry says its full method on hover', m.opts.every(function (o) { return /normalised/.test(o.title); }), JSON.stringify(m.opts));
  }
  if (local) ok('every changed piece of the page found in the live one', !missed, missed + ' missed');
  ok('no page error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('WRONG stopped: ' + e.message); process.exit(1); });
