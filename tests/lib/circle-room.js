// The room between two neighbours on a circle (notes/make-a-circle/stops.md, rule 9), measured the way a person sees it:
// along the circle, between where each shape leaves it. A molecule: the circle walked from its angle in steps of 0.01
// of arc until it leaves the box; a process: its port (antenna tip) on that side, as the file has it.
//   gap(c, a, b): c { x, y, r }; a, b { b: [x, y, w, h], p: [[x, y], ...] (a process's ports), proc: bool }, b ahead of
//   a the angle growing; returns the arc between their outlines (negative when they overlap on the circle)
//   apart(a, b): the distance between their shapes off the circle (a box; a process's square turned with its ports), 0
//   when they touch or overlap; want(a, b, head): the least apart allows for a line between them (stops.md, rule 10):
//   each process's antenna (its port past its side) and head, the arrowhead's room (11, or 0)
var angOf = function (c, p) { return Math.atan2(p[1] - c.y, p[0] - c.x); };
var fwd = function (from, to) { var d = (to - from) % (2 * Math.PI); return d < 0 ? d + 2 * Math.PI : d; };
function leave(c, g, sg) {   // the angle where member g's shape leaves the circle, on side sg (+1: the angle growing)
  var a = angOf(c, [g.b[0] + g.b[2] / 2, g.b[1] + g.b[3] / 2]);
  if (g.proc) {
    var s = function (u) { var d = fwd(a, u); return d > Math.PI ? d - 2 * Math.PI : d; };
    return g.p.map(function (p) { return angOf(c, p); }).filter(function (u) { return sg * s(u) > 0; })[0];
  }
  var t = 0, st = 0.01 / c.r;
  for (;;) {
    var x = c.x + c.r * Math.cos(a + sg * t), y = c.y + c.r * Math.sin(a + sg * t);
    if (x < g.b[0] || x > g.b[0] + g.b[2] || y < g.b[1] || y > g.b[1] + g.b[3] || t > Math.PI) return a + sg * t;
    t += st;
  }
}
function gap(c, a, b) {
  var ea = leave(c, a, 1), eb = leave(c, b, -1), d = fwd(ea, eb);
  return (d > Math.PI ? d - 2 * Math.PI : d) * c.r;
}
function shape(g) {
  var c = [g.b[0] + g.b[2] / 2, g.b[1] + g.b[3] / 2];
  if (!g.proc) return [[g.b[0], g.b[1]], [g.b[0] + g.b[2], g.b[1]], [g.b[0] + g.b[2], g.b[1] + g.b[3]], [g.b[0], g.b[1] + g.b[3]]];
  var t = Math.atan2(g.p[1][1] - g.p[0][1], g.p[1][0] - g.p[0][0]), T = [Math.cos(t), Math.sin(t)], N = [-T[1], T[0]], w = g.b[2] / 2, h = g.b[3] / 2;
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(function (q) { return [c[0] + q[0] * w * T[0] + q[1] * h * N[0], c[1] + q[0] * w * T[1] + q[1] * h * N[1]]; });
}
function apart(a, b) {
  var P = shape(a), Q = shape(b), d = Infinity, seg = function (p, u, v) { var ab = [v[0] - u[0], v[1] - u[1]], l = ab[0] * ab[0] + ab[1] * ab[1], t = l ? Math.max(0, Math.min(1, ((p[0] - u[0]) * ab[0] + (p[1] - u[1]) * ab[1]) / l)) : 0; return Math.hypot(p[0] - u[0] - t * ab[0], p[1] - u[1] - t * ab[1]); };
  [[P, Q], [Q, P]].forEach(function (z) { z[0].forEach(function (p) { z[1].forEach(function (u, k) { d = Math.min(d, seg(p, u, z[1][(k + 1) % z[1].length])); }); }); });
  return d;
}
function want(a, b, head) {
  var ant = function (g) { if (!g.proc) return 0; var c = [g.b[0] + g.b[2] / 2, g.b[1] + g.b[3] / 2]; return Math.hypot(g.p[0][0] - c[0], g.p[0][1] - c[1]) - g.b[2] / 2; };
  return ant(a) + ant(b) + head;
}
module.exports = { gap: gap, apart: apart, want: want };
