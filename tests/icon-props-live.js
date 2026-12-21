// Properties of a state variable and of a unit of information, live, on Testing Glycolysis SBGN-ML in edit mode:
//   1. a click on a state variable selects it alone: Properties shows its own rows (Font size, Text colour, Width,
//      Height, Fill colour, Border colour, Border width) and Back to default, none of its glyph's, each starting from
//      what the icon has (sbgn_edit.iconPropsOf);
//   2. each row set (Enter): written into the file (the icon glyph's own bbox, its own render style), the icon kept
//      selected, one undo step each (Cmd+Z takes the last back, Shift+Cmd+Z puts it again);
//   3. limits: Border width 50 is 20, Font size 0 is 1, silently; a colour not a colour puts the field back; Esc in a
//      field puts it back, the icon still selected;
//   4. Back to default: the size a new one has on the map, the colours kept;
//   5. a unit of information: its rows too, its fill set and written;
//   6. the page opened again (no token): the icons as set, from this browser, the rows showing them;
//   7. a CellDesigner map: a residue selected shows no rows;
//   8. clones: the map's other PFKFB2 (n24, a copy of n23) gets each look set on n23's state variable and unit too, in
//      the same undo step (sbcreate.js iconTwins).
// Nothing is saved to GitHub (no token). No script error.
//   node tests/icon-props-live.js [base address] [--local]   (--local: the editor and renderers of the working tree routed into the page)
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..'), bad = 0;
var t0 = Date.now(), ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '') + '  (' + Math.round((Date.now() - t0) / 1000) + ' s)'); };
var MAP = 'test-glycolysis-sbgn', MM = 'n23', SVI = 'n23_sv0', UII = 'n23_ui0', SV2 = 'n24_sv0', UI2 = 'n24_ui0', CDMAP = 'test-glycolysis-celldesigner';
var ROWS = ['ifont', 'itcol', 'iw', 'ih', 'ifill', 'iline', 'iwidth'];
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage(), errs = [];
  page.on('pageerror', function (e) { errs.push(e.message || String(e.stack || e)); });
  page.on('dialog', function (d) { d.accept().catch(function () {}); });
  if (local) {
    var ed = require('./editor-now.js')(here);
    await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    await page.route(/\/renderers\/(converter|yrender)\/[a-z_]+\.js/, function (r) {
      var u = new URL(r.request().url()).pathname.split('/'), f = u.pop(), d = u.pop();
      r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(path.join(here, 'renderers', d, f), 'utf8') });
    });
  }
  var now = function () { return page.evaluate(function () { return window.m2EditNow().text; }); };
  var enter = async function (hash, btn) {   // the page opened anew, in edit mode
    await page.goto('about:blank'); await page.goto(await mapAddr.url(base + '#' + hash), { waitUntil: 'load' }); await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 });
    await settle(page, 1500);
    if (!(await page.$('#m2-editwin button[data-make]:visible'))) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForSelector('#m2-editwin button[data-make]', { state: 'visible', timeout: 60000 }); await settle(page, 2500);
  };
  var rect = function (id) { return page.$eval('#m2-img [data-n="' + id + '"]', function (g) { var r = g.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }).catch(function () { return null; }); };
  var bbox = function (t, id) {   // a glyph's own bbox in the file: [x, y, w, h], null if none
    var x = new (require('@xmldom/xmldom').DOMParser)().parseFromString(t, 'application/xml'), g = Array.prototype.filter.call(x.getElementsByTagName('glyph'), function (e) { return e.getAttribute('id') === id; })[0];
    var bb = g && Array.prototype.filter.call(g.childNodes, function (c) { return c.localName === 'bbox'; })[0];
    return bb ? ['x', 'y', 'w', 'h'].map(function (k) { return +bb.getAttribute(k); }) : null;
  };
  var screen = async function (t, id) {   // an icon's centre on the screen: the file's units to the screen's by two simple chemicals (no icons, no multimer's copy)
    var A = bbox(t, 'n7'), B = bbox(t, 'n8'), ra = await rect('n7'), rb = await rect('n8'), q = bbox(t, id);
    var k = (rb[1] + rb[3] / 2 - ra[1] - ra[3] / 2) / (B[1] + B[3] / 2 - A[1] - A[3] / 2);   // the two one above the other
    var ox = ra[0] + ra[2] / 2 - k * (A[0] + A[2] / 2), oy = ra[1] + ra[3] / 2 - k * (A[1] + A[3] / 2);
    return [ox + k * (q[0] + q[2] / 2), oy + k * (q[1] + q[3] / 2)];
  };
  var shown = function (sel) { return page.$eval(sel, function (x) { return !x.hidden && !x.closest('[hidden]') && x.getClientRects().length > 0; }).catch(function () { return false; }); };
  var vals = function () { return page.evaluate(function (ks) { var o = {}; ks.forEach(function (k) { var f = document.getElementById('m2-ed-' + k); o[k] = f ? f.value : null; }); return o; }, ROWS); };
  var sel = function () { return page.evaluate(function () { var s = window.m2EditState(); return s.map && s.map.svSel; }); };
  var type = async function (k, v) { await page.fill('#m2-ed-' + k, v); await page.press('#m2-ed-' + k, 'Enter'); await settle(page, 900); };
  var styled = function (t, id) { return (t.match(/<(?:\w+:)?style\b[\s\S]*?<\/(?:\w+:)?style>/g) || []).filter(function (s) { return new RegExp('idList="[^"]*\\b' + id + '\\b').test(s); }); };
  var colour = function (t, v) { var m = new RegExp('<(?:\\w+:)?colorDefinition id="([^"]+)" value="' + v + '(?:FF)?"', 'i').exec(t); return m ? m[1] : null; };
  var hasAttr = function (t, id, a, v) { var c = colour(t, v); return styled(t, id).some(function (s) { return new RegExp('\\b' + a + '="(' + v + '(FF)?' + (c ? '|' + c : '') + ')"', 'i').test(s); }); };
  var pick = async function (id) {   // a click on the icon, Escape first so nothing else is selected
    await page.keyboard.press('Escape'); await settle(page, 150);
    var P = await screen(await now(), id); await page.mouse.click(P[0], P[1]); await settle(page, 600);
  };
  var undo = async function () { await page.mouse.move(700, 450); await page.evaluate(function () { document.activeElement && document.activeElement.blur && document.activeElement.blur(); }); await page.keyboard.press('Control+z'); await settle(page, 1000); };
  var redo = async function () { await page.keyboard.press('Control+Shift+z'); await settle(page, 1000); };

  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.clear(); indexedDB.deleteDatabase('atlas-edit-drafts'); });
  await enter(MAP);
  var t1 = await now(), q0 = bbox(t1, SVI);
  ok('0. the map open in edit mode, its state variable and unit of information on ' + MM, !!q0 && !!bbox(t1, UII), JSON.stringify(q0));
  // 1. selected alone: its own rows
  await pick(SVI);
  var s1 = await sel();
  ok('1. a click on the state variable selects it alone', s1 && s1.id === MM, JSON.stringify(s1));
  ok('1. Properties shows its rows and Back to default', (await shown('.m2-ed-picon')) && (await shown('.m2-ed-pidef')));
  ok('1. none of its glyph\'s rows, no Set as default', !(await shown('.m2-ed-pnode')) && !(await shown('.m2-ed-pdef')) && !(await shown('.m2-ed-pedge')));
  var v1 = await vals();
  ok('1. its rows start from what it has: its size', Math.abs(+v1.iw - q0[2]) < 0.02 && Math.abs(+v1.ih - q0[3]) < 0.02, JSON.stringify(v1) + ' ' + JSON.stringify(q0));
  ok('1. colours as hex, sizes as numbers', ['ifill', 'iline', 'itcol'].every(function (k) { return /^#[0-9a-f]{6}$/.test(v1[k]); }) && +v1.ifont > 0 && +v1.iwidth > 0, JSON.stringify(v1));
  // 2. each row set: written, kept selected, one undo step
  var SETS = [['iw', '30', function (t) { var q = bbox(t, SVI); return q && Math.abs(q[2] - 30) < 0.01; }], ['ih', '20', function (t) { var q = bbox(t, SVI); return q && Math.abs(q[3] - 20) < 0.01; }],
    ['ifill', '#ffeecc', function (t) { return hasAttr(t, SVI, 'fill', '#FFEECC'); }], ['iline', '#aa0000', function (t) { return hasAttr(t, SVI, 'stroke', '#AA0000'); }],
    ['iwidth', '2', function (t) { return styled(t, SVI).some(function (s) { return /stroke-width="2(\.0+)?"/.test(s); }); }],
    ['itcol', '#0000ff', function (t) { return hasAttr(t, SVI, 'font-color', '#0000FF'); }], ['ifont', '12', function (t) { return styled(t, SVI).some(function (s) { return /font-size="12(\.0+)?"/.test(s); }); }]];
  for (var n = 0; n < SETS.length; n++) {
    var k = SETS[n][0], before = await now();
    await type(k, SETS[n][1]);
    var after = await now(), s2 = await sel();
    ok('2. ' + k + ' ' + SETS[n][1] + ': written', SETS[n][2](after), styled(after, SVI).join(' ').slice(0, 300) + ' ' + JSON.stringify(bbox(after, SVI)));
    ok('2. ' + k + ': the icon still selected, its rows showing it', s2 && s2.id === MM && (await shown('.m2-ed-picon')) && (await vals())[k].toLowerCase() === SETS[n][1], JSON.stringify(await vals()));
    if (n === SETS.length - 1) {
      await undo();
      ok('2. ' + k + ': one undo takes it back, on the copy too', (await now()) === before);
      await redo();
      ok('2. ' + k + ': redone', (await now()) === after);
      if (!(await sel())) await pick(SVI);
    }
  }
  // 8. clones: the copy's state variable has every look set
  var t8 = await now(), c8 = bbox(t8, SV2);
  ok('8. the copy\'s state variable: the size set', c8 && Math.abs(c8[2] - 30) < 0.01 && Math.abs(c8[3] - 20) < 0.01, JSON.stringify(c8));
  ok('8. the copy\'s state variable: fill, border, text colour', hasAttr(t8, SV2, 'fill', '#FFEECC') && hasAttr(t8, SV2, 'stroke', '#AA0000') && hasAttr(t8, SV2, 'font-color', '#0000FF'), styled(t8, SV2).join(' ').slice(0, 300));
  ok('8. the copy\'s state variable: border width, font size', styled(t8, SV2).some(function (s) { return /stroke-width="2(\.0+)?"/.test(s) && /font-size="12(\.0+)?"/.test(s); }), styled(t8, SV2).join(' ').slice(0, 300));
  // 3. limits
  await type('iwidth', '50');
  ok('3. Border width 50: 20, silently', (await vals()).iwidth === '20' && styled(await now(), SVI).some(function (s) { return /stroke-width="20(\.0+)?"/.test(s); }), (await vals()).iwidth);
  await type('ifont', '0');
  ok('3. Font size 0: 1', (await vals()).ifont === '1');
  var t3 = await now();
  await type('ifill', 'nonsense');
  ok('3. a fill not a colour: the field put back, nothing written', (await vals()).ifill === '#ffeecc' && (await now()) === t3, (await vals()).ifill);
  await page.fill('#m2-ed-iw', '44'); await page.press('#m2-ed-iw', 'Escape'); await settle(page, 600);
  var s3 = await sel();
  ok('3. Esc in a field: the value back, nothing written, the icon still selected', (await now()) === t3 && s3 && s3.id === MM && (await shown('.m2-ed-picon')) && (await vals()).iw !== '44', JSON.stringify([s3, (await vals()).iw]));
  // 4. Back to default: the made size, the colours kept
  await page.click('.m2-ed-pidef'); await settle(page, 1000);
  var t4 = await now(), q4 = bbox(t4, SVI);
  ok('4. Back to default: a new one\'s size (not the 30 by 20 set)', q4 && !(Math.abs(q4[2] - 30) < 0.01 && Math.abs(q4[3] - 20) < 0.01) && Math.abs(+(await vals()).iw - q4[2]) < 0.02, JSON.stringify(q4));
  ok('4. its colours kept', hasAttr(t4, SVI, 'fill', '#FFEECC') && hasAttr(t4, SVI, 'stroke', '#AA0000'));
  var c4 = bbox(t4, SV2);
  ok('8. Back to default on the copy too: its size as the icon\'s', c4 && Math.abs(c4[2] - q4[2]) < 0.01 && Math.abs(c4[3] - q4[3]) < 0.01, JSON.stringify([c4, q4]));
  // 5. a unit of information
  await pick(UII);
  var s5 = await sel();
  ok('5. the unit of information selected: its rows', s5 && s5.id === MM && (await shown('.m2-ed-picon')), JSON.stringify(s5));
  await type('ifill', '#ccffcc');
  ok('5. its fill written', hasAttr(await now(), UII, 'fill', '#CCFFCC'));
  ok('8. the copy\'s unit of information (the same text) too', hasAttr(await now(), UI2, 'fill', '#CCFFCC'));
  // 6. opened again: as set, from this browser
  var t6 = await now();
  await settle(page, 6000);   // the editor's save to this browser
  await enter(MAP);
  var t7 = await now();
  ok('6. opened again: the file as left', t7 === t6, String(t7.length) + ' ' + String(t6.length));
  await pick(SVI);
  var v7 = await vals();
  ok('6. its rows show what was set', v7.ifill === '#ffeecc' && v7.iline === '#aa0000' && v7.itcol === '#0000ff' && v7.iwidth === '20', JSON.stringify(v7));
  // 7. a CellDesigner map: a residue selected, no rows
  await enter(CDMAP);
  var prot = await page.evaluate(function () {
    var t = window.m2EditNow().text, m = /<celldesigner:speciesAlias id="([^"]+)"[^>]*species="([^"]+)"/g, r, d = new DOMParser().parseFromString(t, 'application/xml');
    var kinds = {}; Array.prototype.forEach.call(d.getElementsByTagName('species'), function (s) { var c = s.getElementsByTagNameNS('*', 'class')[0]; kinds[s.getAttribute('id')] = c ? c.textContent : ''; });
    while ((r = m.exec(t))) if (kinds[r[2]] === 'PROTEIN') return r[1];
    return null;
  });
  var rp = prot && await rect(prot);
  ok('7. a protein on the CellDesigner map', !!rp, prot);
  if (rp) {
    await page.keyboard.press('Escape');
    await page.mouse.click(rp[0] + rp[2] / 2, rp[1] + rp[3] / 2, { button: 'right' }); await settle(page, 400);
    var add = await page.$('.m2-cx button:text-is("Add state variable")');
    if (add) { await add.click(); await settle(page, 900); }
    var s7 = await sel();
    if (!s7) {   // not selected by the adding: a click on it (the bottom middle, its first place)
      var r7 = await rect(prot); await page.mouse.click(r7[0] + r7[2] / 2, r7[1] + r7[3] - 1); await settle(page, 600); s7 = await sel();
    }
    ok('7. its new residue selected', !!s7, JSON.stringify(s7));
    ok('7. no icon rows on a CellDesigner map', !(await shown('.m2-ed-picon')) && !(await shown('.m2-ed-pidef')));
  }
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
