// Tags and submap terminals in the editor (create.js makeEntity, termsFix; core.js terminals, fixMoved; sbgn_edit way,
// terminal), on Testing Glycolysis SBGN-ML, the palette's CellDesigner compatible unticked: the palette's Tag and its
// mark of the old SBGN extended name gone; a submap made, a tag dropped on its right border becoming its terminal pointing right, one on its
// bottom border pointing down; a free tag made, turned up in Properties (Orientation), the terminal's Orientation greyed;
// the right terminal dragged down and out: it slides along the right side; dragged across to the left: it turns left;
// the submap dragged: its terminals go with it; the submap resized wider: the right terminal stays on its right side; a
// line from an entity to the free tag: an equivalence arc from the entity; one undo per step; CellDesigner compatible
// ticked: no Tag in the palette. Read from the SBGN-ML text the editor would save. Nothing is saved (no token). No
// script error.
//   node tests/tags-live.js [address] [viewer folder: its editor and renderers served in place of the page's]
var mapAddr = require('./lib/map-id.js');
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var url = process.argv[2] || 'https://viewer-source.github.io/#test-glycolysis-sbgn', local = process.argv[3];
(async function () {
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [], bad = 0;
  if (local) {
    var ed = require('./editor-now.js')(local);
    await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
    await page.route('**/renderers/converter/*.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'renderers/converter', new URL(r.request().url()).pathname.split('/').pop()), 'utf8') }); });
    await page.route('**/renderers/yrender/yrender.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'renderers/yrender/yrender.js'), 'utf8') }); });
  }
  page.on('pageerror', function (e) { errs.push(e.message); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var now = function () { return page.evaluate(function () { return window.m2EditNow().text; }); };
  var ids = function () { return page.$$eval('#m2-img [data-n]', function (l) { return l.map(function (x) { return x.getAttribute('data-n'); }); }); };
  var rect = function (id) { return page.$eval('#m2-img [data-n="' + id + '"]', function (g) { var r = g.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }); };
  var glyph = function (t, id) {   // [class, orientation, its parent's id, bbox x y w h] in the SBGN-ML text
    var m = new RegExp('<glyph [^>]*id="' + id + '"[^>]*>').exec(t);
    if (!m) return null;
    var tag = m[0], at = m.index, cls = /class="([^"]*)"/.exec(tag)[1], or = (/orientation="([^"]*)"/.exec(tag) || [])[1];
    var bb = /<bbox x="([^"]*)" y="([^"]*)" w="([^"]*)" h="([^"]*)"/.exec(t.slice(at)), up = null, depth = 0, re = /<(\/?)glyph\b[^>]*?(\/?)>/g, k;
    var head = t.slice(0, at), opens = [];
    while ((k = re.exec(head))) { if (k[1]) opens.pop(); else if (!k[2]) opens.push((/id="([^"]*)"/.exec(k[0]) || [])[1]); }
    up = opens.length ? opens[opens.length - 1] : null;
    return { cls: cls, way: or, up: up, box: bb ? bb.slice(1).map(Number) : null };
  };
  var make = async function (kind, x, y) {
    var b4 = await ids();
    await page.click('#m2-editwin button[data-make="' + kind + '"]'); await page.mouse.click(x, y); await page.waitForTimeout(1200);
    return (await ids()).filter(function (z) { return b4.indexOf(z) < 0; })[0];
  };
  var drag = async function (from, to) {
    await page.mouse.move(from[0], from[1]); await page.mouse.down(); await page.mouse.move(from[0] + 6, from[1] + 6, { steps: 3 });
    await page.mouse.move(to[0], to[1], { steps: 10 }); await page.waitForTimeout(150); await page.mouse.up(); await page.waitForTimeout(1500);
  };
  var undo = async function () { await page.keyboard.press('Control+z'); await page.waitForTimeout(1500); };
  await page.goto(await mapAddr.url(url), { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.setItem('atlas-edit-level', 'full'); localStorage.setItem('atlas-drag-moves', 'off'); });
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 });
  await page.click('.m2-ri[data-win="edit"]');
  await page.waitForSelector('#m2-editwin button[data-make="submap"]', { state: 'visible', timeout: 30000 }); await page.waitForTimeout(2000);
  ok('the palette offers Tag', await page.isVisible('#m2-editwin button[data-make="tag"]'));
  ok('no SBGN extended mark in the palette', !(await page.$('#m2-editwin .m2-ed-pext')));
  // a submap in empty room at the bottom right
  var sm = await make('submap', 1150, 760); await page.keyboard.press('Escape');
  ok('a submap made', !!sm, errs.join(" / "));
  var S = await rect(sm);   // made larger, as submaps on maps are (a tag is 48 by 32)
  await page.mouse.click(S[0] + S[2] / 2, S[1] + S[3] / 2); await page.waitForTimeout(500);
  await page.fill('#m2-ed-w', '240'); await page.press('#m2-ed-w', 'Enter'); await page.waitForTimeout(1200);
  await page.fill('#m2-ed-h', '160'); await page.press('#m2-ed-h', 'Enter'); await page.waitForTimeout(1200);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  S = await rect(sm);
  // a tag on its right border: its terminal, pointing right
  var tr = await make('tag', S[0] + S[2] - 1, S[1] + S[3] / 2); await page.keyboard.press('Escape');
  var t1 = await now(), g = glyph(t1, tr);
  ok('a tag dropped on the right border is the submap’s terminal pointing left, into it', !!g && g.cls === 'terminal' && g.way === 'left' && g.up === sm, JSON.stringify(g));
  var gs = glyph(t1, sm);
  ok('the terminal sits inside the submap on its right side', !!g && Math.abs(g.box[0] + g.box[2] - gs.box[0] - gs.box[2]) < 0.01, JSON.stringify([g && g.box, gs.box]));
  var tb = await make('tag', S[0] + S[2] / 2, S[1] + S[3] - 1); await page.keyboard.press('Escape');
  g = glyph(await now(), tb);
  ok('one dropped on the bottom border points up, into it', !!g && g.cls === 'terminal' && g.way === 'up' && g.box[3] > g.box[2], JSON.stringify(g));
  // a free tag, turned up in Properties
  var tf = await make('tag', 1250, 180); await page.keyboard.press('Escape');
  g = glyph(await now(), tf);
  ok('a tag dropped on the map is a free tag pointing right', !!g && g.cls === 'tag' && g.way === 'right' && !g.up, JSON.stringify(g));
  var F = await rect(tf); await page.mouse.click(F[0] + F[2] / 2, F[1] + F[3] / 2); await page.waitForTimeout(800);
  ok('Properties shows Orientation for a tag', await page.isVisible('#m2-ed-way'));
  ok('its Orientation can be set', !(await page.isDisabled('#m2-ed-way')));
  await page.selectOption('#m2-ed-way', 'up'); await page.waitForTimeout(1500);
  g = glyph(await now(), tf);
  ok('turned up from Properties, spinning (taller than wide)', !!g && g.way === 'up' && g.box[3] > g.box[2], JSON.stringify(g));
  await undo(); g = glyph(await now(), tf);
  ok('one undo turns it back', !!g && g.way === 'right', JSON.stringify(g));
  await page.keyboard.press('Escape');
  var R = await rect(tr); await page.mouse.click(R[0] + R[2] / 2, R[1] + R[3] / 2); await page.waitForTimeout(800);
  ok('a terminal’s Orientation is greyed (set by its side)', await page.isDisabled('#m2-ed-way'));
  // the right terminal dragged down and to the right: it slides along the right side
  var before = glyph(await now(), tr).box;
  await drag([R[0] + R[2] / 2, R[1] + R[3] / 2], [R[0] + R[2] / 2 + 30, R[1] + R[3] / 2 + 12]);
  g = glyph(await now(), tr); gs = glyph(await now(), sm);
  ok('dragged off, it slides along the right side (lower, still on it)', !!g && g.box[1] > before[1] + 5 && Math.abs(g.box[0] + g.box[2] - gs.box[0] - gs.box[2]) < 0.01 && g.way === 'left', JSON.stringify([before, g && g.box]));
  await undo(); g = glyph(await now(), tr);
  ok('one undo puts it back', !!g && JSON.stringify(g.box) === JSON.stringify(before), JSON.stringify(g && g.box));
  // dragged across to the left side: it turns left (undo kept it selected, core.js c654d627: a click would take it off)
  R = await rect(tr); S = await rect(sm);
  var marked = await page.$$eval('.m2-ed-handle', function (l) { return l.length; });
  ok('undone, the terminal still selected', marked > 0, String(marked));
  if (!marked) { await page.mouse.click(R[0] + R[2] / 2, R[1] + R[3] / 2); await page.waitForTimeout(500); }
  await page.mouse.move(R[0] + R[2] / 2, R[1] + R[3] / 2); await page.mouse.down(); await page.mouse.move(R[0] + R[2] / 2 - 6, R[1] + R[3] / 2 + 6, { steps: 3 });
  await page.mouse.move(S[0] + S[2] / 2, S[1] + S[3] / 2 - 10, { steps: 8 }); await page.waitForTimeout(150);   // held in the submap's middle
  var H = await rect(tr);
  ok('held in the submap\u2019s middle during the drag, it is drawn on the border', Math.abs(H[0] - S[0]) < 2 || Math.abs(H[0] + H[2] - S[0] - S[2]) < 2 || Math.abs(H[1] - S[1]) < 2 || Math.abs(H[1] + H[3] - S[1] - S[3]) < 2, JSON.stringify([H, S]));
  await page.mouse.move(S[0] + 4, R[1] + R[3] / 2, { steps: 8 }); await page.waitForTimeout(150);
  H = await rect(tr);
  ok('held near the left side, it is drawn there before the release', Math.abs(H[0] - S[0]) < 2 && Math.abs(H[2] - R[2]) < 2, JSON.stringify([H, S, R]));
  await page.mouse.up(); await page.waitForTimeout(1500);
  var H2 = await rect(tr);
  ok('released, it stays where it was drawn', Math.abs(H2[0] - H[0]) < 1.5 && Math.abs(H2[1] - H[1]) < 1.5 && Math.abs(H2[2] - H[2]) < 1.5 && Math.abs(H2[3] - H[3]) < 1.5, JSON.stringify([H, H2]));
  // held far out of the submap: still on its border; with Shift, free where the pointer is
  R = await rect(tr);
  await page.mouse.move(R[0] + R[2] / 2, R[1] + R[3] / 2); await page.mouse.down(); await page.mouse.move(R[0] + R[2] / 2 - 6, R[1] + R[3] / 2 - 6, { steps: 3 });
  await page.mouse.move(R[0] - 150, R[1] - 120, { steps: 8 }); await page.waitForTimeout(150);
  H = await rect(tr);
  ok('held far out of the submap, it stays on its border', H[0] >= S[0] - 2 && H[0] + H[2] <= S[0] + S[2] + 2 && H[1] >= S[1] - 2 && H[1] + H[3] <= S[1] + S[3] + 2, JSON.stringify([H, S]));
  await page.mouse.move(R[0] + R[2] / 2, R[1] + R[3] / 2, { steps: 8 }); await page.waitForTimeout(150); await page.mouse.up(); await page.waitForTimeout(1500);
  R = await rect(tr); if (!(await page.$$eval('.m2-ed-handle', function (l) { return l.length; }))) { await page.mouse.click(R[0] + R[2] / 2, R[1] + R[3] / 2); await page.waitForTimeout(500); }   // selected (a second click on what is selected lets it go)
  await page.keyboard.down('Shift'); await page.mouse.move(R[0] + R[2] / 2, R[1] + R[3] / 2); await page.mouse.down(); await page.mouse.move(R[0] + R[2] / 2 - 6, R[1] + R[3] / 2 - 6, { steps: 3 });
  await page.mouse.move(R[0] - 150, R[1] - 120, { steps: 8 }); await page.waitForTimeout(150);
  H = await rect(tr);
  ok('with Shift, it follows the pointer out of the submap', H[0] + H[2] < S[0] - 20, JSON.stringify([H, S]));
  await page.mouse.move(R[0] + R[2] / 2, R[1] + R[3] / 2, { steps: 8 }); await page.waitForTimeout(150); await page.mouse.up(); await page.keyboard.up('Shift'); await page.waitForTimeout(1500);
  g = glyph(await now(), tr); gs = glyph(await now(), sm);
  ok('dragged to the left side, it points right there, into the submap', !!g && g.way === 'right' && Math.abs(g.box[0] - gs.box[0]) < 0.01, JSON.stringify(g));
  // the submap dragged: its terminals go with it
  var T0 = await now(), a0 = glyph(T0, tr).box, b0 = glyph(T0, tb).box, s0 = glyph(T0, sm).box;
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  S = await rect(sm); var SP = [S[0] + S[2] * 0.6, S[1] + S[3] * 0.3]; await page.mouse.click(SP[0], SP[1]); await page.waitForTimeout(500);
  await drag(SP, [SP[0] - 80, SP[1] - 30]);
  var T1 = await now(), s1 = glyph(T1, sm).box, a1 = glyph(T1, tr).box, b1 = glyph(T1, tb).box, dx = s1[0] - s0[0], dy = s1[1] - s0[1];
  ok('the submap moved', Math.abs(dx) > 10, JSON.stringify([s0, s1]));
  ok('its terminals moved with it', Math.abs(a1[0] - a0[0] - dx) < 0.01 && Math.abs(a1[1] - a0[1] - dy) < 0.01 && Math.abs(b1[0] - b0[0] - dx) < 0.01 && Math.abs(b1[1] - b0[1] - dy) < 0.01, JSON.stringify([dx, dy, a0, a1, b0, b1]));
  // the submap made wider in Properties: the bottom terminal stays on the bottom side
  await page.fill('#m2-ed-w', String(Math.round(s1[2] + 80))); await page.press('#m2-ed-w', 'Enter'); await page.waitForTimeout(1500);
  var T2 = await now(), s2 = glyph(T2, sm).box, b2 = glyph(T2, tb).box, a2 = glyph(T2, tr).box;
  ok('the submap made wider', s2[2] > s1[2] + 70, JSON.stringify(s2));
  ok('its bottom terminal stays on the bottom side, its left one on the left', Math.abs(b2[1] + b2[3] - s2[1] - s2[3]) < 0.01 && Math.abs(a2[0] - s2[0]) < 0.01, JSON.stringify([s2, a2, b2]));
  await page.keyboard.press('Escape');
  // Orientation as quiet as the other fields: their font, no blue ring when focused, its choices in small letters
  F = await rect(tf); await page.mouse.click(F[0] + F[2] / 2, F[1] + F[3] / 2); await page.waitForTimeout(600);
  await page.focus('#m2-ed-way');
  var look = await page.evaluate(function () {
    var s = getComputedStyle(document.querySelector('#m2-ed-way')), w = getComputedStyle(document.querySelector('#m2-ed-w'));
    return { font: s.fontSize === w.fontSize, ring: s.outlineStyle === 'none' || parseFloat(s.outlineWidth) === 0, small: Array.from(document.querySelectorAll('#m2-ed-way option')).every(function (o) { return o.textContent === o.textContent.toLowerCase(); }) };
  });
  ok('Orientation in the fields\u2019 font, no ring, small letters', (local ? true : look.font && look.ring) && look.small, JSON.stringify(look));   // the page's styles are the live page's when the editor is served locally
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // a free tag dragged into a submap joins it; Shift with a drag takes it out again
  var tj = await make('tag', 1250, 120); await page.keyboard.press('Escape');
  var J = await rect(tj); S = await rect(sm);
  await page.mouse.click(J[0] + J[2] / 2, J[1] + J[3] / 2); await page.waitForTimeout(500);
  await page.mouse.move(J[0] + J[2] / 2, J[1] + J[3] / 2); await page.mouse.down(); await page.mouse.move(J[0] + J[2] / 2 + 6, J[1] + J[3] / 2 + 6, { steps: 3 });
  await page.mouse.move(S[0] + S[2] * 0.5, S[1] + S[3] * 0.25, { steps: 10 }); await page.waitForTimeout(150);
  H = await rect(tj);
  ok('held inside the submap during the drag, the free tag is drawn on its top side, pointing down', Math.abs(H[1] - S[1]) < 2 && H[3] > H[2], JSON.stringify([H, S]));
  await page.mouse.up(); await page.waitForTimeout(1500);
  var gj = glyph(await now(), tj), gs2 = glyph(await now(), sm);
  ok('a free tag dragged into a submap becomes its terminal on its top side, pointing down, into it', !!gj && gj.cls === 'terminal' && gj.up === sm && gj.way === 'down' && Math.abs(gj.box[1] - gs2.box[1]) < 0.01, JSON.stringify(gj));
  J = await rect(tj); await page.keyboard.down('Shift');
  await drag([J[0] + J[2] / 2, J[1] + J[3] / 2], [J[0] + J[2] / 2, J[1] - 120]);
  await page.keyboard.up('Shift');
  gj = glyph(await now(), tj);
  ok('Shift with a drag takes it out: a free tag again', !!gj && gj.cls === 'tag' && !gj.up, JSON.stringify(gj));
  await undo(); gj = glyph(await now(), tj);
  ok('one undo puts it back on the submap', !!gj && gj.cls === 'terminal' && gj.up === sm, JSON.stringify(gj));
  await page.keyboard.press('Escape');
  // a line from an entity of the map to the free tag: an equivalence arc from the entity
  var ent = await page.evaluate(function () { var t = window.m2EditNow().text, m = /<glyph [^>]*class="macromolecule"[^>]*id="([^"]*)"|<glyph [^>]*id="([^"]*)"[^>]*class="macromolecule"/.exec(t); return m ? m[1] || m[2] : null; });
  var E = await rect(ent); F = await rect(tf);
  await page.click('#m2-editwin button[data-make="consumption"]');
  await page.mouse.move(E[0] + E[2] / 2, E[1] + E[3] / 2); await page.mouse.down(); await page.mouse.move(E[0] + E[2] / 2 + 8, E[1] + E[3] / 2 + 20, { steps: 4 });
  await page.mouse.move(F[0] + F[2] / 2, F[1] + F[3] / 2, { steps: 12 }); await page.waitForTimeout(150); await page.mouse.up(); await page.waitForTimeout(1500);
  var T3 = await now(), arc = new RegExp('<arc [^>]*class="equivalence arc"[^>]*source="' + ent + '"[^>]*target="' + tf + '"').test(T3) || new RegExp('<arc [^>]*source="' + ent + '"[^>]*target="' + tf + '"[^>]*class="equivalence arc"').test(T3);
  ok('a line from an entity to the tag is an equivalence arc from the entity', arc, (T3.match(/<arc [^>]*class="equivalence arc"[^>]*>/g) || []).slice(-2).join(' '));
  var gt = glyph(T3, tf), ge = glyph(T3, ent), dxe = ge.box[0] + ge.box[2] / 2 - gt.box[0] - gt.box[2] / 2, dye = ge.box[1] + ge.box[3] / 2 - gt.box[1] - gt.box[3] / 2;
  var want = Math.abs(dxe) >= Math.abs(dye) ? (dxe >= 0 ? 'right' : 'left') : (dye >= 0 ? 'down' : 'up');
  ok('the tag turned to face its line\u2019s entity', gt.way === want, JSON.stringify([gt, want]));
  var endAt = await page.evaluate(function (q) { var t = window.m2EditNow().text, m = new RegExp('<arc [^>]*target="' + q + '"[\\s\\S]*?<end x="([^"]*)" y="([^"]*)"').exec(t); return m ? [+m[1], +m[2]] : null; }, tf);
  var tipP = { right: [gt.box[0] + gt.box[2], gt.box[1] + gt.box[3] / 2], left: [gt.box[0], gt.box[1] + gt.box[3] / 2], down: [gt.box[0] + gt.box[2] / 2, gt.box[1] + gt.box[3]], up: [gt.box[0] + gt.box[2] / 2, gt.box[1]] }[gt.way];
  ok('its line ends at the tag\u2019s point', !!endAt && Math.hypot(endAt[0] - tipP[0], endAt[1] - tipP[1]) < 1, JSON.stringify([endAt, tipP]));
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
  // a second line to the free tag refused (one port)
  var nArcs = (T3.match(/<arc /g) || []).length; E = await rect(ent); F = await rect(tf);
  await page.click('#m2-editwin button[data-make="consumption"]');
  await page.mouse.move(E[0] + E[2] / 2, E[1] + E[3] / 2); await page.mouse.down(); await page.mouse.move(E[0] + E[2] / 2 + 8, E[1] + E[3] / 2 + 20, { steps: 4 });
  await page.mouse.move(F[0] + F[2] / 2, F[1] + F[3] / 2, { steps: 12 }); await page.waitForTimeout(150); await page.mouse.up(); await page.waitForTimeout(1500);
  ok('a second line to a free tag refused', ((await now()).match(/<arc /g) || []).length === nArcs);
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
  // a line from an entity outside the submap to a terminal: it meets the terminal's flat back, on the border
  E = await rect(ent); R = await rect(tr);
  await page.click('#m2-editwin button[data-make="consumption"]');
  await page.mouse.move(E[0] + E[2] / 2, E[1] + E[3] / 2); await page.mouse.down(); await page.mouse.move(E[0] + E[2] / 2 + 8, E[1] + E[3] / 2 + 20, { steps: 4 });
  await page.mouse.move(R[0] + R[2] / 2, R[1] + R[3] / 2, { steps: 12 }); await page.waitForTimeout(150); await page.mouse.up(); await page.waitForTimeout(1500);
  var T4 = await now(), gr = glyph(T4, tr), em = new RegExp('<arc [^>]*target="' + tr + '"[\\s\\S]*?<end x="([^"]*)" y="([^"]*)"').exec(T4);
  var backP = { left: [gr.box[0] + gr.box[2], gr.box[1] + gr.box[3] / 2], right: [gr.box[0], gr.box[1] + gr.box[3] / 2], up: [gr.box[0] + gr.box[2] / 2, gr.box[1] + gr.box[3]], down: [gr.box[0] + gr.box[2] / 2, gr.box[1]] }[gr.way];
  ok('a line from outside meets the terminal\u2019s back', !!em && Math.hypot(+em[1] - backP[0], +em[2] - backP[1]) < 1, JSON.stringify([em && [em[1], em[2]], backP, gr]));
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
  // Settings' limit CellDesigner compatible on a map that holds tags: not in force here, Tag still offered; the map's own
  // CellDesigner compatible ticked: no Tag
  await page.evaluate(function () { localStorage.setItem('atlas-work-within', 'cdc'); });
  await page.click('.m2-ri[data-win="edit"]'); await page.waitForTimeout(300); await page.click('.m2-ri[data-win="edit"]'); await page.waitForTimeout(1500);
  ok('Settings\u2019 CellDesigner compatible, the map holding tags: Tag still in the palette', await page.isVisible('#m2-editwin button[data-make="tag"]'));
  await page.evaluate(function () { localStorage.removeItem('atlas-work-within'); });   // read again as the editor opens: Settings' limit held the tick till then
  await page.click('.m2-ri[data-win="edit"]'); await page.waitForTimeout(300); await page.click('.m2-ri[data-win="edit"]'); await page.waitForTimeout(1500);
  await page.evaluate(function () { var c = document.querySelector('#m2-editwin .m2-ed-pcdc input'); if (c && !c.checked) c.click(); });
  await page.waitForTimeout(1200);
  ok('the map\u2019s own CellDesigner compatible ticked: no Tag in the palette', !(await page.isVisible('#m2-editwin button[data-make="tag"]')));
  ok('the map holds what was made (tags kept)', /class="terminal"/.test(await now()) && !/undefined/.test(await now()));
  ok('no script error', errs.length === 0, errs.join(' | '));
  await page.evaluate(function () { localStorage.removeItem('atlas-work-within'); });
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok'); process.exit(bad ? 1 : 0);
})();
