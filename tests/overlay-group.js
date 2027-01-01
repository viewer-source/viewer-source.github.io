// Overlays, datasets added together (notes/overlays-compact-panel.md, Sections; book #/viewer/overlays-groups-2): a file of
// four value columns listed under a section of its own titled by the file, made when it is added; a file of one dataset
// stays a single row; the section's chevron hides and shows its rows, kept over a reload; its tick ticks every dataset of
// the file (half-ticked when some are), unticks them all, and stops at eight ticked across the panel. Played on the
// demo's eNOS CellDesigner map with stand-in files.
//   node tests/overlay-group.js [base] [--local]
//   --local: the working tree's atlas-app.html (its changes since origin/main, or REV) and overlay/ routed in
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
  var b = await chromium.launch(), page = await (await b.newContext({ viewport: { width: 1500, height: 950 } })).newPage(), errs = [], bad = 0, missed = 0;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  page.on('pageerror', function (e) { errs.push(e.message); });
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
  var tmp = require('os').tmpdir(), four = path.join(tmp, 'time-course.csv'), one = path.join(tmp, 'one-set.csv'), five = path.join(tmp, 'five-more.csv');
  fs.writeFileSync(four, 'name,1 h,4 h,12 h,24 h\nCAV1,-0.8,-1.2,-0.4,0.1\neNOS,0.6,1.1,1.5,0.9\nNOSTRIN,-0.3,0.2,0.4,0.7\nCYGB,0.9,0.5,-0.2,-0.6\nDDAH1,-1,-0.6,0.3,0.8\n');
  fs.writeFileSync(one, 'name,value\nCAV1,-0.8\neNOS,0.6\nNOSTRIN,-0.3\n');
  fs.writeFileSync(five, 'name,a,b,c,d,e\nCAV1,1,2,3,4,5\neNOS,-1,-2,-3,-4,-5\n');
  var stem = 'test-enos-celldesigner';
  var load = async function () {
    await page.goto('about:blank'); await page.goto(await mapAddr.url(base + '#' + stem), { waitUntil: 'load' });
    await page.waitForFunction(function () { var i = document.getElementById('m2-img'); return i && /\.svg|^blob:/.test(i.src || ''); }, null, { timeout: 30000 });
    await settle(page, 2000);
    if (!(await page.$('#m2-info .m2-ov-list, #m2-info .m2-ov-drop'))) await page.click('#m2-rail .m2-ri[data-win="plug"]');
    await page.waitForSelector('#m2-info .m2-ov-list, #m2-info .m2-ov-drop', { timeout: 30000 }); await settle(page, 1000);
  };
  var view = function () {
    return page.evaluate(function () {
      var q = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
      return { groups: q('#m2-info .m2-ov-group').map(function (g) {
          var t = g.querySelector('.m2-ov-gtick');
          return { file: g.dataset.file, title: g.querySelector('.m2-ov-ghead .m2-ov-title').textContent, n: g.querySelector('.m2-ov-ghead .m2-ov-n').textContent,
            rows: Array.prototype.map.call(g.querySelectorAll('.m2-ov-set .m2-ov-title'), function (x) { return x.textContent; }),
            checked: t.checked, half: t.indeterminate, disabled: t.disabled, open: g.querySelector('.m2-ov-gmore').getAttribute('aria-expanded') };
        }),
        single: q('#m2-info .m2-ov-list > .m2-ov-set').map(function (x) { return x.dataset.file; }),
        ticked: q('#m2-info .m2-ov-set input[type=checkbox]').filter(function (x) { return x.checked; }).length };
    });
  };
  var gtick = async function (file) { await page.click('#m2-info .m2-ov-group[data-file="' + file + '"] .m2-ov-gtick'); await settle(page, 900); };
  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.removeItem('atlas-overlays:' + location.pathname); localStorage.removeItem('atlas-overlays-open:' + location.pathname); });
  await load();
  await page.setInputFiles('#m2-info .m2-ov-file', four); await settle(page, 1500);
  var v = await view(), g = v.groups[0];
  ok('a four-column file is one section titled by the file', v.groups.length === 1 && g && g.title === 'time-course.csv' && g.file === 'time-course.csv', JSON.stringify(v));
  ok('its four datasets under it, by their columns', g && g.rows.join('|') === '1 h|4 h|12 h|24 h', g && g.rows.join('|'));
  ok('the first ticked on adding, the section half-ticked', g && v.ticked === 1 && g.half && !g.checked && g.n === '4 datasets', JSON.stringify(g));
  ok('half-ticked drawn as such: the ticked fill with a dash', await page.evaluate(function () { var t = document.querySelector('#m2-info .m2-ov-gtick'); return /M3 6h6/.test(getComputedStyle(t).backgroundImage); }));
  await ovAdd(page);
  await page.setInputFiles('#m2-info .m2-ov-file', one); await settle(page, 1500);
  v = await view();
  ok('a file of one dataset stays a single row, no section', v.groups.length === 1 && v.single.join() === 'one-set.csv', JSON.stringify(v.single));
  await gtick('time-course.csv'); v = await view(); g = v.groups[0];
  ok('the section\'s tick ticks the rest of its datasets', g.checked && !g.half && g.n === '4 datasets' && v.ticked === 5, JSON.stringify(g) + ' ticked ' + v.ticked);
  await gtick('time-course.csv'); v = await view(); g = v.groups[0];
  ok('ticked again, it unticks all four', !g.checked && !g.half && g.n === '4 datasets' && v.ticked === 1, JSON.stringify(g) + ' ticked ' + v.ticked);
  await ovAdd(page);
  await page.setInputFiles('#m2-info .m2-ov-file', five); await settle(page, 1500);
  await gtick('time-course.csv'); await gtick('five-more.csv'); v = await view();
  var fv = v.groups.filter(function (x) { return x.file === 'five-more.csv'; })[0];
  ok('the section\'s tick stops at eight ticked across the panel (' + v.ticked + ')', v.ticked === 8 && fv && fv.half, JSON.stringify(fv));
  await page.click('#m2-info .m2-ov-group[data-file="time-course.csv"] .m2-ov-gmore'); await settle(page, 400);
  v = await view(); g = v.groups.filter(function (x) { return x.file === 'time-course.csv'; })[0];
  ok('the chevron hides the section\'s rows', g.open === 'false' && g.rows.length === 0 && g.n === '4 datasets', JSON.stringify(g));
  await load();
  v = await view(); g = v.groups.filter(function (x) { return x.file === 'time-course.csv'; })[0];
  ok('closed and ticked kept over a reload', g && g.open === 'false' && g.checked && v.groups.length === 2, JSON.stringify(v.groups));
  await page.click('#m2-info .m2-ov-group[data-file="time-course.csv"] .m2-ov-gmore'); await settle(page, 400);
  v = await view(); g = v.groups.filter(function (x) { return x.file === 'time-course.csv'; })[0];
  ok('opened again, its four rows back', g.open === 'true' && g.rows.length === 4);
  console.log('-- the menu of a row and of a section (Rename, Download, Remove)');
  var menu = function () { return page.evaluate(function () { var m = document.querySelectorAll('.m2-cx'); m = m[m.length - 1]; return m ? Array.prototype.map.call(m.querySelectorAll('button'), function (b) { return b.textContent; }) : null; }); };
  var item = async function (t) { await page.evaluate(function (t) { var m = document.querySelectorAll('.m2-cx'); m = m[m.length - 1]; Array.prototype.filter.call(m.querySelectorAll('button'), function (b) { return b.textContent === t; })[0].click(); }, t); await settle(page, 600); };
  var row = '#m2-info .m2-ov-group[data-file="time-course.csv"] .m2-ov-set[data-set="1"]';
  await page.hover(row + ' .m2-ov-line'); await page.click(row + ' .m2-ov-dots'); await settle(page, 300);
  var dv = await page.evaluate(function (r) { var d = document.querySelector(r + ' .m2-ov-dots'), n = document.querySelector(r + ' .m2-ov-n'); return [getComputedStyle(d).visibility, getComputedStyle(n).visibility]; }, row);
  ok('the ⋯ shown over the count while its menu is open, the count hidden', dv[0] === 'visible' && dv[1] === 'hidden', dv.join());
  ok('a dataset\'s ⋯ opens Rename dataset, Download source file, Download with normalised values, Move to group, Take out of group, Remove dataset', JSON.stringify(await menu()) === JSON.stringify(['Rename dataset', 'Download source file', 'Download with normalised values', 'Move to group\u25B6', 'Take out of group', 'Remove dataset']), JSON.stringify(await menu()));
  var dl = page.waitForEvent('download', { timeout: 5000 });
  await item('Download with normalised values');
  var d = await dl, txt = fs.readFileSync(await d.path(), 'utf8'), lines = txt.split('\n').filter(function (l) { return l && !/^"?#/.test(l); });
  var cav = (lines.filter(function (l) { return /^CAV1,/.test(l); })[0] || '').split(','), nv = Number(cav[2]);
  ok('Download with normalised values: a CSV of its names, its values and their normalised values, its method in a quoted # line (' + d.suggestedFilename() + ')',
    d.suggestedFilename() === '4 h normalised values.csv' && /^"# Normalise separately: 4 h of time-course\.csv is scaled by its own largest value\. Linear, largest absolute value 1\.2\."/.test(txt) && lines[0] === 'name,4 h,4 h normalised' && cav[1] === '-1.2' && cav[2] !== '' && nv < 0 && nv >= -1, txt.slice(0, 300));
  await page.hover(row + ' .m2-ov-line'); await page.click(row + ' .m2-ov-dots'); await settle(page, 300);
  var dl2 = page.waitForEvent('download', { timeout: 5000 });
  await item('Download source file');
  var d2 = await dl2;
  var t2 = fs.readFileSync(await d2.path(), 'utf8');
  ok('Download source file of a split file\'s dataset: its names and its column (' + d2.suggestedFilename() + ')', d2.suggestedFilename() === '4 h.csv' && /^name,4 h\nCAV1,-1.2\n/.test(t2), t2.slice(0, 80));
  await page.click(row + ' .m2-ov-line', { button: 'right' }); await settle(page, 300);
  ok('a right-click on the row opens the same menu', (await menu() || [])[0] === 'Rename dataset');
  await item('Rename dataset');
  await page.keyboard.type('four hours'); await page.keyboard.press('Enter'); await settle(page, 800);
  var nm = function () { return page.$eval(row + ' .m2-ov-title', function (x) { return x.textContent; }); };
  ok('Rename dataset in place, Enter keeps it', await nm() === 'four hours', await nm());
  await page.click('#m2-info .m2-ov-group[data-file="time-course.csv"] .m2-ov-ghead', { button: 'right' }); await settle(page, 300);
  ok('a group\'s menu: Rename group, Add dataset, Download source file, Download with normalised values, Normalise, Ungroup, Remove group', JSON.stringify(await menu()) === JSON.stringify(['Rename group', 'Add dataset', 'Download source file', 'Download with normalised values', 'Normalise\u25B6', 'Ungroup', 'Remove group']), JSON.stringify(await menu()));
  await item('Rename group'); await page.keyboard.type('Time course'); await page.keyboard.press('Enter'); await settle(page, 800);
  await load();
  ok('both names kept over a reload', await nm() === 'four hours' && await page.$eval('#m2-info .m2-ov-group[data-file="time-course.csv"] .m2-ov-ghead .m2-ov-title', function (x) { return x.textContent; }) === 'Time course');
  await page.hover(row + ' .m2-ov-line'); await page.click(row + ' .m2-ov-dots'); await settle(page, 300); await item('Remove dataset');
  v = await view(); g = v.groups.filter(function (x) { return x.file === 'time-course.csv'; })[0];
  ok('Remove dataset takes that one only: three left', g && g.rows.join('|') === '1 h|12 h|24 h' && g.n === '3 datasets', JSON.stringify(g));
  await page.hover('#m2-info .m2-ov-group[data-file="time-course.csv"] .m2-ov-ghead'); await page.click('#m2-info .m2-ov-group[data-file="time-course.csv"] .m2-ov-ghead .m2-ov-dots'); await settle(page, 300); await item('Remove group');
  v = await view();
  ok('Remove group takes the group and its datasets', !v.groups.some(function (x) { return x.file === 'time-course.csv'; }), JSON.stringify(v.groups.map(function (x) { return x.file; })));
  await page.hover('#m2-info .m2-ov-list > .m2-ov-set .m2-ov-line'); await page.click('#m2-info .m2-ov-list > .m2-ov-set .m2-ov-dots'); await settle(page, 300); await item('Remove dataset');
  v = await view();
  ok('a file\'s only dataset removed takes the file', v.single.length === 0, JSON.stringify(v.single));
  console.log('-- groups: Add group, a file into it, a dataset dragged and moved into it, kept over a reload, Ungroup');
  var oneB = path.join(tmp, 'one-b.csv'), two = path.join(tmp, 'two-sets.csv');
  fs.writeFileSync(oneB, 'name,value\nCAV1,0.4\neNOS,-0.2\n'); fs.writeFileSync(two, 'name,a,b\nCAV1,0.5,-0.5\neNOS,0.1,0.3\n');
  var grp = function (n) { return '#m2-info .m2-ov-group[data-group="' + n + '"]'; };
  var gv = async function (n) { return (await view()).groups.filter(function (x) { return x.title === n; })[0]; };
  await ovAdd(page);
  ok('the +: a menu of Add dataset and Add group', true);
  await page.click('#m2-info .m2-ov-drop-x'); await settle(page, 200);
  await page.click('#m2-info .m2-ov-add'); await settle(page, 250);
  ok('the + offers Add dataset and Add group', JSON.stringify(await menu()) === JSON.stringify(['Add dataset', 'Add group']), JSON.stringify(await menu()));
  await item('Add group'); await settle(page, 300);
  await page.keyboard.type('Experiment B'); await page.keyboard.press('Enter'); await settle(page, 600);
  g = await gv('Experiment B');
  ok('Add group: a named group, empty, its tick off', g && g.n === '0 datasets' && g.rows.length === 0 && g.disabled, JSON.stringify(g));
  await page.click(grp('Experiment B') + ' .m2-ov-ghead', { button: 'right' }); await settle(page, 300); await item('Add dataset');
  ok('its Add dataset opens the area, into the group', /Into the group Experiment B/.test(await page.$eval('#m2-info .m2-ov-drop', function (x) { return x.textContent; })));
  await page.setInputFiles('#m2-info .m2-ov-file', oneB); await settle(page, 1500);
  g = await gv('Experiment B');
  ok('the file read into the group', g && g.n === '1 dataset' && g.rows.join() === 'one-b.csv', JSON.stringify(g));
  await ovAdd(page); await page.setInputFiles('#m2-info .m2-ov-file', two); await settle(page, 1500);
  g = await gv('two-sets.csv');
  ok('a file of two columns split: a group named by the file, a dataset per column', g && g.rows.join('|') === 'a|b', JSON.stringify(g));
  await page.dragAndDrop(grp('two-sets.csv') + ' .m2-ov-set[data-set="0"]', grp('Experiment B') + ' .m2-ov-ghead'); await settle(page, 800);
  g = await gv('Experiment B');
  ok('a dataset dragged onto a group goes into it', g && g.rows.join('|') === 'one-b.csv|a', JSON.stringify(g));
  await page.click(grp('two-sets.csv') + ' .m2-ov-set[data-set="1"] .m2-ov-line', { button: 'right' }); await settle(page, 300);
  await item('Move to group\u25B6'); await settle(page, 300);
  ok('Move to group lists the other groups and New group', (await menu() || []).indexOf('Experiment B') >= 0 && (await menu() || []).indexOf('New group') >= 0, JSON.stringify(await menu()));
  await item('Experiment B');
  v = await view(); g = await gv('Experiment B');
  ok('moved by the menu; the group it emptied gone', g && g.rows.join('|') === 'one-b.csv|a|b' && !v.groups.some(function (x) { return x.title === 'two-sets.csv'; }), JSON.stringify(v.groups.map(function (x) { return x.title + ':' + x.rows.join('|'); })));
  await load();
  g = await gv('Experiment B');
  ok('the group, its name and its datasets kept over a reload', g && g.rows.join('|') === 'one-b.csv|a|b' && g.n === '3 datasets', JSON.stringify(g));
  await page.click(grp('Experiment B') + ' .m2-ov-ghead', { button: 'right' }); await settle(page, 300); await item('Ungroup');
  v = await view();
  ok('Ungroup: the group gone, its datasets kept at the top', !v.groups.some(function (x) { return x.title === 'Experiment B'; }) && v.single.filter(function (x) { return x === 'one-b.csv' || x === 'two-sets.csv'; }).length === 3, JSON.stringify(v.single));
  await page.evaluate(function () { localStorage.removeItem('atlas-overlays:' + location.pathname); });
  if (local) ok('every change of the page applied', missed === 0, missed + ' hunks not found');
  ok('no page errors', !errs.length, errs.slice(0, 2).join(' | '));
  console.log(bad ? bad + ' WRONG' : 'all ok');
  await b.close(); process.exit(bad ? 1 : 0);
})();
