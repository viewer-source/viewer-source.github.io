// Dark map window (the Dark theme; notes/themes.md, Dark map window): on screen only, the map window dark, black lines
// and heads light, white fills in the ground's colour, every other colour kept; auxiliary units white with their black
// lines and text; a black name on a colour stays black with a halo in that colour (a name wider than its node), on the
// ground light. Tests from the design: the window's colour; a CellDesigner and an SBGN-ML map's picture marked so (the
// page left out, a protein's colour and its name's halo, a complex white turned ground and its name light, a black line light,
// a unit kept); back to White and blue the map as its file; the SVG download unchanged; the editor's drawing marked in
// place, its colours computed.
//   node tests/dark-map.js [base address] [--local] [--data=<data clone>]   (--local routes the working tree's page and editor in)
var { chromium } = require('playwright'), fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process'), OM = require('./lib/open-map.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/show-hidden.js');
var base = process.argv.slice(2).filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
var data = (process.argv.filter(function (a) { return /^--data=/.test(a); })[0] || '').slice(7) || process.env.VIEWER_DATA || path.join(__dirname, '..', '..', '..', path.basename(path.resolve(__dirname, '..', '..')) + '-data');   // the data clone (its maps): --data=, the runner's VIEWER_DATA, else beside this repository
var CD = 'test-glycolysis-celldesigner', SB = 'test-glycolysis-sbgn', GROUND = 'rgb(43, 45, 49)', INK = 'rgb(232, 233, 235)';
function viewerHunks() {   // [old, new] pieces of the page's copy of the viewer changed since HEAD (REV)
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString(), out = [];
  d.split(/\n(?=@@ )/).slice(1).forEach(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    out.push([o.join('\n'), n.join('\n')]);
  });
  return out;
}
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, acceptDownloads: true }), page = await ctx.newPage();
  var errs = [], bad = 0;
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('dialog', function (d) { d.accept().catch(function () {}); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
  if (local) {
    var hunks = viewerHunks();
    await page.route(function (u) { return u.href.split('#')[0].split('?')[0] === base; }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      hunks.forEach(function (h) { if (t.indexOf(h[0]) >= 0) t = t.replace(h[0], function () { return h[1]; }); else miss++; });
      if (miss) console.log('WRONG the viewer\'s changes did not apply to the page (' + miss + ' of ' + hunks.length + ')');
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
    var ed = fs.readFileSync(path.join(here, 'editor', 'editor.js'), 'utf8');
    await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
  }
  await page.addInitScript(function () { if (!sessionStorage.getItem('dk-set')) { localStorage.setItem('atlas-theme', 'dark-flat'); sessionStorage.setItem('dk-set', '1'); } });
  var bg = function (sel) { return page.$eval(sel, function (e) { return getComputedStyle(e).backgroundColor; }); };
  var pic = function () {   // the picture shown: its address and its SVG's text
    return page.evaluate(function () {
      var i = document.getElementById('m2-img');
      return fetch(i.src).then(function (r) { return r.text(); }).then(function (t) { return { src: i.src, text: t }; });
    });
  };
  var parse = function (t) { return page.evaluate(function (t) { window.__d = new DOMParser().parseFromString(t, 'image/svg+xml'); return true; }, t); };
  var q = function (fn) { return page.evaluate(fn); };

  console.log('-- a CellDesigner map, viewed');
  await OM.byAddress(page, base, CD); await settle(page, 3000);
  ok('the map window Dark flat\'s #232528 (Cast iron\'s)', (await bg('#m2-view')) === 'rgb(35, 37, 40)', await bg('#m2-view'));
  var p = await pic();
  ok('the picture from a blob, with the dark rules in its own style', /^blob:/.test(p.src) && /<style[^>]*>\[data-dkf/.test(p.text));
  await parse(p.text);
  // the white page left out of the picture shown, as while editing; the map's SVG download keeps it
  ok('the CellDesigner page left out of the picture shown, as while editing', await q(function () { return !__d.querySelector(':root > rect[width="100%"][height="100%"]') && !!__d.querySelector('[data-n]'); }));
  var cdSvg = await q(function () { var a = [].slice.call(document.querySelectorAll('#m2-dlwin a[download], #m2-downloads a[download]')).filter(function (x) { return /\.svg(\?|$)/.test(x.getAttribute('href')); })[0]; return a && a.href; });
  var cdDl = cdSvg ? await (await ctx.request.get(cdSvg)).text() : '';
  ok('the CellDesigner map\'s SVG download keeps its page', /<rect width="100%" height="100%" fill="#fff"/.test(cdDl) && cdDl.indexOf('data-dk') < 0, cdSvg);
  ok('a protein keeps its colour, its name black with a halo in it', await q(function () {
    var s = __d.querySelector('.c-protein'), t = __d.querySelector('text.t-protein');
    return !s.hasAttribute('data-dkf') && t.getAttribute('data-dkt') === 'h' && t.style.getPropertyValue('--dkh').toLowerCase() === s.getAttribute('fill').toLowerCase();
  }));
  ok('a complex white turned ground, its name light', await q(function () { return __d.querySelector('.c-complex').getAttribute('data-dkf') === 'g' && __d.querySelector('text.t-complex').getAttribute('data-dkt') === 'i'; }));
  ok('a protein\'s black outline kept black, a white complex\'s light; both state variables of a node white (STAT1)', await q(function () {
    var pr = __d.querySelector('rect.c-protein[stroke="#000"], rect.c-protein[stroke="#000000"]'), cx = __d.querySelector('.c-complex');
    return pr && !pr.hasAttribute('data-dks') && (!cx.getAttribute('stroke') || /^#?0{3,6}$|black/i.test(cx.getAttribute('stroke')) ? cx.getAttribute('data-dks') === 'i' : true);
  }));
  ok('a CellDesigner process square opaque in what lies under it, so the line through its middle stays hidden', await q(function () {
    var r = __d.querySelector('[data-n$="|proc"] rect');
    return r && r.getAttribute('data-dkf') === 'b' && /^#/.test(r.style.getPropertyValue('--dkb'));
  }));
  ok('a black line light', await q(function () { return __d.querySelectorAll('[stroke="#000"][data-dks="i"], [stroke="#000000"][data-dks="i"]').length > 20; }));

  console.log('-- an SBGN-ML map, viewed');
  await OM.byAddress(page, base, SB); await settle(page, 3000);
  p = await pic(); await parse(p.text);
  ok('a unit of information kept white, its outline black, its text black', await q(function () {
    var u = __d.querySelector('[data-n] .c-white[data-dku]');
    if (!u) return false;
    var o = u.nextElementSibling, t = __d.querySelector('[data-n] text.t-white');
    return o.getAttribute('d') === u.getAttribute('d') && !o.hasAttribute('data-dks') && !t.hasAttribute('data-dkt');
  }));
  ok('a process square painted what lies under it (owner, 2026-12-19)', await q(function () {
    return [].some.call(__d.querySelectorAll('.c-white[data-dkf="b"]'), function (e) { return ((e.getAttribute('d') || '').match(/L/g) || []).length === 3 && !!e.style.getPropertyValue('--dkb'); });
  }));
  console.log('-- a map with pale compartments (neuromuscular junction)');
  await OM.byAddress(page, base, 'neuromuscular-junction-lines-2'); await settle(page, 3000);
  p = await pic(); await parse(p.text);
  ok('a pale compartment the ground\'s colour, opaque, its name light', await q(function () {
    var c = __d.querySelector('[data-n="c_button"] .c-compartment'), t = __d.querySelector('[data-n="c_button"] text');
    return c.getAttribute('data-dkf') === 'p' && !c.getAttribute('style') && t.getAttribute('data-dkt') === 'i' && /\[data-dkf="p"\]\{fill:#2b2d31;fill-opacity:1\}/.test(__d.querySelector('style').textContent);
  }));
  ok('an open head and a white circle on a line painted what lies under them', await q(function () {
    var t = [].filter.call(__d.querySelectorAll('.c-white[data-dkf="b"]'), function (e) { return !e.closest('[data-n]'); });
    return t.some(function (e) { return (e.getAttribute('d') || '').match(/L/g) && e.getAttribute('d').match(/L/g).length === 2; }) && t.some(function (e) { return e.localName === 'circle'; });
  }));
  ok('a protein\'s outline drawn apart kept black', await q(function () {
    var o = [].filter.call(__d.querySelectorAll('[data-n] path[fill="none"]'), function (e) { var p = e.previousElementSibling; return p && p.getAttribute('d') === e.getAttribute('d'); });
    var pr = o.filter(function (e) { return /c-protein/.test(e.previousElementSibling.getAttribute('class')); });
    return pr.length > 0 && pr.every(function (e) { return !e.hasAttribute('data-dks') || e.getAttribute('data-dks') !== 'i'; });
  }));
  ok('a small pale compartment too (the ER)', await q(function () { return [].some.call(__d.querySelectorAll('.c-compartment[data-dkf="p"]'), function (e) { return /\bER\b/.test((e.parentNode.textContent || '')); }); }));
  ok('a white compartment the ground too', await q(function () { return __d.querySelector('[data-n="c_cleft"] .c-compartment').getAttribute('data-dkf') === 'p'; }));
  console.log('-- compartments see-through and of any colour (a GraphML map, a CellDesigner map)');
  await OM.byAddress(page, base, 'test-glycogen-muscle-graphml'); await settle(page, 3000);
  p = await pic(); await parse(p.text);
  ok('a see-through grey compartment the ground, opaque, its lines kept', await q(function () {
    var c = [].slice.call(__d.querySelectorAll('.c-compartment'));
    return c.length > 0 && c.every(function (e) { return e.getAttribute('data-dkf') === 'p' && +e.getAttribute('fill-opacity') < 1; });
  }));
  await OM.byAddress(page, base, 'inos-pathway'); await settle(page, 3000);
  p = await pic(); await parse(p.text);
  ok('a CellDesigner compartment\'s band the ground, its two lines not', await q(function () {
    var g = __d.querySelector('[data-n="ca_n0"]'), b = g.firstElementChild, r = g.querySelectorAll('rect');
    return b.getAttribute('data-dkf') === 'p' && r.length === 2 && [].every.call(r, function (e) { return !e.hasAttribute('data-dkf') && e.getAttribute('data-dks') !== 'p'; });
  }));
  await OM.byFile(page, base, path.join(data, 'maps', 'w-drosophila-cell-cycle-lines-2.sbgn'));  await settle(page, 3000);   // off the site's list: its file, added as a person adds one
  p = await pic(); await parse(p.text);
  ok('a complex\'s state 31 high (inactive, active) kept white, its text black', await q(function () {
    var t = [].filter.call(__d.querySelectorAll('text'), function (e) { return /^(in)?active$/.test(e.textContent); });
    return t.length >= 4 && t.every(function (e) { return !e.hasAttribute('data-dkt') && e.parentNode.querySelector('[data-dku]'); });
  }));
  ok('a complex with a colour: its outline kept black (owner, 2026-12-19)', await q(function () {
    var o = [].filter.call(__d.querySelectorAll('[data-n] path[fill="none"]'), function (e) { var p = e.previousElementSibling; return p && p.getAttribute('d') === e.getAttribute('d') && /c-complex/.test(p.getAttribute('class') || ''); });
    return o.length > 0 && o.every(function (e) { return !e.hasAttribute('data-dks'); });
  }));
  // a background picture under the whole map, put there as a person does (the panel's Upload), then back in view mode
  await OM.open(page, base, 'test-acly-celldesigner'); await settle(page, 3000);
  p = await pic(); await parse(p.text);
  ok('a CellDesigner map with no background picture marked', await q(function () { return !__d.querySelector('image') && !!__d.querySelector('[data-dkf]'); }));
  await page.click('.m2-ri[data-win="edit"]');
  var up = '#m2-editwin tr.m2-ed-pbg[data-k="bgadd"] button';
  await page.waitForSelector(up, { state: 'visible', timeout: 60000 }); await settle(page, 1500);
  var chooser = page.waitForEvent('filechooser'); await page.click(up);
  await (await chooser).setFiles({ name: 'cell.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="4000" height="3000" viewBox="0 0 400 300"><rect width="400" height="300" fill="#ccffee"/></svg>') });
  await settle(page, 2500);
  await page.keyboard.press('Escape'); await page.click('.m2-ri[data-win="edit"]'); await settle(page, 2500);
  p = await pic(); await parse(p.text);
  ok('a map over a background picture shown as drawn, nothing marked', await q(function () { return !!__d.querySelector('image') && !__d.querySelector('[data-dkf], [data-dks], [data-dkt], [data-dku]'); }));
  await OM.open(page, base, 'polyq-proteins-interference'); await settle(page, 3000);
  p = await pic(); await parse(p.text);
  ok('a clone marker on a coloured node kept black (Sis1)', await q(function () {
    var c = [].slice.call(__d.querySelectorAll('[data-n] .sbgn-clone'));
    return c.length > 0 && c.every(function (g) { return !g.querySelector('[data-dkf], [data-dks]'); });
  }));
  await OM.byAddress(page, base, SB); await settle(page, 3000);
  var dlHref = await q(function () { var a = [].slice.call(document.querySelectorAll('#m2-dlwin a[download], #m2-downloads a[download]')).filter(function (x) { return /\.svg(\?|$)/.test(x.getAttribute('href')); })[0]; return a && a.href; });
  var dl = dlHref ? await (await ctx.request.get(dlHref)).text() : '';
  ok('the SVG download as the file is', dl && dl.indexOf('data-dk') < 0 && dl.indexOf('<svg') >= 0, dlHref);

  console.log('-- back to White and blue');
  if (!(await page.$eval('#m2-set-theme', function (x) { return !!x.offsetParent; }))) { await page.click('.m2-ri[data-win="set"]'); await settle(page, 600); }
  await page.selectOption('#m2-set-theme', 'white'); await settle(page, 2500);
  // the file's picture is loaded as an image of its own, which settle does not see: waited for (with files routed in, fetched anew)
  await page.waitForFunction(function () { var i = document.getElementById('m2-img'); return i.src && !/^blob:/.test(i.src); }, null, { timeout: 15000 }).catch(function () {});
  p = await pic();
  ok('the map window white, the picture the file itself', (await bg('#m2-view')) === 'rgb(255, 255, 255)' && !/^blob:/.test(p.src) && p.text.indexOf('data-dk') < 0, p.src.slice(0, 60));
  await page.selectOption('#m2-set-theme', 'dark-flat'); await settle(page, 2500);
  p = await pic();
  ok('Dark again: the picture marked again', /^blob:/.test(p.src) && p.text.indexOf('data-dkf') >= 0);

  console.log('-- the editor\'s drawing');
  var idx = await (await ctx.request.get(new URL('index.json', base).href)).json(), e = idx.filter(function (x) { return x.id === SB; })[0];
  var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dark-')), file = path.join(dir, 'dark-test-glycolysis.sbgn');
  fs.writeFileSync(file, await (await ctx.request.get(new URL(e.downloads[0].url, base).href)).text());
  await OM.byFile(page, base, file); await settle(page, 2500);
  await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 }); await page.click('.m2-ri[data-win="edit"]');
  await page.waitForSelector('svg#m2-img', { timeout: 30000 }); await settle(page, 1500);
  var c = await q(function () {
    var s = document.getElementById('m2-img'), cs = function (e, k) { return e ? getComputedStyle(e)[k] : null; };
    var line = s.querySelector('[data-dks="i"]'), prot = s.querySelector('.c-protein'), name = s.querySelector('text.t-protein'), unit = s.querySelector('[data-dku]');
    return { line: cs(line, 'stroke'), prot: cs(prot, 'fill'), halo: cs(name, 'stroke'), nameFill: cs(name, 'fill'), unit: cs(unit, 'fill') };
  });
  ok('a black line drawn light', c.line === INK, c.line);
  ok('a protein its colour, its name black with the protein\'s colour round it', c.prot === c.halo && c.nameFill === 'rgb(0, 0, 0)', JSON.stringify(c));
  ok('a unit white', c.unit === 'rgb(255, 255, 255)', c.unit);
  // what leaves the page while editing in Dark: the map's
  // file and the drawing its SVG and PNG downloads are made from, as the editor holds them, carry no mark and no dark colour
  var out = await q(function () { var n = window.m2EditNow && window.m2EditNow(); return n ? { text: n.text, ed: n.ed || '', svg: n.svg || '' } : null; });
  var clean = function (t) { return !/data-dk|--dkh|--dkp|#2b2d31|#e8e9eb/i.test(t); };
  ok('editing in Dark: the map\'s file and the drawing its downloads are made from carry nothing of the dark window',
    out && out.text && out.svg && clean(out.text) && clean(out.ed) && clean(out.svg), out ? [out.text.length, out.svg.length].join(' ') : 'nothing');
  // a drag moves a node in place: a shape put into the drawing is marked within a frame
  var late = await q(function () {
    var s = document.getElementById('m2-img'), g = s.querySelector('[data-n]'), l = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    l.setAttribute('stroke', '#000'); l.setAttribute('x1', 0); l.setAttribute('x2', 10); g.appendChild(l);
    return new Promise(function (r) { requestAnimationFrame(function () { requestAnimationFrame(function () { var v = l.getAttribute('data-dks'); l.remove(); r(v); }); }); });
  });
  ok('a line added in place marked within a frame', late === 'i', late);
  // a drag's copies (cloned, marked already) leave the drawing's marks as they are: no pass over the whole drawing
  await settle(page, 300);   // the pass the check above left due has run
  var kept = await q(function () {
    var s = document.getElementById('m2-img'), t = s.querySelector('[data-dkt]'), g = t.closest('[data-n]').cloneNode(true);
    t.setAttribute('data-dkt', 'x');   // a pass would set it back
    g.classList.add('m2-ed-copy'); s.appendChild(g);
    return new Promise(function (r) { requestAnimationFrame(function () { requestAnimationFrame(function () { var v = t.getAttribute('data-dkt'); g.remove(); r(v); }); }); });
  });
  ok('a drag\'s copy put into the drawing: no pass over the whole drawing', kept === 'x', kept);

  console.log('-- editing left, the theme switched');
  await page.click('.m2-ri[data-win="edit"]'); await settle(page, 2500);
  var shownAs = async function () { return page.evaluate(function () { var i = document.getElementById('m2-img'); return i.tagName !== 'IMG' ? 'svg' : fetch(i.src).then(function (r) { return r.text(); }).then(function (t) { return t.indexOf('data-dkf') >= 0 ? 'dark' : 'plain'; }); }); };
  var a1 = await shownAs();
  if (!(await page.$eval('#m2-set-theme', function (x) { return !!x.offsetParent; }))) { await page.click('.m2-ri[data-win="set"]'); await settle(page, 600); }
  await page.selectOption('#m2-set-theme', 'white'); await settle(page, 2500);
  var a2 = await shownAs();
  await page.selectOption('#m2-set-theme', 'dark-flat'); await settle(page, 2500);
  var a3 = await shownAs();
  ok('a map of this browser, out of editing: dark, then as its file, then dark again', a1 === 'dark' && a2 === 'plain' && a3 === 'dark', [a1, a2, a3].join(' '));

  console.log('-- the theme switched: the map stays where it is');
  await OM.byAddress(page, base, SB); await settle(page, 3000);
  var box = function () { return page.evaluate(function () { var r = document.getElementById('m2-img').getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round).join(','); }); };
  var at = [await box()];
  for (var th of ['white', 'dark-flat', 'fog', 'dark-flat']) { await page.selectOption('#m2-set-theme', th); await settle(page, 2500); at.push(await box()); }
  ok('the same size and place in Dark, Default, Dark, Fog and Dark', at.every(function (x) { return x === at[0]; }), at.join(' | '));

  console.log('-- what counts as a unit');
  var u = await q(function () {   // a drawing of three nodes put in the map window as the editor puts its own: marked within a frame
    var NS = 'http://www.w3.org/2000/svg', d = document.importNode(new DOMParser().parseFromString('<svg xmlns="' + NS + '"><g data-n="a"><rect x="0" y="0" width="60" height="20" fill="#fff" stroke="#000"/><rect x="5" y="5" width="60" height="20" fill="#fff" stroke="#000"/><text x="35" y="18">M</text></g>' +
      '<g data-n="b"><rect x="0" y="40" width="60" height="20" fill="#c2d4ed" stroke="#000"/><rect x="20" y="34" width="20" height="12" fill="#fff" stroke="#000"/><text x="30" y="44" font-size="9">P</text><rect x="42" y="34" width="20" height="12" fill="#fff" stroke="#000"/></g>' +
      '<g data-n="c"><path d="M0 80 h60 v20 h-60 z" fill="#555"/><text x="30" y="94">X</text></g></svg>', 'image/svg+xml').documentElement, true);
    var was = document.getElementById('m2-img');
    was.removeAttribute('id'); d.id = 'm2-img'; was.replaceWith(d);
    return new Promise(function (r) { requestAnimationFrame(function () { requestAnimationFrame(function () {
      var out = [d.querySelectorAll('g[data-n="a"] rect')[1].hasAttribute('data-dku'), d.querySelectorAll('g[data-n="b"] rect')[1].hasAttribute('data-dku') && d.querySelectorAll('g[data-n="b"] rect')[2].hasAttribute('data-dku'),
        d.querySelector('g[data-n="c"] path').getAttribute('data-dkf'), d.querySelector('g[data-n="c"] text').getAttribute('data-dkt'), d.querySelector('g[data-n="c"] text').style.getPropertyValue('--dkh')];
      d.removeAttribute('id'); was.id = 'm2-img'; d.replaceWith(was); r(out);
    }); }); });
  });
  ok('a white multimer\'s front copy no unit; a small white box on a node a unit; a dark grey node kept, its name haloed in it (a path read by its commands)',
    u[0] === false && u[1] === true && u[2] === null && u[3] === 'h' && u[4] === '#555', JSON.stringify(u));
  ok('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
