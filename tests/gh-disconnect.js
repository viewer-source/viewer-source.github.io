// Disconnect from GitHub and connect again while editing a site's map (core.js askOff, disconnect, the token's Connect):
// Disconnect is the window Switch where maps are saved (Cancel focused, Esc, Enter and a click beside it leave everything
// as it was); Work in this browser copies the maps here, says so in the window and takes the token out; moves made while
// disconnected are kept in the browser and saved when Work on GitHub is chosen with the token again, with no false
// "changed elsewhere" after saves made before the Disconnect; a map really changed
// elsewhere meanwhile is joined with them by element, as after a lost connection (a clash or a file that cannot be joined: GitHub's version kept beside as the other version, said in a window). GitHub is played by this script. On the root page, the
// tag map (CellDesigner); with the token out, no copy of places.tsv is left in this browser.
//   node tests/gh-disconnect.js [base address] [viewer folder: its editor served in place of the page's] [clone of the data repository]
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), crypto = require('crypto');
var M = require('./lib/messages.js');   // the editor's messages, wherever they are shown
require('./lib/show-hidden.js');   // the group Tests, left out of the demo's list (and of the copy into this browser), shown again for the test
var base = process.argv[2] || 'https://viewer-source.github.io/', local = process.argv[3], data = process.argv[4], bad = 0;
var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
if (!data) { console.log('usage: node tests/gh-disconnect.js <base address> <viewer folder or ""> <clone of the data repository>'); process.exit(2); }
var gitSha = function (t) { var b = Buffer.from(t, 'utf8'); return crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob ' + b.length + '\0'), b])).digest('hex'); };
var P = 'maps/test-tag-celldesigner.xml', files = {}, errs = [], G = { head: 'c0', trees: {}, blobs: {}, n: 0 };
files[P] = fs.readFileSync(path.join(data, P), 'utf8');
files['maps/test-tag-celldesigner.md'] = fs.readFileSync(path.join(data, 'maps/test-tag-celldesigner.md'), 'utf8');
var prot = function () { return (files[P].match(/<celldesigner:class>PROTEIN</g) || []).length; };
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage();
  if (local) {
    var ed = require('./editor-now.js')(local);
    await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
  }
  page.on('pageerror', function (e) { errs.push(e.message); });
  await page.route('https://api.github.com/**', async function (route) {
    var r = route.request(), u = new URL(r.url()), m = u.pathname.match(/^\/repos\/[^/]+\/[^/]+(\/.*)?$/), rest = m ? m[1] || '' : '', meth = r.method();
    var json = function (s, o) { return route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(o) }); };
    if (!m) return json(404, {});
    if (/dispatches$/.test(rest)) return route.fulfill({ status: 204, body: '' });
    if (rest === '') return json(200, { permissions: { push: true } });
    if (rest === '/contents/maps') return json(200, Object.keys(files).filter(function (p) { return /^maps\/[^/]+$/.test(p); }).map(function (p) { return { name: p.slice(5), path: p, type: 'file', sha: gitSha(files[p]) }; }));
    if (rest === '/git/ref/heads/main') return json(200, { object: { sha: G.head } });   // a commit of several files (own.js toSiteMany: a new map)
    if (/^\/git\/commits\//.test(rest) && meth === 'GET') return json(200, { sha: G.head, tree: { sha: 't-' + G.head } });
    if (rest === '/git/blobs' && meth === 'POST') { var bs = 'b' + (++G.n); G.blobs[bs] = Buffer.from(JSON.parse(r.postData()).content, 'base64').toString('utf8'); return json(201, { sha: bs }); }
    if (rest === '/git/trees' && meth === 'POST') { var ts = 'tree' + (++G.n); G.trees[ts] = JSON.parse(r.postData()).tree; return json(201, { sha: ts }); }
    if (rest === '/git/commits' && meth === 'POST') { var cs = 'c' + (++G.n); G.trees[cs] = G.trees[JSON.parse(r.postData()).tree]; return json(201, { sha: cs }); }
    if (rest === '/git/refs/heads/main') { G.head = JSON.parse(r.postData()).sha; (G.trees[G.head] || []).forEach(function (x) { if (x.sha === null) delete files[x.path]; else files[x.path] = x.content != null ? x.content : G.blobs[x.sha]; }); return json(200, { object: { sha: G.head } }); }
    var c = rest.match(/^\/contents\/([^?]+)/);
    if (c && meth === 'PUT') {
      var p = decodeURIComponent(c[1]), d = JSON.parse(r.postData());
      if (files[p] != null && d.sha !== gitSha(files[p])) return json(409, { message: 'test: sha does not match' });
      files[p] = Buffer.from(d.content, 'base64').toString('utf8');
      return json(200, { content: { sha: gitSha(files[p]) } });
    }
    if (c) {
      var p2 = decodeURIComponent(c[1]);
      if (files[p2] == null) return json(404, { message: 'Not Found' });
      if (/raw/.test(r.headers().accept || '')) return route.fulfill({ status: 200, contentType: 'text/plain', body: files[p2] });
      return json(200, { sha: gitSha(files[p2]), content: Buffer.from(files[p2]).toString('base64') });
    }
    return json(404, { message: 'Not Found' });
  });
  var status = function () { return M.status(page); };
  var tok = function () { return page.evaluate(function () { return localStorage.getItem('atlas-edit-token'); }); };
  var dlg = function () { return page.$('.m2-ask'); };
  var editOn = async function () { if (!(await page.$('#m2-editwin button[data-make="cd:PROTEIN"]:visible'))) await page.click('.m2-ri[data-win="edit"]'); await page.waitForSelector('#m2-editwin button[data-make="cd:PROTEIN"]', { state: 'visible', timeout: 30000 }); await settle(page, 1500); };   // the switch leaves editing
  var make = async function (x, y) { await editOn(); await page.click('#m2-editwin button[data-make="cd:PROTEIN"]'); await page.mouse.click(x, y); await settle(page, 900); await page.keyboard.press('Escape'); };
  // Work in this browser: the maps copied here, the window says so, OK; the switch's text returned
  var offline = async function () {
    await editOn(); await page.click('#m2-ed-gh-off'); await settle(page, 300); await page.click('.m2-ask-yes');
    await page.waitForSelector('.m2-ask-ok', { state: 'visible', timeout: 60000 }).catch(function () {});
    var t = await page.$eval('.m2-ask-done', function (x) { return x.textContent; }).catch(function () { return ''; });
    await page.click('.m2-ask-ok').catch(function () {}); await settle(page, 1500); return t;
  };
  // Work on GitHub, the token pasted
  var connect = async function () {
    await editOn(); await page.click('#m2-ed-gh-off'); await settle(page, 300); await page.click('.m2-ask-gh');
    await page.waitForSelector('.m2-ask-tin', { state: 'visible', timeout: 10000 }); await page.fill('.m2-ask-tin', 'test-token'); await page.keyboard.press('Enter');
    await settle(page, 6000); await page.click('.m2-ask-ok').catch(function () {}); await settle(page, 1500);
  };
  await page.goto(await mapAddr.url(base + '#test-tag-celldesigner'), { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.setItem('atlas-edit-token', 'test-token'); });
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 });
  if (!(await page.$('#m2-editwin button[data-make="cd:PROTEIN"]:visible'))) await page.click('.m2-ri[data-win="edit"]');
  await page.waitForSelector('#m2-editwin button[data-make="cd:PROTEIN"]', { state: 'visible', timeout: 30000 }); await settle(page, 2000);
  var n0 = prot();

  // 1. a save made while connected
  await make(800, 400); await settle(page, 6000);
  ok('1. connected: the protein saved to GitHub', prot() === n0 + 1, prot() + ' | ' + (await status()));

  // 2. Disconnect asks; Esc, Enter on Cancel and a click beside leave the token
  await page.click('#m2-ed-gh-off'); await settle(page, 300);
  ok('2. Disconnect opens a question, Cancel focused', !!(await dlg()) && (await page.evaluate(function () { return document.activeElement && document.activeElement.className; })) === 'm2-ask-no');
  await page.keyboard.press('Escape'); await settle(page, 200);
  ok('2. Esc: closed, still connected', !(await dlg()) && (await tok()) === 'test-token');
  await page.click('#m2-ed-gh-off'); await settle(page, 300); await page.keyboard.press('Enter'); await settle(page, 200);
  ok('2. Enter (on Cancel): closed, still connected', !(await dlg()) && (await tok()) === 'test-token');
  await page.click('#m2-ed-gh-off'); await settle(page, 300); await page.mouse.click(20, 880); await settle(page, 200);
  ok('2. a click beside: closed, still connected', !(await dlg()) && (await tok()) === 'test-token');
  // the circled i: its text in a window beside the dialog, level with its card; a click anywhere closes that window
  // only, the dialog stays; with none open, a click beside closes the dialog
  await page.click('#m2-ed-gh-off'); await settle(page, 300);
  var bx = async function (sel) { return page.$eval(sel, function (e) { var r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; }).catch(function () { return null; }); };
  ok('2. two cards of one height, each with a circled i', await page.evaluate(function () {
    var c = Array.prototype.map.call(document.querySelectorAll('.m2-ask-opt > button:first-child'), function (b) { return b.offsetHeight; });
    return c.length >= 1 && c.every(function (h) { return h === c[0]; }) && document.querySelectorAll('.m2-ask-opt .m2-itip').length === c.length;
  }));
  await page.click('.m2-ask-opt:last-of-type .m2-itip'); await settle(page, 200);
  var d = await bx('.m2-ask'), p = await bx('.m2-ipop'), o = await bx('.m2-ask-opt:last-of-type');
  ok('2. the circled i: its text beside the dialog, level with its card, not over it', !!(d && p && o) && p.l >= d.r && Math.abs(p.t - o.t) < 2, JSON.stringify([d, p, o]));
  await page.mouse.click(20, 880); await settle(page, 200);
  ok('2. a click beside with the text open: the text closed, the dialog kept', !(await page.$('.m2-ipop')) && !!(await dlg()));
  await page.click('.m2-ask-opt:last-of-type .m2-itip'); await settle(page, 200); await page.click('.m2-ask-opt:last-of-type .m2-itip'); await settle(page, 200);
  ok('2. the circled i again closes its text', !(await page.$('.m2-ipop')) && !!(await dlg()));
  await page.click('.m2-ask-opt:last-of-type .m2-itip'); await settle(page, 200); await page.keyboard.press('Escape'); await settle(page, 200);
  ok('2. Esc with the text open: the text closed, the dialog kept', !(await page.$('.m2-ipop')) && !!(await dlg()));
  await page.mouse.click(20, 880); await settle(page, 200);
  ok('2. then a click beside closes the dialog, still connected', !(await dlg()) && (await tok()) === 'test-token');
  await page.evaluate(function () { if (localStorage.getItem('atlas-places') === null) localStorage.setItem('atlas-places', JSON.stringify({ repo: 'kept', sha: null, text: 'kind\tid\tspace\tfolder\tposition\tname\tdeleted\n' })); });   // as a browser that read places.tsv keeps it
  var n1 = prot(), said = await offline();
  ok('2. Work in this browser: copied, said in the window, the token gone, GitHub unchanged', !(await dlg()) && !(await tok()) && /Working in this browser/.test(said) && /GitHub is unchanged/.test(said) && prot() === n1, said);
  ok('2. and no copy of places.tsv left in this browser', (await page.evaluate(function () { return localStorage.getItem('atlas-places'); })) === null);

  // 3. a move while disconnected stays in the browser; connected again it is saved, with no false clash
  await make(900, 450); await settle(page, 3000);
  ok('3. disconnected: the move not on GitHub', prot() === n0 + 1, String(prot()));
  ok('3. still in this browser after the move', !(await tok()), String(await tok()));
  await connect();
  ok('3. connected again: no false "changed elsewhere"', !/changed elsewhere|newer than/.test(await status()), await status());
  ok('3. the move made while disconnected saved', prot() === n0 + 2, prot() + ' | ' + (await status()));
  await make(950, 500); await settle(page, 6000);
  ok('3. saving goes on after', prot() === n0 + 3, String(prot()));

  // 4. changed on GitHub while disconnected, with a move here: connected again, the two joined by element as after a
  // lost connection (own.js moveBack, joinBack; merge.js): GitHub has both changes, nothing said, the map listed once
  await offline();
  await make(1000, 550); await settle(page, 2000);
  files[P] = files[P].replace('name="glycerol"', 'name="glycerol on GitHub"');
  await connect(); await settle(page, 2000);
  var back = await page.$eval('.m2-back', function (x) { return x.textContent; }).catch(function () { return ''; });
  ok('4. changed in both places: joined on GitHub, the move and GitHub\'s change both there', /name="glycerol on GitHub"/.test(files[P]) && prot() === n0 + 4, prot() + '/' + (n0 + 4));
  ok('4. joined without a clash: no window', !back, back);
  var named = async function () { return page.$$eval('#m2-list .m2-map:not(.m2-binned)', function (l) { return l.filter(function (x) { return /triacylglycerol/i.test(x.textContent); }).map(function (x) { var n = x.querySelector('.m2-name'), f = x.querySelector('.m2-fx'); return n && f && f.textContent.trim() ? n.textContent.trim() + '.' + f.textContent.trim() : x.textContent.trim(); }); }); };   // name.ext, as the row shows them apart
  var seen = async function () {
    if (!(await page.$('#m2-list .m2-map:visible'))) { await page.click('.m2-ri[data-win="list"]'); await settle(page, 500); }   // the list in the Edit window's place
    var tabs = await page.$$eval('button[data-space]', function (l) { return l.map(function (x) { return x.getAttribute('data-space'); }); }), all = [];
    if (!tabs.length) return named();
    for (var t = 0; t < tabs.length; t++) { await page.click('button[data-space="' + tabs[t] + '"]'); await settle(page, 500); all = all.concat(await named()); }   // the Website and GitHub tabs: each read
    return all;
  };
  var seen4 = await seen();
  ok('4. the map listed once, no other version beside it', seen4.filter(function (x) { return x === 'Triacylglycerol hydrolysis.xml'; }).length === 1 && !seen4.some(function (x) { return /other version/.test(x); }), seen4.join(' / '));

  // 4b. GitHub's file no longer read as XML: not joined; as a send after a lost connection, the move saved and GitHub's
  // version kept as '<map> (other version)' under the map, said in the window
  await offline();
  await make(1050, 600); await settle(page, 2000);
  var gh4b = files[P] = files[P].replace('</sbml>', '');
  await connect(); await settle(page, 3000);
  back = await page.$eval('.m2-back', function (x) { return x.textContent; }).catch(function () { return ''; });
  ok('4b. not joined: the move saved over GitHub\'s', prot() === n0 + 5 && /<\/sbml>/.test(files[P]), prot() + '/' + (n0 + 5));
  ok('4b. said in the window: could not be joined, the other version saved', /could not be joined/.test(back) && /other version/.test(back), back);
  await page.click('.m2-back .m2-ask-no').catch(function () {}); await settle(page, 500);
  var seen4b = await seen();
  ok('4b. the other version listed beside the map', seen4b.some(function (x) { return /other version/.test(x); }), seen4b.join(' / '));
  ok('4b. GitHub\'s version kept in it', Object.keys(files).some(function (k) { return k !== P && files[k] === gh4b; }), Object.keys(files).join());

  ok('no script errors', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
