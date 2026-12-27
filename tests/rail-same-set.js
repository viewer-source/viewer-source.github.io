// The icon row keeps one set of tabs in view mode and in edit mode, each in its place: while the page loads no tab moves
// (the Edit tab's place is kept empty until the editor's code is in); editing shows the same tabs as viewing, the Overlays button
// among them; the Overlays button pressed while editing leaves editing and opens the right panel on Overlays; a reload while editing
// moves no tab either; nor a load where the editor's code comes before the first map (work kept in this browser, so the
// code is asked at once, and the map's files late). The panel is widened first (its saved width, as by the separator), as the Overlays button, the row's last tab, is
// dropped at the default width (tests/overlay-view.js).
//   node tests/rail-same-set.js [base] [--local]
//   --local: the working tree's atlas-app.html (its changes since origin/main, or REV) and editor/editor.js routed in
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');
var { chromium } = require('playwright'), path = require('path'), cp = require('child_process');
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0, here = path.join(__dirname, '..');
var base = args.filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/', MAP = 'test-enos-celldesigner';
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
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1500, height: 950 } }), errs = [], bad = 0;
  await ctx.addInitScript(function () { try { localStorage.setItem('atlas-list-width:' + location.pathname, '440'); } catch (e) {} });
  var page = await ctx.newPage();
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  page.on('pageerror', function (e) { errs.push(e.message); });
  if (local) {
    var hunks = viewerHunks();
    await page.route(function (u) { return u.origin + u.pathname === new URL(base).origin + new URL(base).pathname; }, async function (route) {
      var r = await route.fetch(), t = await r.text(), miss = 0;
      hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) console.log('local: ' + miss + ' of ' + hunks.length + ' hunks not found in the live page');
      await route.fulfill({ response: r, body: t });
    });
  }
  var tabs = function () {   // the tabs in view, each with its place
    return page.evaluate(function () {
      var rail = document.getElementById('m2-rail'); if (!rail) return null;
      var rr = rail.getBoundingClientRect();
      return Array.prototype.filter.call(rail.querySelectorAll('.m2-ri'), function (x) {
        var r = x.getBoundingClientRect(); return x.offsetParent && r.width && getComputedStyle(x).visibility !== 'hidden' && r.right <= rr.right + 1 && r.bottom <= rr.bottom + 1;
      }).map(function (x) { return x.dataset.win + '@' + Math.round(x.getBoundingClientRect().left) + ',' + Math.round(x.getBoundingClientRect().top); });
    }).catch(function () { return null; });
  };
  // 1. the page loading: once a tab shows, it stays where it is
  var url = await mapAddr.url(base + '#' + MAP), seen = {}, moved = [], t0 = Date.now();
  page.goto(url).catch(function () {});
  while (Date.now() - t0 < 8000) {
    var l = await tabs();
    (l || []).forEach(function (s) { var k = s.split('@'); if (seen[k[0]] && seen[k[0]] !== k[1] && moved.indexOf(k[0]) < 0) moved.push(k[0] + ' ' + seen[k[0]] + ' to ' + k[1]); seen[k[0]] = k[1]; });
    await page.waitForTimeout(50);
  }
  ok('loading: no tab moves (' + Object.keys(seen).join(',') + ')', !moved.length, moved.join('; '));
  await page.waitForFunction(function () { return /\.svg|^blob:/.test(document.getElementById('m2-img').src || ''); }, null, { timeout: 30000 }); await settle(page, 1500);
  var view = await tabs();
  ok('view mode: Edit and the Overlays button among the tabs (' + view.join(' ') + ')', view.some(function (s) { return /^edit@/.test(s); }) && view.some(function (s) { return /^plug@/.test(s); }));
  // 2. editing: the same tabs in the same places
  await page.click('#m2-rail .m2-ri[data-win="edit"]');
  await page.waitForFunction(function () { return document.querySelector('.m2').classList.contains('m2-editing'); }, null, { timeout: 30000 }); await settle(page, 800);
  var edit = await tabs();
  ok('edit mode: the same tabs as view mode (' + edit.join(' ') + ')', edit.join(' ') === view.join(' '), 'view: ' + view.join(' '));
  // 3. the Overlays button while editing: view mode, the panel on Overlays
  await page.click('#m2-rail .m2-ri[data-win="plug"]');
  await page.waitForFunction(function () { return !document.querySelector('.m2').classList.contains('m2-editing'); }, null, { timeout: 30000 });
  await page.waitForSelector('#m2-info .m2-ov-drop', { timeout: 30000 }).catch(function () {});
  ok('the Overlays button while editing: view mode, the panel on Overlays', await page.evaluate(function () {
    var h = document.querySelector('#m2-info h3'), p = document.querySelector('#m2-rail .m2-ri[data-win="plug"]');
    return !document.querySelector('.m2').classList.contains('m2-editing') && h && h.textContent === 'Overlays' && p.classList.contains('m2-plug-on') && !!document.querySelector('#m2-info .m2-ov-drop');
  }));
  ok('the tabs as before (' + (await tabs()).join(' ') + ')', (await tabs()).join(' ') === view.join(' '));
  // 4. a reload while editing: no tab moves either
  await page.click('#m2-rail .m2-ri[data-win="edit"]');
  await page.waitForFunction(function () { return document.querySelector('.m2').classList.contains('m2-editing'); }, null, { timeout: 30000 }); await settle(page, 800);
  seen = {}; moved = []; t0 = Date.now();
  page.reload().catch(function () {});
  while (Date.now() - t0 < 8000) {
    var l2 = await tabs();
    (l2 || []).forEach(function (s) { var k = s.split('@'); if (seen[k[0]] && seen[k[0]] !== k[1] && moved.indexOf(k[0]) < 0) moved.push(k[0] + ' ' + seen[k[0]] + ' to ' + k[1]); seen[k[0]] = k[1]; });
    await page.waitForTimeout(50);
  }
  ok('reloaded while editing: no tab moves (' + Object.keys(seen).join(',') + ')', !moved.length, moved.join('; '));
  // 5. the editor's code in before the first map: work kept in this browser (the code asked at once), the map's files late
  var ctx2 = await b.newContext({ viewport: { width: 1500, height: 950 } }), p2 = await ctx2.newPage();
  p2.on('pageerror', function (e) { errs.push(e.message); });
  await p2.addInitScript(function () { try { localStorage.setItem('atlas-where-asked', '1'); } catch (e) {} });
  await p2.route('**/*', async function (route) {
    var u = route.request().url(), t = route.request().resourceType();
    if (local && u.split('?')[0].endsWith('/editor/editor.js')) return route.fulfill({ contentType: 'application/javascript', body: require('fs').readFileSync(path.join(here, 'editor', 'editor.js'), 'utf8') });
    if (local && u.split('?')[0] === new URL(base).origin + new URL(base).pathname && t === 'document') {
      var r = await route.fetch(), x = await r.text(); viewerHunks().forEach(function (h) { x = x.replace(h[0], function () { return h[1]; }); });
      return route.fulfill({ response: r, body: x });
    }
    if (t === 'document' || t === 'script' || t === 'stylesheet') return route.continue();
    await new Promise(function (z) { setTimeout(z, 1500); }); route.continue().catch(function () {});
  });
  var page0 = page; page = p2; seen = {}; moved = []; t0 = Date.now();
  p2.goto(url, { waitUntil: 'commit' }).catch(function () {});
  while (Date.now() - t0 < 9000) {
    var l3 = await tabs();
    (l3 || []).forEach(function (s) { var k = s.split('@'); if (seen[k[0]] && seen[k[0]] !== k[1] && moved.indexOf(k[0]) < 0) moved.push(k[0] + ' ' + seen[k[0]] + ' to ' + k[1]); seen[k[0]] = k[1]; });
    await p2.waitForTimeout(50);
  }
  ok('editor in before the map: no tab moves (' + Object.keys(seen).join(',') + ')', !moved.length, moved.join('; '));
  ok('editor in before the map: Edit shown with the map', ((await tabs()) || []).some(function (s) { return /^edit@/.test(s); }));
  page = page0;
  ok('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
