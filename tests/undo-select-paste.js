// Undo after a paste was moved selects the paste, never the rest of the map (core.js stepHit): a map copied whole and
// pasted on itself (the paste one grid step off, selected), the paste moved left by the keys past the map's edge (the
// map then shifted out of negative places, the paste half of all there is), a click on empty canvas, Cmd+Z: the paste
// back where it was pasted and selected, no node of the original map selected. Two causes it guards: a CellDesigner
// mark's label offset read again a hair off counted its species as changed (most of the map selected), and the shift
// voted by most of the map failed with the paste half of it (nothing selected). On SBGN-ML, CellDesigner and GraphML,
// the working tree's editor routed into the live page. Nothing is saved (no token). No script error.
// With --data, also a paste larger than the map it lands on (a piece stacked 32 times,
// 128 species pasted on a map of 14, moved, undone, and the map selected in place of the paste, as most of the map had
// moved and was taken for a shift of the whole map): Aspirin CellDesigner doubled on itself and copied whole (24
// species), pasted on Glutaminolysis CellDesigner (14), moved by the keys, a click away, Cmd+Z: the paste selected, no
// node of Glutaminolysis.
//   node tests/undo-select-paste.js [--data=<clone of the data repository>]   (run from viewer/, after node editor/build.js; OLD=1: the committed editor)
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), OM = require('./lib/open-map.js');
var DATA = (process.argv.filter(function (a) { return /^--data=/.test(a); })[0] || '').slice(7);
var MAPS = process.env.MAPS ? process.env.MAPS.split(',') : ['test-glycolysis-sbgn', 'test-aspirin-celldesigner', 'test-aspirin-graphml'];
var ED = process.env.OLD ? require('child_process').execSync('git show HEAD:viewer/editor/editor.js', { maxBuffer: 1 << 28 }).toString() : fs.readFileSync(path.join(__dirname, '..', 'editor', 'editor.js'), 'utf8');
(async function () {
  var b = await chromium.launch(), bad = 0, mod = process.platform === 'darwin' ? 'Meta' : 'Control';
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  for (var h of MAPS) {
    var page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [];
    page.on('pageerror', function (e) { errs.push(e.message); });
    await page.route(/\/editor\/editor\.js(\?|$)/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ED }); });
    await page.addInitScript(function () { try { localStorage.setItem('atlas-edit-level', 'full'); } catch (e) {} });
    await page.goto('https://viewer-source.github.io/#' + h, { waitUntil: 'load' });
    await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
    await page.click('.m2-ri[data-win="edit"]');
    await page.waitForFunction(function () { return !!window.m2EditNow() && document.querySelectorAll('#m2-img [data-n]').length > 0; }, null, { timeout: 30000 }); await page.waitForTimeout(3000);
    var ids = function () { return page.$$eval('#m2-img [data-n]', function (l) { return l.map(function (g) { return g.getAttribute('data-n'); }).filter(function (k) { return !/\|proc$/.test(k); }); }); };
    var text = function () { return page.evaluate(function () { return window.m2EditNow().text; }); };
    var selected = function () { return page.evaluate(function () {   // eight handles round each node selected, matched to the drawn node nearest in centre and size
      var hs = Array.prototype.slice.call(document.querySelectorAll('.m2-ed-handle')).filter(function (q) { return q.getBoundingClientRect().width > 0; }).map(function (q) { var r = q.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
      var ns = Array.prototype.slice.call(document.querySelectorAll('#m2-img [data-n]')).map(function (g) { return [g.getAttribute('data-n'), g.getBoundingClientRect()]; }), out = [];
      for (var i = 0; i + 7 < hs.length; i += 8) {
        var L = hs[i][0], T = hs[i][1], R = hs[i + 7][0], B = hs[i + 7][1], cx = (L + R) / 2, cy = (T + B) / 2, best = null;
        ns.forEach(function (n) { var r = n[1], d = Math.abs(r.left + r.width / 2 - cx) + Math.abs(r.top + r.height / 2 - cy) + Math.abs(r.width - (R - L)) + Math.abs(r.height - (B - T)); if (!best || d < best[1]) best = [n[0], d]; });
        if (best) out.push(best[0]);
      }
      return Array.from(new Set(out)); }); };
    await page.mouse.move(700, 450); await page.keyboard.press(mod + '+a'); await page.keyboard.press(mod + '+c');
    var olds = await ids();
    await page.keyboard.press(mod + '+v'); await page.waitForTimeout(3000);
    var news = (await ids()).filter(function (k) { return olds.indexOf(k) < 0; }), t1 = await text();
    ok(h + ': the map pasted on itself (' + news.length + ')', news.length === olds.length, news.length + ' of ' + olds.length);
    for (var n = 0; n < 30; n++) await page.keyboard.press('Shift+ArrowLeft');
    await page.waitForTimeout(3000);
    ok(h + ': the paste moved', (await text()) !== t1);
    await page.mouse.click(1380, 880); await page.waitForTimeout(600);
    ok(h + ': a click away: nothing selected', !(await selected()).length);
    await page.keyboard.press(mod + '+z'); await page.waitForTimeout(3000);
    ok(h + ': Cmd+Z: the paste back where it was pasted', (await text()) === t1);
    var sel = await selected(), wrong = sel.filter(function (k) { return news.indexOf(k) < 0; });
    ok(h + ': the paste selected (' + sel.length + ')', sel.length > 0, 'nothing selected');
    ok(h + ': no node of the original map selected', !wrong.length, wrong.length + ': ' + wrong.slice(0, 5).join(' '));
    ok(h + ': no script error', !errs.length, errs.join(' | '));
    await page.close();
  }
  if (DATA) {   // a paste larger than the map it lands on
    var B = 'https://viewer-source.github.io/', page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [];
    page.on('pageerror', function (e) { errs.push(e.message); });
    await page.route(/\/editor\/editor\.js(\?|$)/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ED }); });
    await page.addInitScript(function () { try { localStorage.setItem('atlas-edit-level', 'full'); } catch (e) {} });
    var idA = (await OM.byFile(page, B, path.join(DATA, 'examples/maps/aspirin-celldesigner.xml'))).id;
    var idG = (await OM.byFile(page, B, path.join(DATA, 'examples/maps/glutaminase-celldesigner.xml'))).id;
    var edit = async function () {
      await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
      if (!(await page.evaluate(function () { return !!window.m2EditNow(); }))) await page.click('.m2-ri[data-win="edit"]');
      await page.waitForFunction(function () { return !!window.m2EditNow() && document.querySelectorAll('#m2-img [data-n]').length > 0; }, null, { timeout: 30000 }); await page.waitForTimeout(2500);
    };
    var ids = function () { return page.$$eval('#m2-img [data-n]', function (l) { return l.map(function (g) { return g.getAttribute('data-n'); }).filter(function (k) { return !/\|proc$/.test(k); }); }); };
    var marked = function () { return page.evaluate(function () {   // eight handles round each node selected, matched to the drawn node nearest in centre and size (as above)
      var hs = Array.prototype.slice.call(document.querySelectorAll('.m2-ed-handle')).filter(function (q) { return q.getBoundingClientRect().width > 0; }).map(function (q) { var r = q.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
      var ns = Array.prototype.slice.call(document.querySelectorAll('#m2-img [data-n]')).map(function (g) { return [g.getAttribute('data-n'), g.getBoundingClientRect()]; }), out = [];
      for (var i = 0; i + 7 < hs.length; i += 8) {
        var L = hs[i][0], T = hs[i][1], R = hs[i + 7][0], B = hs[i + 7][1], cx = (L + R) / 2, cy = (T + B) / 2, best = null;
        ns.forEach(function (n) { var r = n[1], d = Math.abs(r.left + r.width / 2 - cx) + Math.abs(r.top + r.height / 2 - cy) + Math.abs(r.width - (R - L)) + Math.abs(r.height - (B - T)); if (!best || d < best[1]) best = [n[0], d]; });
        if (best) out.push(best[0]);
      }
      return Array.from(new Set(out)); }); };
    await page.goto('about:blank'); await OM.byAddress(page, B, idA); await edit();
    await page.mouse.move(700, 450); await page.keyboard.press(mod + '+a'); await page.keyboard.press(mod + '+c'); await page.keyboard.press(mod + '+v'); await page.waitForTimeout(2500);
    await page.keyboard.press(mod + '+a'); await page.keyboard.press(mod + '+c'); await page.waitForTimeout(500);
    var copied = (await ids()).length;
    await page.evaluate(function (id) { location.hash = '#' + id; }, idG); await page.waitForTimeout(3500); await edit();
    var olds = await ids();
    await page.mouse.move(700, 450); await page.keyboard.press(mod + '+v'); await page.waitForTimeout(3000);
    var news = (await ids()).filter(function (k) { return olds.indexOf(k) < 0; });
    ok('larger paste: Aspirin doubled (' + copied + ') pasted on Glutaminolysis (' + olds.length + '): ' + news.length + ' new', news.length > olds.length, news.length + ' against ' + olds.length);
    for (var n = 0; n < 5; n++) await page.keyboard.press('Shift+ArrowRight');
    await page.waitForTimeout(3000);
    await page.mouse.click(1380, 880); await page.waitForTimeout(600);
    await page.keyboard.press(mod + '+z'); await page.waitForTimeout(3000);
    var sel = await marked(), wrong = sel.filter(function (k) { return news.indexOf(k) < 0; });
    ok('larger paste: Cmd+Z selects the paste (' + sel.length + ' of ' + news.length + ')', sel.length > 0, 'nothing selected');
    ok('larger paste: no node of Glutaminolysis selected', !wrong.length, wrong.length + ': ' + wrong.slice(0, 5).join(' '));
    ok('larger paste: no script error', !errs.length, errs.join(' | '));
    await page.close();
  }
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
