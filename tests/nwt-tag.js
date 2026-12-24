// A Newt file added from the reader's computer shows nwt at the right of its row in the list (atlas-app.html formatOf), as
// its download keeps .nwt; an SBGN-ML file added beside it still shows sbgn. No script error.
//   node tests/nwt-tag.js [base address] [--local]   (--local: the working tree's atlas-app.html)
var settle = require('./lib/settle.js');
require('./lib/show-hidden.js');
var { chromium } = require('playwright'), path = require('path'), cp = require('child_process');
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
function pageHunks() {   // the working tree's changes to atlas-app.html, put into the live page (as browser-ids.js)
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString();
  return d.split(/\n(?=@@ )/).slice(1).map(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    return [o.join('\n'), n.join('\n')];
  });
}
var SB = '<?xml version="1.0" encoding="UTF-8"?>\n<sbgn xmlns="http://sbgn.org/libsbgn/0.3">\n  <map id="m" language="process description">\n    <glyph id="g1" class="macromolecule"><label text="Tag protein"/><bbox x="100" y="100" w="120" h="60"/></glyph>\n  </map>\n</sbgn>\n';
(async function () {
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [], bad = 0;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  page.on('pageerror', function (e) { errs.push(e.message); });
  if (local) {
    var hunks = pageHunks();
    if (hunks.length) await page.route(function (u) { return u.origin + u.pathname === base.split('#')[0].split('?')[0].replace(/\/?$/, '/'); }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) console.log('WRONG the viewer\'s changes did not apply to the page (' + miss + ' of ' + hunks.length + ')');
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
  }
  await page.goto(base.split('#')[0] + '#test-glycolysis-graphml', { waitUntil: 'load' });
  await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await settle(page, 2000);
  if (!(await page.$('#m2-list .m2-map:visible'))) await page.click('.m2-ri[data-win="list"]');
  await page.setInputFiles('input[type=file][accept*=".sbgn"]', [
    { name: 'tag-newt.nwt', mimeType: '', buffer: Buffer.from(SB.replace('Tag protein', 'Newt protein')) },
    { name: 'tag-sbgn.sbgn', mimeType: '', buffer: Buffer.from(SB) }]);
  await page.waitForFunction(function () { return /tag-newt/.test(document.body.innerText) && /tag-sbgn/.test(document.body.innerText); }, null, { timeout: 30000 }).catch(function () {});
  await settle(page, 2000);
  var tag = function (name) { return page.evaluate(function (n) { var r = Array.from(document.querySelectorAll('#m2-list .m2-map.m2-mine')).filter(function (x) { var s = x.querySelector('.m2-name'); return s && s.textContent === n; })[0]; var f = r && r.querySelector('.m2-fx'); return f ? f.firstChild.textContent : null; }, name); };
  var a = await tag('tag-newt'), c = await tag('tag-sbgn');
  ok('a Newt file shows nwt in the list', a === 'nwt', String(a));
  ok('an SBGN-ML file shows sbgn', c === 'sbgn', String(c));
  ok('no script error', !errs.length, errs.join(' | '));
  console.log(bad ? bad + ' wrong' : 'all ok');
  await b.close(); process.exit(bad ? 1 : 0);
})();
