// The developer panel's looks hold together (dev/looks/, book viewer/interface-looks-3 and -4). Reads files, no browser:
//  1. every look file in dev/looks/ has its line in dev/looks/index.tsv, and every line its file;
//  2. a look sets only the names of dev/looks/names.tsv, each under the scope written there, in its light block or its
//     dark block (the values that must differ on Dark; never a size there, sizes are one for all themes);
//  3. every name of names.tsv is read by a rule of the page (var(--name in atlas-app.html, recipe.css, style.scss);
//  4. the default look (end "default" in index.tsv) sets every line of names.tsv but those its themes decide ("by
//     theme"), with the page's own value: the default look is the page's values written out, light and dark;
//  5. every other look has an end date; past it, a warning: kept as the default (adopt) or removed;
//  6. a colour that has a role name is not written again as a raw number in the page's rules: the count of each
//     default colour in colour declarations of atlas-app.html and recipe.css only falls (dev/looks/raw-baseline.json).
//   node tests/looks.js                          the check: "red: " lines and exit 1, "warn: " lines
//   node tests/looks.js diff <a> <b>             the names whose value differs between two looks, by role
//   node tests/looks.js adopt <look> [--write]   the change that makes <look> the default, printed; --write writes it
//   node tests/looks.js add <file.css> [end]     a look exported from the panel, put in dev/looks/ with its line
//   node tests/looks.js widths <left> <right> [--write]   the panels' default widths changed in the page, printed
//   node tests/looks.js themes <key>=on|off ... [order=<key>,<key>,...] [--write]   which themes Settings offers and in what order (the page's m2Themes), printed
//   node tests/looks.js raw --write              the raw-number counts written down (after they fell)
var fs = require('fs'), path = require('path');
var V = path.join(__dirname, '..'), L = path.join(V, 'dev', 'looks'), R = path.join(V, '..');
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
function parse(text) {   // a look file: its blocks, scope -> name -> value; a block whose selector starts "dark " is the dark block
  var head = (text.match(/\/\*([\s\S]*?)\*\//) || ['', ''])[1];
  var body = text.replace(/\/\*[\s\S]*?\*\//g, ''), out = {}, dark = {}, m, re = /([^{}]+)\{([^}]*)\}/g;
  while ((m = re.exec(body))) {
    var sel = m[1].trim(), isDark = /^dark\s/.test(sel), sc = scopeOf(sel.replace(/^dark\s+/, '')), d, dre = /(--[\w-]+)\s*:\s*([^;]+);/g, to = isDark ? dark : out;
    while ((d = dre.exec(m[2]))) (to[sc] = to[sc] || {})[d[1]] = d[2].trim();
  }
  var name = (head.match(/^\s*look:\s*([\w-]+)/m) || [])[1] || '', about = head.replace(/^\s*(look|theme):.*$/gm, '').replace(/\s+/g, ' ').trim();
  return { name: name, values: out, dark: dark, about: about };
}
function look(name) { return parse(fs.readFileSync(path.join(L, name + '.css'), 'utf8')); }
function names() {
  return tsv('names.tsv').slice(1).map(function (r) {
    var fb = r[4] || '', bt = /^by theme/.test(fb);
    return { name: r[0], scope: scopeOf(r[1]), role: r[2], what: r[3], fallback: bt ? fb.replace(/^by theme\s*\(?|\)$/g, '').trim() : fb, byTheme: bt, probe: r[5] || '', floor: r[6] || '', size: r[2] === 'sizes' };
  });
}
function index() { return tsv('index.tsv').slice(1).map(function (r) { return { look: r[0], end: r[1], about: r[2] || '' }; }); }
function lastPlain(scope, name, dark) {   // the one definition outside any @media (what a wide window and a narrow one share), on the light themes' rules or the dark themes'
  var all = [];
  PAGE.forEach(function (f) {
    var t = fs.readFileSync(path.join(V, f), 'utf8'), lines = t.split('\n'), depth = 0, media = [], sels = [];
    for (var i = 0; i < lines.length; i++) {
      var raw = lines[i], line = raw.replace(/\/\*.*?\*\//g, '');
      var pre = line.indexOf('{');
      if (pre >= 0) { var s = line.slice(0, pre).trim() || (sels.length ? sels[sels.length - 1] : ''); if (/^@media/.test(s)) media.push(depth); sels.push(s); depth++; }
      var dm, dre = new RegExp('(^|[\\s;{])' + name.replace(/-/g, '\\-') + '\\s*:\\s*([^;]+);', 'g'), sel = sels.length ? sels[sels.length - 1] : '';
      while ((dm = dre.exec(line))) {
        if (media.length) continue;
        var th = /data-theme="dark-flat"/.test(sel);
        var bare = sel.replace(/html\[data-theme="[\w-]+"\]\s*/g, '').replace(/,\s*$/, '');
        bare = bare.split(',').map(function (x) { return x.trim(); }).filter(function (x, i, a) { return x && a.indexOf(x) === i && x !== '#m2-pm'; }).join(', ');
        if (dark ? th && scopeOf(bare || ':root') === scope : !/data-theme/.test(sel) && scopeOf(sel) === scope) all.push({ file: f, line: i, value: dm[2].trim(), raw: raw });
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
var COLOUR_PROP = /^\s*(color|background(-color)?|border(-(top|right|bottom|left))?(-color)?|stroke|fill|accent-color|outline(-color)?)\s*:/;
function rawCounts() {   // how often each colour of the default look's light block is written as a number in a colour declaration
  var idx = index(), d = idx.filter(function (r) { return r.end === 'default'; })[0], out = {};
  if (!d) return out;
  var lk = look(d.look), hexes = {};
  names().forEach(function (n) { if (n.size) return; var v = (lk.values[n.scope] || {})[n.name]; if (v && /^#[0-9a-f]{3,8}$/i.test(v)) hexes[v.toLowerCase()] = 1; });
  Object.keys(hexes).forEach(function (h) { out[h] = 0; });
  ['_includes/atlas-app.html', '_includes/recipe.css'].forEach(function (f) {
    var t = fs.readFileSync(path.join(V, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    t.split(/[;{}]/).forEach(function (decl) {
      if (!COLOUR_PROP.test(decl)) return;
      Object.keys(hexes).forEach(function (h) { var m = decl.match(new RegExp(h + '(?![0-9a-f])', 'gi')); if (m) out[h] += m.length; });
    });
  });
  return out;
}
var RAW = path.join(L, 'raw-baseline.json');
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
  var resolve = function (v, vals, sc) {   // a page value that names another (var(--x)) read through the look's own values
    var m = /^var\((--[\w-]+)\)$/.exec(v || ''); if (!m) return v;
    return (vals[sc] || {})[m[1]] || (vals[':root'] || {})[m[1]] || v;
  };
  idx.forEach(function (r) {
    if (files.indexOf(r.look) < 0) return;
    var lk = look(r.look);
    [['', lk.values], ['dark ', lk.dark]].forEach(function (b) {
      Object.keys(b[1]).forEach(function (sc) {
        Object.keys(b[1][sc]).forEach(function (nm) {
          var n = key[sc + '|' + nm];
          if (!n) red.push(r.look + '.css sets ' + nm + ' under ' + b[0] + sc + ', not a line of names.tsv');
          else if (b[0] && n.size) red.push(r.look + '.css sets the size ' + nm + ' in its dark block: sizes are one for every theme');
        });
      });
    });
    if (r.end === 'default') {
      N.forEach(function (n) {
        var v = (lk.values[n.scope] || {})[n.name];
        if (n.byTheme) { if (v !== undefined || (lk.dark[n.scope] || {})[n.name] !== undefined) red.push('the default look ' + r.look + ' sets ' + n.name + ', which each theme decides (by theme in names.tsv)'); return; }
        if (v === undefined) { red.push('the default look ' + r.look + ' leaves out ' + n.name + ' under ' + n.scope); return; }
        var d = n.fallback === 'by window width' ? null : lastPlain(n.scope, n.name, false);   // a value set apart for wide windows (style.scss) is the browser test's to compare
        var want = d ? resolve(d.value, lk.values, n.scope) : /^#|^\d/.test(n.fallback) ? n.fallback : null;
        if (want && want.replace(/\s+/g, ' ') !== v.replace(/\s+/g, ' ')) red.push('the default look ' + r.look + ' gives ' + n.name + ' ' + v + ' under ' + n.scope + ', the page ' + want + (d ? ' (' + d.file + ':' + (d.line + 1) + ')' : ' (its fallback)'));
        if (n.size) return;
        var dd = lastPlain(n.scope, n.name, true), dv = (lk.dark[n.scope] || {})[n.name];
        if (dd && dv === undefined) red.push('the default look ' + r.look + ' has no dark value for ' + n.name + ' under ' + n.scope + ' (the dark themes set ' + dd.value + ')');
        else if (dd && !/^var\(/.test(dd.value) && dd.value !== dv) red.push('the default look ' + r.look + ' gives ' + n.name + ' ' + dv + ' on the dark themes, the page ' + dd.value + ' (' + dd.file + ':' + (dd.line + 1) + ')');
      });
    } else if (!/^\d{4}-\d\d-\d\d$/.test(r.end)) red.push('index.tsv: ' + r.look + ' has no end date (YYYY-MM-DD)');
    else if (r.end < today) warn.push('look ' + r.look + ' is past its end ' + r.end + ': adopt it (node tests/looks.js adopt ' + r.look + ') or remove it');
  });
  if (fs.existsSync(RAW) && defaults.length === 1) {
    var was = JSON.parse(fs.readFileSync(RAW, 'utf8')), now = rawCounts();
    Object.keys(now).forEach(function (h) {
      if (was[h] === undefined) return;
      if (now[h] > was[h]) red.push(h + ' written as a number in ' + (now[h] - was[h]) + ' more colour declaration(s) of the page (' + now[h] + ', was ' + was[h] + '): it has a role name in dev/looks/names.tsv, use var(--m2-...)');
      else if (now[h] < was[h]) warn.push(h + ' written as a number ' + now[h] + ' times, down from ' + was[h] + ': node tests/looks.js raw --write');
    });
  } else red.push('no dev/looks/raw-baseline.json: node tests/looks.js raw --write');
  red.forEach(function (l) { console.log('red: ' + l); });
  warn.forEach(function (l) { console.log('warn: ' + l); });
  if (!red.length) console.log('looks: ' + files.length + ' looks, ' + N.length + ' named values, whole' + (warn.length ? ', ' + warn.length + ' warning(s)' : ''));
  process.exit(red.length ? 1 : 0);
}
function diff(a, b) {
  var A = look(a), B = look(b), by = {};
  names().forEach(function (n) {
    [['', 'values'], [' (dark)', 'dark']].forEach(function (k) {
      var x = (A[k[1]][n.scope] || {})[n.name], y = (B[k[1]][n.scope] || {})[n.name];
      if (x !== y) (by[n.role] = by[n.role] || []).push('  ' + n.name + (n.scope === ':root' ? '' : ' in ' + n.scope) + k[0] + ': ' + (x || '(not set)') + ' -> ' + (y || '(not set)') + '   ' + n.what);
    });
  });
  var ks = Object.keys(by);
  if (!ks.length) console.log(a + ' and ' + b + ': the same values');
  ks.forEach(function (k) { console.log(k); by[k].forEach(function (l) { console.log(l); }); });
}
function editLines(edits, write) {
  Object.keys(edits).forEach(function (f) {
    var lines = fs.readFileSync(path.join(V, f), 'utf8').split('\n');
    edits[f].forEach(function (e) {
      var re = new RegExp('(' + e.name.replace(/-/g, '\\-') + '\\s*:\\s*)' + e.from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
      console.log(f + ':' + (e.line + 1) + '  ' + e.name + ': ' + e.from + ' -> ' + e.to);
      lines[e.line] = lines[e.line].replace(re, '$1' + e.to);
    });
    if (write) fs.writeFileSync(path.join(V, f), lines.join('\n'));
  });
}
function freshRow(what) {   // a change of the default look or widths changes what Fresh's catch-up copies: one row in its list
  var f = path.join(R, 'notes', 'fresh-checklist.tsv'), t = fs.readFileSync(f, 'utf8'), ids = t.match(/^C(\d{4})\t/gm) || [];
  var n = ids.reduce(function (m, x) { return Math.max(m, parseInt(x.slice(1), 10)); }, 0) + 1, id = 'C' + String(n).padStart(4, '0');
  fs.appendFileSync(f, (t.endsWith('\n') ? '' : '\n') + [id, new Date().toISOString().slice(0, 10), 'self', what, 'viewer/tests/looks.js', '', 'look', 'no', ''].join('\t') + '\n');
  return id;
}
function adopt(name, write) {
  var idx = index(), old = idx.filter(function (r) { return r.end === 'default'; })[0], lk = look(name), base = look(old.look), edits = {}, hand = [], changed = [];
  if (old.look === name) { console.log(name + ' is the default already'); return; }
  names().forEach(function (n) {
    [[false, 'values'], [true, 'dark']].forEach(function (k) {
      var v = (lk[k[1]][n.scope] || {})[n.name], was = (base[k[1]][n.scope] || {})[n.name];
      if (v === undefined || v === was) return;
      changed.push(n.name + (k[0] ? ' (dark)' : '') + ' ' + v);
      var d = n.fallback === 'by window width' || n.byTheme ? null : lastPlain(n.scope, n.name, k[0]);
      if (!d) { hand.push('  ' + (k[0] ? 'dark themes, ' : '') + n.scope + ' { ' + n.name + ': ' + v + '; }   (no plain definition to change: ' + (n.byTheme ? 'each theme decides it, through ' : 'its rules read it with a fallback, ') + (n.fallback || 'none') + ')'); return; }
      (edits[d.file] = edits[d.file] || []).push({ line: d.line, from: d.value, to: v, name: n.name });
    });
  });
  editLines(edits, write);
  if (hand.length) { console.log('by hand (no definition to change):'); hand.forEach(function (l) { console.log(l); }); }
  var end = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
  console.log('index.tsv: ' + name + ' default, ' + old.look + ' kept as a look until ' + end);
  if (write) {
    var t = fs.readFileSync(path.join(L, 'index.tsv'), 'utf8').split('\n').map(function (l) {
      var c = l.split('\t');
      if (c[0] === name) c[1] = 'default'; else if (c[0] === old.look) c[1] = end;
      return c.join('\t');
    }).join('\n');
    fs.writeFileSync(path.join(L, 'index.tsv'), t);
    var id = freshRow('The interface look ' + name + ' made the default in place of ' + old.look + ': ' + changed.join(', ') + '.');
    console.log('written, with Fresh\'s catch-up row ' + id + ' (notes/fresh-checklist.tsv). Commit it as:');
    console.log('  Look ' + name + ' made the default (Fresh catch-up ' + id + ': the default values changed)');
  }
}
function widths(lw, rw, write) {   // the panels' default widths: the list's LIST_W and its CSS fallbacks, the right panel's 266
  lw = Math.round(+lw); rw = Math.round(+rw);
  if (!(lw >= 160 && lw <= 600) || !(rw >= 200 && rw <= 480)) { console.log('left 160 to 600, right 200 to 480'); process.exit(1); }
  var f = '_includes/atlas-app.html', t = fs.readFileSync(path.join(V, f), 'utf8'), n = 0;
  var L0 = +(t.match(/LIST_W = (\d+)/) || [])[1], R0 = +(t.match(/var\(--m2-info-w, (\d+)px\)/) || [])[1];
  var rep = function (re, to) { t = t.replace(re, function () { n++; return to.apply(null, arguments); }); };
  rep(/LIST_W = \d+/g, function () { return 'LIST_W = ' + lw; });
  rep(/var\(--m2-list-w, \d+px\)/g, function () { return 'var(--m2-list-w, ' + lw + 'px)'; });
  rep(/(typeof listW === 'number' \? listW : )\d+/g, function (m, a) { return a + lw; });
  rep(/var\(--m2-info-w, \d+px\)/g, function () { return 'var(--m2-info-w, ' + rw + 'px)'; });
  rep(new RegExp("(getPropertyValue\\('--m2-info-w'\\)\\)( \\|\\| parseFloat\\(getComputedStyle\\(info\\)\\.width\\))? \\|\\| )" + R0, 'g'), function (m, a) { return a + rw; });
  rep(/(infoW: )\d+/g, function (m, a) { return a + rw; });
  rep(/(iv === null \? )\d+/g, function (m, a) { return a + rw; });   // a kept width moved to atlas-info-width
  rep(/(grid\.clientWidth - LIST_W - )\d+/g, function (m, a) { return a + rw; });   // the About window's centring
  console.log(f + ': left ' + L0 + ' -> ' + lw + ', right ' + R0 + ' -> ' + rw + ', ' + n + ' places');
  if (write) {
    fs.writeFileSync(path.join(V, f), t);
    var id = freshRow('The panels\' default widths: the list ' + L0 + ' -> ' + lw + ' px, the right panel (properties, Edit, Settings) ' + R0 + ' -> ' + rw + ' px; a width dragged by hand and kept in the browser still wins.');
    console.log('written, with Fresh\'s catch-up row ' + id + '. Commit it as:');
    console.log('  Panels\' default widths ' + lw + ' and ' + rw + ' px (Fresh catch-up ' + id + ')');
  }
}
function themesApply(list, args) {   // the marks and the order asked for, on a copy of the page's list; what changed, said
  list = list.map(function (x) { return x.slice(); });
  var said = [];
  args.forEach(function (a) {
    var ord = /^order=([\w,-]+)$/.exec(a);
    if (ord) {
      var ks = ord[1].split(',').filter(Boolean), by = {}, out = [];
      list.forEach(function (x) { by[x[0]] = x; });
      ks.forEach(function (k) { if (!by[k]) throw new Error('no theme ' + k + ' (' + list.map(function (x) { return x[0]; }).join(', ') + ')'); if (out.indexOf(by[k]) < 0) out.push(by[k]); });
      list.forEach(function (x) { if (out.indexOf(x) < 0) out.push(x); });
      var was = list.map(function (x) { return x[1]; }).join(', '), now = out.map(function (x) { return x[1]; }).join(', ');
      if (was !== now) said.push('order ' + was + ' -> ' + now);
      list = out; return;
    }
    var kv = /^([\w-]+)=(on|off)$/.exec(a); if (!kv) throw new Error('give <key>=on, <key>=off or order=<key>,<key>,...: ' + a);
    var e = list.filter(function (x) { return x[0] === kv[1]; })[0]; if (!e) throw new Error('no theme ' + kv[1] + ' (' + list.map(function (x) { return x[0]; }).join(', ') + ')');
    var was = e[2] === 'off' ? 'off' : 'on';
    if (kv[2] === 'off') e[2] = 'off'; else e.length = 2;
    said.push(e[1] + ' ' + was + ' -> ' + kv[2]);
  });
  return { list: list, said: said };
}
function themesText(list) { return '[' + list.map(function (x) { return '[' + x.map(function (v) { return "'" + v.replace(/'/g, "\\'") + "'"; }).join(', ') + ']'; }).join(', ') + ']'; }
function themes(args, write) {   // the page's window.m2Themes: a theme marked 'off' is not offered in Settings; its order is Settings' order
  var f = '_includes/atlas-app.html', t = fs.readFileSync(path.join(V, f), 'utf8'), m = t.match(/window\.m2Themes = (\[.*\]);/);
  if (!m) { console.log(f + ': no window.m2Themes list'); process.exit(1); }
  var r;
  try { r = themesApply(JSON.parse(m[1].replace(/'/g, '"')), args); } catch (e) { console.log(e.message); process.exit(1); }
  var said = r.said.length ? r.said : ['nothing changed'];
  console.log(f + ': ' + said.join(', '));
  if (write && r.said.length) {
    fs.writeFileSync(path.join(V, f), t.replace(m[0], function () { return 'window.m2Themes = ' + themesText(r.list) + ';'; }));
    var id = freshRow('Themes in Settings: ' + said.join(', ') + '.');
    console.log('written, with Fresh\'s catch-up row ' + id + '. Commit it as:');
    console.log('  Themes in Settings: ' + said.join(', ') + ' (Fresh catch-up ' + id + ')');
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
else if (a[0] === 'widths') widths(a[1], a[2], a.indexOf('--write') > 0);
else if (a[0] === 'themes') themes(a.slice(1).filter(function (x) { return x !== '--write'; }), a.indexOf('--write') > 0);
else if (a[0] === 'raw') { var c = rawCounts(); console.log(JSON.stringify(c)); if (a.indexOf('--write') > 0) fs.writeFileSync(RAW, JSON.stringify(c, null, 1) + '\n'); }
else check();
module.exports = { parse: parse, scopeOf: scopeOf, names: names, themesApply: themesApply, themesText: themesText };
