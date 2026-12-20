// Free texts on a CellDesigner map as a person makes and handles them (book/free-text.md, The build), live on
// pdh-celldesigner: the map's right click Add text on empty map space and two typed lines (Enter between) make a text on
// the layer Free text with MINERVA's two clear lines, its box fitted (cd_make freeTextFit), selected, its rows in the
// left panel; drawn as words alone in its colour; moved by a drag (one undo step); Font size refits it; Text colour
// writes the paint; a handle's resize unticks Fit box to text and Fit ticks it again; a double click types its words
// again; the arrows move it by 1 and 10; the right click gives Edit text, Fit box to text and Delete; Delete removes it;
// every step undone gives the map's text back byte for byte.
//   node tests/free-text-live.js [base address] [--local]   (--local: the editor and renderers of the working tree routed in)
var mapAddr = require('./lib/map-id.js');
require('./lib/side-left.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/', local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..'), bad = 0;
var ok = (w, v, m) => { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + w + (v ? '' : '  ' + (m || ''))); };
var fit = require(here + '/renderers/converter/cd_make.js').freeTextFit;
(async function () {
  var b = await chromium.launch(), page = await (await b.newContext({ viewport: { width: 1400, height: 900 } })).newPage();
  page.on('pageerror', e => { bad++; console.log('ERR', e.message); });
  if (local) { var ed = require(here + '/tests/editor-now.js')(here); await page.route(/\/editor\/editor\.js/, r => r.fulfill({ contentType: 'application/javascript', body: ed }));
    await page.route(/\/renderers\/converter\/[a-z_]+\.js/, r => { var f = new URL(r.request().url()).pathname.split('/').pop(); r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(path.join(here, 'renderers', 'converter', f), 'utf8') }); }); }
  await page.goto(base, { waitUntil: 'load' }); await page.evaluate(() => { localStorage.clear(); indexedDB.deleteDatabase('atlas-edit-drafts'); });
  await page.goto('about:blank'); await page.goto(await mapAddr.url(base + '#test-pdh-celldesigner'), { waitUntil: 'load' }); await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 });
  if (!(await page.$('#m2-editwin button[data-make="cd:COMPARTMENT"]:visible'))) await page.click('.m2-ri[data-win="edit"]');
  await page.waitForSelector('#m2-editwin button[data-make="cd:COMPARTMENT"]', { state: 'visible', timeout: 60000 }); await page.waitForTimeout(2000);
  var text = () => page.evaluate(() => window.m2EditNow().text);
  var t0 = await text();
  var texts = async () => { var t = await text(), out = [], re = /<celldesigner:layerSpeciesAlias\b[\s\S]*?<\/celldesigner:layerSpeciesAlias>/g, m;
    while ((m = re.exec(t))) { var s = m[0], ln = /<celldesigner:layerNotes>([\s\S]*?)<\/celldesigner:layerNotes>/.exec(s)[1], bb = /<celldesigner:bounds x="([^"]*)" y="([^"]*)" w="([^"]*)" h="([^"]*)"/.exec(s);
      out.push({ notes: ln, box: bb.slice(1).map(Number), size: +/<celldesigner:font size="([^"]*)"/.exec(s)[1], paint: /<celldesigner:paint color="([^"]*)"/.exec(s)[1], at: /^<celldesigner:layerSpeciesAlias x="([^"]*)" y="([^"]*)"/.exec(s).slice(1).map(Number) }); }
    return out; };
  var n0 = (await texts()).length;
  // a free spot of the map: the view's lower right, checked empty by the editor's own hit (nothing drawn there)
  var vr = await page.evaluate(() => { var r = document.getElementById('m2-view').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; });
  var spot = [vr[0] + vr[2] * 0.78, vr[1] + vr[3] * 0.82];
  await page.mouse.click(spot[0], spot[1], { button: 'right' }); await page.waitForTimeout(400); await page.locator('.m2-cx').getByText('Add text', { exact: true }).click(); await page.waitForTimeout(400);
  ok('a field opens where clicked', !!(await page.$('#m2-view textarea.m2-ed-ftype')));
  await page.keyboard.type('Glycolysis'); await page.keyboard.press('Enter'); await page.keyboard.type('second line'); await page.keyboard.press('Escape'); await page.waitForTimeout(1500);
  var T = await texts(), ft = T[T.length - 1];
  ok('one text made', T.length === n0 + 1, T.length);
  ok('its words and MINERVA’s clear lines', ft && ft.notes === '\nGlycolysis\nsecond line\nBackgroundColor:#ffffff00\nBorderColor:#ffffff00\n', JSON.stringify(ft && ft.notes));
  var f12 = fit('Glycolysis\nsecond line', 12);
  ok('its box fitted at 12', ft && ft.size === 12 && ft.box[2] === f12[0] && ft.box[3] === f12[1], JSON.stringify(ft));
  ok('on the layer Free text', /<celldesigner:layer id="\d+" name="Free text" locked="false" visible="true">/.test(await text()));
  var st = () => page.evaluate(() => { var g = document.querySelector('#m2-view .m2-ed-ghost'), r = g && g.getBoundingClientRect(), tab = document.querySelector('.m2-ed-pft');
    var gs = document.querySelectorAll('#m2-img g[data-ft]'), w = gs.length ? gs[gs.length - 1].querySelector('text') : null, wr = w && w.getBoundingClientRect();
    return { ghost: r && [r.left, r.top, r.width, r.height], rows: tab && !tab.hidden, words: document.getElementById('m2-ed-fttext').value, size: document.getElementById('m2-ed-ftsize').value, fit: document.getElementById('m2-ed-ftfit').checked, wdis: document.getElementById('m2-ed-ftw').disabled, fill: w && w.getAttribute('fill'), nG: gs.length, word: wr && [wr.left, wr.top] }; });
  var s = await st();
  ok('selected: its frame, its rows', s.ghost && s.rows && s.words === 'Glycolysis\nsecond line' && s.size === '12' && s.fit && s.wdis, JSON.stringify(s));
  // moved by a drag from its words
  var z = s.ghost[2] / ft.box[2], from = [s.ghost[0] + 10, s.ghost[1] + s.ghost[3] / 2];
  await page.mouse.move(from[0], from[1]); await page.mouse.down(); await page.mouse.move(from[0] + 40, from[1] + 20, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(1500);
  var ft2 = (await texts()).pop();
  ok('moved by the drag', Math.abs(ft2.box[0] - ft.box[0] - 40 / z) < 1 && Math.abs(ft2.box[1] - ft.box[1] - 20 / z) < 1 && ft2.at[0] === ft2.box[0] && ft2.at[1] === ft2.box[1], JSON.stringify([ft.box, ft2.box, ft2.at]));
  // Font size 20: refitted
  await page.fill('#m2-ed-ftsize', '20'); await page.press('#m2-ed-ftsize', 'Enter'); await page.waitForTimeout(1500);
  var ft3 = (await texts()).pop(), f20 = fit('Glycolysis\nsecond line', 20);
  ok('Font size 20 refits the box', ft3.size === 20 && ft3.box[2] === f20[0] && ft3.box[3] === f20[1] && ft3.box[0] === ft2.box[0], JSON.stringify(ft3));
  await page.fill('#m2-ed-ftsize', '48'); await page.press('#m2-ed-ftsize', 'Enter'); await page.waitForTimeout(1500);
  ok('Font size over 30 set to 30', (await texts()).pop().size === 30);
  await page.fill('#m2-ed-ftsize', '20'); await page.press('#m2-ed-ftsize', 'Enter'); await page.waitForTimeout(1500);
  // Text colour
  await page.fill('#m2-ed-ftcol', '#cc0000'); await page.press('#m2-ed-ftcol', 'Enter'); await page.waitForTimeout(1500);
  var ft4 = (await texts()).pop(); s = await st();
  ok('Text colour writes the paint and draws the words in it', ft4.paint === 'ffcc0000' && s.fill === '#cc0000', JSON.stringify([ft4.paint, s.fill]));
  // a handle's resize: Fit unticked; Fit ticked again
  var hs = await page.evaluate(() => Array.prototype.map.call(document.querySelectorAll('#m2-view .m2-ed-handle'), h => { var r = h.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }));
  var br = hs.reduce((a, q) => !a || q[0] + q[1] > a[0] + a[1] ? q : a, null);
  await page.mouse.move(br[0], br[1]); await page.mouse.down(); await page.mouse.move(br[0] + 30, br[1] + 15, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(1500);
  var ft5 = (await texts()).pop(); s = await st();
  ok('a handle resizes it, Fit box to text unticked', ft5.box[2] > ft4.box[2] + 20 && !s.fit && !s.wdis, JSON.stringify([ft5.box, s.fit]));
  await page.check('#m2-ed-ftfit'); await page.waitForTimeout(1500);
  var ft6 = (await texts()).pop();
  ok('Fit box to text fits it again', ft6.box[2] === f20[0] && ft6.box[3] === f20[1], JSON.stringify(ft6.box));
  // unticked on a fitted box, it stays unticked through a change of colour and of size
  await page.uncheck('#m2-ed-ftfit'); await page.waitForTimeout(500);
  await page.fill('#m2-ed-ftcol', '#0000cc'); await page.press('#m2-ed-ftcol', 'Enter'); await page.waitForTimeout(1500);
  await page.fill('#m2-ed-ftsize', '22'); await page.press('#m2-ed-ftsize', 'Enter'); await page.waitForTimeout(1500);
  var ft6b = (await texts()).pop(); s = await st();
  ok('Fit box to text unticked stays so, the box kept', !s.fit && ft6b.size === 22 && ft6b.box[2] === ft6.box[2], JSON.stringify([s.fit, ft6b.box, ft6b.size]));
  await page.fill('#m2-ed-ftsize', '20'); await page.press('#m2-ed-ftsize', 'Enter'); await page.waitForTimeout(1500);
  await page.check('#m2-ed-ftfit'); await page.waitForTimeout(1500);
  // a double click types its words again
  s = await st(); await page.mouse.dblclick(s.ghost[0] + 8, s.ghost[1] + 8); await page.waitForTimeout(400);
  ok('a double click opens its words', (await page.inputValue('#m2-view textarea.m2-ed-ftype').catch(() => null)) === 'Glycolysis\nsecond line');
  await page.keyboard.press('End'); await page.keyboard.type(' 2'); await page.keyboard.press('Escape'); await page.waitForTimeout(1500);
  var ft7 = (await texts()).pop();
  ok('typed words written, the box refitted', /\nsecond line 2\n/.test(ft7.notes) && ft7.box[2] === fit('Glycolysis\nsecond line 2', 20)[0], JSON.stringify(ft7));
  // the arrows
  await page.mouse.click(s.ghost[0] + 8, s.ghost[1] + 8); await page.waitForTimeout(300);
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(800); await page.keyboard.press('Shift+ArrowDown'); await page.waitForTimeout(1200);
  var ft8 = (await texts()).pop();
  ok('arrows move it by 1 and 10', ft8.box[0] === ft7.box[0] + 1 && ft8.box[1] === ft7.box[1] + 10, JSON.stringify([ft7.box, ft8.box]));
  // its menu
  s = await st(); await page.mouse.click(s.ghost[0] + 8, s.ghost[1] + 8, { button: 'right' }); await page.waitForTimeout(500);
  var items = await page.evaluate(() => Array.prototype.map.call(document.querySelectorAll('.m2-cx button, .m2-cx [role="menuitem"], .m2-cx div'), e => e.textContent.trim()).filter(Boolean));
  ok('right click: Edit text, Fit box to text, Delete', ['Edit text', 'Fit box to text', 'Delete'].every(w => items.some(i => i.indexOf(w) === 0)), JSON.stringify(items));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // Delete, then every step undone
  s = await st(); if (!s.ghost) { await page.mouse.click(spot[0] + 50, spot[1] + 30); await page.waitForTimeout(300); }
  await page.keyboard.press('Delete'); await page.waitForTimeout(1500);
  ok('Delete removes it, and its layer', (await texts()).length === n0 && !/name="Free text"/.test(await text()));
  for (var k = 0; k < 14 && (await text()) !== t0; k++) { await page.keyboard.press('Meta+z'); await page.waitForTimeout(900); }
  ok('undone step by step: the map’s text byte for byte', (await text()) === t0, k);
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all right'); process.exit(bad ? 1 : 0);
})();
