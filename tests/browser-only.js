// On Default Edit (?style=default-edit): the Default page says it with the bar at the map's top (tests/keeping.js).
// The browser-only warning (core.js hereWarn; notes/offline.md, Session 5 design): with no token and no folder, a window
// at the first change to a map in a visit and at New map, at most once per map per visit, never again once Don't show
// this again is ticked; not in the visit where this browser was chosen in the first-visit window.
//   1. Chrome (folder picker): Choose a folder and Not now; once per map; another map asks again; New map asks once.
//   2. No folder picker: Download the map (the map's file) and OK; no 7 days outside Safari.
//   3. Safari (navigator.vendor Apple, no folder picker): the 7 days said.
//   4. Don't show this again: not asked after a reload. 6. Ticked then unticked before OK: asked again after a reload. 5. This browser chosen in the first-visit window: not asked.
//   node tests/browser-only.js [base address] [--local]
var { chromium } = require('playwright'), path = require('path');
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
(async function () {
  var bad = 0, ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
  var b = await chromium.launch(), ed = local ? require('./editor-now.js')(here) : null;
  var start = async function (opt) {
    var ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, acceptDownloads: true }), page = await ctx.newPage(), errs = [];
    page.on('pageerror', function (e) { errs.push(e.message); });
    await page.addInitScript(function (asked) {
      try { localStorage.setItem('atlas-here-test', '1'); if (asked) localStorage.setItem('atlas-where-asked', '1'); else localStorage.setItem('atlas-where-test', '1'); } catch (e) {}
    }, !opt.where);
    if (opt.noFolder) await page.addInitScript(function () { delete window.showDirectoryPicker; delete Window.prototype.showDirectoryPicker; });
    if (opt.safari) await page.addInitScript(function () { Object.defineProperty(Navigator.prototype, 'vendor', { get: function () { return 'Apple Computer, Inc.'; } }); });
    if (ed) await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    return { ctx: ctx, page: page, errs: errs };
  };
  var edit = async function (page, id, reload) {   // the map opened and edited, as a person would
    if (reload) await page.reload({ waitUntil: 'load' }); else await page.goto(base + '?style=default-edit#' + id, { waitUntil: 'load' });
    await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await page.waitForTimeout(2500);
    if (!(await page.isVisible('#m2-editwin'))) await page.click('.m2-ri[data-win="edit"]');
    if (await page.isVisible('#m2-ed-this')) await page.click('#m2-ed-this');
    await page.waitForTimeout(2500);
  };
  var move = async function (page) { await page.mouse.click(760, 470); await page.keyboard.press('Control+a'); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(1200); };
  var win = function (page) { return page.$eval('.m2-here', function (w) { return { text: w.textContent, buttons: Array.prototype.map.call(w.querySelectorAll('.m2-ask-row button'), function (x) { return x.textContent; }) }; }).catch(function () { return null; }); };
  // 1. Chrome
  var s = await start({}), p = s.page;
  await edit(p, 'test-glycolysis-graphml'); await move(p);
  var w = await win(p);
  ok('Chrome: asked at the first change', !!w && /Kept in this browser only/.test(w.text), w && w.text);
  ok('Chrome: names the map, no 7 days', !!w && /“[^”]+” is kept in this browser only/.test(w.text) && !/7 days/.test(w.text));
  ok('Chrome: Not now and Choose a folder', !!w && w.buttons.join('|') === 'Not now|Choose a folder', w && w.buttons.join('|'));
  await p.click('.m2-here .m2-ask-no'); await p.waitForTimeout(300);
  ok('Chrome: Not now closes it', !(await p.$('.m2-here')));
  await move(p);
  ok('Chrome: the same map, a second change: not asked again', !(await win(p)));
  await edit(p, 'test-aspirin-graphml'); await move(p);
  ok('Chrome: another map asks again', !!(await win(p)));
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  ok('Chrome: Esc closes it', !(await p.$('.m2-here')));
  // New map from the list's empty space
  if (!(await p.isVisible('#m2-list .m2-map'))) await p.click('.m2-ri[data-win="list"]').catch(function () {});
  await p.waitForTimeout(800);
  var box = await p.$eval('#m2-list', function (l) { var r = l.getBoundingClientRect(); return [r.left + 40, r.bottom - 4]; });
  await p.mouse.click(box[0], box[1], { button: 'right' }); await p.waitForTimeout(300);
  var nb = await p.$('.m2-cx button:has-text("New SBGN-ML map")');
  if (nb) { await nb.click(); await p.waitForTimeout(3000); }
  w = await win(p);
  ok('Chrome: New map asks', !!nb && !!w, nb ? (w && w.text) : 'no New SBGN-ML map in the menu');
  if (w) { await p.click('.m2-here .m2-ask-no'); await p.waitForTimeout(300); }
  ok('Chrome: no script errors', !s.errs.length, s.errs.join(' | '));
  await s.ctx.close();
  // 2. no folder picker
  s = await start({ noFolder: true }); p = s.page;
  await edit(p, 'test-glycolysis-graphml'); await move(p);
  w = await win(p);
  ok('No folder: Download the map and OK', !!w && w.buttons.join('|') === 'Download the map|OK', w && w.buttons.join('|'));
  ok('No folder: no 7 days outside Safari', !!w && !/7 days/.test(w.text));
  var dl = p.waitForEvent('download', { timeout: 5000 }).catch(function () { return null; });
  await p.click('.m2-here .m2-here-go');
  var d = await dl;
  ok('No folder: Download the map gives the map\'s file', !!d && /\.graphml$/.test(d.suggestedFilename()), d && d.suggestedFilename());
  ok('No folder: closed after the download', !(await p.$('.m2-here')));
  // 4. Don't show this again
  await edit(p, 'test-aspirin-graphml'); await move(p);
  ok('No folder: another map asks', !!(await win(p)));
  await p.check('.m2-here input[type=checkbox]'); await p.click('.m2-here .m2-ask-no'); await p.waitForTimeout(300);
  ok('Don\'t show this again kept', await p.evaluate(function () { return localStorage.getItem('atlas-here-never') === '1'; }));
  await edit(p, 'test-colour-test', false); await move(p);
  ok('Don\'t show this again: another map not asked', !(await win(p)));
  ok('No folder: no script errors', !s.errs.length, s.errs.join(' | '));
  await s.ctx.close();
  // 3. Safari
  s = await start({ noFolder: true, safari: true }); p = s.page;
  await edit(p, 'test-glycolysis-graphml'); await move(p);
  w = await win(p);
  ok('Safari: the 7 days said', !!w && /Safari deletes it after 7 days without a visit/.test(w.text), w && w.text);
  ok('Safari: no script errors', !s.errs.length, s.errs.join(' | '));
  await s.ctx.close();
  // 6. Don't show this again ticked and unticked before OK: nothing kept, asked again after a reload
  s = await start({ safari: true, noFolder: true }); p = s.page;
  await edit(p, 'test-glycolysis-graphml'); await move(p);
  await p.click('.m2-here input'); await p.click('.m2-here input'); await p.click('.m2-here .m2-ask-no'); await p.waitForTimeout(500);
  ok('ticked then unticked: nothing kept', (await p.evaluate(function () { return localStorage.getItem('atlas-here-never'); })) === null);
  await edit(p, 'test-glycolysis-graphml', true); await move(p);
  ok('ticked then unticked: asked again after a reload', !!(await win(p)));
  await s.ctx.close();
  // 5. this browser chosen in the first-visit window
  s = await start({ where: true }); p = s.page;
  await edit(p, 'test-glycolysis-graphml');
  var asked = await p.$('.m2-ask-switch');
  if (asked) { await p.click('.m2-ask-yes'); await p.waitForTimeout(500); }
  await move(p);
  ok('This browser chosen in the first-visit window: not asked in that visit', !!asked && !(await win(p)), asked ? '' : 'no first-visit window');
  await edit(p, 'test-aspirin-graphml', false); await move(p);
  ok('...nor on another map in that visit', !(await win(p)));
  ok('First visit: no script errors', !s.errs.length, s.errs.join(' | '));
  await s.ctx.close();
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok'); process.exit(bad ? 1 : 0);
})();
