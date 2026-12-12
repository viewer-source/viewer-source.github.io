// The reader's folder and the list's groups (core.js syncFolder, toFolder, origWrite; own.js folderMove): the folder is
// played by the browser's private file system, handed out by showDirectoryPicker; no token, nothing saved to the site.
//   1. A folder holding Project/Sub/fg-a.xml and Project/Notes/readme.xml (not a map): fg-a in the group Project/Sub, no
//      group Notes.
//   2. fg-a's colours changed: Original's record kept at .viewer/colours/Project/Sub/fg-a.xml.json.
//   3. Sub removed on disk, fg-a changed again: written at the folder's top, no fault said.
//   node tests/folder-groups.js [base address] [--local]
require('./lib/side-left.js');
require('./lib/show-hidden.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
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
  var wait = function (t) { return page.waitForTimeout(t || 600); };
  // the folder's files, every path under it ('.viewer/...' too)
  var disk = function () {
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
  await page.goto(base + '?style=default-edit', { waitUntil: 'load' });
  await page.evaluate(function () {
    localStorage.clear(); localStorage.setItem('atlas-show-hidden', '1'); localStorage.setItem('atlas-where-asked', '1'); localStorage.setItem('atlas-keep-active', '{"ms":600000}');
    return navigator.storage.getDirectory().then(function (r) { return r.removeEntry('fg-maps', { recursive: true }).catch(function () {}); });
  });
  await put({ 'Project/Sub/fg-a.xml': MAP, 'Project/Notes/readme.xml': '<notes>not a map</notes>' });
  await page.goto(base + '?style=default-edit#test-tag-celldesigner', { waitUntil: 'load' });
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

  ok('no script errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok'); process.exit(bad ? 1 : 0);
})();
