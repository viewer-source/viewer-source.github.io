// Help signs: no ? among the top icons; the ? at the top of Settings opens Gestures and keys (viewing only, no While
// editing section) in view and edit mode alike, at the place and width of the map's description window (over the map
// window, from its top; a second click, Esc or a click elsewhere closes it); the ? key opens it outside editing; the Edit
// window's ? opens the editor's own help, the one source of the editing rows, its mark drawn as the Settings one, in the
// same place and width. Both draw keys as key caps and close by the description window's cross. Both say how to open
// one's own file (Add map from file in the list's right click, or a drop on the list), the first thing a visitor asks,
// and, while Drag selects an area is unticked (the default), point to it in Settings, Gestures.
//   node tests/help-sign.js [page address] [--local]
// --local: the working tree's editor, and the page's Gestures and keys builder taken from the working tree's atlas-app.html.
var path = require('path'), fs = require('fs'), editorNow = require('./editor-now.js');
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var { chromium } = require('playwright');
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
var URL0 = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/#test-glycolysis-sbgn';
// the builder's text from its first line to the window's append, in the working tree: put in place of the live one
var tipsSrc = function (t) { var a = t.indexOf('  function tipsBuild() {'), z = t.indexOf('    document.body.appendChild(tipsBox);', a); return a < 0 || z < 0 ? null : t.slice(a, z); };
(async function () {
  var b = await chromium.launch(), bad = 0, errs = [];
  var ok = function (what, v) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what); };
  var page = await (await b.newContext({ viewport: { width: 1400, height: 900 } })).newPage();
  page.on('pageerror', function (e) { errs.push(e.message); });
  if (local) {
    var ed = editorNow(here), mine = tipsSrc(fs.readFileSync(path.join(here, '_includes', 'atlas-app.html'), 'utf8'));
    await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    await page.route(function (u) { return u.pathname === '/' || u.pathname.endsWith('/index.html'); }, async function (route) {
      var r = await route.fetch(), t = await r.text(), live = tipsSrc(t);
      route.fulfill({ response: r, body: live && mine ? t.replace(live, function () { return mine; }) : t });
    });
  }
  await page.goto(await mapAddr.url(URL0), { waitUntil: 'load' });
  await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 });
  await settle(page, 2000);
  var sign = '#m2-set-help', shown = function (id) { return page.evaluate(function (id) { var x = document.getElementById(id); return !!(x && !x.hidden); }, id); };
  ok('no ? among the top icons', await page.evaluate(function () { return !document.querySelector('#m2-rail .m2-ri[data-win="help"]'); }));
  await page.click('#m2-rail .m2-ri[data-win="set"]'); await settle(page, 300);
  ok('the ? is first in Settings', await page.evaluate(function (s) { var h = document.querySelector(s), w = document.getElementById('m2-setwin'); return !!(h && h.offsetParent && w.firstElementChild.contains(h)); }, sign));
  await page.click(sign); await settle(page, 300);
  ok('a click opens Gestures and keys', await shown('m2-tips'));
  ok('Gestures and keys: Return or F2 on an item selected while editing types its name', await page.evaluate(function () { return [].some.call(document.querySelectorAll('#m2-tips tr'), function (x) { return /^Return or F2 on one item selected, while editing/.test(x.cells[0].textContent) && /types its name in place/.test(x.textContent); }); }));
  ok('Gestures and keys holds viewing only: Main and More', await page.evaluate(function () { return [].map.call(document.querySelectorAll('#m2-tips h4'), function (x) { return x.textContent; }).join('|') === 'Main|More'; }));
  var at = await page.evaluate(function () { var t = document.getElementById('m2-tips').getBoundingClientRect(), v = document.getElementById('m2-view').getBoundingClientRect(); return { left: t.left, top: t.top, w: t.width, h: t.height, view: v.top }; });
  ok('at the description window\'s place: a dialog 16 px under the browser window\'s top, over the top bar, wider than the old 760 px', Math.abs(at.top - 16) < 2 && at.top < at.view && at.w > 760);
  ok('keys as key caps', await page.evaluate(function () { var k = [].map.call(document.querySelectorAll('#m2-tips kbd'), function (x) { return x.textContent; }); return k.indexOf('Esc') >= 0 && k.indexOf('Shift') >= 0 && k.indexOf('Space') >= 0 && k.indexOf('E') >= 0; }));
  ok('Gestures and keys says how to open one\'s own file: Add map from file, or a drop on the list', await page.evaluate(function () {
    var r = [].find.call(document.querySelectorAll('#m2-tips tr'), function (x) { return /^Open your own file/.test(x.textContent); });
    return !!r && /Add map from file/.test(r.textContent) && /drop the file on the list/.test(r.textContent) && r.closest('table') === document.querySelector('#m2-tips table');
  }));
  ok('Gestures and keys points to Settings, Gestures, Drag selects an area (recommended) while it is unticked', await page.evaluate(function () { return /Prefer a drag to select an area, as in CellDesigner\?\s*Settings, Gestures, Drag selects an area \(recommended\)/.test(document.getElementById('m2-tips').textContent); }));
  ok('closed by the description window\'s cross', await page.evaluate(function () { return !!document.querySelector('#m2-tips .m2-info-close svg'); }));
  await page.click(sign); await settle(page, 300);
  ok('a second click closes it', !(await shown('m2-tips')));
  await page.click(sign); await page.keyboard.press('Escape'); await settle(page, 200);
  ok('Esc closes it', !(await shown('m2-tips')));
  await page.click(sign); await page.mouse.click(1385, 885); await settle(page, 200);
  ok('a click elsewhere closes it', !(await shown('m2-tips')));
  await page.keyboard.press('?'); await settle(page, 200);
  ok('the ? key opens it', await shown('m2-tips'));
  await page.keyboard.press('Escape');
  ok('the two ? marks drawn alike', await page.evaluate(function () { return document.querySelector('#m2-set-help svg').innerHTML === document.querySelector('#m2-ed-help svg').innerHTML; }));
  await page.keyboard.press('e');
  await page.waitForSelector('.m2-editing', { timeout: 15000 }); await settle(page, 1500);
  await page.click('#m2-ed-help'); await settle(page, 300);
  ok('while editing, the Edit window\'s ? opens the editor\'s help', await shown('m2-ed-help-box'));
  ok('the editor\'s help is the short one: While editing and Less obvious, with a Maps column', await page.evaluate(function () {
    var h = document.getElementById('m2-ed-help-box'), t = h.querySelectorAll('table'), hs = [].map.call(h.querySelectorAll('h4'), function (x) { return x.textContent; });
    return hs.join('|') === 'While editing|Less obvious' && t.length === 2 && t[1].querySelectorAll('tr').length > 1 && /Maps/.test(t[1].rows[0].textContent);
  }));
  ok('the editor\'s help says how to open one\'s own file', await page.evaluate(function () { return /Add map from file; or a file dropped on the list/.test(document.getElementById('m2-ed-help-box').textContent); }));
  ok('the editor\'s help points to Settings, Gestures, Drag selects an area (recommended) while it is unticked', await page.evaluate(function () { return /Prefer a drag to select an area, as in CellDesigner\?\s*Settings, Gestures, Drag selects an area \(recommended\)/.test(document.getElementById('m2-ed-help-box').textContent); }));
  ok('the editor\'s help: Double click a name names GraphML\'s compartments and complexes, as a double click renames them there', await page.evaluate(function () { var r = [].filter.call(document.querySelectorAll('#m2-ed-help-box tr'), function (x) { return /^Double click a name/.test(x.cells[0].textContent); })[0]; return !!r && /GraphML compartments and complexes/.test(r.textContent); }));
  ok('the editor\'s help: Return or F2 with its item selected types a name, as a double click', await page.evaluate(function () { var r = [].filter.call(document.querySelectorAll('#m2-ed-help-box tr'), function (x) { return /^Double click a name, or Return or F2 with its item selected alone/.test(x.cells[0].textContent); })[0]; return !!r; }));
  ok('the editor\'s help has select all', await page.evaluate(function () { return /select all/.test(document.getElementById('m2-ed-help-box').textContent); }));
  ok('in the place and width of Gestures and keys', await page.evaluate(function (at) { var r = document.getElementById('m2-ed-help-box').getBoundingClientRect(); return Math.abs(r.width - at.w) < 2 && Math.abs(r.left - at.left) < 2 && Math.abs(r.top - at.top) < 2; }, at));
  ok('the editor\'s help draws keys as key caps, not in the Less obvious text column', await page.evaluate(function () { var h = document.getElementById('m2-ed-help-box'), k = [].map.call(h.querySelectorAll('kbd'), function (x) { return x.textContent; }); return k.indexOf('Delete') >= 0 && k.indexOf('Arrow keys') >= 0 && !h.querySelector('td:nth-child(2) kbd'); }));
  var hb = await page.evaluate(function () { var r = document.getElementById('m2-ed-help-box').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await page.mouse.move(hb.x, hb.y);
  var y0 = await page.evaluate(function () { return window.scrollY; });
  for (var i = 0; i < 12; i++) { await page.mouse.wheel(0, 400); await settle(page, 60); }
  await settle(page, 300);
  ok('scrolling the editor\'s help to its end leaves the page where it was', await page.evaluate(function (y0) {
    var h = document.getElementById('m2-ed-help-box'); return window.scrollY === y0 && h.scrollTop + h.clientHeight >= h.scrollHeight - 2;
  }, y0));
  await page.click('#m2-ed-help'); await settle(page, 300);
  ok('a second click closes the editor\'s help', !(await shown('m2-ed-help-box')));
  await page.keyboard.press('?'); await settle(page, 300);
  ok('while editing, the ? key opens the editor\'s help', (await shown('m2-ed-help-box')) && !(await shown('m2-tips')));
  await page.keyboard.press('Escape'); await settle(page, 200);
  // with the Edit window on the right (the default) Settings stay open on the left while editing: opened only if not in sight
  if (!(await page.$eval(sign, function (x) { return !!x.offsetParent; }))) { await page.click('#m2-rail .m2-ri[data-win="set"]'); await settle(page, 300); }
  await page.click(sign); await settle(page, 300);
  ok('while editing, the Settings ? opens Gestures and keys', (await shown('m2-tips')) && !(await shown('m2-ed-help-box')));
  ok('no page errors', !errs.length); if (errs.length) console.log(errs.join('\n'));
  await b.close(); console.log(bad ? bad + ' WRONG' : 'all ok'); process.exit(bad ? 1 : 0);
})();
