// Every map in a folder on the computer has its ID in the folder's own record, .viewer/from-github.json (book
// map-identity-2.md, IDs in a folder; own.js fromSave, fromAdopt, ownTake): an entry { file, id, fileSha } for each map
// of the person's own, beside the entries of copies from GitHub. The folder by the browser's private file system.
//   1. A folder chosen with four SBGN-ML files in it (one in a folder inside): each map an ID of the current form, the
//      record naming each file with that ID and git's sha of the file.
//   2. A map shown: its address is #<ID>.
//   3. Rename map: the same ID, the record still naming it once.
//   4. Another browser (a fresh profile: as the browser's data cleared), after Finder's changes meanwhile: A unchanged
//      keeps its ID by its file; B renamed in Finder, unchanged, keeps its ID by its sha; C renamed and changed: a new
//      ID; D deleted in Finder: out of the record. No ID twice, nothing written into a map's file.
//   5. The same browser, A renamed in Finder and the page opened again: A keeps its ID, listed once.
//   No script error.
//   node tests/folder-ids.js [base address] [--local]   (--local: the working tree's editor)
var settle = require('./lib/settle.js');
require('./lib/side-left.js');
require('./lib/show-hidden.js');
var { chromium } = require('playwright'), path = require('path'), crypto = require('crypto');
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
var gitSha = function (t) { var b = Buffer.from(t, 'utf8'); return crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob ' + b.length + '\0'), b])).digest('hex'); };
var FORM = /^[a-hjkmnp-tv-z][0-9a-hjkmnp-tv-z]{7}$/;
var sbgn = function (name) { return '<?xml version="1.0" encoding="UTF-8"?>\n<sbgn xmlns="http://sbgn.org/libsbgn/0.3">\n  <map id="m" language="process description">\n    <glyph id="g1" class="macromolecule"><label text="' + name + '"/><bbox x="100" y="100" w="120" h="60"/></glyph>\n    <glyph id="g2" class="simple chemical"><label text="' + name + ' ligand"/><bbox x="300" y="100" w="60" h="60"/></glyph>\n  </map>\n</sbgn>\n'; };
var FILES = { 'Own A.sbgn': sbgn('Protein A'), 'Inside/Own B.sbgn': sbgn('Protein B'), 'Own C.sbgn': sbgn('Protein C'), 'Own D.sbgn': sbgn('Protein D') };
(async function () {
  var b = await chromium.launch(), errs = [], bad = 0, ed = local ? require('./editor-now.js')(here) : null, page;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var fresh = async function () {
    var c = await b.newContext({ viewport: { width: 1400, height: 900 } }), p = await c.newPage();
    if (ed) await p.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
    await p.addInitScript(function () { window.showDirectoryPicker = function () { return navigator.storage.getDirectory().then(function (r) { return r.getDirectoryHandle('maps', { create: true }); }); }; });
    p.on('pageerror', function (e) { errs.push(e.message); });
    p.on('dialog', function (d) { d.accept().catch(function () {}); });
    return { c: c, p: p };
  };
  var recs = function () { return page.evaluate(function () { return new Promise(function (res) { var q = indexedDB.open('atlas-edit-drafts'); q.onsuccess = function () { try { var g = q.result.transaction('mine').objectStore('mine').getAll(); g.onsuccess = function () { res(g.result.filter(function (r) { return !r.hidden; })); }; } catch (e) { res([]); } }; q.onerror = function () { res([]); }; }); }); };
  var recRead = function () { return page.evaluate(async function () { try { var d = await (await (await navigator.storage.getDirectory()).getDirectoryHandle('maps')).getDirectoryHandle('.viewer'); return JSON.parse(await (await (await d.getFileHandle('from-github.json')).getFile()).text()); } catch (e) { return null; } }); };
  // the folder's files, .viewer/ too: [path, text]
  var folderAll = function () { return page.evaluate(async function () { var o = [], walk = async function (d, p) { for await (var h of d.values()) { var q = p ? p + '/' + h.name : h.name; if (h.kind === 'file') o.push([q, await (await h.getFile()).text()]); else await walk(h, q); } }; await walk(await (await navigator.storage.getDirectory()).getDirectoryHandle('maps', { create: true }), ''); return o; }); };
  var folderPut = function (all) { return page.evaluate(async function (all) { var root = await (await navigator.storage.getDirectory()).getDirectoryHandle('maps', { create: true }); for (var x of all) { var parts = x[0].split('/'), d = root; for (var i = 0; i < parts.length - 1; i++) d = await d.getDirectoryHandle(parts[i], { create: true }); var w = await (await d.getFileHandle(parts[parts.length - 1], { create: true })).createWritable(); await w.write(x[1]); await w.close(); } }, all); };
  var folderDrop = function (p) { return page.evaluate(async function (p) { var parts = p.split('/'), d = await (await navigator.storage.getDirectory()).getDirectoryHandle('maps'); for (var i = 0; i < parts.length - 1; i++) d = await d.getDirectoryHandle(parts[i]); await d.removeEntry(parts[parts.length - 1]); }, p); };
  var hash = function () { return page.evaluate(function () { return location.hash.slice(1); }); };
  var list = async function () { if (!(await page.$('#m2-list .m2-map:visible'))) await page.click('.m2-ri[data-win="list"]'); await page.waitForSelector('#m2-list .m2-map', { state: 'visible', timeout: 30000 }); await settle(page, 500); };
  var menu = async function (sel, item) { await list(); await page.click(sel, { button: 'right' }); await settle(page, 300); await page.click('.m2-cx button:text-is("' + item + '")'); await settle(page, 2000); };
  var start = async function () { await page.goto(base + '#test-glycolysis-graphml', { waitUntil: 'load' }); await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await settle(page, 2000); };
  var choose = async function (n) {   // Work from a folder: the folder chosen, as a person would
    await page.click('.m2-ri[data-win="edit"]'); await page.waitForSelector('#m2-ed-gh-off', { state: 'visible', timeout: 30000 }); await page.click('#m2-ed-gh-off');
    await page.waitForSelector('.m2-ask', { timeout: 10000 }); await page.click('.m2-ask-copy');
    for (var i = 0; i < 40; i++) { await settle(page, 1000); var rs = await recs(), rec = await recRead(); if (rs.length >= n && rec && rec.maps.length >= n) break; }
    await page.keyboard.press('Escape'); await settle(page, 1500);
  };
  var byFile = function (rec, f) { return ((rec && rec.maps) || []).filter(function (e) { return e.file === f; })[0] || null; };
  var dup = function (a) { return a.filter(function (x, i) { return a.indexOf(x) !== i; }); };

  var A1 = await fresh(); page = A1.p;
  await start(); await folderPut(Object.keys(FILES).map(function (k) { return [k, FILES[k]]; }));
  await choose(4);
  var rs = await recs(), rec = await recRead();
  var own = ((rec && rec.maps) || []).filter(function (e) { return !e.site; });
  ok('1. four maps, each with an ID of the current form', rs.length === 4 && rs.every(function (r) { return FORM.test(r.mapId || ''); }) && !dup(rs.map(function (r) { return r.mapId; })).length, JSON.stringify(rs.map(function (r) { return [r.title, r.mapId]; })));
  ok('1. the record: each file with its map\'s ID and git\'s sha of the file', own.length === 4 && Object.keys(FILES).every(function (f) { var e = byFile(rec, f); return e && e.fileSha === gitSha(FILES[f]) && rs.some(function (r) { return r.mapId === e.id; }); }), JSON.stringify(rec));
  var idOf = {}; Object.keys(FILES).forEach(function (f) { var e = byFile(rec, f); idOf[f] = e && e.id; });
  var rA = rs.filter(function (r) { return r.mapId === idOf['Own A.sbgn']; })[0];
  // 2. shown
  await list(); await page.click('#m2-list .m2-map[data-key~="' + (rA && rA.id) + '"]'); await settle(page, 1500);
  ok('2. a map shown: its address #<ID>', (await hash()) === idOf['Own A.sbgn'], await hash());
  // 3. renamed in the editor
  await menu('#m2-list .m2-map[data-key~="' + (rA && rA.id) + '"]', 'Rename map');
  await page.fill('#m2-list input.m2-map-edit', 'Renamed here'); await page.keyboard.press('Enter'); await settle(page, 2500);
  var rA2 = (await recs()).filter(function (r) { return r.id === (rA && rA.id); })[0], rec3 = await recRead();
  var withA = ((rec3 && rec3.maps) || []).filter(function (e) { return e.id === idOf['Own A.sbgn']; });
  ok('3. Rename map: the same ID, named once in the record', rA2 && rA2.title === 'Renamed here' && rA2.mapId === idOf['Own A.sbgn'] && withA.length === 1, JSON.stringify([rA2 && rA2.title, rA2 && rA2.mapId, withA]));
  var fileA = withA[0] ? withA[0].file : 'Own A.sbgn';
  // 4. Finder's changes, then another browser with only the folder
  var now = await folderAll();
  await A1.c.close();
  var B1 = await fresh(); page = B1.p;
  await start();
  var moved = now.filter(function (x) { return x[0] !== 'Inside/Own B.sbgn' && x[0] !== 'Own C.sbgn' && x[0] !== 'Own D.sbgn'; });
  moved.push(['Inside/Own B moved in Finder.sbgn', FILES['Inside/Own B.sbgn']], ['Own C v2.sbgn', FILES['Own C.sbgn'].replace('</map>', '<!-- changed in Finder -->\n  </map>')]);
  await folderPut(moved);
  ok('4. another browser: nothing of the first one\'s', !(await recs()).length);
  await choose(3); await settle(page, 2000);
  var rB = await recs(), rec4 = await recRead();
  var has = function (id) { return rB.filter(function (r) { return r.mapId === id; }).length === 1; };
  ok('4. A: its ID, read by its file', has(idOf['Own A.sbgn']) && byFile(rec4, fileA) && byFile(rec4, fileA).id === idOf['Own A.sbgn'], JSON.stringify(rB.map(function (r) { return [r.title, r.mapId]; })));
  ok('4. B renamed in Finder, unchanged: its ID, by its sha', has(idOf['Inside/Own B.sbgn']) && byFile(rec4, 'Inside/Own B moved in Finder.sbgn') && byFile(rec4, 'Inside/Own B moved in Finder.sbgn').id === idOf['Inside/Own B.sbgn'] && !byFile(rec4, 'Inside/Own B.sbgn'), JSON.stringify(rec4));
  var eC = byFile(rec4, 'Own C v2.sbgn');
  ok('4. C renamed and changed: a new ID', eC && FORM.test(eC.id) && eC.id !== idOf['Own C.sbgn'] && has(eC.id) && !byFile(rec4, 'Own C.sbgn'), JSON.stringify(rec4));
  ok('4. D deleted in Finder: out of the record, its ID nowhere', !byFile(rec4, 'Own D.sbgn') && !rB.some(function (r) { return r.mapId === idOf['Own D.sbgn']; }), JSON.stringify(rec4));
  var ids4 = ((rec4 && rec4.maps) || []).map(function (e) { return e.id; });
  ok('4. three maps, no ID twice', rB.length === 3 && !dup(ids4).length && !dup(rB.map(function (r) { return r.mapId; })).length, JSON.stringify(ids4));
  var after = await folderAll();
  ok('4. no map file changed by the IDs', after.filter(function (x) { return /\.sbgn$/.test(x[0]); }).every(function (x) { return x[1].indexOf(idOf['Own A.sbgn']) < 0 && x[1].indexOf(idOf['Inside/Own B.sbgn']) < 0; }));
  // 5. the same browser: A renamed in Finder, the page opened again
  var tA = (after.filter(function (x) { return x[0] === fileA; })[0] || [])[1];
  await folderPut([['A renamed in Finder.sbgn', tA]]); await folderDrop(fileA);
  await page.reload({ waitUntil: 'load' }); await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 });
  for (var i = 0; i < 20; i++) { await settle(page, 1000); var r5 = await recRead(); if (byFile(r5, 'A renamed in Finder.sbgn')) break; }
  var rs5 = await recs(), rec5 = await recRead(), e5 = byFile(rec5, 'A renamed in Finder.sbgn');
  ok('5. the same browser, A renamed in Finder: its ID, listed once', e5 && e5.id === idOf['Own A.sbgn'] && rs5.filter(function (r) { return r.mapId === idOf['Own A.sbgn']; }).length === 1 && !byFile(rec5, fileA) && rs5.length === 3,
    JSON.stringify([rec5, rs5.map(function (r) { return [r.title, r.mapId]; })]));
  await B1.c.close();
  ok('no script errors', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('WRONG ' + e.message); process.exit(1); });
