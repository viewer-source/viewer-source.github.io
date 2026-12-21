// The editor's test files, read from their catalogue: every row (small, group, outside, large) checked against the
// folder that holds the files, and the counts printed by kind, format, state and the part that runs it (windowless or
// browser). Only names and counts are printed, never a file's content. The two parts that read and draw the files
// come next; this frame checks the catalogue itself:
//   - every row has as many fields as the header;
//   - every tag in behaviour and unsupported is defined in tags.tsv;
//   - every row's file is found (small: <folder>/<name>.<ext>; group: <name>.<ext> in the groups folder; outside and large: by
//     its name anywhere under its folder, as the collection's build finds them, so outside/libsbgn/validation holds
//     validation/pd/ and validation/af/), counted as present or not yet made; a name found twice under its folder is
//     an error, and with --complete so is every row whose file is not there yet (the check once a folder is filled).
//   node tests/test-files/run.js <the test files' folder> [--complete] [--json=<out>]
var fs = require('fs'), path = require('path');
var args = process.argv.slice(2), root = args.find(function (a) { return !a.startsWith('--'); });
var complete = args.indexOf('--complete') >= 0;
var jsonOut = (args.find(function (a) { return a.startsWith('--json='); }) || '').slice(7);
if (!root) { console.log('usage: node tests/test-files/run.js <the test files\' folder> [--complete] [--json=<out>]'); process.exit(2); }
root = path.resolve(root);

function tsv(name) {
  var p = path.join(root, name);
  if (!fs.existsSync(p)) { console.log('missing: ' + name); process.exit(1); }
  var lines = fs.readFileSync(p, 'utf8').replace(/\r/g, '').split('\n').filter(function (l) { return l !== ''; });
  var head = lines.shift().split('\t');
  return { head: head, rows: lines.map(function (l, i) { var f = l.split('\t'), r = { _line: i + 2, _n: f.length }; head.forEach(function (h, j) { r[h] = f[j] === undefined ? '' : f[j]; }); return r; }) };
}

var cat = tsv('catalogue.tsv'), tags = tsv('tags.tsv'), cov = tsv('coverage.tsv');
var errors = [];
var defined = {};
tags.rows.forEach(function (t) { defined[t.tag] = t.type; });

// the files under the folder, by folder and by name with and without extension
var byPath = {}, stems = {}, byName = {};
(function walk(d) {
  fs.readdirSync(d, { withFileTypes: true }).forEach(function (e) {
    var p = path.join(d, e.name);
    if (e.isDirectory()) return walk(p);
    var rel = path.relative(root, p).split(path.sep).join('/');
    byPath[rel] = true;
    var dir = path.posix.dirname(rel), base = e.name;
    (byName[base] = byName[base] || []).push(rel);
    if (/\.expected\.[a-z]+$/i.test(base) || /\.frames\.json$/i.test(base)) return;
    var stem = (dir === '.' ? '' : dir + '/') + base.replace(/\.[^.]+$/, '');
    stems[stem] = true;
  });
})(root);

var where = {};   // row -> the file found for it
function found(r) {
  if (r.kind === 'outside' || r.kind === 'large') {
    var hits = (byName[r.name] || []).filter(function (p) { return p.indexOf(r.folder + '/') === 0; });
    if (hits.length > 1) errors.push('line ' + r._line + ': ' + r.name + ' found ' + hits.length + ' times under ' + r.folder);
    if (hits.length) where[hits[0]] = true;
    return hits.length > 0;
  }
  var stem = r.folder + '/' + r.name;
  if (stems[stem]) where[stem] = true;
  return !!stems[stem];
}

function count(map, key) { map[key] = (map[key] || 0) + 1; }
var by = { kind: {}, format: {}, state: {}, present: {}, missing: {}, part: {}, when: {}, folder: {} };
cat.rows.forEach(function (r) {
  if (r._n !== cat.head.length) errors.push('line ' + r._line + ' (' + r.name + '): ' + r._n + ' fields, the header has ' + cat.head.length);
  (r.behaviour + ', ' + r.unsupported).split(',').map(function (s) { return s.trim(); }).filter(Boolean).forEach(function (t) {
    if (!defined[t]) errors.push('line ' + r._line + ' (' + r.name + '): tag "' + t + '" not in tags.tsv');
  });
  count(by.kind, r.kind); count(by.format, r.kind + ' ' + (r.format || '-')); count(by.state, r.state || '-');
  count(by.folder, r.folder);
  var has = found(r);
  count(has ? by.present : by.missing, r.kind);
  if (!has && complete) errors.push('line ' + r._line + ': ' + r.folder + '/' + r.name + ' not there');
  if (/windowless:/.test(r.runs)) count(by.part, 'windowless');
  if (/browser:/.test(r.runs)) count(by.part, 'browser');
  count(by.when, /^everyday/.test(r.when) ? 'everyday' : 'end of a block');
});
// files under the folder that no row names (the catalogue's own files, pictures a file links, SOURCE.md and the
// owner rounds' files apart)
var unlisted = Object.keys(byPath).filter(function (p) {
  if (p.indexOf('/') < 0 || /^ours\/[^/]+\/glyphs\//.test(p) || /\/SOURCE\.md$/.test(p) || /^owner-rounds\//.test(p)) return false;
  if (/\.expected\.[a-z]+$/i.test(p) || /\.frames\.json$/i.test(p)) return false;
  return !where[p] && !where[p.replace(/\.[^.]+$/, '')];
});
var uncovered = cov.rows.filter(function (r) { return !r.files; }).length;

function show(title, map) {
  console.log(title + ': ' + Object.keys(map).sort().map(function (k) { return k + ' ' + map[k]; }).join(', '));
}
console.log('catalogue: ' + cat.rows.length + ' rows, tags: ' + tags.rows.length + ', coverage: ' + cov.rows.length + ' rows (' + uncovered + ' with no file)');
show('by kind', by.kind);
show('present', by.present);
show('not yet made', by.missing);
show('by state', by.state);
show('runs', by.part);
show('when', by.when);
show('by format', by.format);
console.log('folders: ' + Object.keys(by.folder).length);
if (unlisted.length) console.log('files with no row: ' + unlisted.length + ' (' + unlisted.slice(0, 5).join(', ') + (unlisted.length > 5 ? ', ...' : '') + ')');
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify({ rows: cat.rows.length, tags: tags.rows.length, coverage: cov.rows.length, uncovered: uncovered, by: by, unlisted: unlisted, errors: errors }, null, 1));
if (errors.length) { console.log('errors: ' + errors.length); errors.slice(0, 20).forEach(function (e) { console.log('  ' + e); }); process.exit(1); }
console.log('ok');
