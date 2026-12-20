// Where changes are kept, build round 1 (book/keeping.md): a visitor with no token and no folder, on the Default page
// (Default, flow spaces: Website and GitHub tabs).
//   1. One list, no tabs, also once the visitor has a map of their own.
//   2. A website map edited: the bar at the map's top in the page's greys, its words for a browser with folders, no
//      window at the first change; the row's tag edited after the extension; the zoom controls under the bar; the bar
//      stays after leaving edit mode.
//   3. Download on the bar: the map's file; the bar as it was (no times).
//   5. x closes it for this visit (a reload of the tab too); a new tab shows it again.
//  5b. x closes it in edit mode with a compartment selected under it (the editor's press on the map left the bar alone).
//   6. Back to the website's version on the bar: the tag and the bar gone, "<name> (your changes)" in Deleted.
//  6c. Cmd+Z undoes it (the tag and the bar back, the copy out of Deleted); redo lets go again.
//  6b. Back a moment after a move: the copy holds that move; the map not edited again a few seconds later.
//   7. Two website maps edited, Back to the website's versions on the list: both back, both copies in Deleted.
//   8. No folder picker (Firefox, Safari): the words for downloads, no Choose a folder.
//   9. A map of one's own (New SBGN-ML map): the bar without Back to the website's version; no tag.
//  10. Don't show again on the bar: the bar gone, the note where it comes back, its row in Settings, Warnings unticked
//      (the Safari row not there in Chrome); Cmd+Z brings it back; the row ticked again brings it back too.
//  11. Safari (atlas-safari-test): the window on a visit after 5 days away with changes not downloaded, its words; none
//      after 3 days; Don't show this again with Not now: the row unticked (the bar's row shown ticked beside it, as
//      every Warnings row always is), Cmd+Z ticks it, redo unticks it, no window on
//      the next visit; ticked in Settings, the window again;
//      Download: the map's file, then no window on the next visit.
//   No script error.
//   node tests/keeping.js [base address] [--local]   (PAGE=<built page>: served in place of the site's root page)
var mapAddr = require('./lib/map-id.js');
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var { chromium } = require('playwright'), path = require('path'), fs = require('fs');
require('./lib/show-hidden.js');   // the group Tests, left out of the demo's list, shown again for the test
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
var A = 'test-glycolysis-graphml', B = 'test-aspirin-graphml';
(async function () {
  var bad = 0, ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var b = await chromium.launch(), ed = local ? require('./editor-now.js')(here) : null, errs = [];
  var newCtx = async function (opt) {
    var ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, acceptDownloads: true });
    await ctx.addInitScript(function () { try { localStorage.setItem('atlas-where-asked', '1'); localStorage.setItem('atlas-keep-active', '{"ms":600000}'); } catch (e) {} });   // the bar's ten minutes of editing reached (first-visit.js checks the count)
    if (opt && opt.noFolder) await ctx.addInitScript(function () { delete window.showDirectoryPicker; delete Window.prototype.showDirectoryPicker; });
    if (process.env.PAGE) await ctx.route(function (u) { return u.origin + u.pathname === base.replace(/\/$/, '') + '/'; }, function (r) { r.fulfill({ status: 200, contentType: 'text/html', body: fs.readFileSync(process.env.PAGE, 'utf8') }); });
    if (ed) await ctx.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    return ctx;
  };
  var pageOf = async function (ctx) { var p = await ctx.newPage(); p.on('pageerror', function (e) { errs.push(e.message); }); return p; };
  var open = async function (p, id) { await p.goto(await mapAddr.url(base + '#' + id), { waitUntil: 'load' }); await p.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await p.waitForTimeout(2500); };
  var editOn = async function (p) {
    if (!(await p.isVisible('#m2-editwin'))) await p.click('.m2-ri[data-win="edit"]');
    if (await p.isVisible('#m2-ed-this')) await p.click('#m2-ed-this');
    await p.waitForFunction(function () { return !!document.querySelector('.m2-editing'); }, null, { timeout: 15000 }).catch(function () {});
    await p.waitForTimeout(1500);
  };
  var move = async function (p) { await p.mouse.click(760, 520); await p.keyboard.press('Control+a'); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(1500); };
  var editOff = async function (p) { await p.click('.m2-ri[data-win="list"]'); await p.waitForTimeout(1500); };
  var bar = function (p) { return p.evaluate(function () {
    var x = document.getElementById('m2-keepbar'); if (!x || x.hidden) return null;
    var r = x.getBoundingClientRect(), c = document.querySelector('.m2-ctrl').getBoundingClientRect();
    return { text: x.querySelector('.m2-kb-say').textContent, bg: getComputedStyle(x).backgroundColor, under: c.top >= r.bottom,
      buttons: [].filter.call(x.querySelectorAll('.m2-kb-do button'), function (y) { return !y.hidden; }).map(function (y) { return y.textContent; }) };
  }); };
  var tag = function (p, id) { return p.$$eval('#m2-list .m2-map[data-id="' + id + '"] .m2-edited', function (l) { return l.map(function (x) { return x.textContent; }).join(); }); };
  var tabs = function (p) { return p.$$eval('#m2-list .m2-spaces button', function (l) { return l.length; }); };
  var win = function (p) { return p.$('.m2-me-veil'); };
  var binned = function (p) { return p.evaluate(function () { var h = document.querySelector('#m2-list .m2-bin'); if (h && h.classList.contains('m2-shut')) h.click(); return [].map.call(document.querySelectorAll('#m2-list .m2-binned .m2-name'), function (x) { return x.textContent; }); }); };
  var menu = async function (p, sel, item) {
    var r = await p.$eval(sel, function (x) { var b = x.getBoundingClientRect(); return [b.left + 20, b.top + b.height / 2]; });
    await p.mouse.click(r[0], r[1], { button: 'right' }); await p.waitForTimeout(400);
    var it = await p.$('.m2-cx button:has-text("' + item + '")');
    if (it) { await it.click(); await p.waitForTimeout(3500); } else await p.keyboard.press('Escape');
    return !!it;
  };

  var ctx = await newCtx(), p = await pageOf(ctx);
  // 1 and 2
  await open(p, A);
  ok('1. a visitor: one list, no tabs', (await tabs(p)) === 0);
  ok('1. nothing changed: no bar', !(await bar(p)));
  await editOn(p); await move(p);
  var x = await bar(p);
  ok('2. a website map edited: the bar, its words', !!x && x.text === 'Changes kept in this browser only. Choose a folder to keep them.', JSON.stringify(x));
  ok('2. in the page\'s greys', !!x && /^rgb\((\d+), \1, \1\)$/.test(x.bg.replace(/241, 243, 244/, '241, 241, 241')), x && x.bg);
  ok('2. its buttons', !!x && x.buttons.join('|') === "Choose a folder|Download|Back to the website's version|Don't show again", x && x.buttons.join('|'));
  ok('2. the zoom controls under it', !!x && x.under);
  ok('2. no window at the first change', !(await win(p)));
  await editOff(p);
  ok('2. the row tagged edited', (await tag(p, A)) === 'edited', await tag(p, A));
  ok('2. after leaving edit mode the bar stays', !!(await bar(p)));
  ok('1. still no tabs', (await tabs(p)) === 0);
  // 3. Download
  var dl = p.waitForEvent('download', { timeout: 5000 }).catch(function () { return null; });
  await p.click('#m2-keepbar [data-k="dl"]');
  var d = await dl, y = await bar(p);
  ok('3. Download gives the map\'s file', !!d && /\.graphml$/.test(d.suggestedFilename()), d && d.suggestedFilename());
  ok('3. the bar as it was', !!y && y.text === x.text, JSON.stringify(y));
  // 5. x for this visit
  await p.click('#m2-keepbar [data-k="x"]'); await p.waitForTimeout(300);
  ok('5. x closes it', !(await bar(p)));
  await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(5000);
  ok('5. a reload of the tab: still closed', !(await bar(p)));
  var p2 = await pageOf(ctx); await open(p2, A);
  ok('5. a new tab: shown again', !!(await bar(p2)));
  // 5b. x in edit mode, a compartment selected whose edge lies under it
  var c5 = await newCtx(), q5 = await pageOf(c5);
  await open(q5, 'test-colour-glycogen-muscle-sbgn'); await editOn(q5); await move(q5);
  await q5.keyboard.press('Escape');
  var lab = await q5.evaluate(function () { var t = [].find.call(document.querySelectorAll('#m2-view svg text'), function (x) { return /EXTRACELLULAR/.test(x.textContent); }); if (!t) return null; var r = t.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  // the label under the bar's own buttons is the bar's to press: the compartment is then selected with the rest (Cmd+A)
  var covered = !!lab && await q5.evaluate(function (l) { var e = document.elementFromPoint(l[0], l[1]); return !!(e && e.closest('#m2-keepbar')); }, lab);
  if (lab && !covered) { await q5.mouse.click(lab[0], lab[1]); await q5.waitForTimeout(800); }
  else if (lab) { await q5.mouse.click(760, 520); await q5.keyboard.press('Control+a'); await q5.waitForTimeout(800); }
  var under = await q5.evaluate(function () { var b = document.querySelector('#m2-keepbar [data-k="x"]').getBoundingClientRect(); return getComputedStyle(document.getElementById('m2-view')).cursor; });
  await q5.click('#m2-keepbar [data-k="x"]'); await q5.waitForTimeout(400);
  ok('5b. x closes it with a compartment selected under it', !!lab && !(await bar(q5)), 'label ' + !!lab + ', view cursor ' + under);
  await c5.close();
  // 6. Back on the bar
  await p2.click('#m2-keepbar [data-k="back"]'); await p2.waitForTimeout(4000);
  ok('6. Back: no bar, no tag', !(await bar(p2)) && (await tag(p2, A)) === '', (await tag(p2, A)));
  var bn = await binned(p2);
  ok('6. its changes in Deleted', bn.some(function (n) { return / \(your changes\)$/.test(n); }), bn.join(' / '));
  // 6c. one step of the list's undo: Cmd+Z brings the changes back (tag, bar) and takes the copy out of Deleted; redo lets them go again
  var copies = function (l) { return l.filter(function (n) { return / \(your changes\)$/.test(n); }).length; }, n6 = copies(bn);
  await p2.click('#m2-list .m2-map[data-id="' + A + '"]'); await p2.waitForTimeout(800);
  await p2.keyboard.press('ControlOrMeta+z'); await p2.waitForTimeout(3500);
  ok('6c. Cmd+Z: tagged edited again, the bar back', (await tag(p2, A)) === 'edited' && !!(await bar(p2)), await tag(p2, A));
  ok('6c. ... the copy out of Deleted', copies(await binned(p2)) === n6 - 1, (await binned(p2)).join(' / '));
  await p2.keyboard.press('ControlOrMeta+Shift+z'); await p2.waitForTimeout(4000);
  ok('6c. redo: no tag, the copy in Deleted again', (await tag(p2, A)) === '' && copies(await binned(p2)) === n6, (await tag(p2, A)) + ' ' + (await binned(p2)).join(' / '));
  // 6b. Back a moment after a move: the copy holds that last move, the map not edited again afterwards
  await editOn(p2); await move(p2);
  await p2.mouse.click(760, 520); await p2.keyboard.press('Control+a'); await p2.keyboard.press('ArrowDown');
  var last = await p2.evaluate(function () { var e = window.m2EditNow && window.m2EditNow(); return e ? e.text : ''; });
  await p2.click('#m2-keepbar [data-k="back"]'); await p2.waitForTimeout(5000);
  var copied = await p2.evaluate(function () {
    return new Promise(function (res) {
      var r = indexedDB.open('atlas-edit-drafts');
      r.onsuccess = function () { var q = r.result.transaction('mine').objectStore('mine').getAll(); q.onsuccess = function () { var l = q.result.filter(function (x) { return / \(your changes\)/.test(x.title || ''); }).sort(function (a, b) { return b.at - a.at; }); res(l[0] ? l[0].text : ''); }; q.onerror = function () { res(''); }; };
      r.onerror = function () { res(''); };
    });
  });
  ok('6b. Back right after a move: the copy holds the last move', !!last && copied === last, last.length + ' / ' + copied.length);
  ok('6b. afterwards no tag, no bar', !(await bar(p2)) && (await tag(p2, A)) === '', await tag(p2, A));
  await p2.close(); await p.close();
  // 7. two maps, the list's Back to the website's versions (a new tab: the first one's list is from before the second's Back)
  p = await pageOf(ctx);
  await open(p, A); await editOn(p); await move(p); await open(p, B); await editOn(p); await move(p); await editOff(p);
  ok('7. two maps tagged', (await tag(p, A)) === 'edited' && (await tag(p, B)) === 'edited');
  var did = await menu(p, '#m2-list .m2-map[data-id="' + B + '"]', "Back to the website's versions");
  if (!did) did = await menu(p, '#m2-list .m2-group', "Back to the website's versions");
  ok('7. Back to the website\'s versions in the list\'s menu', did);
  ok('7. both back', (await tag(p, A)) === '' && (await tag(p, B)) === '', (await tag(p, A)) + '|' + (await tag(p, B)));
  await p.keyboard.press('ControlOrMeta+z'); await p.waitForTimeout(3500);
  ok('7. Cmd+Z: both edited again, one step', (await tag(p, A)) === 'edited' && (await tag(p, B)) === 'edited', (await tag(p, A)) + '|' + (await tag(p, B)));
  await p.keyboard.press('ControlOrMeta+Shift+z'); await p.waitForTimeout(4000);
  bn = await binned(p);
  ok('7. four copies in Deleted in all', bn.filter(function (n) { return / \(your changes\)( \(\d+\))?$/.test(n); }).length === 4, bn.join(' / '));
  // 9. a map of one's own
  await p.$eval('#m2-list .m2-group:not(.m2-link-group)', function (l) { l.scrollIntoView({ block: 'nearest' }); }); await p.waitForTimeout(300);   // the list scrolled down by now: the heading brought into sight, as a person scrolls to it
  var box = await p.$eval('#m2-list .m2-group:not(.m2-link-group)', function (l) { var r = l.getBoundingClientRect(); return [r.left + 40, r.top + r.height / 2]; });   // the list's items: on a heading
  await p.mouse.click(box[0], box[1], { button: 'right' }); await p.waitForTimeout(300);
  var nb = await p.$('.m2-cx button:has-text("New SBGN-ML map")');
  if (nb) { await nb.click(); await p.waitForTimeout(4000); }
  x = await bar(p);
  ok('9. a map of one\'s own: the bar, no Back', !!nb && !!x && x.buttons.indexOf("Back to the website's version") < 0, JSON.stringify(x));
  ok('9. no window for the new map', !(await win(p)));
  ok('1. a map of one\'s own, still one list', (await tabs(p)) === 0);
  // 10. Don't show again
  var rows = function (p) { return p.evaluate(function () { return [].filter.call(document.querySelectorAll('#m2-setwin .m2-set-rm'), function (l) { return l.getAttribute('data-rm') !== 'site'; }).map(function (l) { return l.getAttribute('data-rm') + ':' + (l.hidden ? 'hidden' : l.querySelector('input').checked ? 'on' : 'off'); }).join(' '); }); };
  ok('10. the bar has Don\'t show again', !!x && x.buttons.indexOf("Don't show again") >= 0, x && x.buttons.join('|'));
  await p.click('#m2-keepbar [data-k="off"]'); await p.waitForTimeout(400);
  var nt = await p.evaluate(function () { var n = [].filter.call(document.querySelectorAll('.m2-mnote'), function (y) { return !y.hidden; })[0]; return n ? n.textContent : ''; });
  ok('10. Don\'t show again: the bar gone', !(await bar(p)));
  ok('10. the note says where it comes back', nt === 'Turned off. Turn it on again in Settings, Warnings.', nt);
  ok('10. Settings, Warnings: the bar\'s row unticked, the Safari row shown ticked', (await rows(p)) === 'bar:off safari:on', await rows(p));
  await p.mouse.click(760, 520); await p.keyboard.press('Control+z'); await p.waitForTimeout(600);
  ok('10. Cmd+Z: the bar back, its row ticked', !!(await bar(p)) && (await rows(p)) === 'bar:on safari:on', await rows(p));
  await p.click('#m2-keepbar [data-k="off"]'); await p.waitForTimeout(300);
  await p.click('.m2-ri[data-win="set"]').catch(function () {}); await p.waitForTimeout(400);
  var vis = await p.isVisible('#m2-setwin .m2-set-rm[data-rm="bar"]');
  await p.click('#m2-setwin .m2-set-rm[data-rm="bar"] input').catch(function () {}); await p.waitForTimeout(400);
  ok('10. the row seen in Settings and ticked: the bar back', vis && !!(await bar(p)), String(vis));
  await ctx.close();
  // 8. no folder picker
  ctx = await newCtx({ noFolder: true }); p = await pageOf(ctx);
  await open(p, A); await editOn(p); await move(p); x = await bar(p);
  ok('8. no folder picker: the words for downloads, no Choose a folder', !!x && /^Changes kept in this browser only\. Download the map to keep them\.$/.test(x.text) && x.buttons.join('|') === "Download|Back to the website's version|Don't show again", JSON.stringify(x));
  await p.close();
  // 11. Safari
  await ctx.addInitScript(function () { try { localStorage.setItem('atlas-safari-test', '1'); } catch (e) {} });
  var visit = async function (days) {
    var q = await pageOf(ctx);
    await q.addInitScript(function (d) { try { localStorage.setItem('atlas-last-visit', String(Date.now() - d * 864e5)); } catch (e) {} }, days);
    await open(q, A); await q.waitForTimeout(1500);
    var t = await q.evaluate(function () { var w = document.querySelector('.m2-safari'); return w ? w.querySelector('p').textContent : ''; });
    return { q: q, text: t };
  };
  var v = await visit(3);
  ok('11. Safari, 3 days away: no window', !v.text, v.text);
  await v.q.close();
  v = await visit(5);
  ok('11. Safari, 5 days away, changes not downloaded: the window, its words', /^Changes from \w+day \d+ \w+ kept in this browser only, and Safari deletes them after a week without a visit\. Download them\.$/.test(v.text), v.text);
  await v.q.click('.m2-safari input[type="checkbox"]'); await v.q.click('.m2-safari .m2-say-no'); await v.q.waitForTimeout(400);
  ok('11. Don\'t show this again, Not now: the window gone, the Safari row unticked', !(await v.q.$('.m2-safari')) && (await rows(v.q)) === 'bar:on safari:off', await rows(v.q));
  await v.q.mouse.click(760, 520); await v.q.keyboard.press('Control+z'); await v.q.waitForTimeout(400);
  var r1 = await rows(v.q);
  await v.q.keyboard.press('Control+Shift+z'); await v.q.waitForTimeout(400);
  ok('11. Cmd+Z ticks the Safari row again, redo unticks it', r1 === 'bar:on safari:on' && (await rows(v.q)) === 'bar:on safari:off', r1 + ' / ' + (await rows(v.q)));
  await v.q.close();
  v = await visit(5);
  ok('11. turned off: no window on the next visit', !v.text, v.text);
  await v.q.click('.m2-ri[data-win="set"]').catch(function () {}); await v.q.waitForTimeout(400);
  await v.q.click('#m2-setwin .m2-set-rm[data-rm="safari"] input').catch(function () {}); await v.q.waitForTimeout(300);
  ok('11. the Safari row ticked in Settings', (await rows(v.q)) === 'bar:on safari:on', await rows(v.q));
  await v.q.close();
  v = await visit(5);
  ok('11. on again: the window', !!v.text);
  dl = v.q.waitForEvent('download', { timeout: 5000 }).catch(function () { return null; });
  await v.q.click('.m2-safari .m2-say-yes'); d = await dl;
  ok('11. Download: the map\'s file', !!d && /\.graphml$/.test(d.suggestedFilename()), d && d.suggestedFilename());
  await v.q.close();
  v = await visit(5);
  ok('11. downloaded since the change: no window', !v.text, v.text);
  await ctx.close();
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok'); process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
