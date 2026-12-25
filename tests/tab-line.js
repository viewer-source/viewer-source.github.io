// The tabs' line in Cast iron (book Tabs, step 6, variation 2): the one line that runs under the closed tab and round the
// open one is #6b6f76 there, for both pairs (the map list's Website and GitHub, the Edit panel's PD and AF), one screen
// pixel wide and in the same shape; the other themes keep the frame colour. Tests from the design: the colour in Cast
// iron on both pairs, the width, the path still round the open tab after a switch, the other themes unchanged.
//   node tests/tab-line.js [base address] [--local]   (--local routes the working tree's viewer in)
var { chromium } = require('playwright'), cp = require('child_process'), path = require('path'), crypto = require('crypto');
var base = process.argv.slice(2).filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
var LINE = 'rgb(107, 111, 118)';
var sha = function (t) { var b = Buffer.from(t); return crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob ' + b.length + '\0'), b])).digest('hex'); };
function viewerHunks() {
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString();
  return d.split(/\n(?=@@ )/).slice(1).map(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    return [o.join('\n'), n.join('\n')];
  });
}
(async function () {
  var b = await chromium.launch(), bad = 0, errs = [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
  var hunks = local ? viewerHunks() : [];
  if (local && !hunks.length) console.log('--local: no change to the page against ' + (process.env.REV || 'HEAD') + ': the live page is the one tested');
  // a reader's token and one map of theirs on GitHub (played here), so the list has its two tabs
  var files = { 'maps/copy-of-glycolysis-graphml.graphml': '<graphml/>', 'maps/copy-of-glycolysis-graphml.md': '---\ntitle: "Copy of Glycolysis"\ntopic: "Copy of Glycolysis"\ngroup: "Testing"\norder: 3\n---\n' };
  var open = async function (theme) {
    var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage();
    page.on('pageerror', function (e) { errs.push(e.message); });
    if (local) await page.route(function (u) { return u.href.split('#')[0].split('?')[0] === base; }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) console.log('WRONG the viewer\'s changes did not apply to the page (' + miss + ' of ' + hunks.length + ')');
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
    await page.route('https://api.github.com/**', function (route) {
      var u = new URL(route.request().url()), m = u.pathname.match(/^\/repos\/[^/]+\/[^/]+(\/.*)?$/), rest = m ? m[1] || '' : '';
      var j = function (s, o) { return route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(o) }); };
      if (!m) return j(404, {});
      if (rest === '') return j(200, { permissions: { push: true } });
      if (rest === '/contents/maps') return j(200, Object.keys(files).map(function (p) { return { name: p.slice(5), path: p, type: 'file' }; }));
      var c = rest.match(/^\/contents\/(.+)$/);
      if (c) { var q = decodeURIComponent(c[1]); return files[q] == null ? j(404, {}) : j(200, { sha: sha(files[q]), content: Buffer.from(files[q]).toString('base64') }); }
      return j(404, {});
    });
    await page.addInitScript(function (t) { if (t) localStorage.setItem('atlas-theme', t); localStorage.setItem('atlas-edit-token', 'test-token'); }, theme);
    await page.goto(base, { waitUntil: 'networkidle' });
    await page.waitForSelector('.m2-space-sw', { timeout: 30000 });
    await page.click('.m2-ri[data-win="edit"]');
    await page.waitForSelector('#m2-editwin .m2-ed-pnot', { state: 'visible', timeout: 30000 });
    await page.waitForTimeout(800);
    return { page: page, ctx: ctx };
  };
  var line = function (page, sel) {
    return page.$eval(sel + ' > svg path', function (p) {
      var cs = getComputedStyle(p), k = parseFloat(getComputedStyle(document.documentElement).zoom) || 1;
      var frame = getComputedStyle(document.documentElement).getPropertyValue('--m2-frame').trim();
      return { stroke: cs.stroke, px: parseFloat(cs.strokeWidth) * k, d: p.getAttribute('d'), frame: frame };
    });
  };
  var rgb = function (page, c) { return page.evaluate(function (c) { var s = document.createElement('span'); s.style.color = c; document.body.appendChild(s); var v = getComputedStyle(s).color; s.remove(); return v; }, c); };
  var PAIRS = [['.m2-space-sw', 'map list'], ['#m2-editwin .m2-ed-pnot', 'PD and AF']];

  // Cast iron: both pairs the lighter line, one screen pixel, still round the open tab after a switch
  var s = await open('cast-iron'), page = s.page;
  for (var i = 0; i < PAIRS.length; i++) {
    var l = await line(page, PAIRS[i][0]);
    ok('Cast iron, ' + PAIRS[i][1] + ': the line #6b6f76', l.stroke === LINE, l.stroke);
    ok('Cast iron, ' + PAIRS[i][1] + ': one screen pixel wide', Math.abs(l.px - 1) < 0.01, String(l.px));
  }
  var before = (await line(page, '.m2-space-sw')).d;
  await page.click('.m2-space-sw button[aria-pressed="false"]'); await page.waitForTimeout(1200);
  var after = await line(page, '.m2-space-sw');
  ok('Cast iron, map list: the other tab opened, the line round it and still #6b6f76', after.d !== before && after.stroke === LINE, after.stroke);
  var beforeN = (await line(page, '#m2-editwin .m2-ed-pnot')).d;
  await page.click('#m2-editwin .m2-ed-pnot button[aria-selected="false"]'); await page.waitForTimeout(800);
  var afterN = await line(page, '#m2-editwin .m2-ed-pnot');
  ok('Cast iron, PD and AF: the other tab chosen, the line round it and still #6b6f76', afterN.d !== beforeN && afterN.stroke === LINE, afterN.stroke);
  await s.ctx.close();

  // the other themes: the frame colour, as before
  var others = ['', 'dark', 'washi', 'linen-blue'];
  for (var t = 0; t < others.length; t++) {
    s = await open(others[t]);
    for (var j = 0; j < PAIRS.length; j++) {
      var o = await line(s.page, PAIRS[j][0]), want = await rgb(s.page, o.frame || '#ddd');
      ok((others[t] || 'white') + ', ' + PAIRS[j][1] + ': the line the frame colour', o.stroke === want, o.stroke + ' (frame ' + want + ')');
    }
    await s.ctx.close();
  }
  ok('no page errors', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
