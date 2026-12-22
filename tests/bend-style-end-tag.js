// A GraphML line whose y:BendStyle is written with an end tag (<y:BendStyle smoothed="true"></y:BendStyle>, as some
// writers do), its bends set in Properties (sbgn_edit recurve, rebend, rekind). Checks: made Curved, the bend style is
// taken out (a y:QuadCurveEdge has none); made Sharp or Rounded after, the line has one bend style, never two, and
// reads back as set; the same for the self-closed form, so both agree.
//   node tests/bend-style-end-tag.js
var path = require('path'), here = path.join(__dirname, '..');
var se = require(path.join(here, 'renderers/converter/sbgn_edit.js')), DP = require('@xmldom/xmldom').DOMParser, opt = { DOMParser: DP };
var bad = 0;
function ok(what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); }
function node(id, x) { return '    <node id="' + id + '">\n      <data key="d6">\n        <y:ShapeNode>\n          <y:Geometry height="40.0" width="80.0" x="' + x + '" y="0.0"/>\n          <y:Fill color="#FFFFFF" transparent="false"/>\n          <y:BorderStyle color="#000000" type="line" width="1.0"/>\n          <y:Shape type="roundrectangle"/>\n        </y:ShapeNode>\n      </data>\n    </node>\n'; }
function file(bs) {
  return '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<graphml xmlns="http://graphml.graphdrawing.org/xmlns" xmlns:y="http://www.yworks.com/xml/graphml">\n  <key for="node" id="d6" yfiles.type="nodegraphics"/>\n  <key for="edge" id="d10" yfiles.type="edgegraphics"/>\n  <graph edgedefault="directed" id="G">\n' +
    node('n0', 0) + node('n1', 300) +
    '    <edge id="e0" source="n0" target="n1">\n      <data key="d10">\n        <y:PolyLineEdge>\n          <y:Path sx="0.0" sy="0.0" tx="0.0" ty="0.0">\n            <y:Point x="150.0" y="120.0"/>\n            <y:Point x="200.0" y="90.0"/>\n          </y:Path>\n          <y:LineStyle color="#000000" type="line" width="1.0"/>\n          <y:Arrows source="none" target="standard"/>\n          ' + bs + '\n        </y:PolyLineEdge>\n      </data>\n    </edge>\n  </graph>\n</graphml>\n';
}
function styles(t) { return t.match(/<y:BendStyle\b/g) || []; }
[['an end tag', '<y:BendStyle smoothed="true"></y:BendStyle>'], ['self-closed', '<y:BendStyle smoothed="true"/>']].forEach(function (c) {
  var t = file(c[1]);
  ok(c[0] + ': read as Rounded', se.bendKinds(t, opt).e0 === 'RR', se.bendKinds(t, opt).e0);
  var a = se.recurve(t, ['e0'], 'C', opt);
  ok(c[0] + ': made Curved, no bend style left', styles(a).length === 0 && se.bendKinds(a, opt).e0 === 'CC', styles(a).length + ' ' + se.bendKinds(a, opt).e0);
  [[false, 'SS'], [true, 'RR'], [false, 'SS']].forEach(function (q) {
    a = se.rebend(a, ['e0'], q[0], opt);
    ok(c[0] + ': made ' + (q[0] ? 'Rounded' : 'Sharp') + ', one bend style, read back so', styles(a).length === 1 && se.bendKinds(a, opt).e0 === q[1], styles(a).length + ' ' + se.bendKinds(a, opt).e0);
  });
  var b = se.rekind(se.recurve(t, ['e0'], 'C', opt), 'e0', 0, 'S', opt);   // one point of a curve made Sharp: still a curve
  ok(c[0] + ': a curve\'s point made Sharp, no bend style', styles(b).length === 0, styles(b).length);
  var d = se.rebend(t, ['e0'], false, opt);
  ok(c[0] + ': made Sharp straight away, one bend style', styles(d).length === 1 && se.bendKinds(d, opt).e0 === 'SS', styles(d).length + ' ' + se.bendKinds(d, opt).e0);
});
console.log(bad ? bad + ' WRONG' : 'all ok');
process.exit(bad ? 1 : 0);
