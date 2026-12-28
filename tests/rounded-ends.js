// A line aimed at a rounded corner ends on the drawn outline, not at the corner of the box round it (the owner's case,
// XpoMap: the AND gate's line to the multimer PRDX5 stopped in the empty space of its rounded corner).
// CellDesigner (cdrender clip, whole, corner_end): a protein's corners are drawn with radius 5, a truncated protein's
// left ones too; the visual end is cut on that outline, for a line aimed at the centre and for a port at a corner
// (NW), on a single shape, on a multimer's front copy and at a gate's output; a line meeting a straight side ends there
// as before, and the reaction's square stays where the plain box puts it. SBGN-ML and yEd (yrender visualEnd,
// cornerEnd): the same lines start on the drawn curve of a macromolecule and of yEd's round rectangle.
// Every end within 0.5 of the drawn outline.
//   node tests/rounded-ends.js
var path = require('path'), here = path.join(__dirname, '..');
var DP = require('@xmldom/xmldom').DOMParser; global.DOMParser = DP;
var mk = require(path.join(here, 'renderers/converter/cd_make.js')), cdr = require(path.join(here, 'renderers/converter/cdrender.js'));
var yr = require(path.join(here, 'renderers/yrender/yrender.js')), sr = require(path.join(here, 'renderers/converter/sbgnml_read.js'));
var bad = 0;
function ok(what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (v ? '' : '  ' + (more || ''))); }
function nums(s) { return s.trim().split(/[\s,]+/).map(Number); }
// the distance from p to a box with corners of radius r (r 0: the plain box); left only: the right corners square
function toRounded(p, b, r, leftOnly) {
  var cx = b[0] + b[2] / 2, cy = b[1] + b[3] / 2, rr = leftOnly && p[0] > cx ? 0 : r;
  var qx = Math.abs(p[0] - cx) - (b[2] / 2 - rr), qy = Math.abs(p[1] - cy) - (b[3] / 2 - rr);
  return Math.abs(Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - rr);
}
function lines(svg) { return (svg.match(/<polyline points="[^"]+"/g) || []).map(function (m) { var v = nums(/points="([^"]+)"/.exec(m)[1]), o = []; for (var i = 0; i < v.length; i += 2) o.push([v[i], v[i + 1]]); return o; }); }
function tips(svg) { return (svg.match(/<polygon points="[^"]+" fill="#fff"/g) || []).map(function (m) { var v = nums(/points="([^"]+)"/.exec(m)[1]); return [v[0], v[1]]; }); }
function near(ps, q) { return ps.slice().sort(function (a, b) { return Math.hypot(a[0] - q[0], a[1] - q[1]) - Math.hypot(b[0] - q[0], b[1] - q[1]); })[0]; }
function cd(cls) { var t = mk.empty({ W: 900, H: 900 }); return { t: t, add: function (o) { var r = mk.species(this.t, o); this.t = r.text; return r.alias; } }; }

// 1. CellDesigner: two proteins on a diagonal, the line from A's centre to B's, up to the left: A's end on its rounded corner
['PROTEIN', 'TRUNCATED', 'ION_CHANNEL'].forEach(function (cls) {
  var m = cd(), a = m.add({ cls: 'PROTEIN', name: 'A', box: [300, 300, 60, 60] }), b = m.add({ cls: 'PROTEIN', name: 'B', box: [100, 100, 60, 60] });
  m.t = m.t.replace('name="A" type="GENERIC"', 'name="A" type="' + (cls === 'PROTEIN' ? 'GENERIC' : cls) + '"');   // the protein's type: truncated, ion channel
  var svg = cdr.render(mk.reduced(m.t, { type: 'NEGATIVE_INFLUENCE', from: a, to: b }).text, { DOMParser: DP }), L = lines(svg)[0];
  var d = toRounded(L[0], [300, 300, 60, 60], 5, cls === 'TRUNCATED');
  ok('1. CellDesigner ' + cls + ': a line from its centre through the corner ends on the drawn outline (' + d.toFixed(2) + ')', d <= 0.5, L[0]);
});
// 2. a port at a corner (NW, met from the upper left; SE, from the lower right): the arrow's tip on B's drawn outline
['NW', 'SE', null].forEach(function (at) {
  var m = cd(), a = m.add({ cls: 'PROTEIN', name: 'A', box: at === 'SE' ? [500, 500, 60, 60] : [100, 100, 60, 60] }), b = m.add({ cls: 'PROTEIN', name: 'B', box: [300, 300, 60, 60] });
  var svg = cdr.render(mk.reduced(m.t, { type: 'POSITIVE_INFLUENCE', from: a, to: b, toAt: at || undefined }).text, { DOMParser: DP });
  var tip = near(tips(svg), at === 'SE' ? [360, 360] : [300, 300]), d = toRounded(tip, [300, 300, 60, 60], 5);
  ok('2. CellDesigner protein, port ' + (at || 'centre') + ': the arrow\u2019s tip on the drawn outline (' + d.toFixed(2) + ')', d <= 0.5, tip);
});
// 3. a multimer of 2 (front copy 54 by 54) met from the upper left: on its front copy's rounded corner, aimed at the centre and at NW
[null, 'NW'].forEach(function (at) {
  var m = cd(), a = m.add({ cls: 'PROTEIN', name: 'A', box: [100, 100, 60, 60] }), b = m.add({ cls: 'PROTEIN', name: 'B', box: [297, 297, 60, 60] });
  m.t = mk.homodimer(m.t, b, 2).text || mk.homodimer(m.t, b, 2);
  var svg = cdr.render(mk.reduced(m.t, { type: 'POSITIVE_INFLUENCE', from: a, to: b, toAt: at || undefined }).text, { DOMParser: DP });
  var tip = near(tips(svg), [297, 297]), d = toRounded(tip, [297, 297, 54, 54], 5);
  ok('3. CellDesigner multimer, port ' + (at || 'centre') + ': the tip on the front copy\u2019s drawn outline (' + d.toFixed(2) + ')', d <= 0.5, tip);
});
// 4. an AND gate's output to a protein below right (the owner's case): its arrow's tip on the drawn outline
(function () {
  var m = cd(), i1 = m.add({ cls: 'PROTEIN', name: 'I1', box: [100, 60, 60, 30] }), i2 = m.add({ cls: 'PROTEIN', name: 'I2', box: [200, 60, 60, 30] });
  var b = m.add({ cls: 'PROTEIN', name: 'B', box: [300, 300, 60, 60] });
  var g = mk.gate(m.t, { kind: 'AND', inputs: [i1, i2], target: b, output: 'POSITIVE_INFLUENCE', toAt: 'NW' }), svg = cdr.render(g.text || g, { DOMParser: DP });
  var tip = near(tips(svg), [300, 300]), d = tip ? toRounded(tip, [300, 300, 60, 60], 5) : Infinity;
  ok('4. CellDesigner AND gate to a protein\u2019s NW: the tip on the drawn outline (' + d.toFixed(2) + ')', d <= 0.5, tip);
})();
// 5. a straight side: a level line from A to C ends on C's side as before, and a reaction's square stays at the plain box's middle
(function () {
  var m = cd(), a = m.add({ cls: 'PROTEIN', name: 'A', box: [100, 100, 60, 40] }), c = m.add({ cls: 'PROTEIN', name: 'C', box: [300, 100, 60, 40] });
  var svg = cdr.render(mk.reduced(m.t, { type: 'NEGATIVE_INFLUENCE', from: a, to: c }).text, { DOMParser: DP }), L = lines(svg)[0];
  ok('5. a level line starts on the straight side (160, 120)', Math.abs(L[0][0] - 160) < 1e-6 && Math.abs(L[0][1] - 120) < 1e-6, L[0]);
  var m2 = cd(), p = m2.add({ cls: 'PROTEIN', name: 'P', box: [100, 100, 60, 60] }), q = m2.add({ cls: 'PROTEIN', name: 'Q', box: [300, 300, 60, 60] });
  var s2 = cdr.render(mk.reaction(m2.t, { from: p, to: q }).text, { DOMParser: DP });
  var sq = /<rect x="-5" y="-5" width="10" height="10"[^>]*translate\(([^,]+),([^)]+)\)/.exec(s2);
  ok('5. the reaction\u2019s square midway between the plain box corners (230, 230)', !!sq && Math.abs(+sq[1] - 230) < 0.01 && Math.abs(+sq[2] - 230) < 0.01, sq && sq.slice(1));
})();
// 6. SBGN-ML and yEd: the line's start on the drawn curve
function curve(d) {   // the points along a path's M, L, Q, C
  var o = [], t = d.match(/[MLQCZ][^MLQCZ]*/g), cur = null, st = null;
  t.forEach(function (c) {
    var v = c.slice(1).trim() ? nums(c.slice(1)) : [];
    if (c[0] === 'M') { cur = st = [v[0], v[1]]; o.push(cur); }
    else if (c[0] === 'L') { for (var k = 0; k <= 20; k++) o.push([cur[0] + (v[0] - cur[0]) * k / 20, cur[1] + (v[1] - cur[1]) * k / 20]); cur = [v[0], v[1]]; }
    else if (c[0] === 'Q') { for (var j = 0; j <= 40; j++) { var u = j / 40, a = (1 - u) * (1 - u), b2 = 2 * u * (1 - u), e = u * u; o.push([a * cur[0] + b2 * v[0] + e * v[2], a * cur[1] + b2 * v[1] + e * v[3]]); } cur = [v[2], v[3]]; }
    else if (c[0] === 'C') { for (var i = 0; i <= 40; i++) { var w = i / 40, k0 = (1 - w) * (1 - w) * (1 - w), k1 = 3 * w * (1 - w) * (1 - w), k2 = 3 * w * w * (1 - w), k3 = w * w * w; o.push([k0 * cur[0] + k1 * v[0] + k2 * v[2] + k3 * v[4], k0 * cur[1] + k1 * v[1] + k2 * v[3] + k3 * v[5]]); } cur = [v[4], v[5]]; }
    else if (c[0] === 'Z') { for (var z = 0; z <= 20; z++) o.push([cur[0] + (st[0] - cur[0]) * z / 20, cur[1] + (st[1] - cur[1]) * z / 20]); }
  });
  return o;
}
function toCurve(p, pts) { return Math.min.apply(null, pts.map(function (q) { return Math.hypot(q[0] - p[0], q[1] - p[1]); })); }
function shapeAt(svg, x) { var m = new RegExp('<path d="(M' + x + ' [^"]*[QC][^"]*)" fill="none"').exec(svg); return m ? curve(m[1]) : null; }   // the drawn outline whose path starts on the box's left side
function lineStart(svg, x) { var m = new RegExp('<path d="M(' + x + '[0-9.]*) ([0-9.]+) L').exec(svg); return m ? [+m[1], +m[2]] : null; }
(function () {
  var s = '<?xml version="1.0" encoding="UTF-8"?>\n<sbgn xmlns="http://sbgn.org/libsbgn/0.3"><map id="m" language="process description">' +
    '<glyph class="macromolecule" id="a"><label text="A"/><bbox x="100" y="100" w="60" h="60"/></glyph>' +
    '<glyph class="macromolecule" id="b"><label text="B"/><bbox x="300" y="300" w="60" h="60"/></glyph>' +
    '<arc class="stimulation" id="e1" source="a" target="b"><start x="130" y="130"/><end x="330" y="330"/></arc></map></sbgn>';
  var svg = yr.render(sr.graphml(s, { DOMParser: DP }).text, { DOMParser: DP }).svg, P = lineStart(svg, '15'), C = shapeAt(svg, 100);
  var d = P && C ? toCurve(P, C) : Infinity;
  ok('6. SBGN-ML macromolecule: the line\u2019s start on its drawn corner (' + d.toFixed(2) + ')', d <= 0.5, P);
})();
(function () {
  function node(id, x) { return '<node id="' + id + '"><data key="d6"><y:ShapeNode><y:Geometry x="' + x + '" y="' + x + '" width="60" height="60"/><y:Fill color="#FFFFFF"/><y:BorderStyle color="#000000" type="line" width="1.0"/><y:NodeLabel>' + id + '</y:NodeLabel><y:Shape type="roundrectangle"/></y:ShapeNode></data></node>'; }
  var g = '<?xml version="1.0" encoding="UTF-8"?>\n<graphml xmlns="http://graphml.graphdrawing.org/xmlns" xmlns:y="http://www.yworks.com/xml/graphml">' +
    '<key for="node" id="d6" yfiles.type="nodegraphics"/><key for="edge" id="d10" yfiles.type="edgegraphics"/><graph id="G" edgedefault="directed">' + node('a', 100) + node('b', 300) +
    '<edge id="e1" source="a" target="b"><data key="d10"><y:PolyLineEdge><y:Path sx="0.0" sy="0.0" tx="0.0" ty="0.0"/><y:LineStyle color="#000000" type="line" width="1.0"/><y:Arrows source="none" target="standard"/></y:PolyLineEdge></data></edge></graph></graphml>';
  var svg = yr.render(g, { DOMParser: DP }).svg, P = lineStart(svg, '15'), C = shapeAt(svg, 100), d = P && C ? toCurve(P, C) : Infinity;
  ok('6. yEd round rectangle: the line\u2019s start on its drawn corner (' + (isFinite(d) ? d.toFixed(2) : 'none') + ')', d <= 0.5, P + ' ' + (svg.match(/<(rect|path)[^>]*>/g) || []).slice(0, 4).join(' '));
})();
console.log(bad ? bad + ' wrong' : 'all ok');
process.exit(bad ? 1 : 0);
