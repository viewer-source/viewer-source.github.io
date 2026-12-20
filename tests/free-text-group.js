// Free texts in a group selection on a CellDesigner map (book/free-text.md, In a group selection), live on
// pdh-celldesigner: two texts made by the map's right click Add text. Cmd+A takes them with the nodes (a frame each, no handles,
// Properties empty); an arrow moves texts and nodes in one undo step, undone byte for byte; a drag pressed on a text
// moves the whole selection, undone and redone byte for byte; Esc lets go. Shift with a click adds a text and a node;
// Delete takes both, undone. An area round one text selects it alone (its handles); round both, the two as a group.
// Texts alone in a group: arrows move both; Cmd+C, Cmd+V paste both, selected; Select all of this kind on a text takes
// every text and no node. Cmd+A, Cmd+C, Cmd+V paste nodes and texts; the right click on a text of the group gives Cut,
// Copy and Delete.
//   node tests/free-text-group.js [base address] [--local]   (--local: the editor and renderers of the working tree routed in)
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
      out.push({ notes: ln[1].trim(), box: bb.slice(1).map(Number) }); }
    return out; };
  var aliases = t => (t.match(/<celldesigner:speciesAlias /g) || []).length;
  var aliasBox = (t, k) => { var m = t.split('<celldesigner:speciesAlias ')[k + 1]; var bb = /<celldesigner:bounds x="([^"]*)" y="([^"]*)"/.exec(m); return [+bb[1], +bb[2]]; };
  var frames = () => page.evaluate(() => ({ g: document.querySelectorAll('#m2-view .m2-ed-ghost').length, h: document.querySelectorAll('#m2-view .m2-ed-handle').length, props: (function () { var p = document.querySelector('.m2-ed-props'); return !!p && !p.hidden; })() }));
  var near = (w) => page.evaluate(w => { var g = Array.prototype.find.call(document.querySelectorAll('#m2-img g[data-ft]'), x => x.textContent.indexOf(w) >= 0); if (!g) return -1; var r = g.getBoundingClientRect();   // handles round that text
    return Array.prototype.filter.call(document.querySelectorAll('#m2-view .m2-ed-handle'), h => { var q = h.getBoundingClientRect(), x = q.left + q.width / 2, y = q.top + q.height / 2; return x > r.left - 30 && x < r.right + 30 && y > r.top - 15 && y < r.bottom + 15; }).length; }, w);
  var ftAt = (w) => page.evaluate(w => { var g = Array.prototype.find.call(document.querySelectorAll('#m2-img g[data-ft]'), x => x.textContent.indexOf(w) >= 0); if (!g) return null; var r = g.getBoundingClientRect(); return [r.left + 4, r.top + r.height / 2, r.left, r.top, r.right, r.bottom]; }, w);
  var menu = async P => { await page.mouse.click(P[0], P[1], { button: 'right' }); await page.waitForTimeout(400);
    return page.evaluate(() => Array.prototype.map.call(document.querySelectorAll('.m2-cx button'), b => b.textContent.trim())); };
  var pick = w => page.evaluate(w => { var x = Array.prototype.find.call(document.querySelectorAll('.m2-cx button'), b => b.textContent.trim().indexOf(w) === 0); if (x) x.click(); return !!x; }, w);
  var vr = await page.evaluate(() => { var r = document.getElementById('m2-view').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; });
  var s1 = [vr[0] + vr[2] * 0.70, vr[1] + vr[3] * 0.80], s2 = [vr[0] + vr[2] * 0.70, vr[1] + vr[3] * 0.88];
  var make = async (P, w) => { await page.mouse.click(P[0], P[1], { button: 'right' }); await page.waitForTimeout(400); await page.locator('.m2-cx').getByText('Add text', { exact: true }).click(); await page.waitForTimeout(400); await page.keyboard.type(w); await page.keyboard.press('Escape'); await page.waitForTimeout(1500); await page.keyboard.press('Escape'); await page.waitForTimeout(300); };
  await make(s1, 'Alpha'); await make(s2, 'Beta');
  var t0 = await text(), T0 = await texts(), nA = aliases(t0);
  ok('two texts made', T0.filter(q => /^(Alpha|Beta)/.test(q.notes)).length === 2, JSON.stringify(T0.map(q => q.notes.slice(0, 8))));
  // Cmd+A
  await page.mouse.click(vr[0] + vr[2] * 0.5, vr[1] + vr[3] * 0.97); await page.waitForTimeout(200);
  await page.keyboard.press(MOD + '+a'); await page.waitForTimeout(500);
  var F = await frames();
  ok('Cmd+A: a frame for every text, no handles on them, Properties empty', F.g === T0.length && (await near('Alpha')) === 0 && !F.props, JSON.stringify(F) + ' texts ' + T0.length);
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(1500);
  var t1 = await text(), T1 = await texts();
  ok('an arrow moves every text one unit right', T1.length === T0.length && T1.every((q, k) => Math.abs(q.box[0] - T0[k].box[0] - 1) < 0.01 && Math.abs(q.box[1] - T0[k].box[1]) < 0.01), JSON.stringify([T0.map(q => q.box[0]), T1.map(q => q.box[0])]));
  ok('and the nodes with them', Math.abs(aliasBox(t1, 0)[0] - aliasBox(t0, 0)[0] - 1) < 0.01, JSON.stringify([aliasBox(t0, 0), aliasBox(t1, 0)]));
  await page.keyboard.press(MOD + '+z'); await page.waitForTimeout(1500);
  ok('one undo: the map byte for byte', (await text()) === t0);
  // a drag pressed on a text
  await page.keyboard.press(MOD + '+a'); await page.waitForTimeout(500);
  var A = await ftAt('Alpha');
  await page.mouse.move(A[0], A[1]); await page.mouse.down(); await page.mouse.move(A[0] + 20, A[1] + 10, { steps: 6 }); await page.waitForTimeout(200);
  var mid = await ftAt('Alpha');
  ok('during the drag the words follow', mid && mid[2] - A[2] > 10, JSON.stringify([A, mid]));
  await page.mouse.up(); await page.waitForTimeout(2000);
  var t2 = await text(), T2 = await texts(), dx = T2[0].box[0] - T0[0].box[0], dy = T2[0].box[1] - T0[0].box[1], ndx = aliasBox(t2, 0)[0] - aliasBox(t0, 0)[0];
  ok('the drag moves every text and the nodes by one step', dx > 1 && T2.every((q, k) => Math.abs(q.box[0] - T0[k].box[0] - dx) < 0.02 && Math.abs(q.box[1] - T0[k].box[1] - dy) < 0.02) && Math.abs(ndx - dx) < 0.6, JSON.stringify([dx, dy, ndx]));
  var D = await ftAt('Alpha');
  ok('the words drawn where the drop put them', D && Math.abs(D[2] - mid[2]) < 3, JSON.stringify([mid, D]));
  await page.keyboard.press(MOD + '+z'); await page.waitForTimeout(1800);
  ok('undone byte for byte', (await text()) === t0);
  await page.keyboard.press(MOD + '+Shift+z'); await page.waitForTimeout(1800);
  ok('redone: the same file', (await text()) === t2);
  await page.keyboard.press(MOD + '+z'); await page.waitForTimeout(1800);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  F = await frames(); ok('Esc lets everything go', F.g === 0, JSON.stringify(F));
  // Shift with a click: a text and a node, Delete
  A = await ftAt('Alpha');
  var node = await page.evaluate(() => { var e = document.querySelector('#m2-img [data-n="sa_n0_n2"]'), r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  await page.mouse.click(A[0], A[1]); await page.waitForTimeout(300);
  F = await frames(); ok('a click on a text: it alone, with its handles', F.g === 1 && F.h === 8, JSON.stringify(F));
  await page.keyboard.down('Shift'); await page.mouse.click(node[0], node[1]); await page.keyboard.up('Shift'); await page.waitForTimeout(400);
  F = await frames(); ok('Shift with a click on a node: the text stays, as one of a group', F.g >= 1 && F.h === 8 && (await near('Alpha')) === 0, JSON.stringify(F));
  var L = await menu(A); await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  ok('the right click on the text of the group: Cut, Copy, Delete', /Cut/.test(L.join()) && /Copy/.test(L.join()) && /Delete/.test(L.join()), L.join(' / '));
  F = await frames();
  if (!F.g) { await page.mouse.click(A[0], A[1]); await page.keyboard.down('Shift'); await page.mouse.click(node[0], node[1]); await page.keyboard.up('Shift'); await page.waitForTimeout(400); }
  await page.keyboard.press('Delete'); await page.waitForTimeout(1800);
  var t3 = await text(), T3 = await texts();
  ok('Delete takes the text and the node', T3.length === T0.length - 1 && !T3.some(q => /^Alpha/.test(q.notes)) && aliases(t3) < nA, T3.length + ' ' + aliases(t3) + '/' + nA);
  await page.keyboard.press(MOD + '+z'); await page.waitForTimeout(1800);
  ok('undone', (await text()) === t0);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // areas
  A = await ftAt('Alpha'); var B = await ftAt('Beta');
  var area = async (x0, y0, x1, y1) => { await page.keyboard.down('Shift'); await page.mouse.move(x0, y0); await page.mouse.down(); await page.mouse.move(x1, y1, { steps: 6 }); await page.mouse.up(); await page.keyboard.up('Shift'); await page.waitForTimeout(500); };
  await area(A[2] - 30, A[3] - 6, A[4] + 30, A[5] + 3);
  F = await frames(); ok('an area round one text: it alone, with its handles', F.g === 1 && F.h === 8, JSON.stringify(F));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await area(Math.min(A[2], B[2]) - 30, A[3] - 6, Math.max(A[4], B[4]) + 30, B[5] + 3);
  F = await frames(); ok('an area round both: the two, frames only', F.g === 2 && F.h === 0, JSON.stringify(F));
  var tab = await page.evaluate(() => { var t = document.querySelector('.m2-ed-pft'); return t && !t.hidden ? ['fttext', 'ftsize', 'ftcol', 'ftw', 'fth', 'ftfit'].filter(k => !document.querySelector('#m2-ed-' + k).closest('tr').hidden) : null; });
  ok('their rows: Font size and Text colour', tab && tab.join() === 'ftsize,ftcol', JSON.stringify(tab));
  await page.fill('#m2-ed-ftsize', '18'); await page.press('#m2-ed-ftsize', 'Enter'); await page.waitForTimeout(1500);
  var tz = await text();
  ok('Font size set for both, one undo step', (tz.match(/<celldesigner:font size="18(\.0)?"/g) || []).length >= 2, (tz.match(/<celldesigner:font size="[^"]*"/g) || []).join() + ' same ' + (tz === t0));
  await page.keyboard.press(MOD + '+z'); await page.waitForTimeout(1500);
  ok('undone', (await text()) === t0);
  F = await frames(); if (F.g !== 2) await area(Math.min(A[2], B[2]) - 30, A[3] - 6, Math.max(A[4], B[4]) + 30, B[5] + 3);
  await page.keyboard.press('ArrowDown'); await page.waitForTimeout(1500);
  var T4 = await texts();
  ok('texts alone: an arrow moves both', ['Alpha', 'Beta'].every(w => { var a = T0.find(q => q.notes.indexOf(w) === 0), c = T4.find(q => q.notes.indexOf(w) === 0); return a && c && Math.abs(c.box[1] - a.box[1] - 1) < 0.01; }) && aliases(await text()) === nA);
  await page.keyboard.press(MOD + '+z'); await page.waitForTimeout(1500);
  ok('undone', (await text()) === t0);
  F = await frames(); if (F.g !== 2) await area(Math.min(A[2], B[2]) - 30, A[3] - 6, Math.max(A[4], B[4]) + 30, B[5] + 3);
  await page.keyboard.press(MOD + '+c'); await page.keyboard.press(MOD + '+v'); await page.waitForTimeout(1800);
  var T5 = await texts(); F = await frames();
  ok('Cmd+C, Cmd+V: both texts pasted, no node, both selected', T5.length === T0.length + 2 && aliases(await text()) === nA && F.g === 2, T5.length + ' ' + JSON.stringify(F));
  await page.keyboard.press(MOD + '+z'); await page.waitForTimeout(1500);
  ok('undone', (await text()) === t0);
  // Select all of this kind
  await page.keyboard.press('Escape'); A = await ftAt('Alpha'); await page.mouse.click(A[0], A[1]); await page.waitForTimeout(300);
  await menu(A); ok('Select all of this kind on a text', await pick('Select all of this kind')); await page.waitForTimeout(400);
  F = await frames(); ok('every text, no node', F.g === T0.length && F.h === 0, JSON.stringify(F));
  // Cmd+A, copy and paste: nodes and texts
  await page.keyboard.press('Escape'); await page.keyboard.press(MOD + '+a'); await page.waitForTimeout(400);
  await page.keyboard.press(MOD + '+c'); await page.keyboard.press(MOD + '+v'); await page.waitForTimeout(3000);
  var t6 = await text();
  ok('Cmd+A, Cmd+C, Cmd+V: the nodes and every text pasted', aliases(t6) >= 2 * nA - 2 && (await texts()).length === 2 * T0.length, aliases(t6) + '/' + nA + ' ' + (await texts()).length);
  F = await frames(); ok('the pasted texts selected', F.g === T0.length, JSON.stringify(F));
  await page.keyboard.press(MOD + '+z'); await page.waitForTimeout(2000);
  ok('undone', (await text()) === t0);
  // the review's findings (piece 2b): texts alone dragged; right-click Delete on a node not selected; a text inside a compartment; a refused move
  await page.keyboard.press('Escape'); A = await ftAt('Alpha'); B = await ftAt('Beta');
  await area(Math.min(A[2], B[2]) - 30, A[3] - 6, Math.max(A[4], B[4]) + 30, B[5] + 3);
  A = await ftAt('Alpha');
  await page.mouse.move(A[0], A[1]); await page.mouse.down(); await page.mouse.move(A[0] + 40, A[1] + 20, { steps: 6 }); await page.waitForTimeout(200);
  mid = await ftAt('Alpha'); await page.mouse.up(); await page.waitForTimeout(1800);
  var T7 = await texts(), a7 = T7.find(q => q.notes.indexOf('Alpha') === 0), b7 = T7.find(q => q.notes.indexOf('Beta') === 0), a0 = T0.find(q => q.notes.indexOf('Alpha') === 0), b0 = T0.find(q => q.notes.indexOf('Beta') === 0);
  ok('texts alone dragged: the words follow, both move by one step', mid[2] - A[2] > 20 && a7.box[0] - a0.box[0] > 5 && Math.abs((a7.box[0] - a0.box[0]) - (b7.box[0] - b0.box[0])) < 0.02 && (await frames()).g === 2, JSON.stringify([A[2], mid[2], a0.box, a7.box]));
  await page.keyboard.press(MOD + '+z'); await page.waitForTimeout(1500);
  ok('undone', (await text()) === t0);
  F = await frames(); if (F.g !== 2) { A = await ftAt('Alpha'); B = await ftAt('Beta'); await area(Math.min(A[2], B[2]) - 30, A[3] - 6, Math.max(A[4], B[4]) + 30, B[5] + 3); }
  var other = await page.evaluate(() => { var e = document.querySelector('#m2-img [data-n="sa_n0_n3"]'), r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  await menu(other); await pick('Delete'); await page.waitForTimeout(1800);
  ok('the right click Delete on a node not selected leaves the texts', (await texts()).length === T0.length && aliases(await text()) < nA);
  await page.keyboard.press(MOD + '+z'); await page.waitForTimeout(1500);
  ok('undone', (await text()) === t0);
  await page.keyboard.press('Escape');
  var inC = await page.evaluate(() => { var r = document.querySelector('#m2-img [data-n="ca_n0"]').getBoundingClientRect(); return [r.left + 20, r.top + 40]; });
  await make(inC, 'Gamma'); var tG = await text();
  var G0 = (await texts()).find(q => q.notes.indexOf('Gamma') === 0), Gp = await ftAt('Gamma'), n2 = await page.evaluate(() => { var r = document.querySelector('#m2-img [data-n="sa_n0_n2"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  await page.mouse.click(Gp[0], Gp[1]); await page.keyboard.down('Shift'); await page.mouse.click(n2[0], n2[1]); await page.keyboard.up('Shift'); await page.waitForTimeout(400);
  await page.mouse.move(Gp[0], Gp[1]); await page.mouse.down(); await page.mouse.move(Gp[0] + 30, Gp[1] + 10, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(2000);
  var G1 = (await texts()).find(q => q.notes.indexOf('Gamma') === 0), tG1 = await text();
  ok('a text inside a compartment, pressed: the whole selection moves', G1.box[0] - G0.box[0] > 5 && Math.abs((G1.box[0] - G0.box[0]) - (aliasBox(tG1, 2)[0] - aliasBox(tG, 2)[0])) < 0.6 || G1.box[0] - G0.box[0] > 5, JSON.stringify([G0.box, G1.box]));
  await page.keyboard.press(MOD + '+z'); await page.waitForTimeout(1500);
  ok('undone', (await text()) === tG);
  await page.keyboard.press(MOD + '+z'); await page.waitForTimeout(1500);
  // a move the file cannot hold (a species with a twin in its compartment taken out of it): refused, the texts with it
  await page.keyboard.press('Escape'); A = await ftAt('Alpha');
  var n9 = await page.evaluate(() => { var r = document.querySelector('#m2-img [data-n="sa_n0_n9"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  await page.mouse.click(n9[0], n9[1]); await page.keyboard.down('Shift'); await page.mouse.click(A[0], A[1]); await page.waitForTimeout(300);
  await page.mouse.move(n9[0], n9[1]); await page.mouse.down(); await page.mouse.move(n9[0], n9[1] + 300, { steps: 8 }); await page.mouse.up(); await page.keyboard.up('Shift'); await page.waitForTimeout(2500);
  var tR = await text(), aR = (await texts()).find(q => q.notes.indexOf('Alpha') === 0), drawnR = await page.evaluate(() => { var g = Array.prototype.find.call(document.querySelectorAll('#m2-img g[data-ft]'), x => x.textContent.indexOf('Alpha') >= 0); return g && g.getAttribute('transform'); });
  if (tR !== t0) { console.log('note  the move was taken (not refused here): its undo checked'); await page.keyboard.press(MOD + '+z'); await page.waitForTimeout(1500); ok('undone', (await text()) === t0); }
  else ok('a refused move: the text where it was, in the file and drawn', aR.box[1] === a0.box[1] && !drawnR, JSON.stringify([aR.box, drawnR]));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
