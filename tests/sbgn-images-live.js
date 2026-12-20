// Images on SBGN-ML maps (notes/sbgn-images-plan.md, piece 1), live, as a person outside would on an SBGN-ML map in
// edit mode, with the SBML Render image styles the file keeps:
//   1. Properties' Image row on a macromolecule: Upload a PNG; a style naming the glyph in the map's images render
//      information, the image drawn in its box in place of its outline, its name still drawn; the file's own render
//      information unchanged; undo and redo by the keys.
//   2. Fit box to image by the right-click: the box at the image's proportions (3:1), width and centre kept, one undo step.
//   3. A fill colour set in Properties keeps the image (the colour writer leaves image styles alone).
//   4. A compartment: a PNG dropped on it. A complex's member: no Image row, nothing put on by a drop.
//   5. Copy and paste of the glyph: the copy drawn with the image, its id in the same style.
//   6. Remove image by the right-click, then the compartment's by Properties' Remove: no image style left, the file's
//      extension as it came.
//   7. The page opened again (no token): the image drawn from this browser; in view mode too.
//   8. A file Newt wrote, an image named in it kept nowhere, added by Add map from file: drawn as its shape and said
//      once; the image taken off, Newt's render information as Newt wrote it.
//   node tests/sbgn-images-live.js [base address] [--local] [--data=<clone of the data repository>]   (--local: the editor and
//   renderers of the working tree routed into the page; --data: the Newt file of case 8)
var mapAddr = require('./lib/map-id.js');
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), zlib = require('zlib');
require('./lib/show-hidden.js');   // the group Tests, left out of the demo's list, shown again for the test
var M = require('./lib/messages.js');   // the editor's messages, wherever they are shown
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, data = (process.argv.filter(function (a) { return /^--data=/.test(a); })[0] || '').slice(7), here = path.join(__dirname, '..'), bad = 0;
var t0 = Date.now(), ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '') + '  (' + Math.round((Date.now() - t0) / 1000) + ' s)'); };
function png(w, h, rgb) {   // a plain PNG of one colour
  var raw = Buffer.alloc((w * 3 + 1) * h); for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) { var o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = rgb[0]; raw[o + 1] = rgb[1]; raw[o + 2] = rgb[2]; }
  var ch = function (t, d) { var l = Buffer.alloc(4); l.writeUInt32BE(d.length); var c = Buffer.alloc(4); c.writeUInt32BE(zlib.crc32(Buffer.concat([Buffer.from(t), d])) >>> 0); return Buffer.concat([l, Buffer.from(t), d, c]); };
  var hd = Buffer.alloc(13); hd.writeUInt32BE(w, 0); hd.writeUInt32BE(h, 4); hd[8] = 8; hd[9] = 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), ch('IHDR', hd), ch('IDAT', zlib.deflateSync(raw)), ch('IEND', Buffer.alloc(0))]);
}
var RED = png(300, 100, [220, 30, 30]), BLUE = png(60, 60, [30, 30, 220]);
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
  var box = function (id) { return page.$eval('#m2-img [data-n="' + id + '"]', function (g) { var r = g.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }).catch(function () { return null; }); };
  var drawn = function (id) { return page.$eval('#m2-img [data-n="' + id + '"]', function (g) { var i = g.querySelector('image'); return { img: i ? (i.getAttribute('href') || '').slice(0, 22) : null, text: !!g.querySelector('text') }; }).catch(function () { return null; }); };
  var select = async function (id, dx, dy) {
    await page.keyboard.press('Escape');
    var r = await box(id); await page.mouse.click(r[0] + (dx || 6), r[1] + (dy || 6)); await page.waitForTimeout(500);
  };
  var menu = async function (x, y, item) {
    await page.mouse.click(x, y, { button: 'right' }); await page.waitForTimeout(400);
    var it = await page.$('.m2-cx button:text-is("' + item + '")');
    if (!it) { var all = await page.$$eval('.m2-cx button', function (l) { return l.map(function (x) { return x.textContent; }); }); await page.keyboard.press('Escape'); return all; }
    return it;
  };
  var choose = async function (trigger, file) { var ch = page.waitForEvent('filechooser'); await trigger(); await (await ch).setFiles(file); await page.waitForTimeout(2500); };
  var undo = async function () { await page.keyboard.press('Control+z'); await page.waitForTimeout(1500); };
  var redo = async function () { await page.keyboard.press('Control+Shift+z'); await page.waitForTimeout(1500); };
  var images = function (t) {   // glyph id -> href, from the file's image styles
    var out = {}, re = /<style\b[^>]*\bidList="([^"]*)"[^>]*>\s*<g>\s*<image\b[^>]*\bhref="([^"]*)"/g, m;
    while ((m = re.exec(t))) m[1].split(/\s+/).filter(Boolean).forEach(function (i) { out[i] = m[2]; });
    return out;
  };
  var own = function (t) { var m = /<renderInformation\b(?![^>]*id="images")[\s\S]*?<\/renderInformation>/.exec(t); return m ? m[0] : ''; };   // the file's own render information
  var ext = function (t) { var m = /<map\b[\s\S]*?<extension>[\s\S]*?<\/extension>/.exec(t); return m ? m[0].replace(/<glyph[\s\S]*/, '') : ''; };
  var drop = function (id, b64, name, type) {
    return page.evaluate(function (q) {
      var bin = atob(q.b64), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      var dt = new DataTransfer(); dt.items.add(new File([u], q.name, { type: q.type }));
      var r = document.querySelector('#m2-img [data-n="' + q.id + '"]').getBoundingClientRect(), P = [r.left + 6, r.top + 6];
      document.elementFromPoint(P[0], P[1]).dispatchEvent(new DragEvent('drop', { dataTransfer: dt, clientX: P[0], clientY: P[1], bubbles: true, cancelable: true }));
    }, { id: id, b64: b64.toString('base64'), name: name, type: type });
  };
  var enter = async function (hash) {   // the page opened anew
    await page.goto('about:blank'); await page.goto(await mapAddr.url(base + '#' + hash), { waitUntil: 'load' }); await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 });
    if (!(await page.$('#m2-editwin button[data-make="macromolecule"]:visible'))) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForSelector('#m2-editwin button[data-make="macromolecule"]', { state: 'visible', timeout: 60000 }); await page.waitForTimeout(2500);
  };
  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.clear(); indexedDB.deleteDatabase('atlas-edit-drafts'); });
  await enter('test-srebp-sbgn');
  var MM = 'n2__n2', CP = 'n4', CX = 'n2__n3', MEM = 'n2__n3__n0', t1 = await now(), own0 = own(t1), ext0 = ext(t1), b0 = await box(MM);
  ok('0. the map opened in edit mode, its own render information', !!b0 && own0.length > 0, String(own0.length));
  // 1. Upload in Properties
  await select(MM);
  var row = await page.$eval('.m2-ed-pnode tr[data-k="pic"]', function (r) { return !r.hidden && !r.closest('[hidden]') ? r.textContent : null; }).catch(function () { return null; });
  ok('1. Properties of a macromolecule: an Image row, none yet', row && /none/.test(row), row);
  await choose(function () { return page.click('#m2-ed-pic'); }, { name: 'red cell.png', mimeType: 'image/png', buffer: RED });
  var t2 = await now(), d2 = await drawn(MM);
  ok('1. a style names the glyph with the image kept', images(t2)[MM] === 'glyphs/red-cell.png', JSON.stringify(images(t2)));
  ok('1. its style in the images render information, last in the extension', /<\/renderInformation>\s*<renderInformation xmlns="http:\/\/www\.sbml\.org\/sbml\/level3\/version1\/render\/version1" id="images">/.test(t2));
  ok('1. the file\'s own render information unchanged', own(t2) === own0);
  ok('1. drawn in place of its outline, its name still drawn', d2 && /^data:image\/png/.test(d2.img) && d2.text, JSON.stringify(d2));
  var rowNow = await page.$eval('.m2-ed-pnode tr[data-k="pic"]', function (r) { return [r.textContent, r.querySelector('img').hidden, (r.querySelector('img').getAttribute('src') || '').slice(0, 20)]; });
  ok('1. the row shows its name and a preview', /red-cell\.png/.test(rowNow[0]) && !rowNow[1] && /^data:image\/png/.test(rowNow[2]), JSON.stringify(rowNow));
  await undo();
  ok('1. undone: no style, no image', !images(await now())[MM] && !(await drawn(MM)).img);
  await redo();
  ok('1. redone', images(await now())[MM] === 'glyphs/red-cell.png' && !!(await drawn(MM)).img);
  // 2. Fit box to image
  var bb = function (t, id) { var m = new RegExp('<glyph [^>]*id="' + id + '"[^>]*>[\\s\\S]*?<bbox ([^>]*)>').exec(t); return m ? ['x', 'y', 'w', 'h'].map(function (k) { return +new RegExp('\\b' + k + '="([^"]+)"').exec(m[1])[1]; }) : null; };
  var r1 = await box(MM), it = await menu(r1[0] + 6, r1[1] + 6, 'Fit box to image');
  if (Array.isArray(it)) ok('2. right-click: Fit box to image', false, it.join(' | ')); else { await it.click(); await page.waitForTimeout(2000); }
  var a0 = bb(t2, MM), a1 = bb(await now(), MM);
  ok('2. Fit box to image: 3:1, width and centre kept', a1 && Math.abs(a1[2] - a0[2]) < 0.01 && Math.abs(a1[3] - a0[2] / 3) < 0.02 && Math.abs((a1[1] + a1[3] / 2) - (a0[1] + a0[3] / 2)) < 0.02, JSON.stringify([a0, a1]));
  await undo();
  ok('2. undone in one step, the image kept', JSON.stringify(bb(await now(), MM)) === JSON.stringify(a0) && images(await now())[MM] === 'glyphs/red-cell.png');
  // 3. a fill colour keeps the image
  await select(MM);
  await page.fill('#m2-ed-fill', '#ffcc00'); await page.press('#m2-ed-fill', 'Enter'); await page.waitForTimeout(1500);
  var t3 = await now();
  ok('3. a fill colour set: written, the image kept', t3 !== t2 && /ffcc00/i.test(t3) && images(t3)[MM] === 'glyphs/red-cell.png' && !!(await drawn(MM)).img, JSON.stringify(images(t3)));
  await undo();
  // 4. a compartment by a drop; a complex's member takes none
  await drop(CP, BLUE, 'blue.png', 'image/png'); await page.waitForTimeout(2500);
  ok('4. a PNG dropped on a compartment', images(await now())[CP] === 'glyphs/blue.png' && /^data:image\/png/.test(((await drawn(CP)) || {}).img || ''), JSON.stringify(images(await now())));
  await select(MEM, 4, 4);
  var mrow = await page.$eval('.m2-ed-pnode tr[data-k="pic"]', function (r) { return !r.hidden && !r.closest('[hidden]'); }).catch(function () { return false; });
  ok('4. a complex\'s member: no Image row', !mrow);
  var tm = await now(); await drop(MEM, BLUE, 'blue.png', 'image/png'); await page.waitForTimeout(1500);
  ok('4. a drop on a complex\'s member puts nothing on', !images(await now())[MEM] && !images(await now())[CX]);
  // 5. copy and paste
  await select(MM);
  var before = Object.keys(images(await now()));
  await page.keyboard.press('Control+c'); await page.waitForTimeout(300); await page.keyboard.press('Control+v'); await page.waitForTimeout(2500);
  var t5 = await now(), after = images(t5), fresh = Object.keys(after).filter(function (i) { return before.indexOf(i) < 0; });
  ok('5. a pasted copy carries the image, in the same style', fresh.length === 1 && after[fresh[0]] === 'glyphs/red-cell.png' && new RegExp('idList="[^"]*\\b' + MM + '\\b[^"]*\\b' + fresh[0] + '\\b').test(t5), JSON.stringify(after));
  ok('5. the copy drawn with it', fresh.length === 1 && !!((await drawn(fresh[0])) || {}).img);
  await undo();
  ok('5. the paste undone', Object.keys(images(await now())).length === 2);
  // 5b. a glyph made here (in the editor's drawing, not yet in the file the editor opened): it takes an image too
  var ns0 = await page.$$eval('#m2-img [data-n]', function (l) { return l.map(function (g) { return g.getAttribute('data-n'); }); });
  var vb = await page.$eval('#m2-view', function (v) { var r = v.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; });
  var spot = null;
  for (var fy = 0.85; fy > 0.2 && !spot; fy -= 0.1) for (var fx = 0.35; fx < 0.75 && !spot; fx += 0.1) {
    var X = vb[0] + vb[2] * fx, Y = vb[1] + vb[3] * fy, on = await page.evaluate(function (q) { var e = document.elementFromPoint(q[0], q[1]); return !!(e && e.closest('[data-n],[data-e]')); }, [X, Y]);
    if (!on) spot = [X, Y];
  }
  await page.keyboard.press('Escape');
  await page.click('#m2-editwin button[data-make="macromolecule"]'); await page.mouse.click(spot[0], spot[1]); await page.waitForTimeout(1500);
  var made = (await page.$$eval('#m2-img [data-n]', function (l) { return l.map(function (g) { return g.getAttribute('data-n'); }); })).filter(function (i) { return ns0.indexOf(i) < 0; })[0];
  if (made) {
    await select(made);
    await choose(function () { return page.click('#m2-ed-pic'); }, { name: 'red cell.png', mimeType: 'image/png', buffer: RED });
    ok('5b. a glyph made here takes an image', images(await now())[made] === 'glyphs/red-cell.png' && !!((await drawn(made)) || {}).img, made + ' ' + JSON.stringify(images(await now())));
    await undo();
    ok('5b. undone: the glyph kept, no image', !images(await now())[made] && !!(await box(made)));
    await undo();
  } else ok('5b. a glyph made from the palette', false, JSON.stringify(spot));
  // 7 before 6: the page opened again, the image from this browser (read after the opening, then drawn again)
  await page.waitForTimeout(6000);   // the editor's save to this browser
  await enter('test-srebp-sbgn');
  await page.waitForTimeout(2500);
  ok('7. opened again: the images drawn from this browser', images(await now())[MM] === 'glyphs/red-cell.png' && !!((await drawn(MM)) || {}).img && !!((await drawn(CP)) || {}).img, JSON.stringify(images(await now())));
  var pv = await box(MM);   // the macromolecule's place on screen, where view mode keeps the map
  await page.keyboard.press('Escape'); await page.keyboard.press('e'); await page.waitForTimeout(3000);   // view mode: the picture left by the editor
  var px = (await page.screenshot({ clip: { x: pv[0] + pv[2] / 2 - 2, y: pv[1] + pv[3] * 0.25, width: 4, height: 4 } }));
  var col = await page.evaluate(function (b64) { return new Promise(function (res) { var im = new Image(); im.onload = function () { var c = document.createElement('canvas'); c.width = 4; c.height = 4; var g = c.getContext('2d'); g.drawImage(im, 0, 0); res(Array.prototype.slice.call(g.getImageData(1, 1, 1, 1).data, 0, 3)); }; im.src = 'data:image/png;base64,' + b64; }); }, px.toString('base64'));
  var editing = await page.evaluate(function () { return document.querySelector('.m2').classList.contains('m2-editing'); });
  ok('7. view mode: the image shown (its red where the macromolecule is)', !editing && col[0] > 180 && col[1] < 90 && col[2] < 90, JSON.stringify([editing, col]));
  await page.keyboard.press('e'); await page.waitForSelector('#m2-editwin button[data-make="macromolecule"]', { state: 'visible', timeout: 60000 }); await page.waitForTimeout(2000);
  // 6. Remove by the right-click, then by Properties
  var r6 = await box(MM), it6 = await menu(r6[0] + 6, r6[1] + 6, 'Remove image');
  if (Array.isArray(it6)) ok('6. right-click: Remove image', false, it6.join(' | ')); else { await it6.click(); await page.waitForTimeout(1500); }
  ok('6. removed: drawn as its outline again', !images(await now())[MM] && !(await drawn(MM)).img);
  await select(CP, 3, 3);
  await page.click('.m2-ed-pnode tr[data-k="pic"] .m2-ed-ppicoff'); await page.waitForTimeout(1500);
  var t6 = await now();
  ok('6. the last one removed by Properties: no image style left, the extension as it came', !/<image\b/.test(t6) && ext(t6) === ext0, ext(t6).slice(-300));
  // 8. A file Newt wrote, with an image style whose file is kept nowhere, added by Add map from file: drawn as its
  //    shape and said once; the image taken off, Newt's own render information as Newt wrote it
  if (data) {
    var DP = require(path.join(here, 'node_modules', '@xmldom', 'xmldom')).DOMParser, se = require(path.join(here, 'renderers', 'converter', 'sbgn_edit.js')), os = require('os');
    var nf = path.join(data, 'test-maps', 'issues', 'newt', 'extension.newt-saved.sbgn'), nt = fs.readFileSync(nf, 'utf8'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sbgn-img-'));
    var file = path.join(dir, 'newt-image-missing.sbgn'); fs.writeFileSync(file, se.setImage(nt, ['g1'], 'glyphs/kept-nowhere.png', { DOMParser: DP }));
    await require('./lib/open-map.js').byFile(page, base, file);
    for (var k = 0; k < 4 && !(await page.$('#m2-editwin button[data-make="macromolecule"]:visible')); k++) { await page.click('.m2-ri[data-win="edit"]'); await page.waitForTimeout(5000); }   // the map still opening: a click may come before the window takes it
    await page.waitForSelector('#m2-editwin button[data-make="macromolecule"]', { state: 'visible', timeout: 60000 }); await page.waitForTimeout(3000);
    var said = (await M.list(page)).map(function (x) { return x.text; }).filter(function (x) { return /kept-nowhere\.png/.test(x); });
    ok('8. an image not found: drawn as its shape, said once', !(await drawn('g1')).img && said.length === 1 && /not found/.test(said[0]), JSON.stringify(said));
    await select('g1');
    await page.click('.m2-ed-pnode tr[data-k="pic"] .m2-ed-ppicoff'); await page.waitForTimeout(1500);
    var t8 = await now();
    ok('8. taken off: Newt\'s render information as Newt wrote it', !/<image\b/.test(t8) && own(t8) === own(nt) && own(nt).length > 0);
  } else console.log('(8. left out: no --data=<clone of the data repository>)');
  ok('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('WRONG ' + (e && e.stack || e)); process.exit(1); });
