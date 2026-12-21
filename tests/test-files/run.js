// The editor's test files, read from their catalogue: every row (small, concept, card, outside, large) checked against the
// folder that holds the files, and the counts printed by kind, format, state and the part that runs it (windowless or
// browser). Only names and counts are printed, never a file's content. The two parts that read and draw the files
// come next; this frame checks the catalogue itself:
//   - every row has as many fields as the header;
//   - every tag in behaviour and unsupported is defined in tags.tsv;
//   - every row's file is found (small, concept and card: <folder>/<name>.<ext>; outside and large: by
//     its name anywhere under its folder, as the collection's build finds them, so corpus/libsbgn/validation holds
//     validation/pd/ and validation/af/), counted as present or not yet made; a name found twice under its folder is
//     an error, and with --complete so is every row whose file is not there yet (the check once a folder is filled), a
//     row whose state says left out (a licence that grants no copy, a copy of another file, a file written by the editor itself) apart;
//   - the feature check (phase B step 6): every feature and annotation row of coverage.tsv with no file listed, or
//     none of its files there, is shown in every run (--without=<name>,... takes files out on purpose, to see the
//     check catch it);
//   - with --draw, the windowless part (draw.js): every file there opened and drawn by the build's renderers, its
//     result per format passed, unsupported or red; a red row not in tests/known-red.tsv (as test-files/<name>) fails
//     the run. --folder=<prefix> keeps the rows of folders starting so; the large maps only with --large;
//   - with --draw, the concept files and cards too (groups.js): every frame of each drawn as its small file is, moved;
//     a frame drawn otherwise is red (known: test-files/<folder>/<name> in known-red.tsv).
//   - with --draw --edits, the edit actions too (edits.js): on every SBGN-ML, CellDesigner and GraphML file drawn (not a
//     refused row; the corpus only with --large, as its large maps take about 3 minutes), a node moved, renamed and deleted with the editor's engines, each saved and read back, and undo saved
//     byte for byte; a red not in known-red.tsv (as test-files/<name>:edits) fails the run.
//   node tests/test-files/run.js <the test files' folder> [--complete] [--draw] [--edits] [--large] [--folder=<prefix>]
//        [--without=<name>,...] [--json=<out>]
var fs = require('fs'), path = require('path');
var args = process.argv.slice(2), root = args.find(function (a) { return !a.startsWith('--'); });
var complete = args.indexOf('--complete') >= 0, drawing = args.indexOf('--draw') >= 0, large = args.indexOf('--large') >= 0, editing = args.indexOf('--edits') >= 0;
function opt(n) { return (args.find(function (a) { return a.startsWith('--' + n + '='); }) || '').slice(n.length + 3); }
var jsonOut = opt('json'), only = opt('folder'), without = opt('without').split(',').filter(Boolean);
if (!root) { console.log('usage: node tests/test-files/run.js <the test files\' folder> [--complete] [--draw] [--large] [--folder=<prefix>] [--without=<name>,...] [--json=<out>]'); process.exit(2); }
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

var where = {};   // a file found for a row -> true
var fileOf = {};  // a stem -> its file, the expected results and frames apart
var CONCEPT_DIRS = /^(sbgn-pd|sbgn-af|sbgn-er|celldesigner|graphml|sbml)\//;
function picture(p) { return CONCEPT_DIRS.test(p) && /\.(svg|message\.txt)$/i.test(p); }   // a concept file's picture beside it (pictures.js)
Object.keys(byPath).forEach(function (p) { if (!/\.expected\.[a-z]+$/i.test(p) && !/\.frames\.json$/i.test(p) && !picture(p)) (fileOf[p.replace(/\.[^./]+$/, '')] = fileOf[p.replace(/\.[^./]+$/, '')] || []).push(p); });
function found(r) {   // the row's file (its path under the folder), or null
  var out = without.indexOf(r.name) >= 0;   // taken out on purpose: its file still has its row
  if (r.kind === 'outside' || r.kind === 'large') {
    var hits = (byName[r.name] || []).filter(function (p) { return p.indexOf(r.folder + '/') === 0; });
    if (hits.length > 1) errors.push('line ' + r._line + ': ' + r.name + ' found ' + hits.length + ' times under ' + r.folder);
    if (hits.length) where[hits[0]] = true;
    return out ? null : hits[0] || null;
  }
  var stem = r.folder + '/' + r.name;
  if (!stems[stem]) return null;
  where[stem] = true;
  if (out) return null;
  return (fileOf[stem] || []).sort()[0] || null;   // a small file kept in two forms (open-not-xml .sbgn and .xml): the first
}
var leftOut = function (r) { return /^left out/.test(r.state); };

function count(map, key) { map[key] = (map[key] || 0) + 1; }
var by = { kind: {}, format: {}, state: {}, present: {}, missing: {}, left: {}, part: {}, when: {}, folder: {} };
var rows = cat.rows.filter(function (r) { return !only || r.folder.indexOf(only) === 0; }), present = {}, toDraw = [];
cat.rows.forEach(function (r) { if (found(r)) present[r.name] = true; });   // the feature check reads every row, whatever --folder keeps
without.filter(function (w) { return !cat.rows.some(function (r) { return r.name === w; }); }).forEach(function (w) { errors.push('--without: no row named ' + w); });
rows.forEach(function (r) {
  if (r._n !== cat.head.length) errors.push('line ' + r._line + ' (' + r.name + '): ' + r._n + ' fields, the header has ' + cat.head.length);
  (r.behaviour + ', ' + r.unsupported).split(',').map(function (s) { return s.trim(); }).filter(Boolean).forEach(function (t) {
    if (!defined[t]) errors.push('line ' + r._line + ' (' + r.name + '): tag "' + t + '" not in tags.tsv');
  });
  count(by.kind, r.kind); count(by.format, r.kind + ' ' + (r.format || '-')); count(by.state, r.state || '-');
  count(by.folder, r.folder);
  var has = found(r);
  count(has ? by.present : leftOut(r) ? by.left : by.missing, r.kind);
  if (has) { if (large || r.kind !== 'large') toDraw.push(Object.assign({}, r, { file: has }, r.kind === 'concept' || r.kind === 'card' ? { name: r.folder + '/' + r.name } : {})); }
  if (!has && !leftOut(r) && complete) errors.push('line ' + r._line + ': ' + r.folder + '/' + r.name + ' not there');
  if (/windowless:/.test(r.runs)) count(by.part, 'windowless');
  if (/browser:/.test(r.runs)) count(by.part, 'browser');
  count(by.when, /^everyday/.test(r.when) ? 'everyday' : 'end of a block');
});
// the concept files and cards (phase B, C2 and C3): each frames file's own file and the variants copied beside it, each
// with its picture (<stem>.svg or <stem>.message.txt); the small rows each holds
var held = {}, heldFiles = [], noPicture = [];
['sbgn-pd', 'sbgn-af', 'sbgn-er', 'celldesigner', 'graphml', 'sbml'].forEach(function (f) {
  var d = path.join(root, f);
  if (!fs.existsSync(d)) return;
  fs.readdirSync(d).filter(function (x) { return /\.frames\.json$/.test(x); }).forEach(function (x) {
    var fr = JSON.parse(fs.readFileSync(path.join(d, x), 'utf8')), ext = { CellDesigner: '.xml', SBML: '.xml', GraphML: '.graphml' }[fr.format] || '.sbgn';
    var own = fr.frames.length && byPath[fr.group + ext] ? [fr.group + ext] : [];
    (fr.alone || []).forEach(function (a) { (a.files || []).forEach(function (q) { own.push(q); }); });
    own.forEach(function (q) { where[q] = true; heldFiles.push(q); });
    if (!fr.card) fr.frames.concat(fr.alone || []).forEach(function (v) { held[v.name] = fr.group; });
  });
});
var stemsSeen = {};
heldFiles.forEach(function (q) {
  var st = q.replace(/\.[^./]+$/, '');
  if (stemsSeen[st]) return; stemsSeen[st] = 1;
  if (!byPath[st + '.svg'] && !byPath[st + '.message.txt']) noPicture.push(q);
});
if (noPicture.length) errors.push(noPicture.length + ' concept files with no picture beside them (' + noPicture.slice(0, 3).join(', ') + '): node scripts/test_files/pictures.js');

// files under the folder that no row names (the catalogue's own files, pictures a file links, SOURCE.md and the
// owner rounds' files apart)
var unlisted = Object.keys(byPath).filter(function (p) {
  if (p.indexOf('/') < 0 || (only && p.indexOf(only) !== 0) || /^ours\/[^/]+\/glyphs\//.test(p) || /\/SOURCE\.md$/.test(p) || /^owner-rounds\//.test(p)) return false;
  if (/^libsbgn\/[^/]+\/[^/]+\.(png|gml)$/.test(p)) return false;   // libsbgn's picture and yEd copy beside each of its test files
  if (/\.expected\.[a-z]+$/i.test(p) || /\.frames\.json$/i.test(p) || picture(p) || /^[^/]+\/glyphs\//.test(p)) return false;
  return !where[p] && !where[p.replace(/\.[^.]+$/, '')];
});
// the feature check: a feature or annotation row with no file listed, or none of its files there
var noFile = cov.rows.filter(function (r) { return !r.files; }), notThere = cov.rows.filter(function (r) {
  return r.files && !r.files.split(',').some(function (f) { return present[f.trim()]; });
});
var uncovered = noFile.length;
// the Inventory held by concept files: a row whose small rows a concept file holds, or (an action on the element files
// of its formats) a format folder holding any concept file
var FMTS = [['SBGN-ML AF', 'sbgn-af'], ['SBGN-ML ER', 'sbgn-er'], ['SBGN-ML PD', 'sbgn-pd'], ['SBGN-ML', 'sbgn-pd'], ['CellDesigner', 'celldesigner'], ['GraphML', 'graphml'], ['SBML', 'sbml'], ['AF', 'sbgn-af'], ['PD', 'sbgn-pd']];
var withFile = {};
Object.keys(held).forEach(function (n) { withFile[held[n].split('/')[0]] = true; });
var inConcept = cov.rows.filter(function (r) {
  if (/^element files: /.test(r.files)) {
    var w = r.files.slice(15), want = {};
    FMTS.forEach(function (f) { if (new RegExp('(^|[^\\w-])' + f[0] + '(?![\\w-])').test(w)) { want[f[1]] = true; w = w.split(f[0]).join(' '); } });
    var ks = Object.keys(want);
    return ks.length ? ks.every(function (k) { return withFile[k]; }) : Object.keys(withFile).length > 0;
  }
  return r.files.split(',').some(function (f) { return held[f.trim()]; });
});

function show(title, map) {
  console.log(title + ': ' + Object.keys(map).sort().map(function (k) { return k + ' ' + map[k]; }).join(', '));
}
console.log('catalogue: ' + cat.rows.length + ' rows, tags: ' + tags.rows.length + ', coverage: ' + cov.rows.length + ' rows (' + uncovered + ' with no file)');
show('by kind', by.kind);
show('present', by.present);
show('not yet made', by.missing);
show('left out (their state says why)', by.left);
show('by state', by.state);
show('runs', by.part);
show('when', by.when);
show('by format', by.format);
console.log('folders: ' + Object.keys(by.folder).length);
console.log('features with no file listed: ' + noFile.length + (noFile.length ? ' (' + noFile.map(function (r) { return r.row; }).join(', ') + ')' : ''));
console.log('features with none of their files there yet: ' + notThere.length + (notThere.length && notThere.length <= 12 ? ' (' + notThere.map(function (r) { return r.row; }).join(', ') + ')' : ''));
if (without.length) notThere.filter(function (r) { return without.some(function (w) { return r.files.split(',').map(function (f) { return f.trim(); }).indexOf(w) >= 0; }); })
  .forEach(function (r) { console.log('  taken out on purpose, now with no file there: ' + r.row + ' (' + r.name + ')'); });
if (Object.keys(held).length) console.log('Inventory rows held by a concept file: ' + inConcept.length + ' of ' + cov.rows.length + ' (the rest, by what they wait on: the book\'s page Concept files); concept files ' + heldFiles.length + ', each with its picture');
if (unlisted.length) console.log('files with no row: ' + unlisted.length + ' (' + unlisted.slice(0, 5).join(', ') + (unlisted.length > 5 ? ', ...' : '') + ')');
function finish(drawn) {
  if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify({ rows: cat.rows.length, tags: tags.rows.length, coverage: cov.rows.length, uncovered: uncovered,
    notThere: notThere.map(function (r) { return r.row; }), by: by, unlisted: unlisted, drawn: drawn || null, errors: errors }, null, 1));
  if (errors.length) { console.log('errors: ' + errors.length); errors.slice(0, 20).forEach(function (e) { console.log('  ' + e); }); process.exit(1); }
  process.exitCode = 0;
  console.log('ok');
}
if (!drawing) finish();
else {
  // the reds known (tests/known-red.tsv, test column test-files/<name>), so a known red is said and does not fail the run
  var known = {};
  var kr = path.join(__dirname, '..', 'known-red.tsv');
  if (fs.existsSync(kr)) fs.readFileSync(kr, 'utf8').split('\n').forEach(function (l) { var f = l.split('\t'); if (/^test-files\//.test(f[0])) known[f[0].slice(11)] = f[3] || ''; });
  var t0 = Date.now();
  process.exitCode = 1;   // until finish(): a run that stops on the way never passes
  require('./draw.js')(toDraw, root).then(function (d) {
    console.log('drawn without a window: ' + toDraw.length + ' files in ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
    Object.keys(d.by).sort().forEach(function (f) { var b = d.by[f]; console.log('  ' + f + ': passed ' + b.passed + ', unsupported ' + b.unsupported + ', red ' + b.red); });
    console.log('unsupported tags (counted apart, never red): ' + Object.keys(d.unsupportedTags).sort().map(function (k) { return k + ' ' + d.unsupportedTags[k]; }).join(', '));
    d.rows.filter(function (x) { return x.result === 'red'; }).forEach(function (x) {
      if (Object.prototype.hasOwnProperty.call(known, x.name)) console.log('  red, known: ' + x.name + ': ' + x.why);
      else { console.log('  red: ' + x.name + ' (' + x.kind + ' ' + x.format + '): ' + x.why); errors.push('red: ' + x.name); }
    });
    var keep = only ? rows.filter(function (r) { return (r.kind === 'concept' || r.kind === 'card') && found(r); }).map(function (r) { return r.folder + '/' + r.name; }) : null;
    var t1 = Date.now();
    return require('./groups.js')(root, keep).then(function (gs) {
      var fr = 0, ok = 0, alone = 0;
      gs.forEach(function (g) {
        fr += g.frames; ok += g.passed; alone += g.alone;
        var bad = (g.error ? [{ name: '(the file)', why: g.error }] : []).concat(g.red);
        bad.forEach(function (x) {
          if (Object.prototype.hasOwnProperty.call(known, g.group)) console.log('  red, known: ' + g.group + ' ' + x.name + ': ' + x.why);
          else { console.log('  red: group ' + g.group + ', frame ' + x.name + ': ' + x.why); errors.push('red: ' + g.group + ' ' + x.name); }
        });
      });
      console.log('group files: ' + gs.length + ' in ' + ((Date.now() - t1) / 1000).toFixed(1) + ' s, frames ' + fr + ', drawn as their small files ' + ok + ', small files left alone ' + alone);
      d.groups = gs;
      if (!editing) return finish(d);
      var t2 = Date.now(), ed = require('./edits.js')(toDraw.filter(function (r) { return (large || !/^corpus(\/|$)/.test(r.folder)) && (r.behaviour || '').split(',').map(function (x) { return x.trim(); }).indexOf('refused') < 0; }).map(function (r) { return path.join(root, r.file); })), nameOf = {};
      toDraw.forEach(function (r) { nameOf[path.join(root, r.file)] = r.name; });
      console.log('edit actions without a window: ' + ((Date.now() - t2) / 1000).toFixed(1) + ' s; files with nothing to act on ' + ed.skipped.none + ', not read ' + ed.skipped.unread + ', not a format edited ' + ed.skipped.other);
      Object.keys(ed.by).sort().forEach(function (k) { console.log('  ' + k + ': ' + Object.keys(ed.by[k]).map(function (a) { return a + ' ' + ed.by[k][a][0] + ' passed, ' + ed.by[k][a][1] + ' red'; }).join('; ')); });
      ed.red.forEach(function (x) {
        var n = nameOf[x.file] + ':edits';
        if (Object.prototype.hasOwnProperty.call(known, n)) console.log('  red, known: ' + n + ' ' + x.action + ': ' + x.why);
        else { console.log('  red: ' + n + ' ' + x.action + ': ' + x.why); errors.push('red: ' + n + ' ' + x.action); }
      });
      d.edits = ed;
      finish(d);
    });
  });
}
