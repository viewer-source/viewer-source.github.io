// Today's save paths, pinned before the restructuring changes them: GitHub, a folder on the computer, this browser's
// store. On the root page, Glycolysis (GraphML) moved by the arrow keys.
// 1. GitHub (played by this script, files from a clone of the site's data repository): a save refused as changed while
//    the file there is still the one last saved (another tab moved the branch) goes again on the new sha; a save refused
//    as changed by someone else is joined with their file (merge.js): silent where they changed another item, the reader's
//    version kept and said in the grey line where both changed one node; the browser's storage full for the kept drawing
//    does not stop a save.
// 2. A folder (the browser's private file system, handed out by showDirectoryPicker), no token: each move written into
//    the map's file there; a file changed by another program never overwritten (written beside it, -2); the folder gone
//    said, Choose a folder offered again.
// 3. This browser's store, no token and no folder: each move kept as a draft and shown again after a reload; the store
//    full said; the site's data cleared, the site's map comes back.
// What happens to the reader's version after a refusal as changed (kept beside the map): tests/save-clash.js.
//   node tests/save-paths.js <base address> <clone of the site's data repository> [--local]
// --local: the editor of the working tree routed into the live page, to check before a release.
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var engine = require('playwright')[process.env.BROWSER || 'chromium'], fs = require('fs'), path = require('path');   // BROWSER=webkit or firefox: the same test in another engine
var M = require('./lib/messages.js');   // the editor's messages, wherever they are shown
var NOISE = require('./lib/noise.js');   // what a browser reports that is no fault of the page
var base = process.argv[2] || 'https://viewer-source.github.io/';
var data = process.argv[3];
if (!data) { console.log('usage: node tests/save-paths.js <base address> <clone of the data repository>'); process.exit(2); }
var MAP = 'test-glycolysis-graphml', bad = 0, ED = process.argv.indexOf('--local') > 0 ? require('./editor-now.js')(path.join(__dirname, '..')) : null;
async function routeLocal(c) { if (ED) await c.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ED }); }); }
var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

function helpers(page) {
  var h = {};
  h.status = function () { return M.status(page); };
  h.now = function () { return page.evaluate(function () { var n = window.m2EditNow(); return n ? n.text : null; }); };
  h.edit = async function () {
    await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 });
    await page.click('.m2-ri[data-win="edit"]');
    await page.waitForFunction(function () { return !!(window.m2EditNow && window.m2EditNow()); }, null, { timeout: 30000 }); await settle(page, 1500);
  };
  h.leave = async function () { await page.click('.m2-ri[data-win="list"]'); await settle(page, 800); };
  h.move = async function () {
    var before = await h.now();
    var c = await page.$$eval('#m2-img [data-n]', function (l) { for (var g of l) { var r = g.getBoundingClientRect(); if (r.width > 20 && r.left > 300 && r.top > 100 && r.right < 1380 && r.bottom < 880) return [r.left + r.width / 2, r.top + r.height / 2]; } return null; });
    await page.keyboard.press('Escape'); await settle(page, 150);   // a second click on a selected node deselects it
    await page.mouse.click(c[0], c[1]); await settle(page, 300);
    for (var i = 0; i < 2; i++) { await page.keyboard.press('Shift+ArrowRight'); await settle(page, 120); }
    await settle(page, 400);
    if ((await h.now()) === before) console.log('note  a move changed nothing');
  };
  h.open = async function () { await page.goto(await mapAddr.url(base + '#' + MAP), { waitUntil: 'load' }); await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 }); await settle(page, 1500); };
  return h;
}

async function github(b) {
  console.log('-- GitHub');
  var page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [], h = helpers(page);
  page.on('pageerror', function (e) { if (!NOISE.test(e.message)) errs.push(e.message); });
  await routeLocal(page);
  var sha = {}, puts = [], body = {};
  await page.route('https://api.github.com/**', async function (route) {
    var r = route.request(), u = new URL(r.url()), m = u.pathname.match(/^\/repos\/[^/]+\/[^/]+(\/.*)?$/), rest = m ? m[1] || '' : '';
    var json = function (s, o) { return route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(o) }); };
    if (!m) return json(404, {});
    if (rest === '') return json(200, { permissions: { push: true } });
    var c = rest.match(/^\/contents\/(.+)$/);
    if (c && r.method() === 'PUT') {
      var p = decodeURIComponent(c[1]), d = JSON.parse(r.postData());
      puts.push({ path: p, sha: d.sha });
      if (sha[p] && d.sha !== sha[p]) return json(409, { message: 'test: sha does not match' });   // as GitHub: a save on an older version refused
      body[p] = Buffer.from(d.content, 'base64').toString('utf8'); sha[p] = 'saved' + puts.length;
      return json(200, { content: { sha: sha[p] } });
    }
    if (c) {
      var p2 = decodeURIComponent(c[1]), f = path.join(data, p2);
      var text = body[p2] != null ? body[p2] : fs.existsSync(f) && fs.statSync(f).isFile() ? fs.readFileSync(f, 'utf8') : null;
      if (text == null) return json(404, { message: 'Not Found' });
      if (!sha[p2]) sha[p2] = 'start';
      if (/raw/.test(r.headers().accept || '')) return route.fulfill({ status: 200, contentType: 'text/plain', body: text });
      return json(200, { sha: sha[p2], content: Buffer.from(text).toString('base64') });
    }
    if (/dispatches$/.test(rest)) return route.fulfill({ status: 204, body: '' });
    return json(404, { message: 'Not Found' });
  });
  await page.addInitScript(function () {   // the kept drawing's storage full on demand (window.__full)
    var set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (window.__full && k === 'atlas-edit-kept') throw new DOMException('test: full', 'QuotaExceededError'); return set.call(this, k, v); };
  });
  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.clear(); localStorage.setItem('atlas-edit-token', 'test-token'); });
  await h.open(); await h.edit();
  await h.move(); await settle(page, 5000);
  var p = puts.length ? puts[0].path : null;
  ok('a move saved', puts.length === 1 && body[p] === (await h.now()), puts.length + ' ' + p);

  // another tab saved the same file: the branch moved, the file as last saved
  sha[p] = 'branch-moved';
  await h.move(); var t2 = await h.now(); await settle(page, 6000);
  var after = puts.slice(1);
  ok('refused as changed, the file still ours: saved again on the new sha', after.length === 2 && after[0].sha !== 'branch-moved' && after[1].sha === 'branch-moved' && body[p] === t2,
    after.map(function (x) { return x.sha; }).join(','));
  ok('and nothing said', !/Not saved/.test(await h.status()), await h.status());

  // the kept drawing finds the browser's storage full: the save goes through all the same
  await page.evaluate(function () { window.__full = true; });
  var n0 = puts.length; await h.move(); var t3 = await h.now(); await settle(page, 5000);
  ok('storage full for the kept drawing: the save goes through', puts.length === n0 + 1 && body[p] === t3);
  ok('and nothing said', !/Not saved/.test(await h.status()), await h.status());
  await page.evaluate(function () { window.__full = false; });

  // someone else changed the file meanwhile (since b2816439 the three versions are joined by element, merge.js, never
  // written over). a. Another item changed there (a comment added): joined silently, their change and the move both saved.
  var other = body[p].replace(/<\/graphml>\s*$/, '<!-- another person -->\n</graphml>\n');
  sha[p] = 'someone-else'; body[p] = other;
  n0 = puts.length; await h.move(); var t4 = await h.now(); await settle(page, 4500);
  var grey = async function () { var l = await page.$$eval('#m2-list > .m2-wait', function (l) { return l.filter(function (x) { return x.offsetParent && !x.hidden; }).map(function (x) { return x.textContent; }).join(' | '); }); return l || M.waiting(page); };   // the one shown
  ok('changed by someone else elsewhere in the file: their change not written over', /<!-- another person -->/.test(body[p] || ''));
  ok('and the move joined in', (body[p] || '').replace('<!-- another person -->\n', '').replace(/\n$/, '') === t4.replace('<!-- another person -->\n', '').replace(/\n$/, ''));
  ok('silently', !(await grey()) && !/Not saved/.test(await h.status()), (await grey()) + ' | ' + (await h.status()));
  // b. The node the reader moves changed there too, its colour (a position alone changed on both sides is no clash by
  // design: merge.js, the reader's place kept), and no copy of their version can be made beside it (the Git Data API is
  // not played here): no dead end, the reader's version of the node saved, theirs in the file's history, said in the
  // grey line, not in red
  var L2 = t2.split('\n'), L3 = t3.split('\n'), gi = L2.findIndex(function (l, i) { return /<y:Geometry /.test(l) && l !== L3[i]; });
  var BL = body[p].split('\n'), fi = gi + 1, mineFill = BL[fi]; BL[fi] = BL[fi].replace(/color="#[0-9A-Fa-f]{6}"/, 'color="#FFEEAA"'); var theirs = BL[fi];
  sha[p] = 'someone-else-2'; body[p] = BL.join('\n');
  n0 = puts.length; await h.move(); var t4b = await h.now(); await settle(page, 4500);
  var said = await grey(), BS = (body[p] || '').split('\n');
  ok('the same node changed by someone else: the reader\'s version of it saved', gi > 0 && /<y:Fill /.test(mineFill) && theirs !== mineFill && BS[fi] === mineFill && BS[gi] === t4b.split('\n')[gi], gi + ' ' + (BS[fi] || '').trim());
  ok('and said in the grey line, not in red', /also changed elsewhere\. Joined, yours kept where they differ\. The other version is in the map’s history/.test(said) && !/Not saved/.test(await h.status()), said + ' | ' + (await h.status()));
  await h.move(); var t5 = await h.now(); await settle(page, 5000);
  ok('after it, editing saves as before', body[p] === t5, (puts.length - n0) + ' saves');
  ok('no script error', !errs.length, errs.join(' | '));
  await page.close();
}

async function folder(b) {
  console.log('-- Folder');
  if ((process.env.BROWSER || 'chromium') !== 'chromium') { console.log('skip  this engine has no folder picker (Safari, Firefox): the page offers Download the map instead'); return; }
  var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage(), errs = [], h = helpers(page);
  page.on('pageerror', function (e) { if (!NOISE.test(e.message)) errs.push(e.message); });
  await routeLocal(ctx);
  await page.addInitScript(function () {
    window.showDirectoryPicker = function () { return navigator.storage.getDirectory().then(function (r) { return r.getDirectoryHandle('maps', { create: true }); }); };
  });
  var files = function () {
    return page.evaluate(function () {
      return navigator.storage.getDirectory().then(function (r) { return r.getDirectoryHandle('maps'); }).then(function (d) {
        var it = d.values(), out = {};
        return (function n() { return it.next().then(function (x) { if (x.done) return out; if (x.value.kind !== 'file') return n(); return x.value.getFile().then(function (f) { return f.text(); }).then(function (t) { out[x.value.name] = t; return n(); }); }); })();
      }).catch(function (e) { return { error: String(e) }; });
    });
  };
  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.clear(); });
  await h.open(); await h.edit();
  await h.move(); await settle(page, 2000);
  await M.chooseFolder(page); await settle(page, 3000);
  var f = await files(), names = Object.keys(f), t1 = await h.now();
  ok('folder chosen: the map written there', names.length === 1 && f[names[0]] === t1, names.join(','));
  var nm = names[0];
  await h.move(); await settle(page, 3000);
  var t2 = await h.now(); f = await files();
  ok('the next move written into the same file', Object.keys(f).length === 1 && f[nm] === t2);
  var mark = t2.replace(/<\/graphml>\s*$/, '<!-- changed in yEd -->\n</graphml>\n');
  await page.evaluate(function (a) {
    return navigator.storage.getDirectory().then(function (r) { return r.getDirectoryHandle('maps'); }).then(function (d) { return d.getFileHandle(a[0]); })
      .then(function (fh) { return fh.createWritable(); }).then(function (w) { return w.write(a[1]).then(function () { return w.close(); }); });
  }, [nm, mark]);
  await settle(page, 1100);   // a later modification time
  await h.move(); await settle(page, 3000);
  var t3 = await h.now(), beside = nm.replace(/(\.[^.]+)$/, '-2$1'); f = await files();
  ok('a file changed by another program is not overwritten', f[nm] === mark);
  ok('the move written beside it', f[beside] === t3, Object.keys(f).join(','));
  await page.evaluate(function () { return navigator.storage.getDirectory().then(function (r) { return r.removeEntry('maps', { recursive: true }); }); });
  await h.move(); await settle(page, 3000);
  ok('the folder gone: said', /Not saved to the folder/.test(await h.status()), await h.status());
  ok('and the dot on the Edit button while it lasts', /Not saved to the folder/.test((await M.marks(page)).save || ''));
  ok('no script error', !errs.length, errs.join(' | '));
  await ctx.close();
}

async function browser(b) {
  console.log('-- This browser');
  var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage(), errs = [], h = helpers(page);
  page.on('pageerror', function (e) { if (!NOISE.test(e.message)) errs.push(e.message); });
  await routeLocal(ctx);
  await page.addInitScript(function () {   // the store full on demand (window.__full): IndexedDB refuses a draft
    var put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function () { if (window.__full && this.name === 'maps') throw new DOMException('test: full', 'QuotaExceededError'); return put.apply(this, arguments); };
  });
  var draft = async function () {   // kept under the map's ID (book/map-ids-book/key.md, 4b-2), under its list id before
    var ids = [await mapAddr.hash(page, MAP), MAP];
    return page.evaluate(function (ids) {
      return new Promise(function (res) {
        var r = indexedDB.open('atlas-edit-drafts');
        r.onsuccess = function () { var d = r.result; if (!d.objectStoreNames.contains('maps')) { d.close(); return res(null); } var st = d.transaction('maps').objectStore('maps'), q = st.get(ids[0]); q.onsuccess = function () { if (q.result || ids[0] === ids[1]) { d.close(); return res(q.result ? q.result.text : null); } var q2 = st.get(ids[1]); q2.onsuccess = function () { d.close(); res(q2.result ? q2.result.text : null); }; q2.onerror = function () { d.close(); res(null); }; }; q.onerror = function () { d.close(); res(null); }; };
        r.onerror = function () { res(null); };
      });
    }, ids);
  };
  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.clear(); localStorage.setItem('atlas-keep-active', '{"ms":600000}'); });   // the bar's ten minutes reached (first-visit.js checks the count)
  await h.open(); await h.edit();
  var t0 = await h.now();
  await h.move(); await settle(page, 2500);
  var t1 = await h.now();
  ok('a move kept as a draft in this browser', (await draft()) === t1 && t1 !== t0);
  await page.reload({ waitUntil: 'load' }); await settle(page, 2500);
  ok('after a reload the bar says the draft is kept here', await page.$eval('#m2-keepbar', function (e) { return !e.hidden && /kept in this browser only/.test(e.textContent); }).catch(function () { return false; }));
  if (!(await page.$('#m2-editwin:visible'))) await h.edit(); else await page.waitForFunction(function () { return !!(window.m2EditNow && window.m2EditNow()); }, null, { timeout: 30000 });
  ok('and editing goes on from it', (await h.now()) === t1);
  await page.evaluate(function () { window.__full = true; });
  await h.move(); await settle(page, 2500);
  ok('the store full: said', /Not kept in this browser/.test(await h.status()), await h.status());
  ok('the draft before it left as it was', (await draft()) === t1);
  await page.evaluate(function () { window.__full = false; });
  await h.leave();
  await page.evaluate(function () {   // the site's data cleared, as the browser's settings do (any engine)
    localStorage.clear(); sessionStorage.clear();
    return new Promise(function (res) { var q = indexedDB.deleteDatabase('atlas-edit-drafts'); q.onsuccess = q.onerror = q.onblocked = function () { res(); }; });
  });
  await page.reload({ waitUntil: 'load' }); await settle(page, 2500);
  ok("the site's data cleared: no draft shown, no bar", await page.$eval('#m2-keepbar', function (e) { return e.hidden; }).catch(function () { return true; }));
  await h.edit();
  ok("and editing starts from the site's map", (await h.now()) === t0);
  ok('no script error', !errs.length, errs.join(' | '));
  await ctx.close();
}

(async function () {
  var b = await engine.launch();
  await github(b); await folder(b); await browser(b);
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
