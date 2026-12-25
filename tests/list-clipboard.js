// Cut, Copy and Paste in the map list (own.js clipItems, pasteInto), in place of the Move to submenu, on the root page
// without a token (the reader's maps and moves in this browser):
//   1. A map's menu: Cut and Copy with their keys, Make a copy after them, no Move to; no Paste before anything is cut.
//   2. Cut from the menu: the row greyed; Paste map on another group's heading: the map in that group, the grey gone.
//   3. Cmd+Z: the map back in its group.
//   4. Cmd+C on the map shown, then Paste map on the other heading: a new map there under the same name, the original
//      where it was; Paste map offered again (a copy can be pasted twice).
//   5. Cmd+X on the map shown, Cmd+V with a map of the other group shown: moved there.
//   6. A group of the reader's: Cut on its heading, Paste folder on another group: inside it.
//   No script error, no dialog.
//   node tests/list-clipboard.js [base address] [--local]   (--local: the working tree's editor and viewer routed in)
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');
require('./lib/show-hidden.js');
var { chromium } = require('playwright'), path = require('path'), cp = require('child_process');
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0; args = args.filter(function (a) { return a !== '--local'; });
var base = args[0] || 'https://viewer-source.github.io/', here = path.join(__dirname, '..');
function viewerHunks() {   // the working tree's changes to the viewer, laid over the live page (as tests/menus.js)
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString();
  return d.split(/\n(?=@@ )/).slice(1).map(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    return [o.join('\n'), n.join('\n')];
  });
}
(async function () {
  var b = await chromium.launch(), errs = [], dialogs = [], bad = 0;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage();
  if (local) {
    var ed = require('./editor-now.js')(here), hunks = viewerHunks();
    await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    await page.route(function (u) { return u.href.split('#')[0].split('?')[0] === base; }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) console.log('(' + miss + ' viewer changes not laid over the live page)');
      r.fulfill({ response: res, body: t });
    });
  }
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('dialog', function (d) { dialogs.push(d.message()); d.accept().catch(function () {}); });
  await page.route('https://api.github.com/**', function (r) { r.fulfill({ status: 404, contentType: 'application/json', body: '{}' }); });
  var MOD = /mac/i.test(process.platform) ? 'Meta' : 'Control';
  var list = async function () { if (!(await page.$('#m2-list .m2-map:visible'))) await page.click('.m2-ri[data-win="list"]'); await page.waitForSelector('#m2-list .m2-map', { state: 'visible', timeout: 30000 }); };
  var menuOf = async function (sel) {
    await list(); await page.click(sel, { button: 'right' }); await settle(page, 300);
    var l = await page.$$eval('.m2-cx[role="menu"] > *', function (l) { return l.map(function (x) { var b = x.tagName === 'BUTTON' ? x : x.querySelector('button'); return b ? b.firstChild.textContent.trim() + (b.dataset.key ? ' [' + b.dataset.key + ']' : '') + (b.disabled ? ' (grey)' : '') : '|'; }); });
    await page.keyboard.press('Escape'); await settle(page, 200);
    return l;
  };
  var menu = async function (sel, item) { await list(); await page.click(sel, { button: 'right' }); await settle(page, 300); await page.click('.m2-cx button:text-is("' + item + '")'); await settle(page, 2500); };
  var row = function (id) { return page.$eval('#m2-list .m2-map[data-key~="' + id + '"]', function (x) { return [x.querySelector('.m2-name').textContent, x.dataset.group || '', getComputedStyle(x).opacity]; }).catch(function () { return null; }); };
  var head = function (g) { return '#m2-list .m2-group[data-group="' + g + '"]'; };
  var named = function (n, g) { return page.$$eval('#m2-list .m2-map:not(.m2-binned)', function (l, a) { return l.filter(function (x) { return x.querySelector('.m2-name').textContent === a[0] && (x.dataset.group || '') === a[1]; }).map(function (x) { return x.dataset.stem; }); }, [n, g]); };
  var key = async function (k) { await page.keyboard.press(MOD + '+' + k); await settle(page, 2500); };
  var A = 'test-acly-graphml';
  await page.goto(await mapAddr.url(base + '#' + A), { waitUntil: 'load' }); await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await settle(page, 3000); await list();
  var r0 = await row(A), gA = r0[1], name = r0[0];
  var gB = await page.$$eval('#m2-list .m2-group:not(.m2-link-group)', function (l, a) { var x = l.find(function (h) { return h.dataset.group && h.dataset.group !== a && h.dataset.group.indexOf('/') < 0; }); return x ? x.dataset.group : ''; }, gA);
  ok('0. the map in a group, another group to paste into', !!gA && !!gB, gA + ' / ' + gB);
  // 1
  var M = await menuOf('#m2-list .m2-map[data-key~="' + A + '"]');
  var at = function (p) { return M.findIndex(function (x) { return x.indexOf(p) === 0; }); };
  ok('1. Cut and Copy with their keys, then Make a copy', at('Cut [') >= 0 && at('Copy [') === at('Cut [') + 1 && at('Make a copy') > at('Copy ['), M.join(' / '));
  ok('1. no Move to, no Paste yet', at('Move to') < 0 && at('Paste') < 0, M.join(' / '));
  // 2
  await menu('#m2-list .m2-map[data-key~="' + A + '"]', 'Cut');
  ok('2. the cut row greyed', +((await row(A)) || [])[2] < 0.9, JSON.stringify(await row(A)));
  var H = await menuOf(head(gB));
  ok('2. Paste map on the other heading', H.some(function (x) { return /^Paste map \[/.test(x); }), H.join(' / '));
  await menu(head(gB), 'Paste map');
  var r2 = await row(A);
  ok('2. pasted: the map in the other group', r2 && r2[1] === gB, JSON.stringify(r2));
  ok('2. no longer greyed', r2 && +r2[2] > 0.9, JSON.stringify(r2));
  // 3
  await page.click('#m2-list .m2-map[data-key~="' + A + '"] .m2-name'); await settle(page, 1500);
  await key('z');
  ok('3. Cmd+Z: back in its group', ((await row(A)) || [])[1] === gA, JSON.stringify(await row(A)));
  // 4
  await page.click('#m2-list .m2-map[data-key~="' + A + '"] .m2-name'); await settle(page, 1500);
  await key('c');
  await menu(head(gB), 'Paste map'); await settle(page, 2000);
  var cps = await named(name, gB);
  ok('4. a copy in the other group, under the same name', cps.length === 1 && cps[0] !== A, JSON.stringify(cps));
  ok('4. the original where it was', ((await row(A)) || [])[1] === gA, JSON.stringify(await row(A)));
  var H4 = await menuOf(head(gB));
  ok('4. Paste map offered again', H4.some(function (x) { return /^Paste map \[/.test(x) && !/grey/.test(x); }), H4.join(' / '));
  // 5
  var B1 = await page.$$eval('#m2-list .m2-map:not(.m2-binned)', function (l, g) { var x = l.find(function (r) { return (r.dataset.group || '') === g; }); return x && x.dataset.stem; }, gB);
  await page.click('#m2-list .m2-map[data-key~="' + A + '"] .m2-name'); await settle(page, 1500);
  await key('x');
  ok('5. Cmd+X: the row greyed', +((await row(A)) || [])[2] < 0.9, JSON.stringify(await row(A)));
  await page.click('#m2-list .m2-map[data-key~="' + B1 + '"] .m2-name'); await settle(page, 1500);
  await key('v');
  ok('5. Cmd+V with a map of the other group shown: moved there', ((await row(A)) || [])[1] === gB, JSON.stringify(await row(A)));
  // 6
  await page.click('#m2-list .m2-map[data-key~="' + A + '"]', { button: 'right' }); await settle(page, 300);
  var hasAdd = await page.$('.m2-cx button:text-is("New folder")'); await page.keyboard.press('Escape');
  await page.click(head(gB), { button: 'right' }); await settle(page, 300);
  var addB = await page.$('.m2-cx button:text-is("New folder")');
  if (addB) { await addB.click(); await settle(page, 600); await page.keyboard.type('Clip test'); await page.keyboard.press('Enter'); await settle(page, 1500); } else await page.keyboard.press('Escape');
  var made = await page.$(head('Clip test'));
  ok('6. a group of the reader\'s made (New folder)', !!made);
  if (made) {
    await menu(head('Clip test'), 'Cut');
    await menu(head(gB), 'Paste folder');
    var inside = await page.$$eval('#m2-list .m2-group', function (l) { return l.map(function (x) { return x.dataset.group; }).filter(function (g) { return /Clip test$/.test(g); }); });
    ok('6. Paste folder: inside the other group', inside.length === 1 && inside[0] === gB + '/Clip test', JSON.stringify(inside));
  }
  ok('no script error', !errs.length, errs.join(' | '));
  ok('no dialog', !dialogs.length, dialogs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
