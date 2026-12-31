// The developer panel (dev/looks.js, book viewer/interface-looks-3): a visitor loads nothing of it; Ctrl+Shift+D opens
// it; a look switched sets every named value of dev/looks/names.tsv to the look file's value (the default look the
// page's own values, written out), the look's theme with it, and reaches the rules (Settings' section titles, the
// tick boxes); Ctrl+Shift+L flips the last two; the look is put in before anything is painted at a reload, the panel
// open again if it was; ?dev=0 drops it and loads nothing; ?dev opens it; a value changed and saved as a new look.
//   node tests/dev-looks.js [base address] [--local]   (--local: the working tree's page changes and dev/ files)
var mapAddr = require('./lib/map-id.js'), settle = require('./lib/settle.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), cp = require('child_process');
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
var parse = require('./looks.js').parse;
function hunks() {   // the page's changes since HEAD with two lines round each, so a line added alone has a place
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString();
  return d.split(/\n(?=@@ )/).slice(1).map(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    var lq = function (s) { return s.replace(/\{\{ include\.dev \| default: "\/dev\/" \}\}/g, '/dev/'); };   // as the live page has it
    return [lq(o.join('\n')), lq(n.join('\n'))];
  });
}
function norm(v) { return String(v || '').replace(/\s+/g, ' ').trim().toLowerCase(); }
(async function () {
  var bad = 0, ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var names = fs.readFileSync(path.join(here, 'dev/looks/names.tsv'), 'utf8').split('\n').filter(function (l) { return l.trim() && l[0] !== '#'; }).slice(1).map(function (l) { var c = l.split('\t'); return { name: c[0], scope: c[1].trim(), fallback: c[4] || '' }; });
  var look = function (n) { return parse(fs.readFileSync(path.join(here, 'dev/looks', n + '.css'), 'utf8')); };
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage(), errs = [], asked = [];
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('request', function (r) { if (/\/dev\//.test(new URL(r.url()).pathname)) asked.push(r.url()); });
  page.on('dialog', function (d) { d.accept(d.type() === 'prompt' ? 'tried-here' : undefined).catch(function () {}); });
  await page.addInitScript(function () { try { localStorage.setItem('atlas-where-test', '1'); } catch (e) {} });
  if (local) {
    var hs = hunks(), root = base.split('#')[0];
    await ctx.route(function (u) { return u.href.split('#')[0].split('?')[0] === root; }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      hs.forEach(function (h) { if (t.indexOf(h[0]) >= 0) t = t.replace(h[0], function () { return h[1]; }); else miss++; });
      if (miss) console.log('note  ' + miss + ' of ' + hs.length + ' changes not found in the live page');
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
    await ctx.route(/\/dev\/[\w./-]+(\?.*)?$/, function (r) {
      var p = new URL(r.request().url()).pathname.replace(/^.*\/dev\//, 'dev/'), f = path.join(here, p);
      if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ status: 200, contentType: /\.js$/.test(p) ? 'application/javascript' : 'text/plain', body: fs.readFileSync(f, 'utf8') });
    });
  }
  var addr = await mapAddr.url(base + '#test-glycolysis-sbgn'), withQ = function (q) { return addr.replace(/(#|$)/, q + '$1'); };
  var go = async function (u) { await page.goto(u, { waitUntil: 'load' }); await page.waitForSelector('#m2-setwin', { state: 'attached', timeout: 30000 }); await settle(page, 1500); };
  var values = function () {
    return page.evaluate(function (ns) {
      return ns.map(function (n) {
        var e = n.scope === ':root' ? document.documentElement : document.querySelector(n.scope.split(',')[0].trim());
        var cs = getComputedStyle(e), v = cs.getPropertyValue(n.name).trim();
        if (!v && n.fallback === 'inherited') { var r = ns.filter(function (x) { return x.name === n.name && x.scope === ':root'; })[0]; n = r || n; cs = getComputedStyle(document.documentElement); }
        var m = !v && /^var\((--[\w-]+)\)$/.exec(n.fallback);
        return v || (m ? cs.getPropertyValue(m[1]).trim() : '');
      });
    }, names);
  };
  var same = function (got, lk) { return names.map(function (n, i) { var w = (lk.values[n.scope.split(',').map(function (x) { return x.trim(); }).join(', ')] || {})[n.name]; return norm(got[i]) === norm(w) ? '' : n.name + ' (' + n.scope + ') ' + got[i] + ' for ' + w; }).filter(Boolean); };
  // 1. a visitor
  await go(addr);
  var own = await values();
  ok('a visitor: nothing of the panel fetched', asked.length === 0, asked.join(' '));
  ok('a visitor: no panel, no look', !(await page.$('#m2-dev')) && !(await page.getAttribute('html', 'data-look')));
  var w1 = same(own, look('crisp'));
  ok('the default look, crisp, is the page\'s own values written out (' + names.length + ' names)', !w1.length, w1.join('; '));
  // 2. the chord
  await page.keyboard.press('Control+Shift+D');
  await page.waitForSelector('#m2-dev', { state: 'visible', timeout: 10000 }).catch(function () {});
  ok('Ctrl+Shift+D opens the panel, its code fetched then', await page.isVisible('#m2-dev') && asked.some(function (u) { return /looks\.js/.test(u); }));
  ok('the panel lists the looks greyish and crisp', await page.$$eval('#m2-dev [data-look]', function (l) { return l.map(function (x) { return x.dataset.look; }).join(','); }).then(function (s) { return /greyish/.test(s) && /crisp/.test(s); }));
  // 3. switched
  await page.click('#m2-dev [data-look="greyish"]'); await settle(page, 500);
  var g = await values(), w2 = same(g, look('greyish'));
  ok('greyish: every named value its file\'s', !w2.length, w2.join('; '));
  ok('greyish: its theme, Fog, named so in Settings', (await page.getAttribute('html', 'data-theme')) === 'fog' && (await page.$eval('#m2-set-theme', function (s) { return s.value; })) === 'fog');
  var seen = await page.evaluate(function () {
    var k = document.querySelector('#m2-setwin .m2-set-k'), c = document.querySelector('#m2-setwin input[type="checkbox"]');
    return { head: k && getComputedStyle(k).color, tick: c && getComputedStyle(c).width };
  });
  ok('greyish reaches the rules: a Settings section title in #202124, a tick box 12 px', seen.head === 'rgb(32, 33, 36)' && seen.tick === '12px', JSON.stringify(seen));
  await page.click('#m2-dev [data-look="crisp"]'); await settle(page, 500);
  var c = await values(), w3 = same(c, look('crisp'));
  ok('crisp: every named value its file\'s', !w3.length, w3.join('; '));
  ok('crisp: the default theme (no theme attribute)', (await page.getAttribute('html', 'data-theme')) === null);
  // 4. the flip key
  await page.keyboard.press('Control+Shift+L'); await settle(page, 300);
  ok('Ctrl+Shift+L flips to greyish', (await page.getAttribute('html', 'data-look')) === 'greyish');
  await page.keyboard.press('Control+Shift+L'); await settle(page, 300);
  ok('and back to crisp', (await page.getAttribute('html', 'data-look')) === 'crisp');
  await page.keyboard.press('Control+Shift+L'); await settle(page, 300);
  // 5. a reload
  var early = null;
  page.once('domcontentloaded', async function () { early = await page.getAttribute('html', 'data-look').catch(function () { return 'gone'; }); });
  await page.reload({ waitUntil: 'load' }); await page.waitForSelector('#m2-setwin', { state: 'attached', timeout: 30000 }); await settle(page, 1500);
  ok('a reload: the look put in before the page is drawn', early === 'greyish', String(early));
  ok('a reload: the panel open again', await page.isVisible('#m2-dev'));
  var w4 = same(await values(), look('greyish'));
  ok('a reload: every value still greyish\'s', !w4.length, w4.join('; '));
  // 6. a value changed, saved as a look of this browser
  await page.evaluate(function () { window.M2Dev.change('#m2-setwin', '--m2-head', '#aa0000'); });
  ok('a value changed: in force at once', (await page.evaluate(function () { return getComputedStyle(document.querySelector('#m2-setwin .m2-set-k')).color; })) === 'rgb(170, 0, 0)');
  await page.click('#m2-dev .m2-dev-acts button:first-child'); await settle(page, 400);
  ok('Save as new look: kept in this browser and in force', (await page.getAttribute('html', 'data-look')) === 'tried-here' && await page.isVisible('#m2-dev [data-look="tried-here"]'));
  ok('the recipe lists what it changes against crisp', /--m2-head \(Settings\): #888 → #aa0000/.test(await page.textContent('#m2-dev [data-sec="What this look changes"]')));
  // 7. closed, then ?dev=0
  await page.keyboard.press('Control+Shift+D'); await settle(page, 300);
  ok('Ctrl+Shift+D closes it', !(await page.isVisible('#m2-dev')));
  asked = [];
  await go(withQ('?dev=0'));
  ok('?dev=0: no look, the theme Settings keeps, nothing fetched', !(await page.getAttribute('html', 'data-look')) && (await page.getAttribute('html', 'data-theme')) === null && asked.length === 0, asked.join(' '));
  var w5 = same(await values(), look('crisp'));
  ok('?dev=0: the page\'s own values', !w5.length, w5.join('; '));
  await go(withQ('?dev'));
  ok('?dev opens the panel', await page.isVisible('#m2-dev'));
  ok('the look saved here is still listed', await page.isVisible('#m2-dev [data-look="tried-here"]'));
  ok('no page errors', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
