// Overlays' drop-downs (Scale, Shown on, the Normalise line; the Names column the same): each opens the viewer's own
// list, drawn dark in every theme, never the browser's own list whose colours follow the computer's appearance; the value in force checked and lit, type to jump, Enter chooses, Esc closes; the value set as the select's
// was. Played in the Light and Dark flat themes on the demo's eNOS CellDesigner map. SHOTS=<folder>: a picture of each
// menu open, in each theme.
//   node tests/overlay-dropdowns.js [base] [--local]
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js'), ovAdd = require('./lib/ov-add.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), cp = require('child_process');
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0, here = path.join(__dirname, '..');
var base = args.filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/';
function liquid(s) { return s.replace(/\{\{ include\.\w+ \| default: "([^"]*)" \}\}/g, '$1'); }
function viewerHunks() {
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'origin/main', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString();
  return d.split(/\n(?=@@ )/).slice(1).map(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    return [liquid(o.join('\n')), liquid(n.join('\n'))];
  });
}
(async function () {
  var b = await chromium.launch(), bad = 0, missed = 0, errs = [], shots = process.env.SHOTS;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var tmp = require('os').tmpdir(), tc = path.join(tmp, 'time-course.csv'), fc = path.join(tmp, 'fold-change.csv');
  fs.writeFileSync(tc, 'name,A 2 h,B 8 h,C 24 h\nCAV1,0.4,1,0.75\neNOS,-0.2,-0.5,0.3\nNOSTRIN,0.1,0.25,-0.6\nCYGB,-0.3,0.6,0.2\n');
  fs.writeFileSync(fc, 'name,value\nCAV1,5.8\neNOS,-2.9\nNOSTRIN,0.6\nCYGB,-0.3\n');
  for (var theme of [null, 'dark-flat']) {
    var T = theme ? 'Dark flat' : 'Light';
    console.log('-- ' + T);
    var ctx = await b.newContext({ viewport: { width: 1500, height: 950 }, deviceScaleFactor: shots ? 2 : 1 }), page = await ctx.newPage();
    page.on('pageerror', function (e) { errs.push(e.message); });
    await ctx.addInitScript(function (t) { try { if (t) localStorage.setItem('atlas-theme', t); else localStorage.removeItem('atlas-theme'); } catch (e) {} }, theme);
    if (local) {
      var hunks = viewerHunks();
      await page.route(function (u) { return u.href.split('#')[0].split('?')[0] === base.split('#')[0]; }, async function (r) {
        var res = await r.fetch(), t = await res.text();
        hunks.forEach(function (h) { if (t.indexOf(h[0]) >= 0) t = t.replace(h[0], function () { return h[1]; }); else missed++; });
        r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
      });
      await page.route(/\/overlay\/[a-z]+\.js/, function (r) {
        r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(path.join(here, 'overlay', new URL(r.request().url()).pathname.split('/').pop()), 'utf8') });
      });
    }
    await page.goto(base, { waitUntil: 'load' });
    await page.evaluate(function () { localStorage.removeItem('atlas-overlays:' + location.pathname); });
    await page.goto('about:blank'); await page.goto(await mapAddr.url(base + '#' + (process.env.MAP || 'test-enos-celldesigner')), { waitUntil: 'load' });
    await page.waitForFunction(function () { var i = document.getElementById('m2-img'); return i && /\.svg|^blob:/.test(i.src || ''); }, null, { timeout: 30000 });
    await settle(page, 2000);
    if (!(await page.$('#m2-info .m2-ov-list, #m2-info .m2-ov-drop'))) await page.click('#m2-rail .m2-ri[data-win="plug"]');
    await page.waitForSelector('#m2-info .m2-ov-drop', { timeout: 30000 });
    await page.setInputFiles('#m2-info .m2-ov-file', tc); await settle(page, 1500);
    await ovAdd(page); await page.setInputFiles('#m2-info .m2-ov-file', fc); await settle(page, 1500);
    var L = '#m2-info .m2-ov-list > .m2-ov-set[data-file="fold-change.csv"]';
    await page.click(L + ' .m2-ov-more'); await settle(page, 500);
    var menu = function () {
      return page.evaluate(function () {
        var m = document.querySelectorAll('.m2-cx'); m = m[m.length - 1]; if (!m) return null;
        var lum = function (c) { var v = (c.match(/\d+(\.\d+)?/g) || []).slice(0, 3).map(Number); return (0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]) / 255; };
        var bs = Array.prototype.slice.call(m.querySelectorAll('button'));
        return { pick: m.classList.contains('m2-cx-pick'), bg: lum(getComputedStyle(m).backgroundColor), text: lum(getComputedStyle(bs[bs.length - 1]).color),
          items: bs.map(function (x) { return (x.firstChild && x.firstChild.nodeType === 3 ? x.firstChild.textContent : x.textContent).trim(); }),
          on: bs.map(function (x) { return x.getAttribute('aria-checked'); }), focus: bs.indexOf(document.activeElement) };
      });
    };
    var shoot = async function (name) {
      if (!shots) return;
      var r = await page.evaluate(function () { var p = document.querySelector('#m2-info').getBoundingClientRect(), m = document.querySelectorAll('.m2-cx'); m = m[m.length - 1].getBoundingClientRect(); var x0 = Math.min(p.left, m.left - 6), x1 = Math.max(p.right, m.right + 6); return { x: x0, y: p.top, width: x1 - x0, height: Math.min(Math.max(m.bottom + 8, 400), p.bottom) - p.top }; });
      await page.screenshot({ path: path.join(shots, (theme ? 'dark-' : 'light-') + name + '.png'), clip: r });
    };
    var open = async function (sel) { await page.dispatchEvent(sel, 'mousedown'); await settle(page, 400); return menu(); };
    var dark = function (m) { return m && m.pick && m.bg < 0.2 && m.text > 0.8; };
    var m = await open('#m2-info .m2-ov-scale');
    ok(T + ': Scale opens our list, dark, light text (' + JSON.stringify(m && [m.bg.toFixed(2), m.text.toFixed(2)]) + ')', dark(m), JSON.stringify(m));
    ok(T + ': Linear checked and lit on opening', m && m.items.join('|') === 'Linear|Log' && m.on[0] === 'true' && m.focus === 0, JSON.stringify(m));
    await page.mouse.move(2, 2); await shoot('scale');
    await page.keyboard.press('l'); await page.keyboard.press('o'); await settle(page, 100);
    m = await menu();
    ok(T + ': typing "lo" goes to Log', m && m.focus === 1, JSON.stringify(m));
    await page.keyboard.press('Enter'); await settle(page, 1200);
    ok(T + ': Enter chooses it: the select holds log, the list closed', (await page.$eval('#m2-info .m2-ov-scale', function (x) { return x.value; })) === 'log' && !(await page.$('.m2-cx')));
    await page.focus('#m2-info .m2-ov-scale'); await page.keyboard.press('ArrowDown'); await settle(page, 400);
    m = await menu();
    ok(T + ': ArrowDown on the closed select opens the list on Log', m && m.pick && m.on[1] === 'true' && m.focus === 1, JSON.stringify(m));
    await page.keyboard.press('Escape'); await settle(page, 300);
    ok(T + ': Esc closes it, the value kept', !(await page.$('.m2-cx')) && (await page.$eval('#m2-info .m2-ov-scale', function (x) { return x.value; })) === 'log');
    m = await open(L + ' .m2-ov-shownon');
    ok(T + ': Shown on opens the same dark list', dark(m) && m.items[0] === 'This map' && m.on[0] === 'true', JSON.stringify(m));
    await page.mouse.move(2, 2); await shoot('shown-on');
    await page.keyboard.press('Escape'); await settle(page, 300);
    await page.click(L + ' > .m2-ov-normrow .m2-ov-norm'); await settle(page, 400);
    m = await menu();
    ok(T + ': the Normalise line opens the same dark list', dark(m) && m.items[0] === 'Normalise separately' && m.on[0] === 'true', JSON.stringify(m));
    await page.mouse.move(2, 2); await shoot('normalise');
    await page.keyboard.press('Escape'); await settle(page, 300);
    await page.click(L + ' .m2-ov-line', { button: 'right' }); await settle(page, 300);
    m = await menu();
    ok(T + ': a right-click menu keeps its own look', m && !m.pick, JSON.stringify(m));
    await page.keyboard.press('Escape');
    await ctx.close();
  }
  ok('no page error', !errs.length, errs.join(' | '));
  if (local) ok('every hunk routed in', !missed, missed + ' missed');
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
