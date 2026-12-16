// Show sites, the map's own (notes/sites-per-map.md; book/settings-and-maps.md): what is drawn is what the file holds.
// The edit panel's Notation fold has the row Show sites on every map that keeps sites, never greyed: ticked while any
// site is drawn, unticked while none is, on a map with no site the map's own choice (unticked by default). A click
// moves every site one way (SBGN-ML: a state variable's site, or a site kept on its glyph), one undo step; back byte for
// byte where the file started in the editor's form; on a map with no site it sets only the choice. Typing on a map hiding
// its sites shows the whole text and keeps a typed site hidden; its value typed alone takes the site out. An opened file
// keeps its sites as written. No script error.
// SBGN-ML: the camk files of notes/check-files (shown and hidden) and a test-set map with no site, added by Add map from file.
//   node tests/sites-per-map.js [base address] [viewer folder: its editor, renderers and page served in place of the site's] --data=<clone of the data repository>
require('./lib/side-left.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), cp = require('child_process'), OM = require('./lib/open-map.js'), DP = require('@xmldom/xmldom').DOMParser;
var pos = process.argv.slice(2).filter(function (a) { return a.slice(0, 2) !== '--'; });
var base = pos[0] || 'https://viewer-source.github.io/', local = pos[1], here = path.join(__dirname, '..');
var CHECK = path.join(here, '..', 'notes', 'check-files');
function viewerHunks(dir) {   // the working tree's changes to the page, applied to the page served
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: dir, maxBuffer: 1 << 26 }).toString(), out = [];
  d.split(/\n(?=@@ )/).slice(1).forEach(function (h) {
    var o = [], n = [], liquid = /\{\{|\{%/;
    var L = h.split('\n').slice(1).filter(function (l) { return l[0] === ' ' || l[0] === '-' || l[0] === '+'; });
    while (L.length && L[0][0] === ' ' && liquid.test(L[0])) L.shift();
    while (L.length && L[L.length - 1][0] === ' ' && liquid.test(L[L.length - 1])) L.pop();
    L.forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else n.push(l.slice(1)); });
    var open = function (x) { return x.replace(/\{% if include\.closed %\}[\s\S]*?\{% endif %\}/g, ''); };
    out.push([open(o.join('\n')), open(n.join('\n'))]);
  });
  return out;
}
(async function () {
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [], bad = 0;
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('dialog', function (d) { d.accept().catch(function () {}); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  if (local) {
    var ed = require('./editor-now.js')(local), hunks = viewerHunks(local);
    await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    await page.route(/\/renderers\/(converter\/[\w_]+|yrender\/yrender)\.js(\?|$)/, function (r) {
      var f = path.join(local, 'renderers', new URL(r.request().url()).pathname.split('/renderers/')[1]);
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
  var esc = async function () { for (var n = 0; n < 3; n++) { await page.keyboard.press('Escape'); await page.waitForTimeout(80); } };
  var file = function () { return page.evaluate(function () { return window.m2EditNow().text; }); };
  var edit = async function (s) {   // the map shown, edited
    await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 }); await page.waitForTimeout(2000);
    if (!(await page.$('#m2-editwin button[data-make]:visible'))) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForSelector('#m2-editwin button[data-make]', { state: 'visible', timeout: 30000 }); await page.waitForTimeout(1500);
    if (await page.$eval('.m2-ed-pfoldb', function (e) { return e.getAttribute('aria-expanded') !== 'true'; })) { await page.click('.m2-ed-pfoldb'); await page.waitForTimeout(200); }
    return s;
  };
  var row = function () {
    return page.evaluate(function () {
      var r = document.querySelector('.m2-ed-psites'), c = r && r.querySelector('input');
      return r ? { seen: !!r.offsetParent && !r.hidden, on: c.checked, off: c.disabled || r.classList.contains('m2-ed-poff') } : null;
    });
  };
  var flip = async function () { await page.click('.m2-ed-psites input'); await page.waitForTimeout(1200); };
  var drawnAt = function () { return page.evaluate(function () { return [].slice.call(document.querySelectorAll('#m2-img text')).filter(function (e) { return e.getClientRects().length && /\S@\S/.test(e.textContent); }).length; }); };
  var vars = function (t) { return (t.match(/<([\w.-]+:)?state\s[^>]*\bvariable="[^"]/g) || []).length; };
  var siteTags = function (t) { return (t.match(/<([\w.-]+:)?state\b[^>]*>|urn:sbgn:site:[^"]*/g) || []).join('\n'); };   // opening may put lines right (membersOut), never a site
  var links = function (t) { return (t.match(/urn:sbgn:site:/g) || []).length; };
  var undo = async function () { await esc(); await page.keyboard.press('Control+z'); await page.waitForTimeout(1200); };
  var redo = async function () { await esc(); await page.keyboard.press('Control+y'); await page.waitForTimeout(1200); };
  // a state variable's centre on the screen: the glyph drawn, the circle placed by its box in the file
  var svAt = async function (gid, j) {
    var g = await page.$eval('#m2-img [data-n="' + gid + '"]', function (e) { var r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; });
    var f = await page.evaluate(function (q) {
      var d = new DOMParser().parseFromString(window.m2EditNow().text, 'application/xml'), g = null;
      Array.prototype.some.call(d.getElementsByTagName('glyph'), function (e) { if (e.getAttribute('id') === q[0]) g = e; return !!g; });
      var kid = function (x, n) { return Array.prototype.filter.call(x.children, function (c) { return c.localName === n; }); };
      var bb = function (x) { var b = kid(x, 'bbox')[0]; return ['x', 'y', 'w', 'h'].map(function (k) { return +b.getAttribute(k); }); };
      var sv = kid(g, 'glyph').filter(function (c) { return c.getAttribute('class') === 'state variable'; })[q[1]];
      return { g: bb(g), s: bb(sv) };
    }, [gid, j]);
    var k = g[3] / f.g[3];   // the drawn group's height is the glyph's with its circles astride the edge: the scale from its middle
    return [g[0] + g[2] / 2 + (f.s[0] + f.s[2] / 2 - f.g[0] - f.g[2] / 2) * k, g[1] + g[3] / 2 + (f.s[1] + f.s[3] / 2 - f.g[1] - f.g[3] / 2) * k];
  };
  var typeAt = async function (gid, j, text) {   // the circle's text opened, read, typed over
    var P = await svAt(gid, j);
    await esc(); await page.mouse.click(P[0], P[1]); await page.waitForTimeout(500);
    if (!(await page.$('input.m2-ed-type'))) { await page.mouse.click(P[0], P[1]); await page.waitForTimeout(600); }
    if (!(await page.$('input.m2-ed-type'))) { await page.mouse.dblclick(P[0], P[1]); await page.waitForTimeout(600); }
    var was = await page.$eval('input.m2-ed-type', function (e) { return e.value; }).catch(function () { return null; });
    if (was == null) return null;
    await page.keyboard.press('Control+a'); await page.keyboard.press('Backspace'); await page.keyboard.type(text); await page.keyboard.press('Enter'); await page.waitForTimeout(1200);
    return was;
  };
  var hiddenOne = function (t) {   // a glyph with a hidden site: [glyph id, its state variable's place among its circles, value@site]
    var d = new DP().parseFromString(t, 'application/xml'), out = null;
    Array.prototype.some.call(d.getElementsByTagName('glyph'), function (g) {
      var li = Array.prototype.filter.call(g.getElementsByTagName('*'), function (e) { return e.localName === 'li' && /^urn:sbgn:site:/.test(e.getAttribute('rdf:resource') || ''); })[0];
      if (!li || g.getAttribute('class') === 'state variable') return false;
      var m = /^urn:sbgn:site:([^:]+):(.*)$/.exec(li.getAttribute('rdf:resource')), svs = Array.prototype.filter.call(g.childNodes, function (c) { return c.nodeType === 1 && c.getAttribute('class') === 'state variable'; });
      var j = svs.findIndex(function (c) { return c.getAttribute('id') === decodeURIComponent(m[1]); });
      if (j < 0) return false;
      out = [g.getAttribute('id'), j, decodeURIComponent(m[2])]; return true;
    });
    return out;
  };


  await page.goto(base, { waitUntil: 'load' });

  console.log('-- SBGN-ML, a file showing its sites');
  var shownFile = path.join(CHECK, 'sites-shown-camk-v01.sbgn'), disk = fs.readFileSync(shownFile, 'utf8');
  await OM.byFile(page, base, shownFile); await edit();
  var f0 = await file(), r = await row();
  ok('opened: its sites as the file has them', siteTags(f0) === siteTags(disk));
  ok('the row: shown, ticked, not greyed', r && r.seen && r.on && !r.off, JSON.stringify(r));
  ok('sites drawn', (await drawnAt()) > 0);
  await flip();
  var f1 = await file(); r = await row();
  ok('a click: unticked, every site moved into its glyph\'s link', !r.on && vars(f1) === 0 && links(f1) === vars(f0), vars(f1) + ' drawn, ' + links(f1) + ' links of ' + vars(f0));
  ok('no site drawn', (await drawnAt()) === 0);
  await undo();
  ok('undo: the file back byte for byte, ticked', (await file()) === f0 && (await row()).on);
  await redo();
  ok('redo: hidden again', (await file()) === f1 && !(await row()).on);
  await flip();
  var f2 = await file();
  ok('a click back: ticked, every site drawn again', (await row()).on && vars(f2) === vars(f0) && links(f2) === 0 && (await drawnAt()) > 0);
  await flip();
  ok('hidden again: byte for byte as the first time (the file in the editor\'s form)', (await file()) === f1);
  await flip();
  ok('and shown again: byte for byte', (await file()) === f2);

  console.log('-- SBGN-ML, a file hiding its sites');
  var hidFile = path.join(CHECK, 'sites-hidden-camk-v01.sbgn'), hdisk = fs.readFileSync(hidFile, 'utf8');
  await OM.byFile(page, base, hidFile); await edit();
  var h0 = await file(); r = await row();
  ok('opened: its sites as the file has them', siteTags(h0) === siteTags(hdisk));
  ok('the row: shown, unticked, not greyed', r && r.seen && !r.on && !r.off, JSON.stringify(r));
  ok('no site drawn', (await drawnAt()) === 0);
  var one = hiddenOne(h0) || [], gid = one[0], j = one[1], full = one[2], val = full && full.split('@')[0];
  var was = gid ? await typeAt(gid, j, val + '@S999') : null;
  ok('typing: the field shows the whole text', was === full, was + ' against ' + full);
  var h1 = await file();
  ok('a site typed on a hidden map: kept hidden', vars(h1) === 0 && h1.indexOf(':' + val + '@S999"') > 0 && h1.indexOf(':' + full + '"') < 0 && (await drawnAt()) === 0);
  await undo();
  ok('undo: one step, the file back', (await file()) === h0);
  was = gid ? await typeAt(gid, j, val) : null;
  var h2 = await file();
  ok('its value typed alone: the site taken out', was === full && vars(h2) === 0 && links(h2) === links(h0) - 1, links(h2) + ' links of ' + links(h0));
  await undo();
  ok('undo: the file back', (await file()) === h0);
  await flip();
  var h3 = await file();
  ok('a click: ticked, every site drawn', (await row()).on && vars(h3) === links(h0) && links(h3) === 0 && (await drawnAt()) > 0);
  await undo();
  ok('undo: the file back byte for byte, unticked', (await file()) === h0 && !(await row()).on);

  console.log('-- SBGN-ML, a map with no site');
  await OM.open(page, base, 'sv-shared-glycolysis-sbgn'); await edit();
  var n0 = await file(); r = await row();
  ok('the row: shown, unticked, not greyed', r && r.seen && !r.on && !r.off, JSON.stringify(r));
  await flip();
  var n1 = await file();
  ok('a click: ticked, only the map\'s choice written', (await row()).on && /<drawing [^>]*sites="on"/.test(n1) && vars(n1) === 0 && links(n1) === 0, (n1.match(/<drawing [^>]*>/) || [''])[0]);
  var mm = /<glyph\b[^>]*class="macromolecule"[^>]*id="([^"]+)"|<glyph\b[^>]*id="([^"]+)"[^>]*class="macromolecule"/.exec(n1), mid = mm && (mm[1] || mm[2]);
  var mr = await page.$eval('#m2-img [data-n="' + mid + '"]', function (e) { var r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }).catch(function () { return null; });
  if (mr) { await esc(); await page.mouse.click(mr[0], mr[1], { button: 'right' }); await page.waitForTimeout(300); await page.click('.m2-cx button:text-is("Add state variable")').catch(function () {}); await page.waitForTimeout(900); }
  var typed = mr ? await typeAt(mid, 0, 'P@S13') : null, n2 = await file();
  ok('ticked with no site: a site typed is drawn', typed != null && /variable="S13"/.test(n2) && links(n2) === 0 && (await drawnAt()) > 0, String(typed));
  for (var u = 0; u < 3 && (await file()) !== n1; u++) await undo();   // the typing, and the circle added
  await undo();
  ok('undo: the file back, unticked', (await file()) === n0 && !(await row()).on);

  ok('no page errors', !errs.length, errs.slice(0, 3).join(' | '));
  console.log(bad ? bad + ' WRONG' : 'all ok');
  await b.close();
  process.exit(bad ? 1 : 0);
})();
