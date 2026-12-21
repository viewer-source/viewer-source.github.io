// The two Activity Flow views turn the map's file, what you see is what you get: on an Activity Flow SBGN-ML map,
// Reduced notation view writes a Process Description file (each activity its entity, the influences as stimulation,
// inhibition and modulation between entities), one undo step; SBGN AF view writes Activity Flow again. On a map that
// holds a process, SBGN AF view is refused, said with its reason, and the file is left as it was. Full editing, no
// token (the change kept as a draft in this browser).
//   node tests/af-view-turn.js [base address] [--local] [AF map id] [map id with a process]
var path = require('path'), fs = require('fs'), { chromium } = require('playwright'), editorNow = require('./editor-now.js'), OM = require('./lib/open-map.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0; args = args.filter(function (a) { return a.slice(0, 2) !== '--'; });
var base = args[0] || 'https://viewer-source.github.io/', idAf = args[1] || 'egfr-signalling-redrawn', idPd = args[2] || 'camkii-shuttle-pd', here = path.join(__dirname, '..');
(async function () {
  var b = await chromium.launch(), bad = 0, errs = [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
  var open = async function (id) {
    var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage();
    page.on('pageerror', function (e) { errs.push(e.message); });
    if (local) {
      var ed = editorNow(here);
      await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
      await page.route(/\/renderers\/(converter|yrender|layout)\/[^/?]+\.js/, function (r) {
        var m = new URL(r.request().url()).pathname.match(/\/renderers\/(.+)$/), fp = path.join(here, 'renderers', m[1]);
        if (fs.existsSync(fp)) r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(fp, 'utf8') }); else r.continue();
      });
    }
    await page.goto(base, { waitUntil: 'load' });
    await page.evaluate(function () { localStorage.clear(); localStorage.setItem('atlas-edit-level', 'full'); });
    var s = await OM.byAddress(page, base, id);
    await settle(page, 2000);
    await page.click('.m2-ri[data-win="edit"]');
    await page.waitForFunction(function (id) { var n = window.m2EditNow && window.m2EditNow(); return !!(n && n.id === id); }, s.id, { timeout: 60000 }); await settle(page, 1500);
    return { ctx: ctx, page: page };
  };
  var file = function (page) { return page.evaluate(function () { var n = window.m2EditNow(); return n ? n.text : ''; }); };
  var lang = function (t) { var m = t.match(/language\s*=\s*"([^"]*)"/); return m ? m[1] : ''; };
  var count = function (t, re) { return (t.match(re) || []).length; };
  var click = function (page, look) { return page.evaluate(function (look) { var r = document.querySelector('.m2-ed-plook [data-look="' + look + '"]'); if (!r || r.closest('[hidden]')) return false; r.click(); return true; }, look); };
  var checked = function (page) { return page.evaluate(function () { var r = document.querySelector('.m2-ed-plook [aria-checked="true"]'); return r ? r.dataset.look : ''; }); };

  var o = await open(idAf), page = o.page, t0 = await file(page);
  ok('AF map: the file is Activity Flow and SBGN AF view is shown', lang(t0) === 'activity flow' && await checked(page) === 'sbgn', lang(t0) + ', ' + await checked(page));
  var acts0 = count(t0, /class="biological activity"/g);
  ok('Reduced notation view clicked', await click(page, 'rn')); await settle(page, 2000);
  var t1 = await file(page);
  ok('the file is Process Description, no activity left, its links stimulation, inhibition or modulation', lang(t1) === 'process description' && !count(t1, /class="biological activity"/g) && !count(t1, /class="(positive|negative|unknown) influence"/g) && count(t1, /class="(stimulation|inhibition|modulation)"/g) > 0,
    lang(t1) + ', ' + acts0 + ' activities before, ' + count(t1, /class="biological activity"/g) + ' now');
  ok('Reduced notation view shown', await checked(page) === 'rn');
  await page.keyboard.press('Control+z'); await settle(page, 2000);
  var t2 = await file(page);
  ok('one undo brings the Activity Flow file back', lang(t2) === 'activity flow' && count(t2, /class="biological activity"/g) === acts0, lang(t2));
  await page.keyboard.press('Control+Shift+z'); await settle(page, 2000);
  ok('redo turns it again', lang(await file(page)) === 'process description');
  ok('SBGN AF view clicked', await click(page, 'sbgn')); await settle(page, 2000);
  var t3 = await file(page);
  ok('the file is Activity Flow again, as many activities', lang(t3) === 'activity flow' && count(t3, /class="biological activity"/g) === acts0, count(t3, /class="biological activity"/g) + ' of ' + acts0);
  await page.screenshot({ path: path.join(require('os').tmpdir(), 'af-view-turn.png') });
  await o.ctx.close();

  o = await open(idPd); page = o.page;
  var p0 = await file(page);
  await page.evaluate(function () { var r = document.querySelector('button[data-lang="af"]'); if (r) r.click(); }); await settle(page, 1500);
  ok('map with a process, AF chosen: Reduced notation view shown', await checked(page) === 'rn', await checked(page));
  ok('SBGN AF view clicked', await click(page, 'sbgn')); await settle(page, 1500);
  var said = await page.evaluate(function () { return document.body.innerText.indexOf('Not switched to the SBGN AF view') >= 0; });
  var p1 = await file(page);
  ok('refused: the file left as it was, the reason said', p1 === p0 && said, said ? 'said' : 'not said');
  await page.screenshot({ path: path.join(require('os').tmpdir(), 'af-view-refused.png') });
  await o.ctx.close();

  ok('no page errors', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
