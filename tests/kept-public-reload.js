// A published map edited on the Website tab, then the page reloaded before the site's build has caught up: the edited
// drawing is kept in this browser under the owner's map (its file's name), while the address opens the map's public
// version first (the site's build, of the file before the save). The kept drawing is shown from the first paint, never
// the build's older picture. Case: Regulation of glycolysis (#qye2y2w7), PFKFB2 turned blue; each reload showed the red
// build for about half a second, a few pixels to the right (the save had also fitted the canvas, 1032 to 1049 wide),
// then the blue one once the owner's maps were read.
//   1. A kept drawing (its colour marked) for glycolysis-2-celldesigner, public name glycolysis, of a newer file than
//      the build's: the first picture shown is the kept one, through the whole load; no build picture in between.
//   2. The same record with no public name: the public version shows the build's picture (nothing taken from another map).
//   3. The build caught up (the record's file is the build's): the build's picture, and the record let go.
//   4, 5. Steps 1 and 2 with the record under the map's ID (qye2y2w7), as it is stored since the list is keyed by ID: the
//      public version shares that ID (listed under it alone, the owner's maps not read), so the record is the owner's
//      map's, taken only through its public name.
// The build's picture is served with PFKFB2 red, as before the save; no GitHub token.
//   node tests/kept-public-reload.js [base address] [viewer folder]
// With the viewer folder, the working tree's changes to atlas-app.html are put into the live page (as tests/gh-to-folder.js);
// PAGE=<a built page>: that page in place of the site's own
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var { chromium } = require('playwright');
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/', local = process.argv[3];
var hunks = [];
if (local && !process.env.PAGE) {
  var d = require('child_process').execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: require('path').resolve(local), maxBuffer: 1 << 26 }).toString();
  hunks = d.split(/\n(?=@@ )/).slice(1).map(function (h) { var o = [], n = []; h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); }); return [o.join('\n'), n.join('\n')]; });
}
var isPage = function (u) { return u.origin + u.pathname === base.split('#')[0].replace(/\/$/, '') + '/'; };
var MAPID = 'qye2y2w7', ADDR = '#' + MAPID + '/glycolysis', OWN = 'glycolysis-2-celldesigner', PUB = 'glycolysis', MARK = '#0a7b3e';
(async function () {
  var b = await chromium.launch(), bad = 0, errs = [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var built = await (await fetch(base + 'index.json')).json();
  var site = built.filter(function (m) { return m.id === PUB; })[0];
  if (!site) { console.log('WRONG the site lists no map ' + PUB); process.exit(1); }
  var svg = await (await fetch(base + site.image.replace(/^\//, ''))).text();
  var kept = svg.replace(/#c2d4ed/gi, MARK), red = svg.replace(/#c2d4ed/gi, '#e2aca3');
  var run = async function (rec) {
    var ctx = await b.newContext({ viewport: { width: 1275, height: 700 }, serviceWorkers: 'block' }), page = await ctx.newPage();
    page.on('pageerror', function (e) { errs.push(e.message); });
    if (process.env.PAGE) await ctx.route(isPage, function (r) { r.fulfill({ status: 200, contentType: 'text/html', body: require('fs').readFileSync(process.env.PAGE, 'utf8') }); });
    else if (hunks.length) await ctx.route(isPage, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) errs.push('the viewer\'s changes not applied to the page: ' + miss + ' of ' + hunks.length);
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
    await page.route(/\/downloads\/glycolysis\.svg/, function (r) { return r.fulfill({ status: 200, contentType: 'image/svg+xml', body: red }); });
    await page.addInitScript(function (a) {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.clear();
      if (a) { var all = {}; all[a.key] = a.rec; localStorage.setItem('atlas-edit-kept', JSON.stringify(all)); }
    }, rec);
    var seen = [];
    page.goto(await mapAddr.url(base + ADDR)).catch(function () {});
    for (var i = 0; i < 100; i++) {
      await settle(page, 30);
      var s = await page.evaluate(async function () {
        var i = document.getElementById('m2-img');
        if (!i || i.style.visibility === 'hidden' || !i.getBoundingClientRect().width) return null;
        var t = i.tagName.toLowerCase() === 'svg' ? i.outerHTML : await (await fetch(i.getAttribute('src'))).text();
        return /#0a7b3e/i.test(t) ? 'kept' : /#e2aca3/i.test(t) ? 'build' : 'other';
      }).catch(function () { return null; });
      if (s && seen[seen.length - 1] !== s) seen.push(s);
    }
    var left = await page.evaluate(function () { return localStorage.getItem('atlas-edit-kept'); });
    await ctx.close();
    return { seen: seen, left: left };
  };
  var rec = function (sha, pub, key) { return { key: key || OWN, rec: { v: '#test', sha: sha, svg: kept, width: site.width, height: site.height, x0: 0, y0: 0, at: Date.now(), pub: pub } }; };
  var newer = '0123456789abcdef0123456789abcdef01234567';
  var r1 = await run(rec(newer, PUB));
  ok('1. a newer kept drawing: shown from the first picture, the build\'s never', r1.seen.join() === 'kept', r1.seen.join(' then '));
  var r2 = await run(rec(newer, ''));
  ok('2. no public name on the record: the build\'s picture', r2.seen.join() === 'build', r2.seen.join(' then '));
  var r3 = await run(rec(site.src, PUB));
  ok('3. the build caught up: the build\'s picture', r3.seen.join() === 'build', r3.seen.join(' then '));
  ok('3. and the record let go', !r3.left || !(OWN in JSON.parse(r3.left)), r3.left && r3.left.slice(0, 80));
  var r4 = await run(rec(newer, PUB, MAPID));
  ok('4. under the map\'s ID, a newer kept drawing: shown from the first picture', r4.seen.join() === 'kept', r4.seen.join(' then '));
  var r5 = await run(rec(newer, '', MAPID));
  ok('5. under the map\'s ID, no public name: the build\'s picture', r5.seen.join() === 'build', r5.seen.join(' then '));
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('WRONG ' + e.message); process.exit(1); });
