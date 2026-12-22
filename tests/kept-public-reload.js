// A published map edited on the Website tab, then the page reloaded before the site's build has caught up: the edited
// drawing is kept in this browser under the owner's map (its file's name), while the address opens the map's public
// version first (the site's build, of the file before the save). The kept drawing is shown from the first paint, never
// the build's older picture. Case: Regulation of glycolysis (#hw4gvp3eh1), PFKFB2 turned blue; each reload showed the red
// build for about half a second, a few pixels to the right (the save had also fitted the canvas, 1032 to 1049 wide),
// then the blue one once the owner's maps were read.
//   1. A kept drawing (its colour marked) for glycolysis-2-celldesigner, public name glycolysis, of a newer file than
//      the build's: the first picture shown is the kept one, through the whole load; no build picture in between.
//   2. The same record with no public name: the public version shows the build's picture (nothing taken from another map).
//   3. The build caught up (the record's file is the build's): the build's picture, and the record let go.
// The build's picture is served with PFKFB2 red, as before the save; no GitHub token.
//   node tests/kept-public-reload.js [base address]
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var { chromium } = require('playwright');
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var ADDR = '#hw4gvp3eh1/glycolysis', OWN = 'glycolysis-2-celldesigner', PUB = 'glycolysis', MARK = '#0a7b3e';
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
  var rec = function (sha, pub) { return { key: OWN, rec: { v: '#test', sha: sha, svg: kept, width: site.width, height: site.height, x0: 0, y0: 0, at: Date.now(), pub: pub } }; };
  var newer = '0123456789abcdef0123456789abcdef01234567';
  var r1 = await run(rec(newer, PUB));
  ok('1. a newer kept drawing: shown from the first picture, the build\'s never', r1.seen.join() === 'kept', r1.seen.join(' then '));
  var r2 = await run(rec(newer, ''));
  ok('2. no public name on the record: the build\'s picture', r2.seen.join() === 'build', r2.seen.join(' then '));
  var r3 = await run(rec(site.src, PUB));
  ok('3. the build caught up: the build\'s picture', r3.seen.join() === 'build', r3.seen.join(' then '));
  ok('3. and the record let go', !r3.left || !(OWN in JSON.parse(r3.left)), r3.left && r3.left.slice(0, 80));
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('WRONG ' + e.message); process.exit(1); });
