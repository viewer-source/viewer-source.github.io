// A link to a folder (Copy link on a folder's right-click, for everyone): #folder=<path>, each part encoded.
// Opened, the folder and the folders holding it open, the others closed, the list brought to its heading, which is
// marked while its maps are shown; the folder's first map shown at its own address (its own maps before the folders
// inside it); a folder no map is in: the first map, and under its title a line naming the folder. No token (a visitor).
//   1. a folder inside a folder: its first map lit, its heading marked and at the list's top (or the list scrolled to
//      its end, when it is shorter), the one holding it open,
//      another closed, the address the map's own
//   2. a folder with maps of its own and a folder inside: one of its own maps first
//   3. a map outside opened: no heading marked
//   4. a folder no map is in: a map shown, the line under the title
//   5. the right-click on a heading offers Copy link, which copies the folder's link
//   6. a hidden folder (Tests) by its link: one of its maps shown, nothing of the folder listed, no row lit
//   node tests/folder-link.js [base address] [--local]
// --local: the viewer of the working tree routed into the live page
var { chromium } = require('playwright'), path = require('path'), cp = require('child_process');
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
function viewerHunks() {
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString();
  return d.split(/\n(?=@@ )/).slice(1).map(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    return [o.join('\n'), n.join('\n')];
  });
}
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage(), errs = [], bad = 0;
  page.on('pageerror', function (e) { errs.push(e.message); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more !== undefined && !v ? '  ' + JSON.stringify(more) : '')); };
  if (local) {
    var hunks = viewerHunks();
    await page.route(function (u) { return u.href.split('#')[0] === base.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) console.log('WRONG the viewer\'s changes did not apply to the page (' + miss + ' of ' + hunks.length + ')');
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
  }
  var state = function () {
    return page.evaluate(function () {
      var lb = document.getElementById('m2-list'), lk = lb.querySelector('.m2-group.m2-linked'), on = lb.querySelector('.m2-map.m2-on');
      var shut = {}; Array.prototype.forEach.call(lb.querySelectorAll('.m2-group[data-group]'), function (g) { shut[g.dataset.group] = g.classList.contains('m2-shut'); });
      return { hash: location.hash, on: on ? on.dataset.group : null, onId: on && on.dataset.id, linked: lk ? lk.dataset.group : null,
        linkedTop: lk ? Math.round(lk.getBoundingClientRect().top - lb.getBoundingClientRect().top) : null, atEnd: lb.scrollTop >= lb.scrollHeight - lb.clientHeight - 1, shut: shut,
        line: document.getElementById('m2-mapid').hidden ? '' : document.getElementById('m2-mapid').textContent,
        tests: lb.querySelectorAll('.m2-group[data-group="Tests"], .m2-map[data-group="Tests"]').length, title: document.title };
    });
  };
  var open = async function (h) { await page.goto('about:blank'); await page.goto(base + h); await page.waitForSelector('#m2-list .m2-map', { timeout: 30000 }); await page.waitForTimeout(3000); return state(); };
  var sub = 'SBGN samples - figures in papers/SBGN samples - Figure to SBGN', enc = function (f) { return f.split('/').map(encodeURIComponent).join('/'); };
  var s = await open('#folder=' + enc(sub));
  ok('1. its first map lit', s.on === sub, s);
  ok('1. its heading marked', s.linked === sub, s.linked);
  ok('1. its heading at the list\'s top, or the list scrolled to its end', s.linkedTop !== null && s.linkedTop >= 0 && (s.linkedTop < 40 || s.atEnd), [s.linkedTop, s.atEnd]);
  ok('1. the folder holding it open, another closed', s.shut['SBGN samples - figures in papers'] === false && s.shut['CellDesigner samples'] === true, s.shut);
  ok('1. the address the map\'s own', !/^#folder=/.test(s.hash) && s.hash.length > 1, s.hash);
  s = await open('#folder=' + enc('CellDesigner samples'));
  ok('2. one of its own maps first', s.on === 'CellDesigner samples' && s.linked === 'CellDesigner samples', s);
  await page.click('#m2-list .m2-group[data-group="SBGN samples - figures in papers"] .m2-gx'); await page.waitForTimeout(500);
  await page.click('#m2-list .m2-map[data-group="SBGN samples - figures in papers"] >> nth=0'); await page.waitForTimeout(2500);
  s = await state();
  ok('3. a map outside opened: no heading marked', s.on === 'SBGN samples - figures in papers' && !s.linked, s);
  s = await open('#folder=No%20such%20folder');
  ok('4. a folder no map is in: a map shown, the line under the title', !!s.onId && s.line === 'No folder named No such folder.', s);
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(base).origin });
  await page.click('#m2-list .m2-group[data-group="SBGN samples - figures in papers"]', { button: 'right' }); await page.waitForTimeout(400);
  var items = await page.evaluate(function () { return Array.prototype.map.call(document.querySelectorAll('.m2-cx button'), function (x) { return x.textContent.trim(); }); });
  ok('5. the right-click offers Copy link', items.indexOf('Copy link') >= 0, items);
  await page.click('.m2-cx button:has-text("Copy link")'); await page.waitForTimeout(400);
  var clip = await page.evaluate(function () { return navigator.clipboard.readText(); });
  ok('5. it copies the folder\'s link', clip === base.split('#')[0].split('?')[0] + '#folder=' + enc('SBGN samples - figures in papers'), clip);
  s = await open('#folder=Tests');
  ok('6. a hidden folder by its link: one of its maps shown, nothing of it listed, no row lit', /#test-|#[0-9a-z]{6}/.test(s.hash) && !s.onId && !s.tests, s);
  ok('no script error', !errs.length, errs);
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
