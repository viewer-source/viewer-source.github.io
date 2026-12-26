// Back to view at once after a change: the map shows the change at the first switch. A compartment deleted on a CellDesigner
// map with a token and E pressed while the save is still on its way to GitHub (and the drawing of the change may still be
// under way): view mode shows the edited drawing, without the compartment, at once and after the save has landed; never
// the site's built picture of the version before. Case: an empty compartment deleted on Glycolysis, still seen in view
// mode, gone only at the second switch (core.js stop: the kept drawing took the site's sha of before the save, so the
// site's older build counted as caught up and the kept drawing was dropped).
// GitHub is played by this script: the map's file is the test set's F001 glycolysis, the save answered after 2.5 s.
//   node tests/view-after-edit.js [base address] [--local] --data=<clone of the data repository>
// --local: the working tree's editor routed in
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var path = require('path'), fs = require('fs'), { chromium } = require('playwright'), editorNow = require('./editor-now.js'), OM = require('./lib/open-map.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/show-hidden.js');   // the group Tests, left out of the demo's list, shown again for the test
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0, pos = args.filter(function (a) { return a.slice(0, 2) !== '--'; });
var data = (args.filter(function (a) { return /^--data=/.test(a); })[0] || '').slice(7), base = pos[0] || 'https://viewer-source.github.io/', here = path.join(__dirname, '..');
if (!data) { console.log('usage: node tests/view-after-edit.js [base address] [--local] --data=<clone of the data repository>'); process.exit(2); }
var ID = 'test-glycolysis-celldesigner', FILE = fs.readFileSync(path.join(data, 'test-maps/test-set/maps/f001-glycolysis.xml'), 'utf8');
var COMP = (FILE.match(/<celldesigner:compartmentAlias id="([^"]+)"/) || [])[1];
(async function () {
  var b = await chromium.launch(), bad = 0, errs = [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
  var page = await (await b.newContext({ viewport: { width: 1400, height: 900 } })).newPage();
  page.setDefaultTimeout(90000); page.on('pageerror', function (e) { errs.push(e.message); });
  if (local) { var ed = editorNow(here); await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); }); }
  var idx = await (await fetch(base + 'index.json')).json(), list = Array.isArray(idx) ? idx : idx.maps || [];
  var src = ((list.filter(function (m) { return m.id === ID; })[0]) || {}).src || 'start';   // the site's own sha: its build counts as of this file
  var saved = null, n = 0;
  await page.route('https://api.github.com/**', async function (route) {
    var r = route.request(), u = new URL(r.url()), m = u.pathname.match(/^\/repos\/[^/]+\/[^/]+(\/.*)?$/), rest = m ? m[1] || '' : '';
    var json = function (st, o) { return route.fulfill({ status: st, contentType: 'application/json', body: JSON.stringify(o) }).catch(function () {}); };
    if (!m) return json(404, {});
    if (rest === '') return json(200, { permissions: { push: true } });
    var c = rest.match(/^\/contents\/(.+)$/), p = c ? decodeURIComponent(c[1].split('?')[0]) : '';
    if (c && r.method() === 'PUT') { var t = Buffer.from(JSON.parse(r.postData()).content, 'base64').toString('utf8'); await new Promise(function (res) { setTimeout(res, 2500); }); saved = t; return json(200, { content: { sha: 'saved' + (++n) } }); }
    if (c && p === 'maps/' + ID + '.xml') {
      var text = saved != null ? saved : FILE;
      if (/raw/.test(r.headers().accept || '')) return route.fulfill({ status: 200, contentType: 'text/plain', body: text });
      return json(200, { sha: saved != null ? 'saved' + n : src, content: Buffer.from(text).toString('base64') });
    }
    if (/dispatches$/.test(rest)) return route.fulfill({ status: 204, body: '' });
    return json(404, { message: 'Not Found' });
  });
  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.clear(); localStorage.setItem('atlas-edit-token', 'test-token'); localStorage.setItem('atlas-edit-level', 'full'); });
  var KEY = (await OM.byAddress(page, base, ID)).id;   // the row's key in the list, the map's ID: the editor names the map by it
  await page.waitForSelector('.m2-ri[data-win="edit"]'); await settle(page, 2500);
  await page.click('.m2-ri[data-win="edit"]');
  await page.waitForFunction(function (id) { var n = window.m2EditNow && window.m2EditNow(); return !!(n && n.id === id); }, KEY, { timeout: 60000 });
  await settle(page, 2000);
  var look = function () { return page.evaluate(function (c) { var i = document.getElementById('m2-img'); return { edited: !!i && i.tagName.toLowerCase() === 'svg', comp: !!(i && i.querySelector('[data-n="' + c + '"]')), editing: document.querySelector('.m2').classList.contains('m2-editing') }; }, COMP); };
  ok('editing, the compartment drawn', (await look()).comp, COMP);
  var r = await page.$eval('#m2-img [data-n="' + COMP + '"]', function (g) { var q = g.getBoundingClientRect(); return [q.left, q.top, q.width, q.height]; });
  await page.mouse.click(r[0] + 4, r[1] + r[3] / 2); await settle(page, 500);
  await page.keyboard.press('Delete');
  await page.keyboard.press('e');   // at once: the save not in yet
  await settle(page, 400);
  var a = await look();
  ok('view at once: the edited drawing, not the site\'s picture of before', !a.editing && a.edited, JSON.stringify(a));
  ok('view at once: the compartment gone', !a.comp);
  await settle(page, 3500);
  var c2 = await look();
  ok('the save in', saved != null && saved.indexOf('id="' + COMP + '"') < 0);
  ok('view after the save: still the edited drawing, the compartment gone', c2.edited && !c2.comp, JSON.stringify(c2));
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('WRONG ' + e.message); process.exit(1); });
