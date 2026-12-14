// The room between two neighbours on a circle (notes/make-a-circle/stops.md, rule 9), measured the way a person sees it:
// along the circle, between where each shape leaves it. A molecule: the circle walked from its angle in steps of 0.01
// of arc until it leaves the box; a process: its port (antenna tip) on that side, as the file has it.
//   gap(c, a, b): c { x, y, r }; a, b { b: [x, y, w, h], p: [[x, y], ...] (a process's ports), proc: bool }, b ahead of
//   a the angle growing; returns the arc between their outlines (negative when they overlap on the circle)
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
module.exports = { gap: gap };
