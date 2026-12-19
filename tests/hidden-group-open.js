// A map of a hidden group (hide= on the include: the demo's group Tests) opened by its address: while it is open the
// list shows its group's heading, marked hidden at its right edge, with that map alone under it, selected; another map
// opened takes both away, back brings them again. The heading has nothing to fold, move or act on, and its right-click
// is the list's own menu, not a group's. No token (a visitor).
//   1. #crnecy/srebp-signalling (test-srebp-sbgn by its short ID): the row lit, the heading Tests with "hidden", no
//      other map of Tests listed
//   2. the heading has no fold arrow and no ···; its right-click offers no group item (Rename folder)
//   3. Regulation of glycolysis clicked in the list: the heading and the row gone, the clicked row lit
//   4. back: the hidden map again, its row lit under its heading
//   5. a listed map opened by its address: lit, as before; no script error
//   node tests/hidden-group-open.js [base address] [--local]
// --local: the viewer of the working tree routed into the live page
var { chromium } = require('playwright'), path = require('path'), cp = require('child_process');
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
function viewerHunks() {
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString();
  return d.split(/\n(?=@@ )/).slice(1).map(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    return [o.join('\n'), n.join('\n')];
  });
}
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage(), errs = [], bad = 0;
  page.on('pageerror', function (e) { errs.push(e.message); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more !== undefined && !v ? '  ' + JSON.stringify(more) : '')); };
  if (local) {
    var hunks = viewerHunks();
    await page.route(function (u) { return u.href.split('#')[0] === base.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) console.log('WRONG the viewer\'s changes did not apply to the page (' + miss + ' of ' + hunks.length + ')');
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
  }
  var state = function () {
    return page.evaluate(function () {
      var hid = document.querySelector('#m2-list .m2-group.m2-hid');
      return {
        title: document.title,
        on: Array.prototype.map.call(document.querySelectorAll('#m2-list .m2-map.m2-on'), function (r) { return r.dataset.id; }),
        hid: hid ? { group: hid.firstChild && hid.firstChild.nodeValue, text: hid.textContent, arrow: !!hid.querySelector('.m2-gx'), more: !!hid.querySelector('.m2-more') } : null,
        tests: Array.prototype.map.call(document.querySelectorAll('#m2-list .m2-map[data-group="Tests"]'), function (r) { return r.dataset.id; })
      };
    });
  };
  await page.goto(base + '#crnecy/srebp-signalling'); await page.waitForSelector('#m2-list .m2-map', { timeout: 30000 }); await page.waitForTimeout(3000);
  var s = await state();
  ok('1. the hidden map opened by its address: its row lit', s.on.join() === 'test-srebp-sbgn', s);
  ok('1. its heading: Tests, marked hidden', !!s.hid && s.hid.group === 'Tests' && /hidden$/.test(s.hid.text), s.hid);
  ok('1. no other map of Tests listed', s.tests.join() === 'test-srebp-sbgn', s.tests);
  ok('2. the heading has no fold arrow and no ···', s.hid && !s.hid.arrow && !s.hid.more, s.hid);
  await page.click('#m2-list .m2-group.m2-hid', { button: 'right' }); await page.waitForTimeout(400);
  var items = await page.evaluate(function () { return Array.prototype.map.call(document.querySelectorAll('.m2-cx button'), function (x) { return x.textContent.trim(); }); });
  ok('2. its right-click offers no group item', !items.some(function (t) { return /^(Rename folder|New folder inside|Delete folder|Move out of this folder)$/.test(t); }) && items.indexOf('Add folder') >= 0, items);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await page.click('#m2-list .m2-map[data-id="regulation-of-glycolysis-sbgn"]'); await page.waitForTimeout(2500);
  s = await state();
  ok('3. another map opened: the hidden heading and row gone', !s.hid && !s.tests.length, s);
  ok('3. the clicked row lit', s.on.join() === 'regulation-of-glycolysis-sbgn', s.on);
  await page.goBack(); await page.waitForTimeout(2500);
  s = await state();
  ok('4. back: the hidden map, its row lit under its heading', s.on.join() === 'test-srebp-sbgn' && !!s.hid, s);
  await page.goto(base + '#regulation-of-glycolysis-sbgn'); await page.reload(); await page.waitForSelector('#m2-list .m2-map', { timeout: 30000 }); await page.waitForTimeout(3000);
  s = await state();
  ok('5. a listed map opened by its address: lit, no hidden heading', s.on.join() === 'regulation-of-glycolysis-sbgn' && !s.hid, s);
  ok('no script error', !errs.length, errs);
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
