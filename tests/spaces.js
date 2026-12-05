// Site and My Maps (?style=site-and-my-maps, flow spaces; book/untangle.md, Site and My Maps: the design): the list in two
// spaces. GitHub played by this script, as in tests/publish.js: a data repository with one published map (its page's
// public: and published:) and one private, and the build's public version of the first in the site's index.
//   1. A visitor: no switch; the public version in the one list.
//   2. The owner: the switch; Site holds the public version, not the private maps; no tag on any row, each its extension.
//   3. My maps holds the two private maps, not the public version, and Deleted.
//   4. The address: the working version's ID opens it in My maps, the public name the site's state in Site.
//   5. The working version changed since published: no mark on either row (no comparison kept between the two).
//   6. Right-click on the public version in Site: Open in My maps, no Rename, Move or Delete.
//   7. E on the public version in Site: editing in Site, never another space, the map's row chosen, the address its
//      public name.
//   8. A reload keeps the space (the map's address kept), the map as edited; the list is never drawn without the switch first.
//   9. Editing the working version (E in My maps), then a click on the public version in Site: editing stops, the site's state shown.
//  10. A map published under its own ID: both rows, the site's state at <ID>@site.
//  11. Leaving edit after E on the public version (E again, Maps): still in Site, the map as edited on screen (no jump
//      to another map); the My maps tab shows it as its own row.
//  12. The picker: Default first, ] steps to the next shown style; Default Edit (hidden) not in the menu, by its
//      address on the owner's map: one row, no switch, as that way has it.
//  13. An SBGN-ML map's public version in Site: the Edit tab shown (judged by its working map); E edits it there.
//   No script error.
//   node tests/spaces.js [base address] [viewer folder: its editor served in place of the site's]
var { chromium } = require('playwright'), crypto = require('crypto');
var Q = '?style=site-and-my-maps';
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
  var ID4 = 'spacetest-sbgn', PN4 = 'spacetest-sbgn-public', sbTpl = null, sbText = '';   // 12: an SBGN-ML pair
  var ID3 = 'spacetest-same'; D.files['maps/' + ID3 + '.xml'] = text; D.files['maps/' + ID3 + '.md'] = page0('Space test same', 'public: "' + ID3 + '"\npublished: "' + c0 + '"\n'); commit('same');   // published under its own ID (10)
  var head = function () { return D.commits[D.commits.length - 1]; };
  var mk = async function (tok) {
    var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage();
    page.on('pageerror', function (e) { errs.push(e.message); });
    if (process.env.PAGE) await page.route(function (u) { return u.origin + u.pathname === base.replace(/\/$/, '') + '/'; }, function (r) { r.fulfill({ status: 200, contentType: 'text/html', body: fs.readFileSync(process.env.PAGE, 'utf8') }); });   // PAGE: a built page with the working tree's atlas-app.html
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
  var edOn = async function (page) { await page.waitForFunction(function () { return !!document.querySelector('.m2-editing'); }, null, { timeout: 15000 }).catch(function () {}); await page.waitForTimeout(1000); };   // E: editing once the editor has the map
  var on = function (page) { return page.evaluate(function () { var c = document.querySelector('#m2-list .m2-map.m2-on'); return c && c.dataset.id; }); };
  var exts = function (page) { return page.$$eval('#m2-list .m2-map', function (l) { return l.filter(function (r) { return !r.querySelector('.m2-fx'); }).length; }); };   // rows without their extension
  var marks = function (page) { return page.$$eval('#m2-list .m2-map .m2-draft', function (l) { return l.length; }); };
  var dot = function (page, id) { return page.$$eval('#m2-list .m2-map[data-id="' + id + '"] .m2-draft, #m2-list .m2-map[data-id="' + id + '"] .m2-chg', function (l) { return l.length; }); };
  var idx = await (await fetch(base + 'index.json')).json(), tpl = idx.filter(function (x) { return x.id === 'test-glycolysis-celldesigner'; })[0];
  sbTpl = idx.filter(function (x) { return /\.sbgn$/.test(((x.downloads || [])[0] || {}).url || '') && x.publicAt; })[0];
  if (sbTpl) {
    sbText = await (await fetch(new URL(sbTpl.downloads[0].url, base).href)).text();
    D.files['maps/' + ID4 + '.sbgn'] = sbText; D.files['maps/' + ID4 + '.md'] = page0('Space test SBGN', 'public: "' + PN4 + '"\npublished: "' + head() + '"\n'); commit('sbgn');
  }
  extra = [Object.assign({}, tpl, { id: PN, title: 'Space test map', topic: 'Space test map', group: 'Space test', tag: 'public', published: true, from: '', publicAt: c0, aka: '', editPath: '', order: 1 }),
    Object.assign({}, tpl, { id: ID3, title: 'Space test same', topic: 'Space test same', group: 'Space test', tag: 'public', published: true, from: '', publicAt: c0, aka: '', editPath: '', order: 2 })];
  if (sbTpl) extra.push(Object.assign({}, sbTpl, { id: PN4, title: 'Space test SBGN', topic: 'Space test SBGN', group: 'Space test', tag: 'public', published: true, from: '', publicAt: head(), aka: '', editPath: '', order: 3 }));

  // 1. a visitor
  var page = await mk(false);
  await load(page);
  ok('1. a visitor: no switch', (await sw(page)) === '', await sw(page));
  ok('1. a visitor: the public version listed', (await count(page, PN)) === 1);
  await page.context().close();

  // 2. the owner, Site
  page = await mk(true);
  await load(page, PN);
  ok('2. the owner: the switch, Site on', (await sw(page)) === 'Website* GitHub', await sw(page));
  ok('2. Site: the public version, no private map', (await count(page, PN)) === 1 && (await count(page, ID)) === 0 && (await count(page, ID2)) === 0, [await count(page, PN), await count(page, ID), await count(page, ID2)].join(' '));
  ok('2. no tag on any row, each its extension', (await marks(page)) === 0 && (await exts(page)) === 0, (await marks(page)) + ' ' + (await exts(page)));
  ok('2. no Deleted in Site', !(await page.$('#m2-list .m2-bin')));
  var tabs = await page.evaluate(function () { var s = document.querySelector('#m2-list .m2-space-sw'), r = s.getBoundingClientRect(), p = s.querySelector('svg path'), bs = [].map.call(s.querySelectorAll('button'), function (x) { return x.getBoundingClientRect().width; }); return { h: Math.round(r.height), w: Math.round(r.width), fill: getComputedStyle(p).fill, bs: bs.map(Math.round) }; });
  ok('2. the tabs drawn as a strip: one line high, the line not filled, each tab half the width', tabs.h < 40 && tabs.fill === 'none' && tabs.bs.every(function (x) { return x > tabs.w / 3; }), JSON.stringify(tabs));   // a CSS comment left open dropped the tab rules

  // 3. My maps
  await page.click('#m2-list .m2-spaces button:has-text("GitHub")'); await page.waitForTimeout(3000);
  ok('3. My maps: the switch follows', (await sw(page)) === 'Website GitHub*', await sw(page));
  ok('3. My maps: both private maps, not the public version', (await count(page, ID)) === 1 && (await count(page, ID2)) === 1 && (await count(page, PN)) === 0, [await count(page, ID), await count(page, ID2), await count(page, PN)].join(' '));
  ok('3. My maps: Deleted', !!(await page.$('#m2-list .m2-bin')));
  ok('3. no tag on any row, each its extension', (await marks(page)) === 0 && (await exts(page)) === 0, (await marks(page)) + ' ' + (await exts(page)));

  // 4. addresses
  await load(page, ID);
  ok('4. the working version\'s ID opens it, in My maps', (await on(page)) === ID && (await sw(page)) === 'Website GitHub*', (await on(page)) + ' ' + (await sw(page)));
  await load(page, PN);
  ok('4. the public name opens the site\'s state, in Site', (await on(page)) === PN && (await sw(page)) === 'Website* GitHub', (await on(page)) + ' ' + (await sw(page)));

  // 5. changed since published
  D.files['maps/' + ID + '.xml'] = text.replace('</sbml>', '<!-- changed --></sbml>'); commit('changed');
  await load(page, PN);
  ok('5. Site: no mark on the public version', (await dot(page, PN)) === 0);
  await load(page, ID);
  ok('5. My maps: no mark on the working version', (await dot(page, ID)) === 0);

  // 6. right-click in Site
  await load(page, PN);
  var M = await menuOf(page, PN);
  ok('6. Open in My maps, nothing of the working version', M.indexOf('Open in GitHub') >= 0 && !M.some(function (x) { return /^(Rename map|Move to\.\.\.|Delete map|Publish|Unpublish)$/.test(x); }), M.join(' / '));

  // 7. E on the public version
  await load(page, PN);
  await page.mouse.click(700, 450); await page.keyboard.press('e'); await edOn(page);
  ok('7. E: editing in Site, the map\'s row chosen, its address kept', (await on(page)) === PN && (await sw(page)) === 'Website* GitHub' && page.url().endsWith('#' + PN) && await page.evaluate(function () { return document.querySelector('.m2-editing') !== null; }), (await on(page)) + ' ' + (await sw(page)) + ' ' + page.url());

  // 8. a reload keeps the space; the list's first drawing already the owner's (never the site's maps alone first, then
  // the switch once the private maps are read)
  await page.addInitScript(function () { window.__noSw = 0; new MutationObserver(function () { var l = document.getElementById('m2-list'); if (l && l.querySelector('.m2-map') && !l.querySelector('.m2-space-sw')) window.__noSw++; }).observe(document, { childList: true, subtree: true }); });
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(8000);
  ok('8. a reload keeps Site, the map as edited (Edit tab of the working map)', (await sw(page)) === 'Website* GitHub' && (await on(page)) === PN, (await sw(page)) + ' ' + (await on(page)));
  var noSw = await page.evaluate(function () { return window.__noSw; });
  ok('8. after a reload the list never showed without the switch', noSw === 0, noSw + ' drawings without it');

  // 9. editing, then the site's state
  var editing = function (page) { return page.evaluate(function () { return document.querySelector('.m2-editing') !== null; }); };
  await load(page, ID); await page.mouse.click(700, 450); await page.keyboard.press('e'); await edOn(page);   // E in My maps
  ok('9. editing the working version first', await editing(page));
  await list(page); await page.click('#m2-list .m2-spaces button:has-text("Website")'); await page.waitForTimeout(3000);   // Maps, as a person opens it while editing
  var r = await row(page, PN); await r.click(); await page.waitForTimeout(4000);
  ok('9. editing stops, the site\'s state shown in Site', (await on(page)) === PN && !(await editing(page)) && (await sw(page)) === 'Website* GitHub', (await on(page)) + ' ' + (await editing(page)) + ' ' + (await sw(page)));

  // 10. published under its own ID
  await load(page, ID3);
  ok('10. the working version at its ID, in My maps', (await on(page)) === ID3 && (await sw(page)) === 'Website GitHub*', (await on(page)) + ' ' + (await sw(page)));
  await load(page, ID3 + '@site');
  ok('10. the site\'s state at <ID>@site, in Site', (await on(page)) === ID3 + '@site' && (await sw(page)) === 'Website* GitHub', (await on(page)) + ' ' + (await sw(page)));
  M = await menuOf(page, ID3 + '@site');
  ok('10. its menu: Open in My maps only of the map\'s items', M.indexOf('Open in GitHub') >= 0 && M.indexOf('Rename map') < 0, M.join(' / '));

  // 11. leaving edit after E on the public version: back in Site on it
  await load(page, PN);
  await page.mouse.click(700, 450); await page.keyboard.press('e'); await edOn(page);
  await page.mouse.click(700, 450); await page.keyboard.press('e'); await page.waitForTimeout(4000);
  var pic = await page.evaluate(function () { var i = document.getElementById('m2-img'); return i ? i.src : ''; });
  ok('11. the picture after editing: the map as edited, not the site\'s state', pic.indexOf(ID) >= 0 && pic.indexOf(PN) < 0, pic.slice(0, 120));
  ok('11. E again: still in Site on the map\'s row, editing ended', (await on(page)) === PN && (await sw(page)) === 'Website* GitHub' && page.url().endsWith('#' + PN) && !(await page.evaluate(function () { return document.querySelector('.m2-editing') !== null; })), (await on(page)) + ' ' + (await sw(page)));
  await page.mouse.click(700, 450); await page.keyboard.press('e'); await edOn(page);
  await page.click('#m2-rail .m2-ri[data-win="list"]'); await page.waitForTimeout(4000);
  var stillEd = await page.evaluate(function () { return document.querySelector('.m2-editing') !== null; });
  ok('11. E, then Maps: still in Site on the map\'s row', (await on(page)) === PN && (await sw(page)) === 'Website* GitHub', stillEd + ' ' + (await on(page)) + ' ' + (await sw(page)));
  await page.click('#m2-list .m2-spaces button:has-text("GitHub")'); await page.waitForTimeout(2000);
  ok('11. the My maps tab: the same map as its own row', (await on(page)) === ID && (await sw(page)) === 'Website GitHub*', (await on(page)) + ' ' + (await sw(page)));

  // 12. the picker: Default, ] to the next shown style, Default Edit only by its address
  await load(page, PN);
  var pick = await page.$$eval('#sp-menu button', function (l) { return l.map(function (x) { return x.textContent; }); });
  ok('12. the picker: Default first, no Default Edit or Names Only', pick[0] === 'Default' && pick.indexOf('Default Edit') < 0 && pick.indexOf('Names Only') < 0, pick.slice(0, 3).join(' / '));
  await page.mouse.click(700, 450); await page.keyboard.press(']'); await page.waitForTimeout(3000);
  ok('12. ] steps to Default Code', /style=default-panel-code/.test(page.url()), page.url());
  await page.goto('about:blank'); await page.goto(base + '?style=default-edit#' + ID, { waitUntil: 'load' }); await page.waitForTimeout(6000);
  ok('12. Default Edit by its address: the owner\'s map, the public version not listed apart, no switch', (await on(page)) === ID && (await count(page, PN)) === 0 && (await sw(page)) === '', (await on(page)) + ' ' + (await count(page, PN)) + ' ' + (await sw(page)));

  // 13. an SBGN-ML map's public version in Site
  if (!sbTpl) ok('13. an SBGN-ML public version on the site to copy', false);
  else {
    await load(page, PN4);
    ok('13. the SBGN-ML public version shown, in Site', (await on(page)) === PN4 && (await sw(page)) === 'Website* GitHub', (await on(page)) + ' ' + (await sw(page)));
    ok('13. the Edit tab shown on it', await page.$eval('#m2-rail .m2-ri[data-win="edit"]', function (x) { return !!x.offsetParent; }));
    await page.mouse.click(700, 450); await page.keyboard.press('e'); await edOn(page);
    ok('13. E: the SBGN-ML map editing, in Site', (await on(page)) === PN4 && (await sw(page)) === 'Website* GitHub' && await page.evaluate(function () { return document.querySelector('.m2-editing') !== null; }), (await on(page)) + ' ' + (await sw(page)));
    await page.mouse.click(700, 450); await page.keyboard.press('e'); await page.waitForTimeout(4000);
  }

  // 14. each tab opens on the map last shown in its space, not the space's first map
  var tab = async function (name) { await page.click('#m2-list .m2-spaces button:has-text("' + name + '")'); await page.waitForTimeout(3000); };
  await load(page, ID2);
  await tab('Website');
  var siteTo = sbTpl ? PN4 : ID3 + '@site';
  await load(page, siteTo);
  ok('14. a second Site map shown', (await on(page)) === siteTo && (await sw(page)) === 'Website* GitHub', (await on(page)) + ' ' + (await sw(page)));
  await tab('GitHub');
  ok('14. My maps opens on the map last shown there', (await on(page)) === ID2 && (await sw(page)) === 'Website GitHub*', (await on(page)) + ' ' + (await sw(page)));
  await tab('Website');
  ok('14. Site opens on the map last shown there', (await on(page)) === siteTo && (await sw(page)) === 'Website* GitHub', (await on(page)) + ' ' + (await sw(page)));
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(6000);
  await tab('GitHub');
  ok('14. after a reload, My maps still opens on its last map', (await on(page)) === ID2, await on(page));

  ok('nothing written to GitHub', !puts.length, puts.join(' | '));

  // 15. Update the website (book/keeping.md, build round 1, item 5): E in Website edits the website's map, the bar says
  //     the website changes only by Update the website, which asks first and then publishes the map as saved; with the
//     save refused it says so and publishes nothing
  var bar = function () { return page.evaluate(function () { var x = document.getElementById('m2-keepbar'); return x && !x.hidden ? x.querySelector('.m2-kb-say').textContent + ' [' + [].filter.call(x.querySelectorAll('button'), function (y) { return !y.hidden; }).map(function (y) { return y.textContent; }).join('|') + ']' : ''; }); };
  await load(page, PN);
  ok('15. not editing: no bar in Website', (await bar()) === '', await bar());
  var rm = await menuOf(page, PN);
  ok('15. the Website row\'s menu: Update the website', rm.indexOf('Update the website') >= 0, rm.join(' / '));
  await page.mouse.click(700, 450); await page.keyboard.press('e'); await edOn(page);
  ok('15. E: editing in Website, the bar with Update the website alone', /^Editing the website\u2019s map\..*\[Update the website\]$/.test(await bar()), await bar());
  var pubWas = (D.files['maps/' + ID + '.md'].match(/published: "(\w+)"/) || [])[1];
  await page.mouse.click(700, 450); await page.keyboard.press('Control+a'); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(6000);
  var dn = dialogs.length;
  await page.click('#m2-keepbar [data-k="update"]'); await page.waitForTimeout(5000);
  var asked = dialogs.slice(dn).join(' | '), pubNow = (D.files['maps/' + ID + '.md'].match(/published: "(\w+)"/) || [])[1];
  ok('15. Update the website asks first, with what changes and when', /Update the website|replaced by this/.test(asked) && /minute or two/.test(asked), asked);
  ok('15. then published: the newest commit, the map as saved', !!pubNow && pubNow !== pubWas && D.at[pubNow] && D.at[pubNow]['maps/' + ID + '.xml'] === D.files['maps/' + ID + '.xml'] && D.files['maps/' + ID + '.xml'] !== text, pubWas + ' -> ' + pubNow);
  ok('15. nothing written to the site repository', !S.writes, S.writes);
  // the website rebuilt a minute later: the page reads the site's list again, the map's public version now the one just
  // put there; editing goes on, the bar with it (the owner's report, 5 Dec 2026: the bar gone after Update the website)
  extra[0] = Object.assign({}, extra[0], { publicAt: pubNow });
  await page.evaluate(function () { document.dispatchEvent(new Event('visibilitychange')); }); await page.waitForTimeout(6000);
  ok('15. the website rebuilt: still editing, the bar with Update the website', await page.evaluate(function () { return !!document.querySelector('.m2-editing'); }) && /^Editing the website\u2019s map\..*\[Update the website\]$/.test(await bar()), await bar());
  // a move GitHub refuses to save: Update the website says so and publishes nothing
  refuse = true;
  await page.mouse.click(700, 450); await page.keyboard.press('Control+a'); await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(800);
  dn = dialogs.length;
  await page.click('#m2-keepbar [data-k="update"]'); await page.waitForTimeout(9000);
  var said = dialogs.slice(dn).join(' | '), pubThen = (D.files['maps/' + ID + '.md'].match(/published: "(\w+)"/) || [])[1];
  refuse = false;
  ok('15. the save refused: not updated, said so', /Website not updated: the latest changes/.test(said) && pubThen === pubNow, said + ' ' + pubNow + ' -> ' + pubThen);
  await page.mouse.click(700, 450); await page.keyboard.press('e'); await page.waitForTimeout(3000);
  ok('15. editing ended: no bar', (await bar()) === '', await bar());
  // the setting Website maps not editable: E in Website opens the map in GitHub
  await list(page); await page.click('.m2-ri[data-win="set"]').catch(function () {}); await page.waitForTimeout(500);
  var seen = await page.isVisible('#m2-set-webro');
  await page.evaluate(function () { var c = document.getElementById('m2-set-webro'); if (!c.checked) c.click(); });
  await page.evaluate(function () { sessionStorage.removeItem('atlas-site-held'); });   // a map edited in Website earlier in this tab is shown as edited there; a fresh start
  await load(page, PN);
  await page.mouse.click(700, 450); await page.keyboard.press('e'); await edOn(page); await page.waitForTimeout(2000);
  ok('15. Website maps not editable: shown to the owner; E opens the map in GitHub, editing', seen && (await on(page)) === ID && (await sw(page)) === 'Website GitHub*' && await page.evaluate(function () { return document.querySelector('.m2-editing') !== null; }), seen + ' ' + (await on(page)) + ' ' + (await sw(page)));
  await page.evaluate(function () { localStorage.removeItem('atlas-website-ro'); });
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
