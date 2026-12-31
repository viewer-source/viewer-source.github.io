// The developer panel's looks hold together (dev/looks/, book viewer/interface-looks-3). Reads files, no browser:
//  1. every look file in dev/looks/ has its line in dev/looks/index.tsv, and every line its file;
//  2. a look sets only the names of dev/looks/names.tsv, each under the scope written there;
//  3. every name of names.tsv is read by a rule of the page (var(--name in atlas-app.html, recipe.css, style.scss);
//  4. the default look (end "default" in index.tsv) sets every line of names.tsv, and where the page defines a name
//     under that scope, with the same value: the default look is the page's own values written out;
//  5. every other look has an end date; past it, a warning: kept as the default (adopt) or removed.
//   node tests/looks.js                          the check: "red: " lines and exit 1, "warn: " lines
//   node tests/looks.js diff <a> <b>             the names whose value differs between two looks, by kind
//   node tests/looks.js adopt <look> [--write]   the change that makes <look> the default, printed; --write writes it
//   node tests/looks.js add <file.css> [end]     a look exported from the panel, put in dev/looks/ with its line
var fs = require('fs'), path = require('path');
var V = path.join(__dirname, '..'), L = path.join(V, 'dev', 'looks');
var PAGE = ['_includes/atlas-app.html', '_includes/recipe.css', 'style.scss'];
function tsv(f) {
  return fs.readFileSync(path.join(L, f), 'utf8').split('\n').filter(function (l) { return l.trim() && l[0] !== '#'; })
    .map(function (l) { return l.split('\t'); });
}
function scopeOf(sel) {   // one spelling per scope: the page's root as :root, a list of windows joined by ", "
  var s = sel.replace(/\s+/g, ' ').trim();
  if (/^(:where\(:root\)|:root|html)$/.test(s)) return ':root';
  return s.split(',').map(function (x) { return x.trim(); }).join(', ');
}
function parse(text) {   // a look file: its header (theme) and its blocks, scope -> name -> value
  var head = (text.match(/\/\*([\s\S]*?)\*\//) || ['', ''])[1], theme = (head.match(/^\s*theme:\s*(\S+)/m) || [])[1] || '';
  var body = text.replace(/\/\*[\s\S]*?\*\//g, ''), out = {}, m, re = /([^{}]+)\{([^}]*)\}/g;
  while ((m = re.exec(body))) {
    var sc = scopeOf(m[1]), d, dre = /(--[\w-]+)\s*:\s*([^;]+);/g;
    while ((d = dre.exec(m[2]))) (out[sc] = out[sc] || {})[d[1]] = d[2].trim();
  }
  return { theme: theme, values: out };
}
function look(name) { return parse(fs.readFileSync(path.join(L, name + '.css'), 'utf8')); }
function names() { return tsv('names.tsv').slice(1).map(function (r) { return { name: r[0], scope: scopeOf(r[1]), kind: r[2], what: r[3], fallback: r[4] || '' }; }); }
function index() { return tsv('index.tsv').slice(1).map(function (r) { return { look: r[0], end: r[1], about: r[2] || '' }; }); }
function lastPlain(scope, name) {   // the one definition outside any @media: what a wide window and a narrow one share
  var all = [];
  PAGE.forEach(function (f) {
    var t = fs.readFileSync(path.join(V, f), 'utf8'), lines = t.split('\n'), depth = 0, media = [], sels = [];
    for (var i = 0; i < lines.length; i++) {
      var raw = lines[i], line = raw.replace(/\/\*.*?\*\//g, '').replace(/\/\/.*$/, f.endsWith('.scss') ? '' : '$&');
      var dm, dre = new RegExp('(^|[\\s;{])' + name.replace(/-/g, '\\-') + '\\s*:\\s*([^;]+);');
      var pre = line.indexOf('{');
      if (pre >= 0) { var s = line.slice(0, pre).trim() || (sels.length ? sels[sels.length - 1] : ''); if (/^@media/.test(s)) media.push(depth); sels.push(s); depth++; }
      if ((dm = line.match(dre))) {
        var sel = sels.length ? sels[sels.length - 1] : '', inM = media.length > 0;
        if (!inM && scopeOf(sel) === scope) all.push({ file: f, line: i, value: dm[2].trim(), raw: raw });
      }
      var closes = (line.match(/\}/g) || []).length;
      for (var c = 0; c < closes; c++) { depth--; sels.pop(); if (media.length && media[media.length - 1] === depth) media.pop(); }
    }
  });
  return all.length ? all[all.length - 1] : null;
}
function readBy(name) {
  return PAGE.some(function (f) { return fs.readFileSync(path.join(V, f), 'utf8').indexOf('var(' + name) >= 0; });
}
function check() {
  var red = [], warn = [];
  if (!fs.existsSync(L)) { console.log('red: no dev/looks/ folder'); process.exit(1); }
  var files = fs.readdirSync(L).filter(function (f) { return /\.css$/.test(f); }).map(function (f) { return f.slice(0, -4); });
  var idx = index(), N = names(), key = {}, today = new Date().toISOString().slice(0, 10);
  N.forEach(function (n) { key[n.scope + '|' + n.name] = n; });
  files.forEach(function (f) { if (!idx.some(function (r) { return r.look === f; })) red.push('look ' + f + '.css has no line in dev/looks/index.tsv (its end date)'); });
  idx.forEach(function (r) { if (files.indexOf(r.look) < 0) red.push('index.tsv names ' + r.look + ', no file dev/looks/' + r.look + '.css'); });
  N.forEach(function (n) { if (!readBy(n.name)) red.push('names.tsv: ' + n.name + ' is read by no rule of the page (no var(' + n.name + ')'); });
  var defaults = idx.filter(function (r) { return r.end === 'default'; });
  if (defaults.length !== 1) red.push('index.tsv: ' + defaults.length + ' looks marked default, one expected');
  idx.forEach(function (r) {
    if (files.indexOf(r.look) < 0) return;
    var lk = look(r.look);
    Object.keys(lk.values).forEach(function (sc) {
      Object.keys(lk.values[sc]).forEach(function (nm) { if (!key[sc + '|' + nm]) red.push(r.look + '.css sets ' + nm + ' under ' + sc + ', not a line of names.tsv'); });
    });
    if (r.end === 'default') {
      N.forEach(function (n) {
        var v = (lk.values[n.scope] || {})[n.name];
        if (v === undefined) { red.push('the default look ' + r.look + ' leaves out ' + n.name + ' under ' + n.scope); return; }
        var d = n.fallback === 'by window width' ? null : lastPlain(n.scope, n.name);   // a value set apart for wide windows (style.scss) is the browser test's to compare
        if (d && d.value.replace(/\s+/g, ' ') !== v.replace(/\s+/g, ' ')) red.push('the default look ' + r.look + ' gives ' + n.name + ' ' + v + ' under ' + n.scope + ', the page ' + d.value + ' (' + d.file + ':' + (d.line + 1) + ')');
      });
    } else if (!/^\d{4}-\d\d-\d\d$/.test(r.end)) red.push('index.tsv: ' + r.look + ' has no end date (YYYY-MM-DD)');
    else if (r.end < today) warn.push('look ' + r.look + ' is past its end ' + r.end + ': adopt it (node tests/looks.js adopt ' + r.look + ') or remove it');
  });
  red.forEach(function (l) { console.log('red: ' + l); });
  warn.forEach(function (l) { console.log('warn: ' + l); });
  if (!red.length) console.log('looks: ' + files.length + ' looks, ' + N.length + ' named values, whole' + (warn.length ? ', ' + warn.length + ' past their end' : ''));
  process.exit(red.length ? 1 : 0);
}
function diff(a, b) {
  var A = look(a).values, B = look(b).values, by = {};
  names().forEach(function (n) {
    var x = (A[n.scope] || {})[n.name], y = (B[n.scope] || {})[n.name];
    if (x !== y) (by[n.kind] = by[n.kind] || []).push('  ' + n.name + (n.scope === ':root' ? '' : ' in ' + n.scope) + ': ' + (x || '(not set)') + ' -> ' + (y || '(not set)') + '   ' + n.what);
  });
  if (look(a).theme !== look(b).theme) (by.theme = by.theme || []).push('  theme: ' + (look(a).theme || 'white') + ' -> ' + (look(b).theme || 'white'));
  var ks = Object.keys(by);
  if (!ks.length) console.log(a + ' and ' + b + ': the same values');
  ks.forEach(function (k) { console.log(k); by[k].forEach(function (l) { console.log(l); }); });
}
function adopt(name, write) {
  var idx = index(), old = idx.filter(function (r) { return r.end === 'default'; })[0], lk = look(name), base = look(old.look), edits = {}, hand = [];
  if (old.look === name) { console.log(name + ' is the default already'); return; }
  names().forEach(function (n) {
    var v = (lk.values[n.scope] || {})[n.name], was = (base.values[n.scope] || {})[n.name];
    if (v === undefined || v === was) return;
    var d = n.fallback === 'by window width' ? null : lastPlain(n.scope, n.name);
    if (!d) { hand.push('  ' + n.scope + ' { ' + n.name + ': ' + v + '; }   (the page has no definition: its rules read it with a fallback, ' + (n.fallback || 'none') + ')'); return; }
    (edits[d.file] = edits[d.file] || []).push({ line: d.line, from: d.value, to: v, name: n.name });
  });
  Object.keys(edits).forEach(function (f) {
    var lines = fs.readFileSync(path.join(V, f), 'utf8').split('\n');
    edits[f].forEach(function (e) {
      var re = new RegExp('(' + e.name.replace(/-/g, '\\-') + '\\s*:\\s*)' + e.from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
      console.log(f + ':' + (e.line + 1) + '  ' + e.name + ': ' + e.from + ' -> ' + e.to);
      lines[e.line] = lines[e.line].replace(re, '$1' + e.to);
    });
    if (write) fs.writeFileSync(path.join(V, f), lines.join('\n'));
  });
  if (hand.length) { console.log('by hand (no definition to change):'); hand.forEach(function (l) { console.log(l); }); }
  if (lk.theme !== base.theme) console.log('theme: the look\'s ' + (lk.theme || 'white') + '; the page\'s default theme is not changed by adopt (Settings, THEMES)');
  var end = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
  console.log('index.tsv: ' + name + ' default, ' + old.look + ' kept as a look until ' + end);
  if (write) {
    var t = fs.readFileSync(path.join(L, 'index.tsv'), 'utf8').split('\n').map(function (l) {
      var c = l.split('\t');
      if (c[0] === name) c[1] = 'default'; else if (c[0] === old.look) c[1] = end;
      return c.join('\t');
    }).join('\n');
    fs.writeFileSync(path.join(L, 'index.tsv'), t);
    console.log('written: commit it as "Look ' + name + ' made the default"');
  }
}
function add(file, end) {
  var t = fs.readFileSync(file, 'utf8'), name = (t.match(/^\s*\/\*\s*look:\s*([\w-]+)/m) || [])[1] || path.basename(file, '.css');
  name = name.toLowerCase().replace(/[^a-z0-9-]+/g, '-');
  fs.writeFileSync(path.join(L, name + '.css'), t);
  if (!index().some(function (r) { return r.look === name; })) {
    end = end || new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
    fs.appendFileSync(path.join(L, 'index.tsv'), name + '\t' + end + '\tfrom the panel\n');
  }
  console.log('dev/looks/' + name + '.css written, its line in index.tsv');
}
var a = process.argv.slice(2);
if (require.main !== module) a = null;
else if (a[0] === 'diff') diff(a[1], a[2]);
else if (a[0] === 'adopt') adopt(a[1], a.indexOf('--write') > 0);
else if (a[0] === 'add') add(a[1], a[2]);
else check();
module.exports = { parse: parse, scopeOf: scopeOf };
