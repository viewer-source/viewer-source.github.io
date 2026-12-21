// Several lines selected together in Properties (create.js linesShow, linesSet): on the root page, two SBGN-ML arcs on
// Testing Glycolysis and two CellDesigner modifier lines on Glycolysis. The rows they share stay: Line colour and Line
// width (and Bends where they have bend points); a value they share is shown, one that differs leaves its field empty
// on a mixed row; the ports' offsets of SBGN-ML arcs are shown greyed, not editable. A width typed goes to both lines in
// one undo step, an empty field on a mixed row changes nothing, a colour typed goes to both. Nothing is saved (no token).
// No script error.
//   node tests/lines-many.js [base address] [viewer folder: its editor and renderers served in place of the page's]
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var base = process.argv[2] || 'https://viewer-source.github.io/', local = process.argv[3];
(async function () {
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [], bad = 0;
  page.on('pageerror', function (e) { errs.push(e.message); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  if (local) {
    var ed = require('./editor-now.js')(local);
    await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
    await page.route('**/renderers/layout/layout.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'renderers/layout/layout.js'), 'utf8') }); });
    await page.route('**/renderers/yrender/yrender.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'renderers/yrender/yrender.js'), 'utf8') }); });
    await page.route('**/renderers/converter/*.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'renderers/converter', new URL(r.request().url()).pathname.split('/').pop()), 'utf8') }); });
  }
  var now = function () { return page.evaluate(function () { return window.m2EditNow().text; }); };
  var erows = function () { return page.$$eval('.m2-ed-pedge tr[data-k]', function (l) { return l.filter(function (r) { return !r.hidden && !r.closest('[hidden]'); }).map(function (r) { return r.dataset.k + (r.classList.contains('m2-mixed') ? '*' : '') + (r.querySelector('input:disabled,select:disabled') ? '-' : ''); }); }); };
  var type = async function (k, v) { await page.fill('#m2-ed-' + k, v); await page.press('#m2-ed-' + k, 'Enter'); await settle(page, 1200); };
  var lineAt = function (id) { return page.evaluate(function (id) {   // the middle of the line's longest drawn part, on screen
    var all = []; document.querySelectorAll('#m2-img [data-e="' + id + '"]').forEach(function (g) { all.push(g); g.querySelectorAll('*').forEach(function (c) { all.push(c); }); });
    var q = all.filter(function (x) { return x.getTotalLength; }).sort(function (u, v) { return v.getTotalLength() - u.getTotalLength(); })[0], pt = q.getPointAtLength(q.getTotalLength() / 2), m = q.getScreenCTM();
    return [m.a * pt.x + m.c * pt.y + m.e, m.b * pt.x + m.d * pt.y + m.f]; }, id); };
  var open = async function (hash, mark) {
    await page.goto('about:blank'); await page.goto(await mapAddr.url(base + '#' + hash), { waitUntil: 'load' });
    await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
    if (!(await page.$('#m2-editwin button[data-make="' + mark + '"]:visible'))) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForSelector('#m2-editwin button[data-make="' + mark + '"]', { state: 'visible', timeout: 30000 }); await settle(page, 1500);
  };
  var pick = async function (id) { await page.keyboard.press('Escape'); await page.mouse.click(10, 880); await page.mouse.click.apply(page.mouse, await lineAt(id)); await settle(page, 600); };
  var also = async function (id) { await page.keyboard.down('Shift'); await page.mouse.click.apply(page.mouse, await lineAt(id)); await page.keyboard.up('Shift'); await settle(page, 600); };
  var undo = async function () { await page.mouse.click(10, 880); await page.keyboard.press('Control+z'); await settle(page, 1200); };
  var es = function () { return page.$$eval('#m2-img [data-e]', function (l) { return Array.from(new Set(l.map(function (x) { return x.getAttribute('data-e'); }))); }); };

  // SBGN-ML: the two longest arcs, one made 3 wide first
  await open('test-glycolysis-sbgn', 'compartment');
  var t0 = await now(), ids = await es();
  var two = await page.evaluate(function (ids) {
    var t = window.m2EditNow().text, as = (t.match(/<(?:\w+:)?arc\b[^>]*>/g) || []).map(function (a) { return /\bid="([^"]+)"/.exec(a)[1]; }).filter(function (a) { return ids.indexOf(a) >= 0; });
    var len = function (a) { var g = document.querySelector('#m2-img [data-e="' + a + '"] path'); return g && g.getTotalLength ? g.getTotalLength() : 0; };
    return as.sort(function (u, v) { return len(v) - len(u); }).slice(0, 2); }, ids);
  var wOf = function (t, a) { var s = (t.match(/<(?:\w+:)?style\b[\s\S]*?<\/(?:\w+:)?style>/g) || []).filter(function (s) { return new RegExp('idList="[^"]*\\b' + a + '\\b').test(s); }).join(' '), m = /stroke-width="([\d.]+)"/.exec(s); return m ? m[1] : '1'; };
  var cOf = function (a) { return page.$eval('#m2-img [data-e="' + a + '"] path', function (x) { return (x.getAttribute('stroke') || '').slice(0, 7).toLowerCase(); }); };   // as drawn: the file names a colour definition
  await pick(two[0]); await type('ewid', '3');
  var t1 = await now();
  ok('SBGN-ML: the first arc 3 wide, the second 1', wOf(t1, two[0]) === '3' && wOf(t1, two[1]) === '1', wOf(t1, two[0]) + ' ' + wOf(t1, two[1]));
  await also(two[1]);
  var er = await erows();
  ok('SBGN-ML: two arcs: Properties shown', !(await page.$eval('.m2-ed-props', function (p) { return p.hidden; })));
  ok('SBGN-ML: Line colour shared, Line width mixed, the ports greyed', er[0] === 'ecol' && er[1] === 'ewid*' && er.filter(function (r) { return /^[st][xy]\*?-$/.test(r); }).length === 4, JSON.stringify(er));
  ok('SBGN-ML: Line width empty', (await page.inputValue('#m2-ed-ewid')) === '');
  ok('SBGN-ML: Apply to all lines hidden', await page.$eval('.m2-ed-plall', function (x) { return x.hidden; }));
  await type('ewid', '');
  ok('SBGN-ML: empty on a mixed row changes nothing', (await now()) === t1);
  await type('ewid', '2');
  var t2 = await now();
  ok('SBGN-ML: both arcs 2 wide', wOf(t2, two[0]) === '2' && wOf(t2, two[1]) === '2', wOf(t2, two[0]) + ' ' + wOf(t2, two[1]));
  er = await erows();
  ok('SBGN-ML: Line width shared now, shown 2', er[1] === 'ewid' && (await page.inputValue('#m2-ed-ewid')) === '2', JSON.stringify(er) + ' ' + (await page.inputValue('#m2-ed-ewid')));
  await type('ecol', '#cc0000');
  var r0 = await cOf(two[0]), r1 = await cOf(two[1]);
  ok('SBGN-ML: both arcs drawn red', r0 === '#cc0000' && r1 === '#cc0000', r0 + ' ' + r1);
  await undo();
  ok('SBGN-ML: one undo takes the colour off both', (await now()) === t2);
  await undo();
  ok('SBGN-ML: one more undo takes the width off both', (await now()) === t1);
  await undo();
  ok('SBGN-ML: undone, the file as it was', (await now()) === t0);
  await pick(two[0]);
  er = await erows();
  ok('SBGN-ML: one arc again: nothing mixed, its ports as before', er.every(function (r) { return r.indexOf('*') < 0; }) && er[1] === 'ewid', JSON.stringify(er));

  // CellDesigner: two modifier lines, one made 3 wide first
  await open('test-glycolysis-celldesigner', 'cd:PROTEIN');
  var c0 = await now(), mods = (await es()).filter(function (e) { return /\|m\d+$/.test(e); }).slice(0, 2);
  var cw = function (L) { return page.evaluate(function (L) { return window.cd_make.lineWidth(window.m2EditNow().text, L); }, L); };
  await pick(mods[0]); await type('ewid', '3');
  var c1 = await now();
  await pick(mods[1]); await also(mods[0]);
  er = await erows();
  ok('CellDesigner: two modifiers: Line colour shared, Line width mixed', JSON.stringify(er) === JSON.stringify(['ecol', 'ewid*']), JSON.stringify(er));
  await type('ewid', '2');
  ok('CellDesigner: both written 2', (await cw(mods[0])) === 2 && (await cw(mods[1])) === 2, (await cw(mods[0])) + ' ' + (await cw(mods[1])));
  await undo();
  ok('CellDesigner: one undo takes it off both', (await now()) === c1);
  await undo();
  ok('CellDesigner: undone, the file as it was', (await now()) === c0);
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
