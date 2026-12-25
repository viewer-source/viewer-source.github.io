// A site group keeps the site's place in the list (found by a functional consistency review), no token: a reader's map
// added from a file and moved into the site's first folder, then that folder's first map moved out of it into the
// second (both read from the site's index.json); the folders stay in the site's order, also after a reload.
//   node tests/list-group-place.js [base address] [--page] --data=<clone of the data repository>
// --page: the page's changes since HEAD (or REV, the commit live now) routed into the live page
var { chromium } = require('playwright'), path = require('path'), cp = require('child_process'), OM = require('./lib/open-map.js'), clip = require('./lib/clip.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var args = process.argv.slice(2), localPage = args.indexOf('--page') >= 0, here = path.join(__dirname, '..');
var base = args.filter(function (a) { return a.slice(0, 2) !== '--'; })[0] || 'https://viewer-source.github.io/';
var data = (process.argv.filter(function (x) { return /^--data=/.test(x); })[0] || '').slice(7);
(async function () {
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [], bad = 0;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
  page.setDefaultTimeout(60000);
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('dialog', function (d) { d.dismiss().catch(function () {}); });
  if (localPage) {
    var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString(), hunks = [];
    d.split(/\n(?=@@ )/).slice(1).forEach(function (h) { var o = [], n = []; h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); }); hunks.push([o.join('\n'), n.join('\n')]); });
    await page.route(function (u) { return u.href.split('#')[0].split('?')[0] === base.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) console.log('WRONG the page\'s changes did not apply (' + miss + ' of ' + hunks.length + ')');
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
  }
  var groups = function () { return page.$$eval('#m2-list > .m2-group:not(.m2-bin)', function (l) { return l.map(function (e) { return e.getAttribute('data-group'); }).join(', '); }); };
  var moveTo = async function (id, g) {
    var e = await page.$('#m2-list .m2-map[data-key~="' + id + '"]'); await e.scrollIntoViewIfNeeded(); var r = await e.boundingBox();
    await page.mouse.click(r.x + 30, r.y + r.height / 2, { button: 'right' }); await settle(page, 300);
    await clip.pick(page, 'Cut'); await settle(page, 300);
    await clip.paste(page, g, 1200);   // Paste on the group's heading
    var now = await page.$eval('#m2-list .m2-map[data-key~="' + id + '"]', function (x) { return x.dataset.group || ''; }).catch(function () { return null; });
    ok('moved into ' + g, now === g, id + ' in ' + now);
  };
  // the site's own folders and a map of the first, read from the site (its folders are renamed and its maps deleted by the owner)
  var idx = await (await fetch(base.replace(/[?#].*$/, '').replace(/\/?$/, '/') + 'index.json')).json(), tops = [];
  idx.forEach(function (x) { var g = x.group || ''; if (g && g.indexOf('/') < 0 && g !== 'Tests' && tops.indexOf(g) < 0) tops.push(g); });
  var G1 = tops[0], G2 = tops[1], site1 = idx.filter(function (x) { return x.group === G1; })[0];
  if (!G1 || !G2 || !site1) { console.log('WRONG the site has fewer than two folders: ' + tops.join(', ')); process.exit(1); }
  await page.goto(base, { waitUntil: 'load' });
  var a = await OM.byFile(page, base, path.join(data, 'test-maps/test-set/maps/testing-glycolysis-sbgn.sbgn')); await settle(page, 1000);
  var g0 = await groups();
  await moveTo(a.id, G1);
  await moveTo(site1.id, G2);
  ok('the site\'s groups keep their order after the moves', (await groups()) === g0, g0 + ' -> ' + await groups());
  await page.reload({ waitUntil: 'load' }); await settle(page, 5000);
  ok('... and after a reload', (await groups()) === g0, await groups());
  ok('no script error', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
