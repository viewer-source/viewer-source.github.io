// The sample name tables (tests/annotate/tables/) as the site serves the real ones in pieces (tools/annotation/split.js,
// book viewer/smart-opening-3, piece 10): each table gzipped into a temporary folder and cut into small pieces, so a
// test of Annotate or Find reads the editor's pieces path in the browser (editor/src/annotate.js load). route(ctx, T)
// serves that folder at every annotation/ address, the worker's script excepted (a test routes it after this).
var fs = require('fs'), path = require('path'), os = require('os'), zlib = require('zlib');
var S = require('../../../tools/annotation/split.js');
function make(T, target) {
  var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sample-pieces-')), from = path.join(T, 'tables');
  var j = JSON.parse(fs.readFileSync(path.join(from, 'tables.json'), 'utf8'));
  Object.keys(j.tables).forEach(function (n) {
    var f = j.tables[n].file;
    fs.writeFileSync(path.join(dir, f.replace(/\.tsv$/, '.tsv.gz')), zlib.gzipSync(fs.readFileSync(path.join(from, f))));
    j.tables[n].file = f.replace(/\.tsv$/, '.tsv.gz');
  });
  fs.writeFileSync(path.join(dir, 'tables.json'), JSON.stringify(j));
  var log = console.log; console.log = function () {};
  try { S.main([dir, '--target=' + (target || 1500)]); } finally { console.log = log; }
  return dir;
}
async function route(ctx, T, target) {
  var dir = make(T, target), asked = [];
  await ctx.route('**/annotation/**', function (r) {
    var p = new URL(r.request().url()).pathname, i = p.indexOf('/annotation/'), f = p.slice(i + 12);
    if (f === 'worker.js') return r.fallback();
    asked.push(f);
    var src = path.join(dir, f);
    if (f.indexOf('..') >= 0 || !fs.existsSync(src)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, contentType: /\.json$/.test(f) ? 'application/json' : 'application/gzip', body: fs.readFileSync(src) });
  });
  return { dir: dir, asked: asked, done: function () { fs.rmSync(dir, { recursive: true, force: true }); } };
}
module.exports = { make: make, route: route };
