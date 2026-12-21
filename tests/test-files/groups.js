// The group files' drawing check, without a window (phase B, B5): each group file (<group>.<ext> in the groups folder,
// made by the test files' groups.py with its <group>.frames.json) drawn by the build's renderers, each node and line in a group
// of its own (data-n, data-e), and every frame's part compared with its small file's drawing moved by the frame's offset:
// the same nodes and lines, the same marks, every number within 0.05 (path data, places, sizes; a relative path command
// keeps its numbers). A frame whose drawing differs is red here, said with its first difference; the small file alone
// is then the row's check (the runner draws it as well).
//   require('./groups.js')(root, names) -> Promise of [{ group, frames, passed, red: [{ name, why }], alone, error }]
//   node tests/test-files/groups.js <the test files' folder> [--group=<name>] [--json] [--cache=<folder>]   (--json: the
//     results as JSON, for groups.py, which leaves a red frame's file alone and writes its group again; --cache: each small
//     file's drawing kept there by its content, so groups.py's trials draw it once)
var fs = require('fs'), path = require('path'), os = require('os');
var D = require('./draw.js'), crypto = require('crypto');
var FOLDERS = ['sbgn-pd', 'sbgn-af', 'sbgn-er', 'celldesigner', 'graphml', 'sbml', path.join('ours', 'groups')];

// the top-level groups of a drawing: id -> its markup, with the frame's prefix taken off the ids
function parts(svg, prefix) {
  var out = {}, re = /<g data-([ne])="([^"]*)"[^>]*>/g, m;
  while ((m = re.exec(svg))) {
    var id = m[2];
    if (prefix && id.indexOf(prefix) < 0) continue;
    var start = m.index + m[0].length, depth = 1, i = start, tag = /<(\/?)g[\s>]/g;
    tag.lastIndex = start;
    var t;
    while (depth && (t = tag.exec(svg))) { depth += t[1] ? -1 : 1; i = t.index; }
    var body = svg.slice(start, i);
    if (prefix) { id = id.split(prefix).join(''); body = body.split(prefix).join(''); }
    out[m[1] + ':' + id] = body;
  }
  return out;
}

// numbers moved back by (dx, dy): path data by its commands, places by their attributes
var NUM = /-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi;
function movePath(d, dx, dy) {
  var out = '', re = /([MLHVCSQTAZmlhvcsqtaz])([^MLHVCSQTAZmlhvcsqtaz]*)/g, m, first = true;
  while ((m = re.exec(d))) {
    var c = m[1], nums = (m[2].match(NUM) || []).map(Number);
    var abs = c === c.toUpperCase() || (first && c === 'm');
    first = false;
    if (abs) nums = nums.map(function (v, i) {
      if (c === 'H') return v - dx;
      if (c === 'V') return v - dy;
      if (c === 'A' || c === 'a') return i % 7 === 5 ? v - dx : i % 7 === 6 ? v - dy : v;
      return i % 2 ? v - dy : v - dx;
    });
    out += c + nums.join(' ');
  }
  return out;
}
// a part's markup with its places moved back by (dx, dy), element by element: inside a translate (or a matrix) the
// places are local and stay, the transform moves; a rotation about a point keeps the page's places, both move
var XD = require(path.join(__dirname, '..', '..', 'node_modules', '@xmldom', 'xmldom')), DP = XD.DOMParser, XS2 = XD.XMLSerializer;
var XS = { x: 1, x1: 1, x2: 1, cx: 1 }, YS = { y: 1, y1: 1, y2: 1, cy: 1 };
function moveEl(el, dx, dy) {
  var local = false;
  Array.prototype.slice.call(el.attributes || []).forEach(function (at) {
    var k = at.name, v = at.value;
    if (k === 'transform') {
      if (/translate|matrix/.test(v)) local = true;
      el.setAttribute(k, v.replace(/(translate|rotate|matrix)\(([^)]*)\)/g, function (a, f, args) {
        var n = (args.match(NUM) || []).map(Number);
        if (f === 'translate') { n[0] -= dx; if (n.length > 1) n[1] -= dy; }
        else if (f === 'matrix') { n[4] -= dx; n[5] -= dy; }
        else if (n.length === 3) { n[1] -= dx; n[2] -= dy; }
        return f + '(' + n.join(' ') + ')';
      }));
    }
  });
  if (!local) Array.prototype.slice.call(el.attributes || []).forEach(function (at) {
    var k = at.name, v = at.value;
    if (k === 'd') el.setAttribute(k, movePath(v, dx, dy));
    else if (XS[k]) el.setAttribute(k, String(Number(v) - dx));
    else if (YS[k]) el.setAttribute(k, String(Number(v) - dy));
    else if (k === 'points') el.setAttribute(k, (v.match(NUM) || []).map(function (n, i) { return Number(n) - (i % 2 ? dy : dx); }).join(' '));
  });
  for (var c = el.firstChild; c; c = c.nextSibling) if (c.nodeType === 1) moveEl(c, local ? 0 : dx, local ? 0 : dy);
}
function moveBack(body, dx, dy) {
  var doc = new DP().parseFromString('<g xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">' + body + '</g>', 'image/svg+xml');
  for (var c = doc.documentElement.firstChild; c; c = c.nextSibling) if (c.nodeType === 1) moveEl(c, dx, dy);
  return new XS2().serializeToString(doc.documentElement);
}
// two markups the same within the tolerance: their text apart from numbers equal, and each number within tol
function differ(a, b, tol) {
  var ta = a.split(NUM), tb = b.split(NUM), na = a.match(NUM) || [], nb = b.match(NUM) || [];
  for (var i = 0; i < Math.max(ta.length, tb.length); i++) if (ta[i] !== tb[i]) return 'text differs near "' + (ta[i] || '').slice(0, 40) + '" / "' + (tb[i] || '').slice(0, 40) + '"';
  for (var j = 0; j < na.length; j++) if (Math.abs(Number(na[j]) - Number(nb[j])) > tol) return 'a number differs: ' + na[j] + ' against ' + nb[j] + ' near "' + (ta[j] || '').slice(-30) + '"';
  return null;
}
// the markup's numbers written one way (a path's commands joined as movePath writes them), so moved and unmoved compare
function canon(body) { return moveBack(body, 0, 0); }

// a card's texts compared by their words and look, not their place and size: a reader scales every label by the whole
// map (sbgnml_read's scaleOf, the median macromolecule height), so a concept's labels sit otherwise on its card; each
// concept file alone checks its texts' places
function untext(body) { return body.replace(/<text\b[^>]*>/g, function (t) { return t.replace(/\s(x|y|dx|dy|font-size)="[^"]*"/g, ''); }); }

// a small file's drawing, from the cache when one is given (by the file's content and format)
async function small(R, file, format, tmp, cache) {
  if (!cache) return D.drawing(R, file, format, tmp, true);
  var key = crypto.createHash('sha1').update(format + '\n').update(fs.readFileSync(file)).digest('hex'), c = path.join(cache, key + '.json');
  if (fs.existsSync(c)) return JSON.parse(fs.readFileSync(c, 'utf8'));
  var d = await D.drawing(R, file, format, tmp, true), keep = d.error ? { error: d.error } : { svg: d.svg };
  fs.writeFileSync(c, JSON.stringify(keep));
  return keep;
}

module.exports = async function groups(root, names, cache) {
  // the concept files and cards (phase B, C2 and C3: <format folder>/<name>.frames.json, the group named <folder>/<name>),
  // and the group files of B5 (the groups/ folder beside the small files) while they are there
  var out = [], files = [];
  FOLDERS.forEach(function (f) {
    var d = path.join(root, f);
    if (fs.existsSync(d)) fs.readdirSync(d).filter(function (x) { return /\.frames\.json$/.test(x); }).sort().forEach(function (x) { files.push(path.join(d, x)); });
  });
  if (!files.length) return out;
  var R = D.renderer(), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'test-groups-'));
  for (var i = 0; i < files.length; i++) {
    var fr = JSON.parse(fs.readFileSync(files[i], 'utf8')), dir = fr.group.indexOf('/') >= 0 ? root : path.dirname(files[i]);
    if (names && names.indexOf(fr.group) < 0) continue;
    var gfile = { 'CellDesigner': '.xml', 'SBML': '.xml', 'GraphML': '.graphml' }[fr.format] || '.sbgn';
    gfile = fs.existsSync(path.join(dir, fr.group + gfile)) ? fr.group + gfile : null;   // by its format, never a leftover of another
    var res = { group: fr.group, format: fr.format, frames: fr.frames.length, passed: 0, red: [], alone: (fr.alone || []).length };
    if (!fr.frames.length) { if (gfile && !fr.concept) { res.error = 'a group file with no frames'; out.push(res); } continue; }   // a concept with no variant joined: its file is a copy, checked by its row
    out.push(res);
    if (!gfile) { res.error = 'no group file beside its frames'; continue; }
    var g = await D.drawing(R, path.join(dir, gfile), fr.format, tmp, true);
    if (g.error) { res.error = 'the group file: ' + g.error; continue; }
    var nobody = Object.keys(parts(g.svg, '')).filter(function (id) { return !/:label_/.test(id) && !fr.frames.some(function (f) { return id.indexOf(f.prefix) >= 0; }); });
    if (nobody.length) res.red.push({ name: '(no frame)', why: 'drawn parts of no frame: ' + nobody.slice(0, 5).join(', ') });
    for (var k = 0; k < fr.frames.length; k++) {
      var f = fr.frames[k], s = await small(R, path.join(root, f.file), fr.format, tmp, cache);
      if (s.error) { res.red.push({ name: f.name, why: 'its small file: ' + s.error }); continue; }
      var want = parts(s.svg, ''), got = parts(g.svg, f.prefix), why = null;
      var wk = Object.keys(want).sort(), gk = Object.keys(got).sort();
      if (wk.join() !== gk.join()) {
        var miss = wk.filter(function (x) { return !(x in got); }), more = gk.filter(function (x) { return !(x in want); });
        why = (miss.length ? 'missing ' + miss.slice(0, 3).join(', ') : '') + (more.length ? (miss.length ? '; ' : '') + 'more ' + more.slice(0, 3).join(', ') : '');
      }
      else for (var j = 0; j < wk.length && !why; j++) {
        var w0 = canon(want[wk[j]]), g0 = moveBack(got[wk[j]], f.moved[0], f.moved[1]);
        if (fr.card) { w0 = untext(w0); g0 = untext(g0); }
        var d = differ(w0, g0, 0.05);
        if (d) why = wk[j] + ': ' + d;
      }
      if (why) res.red.push({ name: f.name, why: why }); else res.passed++;
    }
  }
  R.end();
  fs.rmSync(tmp, { recursive: true, force: true });
  return out;
};

if (require.main === module) {
  var a = process.argv.slice(2), root = a.find(function (x) { return !x.startsWith('--'); }), only = (a.find(function (x) { return x.startsWith('--group='); }) || '').slice(8);
  if (!root) { console.log('usage: node tests/test-files/groups.js <the test files\' folder> [--group=<name>] [--json] [--cache=<folder>]'); process.exit(2); }
  var cache = (a.find(function (x) { return x.startsWith('--cache='); }) || '').slice(8) || null;
  module.exports(path.resolve(root), only ? [only] : null, cache).then(function (rs) {
    if (a.indexOf('--json') >= 0) { console.log(JSON.stringify(rs)); return; }
    var bad = 0;
    rs.forEach(function (r) {
      console.log(r.group + ': ' + (r.error ? 'error: ' + r.error : r.passed + ' of ' + r.frames + ' frames drawn as their small files') + (r.alone ? ', ' + r.alone + ' alone' : ''));
      r.red.forEach(function (x) { console.log('  red: ' + x.name + ': ' + x.why); });
      bad += r.red.length + (r.error ? 1 : 0);
    });
    process.exitCode = bad ? 1 : 0;
  });
}
