// The developer window (dev/looks.js, book viewer/developer-window-1, looks viewer/interface-looks-3 and -4): a visitor
// loads nothing of it; Settings has no Menus section; Ctrl+Shift+D opens it where About this map stands, its full height,
// two thirds of its width, on the tool Right-click menus the first time, the tool chosen at its top; a look switched sets every named value of dev/looks/names.tsv to
// the look file's value (the default look the page's own values, written out) and never the theme; every role's
// value reaches its probe (names.tsv) on the screen; on a dark theme the look's dark block is drawn and edited, the
// light values untouched; contrast shown with its floor; the panels' default widths tried apart from looks; folded
// and moved, kept; Ctrl+Shift+L flips the last two; the look is put in before anything is painted at a reload, the
// window open again, on the tool used last, if it was; ?dev=0 drops it and loads nothing; ?dev opens it; a value changed and saved as a new look.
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
  var names = require('./looks.js').names();
  var look = function (n) { return parse(fs.readFileSync(path.join(here, 'dev/looks', n + '.css'), 'utf8')); };
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, acceptDownloads: true }), page = await ctx.newPage(), errs = [], asked = [], said = [];
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('request', function (r) { if (/\/dev\//.test(new URL(r.url()).pathname)) asked.push(r.url()); });
  page.on('dialog', function (d) { said.push(d.message()); (d.type() === 'prompt' ? d.accept('tried-here') : d.dismiss()).catch(function () {}); });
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
  var values = function () {   // every named value as the page draws it now
    return page.evaluate(function (ns) {
      return ns.map(function (n) {
        var e = n.scope === ':root' ? document.documentElement : document.querySelector(n.scope.split(',')[0].trim());
        var cs = getComputedStyle(e), v = cs.getPropertyValue(n.name).trim(), fb = n.fallback;
        if (!v && fb === 'inherited') { var r = ns.filter(function (x) { return x.name === n.name && x.scope === ':root'; })[0]; fb = r ? r.fallback : ''; v = getComputedStyle(document.documentElement).getPropertyValue(n.name).trim(); cs = getComputedStyle(document.documentElement); }
        if (!v && /^#/.test(fb)) return fb;
        var m = !v && /^var\((--[\w-]+)\)$/.exec(fb);
        return v || (m ? cs.getPropertyValue(m[1]).trim() : '');
      });
    }, names);
  };
  var same = function (got, vals) { return names.map(function (n, i) { var w = (vals[n.scope] || {})[n.name]; return w === undefined || norm(got[i]) === norm(w) ? '' : n.name + ' (' + n.scope + ') ' + got[i] + ' for ' + w; }).filter(Boolean); };
  var theme = async function (t) { await page.evaluate(function (t) { var s = document.getElementById('m2-set-theme'); s.value = t; s.dispatchEvent(new Event('change', { bubbles: true })); }, t); await settle(page, 600); };
  // 1. a visitor
  await go(addr);
  var own = await values();
  ok('a visitor: nothing of the panel fetched', asked.length === 0, asked.join(' '));
  ok('a visitor: no panel, no look', !(await page.$('#m2-dev')) && !(await page.getAttribute('html', 'data-look')));
  var w1 = same(own, look('crisp').values);
  ok('the default look, crisp, is the page\'s own values written out (' + names.length + ' names)', !w1.length, w1.join('; '));
  ok('Settings has no Menus section and no Edit right-click menus', !(await page.$('#m2-set-menus')) && !/Edit right-click menus/.test(await page.textContent('#m2-setwin')));
  await page.click('.m2-ri[data-win="text"]'); await settle(page, 400);
  var about = await page.evaluate(function () { var r = document.getElementById('m2-textwin').getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height }; });
  await page.click('#m2-tw-close'); await settle(page, 300);
  // 2. the chord, the place
  await page.keyboard.press('Control+Shift+D');
  await page.waitForSelector('#m2-dev', { state: 'visible', timeout: 10000 }).catch(function () {});
  ok('Ctrl+Shift+D opens the panel, its code fetched then', await page.isVisible('#m2-dev') && asked.some(function (u) { return /looks\.js/.test(u); }));
  var where = await page.evaluate(function () { var d = document.getElementById('m2-dev').getBoundingClientRect(); return { l: d.left, t: d.top, w: d.width, h: d.height }; });
  ok('the window stands where About this map stands, its full height, two thirds of its width (' + [where.l, where.t, where.w, where.h].map(Math.round).join(', ') + ' against ' + [about.l, about.t, about.w, about.h].map(Math.round).join(', ') + ')',
    Math.abs(where.t - about.t) < 2 && Math.abs(where.h - about.h) < 2 && Math.abs(where.w - about.w * 2 / 3) < 3 && Math.abs(where.l + where.w / 2 - (about.l + about.w / 2)) < 3);
  ok('no greyed page behind it', !(await page.$('.m2-me-veil')));
  ok('the first time on the tool Right-click menus, its editor in the window', await page.$eval('#m2-dev .m2-dev-tool', function (s) { return s.value; }) === 'Right-click menus' && !!(await page.$('#m2-dev .m2-me .m2-me-pickmenu')));
  ok('the tools in the drop-down: Right-click menus, Looks, Panel widths, Themes, GitHub reads, Reloads', (await page.$$eval('#m2-dev .m2-dev-tool option', function (l) { return l.map(function (o) { return o.value; }).join(', '); })) === 'Right-click menus, Looks, Panel widths, Themes, GitHub reads, Reloads');
  ok('the menus tool keeps its hover text', /Arrange the items and lines of every right-click menu/.test(await page.getAttribute('#m2-dev .m2-dev-tool', 'title')));
  // the Reloads tool: one tick, off by default, kept in this browser (atlas-dev-smooth-reload '1'), the page held at a reload only where ticked (tests/reload-hold.js)
  var toolWas = await page.$eval('#m2-dev .m2-dev-tool', function (s) { return s.value; });
  await page.selectOption('#m2-dev .m2-dev-tool', 'Reloads'); await settle(page, 200);
  var rl = await page.evaluate(function () { var c = document.querySelector('#m2-dev .m2-dev-body input[type="checkbox"]'); return c ? { on: c.checked, text: c.parentNode.textContent.trim(), tip: c.parentNode.title, key: localStorage.getItem('atlas-dev-smooth-reload') } : null; });
  ok('the Reloads tool: one tick, not ticked by default', rl && !rl.on && rl.key === null && rl.text === 'Static picture at reload up to 0.4 s' && /static picture/.test(rl.tip), JSON.stringify(rl));
  await page.click('#m2-dev .m2-dev-body input[type="checkbox"]');
  var k1 = await page.evaluate(function () { return localStorage.getItem('atlas-dev-smooth-reload'); });
  await page.click('#m2-dev .m2-dev-body input[type="checkbox"]');
  var k2 = await page.evaluate(function () { return localStorage.getItem('atlas-dev-smooth-reload'); });
  ok('the Reloads tick kept in this browser: ticked \'1\', not ticked no key', k1 === '1' && k2 === null, k1 + ' / ' + k2);
  await page.selectOption('#m2-dev .m2-dev-tool', toolWas); await settle(page, 200);
  ok('no item chosen: no column of other menus, the hint says how', !(await page.$('#m2-dev .m2-me-stack')) && /Click an item to see the other menus holding it/.test(await page.textContent('#m2-dev .m2-me-say')));
  await page.click('#m2-dev .m2-me-pickmenu[data-id="edit-macromolecule"]'); await settle(page, 200);
  await page.click('#m2-dev .m2-me-main .m2-me-row:text-is("Delete")'); await settle(page, 300);
  var under = await page.evaluate(function () { var m = document.querySelector('#m2-dev .m2-me-main').getBoundingClientRect(), s = document.querySelector('#m2-dev .m2-me-stack'), n = document.querySelector('#m2-dev .m2-me-nav').getBoundingClientRect(); if (!s) return null; s = s.getBoundingClientRect(); return { under: s.top >= m.bottom - 1 && Math.abs(s.left - m.left) < 2, beside: m.left >= n.right - 1, cards: document.querySelectorAll('#m2-dev .m2-me-mini').length }; });
  ok('an item clicked: the other menus holding it under the menu, the list beside it', under && under.under && under.beside && under.cards >= 8, JSON.stringify(under));
  await page.mouse.click(300, 880); await page.keyboard.press('ArrowDown'); await settle(page, 200);
  ok('the keys outside the window are the page\'s again', (await page.textContent('#m2-dev .m2-me-main .m2-me-pick')) === 'Delete');
  await page.selectOption('#m2-dev .m2-dev-tool', 'Looks'); await settle(page, 400);
  ok('Looks chosen: the editor of the menus gone, the looks shown', !(await page.$('#m2-dev .m2-me')) && !!(await page.$('#m2-dev [data-look="crisp"]')));
  ok('the panel lists the looks greyish and crisp', await page.$$eval('#m2-dev [data-look]', function (l) { return l.map(function (x) { return x.dataset.look; }).join(','); }).then(function (s) { return /greyish/.test(s) && /crisp/.test(s); }));
  ok('the panel names the theme in force', /Theme: Light/.test(await page.textContent('#m2-dev .m2-dev-theme')));
  // 3. switched
  await page.click('#m2-dev [data-look="greyish"]'); await settle(page, 500);
  var g = await values(), w2 = same(g, look('greyish').values);
  ok('greyish: every named value its file\'s', !w2.length, w2.join('; '));
  ok('greyish: the theme not changed', (await page.getAttribute('html', 'data-theme')) === null);
  var seen = await page.evaluate(function () {
    var k = document.querySelector('#m2-setwin .m2-set-k'), c = document.querySelector('#m2-setwin input[type="checkbox"]');
    return { head: k && getComputedStyle(k).color, tick: c && getComputedStyle(c).width };
  });
  ok('greyish reaches the rules: a Settings section title in #202124, a tick box 12 px', seen.head === 'rgb(32, 33, 36)' && seen.tick === '12px', JSON.stringify(seen));
  var cr = await page.$eval('#m2-dev .m2-dev-val[data-name="--m2-ed-value"] .m2-dev-cr', function (e) { return { r: +e.dataset.ratio, f: +e.dataset.floor, low: e.classList.contains('m2-dev-low') }; }).catch(function () { return null; });
  ok('contrast shown with its floor: main text ' + (cr && cr.r) + ':1 against 4.5:1', cr && cr.f === 4.5 && cr.r > 10 && !cr.low, JSON.stringify(cr));
  await page.evaluate(function () { window.M2Dev.change('#m2-editwin, #m2-setwin', '--m2-ed-name', '#cccccc'); });
  var low = await page.$eval('#m2-dev .m2-dev-val[data-name="--m2-ed-name"] .m2-dev-cr', function (e) { return e.classList.contains('m2-dev-low'); }).catch(function () { return null; });
  ok('a grey under its floor is marked', low === true);
  await page.click('#m2-dev [data-look="crisp"]'); await settle(page, 500);
  var w3 = same(await values(), look('crisp').values);
  ok('crisp: every named value its file\'s', !w3.length, w3.join('; '));
  // 4. every role reaches its probe: each value set to an extreme, the probe's drawing changes
  var miss = [], absent = [];
  if (!(await page.isVisible('#m2-editwin'))) await page.click('.m2-ri[data-win="edit"]');
  if (await page.isVisible('#m2-ed-this')) await page.click('#m2-ed-this');
  await settle(page, 1000);
  for (var n of names) {
    if (!n.probe) continue;
    var pr = n.probe.split('|'), sel = pr[0], prop = pr[1], hov = pr[2] === 'hover';
    var read = async function () {
      var h = await page.$(sel); if (!h) return null;
      if (hov) { await h.hover({ force: true }).catch(function () {}); await settle(page, 150); }
      var v = await h.evaluate(function (e, p) { return getComputedStyle(e).getPropertyValue(p); }, prop);
      if (hov) await page.mouse.move(2, 2);
      return v;
    };
    var before = await read();
    if (before === null && /\[aria-pressed="true"\]/.test(sel)) {   // a glyph in hand: one taken from the palette first
      var take = await page.$(sel.replace(/\[aria-pressed="true"\]/, ''));
      if (take) { await take.click().catch(function () {}); await page.mouse.move(2, 2); await settle(page, 200); before = await read(); }
    }
    if (before === null) { absent.push(n.name + ' (' + sel + ')'); continue; }
    var extreme = n.role === 'sizes' ? (n.name === '--m2-label-col' ? '150px' : n.name === '--m2-hair' ? '3px' : '27px') : '#ff00ff';
    await page.evaluate(function (a) { window.M2Dev.change(a[0], a[1], a[2], false); }, [n.scope, n.name, extreme]);
    var after = await read();
    if (process.env.DEBUG) console.log('probe', n.name, before, after);
    if (after === before) miss.push(n.name + (n.scope === ':root' ? '' : ' in ' + n.scope) + ': ' + sel + ' ' + prop + ' stayed ' + before);
    await page.evaluate(function () { localStorage.removeItem('atlas-dev-draft'); window.M2Dev.use('greyish'); window.M2Dev.use('crisp'); });
  }
  ok('every role reaches its probe on the screen (' + names.filter(function (n) { return n.probe; }).length + ' probes' + (absent.length ? ', ' + absent.length + ' not on this page: ' + absent.join(', ') : '') + ')', !miss.length, miss.join('; '));
  // 5. a dark theme: the dark block drawn and edited, the light values untouched
  await page.click('#m2-dev [data-look="greyish"]'); await settle(page, 300);
  await theme('dark-flat');
  var dk = await values(), w6 = same(dk, look('greyish').dark);
  ok('Dark: greyish\'s dark block drawn', !w6.length, w6.join('; '));
  ok('Dark: greyish\'s sizes too (a tick box 12 px)', (await page.$eval('#m2-setwin input[type="checkbox"]', function (c) { return getComputedStyle(c).width; })) === '12px');
  ok('Dark: the panel says so', /Theme: Dark/.test(await page.textContent('#m2-dev .m2-dev-theme')) && /dark block/.test(await page.textContent('#m2-dev')));
  var readable = await page.evaluate(function () {   // the panel's own titles and names readable on the dark theme
    var bg = window.M2Dev.contrast, pb = getComputedStyle(document.getElementById('m2-dev')).backgroundColor, m = pb.match(/[\d.]+/g), g = { r: +m[0], g: +m[1], b: +m[2] };
    return ['.m2-ui-title', '.m2-ui-head', '.m2-ui-label', '.m2-dev-name'].map(function (s) { return bg(getComputedStyle(document.querySelector('#m2-dev ' + s)).color, g); });
  });
  ok('Dark: the panel\'s titles and names readable (' + readable.join(', ') + ':1, 4.5 at least)', readable.every(function (k) { return k >= 4.5; }));
  await page.fill('#m2-dev .m2-dev-field[data-name="--m2-ed-name"]', '#e0e0e0'); await page.press('#m2-dev .m2-dev-field[data-name="--m2-ed-name"]', 'Enter'); await settle(page, 300);
  var dnow = await page.evaluate(function () { return JSON.parse(localStorage.getItem('atlas-dev-draft')); });
  ok('an edit on Dark goes to the dark block', dnow && dnow.dark['#m2-editwin, #m2-setwin']['--m2-ed-name'] === '#e0e0e0' && dnow.values['#m2-editwin, #m2-setwin']['--m2-ed-name'] === '#5f6368', JSON.stringify(dnow && dnow.dark));
  await theme('white');
  var lt = await values(), wl = same(lt, look('greyish').values);
  ok('back on Light: the light values untouched', !wl.length, wl.join('; '));
  await page.evaluate(function () { localStorage.removeItem('atlas-dev-draft'); window.M2Dev.use('crisp'); });
  // 6. the flip key
  await page.keyboard.press('Control+Shift+L'); await settle(page, 300);
  ok('Ctrl+Shift+L flips to greyish', (await page.getAttribute('html', 'data-look')) === 'greyish');
  await page.keyboard.press('Control+Shift+L'); await settle(page, 300);
  ok('and back to crisp', (await page.getAttribute('html', 'data-look')) === 'crisp');
  await page.keyboard.press('Control+Shift+L'); await settle(page, 300);
  // 7. widths, apart from looks: their own tool
  await page.selectOption('#m2-dev .m2-dev-tool', 'Panel widths'); await settle(page, 300);
  var lw = function () { return page.evaluate(function () { return [getComputedStyle(document.querySelector('.m2')).getPropertyValue('--m2-list-w').trim(), getComputedStyle(document.querySelector('.m2')).getPropertyValue('--m2-info-w').trim()]; }); };
  await page.fill('#m2-dev .m2-dev-num[data-side="l"]', '300'); await page.press('#m2-dev .m2-dev-num[data-side="l"]', 'Enter');
  await page.fill('#m2-dev .m2-dev-num[data-side="r"]', '320'); await page.press('#m2-dev .m2-dev-num[data-side="r"]', 'Enter'); await settle(page, 400);
  ok('Panel widths: 300 and 320 px in force', (await lw()).join(' ') === '300px 320px', (await lw()).join(' '));
  await page.evaluate(function () { window.M2Dev.use('crisp'); }); await page.keyboard.press('Control+Shift+L'); await settle(page, 300);
  ok('a look switched: the widths stay', (await lw()).join(' ') === '300px 320px', (await lw()).join(' '));
  await page.evaluate(function () { window.M2Dev.setWidths(310, 330); });
  ok('widths set from elsewhere: the fields follow', (await page.$eval('#m2-dev .m2-dev-num[data-side="l"]', function (e) { return e.value; })) === '310');
  await page.evaluate(function () { window.M2Dev.setWidths(300, 320); });
  ok('the make-default line given', /node tests\/looks\.js widths 300 320 --write/.test(await page.textContent('#m2-dev [data-sec="Panel widths"]')));
  // 8. folded and moved, kept with the look and the widths at a reload
  await page.click('#m2-dev .m2-dev-fold'); await settle(page, 200);
  var hShut = await page.$eval('#m2-dev', function (e) { return e.getBoundingClientRect().height; });
  ok('folded to its title bar (' + Math.round(hShut) + ' px high)', hShut < 90 && !(await page.isVisible('#m2-dev .m2-dev-body')));
  var tb = await page.$('#m2-dev .m2-dev-top'), bb = await tb.boundingBox();
  await page.mouse.move(bb.x + 60, bb.y + 10); await page.mouse.down(); await page.mouse.move(bb.x + 160, bb.y + 110, { steps: 5 }); await page.mouse.up();
  var moved = await page.$eval('#m2-dev', function (e) { return e.getBoundingClientRect().top; });
  var early = null;
  page.once('domcontentloaded', async function () { early = await page.getAttribute('html', 'data-look').catch(function () { return 'gone'; }); });
  await page.reload({ waitUntil: 'load' }); await page.waitForSelector('#m2-setwin', { state: 'attached', timeout: 30000 }); await settle(page, 1500);
  ok('a reload: the look put in before the page is drawn', early === 'greyish', String(early));
  ok('a reload: the panel open again, folded, where it was moved', await page.isVisible('#m2-dev') && await page.$eval('#m2-dev', function (e) { return e.classList.contains('m2-dev-shut'); }) && Math.abs((await page.$eval('#m2-dev', function (e) { return e.getBoundingClientRect().top; })) - moved) < 3);
  ok('a reload: on the tool used last, Panel widths', (await page.$eval('#m2-dev .m2-dev-tool', function (s) { return s.value; })) === 'Panel widths');
  ok('a reload: the widths kept', (await lw()).join(' ') === '300px 320px', (await lw()).join(' '));
  var w4 = same(await values(), look('greyish').values);
  ok('a reload: every value still greyish\'s', !w4.length, w4.join('; '));
  await page.click('#m2-dev .m2-dev-fold'); await settle(page, 200);
  await page.evaluate(function () { window.M2Dev.setWidths(null); });
  ok('widths back to the page\'s', (await lw()).join('') === '', (await lw()).join(' '));
  // 9. a value changed, saved as a look of this browser
  await page.selectOption('#m2-dev .m2-dev-tool', 'Looks'); await settle(page, 300);
  await page.evaluate(function () { window.M2Dev.change('#m2-setwin', '--m2-head', '#aa0000'); });
  ok('a value changed: in force at once', (await page.evaluate(function () { return getComputedStyle(document.querySelector('#m2-setwin .m2-set-k')).color; })) === 'rgb(170, 0, 0)');
  said = [];
  await page.click('#m2-dev .m2-dev-acts button:first-child'); await settle(page, 400);
  ok('Save as new look: kept in this browser and in force', (await page.getAttribute('html', 'data-look')) === 'tried-here' && await page.isVisible('#m2-dev [data-look="tried-here"]'));
  ok('Save says it is this browser only and offers Export at once', said.some(function (s) { return /this browser only/.test(s); }) && said.some(function (s) { return /Export it as a file now/.test(s); }), said.join(' | '));
  ok('the new look\'s dark block is greyish\'s, untouched', await page.evaluate(function () { var s = JSON.parse(localStorage.getItem('atlas-dev-looks'))['tried-here']; return s.dark['#m2-editwin, #m2-setwin']['--m2-ed-name'] === '#c0c2c5'; }));
  ok('the recipe lists what it changes against crisp', /--m2-head \(Settings\): the theme's → #aa0000/.test(await page.textContent('#m2-dev [data-sec="What this look changes"]')));
  // 10. closed, then ?dev=0
  await page.keyboard.press('Control+Shift+D'); await settle(page, 300);
  ok('Ctrl+Shift+D closes it', !(await page.isVisible('#m2-dev')));
  asked = [];
  await go(withQ('?dev=0'));
  ok('?dev=0: no look, nothing fetched', !(await page.getAttribute('html', 'data-look')) && asked.length === 0, asked.join(' '));
  var w5 = same(await values(), look('crisp').values);
  ok('?dev=0: the page\'s own values', !w5.length, w5.join('; '));
  await go(withQ('?dev'));
  ok('?dev opens the panel, on Right-click menus again (?dev=0 forgot the tool)', await page.isVisible('#m2-dev') && (await page.$eval('#m2-dev .m2-dev-tool', function (s) { return s.value; })) === 'Right-click menus');
  await page.selectOption('#m2-dev .m2-dev-tool', 'Looks'); await settle(page, 300);
  ok('the look saved here is still listed', await page.isVisible('#m2-dev [data-look="tried-here"]'));
  ok('no page errors', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
