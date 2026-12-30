// The name tables whole and cut in pieces give the same answers (renderers/annotation/pieces.js, tools/annotation/split.js;
// book viewer/smart-opening-3, piece 10: a name looked for in the wrong piece would be missed). On the gate's maps (the
// data repository's public CellDesigner maps, tests/annotate-gate.js), the editor's own runs (editor/src/annotate.js run,
// bundled here as the worker carries it) are made on the whole tables and on their pieces, and compared as JSON:
//   Annotate on the whole map as the curator wrote it, and with every identifier removed;
//   Find on each item: its label, its label's first three letters, its label with a letter added (nothing found: the
//   typed search's "starting with"), and on each process.
// Also counted: the pieces each run fetched and their bytes, and no run read a whole part of a table (a proxy's ownKeys).
//   node tests/annotate-pieces.js --data=<the site's data clone> [--tables=<folder of the whole tables>] [--quiet]
//     [--part=<i>/<n>: every n-th map from the i-th, to run in n processes] [--map=<part of a map's name>] [--label=<the start of items' labels>: Find on those alone]
// --tables: by default the data clone's annotation/; the pieces are written into a temporary folder by split.js.
'use strict';
var fs = require('fs'), path = require('path'), zlib = require('zlib'), os = require('os');
var here = path.join(__dirname, '..'), root = path.join(here, '..');
var T = require(path.join(here, 'renderers/annotation/tables.js')), P = require(path.join(here, 'renderers/annotation/pieces.js'));
var R = require(path.join(root, 'tools/annotation/cdmaps.js')), B = require(path.join(root, 'tools/annotation/tables.js')), S = require(path.join(root, 'tools/annotation/split.js'));
var opt = {}; process.argv.slice(2).forEach(function (a) { var m = /^--(\w+)(?:=(.*))?$/.exec(a); if (m) opt[m[1]] = m[2] == null ? true : m[2]; });
if (!opt.data) { console.error('usage: node tests/annotate-pieces.js --data=<data clone> [--tables=<folder>]'); process.exit(2); }
var from = opt.tables || path.join(opt.data, 'annotation');
var esbuild = require(require.resolve('esbuild', { paths: [here] }));
var code = esbuild.buildSync({ stdin: { contents: "export { run, headsOf } from './editor/src/annotate.js';", resolveDir: here }, bundle: true, format: 'cjs', write: false, logLevel: 'silent' }).outputFiles[0].text;
var mod = { exports: {} }; new Function('module', 'exports', 'require', code)(mod, mod.exports, require);
var A = mod.exports;

var tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pieces-'));
fs.readdirSync(from).forEach(function (f) { if (/\.(gz|json|tsv)$/.test(f) && f !== 'pieces.json') fs.copyFileSync(path.join(from, f), path.join(tmp, f)); });
var head = S.main([tmp]);
var about = JSON.parse(fs.readFileSync(path.join(tmp, 'tables.json'), 'utf8')).tables;
var cache = {}, sizes = {};
function read(f) { if (cache[f] != null) return cache[f]; var b = fs.readFileSync(path.join(tmp, f)); sizes[f] = b.length; return (cache[f] = /\.gz$/.test(f) ? zlib.gunzipSync(b).toString('utf8') : b.toString('utf8')); }
var texts = {}; T.NAMES.forEach(function (n) { if (about[n] && about[n].file) texts[n] = read(about[n].file); });
var learned = texts.learned || ''; delete texts.learned;
var ix = T.index(texts);

var wide = [], bad = 0, quiet = opt.quiet, n = 0, stats = [];
function ok(what, v, more) { if (!v) bad++; if (!v || !quiet) console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); }
// a run on fresh pieces (nothing in memory): its answer, the pieces fetched, their bytes, a whole part read
function cut(op, args) {
  var bytes = 0, L = P.lazy(head, function (f) { var t = read(f); bytes += sizes[f]; return Promise.resolve(t); });
  if (head.tables.learned) L.preload('learned', learned);
  return L.until(function (I) { return A.run(op, I, learned, args); }).then(function (out) { if (L.wide) wide.push(op + ' ' + JSON.stringify(args.text != null ? args.text : args.pid || '')); return { out: out, pieces: L.done, bytes: bytes }; });
}
var files = B.publicMaps(path.join(opt.data, 'maps')).filter(function (f, i) { if (!opt.part) return true; var q = opt.part.split('/'); return i % +q[1] === +q[0]; }), maps = files.map(function (f) { return { name: f.replace(/\.xml$/, ''), R: R.read(fs.readFileSync(path.join(opt.data, 'maps', f), 'utf8')) }; });
(async function () {
  for (var m of maps) {
    if (opt.map && m.name.indexOf(opt.map) < 0) continue;
    var tm = Date.now(), n0 = n;
    var items = m.R.items, procs = m.R.procs || [], bare = items.map(function (it) { return Object.assign({}, it, { keys: [] }); });
    for (var [ctx, its] of opt.label ? [] : [['as written', items], ['no identifiers', bare]]) {
      var args = { items: its, all: its, procs: procs, ids: null }, w = JSON.stringify(A.run('annotate', ix, learned, args)), c = await cut('annotate', args);
      n++; ok(m.name + ', Annotate, ' + ctx, w === JSON.stringify(c.out), 'whole ' + w.slice(0, 300) + ' | pieces ' + JSON.stringify(c.out).slice(0, 300));
      stats.push(['annotate', m.name, ctx, c.pieces, c.bytes]);
    }
    for (var it of items) {
      if (!it.label || opt.label && it.label.indexOf(opt.label) !== 0) continue;
      for (var text of ['', it.label.slice(0, 3), it.label + 'q']) {
        var fa = { items: items, id: it.id, text: text, procs: procs, twins: false }, fw = JSON.stringify(A.run('find', ix, learned, fa)), fc = await cut('find', fa);
        n++; if (fw !== JSON.stringify(fc.out) || !quiet) ok(m.name + ', Find ' + JSON.stringify(text || it.label), fw === JSON.stringify(fc.out), 'whole ' + fw.slice(0, opt.label ? 1e6 : 300) + ' | pieces ' + JSON.stringify(fc.out).slice(0, opt.label ? 1e6 : 300));
        if (!text) stats.push(['find', m.name, it.label, fc.pieces, fc.bytes]);
      }
    }
    for (var p of opt.label ? [] : procs) {
      var pa = { procs: procs, pid: p.id, items: items, have: [] }, pw = JSON.stringify(A.run('proc', ix, learned, pa)), pc = await cut('proc', pa);
      n++; if (pw !== JSON.stringify(pc.out) || !quiet) ok(m.name + ', Find on process ' + p.id, pw === JSON.stringify(pc.out), 'whole ' + pw.slice(0, 300) + ' | pieces ' + JSON.stringify(pc.out).slice(0, 300));
    }
    console.log('  ' + m.name + ': ' + (n - n0) + ' runs, ' + Math.round((Date.now() - tm) / 1000) + ' s');
  }
  var an = stats.filter(function (s) { return s[0] === 'annotate'; }), fd = stats.filter(function (s) { return s[0] === 'find'; });
  var med = function (l, i) { var v = l.map(function (s) { return s[i]; }).sort(function (a, b) { return a - b; }); return v[Math.floor(v.length / 2)]; };
  console.log(maps.length + ' maps, ' + n + ' runs compared; pieces ' + head.version);
  console.log('Annotate: pieces median ' + med(an, 3) + ', max ' + Math.max.apply(null, an.map(function (s) { return s[3]; })) + '; KB median ' + Math.round(med(an, 4) / 1024) + ', max ' + Math.round(Math.max.apply(null, an.map(function (s) { return s[4]; })) / 1024));
  console.log('Find (the label): pieces median ' + med(fd, 3) + ', max ' + Math.max.apply(null, fd.map(function (s) { return s[3]; })) + '; KB median ' + Math.round(med(fd, 4) / 1024) + ', max ' + Math.round(Math.max.apply(null, fd.map(function (s) { return s[4]; })) / 1024));
  if (opt.json) fs.writeFileSync(opt.json, JSON.stringify(stats));
  fs.rmSync(tmp, { recursive: true, force: true });
  ok('no run read a whole part of a table', !wide.length, wide.length + ' runs: ' + wide.slice(0, 10).join(', '));
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e.stack || e); process.exit(1); });
