// The data repository's folders listed whole (core.js dirWhole; the architecture review of 21 December, A6): GitHub's
// contents listing stops at 1,000 entries, so past that the folder's git tree is read, in the listing's form. Part 1
// runs dirWhole, taken from the editor's source, against a GitHub played here: under 1,000 the listing as it came, at
// 1,000 the tree (files and folders as the listing names them), a truncated or refused tree null. Part 2 reads the
// editor's sources: every listing of maps/ or a folder in it through the contents API goes through dirWhole.
//   node tests/dir-whole.js
var fs = require('fs'), path = require('path'), SRC = path.join(__dirname, '..', 'editor', 'src');
var core = fs.readFileSync(path.join(SRC, 'core.js'), 'utf8'), at = core.indexOf('function dirWhole(');
var bad = 0, ok = function (c, what) { console.log((c ? 'ok    ' : 'WRONG ') + what); if (!c) bad++; };
if (at < 0) { console.log('WRONG no dirWhole in core.js'); process.exit(1); }
var end = at, depth = 0;
for (var i = core.indexOf('{', at); i < core.length; i++) { if (core[i] === '{') depth++; else if (core[i] === '}' && !--depth) { end = i + 1; break; } }
var tree = null, asked = [];
var api = function (p) { asked.push(p); return Promise.resolve(tree ? { ok: true, json: function () { return Promise.resolve(tree); } } : { ok: false, status: 404, json: function () { return Promise.resolve({}); } }); };
var dirWhole = new Function('api', core.slice(at, end) + '\nreturn dirWhole;')(api);
var list = function (n) { var d = []; for (var k = 0; k < n; k++) d.push({ name: 'm' + k + '.md', path: 'maps/m' + k + '.md', sha: 's' + k, type: 'file' }); return d; };
(async function () {
  var few = list(5), r = await dirWhole('maps', few);
  ok(r === few && !asked.length, 'under 1,000 entries: the listing as it came, no tree asked');
  tree = { truncated: false, tree: list(1200).map(function (f) { return { path: f.name, sha: f.sha, type: 'blob', mode: '100644', size: 3 }; }).concat([{ path: 'extra', sha: 't1', type: 'tree', mode: '040000' }]) };
  r = await dirWhole('maps', list(1000));
  ok(asked[0] === '/git/trees/main:maps', 'at 1,000 entries the folder\u2019s tree asked (' + asked[0] + ')');
  ok(Array.isArray(r) && r.length === 1201, 'every entry of the tree listed (' + (r && r.length) + ' of 1201)');
  ok(r && r[1100].name === 'm1100.md' && r[1100].path === 'maps/m1100.md' && r[1100].type === 'file' && r[1100].sha === 's1100', 'a file in the listing\u2019s form');
  ok(r && r[1200].type === 'dir' && r[1200].path === 'maps/extra', 'a folder in the listing\u2019s form');
  tree.truncated = true; r = await dirWhole('maps/colours', list(1000));
  ok(r === null && asked[1] === '/git/trees/main:maps/colours', 'a truncated tree: null (the caller keeps what it had)');
  tree = null; r = await dirWhole('maps', list(1000));
  ok(r === null, 'a refused tree: null');
  ok(await dirWhole('maps', null) === null, 'no listing: nothing asked');
  var calls = 0, through = 0;
  // the call with the chain that handles its answer (.then after .then, over any number of lines): from the call to the
  // first ; or , outside brackets, strings and line comments, or the bracket that closes round it
  var chain = function (t, from) {
    var d = 0, q = null;
    for (var i = from; i < t.length && i < from + 4000; i++) {
      var c = t[i];
      if (q) { if (c === '\\') i++; else if (c === q) q = null; continue; }
      if (c === "'" || c === '"' || c === '`') q = c;
      else if (c === '/' && t[i + 1] === '/') { var e = t.indexOf('\n', i); i = e < 0 ? t.length : e; }
      else if ('([{'.indexOf(c) >= 0) d++;
      else if (')]}'.indexOf(c) >= 0) { if (--d < 0) break; }
      else if (!d && (c === ';' || c === ',')) break;
    }
    return t.slice(from, i);
  };
  ['core.js', 'own.js'].forEach(function (f) {
    var t = fs.readFileSync(path.join(SRC, f), 'utf8'), re = /api\('\/contents\/maps(\/[a-z-]+)?\?ref=main'\)/g, m;
    while ((m = re.exec(t))) { calls++; if (/dirWhole\(|whole\(/.test(chain(t, m.index))) through++; else console.log('WRONG ' + f + ':' + t.slice(0, m.index).split('\n').length + ': a listing of maps' + (m[1] || '') + ' not through dirWhole'), bad++; }
  });
  ok(calls >= 9 && through === calls, calls + ' listings of maps/ and its folders, ' + through + ' through dirWhole');
  console.log(bad ? bad + ' WRONG' : 'ok    all');
  process.exit(bad ? 1 : 0);
})();
