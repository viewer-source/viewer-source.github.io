// Edit and view switched quickly on an own map, a compartment moved in each round, as the owner did in a screen recording
// (30 November, the PDH map: three rounds of edit, move, view, edit, each switch within a second). Faults seen then:
//   - Edit waited 1.5 to 3 s with the panel greyed after a move (the editor waited for the save's answer from GitHub and a
//     read of the file before it opened);
//   - the map jumped sideways on entering edit or view, by the CellDesigner canvas fit's shift (every change re-fits the
//     file so its content starts near the corner: moving the leftmost compartment rewrites every place in the file);
//   - view mode showed the picture of before the move for a while.
// Each round here: Edit pressed in view mode (the editor must be usable within 500 ms); the leftmost compartment dragged
// on its membrane; view pressed 250 ms after letting go; Edit pressed again BACK_MS later. The map's place is compared by
// pixels on screenshots (the PDH complexes, away from the compartment moved): before and after the move in the editor,
// the editor against view mode at three moments, view mode against the editor opened next. At the end GitHub holds the
// last move.
// GitHub is played by this script: a save answered after PUT_MS, the file's path answered with the text before a save for
// STALE_MS after it (as GitHub's API does), the listing new at once.
//   node tests/edit-view-rounds.js [base address] [--local] --data=<clone of the site's data repository> [--file=<map file>]
// --local: the working tree's editor routed in. Env PUT_MS (2500), STALE_MS (15000), BACK_MS (900), FAIL_PUT (the nth save
// answered 502); --file: the map's text
// to start from (default the data repository's test-maps/kept-for-tests/pdh-compartments-celldesigner.xml, played as maps/pdh-celldesigner.xml); a .sbgn file is played as an SBGN-ML map of the
// owner's (the examples' extra/pdh-graphml/pdh-graphml.sbgn), its leftmost glyph moved
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var fs = require('fs'), path = require('path'), crypto = require('crypto'), { chromium } = require('playwright'), editorNow = require('./editor-now.js');
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0, pos = args.filter(function (a) { return a.slice(0, 2) !== '--'; });
var opt = function (k) { return (args.filter(function (a) { return a.indexOf('--' + k + '=') === 0; })[0] || '').slice(k.length + 3); };
var base = pos[0] || 'https://viewer-source.github.io/', data = opt('data');
if (!data) { console.log('usage: node tests/edit-view-rounds.js [base] [--local] --data=<clone of the data repository> [--file=<map>]'); process.exit(2); }
var PUT_MS = +(process.env.PUT_MS || 2500), STALE_MS = +(process.env.STALE_MS || 15000), BACK_MS = +(process.env.BACK_MS || 900), FAIL_PUT = +(process.env.FAIL_PUT || 0), fails = 0;
var gitSha = function (t) { var b = Buffer.from(t, 'utf8'); return crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob ' + b.length + '\0'), b])).digest('hex'); };
var SB = /\.sbgn$/.test(opt('file')), ID = SB ? 'pdh-sbgn' : 'pdh-celldesigner', PATH = 'maps/' + ID + (SB ? '.sbgn' : '.xml'), before = {}, putAt = 0, blobs = {}, puts = 0;   // --file=<...>.sbgn: the map as an SBGN-ML map of the owner's
var files = {}; files[PATH] = fs.readFileSync(opt('file') || path.join(data, 'test-maps/kept-for-tests/pdh-compartments-celldesigner.xml'), 'utf8');   // the PDH map with two compartments besides the mitochondrion, kept for the test (the site's own may change)
files['maps/' + ID + '.md'] = '---\ntitle: "Regulation of pyruvate dehydrogenase via PDK and PDP"\ntopic: "Pyruvate dehydrogenase"\ngroup: "CellDesigner"\norder: 18\n---\n';
Object.keys(files).forEach(function (k) { blobs[gitSha(files[k])] = files[k]; });
// the compartment moved: the one furthest left (its move re-fits the file); the region compared: the mitochondrion's
// (CellDesigner: its compartments; SBGN-ML: its glyphs with a box, the mitochondrion and processes left out)
var BOXRE = 'compartmentAlias id="ID"[\\s\\S]*?bounds x="([^"]*)" y="([^"]*)"';
var comps = [];
if (SB) {   // every glyph with a box of its own, read as XML (its notes and label come before its box)
  var xd = new (require('@xmldom/xmldom').DOMParser)().parseFromString(files[PATH], 'text/xml'), gl = xd.getElementsByTagName('glyph');
  for (var gi = 0; gi < gl.length; gi++) {
    var g = gl[gi], bb = null;
    for (var ch = g.firstChild; ch; ch = ch.nextSibling) if (ch.nodeName === 'bbox') bb = ch;
    if (bb && !/^(compartment|process|omitted process|uncertain process|association|dissociation|and|or|not|state variable|unit of information|cardinality)$/.test(g.getAttribute('class'))) comps.push([g.getAttribute('id'), +bb.getAttribute('x')]);
  }
} else { var re = /compartmentAlias id="([^"]+)"[\s\S]*?bounds x="([^"]*)"/g, mm; while ((mm = re.exec(files[PATH]))) comps.push([mm[1], +mm[2]]); }
var COMP = comps.filter(function (c) { return c[0] !== 'ca_n0'; }).sort(function (a, b) { return a[1] - b[1]; })[0][0];
(async function () {
  var b = await chromium.launch(), bad = 0, errs = [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, serviceWorkers: 'block' }), page = await ctx.newPage();
  page.setDefaultTimeout(90000); page.on('pageerror', function (e) { errs.push(e.message); });
  if (local) { var ed = editorNow(path.join(__dirname, '..')); await page.route(/\/editor\/editor\.js/, function (r) { return r.fulfill({ contentType: 'application/javascript', body: ed }); }); }
  if (local) await page.route(/\/renderers\/converter\/cd_edit\.js/, function (r) { return r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(path.join(__dirname, '../renderers/converter/cd_edit.js'), 'utf8') }); });
  await page.route('https://api.github.com/**', async function (route) {
    var r = route.request(), u = new URL(r.url()), m = u.pathname.match(/^\/repos\/([^/]+\/[^/]+)(\/.*)?$/);
    var json = function (st, o) { return route.fulfill({ status: st, contentType: 'application/json', body: JSON.stringify(o) }).catch(function () {}); };
    if (!m) return json(404, { message: 'Not Found' });
    var rest = m[2] || '', ref = u.searchParams.get('ref') || 'main';
    if (rest === '') return json(200, { permissions: { push: true } });
    if (/\.github\.io$/.test(m[1])) return json(404, { message: 'Not Found' });
    if (/dispatches$/.test(rest)) return route.fulfill({ status: 204, body: '' });
    var bl = rest.match(/^\/git\/blobs\/([0-9a-f]{40})$/);
    if (bl) return blobs[bl[1]] == null ? json(404, { message: 'Not Found' }) : json(200, { sha: bl[1], encoding: 'base64', content: Buffer.from(blobs[bl[1]]).toString('base64') });
    var c = rest.match(/^\/contents\/?(.*)$/); if (!c || ref !== 'main') return json(404, { message: 'Not Found' });
    var p = decodeURIComponent(c[1]);
    if (r.method() === 'PUT') {
      var t = Buffer.from(JSON.parse(r.postData()).content, 'base64').toString('utf8'); await new Promise(function (res) { setTimeout(res, PUT_MS); });
      if (puts + fails + 1 === FAIL_PUT && !fails) { fails++; return json(502, { message: 'Bad gateway' }); }   // FAIL_PUT: that save refused by GitHub, as a network fault
      before[p] = files[p]; files[p] = t; blobs[gitSha(t)] = t; puts++; putAt = Date.now(); return json(200, { content: { sha: gitSha(t), path: p } });
    }
    if (p === 'maps') return json(200, Object.keys(files).map(function (k) { return { type: 'file', name: k.split('/').pop(), path: k, sha: gitSha(files[k]) }; }));
    var text = Date.now() - putAt < STALE_MS && before[p] != null ? before[p] : files[p];
    if (text == null) return json(404, { message: 'Not Found' });
    if (/raw/.test(r.headers().accept || '')) return route.fulfill({ status: 200, contentType: 'text/plain', body: text });
    return json(200, { type: 'file', path: p, sha: gitSha(text), content: Buffer.from(text).toString('base64') });
  });
  // the map's place by pixels: a screenshot's box round the mitochondrion's content (from the editor's drawing, measured
  // once), and the shift of one screenshot against another that matches best, within 60 px (in the page, on canvases)
  var BOX = null;
  var shot = async function () { await page.mouse.move(3, 450); return (await page.screenshot()).toString('base64'); };
  var shift = function (a, c) { return page.evaluate(async function (o) {
    var load = function (s) { return new Promise(function (res) { var i = new Image(); i.onload = function () { var cv = document.createElement('canvas'); cv.width = i.width; cv.height = i.height; var x = cv.getContext('2d'); x.drawImage(i, 0, 0); var d = x.getImageData(0, 0, i.width, i.height).data, g = new Float32Array(i.width * i.height); for (var k = 0; k < g.length; k++) g[k] = (d[4 * k] + d[4 * k + 1] + d[4 * k + 2]) / 3; res({ w: i.width, g: g }); }; i.src = 'data:image/png;base64,' + s; }); };
    var A = await load(o.a), C = await load(o.c), B = o.box, R = 60, best = null;
    for (var dy = -R; dy <= R; dy += 1) for (var dx = -R; dx <= R; dx += 1) {
      var s = 0, n = 0;
      for (var y = B[1]; y < B[3]; y += 3) for (var x = B[0]; x < B[2]; x += 3) { s += Math.abs(A.g[y * A.w + x] - C.g[(y + dy) * C.w + x + dx]); n++; }
      s /= n; if (!best || s < best[2]) best = [dx, dy, s];
    }
    return [best[0], best[1], Math.round(best[2] * 10) / 10];
  }, { a: a, c: c, box: BOX }); };
  var still = function (what, a, c) { return shift(a, c).then(function (s) { ok(what, !s[0] && !s[1] && s[2] < 9, 'the map ' + (s[0] || s[1] ? 'moved by ' + s[0] + ', ' + s[1] + ' px' : 'not the same picture (difference ' + s[2] + ')')); }); };
  var ready = function () { return page.evaluate(function () { var x = document.querySelector('#m2-editwin button[data-make]'); return !!(x && x.offsetParent && !x.disabled && document.querySelector('.m2').classList.contains('m2-editing')); }); };
  var place = function (c) { return page.evaluate(function (o) { var c = o.c, re = o.re; var t = window.m2EditNow().text; if (o.sb) { var g = new DOMParser().parseFromString(t, 'text/xml').querySelector('glyph[id="' + c + '"]'), b = g && [].filter.call(g.children, function (x) { return x.localName === 'bbox'; })[0]; return b ? b.getAttribute('x') + ',' + b.getAttribute('y') : null; } var m = new RegExp(re.replace('ID', c)).exec(t); return m[1] + ',' + m[2]; }, { c: c, re: BOXRE, sb: SB }); };
  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.clear(); localStorage.setItem('atlas-edit-token', 'test-token'); localStorage.setItem('atlas-edit-level', 'full'); });
  await page.goto(await mapAddr.url(base + '#' + ID), { waitUntil: 'load' }); await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('#m2-list .m2-item.m2-on[data-key~="' + ID + '"]', { state: 'attached', timeout: 60000 }); await settle(page, 4000);
  var moves = [[-40, 0], [90, -60], [-50, 50]], lastText = null, leftAt = null, viewShot = await shot();
  for (var k = 0; k < moves.length; k++) {
    var R0 = 'round ' + (k + 1) + ': ', t0 = Date.now();
    await page.click('.m2-ri[data-win="edit"]');
    while (!(await ready()) && Date.now() - t0 < 30000) await settle(page, 30);
    var waitMs = Date.now() - t0;
    ok(R0 + 'the editor usable within 500 ms of Edit (' + waitMs + ' ms)', waitMs <= 500);
    if (!BOX) BOX = await page.$eval('#m2-img [data-n="ca_n0"]', function (g) { var q = g.getBoundingClientRect(); return [Math.round(q.left + q.width * 0.25), Math.round(q.top + 40), Math.round(q.right - 70), Math.round(q.bottom - 70)]; });
    var e0 = await shot();
    await still(R0 + 'the editor opens with the map where view mode had it', viewShot, e0);
    var Rc = await page.$eval('#m2-img [data-n="' + COMP + '"]', function (g) { var q = g.getBoundingClientRect(); return [q.left, q.top, q.width, q.height]; });
    var p0 = await place(COMP);
    if (k) ok(R0 + 'the editor opens the file as left, the move before in it (' + p0 + ', left ' + leftAt + ')', (await page.evaluate(function () { return window.m2EditNow().text; })) === lastText);
    var px = Rc[0] + 7, py = Rc[1] + Rc[3] / 2;   // on the membrane, as the owner took it
    await page.mouse.click(px, py); await settle(page, 300);
    await page.mouse.move(px, py); await page.mouse.down();
    await page.mouse.move(px + moves[k][0], py + moves[k][1], { steps: 40 }); await page.mouse.up();
    await settle(page, 250);
    var p1 = await place(COMP); leftAt = p1; lastText = await page.evaluate(function () { return window.m2EditNow().text; });
    ok(R0 + (SB ? 'the glyph' : 'the compartment') + ' moved in the file (' + p0 + ' to ' + p1 + ')', p1 !== p0);
    var e1 = await shot();   // the editor's picture after the move (the pointer moved off it)
    await page.click('.m2-ri[data-win="list"]'); var tv = Date.now();
    await settle(page, 100); await still(R0 + 'view mode at once: the map where the editor left it, the move shown', e1, await shot());
    await settle(page, 600); await still(R0 + 'view mode at 0.7 s: the same', e1, await shot());
    await settle(page, Math.max(0, BACK_MS - (Date.now() - tv) - 150)); viewShot = await shot();
    await still(R0 + 'view mode at ' + (BACK_MS / 1000) + ' s: the same', e1, viewShot);
  }
  await settle(page, PUT_MS * 2 + 4000);
  ok('saves made (' + puts + '): GitHub has the last move', files[PATH] === lastText);
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('WRONG ' + e.message); process.exit(1); });
