// The concept files' pictures checked (the test files' notes/test-files-book/plan.md, C5; the quick check, quick.js): every
// file a concept or card holds (its frames file: the file itself and the variants beside it) drawn again by the build's
// renderers (draw.js, as the test files' scripts/test_files/pictures.js drew <name>.svg beside it) and compared with that
// picture, byte for byte; a file with <name>.message.txt must still be refused or opened in the browser only. A drawing
// that differs is red, named <folder>/<name> (known as test-files/<folder>/<name>:picture in tests/known-red.tsv), with
// the first place it differs. A change that redraws a kind on purpose writes the pictures again (the test files'
// scripts/test_files/pictures.js) in the same round, so the new drawing is seen in the pictures' commit.
//   node tests/test-files/pictures.js <the test files' folder>
var fs = require('fs'), path = require('path'), os = require('os');
var D = require('./draw.js');
var root = process.argv[2];
if (!root) { console.log('usage: node tests/test-files/pictures.js <the test files\' folder>'); process.exit(2); }
root = path.resolve(root);
var FOLDERS = ['sbgn-pd', 'sbgn-af', 'sbgn-er', 'celldesigner', 'graphml', 'sbml'], EXT = { CellDesigner: '.xml', SBML: '.xml', GraphML: '.graphml' };
function held() {   // as pictures.js finds them
  var out = [], seen = {};
  FOLDERS.forEach(function (f) {
    var d = path.join(root, f);
    if (!fs.existsSync(d)) return;
    fs.readdirSync(d).filter(function (x) { return /\.frames\.json$/.test(x); }).sort().forEach(function (x) {
      var fr = JSON.parse(fs.readFileSync(path.join(d, x), 'utf8'));
      var main = path.join(root, fr.group + (EXT[fr.format] || '.sbgn'));
      if (fr.frames.length && fs.existsSync(main)) out.push({ file: main, format: fr.format });
      (fr.alone || []).forEach(function (a) { (a.files || []).forEach(function (p) { out.push({ file: path.join(root, p), format: fr.format }); }); });
    });
  });
  return out.filter(function (x) { var s = x.file.replace(/\.[^./]+$/, ''); if (seen[s]) return false; seen[s] = 1; return true; });
}
var known = {};
fs.readFileSync(path.join(__dirname, '..', 'known-red.tsv'), 'utf8').split('\n').forEach(function (l) { var t = l.split('\t')[0]; if (/^test-files\/.*:picture$/.test(t)) known[t.slice(11, -8)] = 1; });
(async function () {
  var t0 = Date.now(), files = held(), R = D.renderer(), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tf-pictures-')), same = 0, reds = [], kn = [];
  for (var i = 0; i < files.length; i++) {
    var x = files[i], s = x.file.replace(/\.[^./]+$/, ''), name = path.relative(root, s), why = null;
    var d = await D.drawing(R, x.file, x.format, tmp, false);
    if (fs.existsSync(s + '.svg')) {
      var want = fs.readFileSync(s + '.svg', 'utf8');
      if (!d.svg) why = 'not drawn now: ' + d.error;
      else if (d.svg !== want) { var k = 0; while (k < want.length && want[k] === d.svg[k]) k++; why = 'drawn otherwise than its picture, from character ' + k + ': now "' + d.svg.slice(Math.max(0, k - 20), k + 60) + '", the picture "' + want.slice(Math.max(0, k - 20), k + 60) + '"'; }
    } else if (fs.existsSync(s + '.message.txt')) { if (d.svg) why = 'drawn now, its picture a message: ' + fs.readFileSync(s + '.message.txt', 'utf8').trim(); }
    else why = 'no picture beside it';
    if (!why) same++;
    else if (known[name]) kn.push(name + ': ' + why); else reds.push(name + ': ' + why);
  }
  R.end(); fs.rmSync(tmp, { recursive: true, force: true });
  console.log('pictures: ' + same + ' of ' + files.length + ' files drawn as their picture, in ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
  kn.forEach(function (r) { console.log('  red, known: ' + r.slice(0, 300)); });
  reds.forEach(function (r) { console.log('  red: ' + r.slice(0, 300)); });
  console.log(reds.length ? 'red: ' + reds.length : 'ok');
  process.exitCode = reds.length ? 1 : 0;
})().catch(function (e) { console.log('stopped: ' + (e.stack || e)); process.exitCode = 1; });
