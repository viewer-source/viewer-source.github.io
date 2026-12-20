// Images on state variables and units of information (notes/unit-images-plan.md), live, on Testing Glycolysis SBGN-ML
// in edit mode, as a person would:
//   1. a state variable selected: Properties' Image row (none), Upload a PNG: a style names the state variable, the
//      image drawn in place of its outline (data-u its key), its text still drawn; undo and redo by the keys.
//   2. a unit of information: its right-click offers Set image...; a PNG put on; then Replace image..., Fit box to image
//      and Remove image; Fit box to image gives the unit the image's proportions (square), its width kept; one undo step.
//   3. a PNG dropped on the copy's state variable: put on it.
//   4. the state variable deleted: its image style gone, the unit's kept; undone.
//   5. Remove in Properties on the unit: its image gone.
//   6. An Activity Flow map added by file (SBGN AF view): the activity's unit selected, Upload: drawn at the activity's
//      key; the right-click over it keeps the activity's items and adds Set image...
//   7. With --site: the APP breakdown copy (e1t4hf) in view mode drawn with six images, no fragment part.
// Nothing is saved to GitHub (no token). No script error.
//   node tests/sbgn-unit-images-live.js [base address] [--local] [--site]
var mapAddr = require('./lib/map-id.js');
require('./lib/side-left.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), zlib = require('zlib'), OM = require('./lib/open-map.js');
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, site = process.argv.indexOf('--site') > 0, here = path.join(__dirname, '..'), bad = 0;
var t0 = Date.now(), ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '') + '  (' + Math.round((Date.now() - t0) / 1000) + ' s)'); };
function png(w, h, rgb) {
  var raw = Buffer.alloc((w * 3 + 1) * h); for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) { var o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = rgb[0]; raw[o + 1] = rgb[1]; raw[o + 2] = rgb[2]; }
  var ch = function (t, d) { var l = Buffer.alloc(4); l.writeUInt32BE(d.length); var c = Buffer.alloc(4); c.writeUInt32BE(zlib.crc32(Buffer.concat([Buffer.from(t), d])) >>> 0); return Buffer.concat([l, Buffer.from(t), d, c]); };
  var hd = Buffer.alloc(13); hd.writeUInt32BE(w, 0); hd.writeUInt32BE(h, 4); hd[8] = 8; hd[9] = 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), ch('IHDR', hd), ch('IDAT', zlib.deflateSync(raw)), ch('IEND', Buffer.alloc(0))]);
}
var RED = png(90, 30, [220, 30, 30]), BLUE = png(60, 60, [30, 30, 220]);
var MAP = 'test-glycolysis-sbgn', SVI = 'n23_sv0', UII = 'n23_ui0', SV2 = 'n24_sv0';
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
  var now = function () { return page.evaluate(function () { var n = window.m2EditNow(); return n && n.text; }); };
  var enter = async function (hash) {
    await page.goto('about:blank'); await page.goto(await mapAddr.url(base + '#' + hash), { waitUntil: 'load' }); await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 });
    await page.waitForTimeout(1500);
    if (!(await page.$('#m2-editwin button[data-make]:visible'))) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForSelector('#m2-editwin button[data-make]', { state: 'visible', timeout: 60000 }); await page.waitForTimeout(2500);
  };
  var rect = function (id) { return page.$eval('#m2-img [data-n="' + id + '"]', function (g) { var r = g.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }).catch(function () { return null; }); };
  var bbox = function (t, id) {
    var x = new (require('@xmldom/xmldom').DOMParser)().parseFromString(t, 'application/xml'), g = Array.prototype.filter.call(x.getElementsByTagName('glyph'), function (e) { return e.getAttribute('id') === id; })[0];
    var bb = g && Array.prototype.filter.call(g.childNodes, function (c) { return c.localName === 'bbox'; })[0];
    return bb ? ['x', 'y', 'w', 'h'].map(function (k) { return +bb.getAttribute(k); }) : null;
  };
  var screen = async function (t, id) {   // an icon's centre on the screen, by two simple chemicals one above the other
    var A = bbox(t, 'n7'), B = bbox(t, 'n8'), ra = await rect('n7'), rb = await rect('n8'), q = bbox(t, id);
    var k = (rb[1] + rb[3] / 2 - ra[1] - ra[3] / 2) / (B[1] + B[3] / 2 - A[1] - A[3] / 2);
    var ox = ra[0] + ra[2] / 2 - k * (A[0] + A[2] / 2), oy = ra[1] + ra[3] / 2 - k * (A[1] + A[3] / 2);
    return [ox + k * (q[0] + q[2] / 2), oy + k * (q[1] + q[3] / 2)];
  };
  var images = function (t) { var out = {}, re = /<style\b[^>]*\bidList="([^"]*)"[^>]*>\s*<g>\s*<image\b[^>]*\bhref="([^"]*)"/g, m; while ((m = re.exec(t))) m[1].split(/\s+/).filter(Boolean).forEach(function (i) { out[i] = m[2]; }); return out; };
  var drawnU = function (key) { return page.$eval('#m2-img image[data-u="' + key + '"]', function (i) { return (i.getAttribute('href') || '').slice(0, 22); }).catch(function () { return null; }); };
  var textIn = function (id, s) { return page.$$eval('#m2-img [data-n="' + id + '"] text', function (l, s) { return l.some(function (x) { return x.textContent.trim() === s; }); }, s).catch(function () { return false; }); };
  var row = function () { return page.$eval('.m2-ed-picon tr[data-k="ipic"]', function (r) { return !r.hidden && !r.closest('[hidden]') ? r.textContent : null; }).catch(function () { return null; }); };
  var pick = async function (id) { await page.keyboard.press('Escape'); await page.waitForTimeout(150); var P = await screen(await now(), id); await page.mouse.click(P[0], P[1]); await page.waitForTimeout(600); };
  var choose = async function (trigger, file) { var ch = page.waitForEvent('filechooser'); await trigger(); await (await ch).setFiles(file); await page.waitForTimeout(2500); };
  var undo = async function () { await page.mouse.move(700, 450); await page.evaluate(function () { document.activeElement && document.activeElement.blur && document.activeElement.blur(); }); await page.keyboard.press('Control+z'); await page.waitForTimeout(1500); };
  var redo = async function () { await page.keyboard.press('Control+Shift+z'); await page.waitForTimeout(1500); };
  var menuAt = async function (P) { await page.keyboard.press('Escape'); await page.mouse.click(P[0], P[1], { button: 'right' }); await page.waitForTimeout(500); return page.$$eval('.m2-cx button', function (l) { return l.map(function (x) { return x.textContent; }); }); };
  var item = async function (name) { var it = await page.$('.m2-cx button:text-is("' + name + '")'); if (it) await it.click(); return !!it; };

  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.clear(); indexedDB.deleteDatabase('atlas-edit-drafts'); });
  await enter(MAP);
  var t1 = await now();
  ok('0. the map open in edit mode, PFKFB2 with a state variable and a unit', !!bbox(t1, SVI) && !!bbox(t1, UII));
  // 1. Upload on a state variable
  await pick(SVI);
  var r1 = await row();
  ok('1. a state variable selected: an Image row, none', !!r1 && /none/.test(r1), r1);
  await choose(function () { return page.click('#m2-ed-ipic'); }, { name: 'red sv.png', mimeType: 'image/png', buffer: RED });
  var t2 = await now();
  ok('1. a style names the state variable', images(t2)[SVI] === 'glyphs/red-sv.png', JSON.stringify(images(t2)));
  ok('1. drawn in place of its outline at its key', /^data:image\/png/.test((await drawnU('n23#s0')) || ''));
  ok('1. its text still drawn', await textIn('n23', 'P'));
  ok('1. the Image row shows its name', /red-sv\.png/.test((await row()) || ''), await row());
  await undo();
  ok('1. undone: no style, not drawn', !images(await now())[SVI] && !(await drawnU('n23#s0')));
  await redo();
  ok('1. redone', images(await now())[SVI] === 'glyphs/red-sv.png' && !!(await drawnU('n23#s0')));
  // 2. the unit's right-click
  var Pu = await screen(await now(), UII), m2 = await menuAt(Pu);
  ok('2. a unit\'s right-click offers Set image...', m2.indexOf('Set image\u2026') >= 0, m2.join(' | '));
  await choose(function () { return item('Set image\u2026'); }, { name: 'blue.png', mimeType: 'image/png', buffer: BLUE });
  var t3 = await now();
  ok('2. a style names the unit', images(t3)[UII] === 'glyphs/blue.png' && !!(await drawnU('n23#u0')), JSON.stringify(images(t3)));
  var m2b = await menuAt(Pu);
  ok('2. then Replace image..., Fit box to image, Remove image', ['Replace image\u2026', 'Fit box to image', 'Remove image'].every(function (x) { return m2b.indexOf(x) >= 0; }), m2b.join(' | '));
  var u0 = bbox(t3, UII); await item('Fit box to image'); await page.waitForTimeout(2000);
  var u1 = bbox(await now(), UII);
  ok('2. Fit box to image: square, width kept', u1 && Math.abs(u1[2] - u0[2]) < 0.02 && Math.abs(u1[3] - u0[2]) < 0.05, JSON.stringify([u0, u1]));
  await undo();
  var u2 = bbox(await now(), UII);
  ok('2. undone in one step, the image kept', u2 && Math.abs(u2[3] - u0[3]) < 0.02 && images(await now())[UII] === 'glyphs/blue.png', JSON.stringify(u2));
  // 3. a drop on the copy's state variable
  var P3 = await screen(await now(), SV2);
  await page.evaluate(function (q) {
    var bin = atob(q.b64), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    var dt = new DataTransfer(); dt.items.add(new File([u], 'blue.png', { type: 'image/png' }));
    document.elementFromPoint(q.P[0], q.P[1]).dispatchEvent(new DragEvent('drop', { dataTransfer: dt, clientX: q.P[0], clientY: q.P[1], bubbles: true, cancelable: true }));
  }, { b64: BLUE.toString('base64'), P: P3 });
  await page.waitForTimeout(2500);
  ok('3. a PNG dropped on a state variable: put on it', images(await now())[SV2] === 'glyphs/blue.png' && !!(await drawnU('n24#s0')), JSON.stringify(images(await now())));
  // 4. the state variable deleted
  await pick(SVI); await page.keyboard.press('Delete'); await page.waitForTimeout(2000);
  var t4 = await now();
  ok('4. the state variable deleted: its image gone, the unit\'s kept', !bbox(t4, SVI) && !images(t4)[SVI] && images(t4)[UII] === 'glyphs/blue.png', JSON.stringify(images(t4)));
  await undo();
  ok('4. undone: back with its image', images(await now())[SVI] === 'glyphs/red-sv.png' && !!(await drawnU('n23#s0')));
  // 4b. a second state variable added, then the first one (with the image) deleted: the second keeps none
  var rn = await rect('n23'); await page.keyboard.press('Escape');
  await page.mouse.click(rn[0] + rn[2] / 2, rn[1] + rn[3] / 2, { button: 'right' }); await page.waitForTimeout(400);
  var add4 = await page.$('.m2-cx button:text-is("Add state variable")'); if (add4) { await add4.click(); await page.waitForTimeout(1500); }
  var two = await page.$$eval('#m2-img image[data-u^="n23#s"], #m2-img [data-n="n23"] text', function (l) { return l.length; });
  ok('4b. a second state variable added, the first keeps its image', !!add4 && !!(await drawnU('n23#s0')) && !(await drawnU('n23#s1')), String(two));
  await page.keyboard.press('Escape'); await pick(SVI); await page.keyboard.press('Delete'); await page.waitForTimeout(2000);
  var t4b = await now();
  ok('4b. the first deleted: the second drawn without its image', !(await drawnU('n23#s0')) && !images(t4b)[SVI], JSON.stringify(images(t4b)));
  var m4b = await menuAt(await screen(t4b, Object.keys(images(t4b)).length >= 0 && (t4b.match(/id="(n23_sv\w*)"/) || [])[1] || SVI));
  ok('4b. its right-click offers Set image..., not Replace', m4b.indexOf('Set image\u2026') >= 0 && m4b.indexOf('Replace image\u2026') < 0, m4b.join(' | '));
  await page.keyboard.press('Escape'); await undo(); await undo();
  ok('4b. both undone: the first back with its image', images(await now())[SVI] === 'glyphs/red-sv.png' && !!(await drawnU('n23#s0')) && !(await drawnU('n23#s1')));
  // 5. Remove in Properties
  await pick(UII);
  await page.click('.m2-ed-picon tr[data-k="ipic"] .m2-ed-ppicoff'); await page.waitForTimeout(2000);
  ok('5. Remove: the unit\'s image gone', !images(await now())[UII] && !(await drawnU('n23#u0')), JSON.stringify(images(await now())));
  // 6. an Activity Flow unit
  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.clear(); localStorage.setItem('atlas-edit-level', 'full'); indexedDB.deleteDatabase('atlas-edit-drafts'); });
  await OM.byFile(page, base, path.join(here, 'maps/w-egfr-signalling-lines-2.sbgn'));
  var opened = await OM.shown(page); await page.waitForTimeout(2500);
  await page.click('.m2-ri[data-win="edit"]');
  await page.waitForFunction(function (id) { var n = window.m2EditNow && window.m2EditNow(); return !!(n && n.id === id); }, opened.id, { timeout: 60000 }); await page.waitForTimeout(2500);
  var X = require('@xmldom/xmldom'), ta = await now(), glyphs = Array.prototype.slice.call(new X.DOMParser().parseFromString(ta, 'application/xml').getElementsByTagName('glyph'));
  var kids = function (g, n) { return Array.prototype.filter.call(g.childNodes, function (c) { return c.localName === n; }); }, aid = null, U = null;
  for (var g of glyphs) {
    if (g.getAttribute('class') !== 'biological activity' || !kids(g, 'glyph').some(function (c) { return c.getAttribute('class') === 'unit of information' && !kids(c, 'label').length; })) continue;
    var sh = await page.$$eval('#m2-img [data-n="' + g.getAttribute('id') + '"] path', function (l) { return l.map(function (e) { var r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }).filter(function (r) { return r[2] > 2 && r[3] > 2; }).sort(function (a, c) { return a[2] * a[3] - c[2] * c[3]; }); });
    if (sh.length < 2) continue;
    var u = sh[0];
    if (u[0] > 360 && u[1] > 120 && u[0] + u[2] < 1050 && u[1] + u[3] < 860) { aid = g.getAttribute('id'); U = u; break; }
  }
  ok('6. an Activity Flow map open, an activity\'s unit on screen', !!aid, String(aid));
  if (aid) {
    await page.keyboard.press('Escape'); await page.mouse.click(U[0] + U[2] / 2, U[1] + U[3] / 2); await page.waitForTimeout(700);
    var r6 = await row();
    ok('6. the unit selected: an Image row', !!r6 && /none/.test(r6), r6);
    await choose(function () { return page.click('#m2-ed-ipic'); }, { name: 'red unit.png', mimeType: 'image/png', buffer: RED });
    var t6 = await now(), uid = kids(glyphs.filter(function (x) { return x.getAttribute('id') === aid; })[0], 'glyph').filter(function (c) { return c.getAttribute('class') === 'unit of information'; })[0].getAttribute('id');
    ok('6. a style names the activity\'s unit, drawn at its key', images(t6)[uid] === 'glyphs/red-unit.png' && !!(await drawnU(aid + '#u0')), JSON.stringify(images(t6)));
    var m6 = await menuAt([U[0] + U[2] / 2, U[1] + U[3] / 2]);
    ok('6. its right-click: the activity\'s items and the image\'s', m6.some(function (x) { return /^Make /.test(x); }) && m6.indexOf('Replace image\u2026') >= 0, m6.join(' | '));
    await page.keyboard.press('Escape');
  }
  // 7. the copy on the site, in view mode
  if (site) {
    await page.goto('about:blank'); await page.goto(base + '#e1t4hf', { waitUntil: 'load' }); await page.waitForTimeout(6000);
    var n7 = await page.$$eval('#m2-img image[data-u]', function (l) { return l.length; }).catch(function () { return 0; }), d7 = await page.$$eval('#m2-img [stroke-dasharray]', function (l) { return l.length; }).catch(function () { return -1; });
    ok('7. APP breakdown with images (e1t4hf): six images, no fragment part', n7 === 6 && d7 === 0, n7 + ' ' + d7);
  }
  ok('no script error', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(bad ? 'FAILED ' + bad : 'all ok');
  process.exit(bad ? 1 : 0);
})();
