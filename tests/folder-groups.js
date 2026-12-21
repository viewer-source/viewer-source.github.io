// The reader's folder and the list's groups (core.js syncFolder, toFolder, origWrite; own.js folderMove): the folder is
// played by the browser's private file system, handed out by showDirectoryPicker; no token, nothing saved to the site.
//   1. A folder holding Project/Sub/fg-a.xml and Project/Notes/readme.xml (not a map): fg-a in the group Project/Sub, no
//      group Notes.
//   2. fg-a's colours changed: Original's record kept at .viewer/colours/Project/Sub/fg-a.xml.json.
//   3. Sub removed on disk, fg-a changed again: written at the folder's top, no fault said.
// The folder and the list kept one, as in Finder (own.js diskSync, diskGroup):
//   4. Read again: fg-a's file back in Project/Sub, the folder of its group.
//   5. New folder Box: no folder yet. fg-a moved to Box by Cut and Paste: its file and Original's record in Box/, Sub (made by
//      the list, empty) gone, Project (the reader's) kept. Undone: back in Project/Sub, Box gone; redone.
//   6. Rename folder Box to Crate: the folder renamed. Undone.
//   7. Box moved into Project (Cut and Paste): Project/Box/fg-a.xml. Undone.
//   8. Refused, the list unchanged: fg-a to Project, which has a file fg-a.xml; Box renamed Crate where a folder Crate is.
//   9. New SBGN-ML map on Box: its file in Box/.
//  10. fg-a deleted: its file in Deleted/; restored: back in Box/.
//  11. Delete folder Box: both files in Deleted/, Box gone; undone: back in Box/.
//   node tests/folder-groups.js [base address] [--local]
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');
require('./lib/show-hidden.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), clip = require('./lib/clip.js');
var M = require('./lib/messages.js');
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
var MAP = fs.readFileSync(path.join(here, '..', 'notes', 'check-files', 'not-gate-one-input-v01.xml'), 'utf8');
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage(), errs = [], bad = 0;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  if (local) { var ed = require('./editor-now.js')(here); await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); }); }
  await page.addInitScript(function () { window.showDirectoryPicker = function () { return navigator.storage.getDirectory().then(function (r) { return r.getDirectoryHandle('fg-maps', { create: true }); }); }; });
  page.on('pageerror', function (e) { errs.push(e.message); });
  var said = [];   // the editor's tell(), an alert under a test (say.js)
  page.on('dialog', function (d) { said.push(d.message()); d.dismiss().catch(function () {}); });
  var wait = function (t) { return settle(page, t || 600); };
  // the folder's files, every path under it ('.viewer/...' too)
  // the folder's files, read once no write is under way (a .crswap file is the browser's copy of a file being written:
  // on a loaded machine the move's writes can still be going when the test reads the folder)
  var disk = async function () {
    for (var t = 0; ; t++) { var l = await disk1(); if (t >= 30 || !l.some(function (p) { return /\.crswap$/.test(p); })) return l; await wait(500); }
  };
  var disk1 = function () {
    return page.evaluate(function () {
      var out = [];
      var walk = function (d, p) {
        var it = d.entries();
        var next = function () { return it.next().then(function (x) { if (x.done) return; var n = x.value[0], h = x.value[1], q = p ? p + '/' + n : n; if (h.kind === 'file') { out.push(q); return next(); } return walk(h, q).then(next); }); };
        return next();
      };
      return navigator.storage.getDirectory().then(function (r) { return r.getDirectoryHandle('fg-maps', { create: true }); }).then(function (d) { return walk(d, ''); }).then(function () { return out.sort(); });
    });
  };
  var put = function (files) {   // { path: text } written into the folder, folders made
    return page.evaluate(function (files) {
      return navigator.storage.getDirectory().then(function (r) { return r.getDirectoryHandle('fg-maps', { create: true }); }).then(function (root) {
        return Object.keys(files).reduce(function (q, p) {
          return q.then(function () {
            var parts = p.split('/'), name = parts.pop();
            return parts.reduce(function (dq, x) { return dq.then(function (d) { return d.getDirectoryHandle(x, { create: true }); }); }, Promise.resolve(root))
              .then(function (d) { return d.getFileHandle(name, { create: true }); }).then(function (h) { return h.createWritable(); }).then(function (w) { return w.write(files[p]).then(function () { return w.close(); }); });
          });
        }, Promise.resolve());
      });
    }, files);
  };
  var rmDir = function (p) {
    return page.evaluate(function (p) {
      var parts = p.split('/'), name = parts.pop();
      return navigator.storage.getDirectory().then(function (r) { return r.getDirectoryHandle('fg-maps'); }).then(function (root) {
        return parts.reduce(function (dq, x) { return dq.then(function (d) { return d.getDirectoryHandle(x); }); }, Promise.resolve(root));
      }).then(function (d) { return d.removeEntry(name, { recursive: true }); });
    }, p);
  };
  var groupOf = function (n) { return page.$eval('#m2-list .m2-map:has-text("' + n + '")', function (x) { return x.getAttribute('data-group'); }).catch(function () { return null; }); };
  var heads = function () { return page.$$eval('#m2-list .m2-group', function (l) { return l.map(function (x) { return x.getAttribute('data-group'); }); }); };
  var F = '#m2-editwin .m2-ed-pmap tr[data-k="cols"] .m2-ed-pdd';
  var pick = async function (name) { await page.click(F); await wait(200); await page.click('body > .m2-ed-pdl button:has-text("' + name + '")'); await wait(3000); };
  var list = async function () { if (!(await page.$('#m2-list .m2-map:visible'))) await page.click('.m2-ri[data-win="list"]'); await wait(800); };
  var edit = async function () {
    if (!(await page.$(F + ':visible'))) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForSelector(F, { state: 'visible', timeout: 30000 }); await wait(1500);
  };

  // 1. the folder read with its folders inside
  await page.goto(await mapAddr.url(base + '?style=default-edit'), { waitUntil: 'load' });
  await page.evaluate(function () {
    localStorage.clear(); localStorage.setItem('atlas-show-hidden', '1'); localStorage.setItem('atlas-where-asked', '1'); localStorage.setItem('atlas-keep-active', '{"ms":600000}');
    return navigator.storage.getDirectory().then(function (r) { return r.removeEntry('fg-maps', { recursive: true }).catch(function () {}); });
  });
  await put({ 'Project/Sub/fg-a.xml': MAP, 'Project/Notes/readme.xml': '<notes>not a map</notes>' });
  await page.goto(await mapAddr.url(base + '?style=default-edit#test-tag-celldesigner'), { waitUntil: 'load' });
  await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 }); await wait(3000);
  await edit();
  await M.chooseFolder(page); await wait(4000);
  await page.reload({ waitUntil: 'load' }); await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 }); await wait(5000);
  await list();
  ok('1a. fg-a in the group Project/Sub', (await groupOf('fg-a')) === 'Project/Sub', await groupOf('fg-a'));
  ok('1b. no group for Notes (no map in it)', (await heads()).every(function (g) { return !/Notes/.test(g); }), (await heads()).join('|'));

  // 2. Original's record by the file's path
  await page.click('#m2-list .m2-map:has-text("fg-a")'); await wait(2500);
  await edit();
  await pick('Original'); await pick('Mist and sage'); await wait(2500);   // its own colours taken as the choice leaves them
  var d2 = await disk();
  ok('2. Original\'s record at .viewer/colours/Project/Sub/fg-a.xml.json', d2.indexOf('.viewer/colours/Project/Sub/fg-a.xml.json') >= 0, d2.join(' '));

  // 3. its folder gone
  await rmDir('Project/Sub'); await wait(500);
  await pick('Confetti'); await wait(4000);
  var d3 = await disk(), st3 = await M.status(page);
  ok('3. Sub removed: fg-a written at the folder\'s top, no fault', d3.indexOf('fg-a.xml') >= 0 && !st3, d3.join(' ') + ' | ' + st3);

  var dirs = function () {   // the folder's folders inside (not .viewer)
    return page.evaluate(function () {
      var out = [];
      var walk = function (d, p) {
        var it = d.entries();
        var next = function () { return it.next().then(function (x) { if (x.done) return; var n = x.value[0], h = x.value[1], q = p ? p + '/' + n : n; if (h.kind === 'file' || n === '.viewer') return next(); out.push(q); return walk(h, q).then(next); }); };
        return next();
      };
      return navigator.storage.getDirectory().then(function (r) { return r.getDirectoryHandle('fg-maps'); }).then(function (d) { return walk(d, ''); }).then(function () { return out.sort(); });
    });
  };
  var G = function (p) { return '#m2-list .m2-group[data-group="' + p + '"]'; }, MP = function (n) { return '#m2-list .m2-map:has-text("' + n + '")'; };
  var move = function (sel, g) { return clip.cutPaste(page, sel, g); };   // Cut, then Paste on group g's heading (tests/lib/clip.js), in place of the Move to submenu
  var menu = async function (sel, names) {   // right-click sel, then through the submenus to the last name
    await page.click(sel, { button: 'right' }); await wait(300);
    for (var i = 0; i < names.length; i++) {
      var last = i === names.length - 1;
      var hit = await page.evaluateHandle(function (a) {
        var bs = document.querySelectorAll('.m2-cx'), box = bs[bs.length - 1];
        if (a.i === 0) box = bs[0];
        return Array.prototype.filter.call(box.querySelectorAll('button'), function (x) { return x.firstChild && x.firstChild.textContent.trim() === a.n; })[0] || null;
      }, { n: names[i], i: i });
      var el = hit.asElement();
      if (!el) { await page.keyboard.press('Escape'); return false; }
      var arrow = !last && await el.$('.m2-cx-arrow');
      await (arrow || el).click(); await wait(400);
    }
    await wait(2500); return true;
  };
  var named = async function (name) { await page.keyboard.press('Control+a'); await page.keyboard.type(name); await page.keyboard.press('Enter'); await wait(2500); };
  var inList = async function () {
    var p = await page.$eval('#m2-list', function (l) { var r = l.getBoundingClientRect(), b = 0; l.querySelectorAll('*').forEach(function (x) { var q = x.getBoundingClientRect(); if (q.height) b = Math.max(b, q.bottom); }); return [r.left + 20, Math.min(r.bottom - 4, b + 12)]; });
    await page.mouse.click(p[0], p[1]); await wait(300);
  };
  var undo = async function (redo) { await inList(); await page.keyboard.press(redo ? 'Control+Shift+KeyZ' : 'Control+KeyZ'); await wait(2500); };
  var has = function (l, p) { return l.indexOf(p) >= 0; };

  // 4. read again: the file follows its group
  await page.reload({ waitUntil: 'load' }); await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 }); await wait(6000);
  await list();
  var d4 = await disk();
  ok('4. read again: fg-a back in Project/Sub', has(d4, 'Project/Sub/fg-a.xml') && !has(d4, 'fg-a.xml'), d4.join(' '));

  // 5. a map moved to another group
  await clip.menuOn(page, '');   // New folder: on the list's empty space (a map's menu has its own items only)
  await page.click('.m2-cx button:text-is("New folder")'); await wait(500); await named('Box');
  ok('5a. New folder Box: no folder yet', !has(await dirs(), 'Box'), (await dirs()).join(' '));
  await move(MP('fg-a'), 'Box');
  for (var t5 = 0; t5 < 30 && !has(await disk(), 'Box/fg-a.xml'); t5++) await wait(500);   // the move's writes land a moment later on a loaded machine
  var d5 = await disk(), f5 = await dirs();
  ok('5b. Cut and Paste into Box: Box/fg-a.xml with its record, Sub gone, Project kept', (await groupOf('fg-a')) === 'Box' && has(d5, 'Box/fg-a.xml') && has(d5, '.viewer/colours/Box/fg-a.xml.json') && !has(f5, 'Project/Sub') && has(f5, 'Project'), d5.join(' ') + ' | ' + f5.join(' '));
  await undo();
  var d5u = await disk(), f5u = await dirs();
  ok('5c. undone: back in Project/Sub, Box gone', (await groupOf('fg-a')) === 'Project/Sub' && has(d5u, 'Project/Sub/fg-a.xml') && !has(f5u, 'Box'), d5u.join(' ') + ' | ' + f5u.join(' '));
  await undo(true);
  ok('5d. redone: Box/fg-a.xml', has(await disk(), 'Box/fg-a.xml'), (await disk()).join(' '));

  // 6. a group renamed
  await menu(G('Box'), ['Rename folder']); await named('Crate');
  var d6 = await disk(), f6 = await dirs();
  ok('6a. Box renamed Crate: Crate/fg-a.xml, no Box', (await groupOf('fg-a')) === 'Crate' && has(d6, 'Crate/fg-a.xml') && !has(f6, 'Box') && has(d6, '.viewer/colours/Crate/fg-a.xml.json'), d6.join(' ') + ' | ' + f6.join(' '));
  await undo();
  ok('6b. undone: Box/fg-a.xml, no Crate', has(await disk(), 'Box/fg-a.xml') && !has(await dirs(), 'Crate'), (await disk()).join(' '));

  // 7. a group moved into another
  await move(G('Box'), 'Project');
  var d7 = await disk();
  ok('7a. Box into Project: Project/Box/fg-a.xml', (await groupOf('fg-a')) === 'Project/Box' && has(d7, 'Project/Box/fg-a.xml') && !has(await dirs(), 'Box'), d7.join(' '));
  await undo();
  ok('7b. undone: Box/fg-a.xml', has(await disk(), 'Box/fg-a.xml') && !has(await dirs(), 'Project/Box'), (await disk()).join(' '));

  // 8. a name taken in the folder: refused, nothing changed
  await put({ 'Project/fg-a.xml': '<notes>the reader\'s own file</notes>', 'Crate/keep.txt': 'kept' });
  await move(MP('fg-a'), 'Project');
  var st8 = said.concat((await M.list(page)).map(function (e) { return e.text; })).join(' / '), d8 = await disk();
  ok('8a. fg-a to Project (a file fg-a.xml there): refused, said', (await groupOf('fg-a')) === 'Box' && has(d8, 'Box/fg-a.xml') && /fg-a.xml not moved/.test(st8), st8 + ' | ' + d8.join(' '));
  var txt = await page.evaluate(function () { return navigator.storage.getDirectory().then(function (r) { return r.getDirectoryHandle('fg-maps'); }).then(function (d) { return d.getDirectoryHandle('Project'); }).then(function (d) { return d.getFileHandle('fg-a.xml'); }).then(function (h) { return h.getFile(); }).then(function (f) { return f.text(); }); });
  ok('8b. the reader\'s file left as it was', /reader's own/.test(txt), txt.slice(0, 80));
  await menu(G('Box'), ['Rename folder']); await named('Crate');
  var st8c = said.concat((await M.list(page)).map(function (e) { return e.text; })).join(' / ');
  ok('8c. Box renamed Crate where a folder Crate is: refused, said', !!(await page.$(G('Box'))) && has(await disk(), 'Box/fg-a.xml') && has(await disk(), 'Crate/keep.txt') && /Crate not moved/.test(st8c), (await heads()).join('|') + ' | ' + st8c);

  // 9. a new map in a group
  await menu(G('Box'), ['New SBGN-ML map']); await wait(3000);
  var d9 = await disk();
  ok('9. New SBGN-ML map on Box: its file in Box/', d9.some(function (p) { return /^Box\/[^/]+\.sbgn$/.test(p); }), d9.join(' '));

  // 10. deleted and restored
  await list();
  await menu(MP('fg-a'), ['Delete map']);
  ok('10a. fg-a deleted: Deleted/fg-a.xml', has(await disk(), 'Deleted/fg-a.xml') && !has(await disk(), 'Box/fg-a.xml'), (await disk()).join(' '));
  var bin = '#m2-list .m2-group.m2-bin';
  if (!(await page.$(bin + ' ~ .m2-map:has-text("fg-a"):visible'))) { await page.click(bin); await wait(500); }
  await menu('#m2-list .m2-map:has-text("fg-a"):visible', ['Restore']);
  ok('10b. restored: back in Box/', has(await disk(), 'Box/fg-a.xml') && !has(await disk(), 'Deleted/fg-a.xml'), (await disk()).join(' '));

  // 11. a group deleted
  await menu(G('Box'), ['Delete folder']);
  var d11 = await disk();
  ok('11a. Delete folder Box: its files in Deleted/, Box gone', has(d11, 'Deleted/fg-a.xml') && d11.some(function (p) { return /^Deleted\/[^/]+\.sbgn$/.test(p); }) && !has(await dirs(), 'Box'), d11.join(' ') + ' | ' + (await dirs()).join(' '));
  await undo();
  var d11u = await disk();
  ok('11b. undone: back in Box/', has(d11u, 'Box/fg-a.xml') && d11u.some(function (p) { return /^Box\/[^/]+\.sbgn$/.test(p); }), d11u.join(' '));

  ok('no script errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok'); process.exit(bad ? 1 : 0);
})();
