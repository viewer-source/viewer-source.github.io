// An element's identifier saved by the owner and read back: on Glycolysis, cardiac muscle (Website; its working map
// maps/sample-glycolysis-cardiac.sbgn), the owner connected, a ChEBI ID added in Properties to a simple chemical that
// lacks it; the save written to the working map with the ID under bqbiol:is; then the page reloaded, and a new browser
// with nothing kept, each reading the saved file back: the ID shown in the element's Identifiers both times. GitHub is
// played by this script with the data repository's real files (each read answered by `gh api`, held back DELAY ms,
// default 300), the file once saved answered with what was saved; writes are recorded, never sent.
// Case: the process identifiers taken out of the owner's maps on the fallback night, the element ones to stay.
//   node tests/annotation-save.js [base address]   (needs gh with read access to the data repository)
var { chromium } = require('playwright'), cp = require('child_process');
var settle = require('./lib/settle.js');
var base = process.argv.slice(2).filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/';
var DELAY = +(process.env.DELAY || 300), MAP = 'rcrkbg8v', WORK = 'maps/sample-glycolysis-cardiac.sbgn';
var IDS = ['CHEBI:15422', 'CHEBI:16761', 'CHEBI:18367', 'CHEBI:15378', 'CHEBI:16236'];   // ATP, ADP, phosphate, H+, ethanol: one the node lacks
var bad = 0, ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
var cache = {}, saved = null, writes = [];
function gh(pq, raw) {
  var k = (raw ? 'R' : 'J') + pq; if (cache[k]) return cache[k];
  return cache[k] = new Promise(function (res) {
    var a = ['api', '-i', pq]; if (raw) a.splice(1, 0, '-H', 'Accept: application/vnd.github.raw');
    cp.execFile('gh', a, { maxBuffer: 1 << 28 }, function (e, out) {
      out = String(out || ''); var i = out.indexOf('\r\n\r\n'); if (i < 0) i = out.indexOf('\n\n');
      var st = +(out.slice(0, i).match(/HTTP\/[\d.]+ (\d+)/) || [0, e ? 404 : 200])[1];
      res({ status: st, body: out.slice(i).replace(/^\s+/, '') });
    });
  });
}
async function context(b) {
  var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } });
  await ctx.addInitScript(function () { try { localStorage.setItem('atlas-remind-off', '{"site":1}'); } catch (e) {} });
  await ctx.route('https://api.github.com/**', async function (route) {
    var r = route.request(), u = new URL(r.url()), raw = /raw/.test(r.headers().accept || '');
    if (r.method() !== 'GET' && r.method() !== 'HEAD') {
      var c = u.pathname.match(/\/contents\/(.+)$/), body = {}; try { body = JSON.parse(r.postData() || '{}'); } catch (e) {}
      if (c) { var p = decodeURIComponent(c[1]); writes.push(p); if (p === WORK && body.content) saved = Buffer.from(body.content, 'base64').toString('utf8'); }
      return route.fulfill({ status: c ? 200 : 204, contentType: 'application/json', body: c ? JSON.stringify({ content: { sha: 'test' + writes.length, path: c && decodeURIComponent(c[1]) }, commit: { sha: 'c' + writes.length } }) : '' });
    }
    if (/^\/repos\/[^/]+\/[^/]+$/.test(u.pathname)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ permissions: { push: true } }) });
    await new Promise(function (s) { setTimeout(s, DELAY); });
    if (saved && (decodeURIComponent(u.pathname).indexOf('/contents/' + WORK) >= 0 || /\/git\/blobs\/test\d+$/.test(u.pathname))) {   // the file as saved
      if (raw) return route.fulfill({ status: 200, contentType: 'text/plain', body: saved });
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ name: WORK.split('/').pop(), path: WORK, sha: 'test' + writes.length, encoding: 'base64', content: Buffer.from(saved).toString('base64') }) });
    }
    var x = await gh(u.pathname.slice(1) + u.search, raw);
    return route.fulfill({ status: x.status, contentType: raw ? 'text/plain' : 'application/json', body: x.body }).catch(function () {});
  });
  var p = await ctx.newPage(); await p.goto(base, { waitUntil: 'load' });
  await p.evaluate(function () { localStorage.setItem('atlas-edit-token', 'test-token'); localStorage.setItem('atlas-edit-level', 'full'); });
  await p.close();
  return ctx;
}
(async function () {
  var b = await chromium.launch(), errs = [];
  var page, ctx = await context(b);
  var fresh = async function (cx) { page = await cx.newPage(); page.on('pageerror', function (e) { errs.push(e.message); }); page.on('dialog', function (d) { d.accept().catch(function () {}); }); };
  var editing = function () { return page.waitForFunction(function () { return document.querySelector('.m2').classList.contains('m2-editing'); }, null, { timeout: 300000 }).then(function () { return settle(page, 1500).then(function () { return true; }); }, function () { return false; }); };
  var openEdit = async function () {
    await page.goto('about:blank'); await page.goto(base + '#' + MAP, { waitUntil: 'load' });
    await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'visible', timeout: 60000 });
    if (!(await page.evaluate(function () { return document.querySelector('.m2').classList.contains('m2-editing'); }))) await page.click('.m2-ri[data-win="edit"]');
    return editing();
  };
  var text = function () { return page.evaluate(function () { return window.m2EditNow ? window.m2EditNow().text : ''; }); };
  var nodeAt = function (id) { return page.$eval('#m2-img [data-n="' + id + '"]', function (g) { var r = g.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }).catch(function () { return null; }); };
  var click = async function (P) { await page.keyboard.press('Escape'); await page.mouse.click(10, 880); await page.mouse.click(P[0], P[1]); await settle(page, 700); };
  var items = async function () {
    var m = await page.$('.m2-ed-pmore'); if (m && (await m.getAttribute('aria-expanded')) === 'false') { await m.click(); await settle(page, 300); }
    return page.$$eval('.m2-ed-prefs', function (l) { var t = l[0]; if (!t || t.hidden || t.closest('[hidden]')) return null;
      return Array.from(t.querySelectorAll('.m2-ed-prefl tr')).map(function (r) { return r.textContent.replace(/\s+/g, ' ').trim(); }); });
  };
  var paste = async function (v) {
    if (await page.$eval('.m2-ed-padd', function (r) { return r.hidden; })) { await page.click('.m2-ed-pplus'); await settle(page, 200); }
    await page.fill('.m2-ed-pin', v); await page.press('.m2-ed-pin', 'Enter'); await settle(page, 1200);
  };
  var glyph = function (t, id) { var m = new RegExp('<(?:\\w+:)?glyph\\b[^>]*\\bid="' + id + '"[\\s\\S]*?</(?:\\w+:)?glyph>').exec(t); return m ? m[0] : ''; };

  await fresh(ctx);
  ok('1. the working map opened and editing', await openEdit());
  var t0 = await text(), node = null, id = null;
  var chems = (t0.match(/<(?:\w+:)?glyph\b[^>]*class="simple chemical"[^>]*>/g) || []).map(function (g) { return /\bid="([^"]+)"/.exec(g)[1]; });
  for (var k = 0; k < chems.length && !node; k++) {
    if (!(await nodeAt(chems[k]))) continue;
    var g = glyph(t0, chems[k]); id = IDS.filter(function (x) { return g.indexOf(x) < 0; })[0]; if (id) node = chems[k];
  }
  ok('1. a simple chemical on screen lacking one of the IDs', !!node, chems.length + ' chemicals');
  var label = node ? ((/<(?:\w+:)?label\b[^>]*text="([^"]*)"/.exec(glyph(t0, node)) || [])[1] || node) : '';
  writes.length = 0; saved = null;
  await click(await nodeAt(node)); await paste(id);
  var t1 = await text(), g1 = glyph(t1, node);
  ok('2. ' + label + ': ' + id + ' added under bqbiol:is', /<bqbiol:is[\s>]/.test(g1) && g1.indexOf('identifiers.org/' + id) >= 0, g1.slice(0, 300));
  for (var w = 0; w < 30 && !saved; w++) await page.waitForTimeout(1000);
  ok('2. saved to ' + WORK, !!saved && writes.every(function (x) { return x === WORK; }), writes.join(', ') || 'no save');
  ok('2. the saved file holds ' + id + ' on ' + label, !!saved && glyph(saved, node).indexOf('identifiers.org/' + id) >= 0);
  await page.reload({ waitUntil: 'load' });
  ok('3. reload: editing again', await editing());
  var P = await nodeAt(node); if (P) await click(P);
  var I = P ? await items() : null;
  ok('3. reload: ' + id + ' in ' + label + '\'s Identifiers', !!I && I.some(function (x) { return x.indexOf(id) >= 0; }), JSON.stringify(I));
  await page.close(); await ctx.close();
  ctx = await context(b); await fresh(ctx);   // a new browser profile: nothing kept, the file read from GitHub as saved
  ok('4. a new browser: the working map opened and editing', await openEdit());
  P = await nodeAt(node); if (P) await click(P);
  I = P ? await items() : null;
  ok('4. a new browser: ' + id + ' in ' + label + '\'s Identifiers', !!I && I.some(function (x) { return x.indexOf(id) >= 0; }), JSON.stringify(I));
  ok('no page errors', !errs.length, errs.slice(0, 5).join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
