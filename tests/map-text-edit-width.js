// Map description Floating panel, with the Edit panel on the right: the window keeps one width with Edit on or off, the map's width
// as it is with the panel open (with Edit off the map window is wider, and the text window followed it to the browser window's edge).
// GitHub played by the script.
//   node tests/map-text-edit-width.js <base address> <clone of the site's data repository> [--local]
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), cp = require('child_process');
var base = process.argv[2] || 'https://viewer-source.github.io/';
var data = process.argv[3], local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
if (!data) { console.log('usage: node tests/map-text-edit-width.js <base address> <clone of the data repository> [--local]'); process.exit(2); }
function editorNow() {   // editor.js joined as Jekyll joins it
  return require('./editor-now.js')(here);
}
function viewerHunks() {   // [old, new] pieces of the viewer's file changed since HEAD, to apply to the live page's text
  // the page's include (what the root serves) at REV (default HEAD; the commit live now) against the working tree
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString();
  var out = [];
  d.split(/\n(?=@@ )/).slice(1).forEach(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) {
      if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1));
    });
    out.push([o.join('\n'), n.join('\n')]);
  });
  return out;
}
(async function () {
  var b0 = await chromium.launch(), ctx = await b0.newContext({ viewport: { width: 1440, height: 760 } }), page = await ctx.newPage();
  var errs = [], dialogs = [], bad = 0;
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('dialog', function (d) { dialogs.push(d.type()); d.accept().catch(function () {}); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
  if (local) {
    var ed = editorNow(), hunks = viewerHunks();
    await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    await page.route(function (u) { return u.href.split('#')[0] === base.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) console.log('WRONG the viewer\'s changes did not apply to the page (' + miss + ' of ' + hunks.length + ')');
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
  }
  var sha = {}, puts = [], body = {}, noPic = null;
  await page.route('https://api.github.com/**', async function (route) {
    var r = route.request(), u = new URL(r.url()), m = u.pathname.match(/^\/repos\/[^/]+\/[^/]+(\/.*)?$/), rest = m ? m[1] || '' : '';
    var json = function (s, o) { return route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(o) }); };
    if (!m) return json(404, {});
    if (rest === '') return json(200, { permissions: { push: true } });
    var c = rest.match(/^\/contents\/(.+)$/);
    if (c && r.method() === 'PUT') {
      var p = decodeURIComponent(c[1]), d = JSON.parse(r.postData());
      if (sha[p] && d.sha !== sha[p]) return json(409, { message: 'test: sha does not match' });
      body[p] = Buffer.from(d.content, 'base64').toString('utf8'); sha[p] = 'saved' + (puts.length + 1); puts.push(p);
      return json(200, { content: { sha: sha[p] } }).catch(function () {});
    }
    if (c) {
      var p2 = decodeURIComponent(c[1].split('?')[0]), f = path.join(data, p2);
      var text = body[p2] != null ? body[p2] : fs.existsSync(f) && fs.statSync(f).isFile() ? fs.readFileSync(f, 'utf8') : null;
      if (text == null) return json(404, { message: 'Not Found' });
      if (!sha[p2]) sha[p2] = 'start';
      if (/raw/.test(r.headers().accept || '')) return route.fulfill({ status: 200, contentType: 'text/plain', body: text });
      return json(200, { sha: sha[p2], content: Buffer.from(text).toString('base64') });
    }
    if (/dispatches$/.test(rest)) return route.fulfill({ status: 204, body: '' });
    return json(404, { message: 'Not Found' });
  });
  var waitEdit = function () { return page.waitForFunction(function () { return !!(window.m2EditNow && window.m2EditNow()); }, null, { timeout: 30000 }).catch(function () {}); };
  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.setItem('atlas-edit-token', 'test-token'); localStorage.setItem('atlas-info-side', 'right'); localStorage.setItem('atlas-map-text', 'window'); });
  var id = process.env.MAP || 'test-glycolysis-sbgn';
  await page.goto(await mapAddr.url(base + '#' + id), { waitUntil: 'load' }); await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 }); await settle(page, 2500);
  var box = function () { return page.evaluate(function () { var g = document.querySelector('.m2'), w = document.getElementById('m2-textwin').getBoundingClientRect(), v = document.getElementById('m2-view').getBoundingClientRect();
    return { open: document.getElementById('m2-textwin').classList.contains('m2-open'), right: g.classList.contains('m2-edit-right'), editing: g.classList.contains('m2-win-edit'), l: Math.round(w.left), r: Math.round(w.right), vl: Math.round(v.left), vr: Math.round(v.right) }; }); };
  var openText = async function () { if (!(await box()).open) { await page.click('#m2-rail .m2-ri[data-win="text"]'); await settle(page, 500); } };
  await openText();
  var off = await box();
  ok('Edit off: the text window open, the Edit panel set on the right', off.open && off.right && !off.editing, JSON.stringify(off));
  await page.click('.m2-ri[data-win="edit"]'); await waitEdit(); await settle(page, 1500);
  await openText();
  var on = await box();
  ok('Edit on: the panel open on the right', on.editing && on.open, JSON.stringify(on));
  ok('the same width with Edit on and off', Math.abs((on.r - on.l) - (off.r - off.l)) <= 1, JSON.stringify([off, on]));
  ok('the same place with Edit on and off', Math.abs(on.l - off.l) <= 1 && Math.abs(on.r - off.r) <= 1, JSON.stringify([off, on]));
  ok('Edit on: at most 16 px past the map\'s right side, so the panel stays free', on.r <= on.vr + 16, JSON.stringify(on));
  await page.click('.m2-ri[data-win="edit"]'); await settle(page, 1500);
  await openText();
  var off2 = await box();
  ok('Edit off again: the same width', !off2.editing && Math.abs((off2.r - off2.l) - (off.r - off.l)) <= 1, JSON.stringify(off2));
  ok('no script error', !errs.length, errs.join(' | '));
  await b0.close(); process.exit(bad ? 1 : 0);
})();
