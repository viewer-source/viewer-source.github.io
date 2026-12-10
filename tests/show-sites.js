// Hide sites (Settings, Display; book/settings-and-maps.md, replacing Show sites): every map
// drawn as its file says, a state variable's site (P@S139) and a CellDesigner residue's name shown; ticked, while reading
// only, the value alone and no residue name. Editing always shows them, and nothing is written to a file by the setting:
// an SBGN-ML map edited with Hide sites ticked keeps every site on its state variable. Tests: each format by default and
// with the tick, the tick kept over a reload and undone, the SVG download as on screen, the editor's drawing, a move
// keeping every variable and residue name byte for byte, no Show sites tick in the edit panel.
// Both maps are files of the test set; the SVG download is checked on a site map with sites (CaMKII, As published).
//   node tests/show-sites.js [base address] --data=<clone of the data repository> [--local]   (--local: the working tree's viewer, editor and renderers routed
//   into the live page; the site's own pictures are the live build's until the release)
var { chromium } = require('playwright'), OM = require('./lib/open-map.js'), fs = require('fs'), path = require('path'), cp = require('child_process');
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
var base = process.argv.slice(2).filter(function (a) { return a.slice(0, 2) !== '--'; })[0] || 'https://viewer-source.github.io/';
var SBSITE = 'camkii-shuttle-pd', SB = 'external-newt-unstable-atm-mediated-phosphorylation-of-repair-proteins-nwt', CD = 'sites-aspirin-2023-celldesigner';
function viewerHunks() {
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString(), out = [];
  d.split(/\n(?=@@ )/).slice(1).forEach(function (h) {
    var o = [], n = [];
    var L = h.split('\n').slice(1).filter(function (l) { return l[0] === ' ' || l[0] === '-' || l[0] === '+'; }), liquid = /\{\{|\{%/;
    while (L.length && L[0][0] === ' ' && liquid.test(L[0])) L.shift();   // a context line Jekyll fills in: not in the served page as written
    while (L.length && L[L.length - 1][0] === ' ' && liquid.test(L[L.length - 1])) L.pop();
    L.forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else n.push(l.slice(1)); });
    var open = function (x) { return x.replace(/\{% if include\.closed %\}[\s\S]*?\{% endif %\}/g, ''); };   // as Jekyll serves the open site
    out.push([open(o.join('\n')), open(n.join('\n'))]);
  });
  return out;
}
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, acceptDownloads: true }), page = await ctx.newPage();
  var errs = [], bad = 0;
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('dialog', function (d) { d.accept().catch(function () {}); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
  if (local) {
    var ed = require('./editor-now.js')(here), hunks = viewerHunks();
    await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    await page.route(/\/renderers\/(converter\/[\w_]+|yrender\/yrender)\.js(\?|$)/, function (r) {
      var f = path.join(here, 'renderers', new URL(r.request().url()).pathname.split('/renderers/')[1]);
      if (!fs.existsSync(f)) return r.continue();
      r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(f, 'utf8') });
    });
    await page.route(function (u) { return u.href.split('#')[0] === base.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) console.log('WRONG the viewer\'s changes did not apply to the page (' + miss + ' of ' + hunks.length + ')');
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
  }
  var settle = async function () { await page.waitForSelector('.m2-ri[data-win="set"]', { timeout: 30000 }); await page.waitForTimeout(2500); };
  var hidden = function () { return page.evaluate(function () { return localStorage.getItem('atlas-hide-sites') === 'on'; }); };
  var flip = async function () {   // Settings, Display, Hide sites
    if (!(await page.isVisible('#m2-set-hsites'))) { await page.click('.m2-ri[data-win="set"]'); await page.waitForTimeout(400); }
    await page.click('#m2-set-hsites'); await page.waitForTimeout(1500);
  };
  var openSet = async function () {};
  // the picture on screen as text: an image's file (a blob when the viewer put the setting into it), or the editor's drawing
  var picText = function () {
    return page.evaluate(function () {
      var im = document.getElementById('m2-img');
      if (!im) return null;
      if (im.namespaceURI === 'http://www.w3.org/2000/svg') return im.outerHTML;
      return fetch(im.currentSrc || im.src).then(function (r) { return r.text(); });
    });
  };
  // what an image shows: drawn into an off-screen page, the shown site texts and the shown value circles' widths
  var seen = async function (t) {
    var p2 = await ctx.newPage();
    await p2.setContent('<body style="margin:0">' + t.replace(/^<\?xml[^>]*>/, '') + '</body>');
    var r = await p2.evaluate(function () {
      var vis = function (e) { for (; e && e.nodeType === 1; e = e.parentElement) if (getComputedStyle(e).display === 'none') return false; return true; };
      var texts = [].slice.call(document.querySelectorAll('text')).filter(vis).map(function (e) { return e.textContent; });
      return { at: texts.filter(function (s) { return /@/.test(s); }).length, sites: [].slice.call(document.querySelectorAll('.sv-site')).filter(vis).length,
        values: [].slice.call(document.querySelectorAll('.sv-value')).filter(vis).length, texts: texts };
    });
    await p2.close();
    return r;
  };

  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.clear(); localStorage.setItem('atlas-show-sites', 'on'); });
  await page.reload({ waitUntil: 'load' });
  SB = await OM.resolve(page, base, SB); CD = await OM.resolve(page, base, CD);

  console.log('-- SBGN-ML map (Newt), view mode');
  await OM.byAddress(page, base, SB); await settle();
  ok('Hide sites unticked by default; the former Show sites key dropped', !(await hidden()) && await page.evaluate(function () { return !document.getElementById('m2-set-hsites').checked && localStorage.getItem('atlas-show-sites') === null; }));
  var t0 = await picText(), s0 = await seen(t0);
  ok('by default: drawn as the file says, P@S139 shown, no value-only circle', s0.at > 0 && s0.values === 0 && s0.texts.indexOf('P@S139') >= 0, s0.at + ' with @');
  await flip(); await page.waitForTimeout(1500);
  var s1 = await seen(await picText());
  ok('Hide sites ticked: kept, P alone', (await hidden()) && s1.at === 0 && s1.values > 0 && s1.texts.indexOf('P') >= 0, s1.values + ' values');
  await page.mouse.click(700, 880); await page.keyboard.press('Meta+z'); await page.waitForTimeout(1500);
  ok('Cmd+Z: unticked again, P@S139 shown', !(await hidden()) && (await seen(await picText())).at > 0);
  await flip();
  await page.reload({ waitUntil: 'load' }); await settle();
  ok('a reload keeps it ticked', await hidden());
  await OM.byAddress(page, base, SBSITE); await settle();
  var dl = page.waitForEvent('download', { timeout: 15000 }).catch(function () { return null; });
  await page.click('.m2-ri[data-win="dl"]'); await page.waitForTimeout(700);
  var links = await page.evaluate(function () { var a = [].slice.call(document.querySelectorAll('#m2-dlwin a[download], #m2-downloads a[download], #m2-dlwin a, #m2-downloads a')).filter(function (x) { return /\.svg(\?|$)/.test(x.getAttribute('href') || '') && x.offsetParent; }); if (a[0]) a[0].click(); return a.map(function (x) { return x.getAttribute('href'); }); });
  var d = await dl, dt = d ? fs.readFileSync(await d.path(), 'utf8') : '';
  ok('Download SVG as on screen: the sites hidden', d && /class="m2-pic[^"]*m2-hs/.test(dt) && (await seen(dt)).at === 0, d ? dt.slice(0, 200) : 'no download ' + JSON.stringify(links));
  await flip();

  console.log('-- CellDesigner map, view mode');
  await OM.byAddress(page, base, CD); await settle();
  var c0 = await seen(await picText());
  ok('by default: residue names drawn', c0.sites > 0, c0.sites + ' names');
  await flip();
  var c1 = await seen(await picText());
  ok('Hide sites ticked: no residue name', c1.sites === 0);

  console.log('-- while editing (CellDesigner), Hide sites ticked');
  await page.evaluate(function () { localStorage.removeItem('atlas-info-side'); localStorage.setItem('atlas-edit-level', 'full'); });
  await OM.byAddress(page, base, CD); await settle();
  await page.click('.m2-ri[data-win="edit"]');
  await page.waitForFunction(function () { return !!(window.m2EditNow && window.m2EditNow()); }, null, { timeout: 30000 }); await page.waitForTimeout(2500);
  var shownNames = function () { return page.$$eval('#m2-img .sv-site', function (l) { return l.filter(function (e) { return getComputedStyle(e).display !== 'none'; }).length; }); };
  ok('the editor\'s drawing shows residue names whatever Hide sites', (await hidden()) && (await shownNames()) > 0);
  ok('no Show sites tick in the edit panel', !(await page.$('.m2-ed-psites')));
  var names = function (t) { return (t.match(/<celldesigner:modificationResidue\b[^>]*>/g) || []).join('\n'); };
  var f0 = await page.evaluate(function () { return window.m2EditNow().text; });
  var c = await page.$$eval('#m2-img [data-n]', function (l) { for (var g of l) { var r = g.getBoundingClientRect(); if (r.width > 40 && r.width < 200 && r.left > 300 && r.top > 120 && r.right < 1000 && r.bottom < 850) return [r.left + r.width / 2, r.top + r.height / 2]; } return null; });
  if (c) {
    await page.mouse.click(c[0], c[1]); await page.waitForTimeout(400);
    for (var i = 0; i < 3; i++) { await page.keyboard.press('Shift+ArrowRight'); await page.waitForTimeout(150); }
    await page.waitForTimeout(2500);
  }
  var f1 = await page.evaluate(function () { return window.m2EditNow().text; });
  ok('a move: the file changed, every residue and its name kept byte for byte', c && f1 !== f0 && names(f1) === names(f0) && names(f0).length > 0);

  console.log('-- while editing (SBGN-ML), Hide sites ticked');
  await OM.byAddress(page, base, SB); await settle();
  if (await page.evaluate(function () { return !document.querySelector('.m2').classList.contains('m2-editing'); })) await page.click('.m2-ri[data-win="edit"]');
  var started = await page.waitForFunction(function () { return !!(window.m2EditNow && window.m2EditNow()); }, null, { timeout: 30000 }).then(function () { return true; }, function () { return false; });
  if (!started) ok('the SBGN-ML map edited', false);
  else {
    await page.waitForTimeout(2500);
    var shown = function () { return page.evaluate(function () { var im = document.getElementById('m2-img'); return [].slice.call(im.querySelectorAll('text')).filter(function (e) { return e.getClientRects().length; }).map(function (e) { return e.textContent; }); }); };
    ok('P@S139 in the editor\'s drawing', (await hidden()) && (await shown()).indexOf('P@S139') >= 0);
    var st = function (t) { return (t.match(/<state\b[^>]*>/g) || []).join('\n'); };
    var fb = await page.evaluate(function () { return window.m2EditNow().text; });
    ok('the file keeps every site on its state variable, none moved into a link', /variable="S139"/.test(fb) && !/urn:sbgn:site:/.test(fb));
    var g = await page.$$eval('#m2-img [data-n]', function (l) { for (var e of l) { var r = e.getBoundingClientRect(); if (r.width > 40 && r.width < 200 && r.left > 300 && r.top > 120 && r.right < 1000 && r.bottom < 850) return [r.left + r.width / 2, r.top + r.height / 2]; } return null; });
    if (g) { await page.mouse.click(g[0], g[1]); await page.waitForTimeout(400); await page.keyboard.press('Shift+ArrowRight'); await page.waitForTimeout(2500); }
    var f2 = await page.evaluate(function () { return window.m2EditNow().text; });
    ok('a move: every state kept byte for byte', g && f2 !== fb && st(f2) === st(fb));
  }

  ok('no page errors', !errs.length, errs.slice(0, 3).join(' | '));
  console.log(bad ? bad + ' WRONG' : 'all ok');
  await b.close();
  process.exit(bad ? 1 : 0);
})();
