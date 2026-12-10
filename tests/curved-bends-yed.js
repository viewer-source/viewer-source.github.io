// Curved bends against yEd itself: every line of notes/check-files/curved-bends-rule-v01.graphml (one bend at
// straightness 0.1, 0 and 0.5; two bends at 0 and 0.1; six lines on a circle at 0.1) drawn by yrender's quadLine lies on
// the path yEd wrote for it in its SVG export (curved-bends-rule-v01-export-yed.svg), within half a unit, and the other
// way round. node tests/curved-bends-yed.js
var fs = require('fs'), path = require('path');
var here = path.join(__dirname, '..'), dir = path.join(here, '..', 'notes/check-files');
var yr = require(path.join(here, 'renderers/yrender/yrender.js')), DP = require('@xmldom/xmldom').DOMParser;
var g = new DP().parseFromString(fs.readFileSync(path.join(dir, 'curved-bends-rule-v01.graphml'), 'utf8'), 'application/xml');
var G = 'http://graphml.graphdrawing.org/xmlns', Y = 'http://www.yworks.com/xml/graphml', all = function (e, ns, t) { return Array.prototype.slice.call(e.getElementsByTagNameNS(ns, t)); };
var at = {}; all(g, G, 'node').forEach(function (n) { var q = all(n, Y, 'Geometry')[0], v = function (k) { return parseFloat(q.getAttribute(k)); }; at[n.getAttribute('id')] = [v('x') + v('width') / 2, v('y') + v('height') / 2]; });
var yed = fs.readFileSync(path.join(dir, 'curved-bends-rule-v01-export-yed.svg'), 'utf8').match(/<path fill="none" d="[^"]*"/g).map(function (d) { return d.match(/-?[\d.]+ -?[\d.]+/g).map(function (s) { return s.split(' ').map(Number); }); });
var seg = function (p, a, b) { var dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)) : 0; return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
var off = function (p, line) { var m = Infinity; for (var i = 1; i < line.length; i++) m = Math.min(m, seg(p, line[i - 1], line[i])); return m; };
var fails = 0;
all(g, G, 'edge').forEach(function (e) {
  var q = all(e, Y, 'QuadCurveEdge')[0], s = parseFloat(q.getAttribute('straightness'));
  var P = [at[e.getAttribute('source')]].concat(all(e, Y, 'Point').map(function (p) { return [parseFloat(p.getAttribute('x')), parseFloat(p.getAttribute('y'))]; }), [at[e.getAttribute('target')]]);
  var ours = yr.quadLine(P, s).filter(function (p) { return Math.hypot(p[0] - P[0][0], p[1] - P[0][1]) > 10.5 && Math.hypot(p[0] - P[P.length - 1][0], p[1] - P[P.length - 1][1]) > 10.5; });
  var theirs = yed.filter(function (l) { return ours.length && off(ours[Math.floor(ours.length / 2)], l) < 2; })[0];
  var w = theirs ? Math.max(Math.max.apply(null, ours.map(function (p) { return off(p, theirs); })), Math.max.apply(null, theirs.map(function (p) { return off(p, yr.quadLine(P, s)); }))) : Infinity;
  var ok = w < 0.5; if (!ok) fails++;
  console.log((ok ? 'ok   ' : 'FAIL ') + e.getAttribute('id') + ' straightness ' + s + ', ' + (P.length - 2) + ' bends: at most ' + w.toFixed(3) + ' from yEd');
});
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
