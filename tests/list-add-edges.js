// Adding maps at the edges (release review D and A, wave 2), no token: the maps kept in this browser.
//   rows:   a refused file's row shows its whole name, the reason on a line under it, in the error colour (D3, D4)
//   gpml:   a GPML file (MINERVA's export menu offers it), dropped on the map or picked: a red row saying the
//           format is not read, never nothing (A, finding 1)
//           a plain GraphML (NetworkX, Cytoscape: no yEd layout) picked: its red row says the way on, laid out in yEd
//   twomaps: an SBGN-ML file with two maps picked: added, its first map drawn, and "<name>: only the first of its 2
//           maps is read." said by the pointer (the second was dropped silently)
//   quota:  the site's storage at 2 MB (as a nearly full disk), a 5 MB CellDesigner map added: not listed as kept, its
//           red row saying the browser has no room, in words, and nothing back after a reload (D2)
//   lsfull: localStorage full (another page of the same address can fill it), a map added: still listed after a
//           reload (D1; the map was in the browser's database, the list read it only by a flag in localStorage)
//   again:  the same file added again says so by the pointer (Already in your maps, and once the map was edited, with
//           your changes, and its name) (A, finding 2; the edited map still comes back, as designed); once deleted,
//           added again: Brought back from Deleted and its name said, one map in the list
//   zipname: a MINERVA zip whose top map is map.xml with no name inside: that map named after the zip, as its group;
//           a submap keeps its file's name (A, finding 7)
//   menulit: the list's right-click menu opened by the mouse, the pointer on its third item: that item alone lit, the
//           first one (which takes the keys) not lit beside it (C, fault 2)
//   deleted: the map shown deleted (Delete map, no next map in its tab): shown from Deleted, its row lit, no pencil; after
//           a reload the same: Deleted open, its row lit, no pencil (C, fault 3)
//   node tests/list-add-edges.js [base address] [--local] [--part=rows,...] [--pic=<dir>] [--data=<the data clone>]
// --local: the editor and the viewer of the working tree routed into the live page (as tests/add-files.js).
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');
require('./lib/side-left.js');
var { chromium } = require('playwright'), path = require('path'), cp = require('child_process'), clip = require('./lib/clip.js');
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
var partArg = process.argv.filter(function (x) { return /^--part=/.test(x); })[0], parts = partArg ? partArg.slice(7).split(',') : null;
var want = function (p) { return !parts || parts.indexOf(p) >= 0; };
var picArg = process.argv.filter(function (x) { return /^--pic=/.test(x); })[0], picDir = picArg ? picArg.slice(6) : null;   // --pic=<dir>: a picture of the list at each part's end, for the book
async function pic(page, name, note) {   // the list's top; note: the whole window's top half, where the note by the pointer shows
  if (!picDir) return;
  var r = note ? await page.evaluate(function () { var n = document.querySelector('.m2-mnote:not([hidden])'); return n ? n.getBoundingClientRect().toJSON() : null; }) : null;
  require('fs').mkdirSync(picDir, { recursive: true });
  await page.screenshot({ path: path.join(picDir, name + '.png'), clip: { x: 0, y: 0, width: r ? Math.max(340, Math.ceil(r.right) + 12) : 340, height: r ? Math.max(300, Math.ceil(r.bottom) + 12) : 300 } });
}
function viewerHunks() {
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString();
  return d.split(/\n(?=@@ )/).slice(1).map(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    return [o.join('\n'), n.join('\n')];
  });
}
var bad = 0, ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
var ed = local ? require('./editor-now.js')(here) : null, hunks = local ? viewerHunks() : [];
async function open(ctx, hash) {   // a page of the site (the working tree's with --local), the list shown
  var page = await ctx.newPage(), errs = [], said = [];
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('dialog', function (d) { said.push(d.message()); d.accept().catch(function () {}); });
  if (local) {
    await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    await page.route(function (u) { return u.href.split('#')[0] === base.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text();
      hunks.forEach(function (h) { if (t.indexOf(h[0]) >= 0) t = t.replace(h[0], function () { return h[1]; }); });
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
  }
  await page.goto(await mapAddr.url(base + (hash || '#test-glycolysis-graphml')), { waitUntil: 'load' });
  await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await settle(page, 3000);
  await listShown(page);
  page.errs = errs; page.said = said;
  return page;
}
async function listShown(page) {
  if (!(await page.$('#m2-list .m2-map:visible'))) await page.click('.m2-ri[data-win="list"]');
  await page.waitForSelector('#m2-list .m2-map', { state: 'visible', timeout: 30000 });
}
async function pick(page, files, wait) {   // Add map from file, the files given as { name, buffer }
  await listShown(page);
  await clip.menuOn(page, '');
  var ch = page.waitForEvent('filechooser');
  await page.click('.m2-cx button:text-is("Add map from file")');
  await (await ch).setFiles(files.map(function (f) { return { name: f.name, mimeType: f.type || 'text/xml', buffer: f.buffer }; }));
  await settle(page, wait || 6000);
}
var dataArg = process.argv.filter(function (x) { return /^--data=/.test(x); })[0], dataDir = dataArg ? dataArg.slice(7) : process.env.VIEWER_DATA;   // the data clone (part quota's large map)
var names = function (page) { return page.$$eval('#m2-list .m2-map .m2-name', function (l) { return l.map(function (x) { return x.textContent; }); }); };
(async function () {
  var b = await chromium.launch();
  if (want('rows')) {
    var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await open(ctx);
    var long = 'a-broken-file-with-a-long-name.graphml';
    await pick(page, [{ name: long, buffer: Buffer.from('not a map') }]);
    var r = await page.evaluate(function () {
      var row = document.querySelector('#m2-list .m2-wait-bad');
      if (!row) return null;
      var n = row.querySelector('.m2-name'), w = row.querySelector('.m2-wait-why'), probe = document.createElement('span');
      probe.style.color = 'var(--m2-error)'; row.appendChild(probe); var err = getComputedStyle(probe).color; probe.remove();
      return { name: n.textContent, whole: n.scrollWidth <= n.clientWidth + 1, under: w.getBoundingClientRect().top >= n.getBoundingClientRect().bottom - 1, colour: getComputedStyle(row).color, err: err, why: w.textContent };
    });
    ok('rows: the refused file has its red row', !!r, JSON.stringify(r));
    if (r) {
      ok('rows: its whole name shown (D3)', r.whole && r.name === long.replace(/\.graphml$/, ''), JSON.stringify(r));
      ok('rows: the reason on a line under the name (D3)', r.under, r.why);
      ok('rows: the row in the error colour (D4)', r.colour === r.err, r.colour + ' against ' + r.err);
    }
    await pic(page, 'rows');
    ok('rows: no script errors', !page.errs.length, page.errs.join(' | '));
    await ctx.close();
  }
  if (want('gpml')) {
    var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await open(ctx);
    var gpml = '<?xml version="1.0" encoding="UTF-8"?>\n<Pathway Name="cAMP"><Graphics BoardWidth="100" BoardHeight="100"/></Pathway>\n';
    var before = await names(page);
    await page.evaluate(function (t) {   // dropped on the map, as from the computer
      var dt = new DataTransfer(); dt.items.add(new File([t], 'dropped-camp.gpml', { type: '' }));
      var at = document.getElementById('m2-view') || document.body;
      at.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
    }, gpml);
    await settle(page, 3000);
    var rows = function () { return page.$$eval('#m2-list .m2-wait-bad', function (l) { return l.map(function (x) { return x.textContent; }); }); };
    var r1 = await rows();
    ok('gpml: dropped, a red row saying GPML is not read', r1.length === 1 && /^dropped-camp\.gpml/.test(r1[0]) && /GPML .*not read/.test(r1[0]), JSON.stringify(r1));
    if (await page.$('#m2-list .m2-wait-bad')) { await page.click('#m2-list .m2-wait-bad'); await settle(page, 300); }
    await pick(page, [{ name: 'picked-camp.gpml', buffer: Buffer.from(gpml) }], 3000);
    var r2 = await rows();
    ok('gpml: picked, the same red row', r2.length === 1 && /^picked-camp\.gpml/.test(r2[0]) && /GPML .*not read/.test(r2[0]), JSON.stringify(r2));
    ok('gpml: nothing added to the list', (await names(page)).join() === before.join());
    if (await page.$('#m2-list .m2-wait-bad')) { await page.click('#m2-list .m2-wait-bad'); await settle(page, 300); }
    var plain = '<?xml version="1.0" encoding="UTF-8"?>\n<graphml xmlns="http://graphml.graphdrawing.org/xmlns"><graph edgedefault="directed"><node id="a"/><node id="b"/><edge source="a" target="b"/></graph></graphml>\n';
    await pick(page, [{ name: 'networkx.graphml', buffer: Buffer.from(plain) }], 3000);
    var r3 = await rows();
    ok('gpml: a plain GraphML picked, its red row says to lay it out in yEd', r3.length === 1 && /^networkx/.test(r3[0]) && /no layout: lay it out in yEd and save it again/.test(r3[0]), JSON.stringify(r3));
    await pic(page, 'gpml');
    ok('gpml: no script errors, no message box', !page.errs.length && !page.said.length, page.errs.join(' | ') + JSON.stringify(page.said));
    await ctx.close();
  }
  if (want('twomaps')) {
    var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await open(ctx);
    var g = function (id, x) { return '<glyph class="macromolecule" id="' + id + '"><label text="' + id + '"/><bbox x="' + x + '" y="20" w="60" h="30"/></glyph>'; };
    var two = '<?xml version="1.0" encoding="UTF-8"?>\n<sbgn xmlns="http://sbgn.org/libsbgn/0.3"><map id="m1" language="process description">' + g('AKT1', 20) + '</map><map id="m2" language="process description">' + g('MTOR', 20) + '</map></sbgn>\n';
    await page.evaluate(function () { window.__notes = []; new MutationObserver(function () { var n = document.querySelector('.m2-mnote'); if (n && !n.hidden && window.__notes[window.__notes.length - 1] !== n.textContent) window.__notes.push(n.textContent); }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true }); });
    await pick(page, [{ name: 'two-maps.sbgn', buffer: Buffer.from(two) }], 3000);
    var s = await page.evaluate(function () { return window.__notes.slice(); });
    ok('twomaps: added', (await names(page)).some(function (x) { return /^two-maps/.test(x); }), (await names(page)).join());
    ok('twomaps: "two-maps: only the first of its 2 maps is read." said', s.some(function (x) { return /^two-maps: only the first of its 2 maps is read\.$/.test(x); }), JSON.stringify(s));
    ok('twomaps: no script errors, no message box', !page.errs.length && !page.said.length, page.errs.join(' | ') + JSON.stringify(page.said));
    await ctx.close();
  }
  if (want('quota') && !dataDir) ok('quota: the data clone given (--data= or VIEWER_DATA)', false);
  if (want('quota') && dataDir) {
    var big = path.join(dataDir, 'test-maps', 'sets', 'quick', 'rcd_DEATH_RECEPTOR_PATHWAYS.xml');
    var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await open(ctx);
    var cdp = await ctx.newCDPSession(page);
    await cdp.send('Storage.overrideQuotaForOrigin', { origin: new URL(base).origin, quotaSize: 2 * 1024 * 1024 });
    await pick(page, [{ name: 'quota-big.xml', buffer: require('fs').readFileSync(big) }], 15000);
    var listed = (await names(page)).filter(function (n) { return /quota-big|DEATH|death/i.test(n); });
    var red = await page.$$eval('#m2-list .m2-wait-bad', function (l) { return l.map(function (x) { return x.textContent; }); });
    ok('quota: the map not listed as kept', !listed.length, JSON.stringify(listed));
    ok('quota: its red row says the browser has no room, in words', red.length === 1 && /^quota-big/.test(red[0]) && /no room left/.test(red[0]) && !/QuotaExceeded/.test(red[0]), JSON.stringify(red));
    await pic(page, 'quota');
    ok('quota: no script errors', !page.errs.length, page.errs.join(' | '));
    await page.reload({ waitUntil: 'load' }); await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await settle(page, 3000); await listShown(page);
    var after = (await names(page)).filter(function (n) { return /quota-big|DEATH|death/i.test(n); });
    ok('quota: after a reload, as said: not there', !after.length, JSON.stringify(after));
    await ctx.close();
  }
  if (want('lsfull')) {
    var checks = require('./lib/check-files.js')();
    var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await open(ctx);
    var filled = await page.evaluate(function () {   // every byte localStorage takes, in pieces halving down to one letter
      var n = 0;
      for (var size = 1 << 20; size >= 1; size >>= 1) { var t = 'x'.repeat(size); for (;;) { try { localStorage.setItem('test-fill-' + n, t); n++; } catch (e) { break; } } }
      try { localStorage.setItem('test-fill-probe', 'x'); return false; } catch (e) { return n; }
    });
    ok('lsfull: localStorage filled', !!filled, String(filled));
    await pick(page, [{ name: 'lsfull-map.xml', buffer: require('fs').readFileSync(path.join(checks, 'not-gate-one-input-v01.xml')) }]);
    ok('lsfull: the map added', (await names(page)).indexOf('lsfull-map') >= 0);
    await page.reload({ waitUntil: 'load' }); await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await settle(page, 3000); await listShown(page);
    await page.waitForFunction(function () { return Array.prototype.some.call(document.querySelectorAll('#m2-list .m2-map .m2-name'), function (x) { return x.textContent === 'lsfull-map'; }); }, null, { timeout: 20000 }).catch(function () {});
    ok('lsfull: after a reload, still listed', (await names(page)).indexOf('lsfull-map') >= 0, (await names(page)).slice(0, 4).join());
    await pic(page, 'lsfull');
    ok('lsfull: no script errors', !page.errs.length, page.errs.join(' | '));
    await ctx.close();
  }
  if (want('again')) {
    var checks = require('./lib/check-files.js')(), buf = require('fs').readFileSync(path.join(checks, 'not-gate-one-input-v01.xml'));
    var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await open(ctx);
    var watch = function () { return page.evaluate(function () {   // every note said by the pointer, kept as it shows
      window.__notes = [];
      new MutationObserver(function () { var n = document.querySelector('.m2-mnote'); if (n && !n.hidden && window.__notes[window.__notes.length - 1] !== n.textContent) window.__notes.push(n.textContent); }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['hidden'] });
    }); };
    var notes = function () { return page.evaluate(function () { return window.__notes.slice(); }); };
    await pick(page, [{ name: 'again-map.xml', buffer: buf }]);
    var n0 = (await names(page)).filter(function (x) { return /^again-map/.test(x); });
    await watch();
    await pick(page, [{ name: 'again-map.xml', buffer: buf }]);
    var s1 = await notes(), n1 = (await names(page)).filter(function (x) { return /^again-map/.test(x); });
    ok('again: added again, still one map', n0.length === 1 && n1.join() === n0.join(), n1.join());
    ok('again: "Already in your maps: <name>." said', s1.some(function (x) { return /^Already in your maps: again-map/.test(x); }), JSON.stringify(s1));
    await page.evaluate(function () { return new Promise(function (res) {   // the map edited since (its kept text changed, as an edit writes it)
      var q = indexedDB.open('atlas-edit-drafts'); q.onsuccess = function () {
        var st = q.result.transaction('mine', 'readwrite').objectStore('mine'), g = st.getAll();
        g.onsuccess = function () { g.result.forEach(function (r) { if (r.file === 'again-map.xml') { r.text = r.text.replace('</sbml>', '<!-- moved --></sbml>'); st.put(r, r.id); } }); };
        st.transaction.oncomplete = function () { res(); };
      };
    }); });
    await page.reload({ waitUntil: 'load' }); await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await settle(page, 3000); await listShown(page);
    await watch();
    await pick(page, [{ name: 'again-map.xml', buffer: buf }], 1500);
    await page.waitForSelector('.m2-mnote:not([hidden])', { timeout: 8000 }).catch(function () {});
    await pic(page, 'again', true);
    await settle(page, 4000);
    var s2 = await notes();
    ok('again: edited, "Already in your maps, with your changes: <name>." said', s2.some(function (x) { return /^Already in your maps, with your changes: again-map/.test(x); }), JSON.stringify(s2));
    var kept = await page.evaluate(function () { return new Promise(function (res) { var q = indexedDB.open('atlas-edit-drafts'); q.onsuccess = function () { var g = q.result.transaction('mine').objectStore('mine').getAll(); g.onsuccess = function () { res(g.result.filter(function (r) { return r.file === 'again-map.xml'; }).map(function (r) { return /<!-- moved -->/.test(r.text); })); }; }; }); });
    ok('again: the edits kept, as designed', kept.join() === 'true', kept.join());
    // deleted (Delete map: into Deleted), then the same file added again: brought back, said so, no second map
    await page.click('#m2-list .m2-map:has(.m2-name:text-is("again-map"))', { button: 'right' }); await page.waitForTimeout(500);
    await page.click('.m2-cx button:text-is("Delete map")'); await settle(page, 3000);
    await watch();
    await pick(page, [{ name: 'again-map.xml', buffer: buf }], 1500);
    await page.waitForSelector('.m2-mnote:not([hidden])', { timeout: 8000 }).catch(function () {});
    await settle(page, 3000);
    var s3 = await notes(), n3 = (await names(page)).filter(function (x) { return /^again-map/.test(x); });
    ok('again: out of Deleted, "Brought back from Deleted: <name>." said', s3.some(function (x) { return /^Brought back from Deleted: again-map/.test(x); }), JSON.stringify(s3));
    ok('again: out of Deleted, one map in the list', n3.length === 1, n3.join());
    ok('again: no script errors', !page.errs.length, page.errs.join(' | '));
    await ctx.close();
  }
  if (want('zipname')) {
    var checks = require('./lib/check-files.js')(), one = path.join(checks, 'not-gate-one-input-v01.xml'), two = path.join(checks, 'or-gate-one-input-v01.xml');
    var zipOf = function (top) { return cp.execFileSync('python3', ['-c', 'import sys, io, zipfile\nb = io.BytesIO(); z = zipfile.ZipFile(b, "w")\nz.write(sys.argv[1], sys.argv[3]); z.write(sys.argv[2], "submaps/sub-one.xml"); z.close(); sys.stdout.buffer.write(b.getvalue())', one, two, top]); };
    var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await open(ctx);
    await pick(page, [{ name: 'Skin_project.zip', type: 'application/zip', buffer: zipOf('map.xml') }, { name: 'Gut_project.zip', type: 'application/zip', buffer: zipOf('overview.xml') }], 12000);
    var inGroup = function (g) { return page.$$eval('#m2-list .m2-map[data-group="' + g + '"] .m2-name', function (l) { return l.map(function (x) { return x.textContent; }); }); };
    var sk = await inGroup('Skin_project'), gu = await inGroup('Gut_project');
    ok('zipname: map.xml at the top named after its zip', sk[0] === 'Skin_project' && sk[1] === 'sub-one', sk.join(' | '));
    ok('zipname: overview.xml at the top named after its zip', gu[0] === 'Gut_project' && gu[1] === 'sub-one', gu.join(' | '));
    await pic(page, 'zipname');
    ok('zipname: no script errors', !page.errs.length, page.errs.join(' | '));
    await ctx.close();
  }
  if (want('menulit')) {
    var ctx = await b.newContext({ viewport: { width: 1280, height: 800 } }), page = await open(ctx);
    var at = await page.evaluate(function () { var l = document.getElementById('m2-list').getBoundingClientRect(); var r = [].slice.call(document.querySelectorAll('#m2-list .m2-item')).filter(function (e) { return e.offsetParent; }).pop().getBoundingClientRect(); return { x: l.left + 80, y: Math.min(770, r.bottom + 60) }; });
    await page.mouse.move(at.x, at.y, { steps: 8 }); await page.mouse.click(at.x, at.y, { button: 'right' }); await page.waitForTimeout(600);
    var third = await page.$$eval('.m2-cx button', function (l) { var r = l[2].getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, t: l[2].textContent }; });
    await page.mouse.move(third.x, third.y, { steps: 10 }); await page.waitForTimeout(400);
    var lit = await page.$$eval('.m2-cx button', function (l) { return l.filter(function (x) { var c = getComputedStyle(x).backgroundColor; return c !== 'rgba(0, 0, 0, 0)' && c !== 'transparent'; }).map(function (x) { return x.textContent; }); });
    if (picDir) await page.screenshot({ path: path.join(picDir, 'menulit.png'), clip: await page.$eval('.m2-cx', function (m) { var r = m.getBoundingClientRect(); return { x: Math.max(0, r.left - 60), y: Math.max(0, r.top - 30), width: r.width + 120, height: Math.min(r.height + 60, 760 - Math.max(0, r.top - 30)) }; }) });
    ok('menulit: only the item under the pointer lit', lit.length === 1 && lit[0] === third.t, JSON.stringify(lit));
    await page.keyboard.press('Escape'); await page.waitForTimeout(300);
    await page.mouse.click(at.x, at.y, { button: 'right' }); await page.waitForTimeout(600);
    await page.keyboard.press('ArrowDown'); await page.waitForTimeout(300);
    var keyLit = await page.evaluate(function () { var a = document.activeElement; return a && a.closest('.m2-cx') ? [].indexOf.call(a.closest('.m2-cx').querySelectorAll('button:not(:disabled)'), a) : -1; });
    ok('menulit: the keys still go from its first item (ArrowDown: the second)', keyLit === 1, String(keyLit));
    ok('menulit: no script errors', !page.errs.length, page.errs.join(' | '));
    await ctx.close();
  }
  if (want('deleted')) {
    var checks = require('./lib/check-files.js')();
    var ctx = await b.newContext({ viewport: { width: 1280, height: 800 } }), page = await open(ctx);
    await pick(page, [{ name: 'deleted-map.xml', buffer: require('fs').readFileSync(path.join(checks, 'not-gate-one-input-v01.xml')) }]);
    var st = function () { return page.evaluate(function () { var e = document.querySelector('.m2-ri[data-win="edit"]'); return { on: [].map.call(document.querySelectorAll('#m2-list .m2-item.m2-on .m2-name'), function (x) { return x.textContent; }).join(), binned: !!document.querySelector('#m2-list .m2-map.m2-binned.m2-on'), pencil: !!e && !e.hidden && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden' }; }); };
    await page.click('#m2-list .m2-map:has(.m2-name:text-is("deleted-map"))', { button: 'right' }); await page.waitForTimeout(500);
    await page.click('.m2-cx button:text-is("Delete map")'); await settle(page, 3000);
    var s1 = await st();
    ok('deleted: shown from Deleted, its row lit, no pencil', s1.on === 'deleted-map' && s1.binned && !s1.pencil, JSON.stringify(s1));
    await page.keyboard.press('e'); await settle(page, 2000);
    ok('deleted: E does not edit it', !(await page.$('.m2-editing')));
    await page.reload({ waitUntil: 'load' }); await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await settle(page, 5000); await listShown(page);
    var s2 = await st();
    if (picDir) await page.screenshot({ path: path.join(picDir, 'deleted.png'), clip: { x: 0, y: 0, width: 700, height: 800 } });
    ok('deleted: after a reload the same, Deleted open, its row lit, no pencil', s2.on === 'deleted-map' && s2.binned && !s2.pencil, JSON.stringify(s2));
    ok('deleted: no script errors', !page.errs.length, page.errs.join(' | '));
    await ctx.close();
  }
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok'); process.exit(bad ? 1 : 0);
})();
