// The list's ··· on a map row with the file extensions hidden (Settings, List): the name cut shorter while the dots show,
// its own ellipsis before them, never under them.
//   1. At rest a long name runs to the row's end, cut by its ellipsis; no dots seen.
//   2. The pointer on the row's end: the dots shown, the name's text ends before the first dot, still cut by its ellipsis.
//   3. The dots stay where they were before the name was cut: nothing moves under the pointer.
//   4. The pointer away: the name back to its full width.
//   5. The menu opened by the dots: the name stays short while it is open; Escape closes it and the name comes back.
//   6. A short name: unchanged by the dots.
//   7. Extensions shown: the dots take the extension's place, the name's width unchanged.
//   No script error.
//   node tests/list-more-name.js [base address]   PAGE=<built page> serves a page with the working tree's atlas-app.html
var { chromium } = require('playwright'), fs = require('fs');
var base = process.argv[2] || 'https://viewer-source.github.io/';
(async function () {
  var b = await chromium.launch(), errs = [], bad = 0;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var mk = async function (hidden) {
    var ctx = await b.newContext({ viewport: { width: 1200, height: 800 } }), page = await ctx.newPage();
    page.on('pageerror', function (e) { errs.push(e.message); });
    if (process.env.PAGE) await page.route(function (u) { return u.origin + u.pathname === base.replace(/\/$/, '') + '/'; }, function (r) { r.fulfill({ status: 200, contentType: 'text/html', body: fs.readFileSync(process.env.PAGE, 'utf8') }); });
    await page.addInitScript(function (h) { try { if (h) localStorage.setItem('atlas-format-ext', 'hidden'); else localStorage.removeItem('atlas-format-ext'); } catch (e) {} }, hidden);
    await page.goto(base, { waitUntil: 'load' });
    await page.waitForSelector('#m2-list .m2-map .m2-name', { timeout: 30000 });
    await page.waitForTimeout(800);
    return page;
  };
  // a row's measures: the name's box and whether its text is cut, the dots' box and its first dot's left edge
  var measure = function (page, i) {
    return page.evaluate(function (i) {
      var r = document.querySelectorAll('#m2-list .m2-map')[i], n = r.querySelector('.m2-name'), d = r.querySelector('.m2-more'), rn = n.getBoundingClientRect(), rd = d.getBoundingClientRect();
      return { nameRight: rn.right, cut: n.scrollWidth > n.clientWidth + 1, dotsLeft: rd.left, firstDot: rd.left + 3.5, dotsShown: getComputedStyle(d).opacity === '1' && getComputedStyle(d).visibility === 'visible', rowRight: r.getBoundingClientRect().right };
    }, i);
  };
  var rows = async function (page) {
    return page.$$eval('#m2-list .m2-map', function (l) {
      return l.map(function (r, i) { var n = r.querySelector('.m2-name'), ok = r.offsetParent && n && r.querySelector(':scope > .m2-more'); return ok ? { i: i, cut: n.scrollWidth > n.clientWidth + 1, room: r.clientWidth - n.scrollWidth } : null; }).filter(Boolean);
    });
  };
  var hoverDots = async function (page, i) {
    var r = (await page.$$('#m2-list .m2-map'))[i];
    await r.scrollIntoViewIfNeeded();
    var box = await (await r.$('.m2-more')).boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.waitForTimeout(150);
  };

  var page = await mk(true), list = await rows(page), long = list.filter(function (x) { return x.cut; })[0], short = list.filter(function (x) { return !x.cut && x.room > 60; })[0];
  if (!long) { console.log('WRONG no long name in the list to try'); process.exit(1); }
  var rest = await measure(page, long.i);
  ok('1. at rest a long name runs to the row\'s end, cut, no dots', rest.cut && !rest.dotsShown && rest.rowRight - rest.nameRight < 14, JSON.stringify(rest));
  await hoverDots(page, long.i);
  var on = await measure(page, long.i);
  ok('2. dots shown, the name ends before the first dot, still cut', on.dotsShown && on.cut && on.nameRight <= on.firstDot - 2, JSON.stringify(on));
  ok('3. the dots did not move', Math.abs(on.dotsLeft - rest.dotsLeft) < 0.5, rest.dotsLeft + ' ' + on.dotsLeft);
  await page.mouse.move(600, 400); await page.waitForTimeout(150);
  var off = await measure(page, long.i);
  ok('4. pointer away: the name back to its full width', Math.abs(off.nameRight - rest.nameRight) < 0.5 && !off.dotsShown, rest.nameRight + ' ' + off.nameRight);
  await hoverDots(page, long.i);
  var row = (await page.$$('#m2-list .m2-map'))[long.i];
  await (await row.$('.m2-more')).click();
  await page.waitForTimeout(200);
  await page.mouse.move(600, 400); await page.waitForTimeout(150);
  var open = await measure(page, long.i), menu = await page.$('.m2-cx');
  ok('5. menu open: the name stays short', !!menu && open.nameRight <= open.firstDot - 2 && open.dotsShown, JSON.stringify(open));
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  var shut = await measure(page, long.i);
  ok('5. menu closed: the name back', !(await page.$('.m2-cx')) && Math.abs(shut.nameRight - rest.nameRight) < 0.5, JSON.stringify(shut));
  if (short) {
    var s0 = await measure(page, short.i); await hoverDots(page, short.i); var s1 = await measure(page, short.i);
    ok('6. a short name unchanged by the dots', !s1.cut && Math.abs(s0.nameRight - s1.nameRight) < 0.5 && s1.dotsShown, JSON.stringify([s0, s1]));
  } else ok('6. a short name in the list to try', false);
  await page.context().close();

  page = await mk(false);
  var shown = (await page.$$eval('#m2-list .m2-map', function (l) { return l.map(function (r, i) { var n = r.querySelector('.m2-name'); return r.offsetParent && n && n.scrollWidth > n.clientWidth + 1 && r.querySelector('.m2-fx > .m2-more') ? i : -1; }).filter(function (i) { return i >= 0; }); }))[0];
  if (shown === undefined) ok('7. a long name with its extension to try', false);
  else {
    var w0 = await page.evaluate(function (i) { return document.querySelectorAll('#m2-list .m2-map')[i].querySelector('.m2-name').getBoundingClientRect().right; }, shown);
    var r7 = (await page.$$('#m2-list .m2-map'))[shown]; await r7.scrollIntoViewIfNeeded();
    var fb = await (await r7.$('.m2-fx')).boundingBox(); await page.mouse.move(fb.x + fb.width / 2, fb.y + fb.height / 2); await page.waitForTimeout(150);
    var w1 = await page.evaluate(function (i) { var r = document.querySelectorAll('#m2-list .m2-map')[i]; return { right: r.querySelector('.m2-name').getBoundingClientRect().right, dots: getComputedStyle(r.querySelector('.m2-more')).opacity }; }, shown);
    ok('7. extensions shown: dots in the extension\'s place, the name unchanged', w1.dots === '1' && Math.abs(w1.right - w0) < 0.5, w0 + ' ' + JSON.stringify(w1));
  }
  ok('no script error', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
