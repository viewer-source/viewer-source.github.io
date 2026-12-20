// Copy, cut and paste of a free text on a CellDesigner map (book/free-text.md, The build: copy and paste, size kept),
// live on pdh-celldesigner: a text made by the map's right click Add text and selected; its right click gives Cut and Copy (with their
// keys) before Edit text; Cmd+C then Cmd+V makes a second text with the same words, size, colour and box, one grid step
// right and down, selected; Cmd+Z takes it back byte for byte and Cmd+Shift+Z puts it again; Cmd+X removes the text and
// Cmd+V puts it back where it was; the right click's Copy, then Paste on empty map space, pastes it; a text selected
// never sends a copy of nodes made earlier.
//   node tests/free-text-clip.js [base address] [--local]   (--local: the editor and renderers of the working tree routed in)
var mapAddr = require('./lib/map-id.js');
require('./lib/side-left.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/', local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..'), bad = 0;
var ok = (w, v, m) => { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + w + (v ? '' : '  ' + (m || ''))); };
var MOD = process.platform === 'darwin' ? 'Meta' : 'Control';
(async function () {
  var b = await chromium.launch(), page = await (await b.newContext({ viewport: { width: 1400, height: 900 } })).newPage();
  page.on('pageerror', e => { bad++; console.log('ERR', e.message); }); page.on('dialog', d => d.dismiss());
  if (local) { var ed = require(here + '/tests/editor-now.js')(here); await page.route(/\/editor\/editor\.js/, r => r.fulfill({ contentType: 'application/javascript', body: ed }));
    await page.route(/\/renderers\/converter\/[a-z_]+\.js/, r => { var f = new URL(r.request().url()).pathname.split('/').pop(); r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(path.join(here, 'renderers', 'converter', f), 'utf8') }); }); }
  await page.goto(base, { waitUntil: 'load' }); await page.evaluate(() => { localStorage.clear(); indexedDB.deleteDatabase('atlas-edit-drafts'); });
  await page.goto('about:blank'); await page.goto(await mapAddr.url(base + '#test-pdh-celldesigner'), { waitUntil: 'load' }); await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 });
  if (!(await page.$('#m2-editwin button[data-make="cd:COMPARTMENT"]:visible'))) await page.click('.m2-ri[data-win="edit"]');
  await page.waitForSelector('#m2-editwin button[data-make="cd:COMPARTMENT"]', { state: 'visible', timeout: 60000 }); await page.waitForTimeout(2000);
  var text = () => page.evaluate(() => window.m2EditNow().text);
  var texts = async () => { var t = await text(), out = [], re = /<celldesigner:layerSpeciesAlias\b[\s\S]*?<\/celldesigner:layerSpeciesAlias>/g, m;
    while ((m = re.exec(t))) { var s = m[0], ln = /<celldesigner:layerNotes>([\s\S]*?)<\/celldesigner:layerNotes>/.exec(s), bb = /<celldesigner:bounds x="([^"]*)" y="([^"]*)" w="([^"]*)" h="([^"]*)"/.exec(s);
      if (!ln || /Glyph:/.test(ln[1])) continue;
      out.push({ notes: ln[1], box: bb.slice(1).map(Number), size: +/<celldesigner:font size="([^"]*)"/.exec(s)[1], paint: /<celldesigner:paint color="([^"]*)"/.exec(s)[1] }); }
    return out; };
  var ghost = () => page.evaluate(() => { var g = document.querySelector('#m2-view .m2-ed-ghost'), r = g && g.getBoundingClientRect(); return r ? [r.left + 6, r.top + r.height / 2] : null; });
  var menu = async P => { await page.mouse.click(P[0], P[1], { button: 'right' }); await page.waitForTimeout(400);
    return page.evaluate(() => Array.prototype.map.call(document.querySelectorAll('.m2-cx button'), b => b.textContent.trim())); };
  var pick = w => page.evaluate(w => { var x = Array.prototype.find.call(document.querySelectorAll('.m2-cx button'), b => b.textContent.trim().indexOf(w) === 0); if (x) x.click(); return !!x; }, w);
  var vr = await page.evaluate(() => { var r = document.getElementById('m2-view').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; });
  var spot = [vr[0] + vr[2] * 0.78, vr[1] + vr[3] * 0.82], empty = [vr[0] + vr[2] * 0.6, vr[1] + vr[3] * 0.92];
  // a node copied first: a text selected afterwards must not paste it
  var node = await page.evaluate(() => { var e = document.querySelector('#m2-img [data-n]'), r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  await page.mouse.click(node[0], node[1]); await page.waitForTimeout(300); await page.keyboard.press(MOD + '+c'); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await page.mouse.click(spot[0], spot[1], { button: 'right' }); await page.waitForTimeout(400); await page.locator('.m2-cx').getByText('Add text', { exact: true }).click(); await page.waitForTimeout(400);
  await page.keyboard.type('Pyruvate'); await page.keyboard.press('Enter'); await page.keyboard.type('to acetyl-CoA'); await page.keyboard.press('Escape'); await page.waitForTimeout(1500);
  await page.fill('#m2-ed-ftsize', '16'); await page.press('#m2-ed-ftsize', 'Enter'); await page.waitForTimeout(1200);
  await page.fill('#m2-ed-ftcol', '#2266aa'); await page.press('#m2-ed-ftcol', 'Enter'); await page.waitForTimeout(1500);
  var T0 = await texts(), t0 = await text(), ft = T0[T0.length - 1], G = await ghost();
  ok('a text made and selected', ft && /Pyruvate\nto acetyl-CoA/.test(ft.notes) && ft.size === 16 && ft.paint === 'ff2266aa' && !!G, JSON.stringify(ft));
  var L = await menu(G); await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  ok('its right click: Cut and Copy with their keys, then Edit text, Fit box to text, Select all of this kind, Delete', /^Cut(⌘|Ctrl\+)X,Copy(⌘|Ctrl\+)C,Edit text,Fit box to text,Select all of this kind,Delete/.test(L.filter(t => t.indexOf('Save changes') !== 0).join()), L.join(' / '));
  G = await ghost(); if (!G) { await page.mouse.click(spot[0] + 5, spot[1] + 5); await page.waitForTimeout(300); }
  await page.keyboard.press(MOD + '+c'); await page.keyboard.press(MOD + '+v'); await page.waitForTimeout(1800);
  var T1 = await texts(), t1 = await text(), nw = T1[T1.length - 1];
  ok('Cmd+C, Cmd+V: one more text, no node pasted', T1.length === T0.length + 1 && (t1.match(/<celldesigner:speciesAlias /g) || []).length === (t0.match(/<celldesigner:speciesAlias /g) || []).length, T0.length + ' -> ' + T1.length);
  ok('the same words, size, colour and size of box', nw && nw.notes === ft.notes && nw.size === 16 && nw.paint === 'ff2266aa' && nw.box[2] === ft.box[2] && nw.box[3] === ft.box[3], JSON.stringify(nw));
  ok('one grid step right and down (the same step both ways)', nw && nw.box[0] - ft.box[0] > 1 && Math.abs((nw.box[0] - ft.box[0]) - (nw.box[1] - ft.box[1])) < 0.01, JSON.stringify([ft.box, nw && nw.box]));
  var rows = await page.evaluate(() => { var tab = document.querySelector('.m2-ed-pft'); return !!document.querySelector('#m2-view .m2-ed-ghost') && tab && !tab.hidden && document.getElementById('m2-ed-fttext').value; });
  ok('the pasted text selected, its rows shown', rows === 'Pyruvate\nto acetyl-CoA', String(rows));
  await page.keyboard.press(MOD + '+z'); await page.waitForTimeout(1500);
  ok('Cmd+Z takes the paste back byte for byte', (await text()) === t0);
  await page.keyboard.press(MOD + '+Shift+z'); await page.waitForTimeout(1500);
  ok('Cmd+Shift+Z puts it again', (await text()) === t1);
  await page.keyboard.press(MOD + '+z'); await page.waitForTimeout(1500);
  await page.keyboard.press('Escape'); await page.mouse.click(spot[0] + 5, spot[1] + 5); await page.waitForTimeout(400);
  await page.keyboard.press(MOD + '+x'); await page.waitForTimeout(1500);
  var TC = await texts();
  ok('Cmd+X removes that text, no other', TC.length === T0.length - 1 && !TC.some(q => q.notes === ft.notes && q.box.every((v, k) => Math.abs(v - ft.box[k]) < 0.01)) && T0.filter(q => q !== ft).every(q => TC.some(r => r.notes === q.notes)));
  await page.keyboard.press(MOD + '+v'); await page.waitForTimeout(1500);
  var T2 = await texts(), back = T2[T2.length - 1];
  ok('Cmd+V after the cut puts it where it was', T2.length === T0.length && back.notes === ft.notes && back.box.every((v, k) => Math.abs(v - ft.box[k]) < 0.01), JSON.stringify(back && back.box));
  await page.keyboard.press(MOD + '+z'); await page.waitForTimeout(1300); await page.keyboard.press(MOD + '+z'); await page.waitForTimeout(1500);
  ok('two undos: the map as before the cut', (await text()) === t0);
  // the menu's Copy, then Paste on empty space
  await page.keyboard.press('Escape'); await page.mouse.click(spot[0] + 5, spot[1] + 5); await page.waitForTimeout(400);
  G = await ghost(); await menu(G); ok('the right click’s Copy', await pick('Copy')); await page.waitForTimeout(300);
  await page.keyboard.press('Escape'); await page.mouse.click(empty[0], empty[1]); await page.waitForTimeout(300);
  L = await menu(empty); var did = await pick('Paste'); await page.waitForTimeout(1800);
  ok('Paste on empty map space pastes the text', did && (await texts()).length === T0.length + 1, L.join(' / '));
  await page.keyboard.press(MOD + '+z'); await page.waitForTimeout(1500);
  ok('undone', (await text()) === t0);
  // the text selected, then a node clicked: Cmd+C copies the node, never the text
  await page.keyboard.press('Escape'); await page.mouse.click(spot[0] + 5, spot[1] + 5); await page.waitForTimeout(400);
  await page.mouse.click(node[0], node[1]); await page.waitForTimeout(400);
  await page.keyboard.press(MOD + '+c'); await page.keyboard.press(MOD + '+v'); await page.waitForTimeout(1800);
  var t3 = await text();
  ok('a node clicked after the text: Cmd+C, Cmd+V paste the node, no text', (await texts()).length === T0.length && (t3.match(/<celldesigner:speciesAlias /g) || []).length > (t0.match(/<celldesigner:speciesAlias /g) || []).length);
  await page.keyboard.press(MOD + '+z'); await page.waitForTimeout(1500);
  console.log(bad ? bad + ' WRONG' : 'all ok'); await b.close(); process.exit(bad ? 1 : 0);
})();
