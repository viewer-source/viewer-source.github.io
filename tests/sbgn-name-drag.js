// An SBGN-ML compartment's name dragged by itself (create.js sbNameDown, sbgn_edit.nameSpots and nameAt), on the live
// page: the compartment selected, the move sign over its name; the name dragged towards the bottom right lands at the
// bottom right place, its text as far from the right as from the bottom (half its font size past the border's inner
// half, yrender compName); Cmd+Z takes it back. On a narrow compartment each place Place name offers is the place the
// name lands in.
// node tests/sbgn-name-drag.js [base address] [--local]
require('./lib/side-left.js');
var path = require('path'), fs = require('fs'), os = require('os'), { chromium } = require('playwright');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0; args = args.filter(function (a) { return a !== '--local'; });
var base = args[0] || 'https://viewer-source.github.io/', here = path.join(__dirname, '..');
var MAP = '<?xml version="1.0" encoding="UTF-8"?>\n<sbgn xmlns="http://sbgn.org/libsbgn/0.3">\n  <map id="m" language="process description">\n' +
  '    <glyph id="cyt" class="compartment">\n      <label text="cytosol"><bbox x="102" y="101" w="50" h="16"/></label>\n      <bbox x="100" y="100" w="500" h="300"/>\n    </glyph>\n' +
  '    <glyph id="nar" class="compartment">\n      <label text="abcd"><bbox x="700" y="100" w="30" h="16"/></label>\n      <bbox x="700" y="100" w="50" h="120"/>\n    </glyph>\n' +
  '    <glyph id="a" class="macromolecule" compartmentRef="cyt">\n      <label text="A"/>\n      <bbox x="300" y="230" w="60" h="30"/>\n    </glyph>\n  </map>\n</sbgn>\n';
(async function () {
  var b = await chromium.launch(), fails = 0;
  var ok = function (what, c, more) { if (!c) fails++; console.log((c ? 'ok    ' : 'WRONG ') + what + (c ? '' : '  ' + (more || ''))); };
  var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'name-')), f = path.join(dir, 'name.sbgn');
  fs.writeFileSync(f, MAP);
  var page = await (await b.newContext({ viewport: { width: 1400, height: 900 } })).newPage(), errs = [];
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.setDefaultTimeout(60000);
  if (local) {
    var ed = require('./editor-now.js')(here);
    await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    await page.route(/\/renderers\/(converter|yrender|layout)\/[^?]+\.(js|py)/, function (r) {
      var m = new URL(r.request().url()).pathname.match(/\/renderers\/(.+)$/), fp = path.join(here, 'renderers', m[1]);
      if (fs.existsSync(fp)) r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(fp, 'utf8') }); else r.continue();
    });
  }
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.setInputFiles('input[type=file][accept*=".sbgn"]', f);
  await page.waitForFunction(function () { return /^mine-/.test((document.querySelector('#m2-list .m2-map.m2-on') || { dataset: {} }).dataset.stem || ''); });
  await settle(page, 1500); await page.keyboard.press('e');
  await page.waitForFunction(function () { return !!(window.m2EditNow && window.m2EditNow()); }); await settle(page, 1500);
  var text = function () { return page.evaluate(function () { return window.m2EditNow().text; }); };
  var rect = function (sel) { return page.evaluate(function (sel) { var e = document.querySelector(sel); if (!e) return null; var r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }, sel); };
  var cb = await rect('#m2-img [data-n="cyt"]');
  var nm = await page.evaluate(function () { var t = [].find.call(document.querySelectorAll('#m2-img [data-n="cyt"] text'), function (x) { return /cytosol/.test(x.textContent); }); var r = t && t.getBoundingClientRect(); return r ? [r.left + r.width / 2, r.top + r.height / 2] : null; });
  ok('the name drawn', !!nm);
  await page.mouse.click(cb[0] + cb[2] * 0.3, cb[1] + cb[3] * 0.8); await settle(page, 500);   // the compartment selected
  await page.mouse.move(nm[0] + 1, nm[1]); await page.mouse.move(nm[0], nm[1]); await settle(page, 300);
  ok('the move sign over the selected compartment\'s name', (await page.evaluate(function () { return document.getElementById('m2-view').style.cursor; })) === 'move');
  var t0 = await text();
  await page.mouse.down();
  for (var k = 1; k <= 12; k++) { await page.mouse.move(nm[0] + cb[2] * 0.85 * k / 12, nm[1] + cb[3] * 0.85 * k / 12); await settle(page, 25); }
  await page.mouse.up(); await settle(page, 1500);
  var t1 = await text(), lab = (t1.match(/<label text="cytosol"><bbox[^>]*>/) || [''])[0];
  var lx = parseFloat((lab.match(/ x="([^"]+)"/) || [])[1]), ly = parseFloat((lab.match(/ y="([^"]+)"/) || [])[1]), lw = parseFloat((lab.match(/ w="([^"]+)"/) || [])[1]), lh = parseFloat((lab.match(/ h="([^"]+)"/) || [])[1]);
  var gapR = 600 - (lx + lw), gapB = 400 - (ly + lh);   // the box: 100, 100, 500 by 300
  ok('dropped at the bottom right', gapR < 50 && gapB < 50, lab);
  ok('the same room from the right and the bottom, at least 5', gapR >= 5 && Math.abs(gapR - gapB) < 0.1, lab);
  var box = (t1.match(/id="a"[\s\S]*?<bbox[^>]*>/) || [''])[0], box0 = (t0.match(/id="a"[\s\S]*?<bbox[^>]*>/) || [''])[0];
  ok('nothing else moved', box === box0);
  await page.keyboard.press('ControlOrMeta+z'); await settle(page, 1500);
  ok('Cmd+Z takes it back', (await text()) === t0);
  // a narrow compartment: each place Place name offers is where the name lands (the room from the border taken into
  // account), read as the converter reads a name's place (the third its middle stands in on each axis)
  var W = { tl: 'Top left', t: 'Top middle', tr: 'Top right', l: 'Middle left', c: 'Centre', r: 'Middle right', bl: 'Bottom left', b: 'Bottom middle', br: 'Bottom right' }, same = [];
  var rn = await rect('#m2-img [data-n="nar"]'), at = [rn[0] + rn[2] / 2, rn[1] + rn[3] / 2];
  var offered = async function () {
    await page.keyboard.press('Escape'); await page.mouse.click(at[0], at[1], { button: 'right' }); await settle(page, 400);
    await page.click('.m2-cx button:has-text("Place name")'); await settle(page, 400);
    return page.$$eval('.m2-ci button', function (l) { return l.filter(function (x) { return !x.disabled; }).map(function (x) { return x.textContent.trim(); }); });
  };
  var list = await offered();
  for (var q of Object.keys(W)) {
    if (list.indexOf(W[q]) < 0) continue;
    if (same.length) await offered();
    var tb = await text(); await page.click('.m2-ci button:has-text("' + W[q] + '")'); await settle(page, 1200);
    var lb = ((await text()).match(/<label text="abcd"><bbox[^>]*>/) || [''])[0], v = function (k) { return parseFloat((lb.match(new RegExp(' ' + k + '="([^"]+)"')) || [])[1]); };
    var lx = v('x') - 700, ly = v('y') - 100, cy = (ly + v('h') / 2) / 120, cx = (lx + v('w') / 2) / 50, vv = cy < 1 / 3 ? 't' : cy > 2 / 3 ? 'b' : '';
    var bd = vv ? Math.max(0, vv === 'b' ? 120 - ly - v('h') : ly) : Math.max(0, cx < 0.5 ? lx : 50 - lx - v('w'));
    same.push(q + '>' + ((v('w') + 2 * bd > 50 ? vv : vv + (cx < 1 / 3 ? 'l' : cx > 2 / 3 ? 'r' : '')) || 'c'));
    await page.keyboard.press('ControlOrMeta+z'); await settle(page, 1200);
    if ((await text()) !== tb) same.push('undo failed');
  }
  ok('a narrow compartment: every place offered is the place written', same.length > 0 && same.every(function (x) { var p = x.split('>'); return p[0] === p[1]; }), JSON.stringify(same));
  ok('no script error', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(fails ? fails + ' wrong' : 'all ok');
  process.exit(fails ? 1 : 0);
})();
