// The converter's Python package (mapconv) for the few tests that compare the editor with it (sbgnml-read, sbml-read,
// member-arcs, member-arcs-live: comparisons, no gate; cd-join, cd-make: CellDesigner read into a model, which no
// JavaScript reader does yet), at the commit tests/converter-ref.txt names. dir() gives a folder holding mapconv/, for
// Python's sys.path: the folder in CONVERTER; else a folder kept in the system's temporary folder per commit, filled once
// from a clone of the converter beside this repository (git archive of that commit). No clone, no folder: those tests
// are not run (tests/run-all.sh, part c). A copy whose VERSION does not name the commit is refused.
//   node tests/lib/converter.js   prints the folder, or says why there is none (exit 1)
var fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
var ROOT = path.join(__dirname, '..', '..', '..');   // this repository; the converter's clone sits beside it

function ref() {
  var line = fs.readFileSync(path.join(__dirname, '..', 'converter-ref.txt'), 'utf8').split('\n').filter(function (l) { return l.trim() && l[0] !== '#'; })[0] || '';
  var c = line.trim().split(/\s+/)[0];
  if (!/^[0-9a-f]{40}$/.test(c)) throw new Error('tests/converter-ref.txt: the converter\'s full commit expected');
  return c;
}

function git(args, opt) { return cp.execFileSync('git', args, Object.assign({ stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28 }, opt || {})); }
function has(repo, sha) { try { git(['-C', repo, 'cat-file', '-e', sha + '^{commit}']); return true; } catch (e) { return false; } }

function found() {   // the folder, or null with no converter at hand
  if (process.env.CONVERTER) return process.env.CONVERTER;
  var c = ref(), to = path.join(os.tmpdir(), 'viewer-converter-' + c.slice(0, 12)), v = path.join(to, 'mapconv', 'VERSION');
  if (!fs.existsSync(v)) {
    var conv = path.join(ROOT, '..', 'map-converter');
    if (!has(conv, c)) return null;
    var part = to + '.part-' + process.pid;
    fs.rmSync(part, { recursive: true, force: true }); fs.mkdirSync(part, { recursive: true });
    cp.execFileSync('tar', ['-x', '-C', part], { input: git(['-C', conv, 'archive', c, 'mapconv']), maxBuffer: 1 << 28 });
    fs.writeFileSync(path.join(part, 'mapconv', 'VERSION'), c.slice(0, 7) + '\n');
    try { fs.renameSync(part, to); } catch (e) { fs.rmSync(part, { recursive: true, force: true }); }   // another run filled it first
  }
  if (fs.readFileSync(v, 'utf8').indexOf(c.slice(0, 7)) < 0) throw new Error(v + ' does not name the converter commit ' + c.slice(0, 7) + ' of tests/converter-ref.txt');
  return to;
}

function dir() {
  var d = found();
  if (!d) throw new Error('no converter: set CONVERTER to a folder holding mapconv/, or clone the converter beside this repository (with the commit in tests/converter-ref.txt)');
  return d;
}

module.exports = { dir: dir, found: found, ref: ref };
if (require.main === module) { var d = found(); if (d) console.log(d); else { console.log('no converter at hand'); process.exit(1); } }
