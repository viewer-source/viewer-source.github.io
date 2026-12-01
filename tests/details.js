// Details on Demand (?style=details-on-demand, flow details; book/untangle.md, Details on Demand: the design): names
// alone, or the facts in columns. GitHub played by this script, as in tests/spaces.js: a published map and a private one.
//   1. A visitor: the switch Names | Details, Names on; no tag, extension or column.
//   2. Details: the header Name, Format, Where (no Public for a visitor); a site map's row CD, Site.
//   3. A reload keeps Details.
//   4. The owner: Public in the header; the published map yes, then changed after its file changed; the private map
//      empty; Where GitHub.
//   5. Its right-click as in Names Only (Publish changes on the changed map).
//   6. Names again: no column.
//   No script error.
//   node tests/details.js [base address] [viewer folder: its editor served in place of the site's]
var { chromium } = require('playwright'), crypto = require('crypto');
var Q = '?style=details-on-demand';
var base = process.argv[2] || 'https://viewer-source.github.io/', local = process.argv[3], fs = require('fs'), path = require('path');
var gitSha = function (t) { var b = Buffer.from(t, 'utf8'); return crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob ' + b.length + '\0'), b])).digest('hex'); };
var ID = 'spacetest-glycolysis', ID2 = 'spacetest-second', PN = 'spacetest-regulation', page0 = function (title, extra) { return '---\ntitle: "' + title + '"\ntopic: "' + title + '"\ngroup: "Space test"\norder: 1\n' + (extra || '') + '---\nText.\n'; };
(async function () {
  var b = await chromium.launch(), errs = [], dialogs = [], bad = 0, sayWin = false;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var text = await (await fetch(base + 'downloads/test-glycolysis-celldesigner.xml')).text();
  if (!/<sbml/.test(text)) { console.log('WRONG the test map was not read from the site'); process.exit(1); }
  var D = { files: {}, commits: [], at: {} }, S = { writes: 0 }, puts = [], refuse = false, extra = [];
  var commit = function (msg) { var sha = crypto.createHash('sha1').update('c' + D.commits.length + msg).digest('hex'); D.commits.push(sha); D.at[sha] = Object.assign({}, D.files); return sha; };
  D.files['maps/' + ID + '.xml'] = text; D.files['maps/' + ID2 + '.xml'] = text; D.files['maps/' + ID2 + '.md'] = page0('Space test second');
  D.files['maps/' + ID + '.md'] = page0('Space test map'); var c0 = commit('start');
  D.files['maps/' + ID + '.md'] = page0('Space test map', 'public: "' + PN + '"\npublished: "' + c0 + '"\n'); commit('publish');
  var head = function () { return D.commits[D.commits.length - 1]; };
  var mk = async function (tok) {
    var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage();
    page.on('pageerror', function (e) { errs.push(e.message); });
    if (local) await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'editor/editor.js'), 'utf8') }); });
    page.on('dialog', function (d) { dialogs.push((sayWin ? 'browser: ' : '') + d.message()); d.accept().catch(function () {}); });
    await page.route('**/index.json*', async function (route) {
      if (!extra.length) return route.continue();
      var r = await route.fetch(), l = await r.json();
      return route.fulfill({ response: r, contentType: 'application/json', body: JSON.stringify(l.concat(extra)) });
    });
    await page.route('https://api.github.com/**', async function (route) {
      var r = route.request(), u = new URL(r.url()), m = u.pathname.match(/^\/repos\/([^/]+\/[^/]+)(\/.*)?$/), meth = r.method();
      var json = function (s, x) { return route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(x) }); };
      if (!m) return json(404, {});
      var site = /\.github\.io$/.test(m[1]), rest = m[2] || '', ref = u.searchParams.get('ref') || 'main';
      if (meth !== 'GET' && !/dispatches$/.test(rest)) puts.push((site ? 'site:' : 'data:') + meth + ':' + rest);
      if (/dispatches$/.test(rest)) return route.fulfill({ status: 204, body: '' });
      if (rest === '') return json(200, { permissions: { push: true } });
      if (site) { if (meth !== 'GET') S.writes++; return json(404, { message: 'Not Found' }); }
      if (refuse && meth !== 'GET') return json(403, { message: 'Resource not accessible by personal access token' });
      if (rest === '/git/ref/heads/main') return json(200, { object: { sha: head() } });
      var F = ref === 'main' ? D.files : D.at[ref];
      if (!F) return json(404, { message: 'No commit found for the ref ' + ref });
      if (rest === '/contents/maps') return json(200, Object.keys(F).filter(function (p) { return /^maps\/[^/]+$/.test(p); }).map(function (p) { return { name: p.split('/')[1], path: p, type: 'file', sha: gitSha(F[p]) }; }));
      var cf = rest.match(/^\/contents\/(.+)$/);
      if (cf && meth === 'PUT') {
        var p = decodeURIComponent(cf[1]), d = JSON.parse(r.postData());
        if (D.files[p] != null && d.sha !== gitSha(D.files[p])) return json(409, { message: 'sha does not match' });
        D.files[p] = Buffer.from(d.content, 'base64').toString('utf8'); commit(d.message);
        return json(200, { content: { sha: gitSha(D.files[p]) } });
      }
      if (cf) {
        var p2 = decodeURIComponent(cf[1]); if (F[p2] == null) return json(404, { message: 'Not Found' });
        if (/raw/.test(r.headers().accept || '')) return route.fulfill({ status: 200, contentType: 'text/plain', body: F[p2] });
        return json(200, { sha: gitSha(F[p2]), content: Buffer.from(F[p2]).toString('base64') });
      }
      return json(404, { message: 'Not Found' });
    });
    await page.goto(base + Q, { waitUntil: 'load' });
    if (tok) await page.evaluate(function () { localStorage.setItem('atlas-edit-token', 'test-token'); });
    return page;
  };
  var list = async function (page) { if (!(await page.$('#m2-list .m2-map:visible'))) await page.click('.m2-ri[data-win="list"]'); await page.waitForSelector('#m2-list .m2-map', { state: 'visible', timeout: 30000 }); };
  var load = async function (page, h) { await page.goto('about:blank'); await page.goto(base + Q + (h ? '#' + h : ''), { waitUntil: 'load' }); await page.waitForTimeout(6000); };   // a full load each time: an address differing by its # alone would not reload the page
  var row = async function (page, id) { await list(page); return page.$('#m2-list .m2-map[data-id="' + id + '"]'); };
  var menuOf = async function (page, id) {
    var x = await row(page, id); if (!x) return ['(no row)'];
    await x.scrollIntoViewIfNeeded(); await x.click({ button: 'right' }); await page.waitForTimeout(300);
    var l = await page.$$eval('.m2-cx[role="menu"] > *', function (l) { return l.map(function (x) { return x.tagName === 'BUTTON' ? x.textContent.trim() : '|'; }); });
    await page.keyboard.press('Escape'); await page.waitForTimeout(200); return l;
  };
  var pick = async function (page, id, item) {
    var x = await row(page, id); await x.scrollIntoViewIfNeeded(); await x.click({ button: 'right' }); await page.waitForTimeout(300);
    var bs = await page.$$('.m2-cx[role="menu"] > button');
    for (var i = 0; i < bs.length; i++) if ((await bs[i].textContent()).trim() === item) { await bs[i].click(); return true; }
    await page.keyboard.press('Escape'); return false;
  };
  var count = function (page, id) { return page.$$eval('#m2-list .m2-map', function (l, id) { return l.filter(function (x) { return x.dataset.id === id; }).length; }, id); };
  var sw = function (page) { return page.$$eval('#m2-list .m2-spaces button', function (l) { return l.map(function (x) { return x.textContent + (x.getAttribute('aria-pressed') === 'true' ? '*' : ''); }).join(' '); }); };
  var on = function (page) { return page.evaluate(function () { var c = document.querySelector('#m2-list .m2-map.m2-on'); return c && c.dataset.id; }); };
  var marks = function (page) { return page.$$eval('#m2-list .m2-map .m2-draft, #m2-list .m2-map .m2-fx', function (l) { return l.length; }); };
  var dot = function (page, id) { return page.$$eval('#m2-list .m2-map[data-id="' + id + '"] .m2-chg', function (l) { return l.length; }); };
  var sw = function (page) { return page.$$eval('#m2-list .m2-spaces button', function (l) { return l.map(function (x) { return x.textContent + (x.getAttribute('aria-pressed') === 'true' ? '*' : ''); }).join(' '); }); };
  var hdr = function (page) { return page.$$eval('#m2-list .m2-dhead span', function (l) { return l.map(function (x) { return x.textContent; }).join(' '); }); };
  var cells = function (page, id) { return page.$$eval('#m2-list .m2-map[data-id="' + id + '"] .m2-dc', function (l) { return l.map(function (x) { return x.textContent || '-'; }).join(' '); }); };
  var marks = function (page) { return page.$$eval('#m2-list .m2-map .m2-fx, #m2-list .m2-map .m2-pub, #m2-list .m2-map .m2-chg', function (l) { return l.length; }); };
  var SITE = 'test-glycolysis-celldesigner';

  // 1. a visitor
  var page = await mk(false);
  await load(page, SITE);
  ok('1. the switch, Names on', (await sw(page)) === 'Names* Details', await sw(page));
  ok('1. no tag, extension or column', (await marks(page)) === 0 && !(await page.$('#m2-list .m2-dc')) && !(await page.$('#m2-list .m2-dhead')));

  // 2. Details
  await list(page); await page.click('#m2-list .m2-spaces button:has-text("Details")'); await page.waitForTimeout(1500);
  ok('2. the header Name Format Where', (await hdr(page)) === 'Name Format Where', await hdr(page));
  ok('2. a site map: CD, Site', (await cells(page, SITE)) === 'CD Site', await cells(page, SITE));

  // 3. a reload keeps Details
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(6000); await list(page);
  ok('3. Details kept', (await sw(page)) === 'Names Details*' && (await hdr(page)) === 'Name Format Where', await sw(page));
  await page.context().close();

  // 4. the owner
  page = await mk(true);
  await page.evaluate(function () { localStorage.setItem('atlas-details', 'on'); });
  await load(page, ID); await list(page);
  ok('4. Public in the header', (await hdr(page)) === 'Name Public Format Where', await hdr(page));
  ok('4. the published map: yes, CD, GitHub', (await cells(page, ID)) === 'yes CD GitHub', await cells(page, ID));
  ok('4. the private map: empty, CD, GitHub', (await cells(page, ID2)) === '- CD GitHub', await cells(page, ID2));
  D.files['maps/' + ID + '.xml'] = text.replace('</sbml>', '<!-- changed --></sbml>'); commit('changed');
  await load(page, ID); await list(page);
  ok('4. changed since published: changed', (await cells(page, ID)) === 'changed CD GitHub', await cells(page, ID));

  // 5. its right-click
  var M = await menuOf(page, ID);
  ok('5. Publish changes on its right-click', M.indexOf('Publish changes') >= 0, M.join(' / '));

  // 6. Names again
  await page.click('#m2-list .m2-spaces button:has-text("Names")'); await page.waitForTimeout(1500);
  ok('6. Names: no column, no header', !(await page.$('#m2-list .m2-dc')) && !(await page.$('#m2-list .m2-dhead')));

  ok('nothing written to GitHub', !puts.length, puts.join(' | '));
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
