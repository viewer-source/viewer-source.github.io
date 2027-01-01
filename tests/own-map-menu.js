// A map added from a file (Add map from file, no token) has the molecule menu in view mode as a site map has: its
// molecules read from its own drawing (own.js clickOf). In each format, a right click on a protein's name: the menu's
// head names it with its kind (CellDesigner's Protein, SBGN's Macromolecule), Copy name and Find in all maps are there; Show annotation opens the panel with its name.
//   node tests/own-map-menu.js [base address] [--local] --data=<clone of the data repository>
// --local: the working tree's editor and converter, and the page's changes since HEAD (or REV, the commit live now) routed in
var { chromium } = require('playwright'), path = require('path'), cp = require('child_process'), OM = require('./lib/open-map.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0, here = path.join(__dirname, '..');
var base = args.filter(function (a) { return a.slice(0, 2) !== '--'; })[0] || 'https://viewer-source.github.io/';
var data = (args.filter(function (a) { return /^--data=/.test(a); })[0] || '').slice(7);
var FILES = ['enos-celldesigner.xml', 'enos-graphml.graphml', 'testing-glycolysis-sbgn.sbgn'];
function pageHunks() {   // [old, new] pieces of the page's include changed since HEAD
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString(), out = [];
  d.split(/\n(?=@@ )/).slice(1).forEach(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    out.push([o.join('\n'), n.join('\n')]);
  });
  return out;
}
(async function () {
  var b = await chromium.launch(), bad = 0, ed = local ? require('./editor-now.js')(here) : null, hunks = local ? pageHunks() : [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  for (var f of FILES) {
    var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage(), errs = [];
    page.setDefaultTimeout(60000);
    page.on('pageerror', function (e) { errs.push(e.message); });
    page.on('dialog', function (d) { d.dismiss().catch(function () {}); });
    if (ed) await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    if (ed) await page.route('**/renderers/converter/*.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: require('fs').readFileSync(path.join(here, 'renderers/converter', new URL(r.request().url()).pathname.split('/').pop()), 'utf8') }); });   // the converter's drawing too (cdrender's kind mark)
    if (hunks.length) await page.route(function (u) { return u.href.split('#')[0].split('?')[0] === base.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0, nm = (t.match(/document\.title = m\.title \+ ' – ([^']*)'/) || [])[1];
      hunks.forEach(function (h) { if (nm != null) h = h.map(function (x) { return x.split('{{ include.name }}').join(nm); });
        if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) console.log('WRONG the page\'s changes did not apply (' + miss + ' of ' + hunks.length + ')');
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
    var s = await OM.byFile(page, base, path.join(data, 'test-maps/test-set/maps', f));
    await settle(page, 3000);
    // a protein's name on screen: the map's own SVG read, its first protein name measured and placed over the picture
    var at = await page.evaluate(function () {
      var img = document.getElementById('m2-img'), src = img && (img.currentSrc || img.src || (img.querySelector && null));
      var svgEl = img && img.tagName.toLowerCase() === 'svg' ? img : null;
      return (svgEl ? Promise.resolve(svgEl.outerHTML) : fetch(src).then(function (r) { return r.text(); })).then(function (t) {
        var d = document.createElement('div'); d.style.cssText = 'position:absolute;left:-100000px;top:0;visibility:hidden';
        d.innerHTML = t.replace(/^\s*<\?xml[^>]*>\s*/, ''); document.body.appendChild(d);
        var sv = d.querySelector('svg'), W = parseFloat(sv.getAttribute('width')), H = parseFloat(sv.getAttribute('height'));
        var ir = img.getBoundingClientRect(), vr = document.getElementById('m2-view').getBoundingClientRect(), hit = null;
        Array.prototype.some.call(sv.querySelectorAll('text.t-protein'), function (x) {
          var bb = x.getBBox(), m = x.getCTM(), cx = m.a * (bb.x + bb.width / 2) + m.c * (bb.y + bb.height / 2) + m.e, cy = m.b * (bb.x + bb.width / 2) + m.d * (bb.y + bb.height / 2) + m.f;
          var px = ir.left + cx / W * ir.width, py = ir.top + cy / H * ir.height;
          if (px > vr.left + 30 && px < vr.right - 30 && py > vr.top + 80 && py < vr.bottom - 30) { hit = [px, py, x.textContent.trim()]; return true; }
          return false;
        });
        d.remove(); return hit;
      });
    });
    ok(s.format + ': a protein\'s name on the map', !!at);
    if (at) {
      await page.mouse.click(at[0], at[1], { button: 'right' }); await settle(page, 500);
      var head = await page.$eval('.m2-cx .m2-cx-head', function (x) { return x.textContent; }).catch(function () { return ''; });
      var items = await page.$$eval('.m2-cx button', function (l) { return l.map(function (x) { return x.textContent.trim(); }); }).catch(function () { return []; });
      ok(s.format + ': the menu\'s head names the protein by the format\'s term', (s.format === 'CellDesigner' ? /^Protein: / : /^Macromolecule: /).test(head) && head.indexOf(at[2]) >= 0, head + ' / ' + at[2]);
      ok(s.format + ': Show annotation, Copy name, Find in all maps', ['Show annotation', 'Copy name', 'Find in all maps'].every(function (x) { return items.indexOf(x) >= 0; }), JSON.stringify(items));
      var sa = await page.$('.m2-cx button:has-text("Show annotation")');
      if (sa) { await sa.click(); await settle(page, 600); }
      var h3 = await page.$eval('#m2-info .m2-info-head h3', function (x) { return x.textContent; }).catch(function () { return ''; });
      ok(s.format + ': Show annotation opens the panel with its name', h3 === head, h3);
    }
    ok(s.format + ': no script error', !errs.length, errs.slice(0, 3).join(' | '));
    await ctx.close();
  }
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
