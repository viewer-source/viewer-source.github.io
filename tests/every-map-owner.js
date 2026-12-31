// Every map of both tabs (Website and GitHub) opened by the owner connected, on the live site: each map's picture drawn
// in view mode, after two reloads, after Edit pressed, and after two reloads in edit mode; no write to GitHub at any
// point. GitHub is played by this script with the data repository's real files (each read answered by `gh api`, held
// back DELAY ms, default 600), the repository said writable; every write is recorded and never sent.
// The lists read first: the site opened, the GitHub tab's rows waited for until no more arrive for 30 s. Then each map
// by its own address in a fresh tab (the token kept, nothing of the tab before; PAR at once, default 4, each in its own
// browser profile, the owner's maps read into it first): view, two reloads, Edit pressed (20 s later, and once editing), two reloads in edit mode (20 s later, and once
// editing again). A look waits
// up to WAIT ms (default 20000) for the picture, then checks it still there 1 s later.
// Cold start (--cold): a new browser, every GitHub answer held back COLD ms (default 5000), the first map of each tab
// opened by its address before the owner's maps have arrived, Edit pressed at once, then the same looks.
// Case: a counter of the picture queue shared the name of the held Website pair, so once a pair was held
// every picture waited for ever and maps stood blank after reloads.
//   node tests/every-map-owner.js [base address] [--cold] [--only=<id,...>] [--local]   (needs gh with read access to the data repository;
//   --local: the working tree's editor in the live page)
var { chromium } = require('playwright'), cp = require('child_process');
var args = process.argv.slice(2), cold = args.indexOf('--cold') >= 0, local = args.indexOf('--local') >= 0, localEd = null;
var base = args.filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/';
var only = (args.filter(function (a) { return a.indexOf('--only=') === 0; })[0] || '').slice(7).split(',').filter(Boolean);
var DELAY = cold ? +(process.env.COLD || 5000) : +(process.env.DELAY || 600), WAIT = +(process.env.WAIT || 20000), EDITWAIT = +(process.env.EDITWAIT || (cold ? 1800000 : 240000));
var bad = 0, writes = [], cache = {};
var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
function gh(pq, raw) {   // a read of GitHub, answered once per address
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
  await ctx.addInitScript(function () { try { localStorage.setItem('atlas-remind-off', '{"site":1}'); } catch (e) {} });   // the website window kept off: the owner edits
  if (local) { localEd = localEd || require('./editor-now.js')(require('path').join(__dirname, '..')); await ctx.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: localEd }); }); }
  await ctx.route('https://api.github.com/**', async function (route) {
    var r = route.request(), u = new URL(r.url());
    if (r.method() !== 'GET' && r.method() !== 'HEAD') {
      writes.push({ cx: ctx, w: r.method() + ' ' + u.pathname });
      var c = /\/contents\//.test(u.pathname);
      return route.fulfill({ status: c ? 200 : 204, contentType: 'application/json', body: c ? JSON.stringify({ content: { sha: 'test' + writes.length } }) : '' });
    }
    if (/^\/repos\/[^/]+\/[^/]+$/.test(u.pathname)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ permissions: { push: true } }) });
    await new Promise(function (s) { setTimeout(s, DELAY); });
    var raw = /raw/.test(r.headers().accept || ''), x = await gh(u.pathname.slice(1) + u.search, raw);
    return route.fulfill({ status: x.status, contentType: raw ? 'text/plain' : 'application/json', body: x.body }).catch(function () {});
  });
  var p = await ctx.newPage();
  await p.goto(base, { waitUntil: 'load' });
  await p.evaluate(function () { localStorage.setItem('atlas-edit-token', 'test-token'); localStorage.setItem('atlas-edit-level', 'full'); });
  await p.close();
  return ctx;
}
async function browser() { var b = await chromium.launch(); return { b: b, ctx: await context(b) }; }
function shown(page) { return page.evaluate(function () {   // the map's picture there and not empty
  var g = document.querySelector('.m2'), i = document.getElementById('m2-img');
  var on = !!i && i.style.visibility !== 'hidden' && getComputedStyle(i).display !== 'none' && i.getBoundingClientRect().width > 50 &&
    (i.tagName === 'IMG' ? i.complete && i.naturalWidth > 0 : i.tagName === 'CANVAS' ? i.width > 0 : !!i.querySelector('[data-n], path, rect, text'));
  var t = document.getElementById('m2-title'); return { on: on, editing: !!g && g.classList.contains('m2-editing'), hash: location.hash, title: t ? t.textContent.trim() : '' };
}).catch(function () { return { on: false }; }); }
async function look(page, what, t0) {   // the picture within WAIT ms of t0, still there 1 s later
  var s = { on: false }; while (Date.now() - t0 < WAIT) { s = await shown(page); if (s.on) break; await page.waitForTimeout(500); }
  if (s.on) { await page.waitForTimeout(1000); s = await shown(page); }
  return s;
}
async function tabs(page) {   // the owner's maps arrived: the Website and GitHub tabs shown
  return page.waitForFunction(function () { var b = [].slice.call(document.querySelectorAll('.m2-space-sw button')).map(function (x) { return x.textContent.trim(); }); return b.indexOf('Website') >= 0 && b.indexOf('GitHub') >= 0; }, null, { timeout: 240000 }).then(function () { return true; }, function () { return false; });
}
function clickTab(page, name) { return page.evaluate(function (n) { var b = [].slice.call(document.querySelectorAll('.m2-space-sw button')).filter(function (x) { return x.textContent.trim() === n; })[0]; if (b && b.getAttribute('aria-pressed') !== 'true') b.click(); return !!b; }, name); }
async function settled(page) {   // the GitHub tab's rows once no more arrive for 30 s (the owner's maps are read file by file)
  var n = -1, since = Date.now(), t0 = Date.now();
  while (Date.now() - t0 < 900000) { var c = (await rows(page)).length; if (c !== n) { n = c; since = Date.now(); } else if (n > 0 && Date.now() - since > 30000) break; await page.waitForTimeout(5000); }
  return rows(page);
}
function rows(page) { return page.evaluate(function () { return [].slice.call(document.querySelectorAll('#m2-list .m2-map[data-id]')).filter(function (r) { return !r.classList.contains('m2-binned'); }).map(function (r) { return { id: r.dataset.id, name: r.textContent.trim().slice(0, 60) }; }); }); }
async function sweep(page, label, open) {   // eight looks on one map; open() brings it up in view mode
  var mine = function () { return writes.filter(function (x) { return x.cx === page.context(); }); }, w0 = mine().length, res = [], t0 = Date.now();
  await open(); t0 = Date.now(); res.push(['view', await look(page, '', t0)]);
  for (var k = 1; k <= 2; k++) { t0 = Date.now(); await page.reload({ waitUntil: 'load' }); res.push(['view reload ' + k, await look(page, '', t0)]); }
  t0 = Date.now();
  var e = await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'visible', timeout: 30000 }).then(function (x) { return x; }, function () { return null; });
  if (e) await e.click();
  res.push(['Edit pressed, 20 s later', await look(page, '', t0)]);   // the picture kept while the owner's maps are read
  await page.waitForFunction(function () { return document.querySelector('.m2').classList.contains('m2-editing'); }, null, { timeout: EDITWAIT }).catch(function () {});
  t0 = Date.now(); res.push(['Edit, editing', await look(page, '', t0)]);
  for (k = 1; k <= 2; k++) {   // the picture 20 s after the reload; then editing again once the owner's maps are read
    t0 = Date.now(); await page.reload({ waitUntil: 'load' }); var r1 = await look(page, '', t0);
    await page.waitForFunction(function () { return document.querySelector('.m2').classList.contains('m2-editing'); }, null, { timeout: EDITWAIT }).catch(function () {});
    var r2 = await look(page, '', Date.now()); r1.editing = r2.editing; res.push(['edit reload ' + k, r1]); res.push(['edit reload ' + k + ', editing', r2]);
  }
  var last = res[res.length - 1][1], other = res.filter(function (r) { return r[1].on && last.on && last.editing && r[1].title !== last.title; });   // the title at every look the one shown once editing: the list's name may differ from the map's title
  var miss = res.filter(function (r) { return !r[1].on; }), noEdit = res.filter(function (r) { return /editing$/.test(r[0]); }).filter(function (r) { return !r[1].editing; });
  ok(label + ': drawn at all 8 looks', !miss.length, miss.map(function (r) { return r[0] + ' ' + (r[1].hash || ''); }).join(', '));
  ok(label + ': the map asked for at every look drawn (not another one)', !other.length, other.map(function (r) { return r[0] + ' showed ' + r[1].title; }).join(', '));
  ok(label + ': editing after Edit and both edit reloads', !noEdit.length, noEdit.map(function (r) { return r[0]; }).join(', '));
  ok(label + ': no write', mine().length === w0, mine().slice(w0).map(function (x) { return x.w; }).join(', '));
}
(async function () {
  var B = await browser(), errs = [];
  var fresh = async function () { var p = await B.ctx.newPage(); p.on('pageerror', function (e) { errs.push(e.message); }); p.on('dialog', function (d) { d.accept().catch(function () {}); }); return p; };
  if (cold) {   // the first map of each tab by its address, before the owner's maps arrive
    var p0 = await fresh(), D0 = DELAY; DELAY = 600; await p0.goto(base, { waitUntil: 'load' }); await tabs(p0);   // the lists read at the usual pace first
    var firsts = [];
    await clickTab(p0, 'GitHub'); var g0 = (await settled(p0))[0]; await clickTab(p0, 'Website'); await p0.waitForTimeout(2500); var w0 = (await rows(p0))[0];
    if (w0) firsts.push(['Website', w0]); if (g0) firsts.push(['GitHub', g0]); DELAY = D0;
    await p0.close(); await B.b.close();
    for (var f of firsts) {
      cache = {}; B = await browser();   // a new browser: nothing read before
      var pc = await fresh();
      await sweep(pc, 'cold, ' + f[0] + ' ' + f[1].name + ' (' + base + '#' + f[1].id.replace(/@site$/, '') + ')', function () { return pc.goto(base + '#' + f[1].id.replace(/@site$/, ''), { waitUntil: 'load' }); });
      await pc.close(); await B.b.close();
    }
  } else {
    var p = await fresh(); await p.goto(base, { waitUntil: 'load' });
    ok('the owner\'s maps arrived (Website and GitHub tabs)', await tabs(p));
    var list = {};
    await clickTab(p, 'GitHub'); list.GitHub = await settled(p);
    await clickTab(p, 'Website'); await p.waitForTimeout(2500); list.Website = await rows(p);
    ['Website', 'GitHub'].forEach(function (n) { console.log('      ' + n + ': ' + list[n].length + ' maps' + (n === 'Website' ? ' (' + list[n].map(function (m) { return m.id; }).join(' ') + ')' : '')); });
    await p.close();
    var todo = [];   // each map by its own address in a fresh tab, as a reload or a link opens it; PAR at once, each in its own browser profile
    ['Website', 'GitHub'].forEach(function (t) { list[t].forEach(function (m) { if (!only.length || only.indexOf(m.id.replace(/@site$/, '')) >= 0) todo.push([t, m]); }); });
    var PAR = +(process.env.PAR || 4), ctxs = [B.ctx];
    while (ctxs.length < PAR) ctxs.push(await context(B.b));
    // each further profile reads the owner's maps once before its first map, as the first one did with the lists: a map by
    // its address in a new browser waits for all of them (atlas-app.html privHold), 55-75 s at this script's pace, so a
    // profile left cold failed every look of its first map at 20 s while the first profile's passed (the cold case: --cold)
    await Promise.all(ctxs.slice(1).map(async function (cx) { var w = await cx.newPage(); await w.goto(base, { waitUntil: 'load' }); await tabs(w); await clickTab(w, 'GitHub'); await settled(w); await w.close(); }));
    await Promise.all(ctxs.map(async function (cx) {
      for (var job; (job = todo.shift());) {
        var pg = await cx.newPage(); pg.on('pageerror', function (e) { errs.push(e.message); }); pg.on('dialog', function (d) { d.accept().catch(function () {}); });
        var addr = base + '#' + job[1].id.replace(/@site$/, '');   // a Website row's ID carries @site; its address is the map's own
        await sweep(pg, job[0] + ' ' + job[1].name + ' (' + addr + ')', function () { return pg.goto(addr, { waitUntil: 'load' }); });
        await pg.close();
      }
    }));
  }
  ok('no page errors', !errs.length, errs.slice(0, 5).join(' | '));
  ok('no write in the whole run', !writes.length, writes.map(function (x) { return x.w; }).join(', '));
  await B.b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
