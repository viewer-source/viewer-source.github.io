// Groups inside groups in the map list (atlas-app.html gTree, buildList, dropPlace; own.js groupMove, renameGroup,
// deleteGroupU): a group's path A/B/C, shown as its last part, 12 px further in per level; the reader's groups, no token.
//   1. New folder Outer, New folder inside Mid, inside it Deep: headings at 0, 12, 24 px, each one row, the paths kept.
//   2. Three maps added to Outer from files; one moved by Cut and Paste on Outer/Mid/Deep: in Deep, where Deep's
//      heading starts, as every map is at its own (look H). Undone and redone.
//   3. The arrow opens and closes: Outer closed hides all it holds; a click on the name opens it again (step 7), nothing
//      moved; Enter on the arrow closes it, a click opens it. A double-click on a name opens or closes once; click, pause,
//      click toggles twice and opens no rename field.
//   4. A map dropped on the middle of Mid's heading goes into Mid; while held there the heading shaded, its text colour
//      kept. Undone.
//   5. A map dropped on the top edge of Deep's heading: the line at the indent of Mid's maps, the map last in Mid.
//   6. Mid held 1 s on the middle of a new top-level group Other: Other shaded; dropped, asked first (Cancel: nothing
//      moved), then Put inside: Mid and Deep and their maps go with it, Mid still open (the release after a drag neither
//      opens nor closes). Undone. Other dragged across Outer's middle without stopping: no shading, nothing asked, Other
//      still at the top level, beside Outer; dropped on a map inside Outer, the same. Other, closed, dragged above Outer: still closed. Undone.
//   7. Outer dragged over Deep (inside it): no mark at all, and the drop moves nothing.
//   8. Move out of this folder on Deep: Deep one level up, beside Mid. Undone.
//   9. Rename folder Outer to Top: every group inside and every map follow. Undone.
//  10. Delete folder on Mid: its maps and Deep's into Deleted, Mid and Deep gone. Undone: all back. No Remove group.
//  11. Deep closed, a map held over its heading: it opens after 0.7 s.
//  12. A search for the map in Deep, Outer closed: the map shown with Outer, Mid and Deep above it.
//  13. Reload: the groups and the map in Deep kept.
//   node tests/nested-groups.js [base address] [--local]   (PAGE=<built page>: served in place of the site's root page)
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');
require('./lib/show-hidden.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), clip = require('./lib/clip.js');
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
var MAP = fs.readFileSync(path.join(require('./lib/check-files.js')(), 'not-gate-one-input-v01.xml'));
(async function () {
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [], bad = 0;
  page.on('pageerror', function (e) { errs.push(e.message); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  if (local) { var ed = require('./editor-now.js')(here); await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); }); }
  if (process.env.PAGE) await page.route(function (u) { return u.origin + u.pathname === base.replace(/\/$/, '') + '/'; }, function (r) { r.fulfill({ status: 200, contentType: 'text/html', body: fs.readFileSync(process.env.PAGE, 'utf8') }); });   // a built page in place of the site's root page
  var wait = function (t) { return settle(page, t || 600); };
  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.clear(); localStorage.setItem('atlas-show-hidden', '1'); });
  await page.goto(await mapAddr.url(base + '#test-glycolysis-graphml'), { waitUntil: 'load' });
  await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await wait(3000);
  if (!(await page.$('#m2-list .m2-map:visible'))) await page.click('.m2-ri[data-win="list"]');
  await page.waitForSelector('#m2-list .m2-map', { state: 'visible', timeout: 30000 });

  var G = function (p) { return '#m2-list .m2-group[data-group="' + p + '"]'; };
  // the list's rows: G path @indent for a heading, M name [group] @indent for a map, hidden rows left out
  var rows = function () { return page.$$eval('#m2-list .m2-group, #m2-list .m2-map, #m2-list .m2-empty', function (l) {
    return l.filter(function (x) { return x.offsetParent; }).map(function (x) {
      var at = Math.round(parseFloat(getComputedStyle(x).marginLeft) || 0);   // the indent, in the list's own px
      return x.classList.contains('m2-group') ? 'G ' + x.getAttribute('data-group') + ' @' + at : (x.classList.contains('m2-empty') ? 'E ' : 'M ' + x.textContent.trim() + ' ') + '[' + (x.getAttribute('data-group') || '') + '] @' + at;
    }); }); };
  var ours = async function () { return (await rows()).filter(function (r) { return /Outer|Other|Top\b|nested-/.test(r); }); };
  var ind = function (r) { return +r.split('@')[1]; };
  var find = function (rs, s) { return rs.filter(function (r) { return r.indexOf(s) === 0; })[0] || ''; };
  var move = function (sel, g) { return clip.cutPaste(page, sel, g); };   // Cut, then Paste on group g's heading (tests/lib/clip.js), in place of the Move to submenu
  var menu = async function (sel, names) {   // right-click sel, then through the submenus to the last name
    await page.click(sel, { button: 'right' }); await wait(300);
    for (var i = 0; i < names.length; i++) {
      var last = i === names.length - 1;
      var hit = await page.evaluateHandle(function (a) {
        var bs = document.querySelectorAll('.m2-cx'), box = bs[bs.length - 1];
        if (a.i === 0) box = bs[0];
        return Array.prototype.filter.call(box.querySelectorAll('button'), function (x) { return x.firstChild && x.firstChild.textContent.trim() === a.n; })[0] || null;
      }, { n: names[i], i: i });
      var el = hit.asElement();
      if (!el) { await page.keyboard.press('Escape'); return false; }
      var arrow = !last && await el.$('.m2-cx-arrow');
      await (arrow || el).click(); await wait(400);
    }
    await wait(800); return true;
  };
  var named = async function (name) { await page.keyboard.press('Control+a'); await page.keyboard.type(name); await page.keyboard.press('Enter'); await wait(1000); };
  var inList = async function () {
    var p = await page.$eval('#m2-list', function (l) { var r = l.getBoundingClientRect(), b = 0; l.querySelectorAll('*').forEach(function (x) { var q = x.getBoundingClientRect(); if (q.height) b = Math.max(b, q.bottom); }); return [r.left + 20, Math.min(r.bottom - 4, b + 12)]; });
    await page.mouse.click(p[0], p[1]); await wait(300);
  };
  var undo = async function (redo) { await inList(); await page.keyboard.press(redo ? 'Control+Shift+KeyZ' : 'Control+KeyZ'); await wait(1200); };
  var mid = async function (sel, f) { var r = await page.$eval(sel, function (x) { var q = x.getBoundingClientRect(); return [q.left + 30, q.top, q.height]; }); return [r[0], r[1] + r[2] * f]; };
  var hold = async function (from, to, ms) {   // press on from, move to to, held ms; released by the caller
    await page.$eval(from, function (x) { x.scrollIntoView({ block: 'center' }); }); await wait(200);   // the list may have followed the map shown elsewhere
    var a = await mid(from, 0.5); await page.mouse.move(a[0], a[1]); await page.mouse.down();
    await page.mouse.move(a[0], a[1] + 8, { steps: 3 });
    var t = await mid(to.sel, to.f); await page.mouse.move(t[0], t[1], { steps: 8 }); await wait(ms || 300);
  };
  var marks = function () { return page.$$eval('#m2-list .m2-drop, #m2-list .m2-drop-after, #m2-list .m2-drop-into', function (l) { return l.map(function (x) { return (x.getAttribute('data-group') || x.textContent.trim()) + ':' + x.className.match(/m2-drop[-a-z]*/g).join(','); }); }); };
  var M = function (n) { return '#m2-list .m2-map:has-text("' + n + '")'; };

  // 1. three levels
  await clip.menuOn(page, '');   // New folder: on the list's empty space (a map's menu has its own items only)
  await page.click('.m2-cx button:text-is("New folder")'); await wait(500); await named('Outer');
  ok('1a. menu on a group: New folder inside', await menu(G('Outer'), ['New folder inside'])); await named('Mid');
  await menu(G('Outer/Mid'), ['New folder inside']); await named('Deep');
  var r1 = await ours();
  ok('1b. Outer, Outer/Mid, Outer/Mid/Deep at 0, 12, 24 px', ind(find(r1, 'G Outer @')) === 0 && ind(find(r1, 'G Outer/Mid @')) === 12 && ind(find(r1, 'G Outer/Mid/Deep @')) === 24, r1.join(' | '));
  var leaf = await page.$$eval(G('Outer/Mid/Deep'), function (l) { var x = l[0], s = getComputedStyle(x); return [x.textContent.trim(), x.getBoundingClientRect().height, parseFloat(s.lineHeight) || 20, s.whiteSpace]; });
  ok('1c. a heading shows its last part, on one row', leaf[0] === 'Deep' && leaf[1] < leaf[2] * 1.7 && /nowrap/.test(leaf[3]), leaf.join(' '));

  // 2. maps into Outer, one moved by Cut and Paste
  await page.click(G('Outer'), { button: 'right' }); await wait(300);
  var ch = page.waitForEvent('filechooser'); await page.click('.m2-cx button:text-is("Add map from file")');
  await (await ch).setFiles(['a', 'b', 'c'].map(function (k) { return { name: 'nested-' + k + '.xml', mimeType: 'text/xml', buffer: MAP }; })); await wait(5000);
  var r2 = await ours();
  ok('2a. three maps in Outer, where its heading starts (not indented, look H)', ['a', 'b', 'c'].every(function (k) { var r = find(r2, 'M nested-' + k); return r.indexOf('[Outer]') > 0 && ind(r) === 0; }), r2.join(' | '));
  ok('2b. Cut, Paste on Outer/Mid/Deep', await move(M('nested-a'), 'Outer/Mid/Deep'));
  var r2b = await ours(), a2 = find(r2b, 'M nested-a');
  ok('2c. the map in Deep, 24 px in as Deep\'s heading, under Deep', a2.indexOf('[Outer/Mid/Deep]') > 0 && ind(a2) === 24 && r2b.indexOf(a2) === r2b.indexOf(find(r2b, 'G Outer/Mid/Deep @')) + 1, r2b.join(' | '));
  await undo();
  ok('2d. undone: back in Outer', find(await ours(), 'M nested-a').indexOf('[Outer]') > 0);
  await undo(true);
  ok('2e. redone: in Deep', find(await ours(), 'M nested-a').indexOf('[Outer/Mid/Deep]') > 0);

  // 3. a click on the name or the arrow, and the arrow keys, open and close
  await page.$eval(G('Outer') + ' .m2-gx', function (a) { a.click(); }); await wait();
  var r3 = await ours();
  ok('3a. Outer closed by its arrow: nothing inside shown', r3.length === 1 && r3[0].indexOf('G Outer @') === 0, r3.join(' | '));
  await page.click(G('Outer'), {}); await wait();
  var r3b = await ours();
  ok('3b. a click on the name: open again, nothing moved', r3b.join('|') === r2b.join('|'), r3b.join(' | '));
  var sign = await page.$eval(G('Outer') + ' .m2-gx', function (a) { var c = getComputedStyle(a); return { tab: a.tabIndex, role: a.getAttribute('role'), cursor: c.cursor, radius: c.borderTopLeftRadius, wide: getComputedStyle(a, '::after').content }; });
  ok('3c. the arrow is a sign, not a button: no tab stop, no round spot, no wider place (the hand is the row\'s)', sign.tab === -1 && !sign.role && sign.radius === '0px' && (sign.wide === 'none' || sign.wide === 'normal'), JSON.stringify(sign));
  await page.waitForTimeout(500); await page.focus(G('Outer')); await page.keyboard.press('ArrowLeft'); await wait();   // time must pass: a second press on a folder's name within 400 ms of the last counts as the same one (atlas-app.html, foldLast)
  ok('3c. ArrowLeft on the heading: closed, the heading keeps the focus', (await ours()).length === 1 && await page.evaluate(function () { var a = document.activeElement; return !!a && a.getAttribute('data-group') === 'Outer'; }));
  await page.waitForTimeout(500); await page.click(G('Outer'), {}); await wait();   // time must pass: a second press on a folder's name within 400 ms of the last counts as the same one (atlas-app.html, foldLast)
  ok('3c. a click on the name: open', (await ours()).length === r2b.length);
  var midOpen = async function () { return (await ours()).some(function (r) { return r.indexOf('G Outer/Mid/Deep') === 0; }); };
  await page.dblclick(G('Outer/Mid'), {}); await wait();
  ok('3d. a double-click on the name: closed, no rename field', !(await midOpen()) && !(await page.$('#m2-list input.m2-group-edit')));
  await page.waitForTimeout(500); await page.dblclick(G('Outer/Mid'), {}); await wait();   // time must pass: a second press on a folder's name within 400 ms of the last counts as the same one (atlas-app.html, foldLast)
  ok('3d. a double-click again: open', await midOpen());
  await page.waitForTimeout(500); await page.click(G('Outer/Mid'), {}); await page.waitForTimeout(700);   // time must pass: a second press on a folder's name within 400 ms of the last counts as the same one (atlas-app.html, foldLast)
  ok('3d. a click: closed', !(await midOpen()));
  await page.click(G('Outer/Mid'), {}); await settle(page, 700);
  ok('3d. a second click a moment after: open again, no rename field', await midOpen() && !(await page.$('#m2-list input.m2-group-edit')));

  // 4. into a heading
  var col = await page.$eval(G('Outer/Mid'), function (x) { return getComputedStyle(x).color; });
  await hold(M('nested-b'), { sel: G('Outer/Mid'), f: 0.5 });
  var m4 = await marks(), st4 = await page.$eval(G('Outer/Mid'), function (x) { var s = getComputedStyle(x); return [s.color, s.backgroundColor]; });
  ok('4a. held on the middle of Mid: Mid shaded, nothing else marked, its text colour kept', m4.length === 1 && m4[0] === 'Outer/Mid:m2-drop-into' && st4[0] === col && st4[1] !== 'rgba(0, 0, 0, 0)', m4.join(' ') + ' ' + st4.join(' '));
  await page.mouse.up(); await wait(1200);
  ok('4b. dropped: the map in Mid', find(await ours(), 'M nested-b').indexOf('[Outer/Mid]') > 0);
  await undo();
  ok('4c. undone: back in Outer', find(await ours(), 'M nested-b').indexOf('[Outer]') > 0);

  // 5. between rows: the top edge of Deep's heading
  await hold(M('nested-c'), { sel: G('Outer/Mid/Deep'), f: 0.1 });
  var m5 = await marks(), x5 = await page.$eval('#m2-list .m2-drop, #m2-list .m2-drop-after', function (x) { return Math.round((parseFloat(getComputedStyle(x).marginLeft) || 0) + (parseFloat(getComputedStyle(x).getPropertyValue('--m2-drop-x')) || 0)); }).catch(function () { return null; });
  ok('5a. a line at the indent of Mid\'s maps (26 px)', m5.length === 1 && x5 === 26, m5.join(' ') + ' x ' + x5);
  await page.mouse.up(); await wait(1200);
  var r5 = await ours(), c5 = find(r5, 'M nested-c');
  ok('5b. dropped: the map in Mid, right before Deep', c5.indexOf('[Outer/Mid]') > 0 && r5.indexOf(c5) === r5.indexOf(find(r5, 'G Outer/Mid/Deep @')) - 1, r5.join(' | '));

  // 6. a group into another, with all it holds
  await clip.menuOn(page, '');   // New folder: on the list's empty space (a map's menu has its own items only)
  await page.click('.m2-cx button:text-is("New folder")'); await wait(500); await named('Other');
  var asked = [], answer = false;
  page.on('dialog', function (dg) { asked.push(dg.message()); if (answer) dg.accept(); else dg.dismiss(); });
  var r6x = (await ours()).join('|');
  await hold(G('Outer/Mid'), { sel: G('Other'), f: 0.5 }, 300);
  var m6q = await marks();
  ok('6. Mid passing over Other: not shaded yet', m6q.indexOf('Other:m2-drop-into') < 0, m6q.join(' '));
  await wait(1100);
  var m6 = await marks();
  ok('6. Mid held 1 s on Other: Other shaded', m6.indexOf('Other:m2-drop-into') >= 0, m6.join(' '));
  await page.mouse.up(); await wait(1500);
  ok('6. dropped there: asked first; Cancel moves nothing', asked.length === 1 && /inside "Other"/.test(asked[0]) && (await ours()).join('|') === r6x, asked.join(' / '));
  answer = true;
  await hold(G('Outer/Mid'), { sel: G('Other'), f: 0.5 }, 1400); await page.mouse.up(); await wait(1500);
  var r6 = await ours();
  ok('6a. Mid into Other: Other/Mid at 12 px, Other/Mid/Deep at 24 px, the maps with them', ind(find(r6, 'G Other/Mid @')) === 12 && ind(find(r6, 'G Other/Mid/Deep @')) === 24 && find(r6, 'M nested-a').indexOf('[Other/Mid/Deep]') > 0 && find(r6, 'M nested-c').indexOf('[Other/Mid]') > 0 && !find(r6, 'G Outer/Mid'), r6.join(' | '));
  ok('6a. Mid still open after the drop', !!find(r6, 'G Other/Mid/Deep @'), r6.join(' | '));
  await undo();
  var r6b = await ours();
  ok('6b. undone: Mid back in Outer, with all it held', find(r6b, 'M nested-a').indexOf('[Outer/Mid/Deep]') > 0 && !find(r6b, 'G Other/'), r6b.join(' | '));
  asked = [];
  await hold(G('Other'), { sel: G('Outer'), f: 0.5 }, 250);
  var m6d = await marks();
  ok('6d. Other across the middle of Outer: no shading', m6d.indexOf('Outer:m2-drop-into') < 0, m6d.join(' '));
  await page.mouse.up(); await wait(1500);
  var r6d = await ours();
  ok('6d. dropped: nothing asked, Other still a top-level folder', !asked.length && !!find(r6d, 'G Other @') && !find(r6d, 'G Outer/Other'), r6d.join(' | '));
  if (r6d.join('|') !== r6b.join('|')) await undo();
  await hold(G('Other'), { sel: M('nested-bxml'), f: 0.5 }, 1400); await page.mouse.up(); await wait(1500);
  var r6e = await ours();
  ok('6e. Other dropped on a map inside Outer: still a top-level folder, nothing asked', !asked.length && !!find(r6e, 'G Other @') && !find(r6e, 'G Outer/Other'), r6e.join(' | '));
  if (r6e.join('|') !== r6b.join('|')) await undo();
  var otherShut = function () { return page.$eval(G('Other'), function (h) { return h.classList.contains('m2-shut'); }); };
  if (!(await otherShut())) { await page.$eval(G('Other') + ' .m2-gx', function (a) { a.click(); }); await wait(); }
  var top6 = function () { return page.$$eval('#m2-list .m2-group', function (l) { return l.map(function (x) { return x.dataset.group; }).filter(function (n) { return n === 'Other' || n === 'Outer'; }); }); };
  var o6 = (await top6()).join();
  await hold(G('Other'), { sel: G('Outer'), f: 0.1 }); await page.mouse.up(); await wait(1500);
  ok('6c. Other, closed, dragged above Outer: moved, still closed', (await top6()).join() !== o6 && (await otherShut()), o6 + ' -> ' + (await top6()).join() + ' shut ' + await otherShut());
  await undo();

  // 7. a group over its own descendant
  var before7 = (await ours()).join('|');
  await hold(G('Outer'), { sel: G('Outer/Mid/Deep'), f: 0.5 });
  var m7 = await marks();
  ok('7a. Outer over Deep: no mark', !m7.length, m7.join(' '));
  await page.mouse.up(); await wait(1200);
  ok('7b. dropped there: nothing moved', (await ours()).join('|') === before7);

  // 8. Move out of this folder
  await menu(G('Outer/Mid/Deep'), ['Move out of this folder']);
  var r8 = await ours();
  ok('8a. Deep now Outer/Deep at 12 px, its map with it', ind(find(r8, 'G Outer/Deep @')) === 12 && find(r8, 'M nested-a').indexOf('[Outer/Deep]') > 0, r8.join(' | '));
  await undo();
  ok('8b. undone: Outer/Mid/Deep again', find(await ours(), 'M nested-a').indexOf('[Outer/Mid/Deep]') > 0);

  // 9. rename carries every path inside
  await menu(G('Outer'), ['Rename folder']); await named('Top');
  var r9 = await ours();
  ok('9a. Top, Top/Mid, Top/Mid/Deep, the maps following', !!find(r9, 'G Top/Mid/Deep @') && find(r9, 'M nested-a').indexOf('[Top/Mid/Deep]') > 0 && find(r9, 'M nested-b').indexOf('[Top]') > 0 && !find(r9, 'G Outer'), r9.join(' | '));
  await undo();
  ok('9b. undone: Outer again', !!find(await ours(), 'G Outer/Mid/Deep @'));

  // 10. Delete folder takes Mid with all it holds
  ok('10. no Remove group on a group', !(await menu(G('Outer/Mid'), ['Remove group'])));
  await menu(G('Outer/Mid'), ['Delete folder']);
  var r10 = await ours();
  ok('10a. Mid deleted: Mid and Deep gone, their maps out of the groups', !find(r10, 'G Outer/Mid') && !find(r10, 'M nested-a') && !find(r10, 'M nested-c') && !!find(r10, 'M nested-b'), r10.join(' | '));
  await undo();
  var r10b = await ours();
  ok('10b. undone: Mid back with Deep and its map', find(r10b, 'M nested-a').indexOf('[Outer/Mid/Deep]') > 0 && find(r10b, 'M nested-c').indexOf('[Outer/Mid]') > 0, r10b.join(' | '));

  // 11. a closed group held open
  await page.$eval(G('Outer/Mid/Deep') + ' .m2-gx', function (a) { a.click(); }); await wait();
  await hold(M('nested-b'), { sel: G('Outer/Mid/Deep'), f: 0.5 }, 1200);
  var open11 = await page.$eval(G('Outer/Mid/Deep'), function (x) { return !x.classList.contains('m2-shut'); });
  ok('11a. held 0.7 s over closed Deep: opened', open11);
  await page.mouse.up(); await wait(1200);
  ok('11b. dropped: the map in Deep', find(await ours(), 'M nested-b').indexOf('[Outer/Mid/Deep]') > 0);

  // 12. search shows the ancestors
  await page.$eval(G('Outer') + ' .m2-gx', function (a) { a.click(); }); await wait();
  if (!(await page.locator('#m2-search').isVisible())) await page.locator('[data-win="search"]:visible').first().click();
  await page.fill('#m2-search', 'nested-a'); await wait(1200);
  var r12 = await rows();
  ok('12. searched: Outer, Mid, Deep above the map', r12.length >= 4 && r12.slice(-4).map(function (r) { return r.split(' ')[1].replace(/\.?xml$/, ''); }).join(',') === 'Outer,Outer/Mid,Outer/Mid/Deep,nested-a', r12.join(' | '));
  await page.fill('#m2-search', ''); await wait(800);
  await page.$eval(G('Outer') + ' .m2-gx', function (a) { a.click(); }); await wait();

  // 13. reload
  var before13 = (await ours()).filter(function (r) { return r[0] === 'G'; }).join('|');
  await page.reload({ waitUntil: 'load' }); await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await wait(3000);
  if (!(await page.$('#m2-list .m2-map:visible'))) await page.click('.m2-ri[data-win="list"]');
  await wait(1500);
  var r13 = await ours();
  ok('13. reloaded: the same groups, the map still in Deep', r13.filter(function (r) { return r[0] === 'G'; }).join('|') === before13 && find(r13, 'M nested-a').indexOf('[Outer/Mid/Deep]') > 0, r13.join(' | '));

  ok('no script errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok'); process.exit(bad ? 1 : 0);
})();
