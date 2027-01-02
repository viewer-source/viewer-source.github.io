// yrender.live's draw works out again only the processes and gates a move can change (those at a node read again or
// at an arc whose path changed, and those with an arc to such a node); the rest keep what the last draw left. Checked
// against the whole way (opt.allHubs: every process and gate worked out again at every draw, as before): for every
// GraphML map, two sessions given the same run of moves (a node shifted, shifted further with a bend point of its arc
// moved, another node shifted and the first put back, a node resized, everything put back, a process moved rigidly
// with its neighbours and bend points, then a node on a circle drawn twice with the same circle) must give the same drawings, draw by draw; four runs a map, from other nodes.
//   node tests/live-hubs.js [GraphML files or folders ...]   (default: maps/ and test-maps/ of the data repository beside, else of the viewer folder)
var fs = require('fs'), path = require('path');
var here = path.join(__dirname, '..'), DP = require('@xmldom/xmldom').DOMParser;
global.DOMParser = DP;
var yr = require(path.join(here, 'renderers/yrender/yrender.js'));
var data = process.env.VIEWER_DATA || path.join(here, '..', '..', path.basename(path.resolve(here, '..')) + '-data'), files = [];   // the data repository beside, by the working repository's name (as tests/cd-make.js)
if (!fs.existsSync(data)) data = here;   // the full run's checkout: the site's data copied into the viewer
(process.argv.length > 2 ? process.argv.slice(2) : [path.join(data, 'maps'), path.join(data, 'test-maps')]).forEach(function walk(p) {
  var st; try { st = fs.statSync(p); } catch (e) { return; }
  if (st.isDirectory()) { if (!/(^|\/)(\.git|node_modules)$/.test(p)) fs.readdirSync(p).sort().forEach(function (f) { walk(path.join(p, f)); }); }
  else if (/\.graphml$/.test(p) && (process.argv.length > 2 || st.size < 20e6)) files.push(p);   // the largest (Recon 2) only when named
});
var YNS = 'http://www.yworks.com/xml/graphml', GNS = 'http://graphml.graphdrawing.org/xmlns';
function all(el, ns, name) { return Array.prototype.slice.call(el.getElementsByTagNameNS(ns, name)); }
function rnd(seed) { var s = seed; return function () { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; }; }
var bad = 0, maps = 0, draws = 0, seen = {};
files.forEach(function (f, fi) {
  var t = fs.readFileSync(f, 'utf8'), key = t.length + ':' + t.slice(0, 200) + t.slice(-200);
  if (seen[key]) return; seen[key] = 1;
  var r = new DP().parseFromString(t, 'application/xml').documentElement, box = {}, edges = [];
  all(r, GNS, 'node').forEach(function (n) {
    var g = all(n, YNS, 'Geometry')[0]; if (!g) return;
    box[n.getAttribute('id')] = ['x', 'y', 'width', 'height'].map(function (k) { return parseFloat(g.getAttribute(k)); });
  });
  all(r, GNS, 'edge').forEach(function (e) {
    var pa = all(e, YNS, 'Path')[0];
    edges.push({ id: e.getAttribute('id'), s: e.getAttribute('source'), t: e.getAttribute('target'),
      port: pa ? ['sx', 'sy', 'tx', 'ty'].map(function (k) { return parseFloat(pa.getAttribute(k) || 0); }) : [0, 0, 0, 0],
      pts: all(e, YNS, 'Point').map(function (q) { return [parseFloat(q.getAttribute('x')), parseFloat(q.getAttribute('y'))]; }) });
  });
  var opts = [{ classes: true, sbgn: /sbgn/i.test(path.basename(f)) }];
  var A = yr.live(t, opts[0]), B = yr.live(t, Object.assign({ allHubs: true }, opts[0]));
  if (!A || !B) { if (!A !== !B) { bad++; console.log(f + ': one session only'); } return; }
  maps++;
  for (var seed = 0; seed < 4; seed++) (function (seed) {
  var A = yr.live(t, opts[0]), B = yr.live(t, Object.assign({ allHubs: true }, opts[0]));
  var R = rnd(fi * 31 + seed * 977 + 7), ids = Object.keys(box).filter(function (n) { return box[n][2] > 0; });
  if (!ids.length || !edges.length) return;
  var pick = function () { return ids[Math.floor(R() * ids.length)]; };
  var e0 = edges[Math.floor(R() * edges.length)], a = box[e0.s] ? e0.s : pick(), b = pick();
  var sh = function (n, dx, dy, dw) { var q = box[n]; return [q[0] + dx, q[1] + dy, q[2] + (dw || 0), q[3] + (dw || 0)]; };
  var hubE = edges.filter(function (e) { return box[e.s] && box[e.t]; }), h = hubE.length ? hubE[Math.floor(R() * hubE.length)].s : a;
  var rigid = {}, rp = {};
  rigid[h] = sh(h, 30, 20);
  edges.forEach(function (e) { if (e.s === h || e.t === h) { [e.s, e.t].forEach(function (n) { if (box[n]) rigid[n] = sh(n, 30, 20); }); rp[e.id] = { port: e.port, pts: e.pts.map(function (q) { return [q[0] + 30, q[1] + 20]; }) }; } });
  var p2 = {}; p2[e0.id] = { port: e0.port, pts: e0.pts.length ? e0.pts.map(function (q, i) { return i ? q : [q[0] + 15, q[1] - 10]; }) : [[(box[e0.s] || [0, 0])[0] + 5, (box[e0.s] || [0, 0])[1] + 5]] };
  var runs = [
    [o(a, sh(a, 12, -7)), {}],
    [o(a, sh(a, 40, 25)), p2],
    [o(b, sh(b, -20, 35)), {}],
    [o(b, sh(b, 0, 0, 8)), {}],
    [{}, {}],
    [rigid, rp],
    [{}, {}],
    [o(a, sh(a, 12, -7)), {}, ring()],
    [o(a, sh(a, 14, -7)), {}, ring()],
    [{}, {}]
  ];
  function ring() { var q = box[a], c = [q[0] + q[2] / 2, q[1] + q[3] / 2], m = [a].concat(edges.filter(function (e) { return e.s === a || e.t === a; }).map(function (e) { return e.s === a ? e.t : e.s; }).filter(function (n) { return box[n]; }).slice(0, 3)); return [{ id: 'c1', x: c[0] + 40, y: c[1], r: 40, m: m }]; }
  function sorted(out) { if (!out) return 'null'; var s = {}; ['e', 'n'].forEach(function (k) { s[k] = {}; Object.keys(out[k]).sort().forEach(function (id) { s[k][id] = out[k][id]; }); }); return JSON.stringify(s); }
  function o(n, v) { var x = {}; x[n] = v; return x; }
  runs.forEach(function (run, i) {
    var x = sorted(A.draw(run[0], run[1], [], null, run[2])), y = sorted(B.draw(run[0], run[1], [], null, run[2]));   // the same drawings, whatever order the keys come in
    draws++;
    if (x !== y) { bad++; if (bad < 20) console.log(path.relative(data, f) + ': draw ' + (i + 1) + ' differs (' + x.length + ' against ' + y.length + ' characters)'); }
  });
  })(seed);
});
console.log(maps + ' maps, ' + draws + ' draws compared: ' + (bad ? bad + ' differ' : 'all the same'));
process.exit(bad ? 1 : 0);
