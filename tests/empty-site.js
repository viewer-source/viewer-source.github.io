// No map anywhere is no dead end (the handover, No map anywhere): a site whose list is empty (a new site before its
// first map) still offers the list's menu on a right-click in its empty space, as an empty Finder folder offers New Folder.
//   1. a visitor, the site's list served empty, right-clicked 0.3 s after the page loads: New SBGN-ML map, New
//      CellDesigner map, Add map from file in the menu.
//   2. Add map from file opens the file chooser.
//   3. New SBGN-ML map makes a map in the list and editing starts on it, its palette shown.
//   4. the owner with a token, the site and GitHub both empty (GitHub played by tests/lib/gh-mock.js): the same menu.
//   5. a visitor of the empty site (it has a data repository): the owner's sign-in in the list, Repository filled with
//      <owner>/<owner>-data, the fields named username and password (a password manager fills both).
//   6. a token that cannot write to the data repository: said under the fields, nothing kept; a token that can: kept
//      as the editor's token (atlas-edit-token), the page loaded again connected, the sign-in gone (GitHub played here).
//   7. the owner (4): no sign-in.
//   No script error.
//   node tests/empty-site.js [base address] [viewer folder: its editor served in place of the site's, and the page's
//   own changes not yet committed (its git diff) put into the page served]
var { chromium } = require('playwright'), cp = require('child_process'), path = require('path');
var base = process.argv[2] || 'https://viewer-source.github.io/', local = process.argv[3], bad = 0;
var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
var NEED = ['New SBGN-ML map', 'New CellDesigner map', 'Add map from file'];
function pageHunks(dir) {   // the page's lines changed in the working tree (tests/add-files.js viewerHunks)
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: path.resolve(dir), maxBuffer: 1 << 26 }).toString();
  return d.split(/\n(?=@@ )/).slice(1).map(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    return [o.join('\n'), n.join('\n')];
  });
}
(async function () {
  var b = await chromium.launch(), errs = [];
  var open = async function (owner) {
    var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage();
    page.on('pageerror', function (e) { errs.push(e.message); });
    page.on('dialog', function (d) { d.accept().catch(function () {}); });
    if (local) {
      var ed = require('./editor-now.js')(local), hunks = pageHunks(local);
      await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
      if (hunks.length) await page.route(function (u) { return u.href.split('#')[0].split('?')[0] === base.split('#')[0].split('?')[0]; }, async function (r) {
        var res = await r.fetch(), t = await res.text();
        hunks.forEach(function (h) { if (t.indexOf(h[0]) >= 0) t = t.replace(h[0], function () { return h[1]; }); });
        r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
      });
    }
    if (owner) { var S = await require('./lib/gh-mock.js')(page, ctx, base, []); S.listing = []; }
    else await page.route('**/index.json*', function (r) { r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }); });
    if (owner) {
      await page.goto(base, { waitUntil: 'load' });
      await page.evaluate(function () { localStorage.setItem('atlas-edit-token', 'test-token'); localStorage.setItem('atlas-remind-off', '{"site":1}'); });
      await page.goto('about:blank');
    }
    await page.goto(base, { waitUntil: 'load' });
    return page;
  };
  var menu = async function (page) {
    var r = await page.evaluate(function () { var l = document.getElementById('m2-list').getBoundingClientRect(), f = document.querySelector('#m2-list .m2-list-signin'); return [l.left, f ? f.getBoundingClientRect().bottom + 30 : Math.max(l.top + 20, 200)]; });   // in the empty space, under the sign-in where it is
    await page.mouse.click(r[0] + 40, r[1], { button: 'right' });
    await page.waitForSelector('.m2-cx button', { timeout: 8000 }).catch(function () {});
    return page.evaluate(function () { return Array.prototype.map.call(document.querySelectorAll('.m2-cx button'), function (x) { return x.textContent.trim(); }); });
  };
  var has = function (m) { return NEED.every(function (k) { return m.indexOf(k) >= 0; }); };
  // 1 to 3: a visitor
  var si = await open(false);
  await si.waitForSelector('#m2-list .m2-list-signin', { timeout: 15000 }).catch(function () {});
  var s5 = await si.evaluate(function () { var f = document.querySelector('#m2-list .m2-list-signin'); return f && { user: f.querySelector('[name=username]').value, tok: !!f.querySelector('input[name=password][type=password]'), auto: f.getAttribute('autocomplete'), seen: f.getBoundingClientRect().height > 0 }; });
  var owner = new URL(base).hostname.split('.')[0];
  ok('5. empty site, a visitor: the sign-in in the list, Repository ' + owner + '/' + owner + '-data, username and password fields', !!s5 && s5.seen && s5.tok && s5.user === owner + '/' + owner + '-data', JSON.stringify(s5));
  var push = false, asked = [];
  await si.route('https://api.github.com/**', function (r) {   // the data repository, empty: the repository itself, nothing in it
    var u = r.request().url(); asked.push(u);
    if (/\/repos\/[^/]+\/[^/?]+(\?.*)?$/.test(u)) return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ permissions: { push: push, pull: true } }) });
    if (/dispatches$/.test(u)) return r.fulfill({ status: 204, body: '' });
    if (/\/runs(\?|$)/.test(u)) return r.fulfill({ status: 200, contentType: 'application/json', body: '{"workflow_runs":[]}' });
    r.fulfill({ status: 404, contentType: 'application/json', body: '{"message":"Not Found"}' });
  });
  await si.fill('#m2-lsi-token', 'read-only-token'); await si.click('.m2-list-signin button[type=submit]');
  await si.waitForFunction(function () { var m = document.getElementById('m2-lsi-msg'); return !!(m && m.textContent.trim()); }, null, { timeout: 10000 }).catch(function () {});   // the repository's answer, however long the page takes
  var s6a = await si.evaluate(function () { return { msg: document.getElementById('m2-lsi-msg').textContent, kept: localStorage.getItem('atlas-edit-token') }; });
  ok('6. a token that cannot write: said, nothing kept', /cannot write to/.test(s6a.msg) && !s6a.kept && asked.some(function (u) { return /\/repos\/[^/]+\/[^/]+-data$/.test(u); }), JSON.stringify(s6a) + ' ' + asked.join());
  push = true;
  var nav = si.waitForEvent('load', { timeout: 15000 }).then(function () { return true; }, function () { return false; });
  await si.fill('#m2-lsi-token', 'good-token'); await si.click('.m2-list-signin button[type=submit]');
  var reloaded = await nav; await si.waitForTimeout(3000);
  var s6b = await si.evaluate(function () { return { kept: localStorage.getItem('atlas-edit-token'), form: !!document.querySelector('#m2-list .m2-list-signin') }; });
  ok('6. a token that can write: kept as atlas-edit-token, the page loaded again, no sign-in', reloaded && s6b.kept === 'good-token' && !s6b.form, JSON.stringify(s6b));
  await si.context().close();
  var p = await open(false);
  await p.waitForTimeout(300);
  var m1 = await menu(p);
  ok('1. empty site, a visitor: the list menu offers ' + NEED.join(', '), has(m1), JSON.stringify(m1));
  var fc = p.waitForEvent('filechooser', { timeout: 4000 }).then(function () { return true; }, function () { return false; });
  if (m1.indexOf('Add map from file') >= 0) await p.click('.m2-cx button:has-text("Add map from file")');
  ok('2. Add map from file opens the file chooser', await fc);
  await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  await menu(p);
  if (await p.$('.m2-cx button:has-text("New SBGN-ML map")')) await p.click('.m2-cx button:has-text("New SBGN-ML map")');
  await p.waitForFunction(function () { return !!document.querySelector('.m2-editing'); }, null, { timeout: 15000 }).catch(function () {});
  var s3 = await p.evaluate(function () { return { rows: document.querySelectorAll('#m2-list .m2-map').length, editing: !!document.querySelector('.m2-editing'), pal: !!document.querySelector('#m2-editwin .m2-ed-palette:not([hidden])') }; });
  ok('3. New SBGN-ML map: a map in the list, editing on it, the palette shown', s3.rows === 1 && s3.editing && s3.pal, JSON.stringify(s3));
  await p.context().close();
  // 4: the owner, nothing on the site or on GitHub
  var q = await open(true);
  await q.waitForTimeout(3000);
  var m4 = await menu(q);
  ok('4. empty site and GitHub, the owner: the list menu offers ' + NEED.join(', '), has(m4), JSON.stringify(m4));
  ok('7. the owner: no sign-in in the list', !(await q.$('#m2-list .m2-list-signin')));
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
