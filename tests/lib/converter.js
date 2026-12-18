// The converter's Python package (mapconv) the tests compare the editor with, at the commit tests/converter-ref.txt
// names: dir() gives a folder holding mapconv/, for Python's sys.path. In order: the folder in CONVERTER; else a folder
// kept in the system's temporary folder per commit, filled once from a clone of the converter beside this repository
// (git archive of that commit), else from a clone of its site beside it, else from the site's repository fetched by
// address (no token). A copy whose VERSION does not name the commit is refused.
//   node tests/lib/converter.js   prints the folder (the workflow Compare renderers sets CONVERTER from it)
var fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
var SITE = 'https://github.com/map-converter/map-converter.github.io';
var ROOT = path.join(__dirname, '..', '..', '..');   // this repository; the converter's clones sit beside it

function ref() {
  var line = fs.readFileSync(path.join(__dirname, '..', 'converter-ref.txt'), 'utf8').split('\n').filter(function (l) { return l.trim() && l[0] !== '#'; })[0] || '';
  var p = line.trim().split(/\s+/);
  if (!/^[0-9a-f]{40}$/.test(p[0]) || !/^[0-9a-f]{40}$/.test(p[1] || '')) throw new Error('tests/converter-ref.txt: two full commits expected, the converter\'s and its site\'s');
  return { conv: p[0], site: p[1] };
}

function git(args, opt) { return cp.execFileSync('git', args, Object.assign({ stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28 }, opt || {})); }
function has(repo, sha) { try { git(['-C', repo, 'cat-file', '-e', sha + '^{commit}']); return true; } catch (e) { return false; } }
function untar(buf, to) { cp.execFileSync('tar', ['-x', '-C', to], { input: buf, maxBuffer: 1 << 28 }); }

function fill(r, to) {   // mapconv/ at the commit into the folder to
  var conv = path.join(ROOT, '..', 'map-converter'), site = path.join(ROOT, '..', 'map-converter.github.io');
  if (has(conv, r.conv)) {
    untar(git(['-C', conv, 'archive', r.conv, 'mapconv']), to);
    fs.writeFileSync(path.join(to, 'mapconv', 'VERSION'), r.conv.slice(0, 7) + '\n');
    return;
  }
  var from = site;
  if (!has(site, r.site)) {
    from = fs.mkdtempSync(path.join(os.tmpdir(), 'converter-site-'));
    git(['init', '-q', from]);
    git(['-C', from, 'fetch', '-q', '--depth', '1', SITE, r.site]);
  }
  var t = fs.mkdtempSync(path.join(os.tmpdir(), 'converter-part-'));
  untar(git(['-C', from, 'archive', r.site, 'converter/mapconv']), t);
  fs.renameSync(path.join(t, 'converter', 'mapconv'), path.join(to, 'mapconv'));
  if (from !== site) fs.rmSync(from, { recursive: true, force: true });
  fs.rmSync(t, { recursive: true, force: true });
}

function dir() {
  if (process.env.CONVERTER) return process.env.CONVERTER;
  var r = ref(), to = path.join(os.tmpdir(), 'viewer-converter-' + r.conv.slice(0, 12));
  var v = path.join(to, 'mapconv', 'VERSION');
  if (!fs.existsSync(v)) {
    var part = to + '.part-' + process.pid;
    fs.rmSync(part, { recursive: true, force: true }); fs.mkdirSync(part, { recursive: true });
    fill(r, part);
    try { fs.renameSync(part, to); } catch (e) { fs.rmSync(part, { recursive: true, force: true }); }   // another run filled it first
  }
  if (fs.readFileSync(v, 'utf8').indexOf(r.conv.slice(0, 7)) < 0) throw new Error(v + ' does not name the converter commit ' + r.conv.slice(0, 7) + ' of tests/converter-ref.txt');
  return to;
}

module.exports = { dir: dir, ref: ref };
if (require.main === module) console.log(dir());
