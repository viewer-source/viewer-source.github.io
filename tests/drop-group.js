// A file dragged from the computer onto the map list (own.js fileGroupAt, fileMark): it goes into the group it is
// dropped on, at the group's end, by the same rule as the group's right-click Add map from file; elsewhere to the top.
//   1. No token: dragged over a group of the reader's (its heading, a map row, No maps yet): the whole group lit, heading
//      and rows, nothing else; dropped on the heading, the map in that group.
//   2. Dropped on a map row of that group: the map after the group's last one.
//   3. Over a website group (no token: it takes none of the reader's maps), or over the map: no group lit, a line at the
//      list's top; dropped there, the map in no group.
//   4. The marks gone at the drop, and a moment after the file leaves the page.
//   5. Right-click Add map from file on the group's heading: the same group as a drop there.
//   6. With a token (GitHub played here): a website group lit and taking the file, its page naming that group and an
//      order after the group's last.
//   node tests/drop-group.js [base address] [--local]
// --local: the editor and the viewer of the working tree routed into the live page (build the editor first; REV the
// release the live page is, default HEAD).
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), cp = require('child_process');
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..'), checks = path.join(here, '..', 'notes', 'check-files');
var MAP = fs.readFileSync(path.join(checks, 'not-gate-one-input-v01.xml'), 'utf8'), G = 'Dropped here';
function viewerHunks() {
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString();
  return d.split(/\n(?=@@ )/).slice(1).map(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    return [o.join('\n'), n.join('\n')];
  });
}
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage(), errs = [], bad = 0, said = [];
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('dialog', function (d) { said.push(d.message()); d.accept().catch(function () {}); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
  if (local) {
    var ed = require('./editor-now.js')(here), hunks = viewerHunks();
    await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    await page.route(function (u) { return u.href.split('#')[0] === base.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text();
      hunks.forEach(function (h) { if (t.indexOf(h[0]) >= 0) t = t.replace(h[0], function () { return h[1]; }); });
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
  }
  var open = async function () {
    await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await settle(page, 3000);
    if (!(await page.$('#m2-list .m2-map:visible'))) await page.click('.m2-ri[data-win="list"]');
    await page.waitForSelector('#m2-list .m2-map', { state: 'visible', timeout: 30000 });
  };
  // a file dragged over the element sel matches (its nth), and dropped there unless only over
  var drag = function (sel, nth, name, only) {
    return page.evaluate(function (a) {
      var el = a.sel === 'view' ? document.elementFromPoint(innerWidth - 200, innerHeight / 2) : document.querySelectorAll(a.sel)[a.nth];
      if (!el) return 'none';
      var r = el.getBoundingClientRect(), dt = new DataTransfer();
      dt.items.add(new File([a.text], a.name, { type: 'text/xml' }));
      var o = { dataTransfer: dt, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, bubbles: true, cancelable: true };
      el.dispatchEvent(new DragEvent('dragenter', o)); el.dispatchEvent(new DragEvent('dragover', o));
      if (!a.only) el.dispatchEvent(new DragEvent('drop', o));
      return 'ok';
    }, { sel: sel, nth: nth || 0, name: name, text: MAP, only: !!only });
  };
  var marks = function () {
    return page.evaluate(function () {
      return { lit: Array.prototype.map.call(document.querySelectorAll('#m2-list .m2-file-in'), function (x) { return (x.classList.contains('m2-group') ? 'H:' : x.classList.contains('m2-empty') ? 'E:' : 'M:') + (x.dataset.group || ''); }),
        top: Array.prototype.map.call(document.querySelectorAll('#m2-list .m2-file-top'), function (x) { return x === document.querySelector('#m2-list .m2-group, #m2-list .m2-item'); }) };
    });
  };
  var rowOf = function (n) { return page.waitForFunction(function (n) { var x = Array.prototype.filter.call(document.querySelectorAll('#m2-list .m2-map'), function (b) { return b.querySelector('.m2-name').textContent === n; })[0]; return x ? { group: x.dataset.group, id: x.dataset.id } : null; }, n, { timeout: 30000 }).then(function (h) { return h.jsonValue(); }).catch(function () { return null; }); };
  var groupNames = function (g) { return page.$$eval('#m2-list .m2-map', function (l, g) { return l.filter(function (x) { return x.dataset.group === g; }).map(function (x) { return x.querySelector('.m2-name').textContent; }); }, g); };

  await page.goto(await mapAddr.url(base + '#test-glycolysis-graphml'), { waitUntil: 'load' });
  await page.evaluate(function (g) { localStorage.setItem('atlas-mine-groups', JSON.stringify([g])); }, G);
  await page.reload({ waitUntil: 'load' }); await open();
  var H = '#m2-list .m2-group[data-group="' + G + '"]';
  await drag(H, 0, 'x.xml', true);
  var m1 = await marks();
  ok('1. over the heading of a group of the reader\'s: heading and No maps yet lit, nothing else', m1.lit.join() === 'H:' + G + ',E:' + G && !m1.top.length, JSON.stringify(m1));
  await drag('#m2-list .m2-empty[data-group="' + G + '"]', 0, 'x.xml', true);
  ok('1. over its No maps yet: the same', (await marks()).lit.join() === 'H:' + G + ',E:' + G);
  await drag(H, 0, 'drop-a.xml');
  var a = await rowOf('drop-a');
  ok('1. dropped on the heading: the map in that group', a && a.group === G, JSON.stringify(a));
  var m4 = await marks();
  ok('4. the marks gone at the drop', !m4.lit.length && !m4.top.length, JSON.stringify(m4));
  await settle(page, 1500);
  await drag('#m2-list .m2-map[data-group="' + G + '"]', 0, 'x.xml', true);
  var m2 = await marks();
  ok('2. over a map row of the group: the whole group lit', m2.lit.join() === 'H:' + G + ',M:' + G, JSON.stringify(m2));
  await drag('#m2-list .m2-map[data-group="' + G + '"]', 0, 'drop-b.xml');
  var bb = await rowOf('drop-b');
  ok('2. dropped on a map row: in the group, after its last map', bb && bb.group === G && (await groupNames(G)).join() === 'drop-a,drop-b', JSON.stringify(await groupNames(G)));
  await settle(page, 1500);
  var siteG = await page.$$eval('#m2-list .m2-group[data-group]:not(.m2-mine):not(.m2-link-group)', function (l) { return l.length ? l[0].dataset.group : null; });
  var siteRow = '#m2-list .m2-map:not(.m2-mine)[data-group="' + (siteG || '') + '"]';
  await drag(siteRow, 0, 'x.xml', true);
  var m3 = await marks();
  ok('3. over a website group, no token: nothing lit, a line at the list\'s top', !!siteG && !m3.lit.length && m3.top.join() === 'true', siteG + ' ' + JSON.stringify(m3));
  await drag('view', 0, 'x.xml', true);
  var m3b = await marks();
  ok('3. over the map: a line at the list\'s top', !m3b.lit.length && m3b.top.join() === 'true', JSON.stringify(m3b));
  var t4 = Date.now(), gone = await page.waitForFunction(function () { return !document.querySelector('#m2-list .m2-file-in, #m2-list .m2-file-top'); }, null, { timeout: 3000 }).then(function () { return true; }, function () { return false; });
  ok('4. the marks gone a moment after the file leaves', gone, (Date.now() - t4) + ' ms');
  await drag(siteRow, 0, 'drop-c.xml');
  var c = await rowOf('drop-c');
  ok('3. dropped on a website group, no token: the map in no group', c && c.group === '', JSON.stringify(c));
  await settle(page, 1500);
  await page.click(H, { button: 'right' }); await settle(page, 300);
  var chooser = page.waitForEvent('filechooser');
  await page.click('.m2-cx button:text-is("Add map from file")');
  await (await chooser).setFiles([{ name: 'pick-d.xml', mimeType: 'text/xml', buffer: Buffer.from(MAP) }]);
  var d = await rowOf('pick-d');
  ok('5. right-click Add map from file on the heading: the same group, at its end', d && d.group === G && (await groupNames(G)).join() === 'drop-a,drop-b,pick-d', JSON.stringify(await groupNames(G)));

  // 6: with a token, GitHub played here
  var S = await require('./lib/gh-mock.js')(page, ctx, base);
  S.listing = [];   // maps/ on GitHub: none of the owner's yet
  await page.evaluate(function () { localStorage.setItem('atlas-edit-token', 'test-token'); });
  await page.reload({ waitUntil: 'load' }); await open();
  var tab = async function (sp) { var t = await page.$('.m2-space-sw [data-space="' + sp + '"][aria-pressed="false"]'); if (t) { await t.click(); await settle(page, 1500); } };
  await tab('site');
  await page.waitForSelector('#m2-list .m2-group[data-group]:not(.m2-mine):not(.m2-link-group)', { timeout: 30000 }).catch(function () {});
  siteG = await page.$$eval('#m2-list .m2-group[data-group]:not(.m2-mine):not(.m2-link-group)', function (l) { return l.length ? l[0].dataset.group : null; });
  siteRow = '#m2-list .m2-map:not(.m2-mine)[data-group="' + (siteG || '') + '"]';
  await drag(siteRow, 0, 'x.xml', true);
  var m6 = await marks();
  ok('6. with a token, over a website group: that group lit', !!siteG && m6.lit.length > 1 && m6.lit.every(function (x) { return x.slice(2) === siteG; }) && m6.lit[0] === 'H:' + siteG, siteG + ' ' + JSON.stringify(m6));
  await drag(siteRow, 0, 'drop-e.xml');
  await page.waitForFunction(function () { return !document.querySelector('#m2-list .m2-wait'); }, null, { timeout: 30000 }).catch(function () {});
  await settle(page, 2000);
  var pg = Object.keys(S.files).filter(function (p) { return /^maps\/drop-e[^/]*\.md$/.test(p); }).map(function (p) { return S.files[p]; })[0] || '';
  var orders = (S.site || []).filter(function (m) { return m.group === siteG; }).map(function (m) { return m.order || 0; });
  var ord = +((pg.match(/order: (\d+)/) || [])[1]);
  ok('6. dropped there: its page names the group, its order after the group\'s last', pg.indexOf('group: "' + siteG + '"') >= 0 && ord > Math.max.apply(null, orders.concat([0])), JSON.stringify(pg) + ' ' + orders.join());
  await settle(page, 1500); await tab('mine');
  await page.waitForSelector('#m2-list .m2-map[data-group="' + G + '"]', { timeout: 30000 }).catch(function () {});
  await drag('#m2-list .m2-map[data-group="' + G + '"]', 0, 'x.xml', true);
  var m7 = await marks();
  ok('6. with a token, in GitHub, over a map of a group: that group lit', m7.lit[0] === 'H:' + G && m7.lit.length > 1 && m7.lit.every(function (x) { return x.slice(2) === G; }), JSON.stringify(m7));
  await drag('#m2-list .m2-map[data-group="' + G + '"]', 0, 'drop-f.xml');
  await page.waitForFunction(function () { return !document.querySelector('#m2-list .m2-wait'); }, null, { timeout: 30000 }).catch(function () {});
  await settle(page, 2000);
  var pf = Object.keys(S.files).filter(function (p) { return /^maps\/drop-f[^/]*\.md$/.test(p); }).map(function (p) { return S.files[p]; })[0] || '';
  ok('6. dropped there: its page names the group', pf.indexOf('group: "' + G + '"') >= 0, JSON.stringify(pf));
  ok('no message boxes', !said.length, JSON.stringify(said));
  ok('no script errors', !errs.length, errs.join(' | '));
  await page.unrouteAll({ behavior: 'ignoreErrors' }); await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok'); process.exit(bad ? 1 : 0);
})();
