// Show names on processes (Settings, Display; yrender rules.md, Process names): a process's name (Reactome writes each
// reaction's name as a label on its process glyph) is drawn hidden; its sign (the omitted process's \\, the uncertain
// process's ?) stays drawn. A map added from a file as a person outside would (Add map from file), no token:
// 1. the row is in Settings, unticked by default;
// 2. the name is in the drawing, hidden; the uncertain process's ? shown;
// 3. ticked: the name shown, kept in the browser; Cmd+Z unticks it again;
// 4. editing: hidden, and shown while ticked; the file keeps the name;
// 5. the process selected: Properties shows its name in Label, read only.
//   node tests/process-names.js [base address] [--local]
// --local: the editor, the renderers and the root page's viewer of the working tree routed into the live page.
var { chromium } = require('playwright'), fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
var pos = process.argv.slice(2).filter(function (a) { return a.slice(0, 2) !== '--'; });
var base = pos[0] || 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..'), bad = 0;
var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
function viewerHunks() {   // [old, new] pieces of the root page's viewer changed since REV (default HEAD), for the live page's text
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
var NAME = 'A converts to B';
function glyph(cls, id, x, y, w, h, label) {
  return '<glyph class="' + cls + '" id="' + id + '">' + (label ? '<label text="' + label + '"/>' : '') + '<bbox x="' + x + '" y="' + y + '" w="' + w + '" h="' + h + '"/></glyph>';
}
function arc(cls, id, s, t, x1, y1, x2, y2) { return '<arc class="' + cls + '" id="' + id + '" source="' + s + '" target="' + t + '"><start x="' + x1 + '" y="' + y1 + '"/><end x="' + x2 + '" y="' + y2 + '"/></arc>'; }
var sbgn = '<?xml version="1.0" encoding="UTF-8"?>\n<sbgn xmlns="http://sbgn.org/libsbgn/0.2"><map language="process description">' +
  glyph('macromolecule', 'a', 40, 80, 80, 40, 'A') + glyph('macromolecule', 'b', 280, 80, 80, 40, 'B') + glyph('macromolecule', 'c', 520, 80, 80, 40, 'C') +
  glyph('process', 'p1', 194, 94, 12, 12, NAME) + glyph('uncertain process', 'p2', 434, 94, 12, 12, 'B may become C') +
  arc('consumption', 'e1', 'a', 'p1', 120, 100, 194, 100) + arc('production', 'e2', 'p1', 'b', 206, 100, 280, 100) +
  arc('consumption', 'e3', 'b', 'p2', 360, 100, 434, 100) + arc('production', 'e4', 'p2', 'c', 446, 100, 520, 100) +
  '</map></sbgn>\n';
var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'process-names-')), file = path.join(dir, 'process-names-v01.sbgn');
fs.writeFileSync(file, sbgn);
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage(), errs = [];
  page.setDefaultTimeout(60000);
  page.on('pageerror', function (e) { errs.push(e.message); });
  if (local) {
    var ed = require('./editor-now.js')(here), hunks = viewerHunks();
    await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    await page.route(/\/renderers\/(converter|yrender|layout)\/[a-z_]+\.js/, function (r) {
      var f = path.join(here, 'renderers', /\/renderers\/(.+\.js)/.exec(new URL(r.request().url()).pathname)[1]);
      if (fs.existsSync(f)) r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(f, 'utf8') }); else r.continue();
    });
    await page.route(function (u) { return u.href.split('#')[0] === base.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      hunks.forEach(function (h) {
        if (t.indexOf(h[0]) >= 0) { t = t.replace(h[0], function () { return h[1]; }); return; }
        // a line Jekyll fills in on the site (its Liquid): only the changed part of each line, with some text either side
        var o = h[0].split('\n'), n = h[1].split('\n');
        if (o.length !== n.length) { miss++; return; }
        o.forEach(function (ol, i) {
          var nl = n[i]; if (ol === nl) return;
          var a = 0; while (a < ol.length && ol[a] === nl[a]) a++;
          var z = 0; while (z < ol.length - a && ol[ol.length - 1 - z] === nl[nl.length - 1 - z]) z++;
          var k = Math.max(0, a - 40), from = ol.slice(k, ol.length - z + 40), to = nl.slice(k, nl.length - z + 40);
          if (t.indexOf(from) < 0) miss++; else t = t.replace(from, function () { return to; });
        });
      });
      if (miss) console.log('WRONG the viewer\'s changes did not apply to the page (' + miss + ' of ' + hunks.length + ')');
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
  }
  // what the drawing on screen shows: the names' groups and whether drawn, the uncertain process's sign
  var shown = function () {
    return page.evaluate(async function (NAME) {
      var im = document.getElementById('m2-img'), root = null;
      if (im && im.namespaceURI === 'http://www.w3.org/2000/svg') root = im;
      else if (im && im.src) {   // a picture shown as an image: its text, drawn in a hidden holder to read its styles
        var t = await (await fetch(im.src)).text(), h = document.createElement('div');
        h.style.cssText = 'position:absolute;left:-9999px;top:0'; h.innerHTML = t.replace(/^<\?xml[^>]*>/, ''); document.body.appendChild(h);
        root = h.querySelector('svg'); setTimeout(function () { h.remove(); }, 0);
        root.__holder = true;
      }
      if (!root) return null;
      var g = Array.prototype.slice.call(root.querySelectorAll('.sbgn-pname'));
      var vis = function (e) { for (var n = e; n && n !== root.parentNode; n = n.parentNode) if (n.nodeType === 1 && getComputedStyle(n).display === 'none') return false; return true; };
      var texts = Array.prototype.slice.call(root.querySelectorAll('text')).map(function (t) { return t.textContent; });
      return { names: g.length, named: g.some(function (x) { return x.textContent.indexOf(NAME) >= 0; }), drawn: g.filter(vis).length,
        sign: texts.indexOf('?') >= 0, image: !!root.__holder };
    }, NAME);
  };
  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.clear(); localStorage.setItem('atlas-keep-active', JSON.stringify({ ms: 0 })); });
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('input[type=file][accept*=".sbgn"]', { state: 'attached' }); await page.waitForTimeout(2500);
  var row = await page.evaluate(function () { var e = document.getElementById('m2-set-pnames'); return e ? { checked: e.checked, label: e.parentNode.textContent.trim() } : null; });
  ok('1. Settings has Show names on processes, unticked', !!row && !row.checked && row.label === 'Show names on processes', JSON.stringify(row));

  var was = await page.evaluate(function () { return location.hash; });
  await page.setInputFiles('input[type=file][accept*=".sbgn"]', file);
  await page.waitForFunction(function (w) { return location.hash.indexOf('#mine') === 0 && location.hash !== w; }, was, { polling: 200 });
  await page.waitForTimeout(3000);
  var s2 = await shown();
  ok('2. the name in the drawing, hidden', !!s2 && s2.names === 1 && s2.named && s2.drawn === 0, JSON.stringify(s2));
  ok('2. the uncertain process\'s ? drawn', !!s2 && s2.sign, JSON.stringify(s2));

  await page.$eval('#m2-set-pnames', function (x) { x.click(); }); await page.waitForTimeout(2500);
  var s3 = await shown();
  ok('3. ticked: the name shown', !!s3 && s3.drawn === 1, JSON.stringify(s3));
  ok('3. ticked: kept in the browser', await page.evaluate(function () { return localStorage.getItem('atlas-process-names') === 'on'; }));
  await page.mouse.click(700, 600);
  await page.keyboard.press('Control+KeyZ'); await page.waitForTimeout(2500);
  var s3b = await shown(), t3b = await page.evaluate(function () { return document.getElementById('m2-set-pnames').checked; });
  ok('3. Cmd+Z: unticked, the name hidden again', !t3b && !!s3b && s3b.drawn === 0, JSON.stringify(s3b));

  await page.keyboard.press('e');
  await page.waitForFunction(function () { return document.querySelector('.m2-editing') && window.m2EditNow && window.m2EditNow(); }, null, { polling: 200 });
  await page.waitForTimeout(3000);
  var s4 = await shown();
  ok('4. editing: the name hidden', !!s4 && s4.names === 1 && s4.drawn === 0 && !s4.image, JSON.stringify(s4));
  await page.$eval('#m2-set-pnames', function (x) { x.click(); }); await page.waitForTimeout(1500);
  var s4b = await shown();
  ok('4. editing, ticked: the name shown', !!s4b && s4b.drawn === 1, JSON.stringify(s4b));
  var txt = await page.evaluate(function () { return window.m2EditNow().text; });
  ok('4. the file keeps the name', txt.indexOf('label text="' + NAME + '"') >= 0);
  var at = await page.evaluate(function () {   // the named process: its group in the drawing, its middle
    var g = Array.prototype.slice.call(document.querySelectorAll('#m2-img [data-n]')).filter(function (x) { return x.querySelector('.sbgn-pname'); })[0];
    if (!g) return null;
    var r = (g.querySelector('path,rect,polygon') || g).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2];
  });
  if (at) { await page.mouse.click(at[0], at[1]); await page.waitForTimeout(1200); }
  var props = await page.evaluate(function () { var f = document.getElementById('m2-ed-label'); return f && f.getClientRects().length ? { value: f.value, ro: f.readOnly } : null; });
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
  ok('5. selected, Properties shows the name, read only', !!at && !!props && props.value === NAME && props.ro, JSON.stringify(props));
  ok('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('WRONG ' + (e && e.stack || e)); process.exit(1); });
