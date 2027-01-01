// A MINERVA project with groups a reader made inside it (own.js isTop, topU, packZip), zips made here, no token:
//   1. A zip of a top level and two submaps opens as one flat group named after the zip: the top level first with its
//      mark, the submaps after; no group inside it.
//   2. A group made inside the project and a submap moved into it: the project's Download as MINERVA zip still puts
//      the top level at the zip's root and every other map, the one in the inner group too, in submaps/; the inner
//      group's first map gets no top level mark.
//   3. Set as top level on the map in the inner group: it goes first in the project's group with the mark, the former
//      top level first in the inner group; Cmd+Z puts both back in one step, Cmd+Shift+Z swaps them again, Cmd+Z back.
//   4. Download as MINERVA zip on the inner group: its maps alone (Beta at the zip's root), no map of the project's
//      listed as missing.
//   5. A second project (Q.zip) moved inside Proj: Q keeps its own top level mark; Proj's zip leaves Q's maps out.
//   Every zip also holds manifest.xml and .minervaignore (a COMBINE archive, minerva.js packEntries), checked apart; the
//   names below are the maps and images.
//   6. A group of the reader's packed once (no zip opened in it): its first map marked top level; renamed, the mark
//      stays; undone.
//   node tests/minerva-nested.js [base address] [--local]   (--local: the working tree's editor and page changes routed in)
var mapAddr = require('./lib/map-id.js');
var idle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process'), zlib = require('zlib'), clip = require('./lib/clip.js');
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..'), bad = 0, tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mznest-'));
var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
function zipOf(entries) {   // a stored zip made here: [[name, text]]
  var parts = [], cd = [], off = 0;
  entries.forEach(function (e) {
    var name = Buffer.from(e[0]), data = Buffer.from(e[1]), h = Buffer.alloc(30), c = Buffer.alloc(46);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt32LE(zlib.crc32(data), 14); h.writeUInt32LE(data.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(name.length, 26);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt32LE(zlib.crc32(data), 16); c.writeUInt32LE(data.length, 20); c.writeUInt32LE(data.length, 24); c.writeUInt16LE(name.length, 28); c.writeUInt32LE(off, 42);
    parts.push(h, name, data); cd.push(c, name); off += 30 + name.length + data.length;
  });
  var cdb = Buffer.concat(cd), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10); end.writeUInt32LE(cdb.length, 12); end.writeUInt32LE(off, 16);
  return Buffer.concat(parts.concat([cdb, end]));
}
function names(file) { return cp.spawnSync('python3', ['-I', '-c', 'import sys,zipfile; print("|".join(zipfile.ZipFile(sys.argv[1]).namelist()))', file], { encoding: 'utf8' }).stdout.trim().split('|'); }
var CD = fs.readFileSync(path.join(require('./lib/check-files.js')(), 'not-gate-one-input-v01.xml'), 'utf8');
var PROJ = zipOf([['Proj.xml', CD], ['submaps/Alpha.xml', CD], ['submaps/Beta.xml', CD]]), Q = zipOf([['Q.xml', CD], ['submaps/Gamma.xml', CD]]);
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, acceptDownloads: true }), page = await ctx.newPage(), errs = [], said = [];
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('dialog', function (d) { said.push(d.message()); d.accept().catch(function () {}); });
  if (local) {
    var ed = require('./editor-now.js')(here); await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    var hunks = require('./lib/page-hunks.js')(here, process.env.REV || 'HEAD');   // the page's changes too (the list's order is the page's)
    if (hunks.length) await ctx.route(function (u) { return u.origin + u.pathname === base.replace(/\/$/, '') + '/'; }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) ok('the working tree\'s page changes applied', false, miss + ' of ' + hunks.length);
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
  }
  var wait = function (t) { return idle(page, t || 800); };
  var ready = async function () {
    await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await wait(3000);
    if (!(await page.$('#m2-list .m2-map:visible'))) await page.click('.m2-ri[data-win="list"]');
    await page.waitForSelector('#m2-list .m2-map', { state: 'visible', timeout: 30000 });
  };
  var groupMaps = function (g) { return page.evaluate(function (g) { return Array.prototype.filter.call(document.querySelectorAll('#m2-list .m2-map:not(.m2-binned)'), function (x) { return x.dataset.group === g; }).map(function (x) { return x.querySelector('.m2-name').textContent + (x.querySelector('.m2-top') ? ' [top level]' : ''); }); }, g); };
  var groups = function () { return page.$$eval('#m2-list .m2-group.m2-mine', function (l) { return l.map(function (x) { return x.dataset.group; }); }); };
  var settle = async function (until, ms) { var s = Date.now(); while (Date.now() - s < (ms || 120000)) { if (await until()) return true; await wait(1000); } return false; };
  var row = function (g, name) { return '#m2-list .m2-map[data-group="' + g + '"]:has(.m2-name:text-is("' + name + '"))'; };
  var download = async function (sel) {   // right-click sel, Download as MINERVA zip: the names in the zip
    await page.click(sel, { button: 'right' }); await wait(400);
    var dl = page.waitForEvent('download', { timeout: 60000 }).catch(function () { return null; });
    await require('./lib/menu-read.js').click(page, 'Download as MINERVA zip');
    var d = await dl; if (!d) return [];
    var f = path.join(tmp, d.suggestedFilename()); await d.saveAs(f);
    var all = names(f), arc = ['manifest.xml', '.minervaignore'];   // a pack is a COMBINE archive too: its manifest, which .minervaignore hides from MINERVA
    ok('   ' + sel.replace(/^.*data-group="([^"]+)".*$/, '$1') + ': manifest.xml and .minervaignore in the zip', arc.every(function (x) { return all.indexOf(x) >= 0; }), all.join(' | '));
    return all.filter(function (x) { return arc.indexOf(x) < 0; });
  };
  await page.goto(await mapAddr.url(base + '#test-glycolysis-graphml'), { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.clear(); indexedDB.deleteDatabase('atlas-edit-drafts'); });
  await page.reload({ waitUntil: 'load' }); await ready();

  // 1
  await clip.menuOn(page, '');   // the list's empty space (a map's menu has its own items only)
  var ch = page.waitForEvent('filechooser'); await page.click('.m2-cx button:text-is("Add map from file")');
  await (await ch).setFiles([{ name: 'Proj.zip', mimeType: 'application/zip', buffer: PROJ }]);
  await settle(async function () { var l = await groupMaps('Proj'); return l.length === 3 && l[0] === 'Proj [top level]'; }, 120000);
  var p1 = await groupMaps('Proj'), gs = await groups();
  ok('1. one flat group: the top level first with its mark, the submaps after', p1.join() === 'Proj [top level],Alpha,Beta' && gs.filter(function (g) { return g.indexOf('Proj/') === 0; }).length === 0, JSON.stringify([p1, gs]));

  // 2
  await page.click('#m2-list .m2-group[data-group="Proj"]', { button: 'right' }); await wait(300);
  await page.click('.m2-cx button:text-is("New folder inside")'); await wait(500);
  await page.keyboard.press('Control+a'); await page.keyboard.type('Extra'); await page.keyboard.press('Enter'); await wait(1000);
  await clip.cutPaste(page, row('Proj', 'Beta'), 'Proj/Extra', 1500);   // Cut, then Paste on Extra's heading
  var e2 = await groupMaps('Proj/Extra');
  ok('2. Beta moved into Proj/Extra, no top level mark there', e2.join() === 'Beta', JSON.stringify(e2));
  said = [];
  var n2 = await download('#m2-list .m2-group[data-group="Proj"]');
  ok('2. packed: the top level at the root, Alpha and Beta (from the inner group) in submaps/', n2[0] === 'Proj.xml' && n2.indexOf('submaps/Alpha.xml') >= 0 && n2.indexOf('submaps/Beta.xml') >= 0 && n2.length === 3, n2.join(' | ') + ' / ' + said.join(' | '));

  // 3
  await page.click(row('Proj/Extra', 'Beta'), { button: 'right' }); await wait(300);
  var has = !!(await page.$('.m2-cx button:text-is("Set as top level")'));
  if (has) await page.click('.m2-cx button:text-is("Set as top level")'); else await page.keyboard.press('Escape');
  await wait(2000);
  var t3 = await groupMaps('Proj'), x3 = await groupMaps('Proj/Extra');
  ok('3. Set as top level from the inner group: first in Proj with the mark, the former top level in Extra', has && t3[0] === 'Beta [top level]' && t3.indexOf('Alpha') > 0 && x3.join() === 'Proj', JSON.stringify([has, t3, x3]));
  await page.click(row('Proj', 'Alpha')); await wait(800);   // a press in the list: the keys go to the list's undo
  await page.keyboard.press('Control+KeyZ'); await wait(2000);
  var t4 = await groupMaps('Proj'), x4 = await groupMaps('Proj/Extra');
  ok('3. Cmd+Z: both back in one step', t4.join() === 'Proj [top level],Alpha' && x4.join() === 'Beta', JSON.stringify([t4, x4]));

  await page.keyboard.press('Control+Shift+KeyZ'); await wait(2000);
  var t5 = await groupMaps('Proj'), x5 = await groupMaps('Proj/Extra');
  ok('3. Cmd+Shift+Z: swapped again', t5[0] === 'Beta [top level]' && x5.join() === 'Proj', JSON.stringify([t5, x5]));
  await page.keyboard.press('Control+KeyZ'); await wait(2000);
  ok('3. Cmd+Z: back again', (await groupMaps('Proj')).join() === 'Proj [top level],Alpha' && (await groupMaps('Proj/Extra')).join() === 'Beta');

  // 4
  said = [];
  var n4 = await download('#m2-list .m2-group[data-group="Proj/Extra"]');
  ok('4. the inner group packed alone: Beta at the root, nothing else, nothing missing', n4.join() === 'Beta.xml' && !said.some(function (x) { return /missing|not in the group/i.test(x); }), n4.join(' | ') + ' / ' + said.join(' | '));

  // 5
  await clip.menuOn(page, '');   // Add map from file on the list's empty space (a map's menu has its own items only)
  var ch5 = page.waitForEvent('filechooser'); await page.click('.m2-cx button:text-is("Add map from file")');
  await (await ch5).setFiles([{ name: 'Q.zip', mimeType: 'application/zip', buffer: Q }]);
  await settle(async function () { var l = await groupMaps('Q'); return l.length === 2 && l[0] === 'Q [top level]'; }, 120000);
  await clip.cutPaste(page, '#m2-list .m2-group[data-group="Q"]', 'Proj', 2000);   // Cut on Q's heading, Paste folder on Proj's
  var q5 = await groupMaps('Proj/Q');
  ok('5. Q moved inside Proj keeps its own top level mark', q5[0] === 'Q [top level]' && q5.length === 2, JSON.stringify(q5));
  said = [];
  var n5 = await download('#m2-list .m2-group[data-group="Proj"]');
  ok('5. Proj\'s zip: Proj\'s maps only, Q\'s left out', n5[0] === 'Proj.xml' && n5.length === 3 && n5.indexOf('submaps/Beta.xml') >= 0 && !n5.some(function (x) { return /Q|Gamma/.test(x); }), n5.join(' | ') + ' / ' + said.join(' | '));

  // 6
  await clip.menuOn(page, '');   // the list's empty space (a map's menu has its own items only)
  await page.click('.m2-cx button:text-is("New folder")'); await wait(500);
  await page.keyboard.press('Control+a'); await page.keyboard.type('Packed'); await page.keyboard.press('Enter'); await wait(1000);
  await page.click('#m2-list .m2-group[data-group="Packed"]', { button: 'right' }); await wait(300);
  var ch6 = page.waitForEvent('filechooser'); await page.click('.m2-cx button:text-is("Add map from file")');
  await (await ch6).setFiles([{ name: 'Lone.xml', mimeType: 'text/xml', buffer: Buffer.from(CD) }]); await wait(4000);
  await download('#m2-list .m2-group[data-group="Packed"]'); await wait(1500);
  ok('6. packed once: its first map marked top level', (await groupMaps('Packed')).join() === 'Lone [top level]', JSON.stringify(await groupMaps('Packed')));
  await page.click('#m2-list .m2-group[data-group="Packed"]', { button: 'right' }); await wait(300);
  await page.click('.m2-cx button:text-is("Rename folder")'); await wait(500);
  await page.keyboard.press('Control+a'); await page.keyboard.type('Packed2'); await page.keyboard.press('Enter'); await wait(1500);
  ok('6. renamed: the mark stays', (await groupMaps('Packed2')).join() === 'Lone [top level]', JSON.stringify(await groupMaps('Packed2')));
  // no press on Lone's row: outside editing the keys go to the list's undo
  await page.keyboard.press('Control+KeyZ'); await wait(2000);
  ok('6. undone: Packed again, marked', (await groupMaps('Packed')).join() === 'Lone [top level]', JSON.stringify([await groupMaps('Packed'), await groupMaps('Packed2'), await groups()]));

  ok('no script errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok'); process.exit(bad ? 1 : 0);
})();
