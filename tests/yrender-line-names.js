// A yEd warning about a line names it by its two ends as a reader sees them (their names in quotes, else their kinds),
// never by the file's edge id (yrender.js edgeSvg).
// Run: node tests/yrender-line-names.js
var path = require('path'), yr = require(path.join(__dirname, '..', 'renderers/yrender/yrender.js'));
var DP = require('@xmldom/xmldom').DOMParser;
function node(id, label) {
  return '<node id="' + id + '"><data key="d6"><y:ShapeNode><y:Geometry x="' + (id.length * 90) + '" y="0" width="60" height="30"/><y:Fill color="#FFFFFF"/><y:BorderStyle color="#000000" type="line" width="1.0"/>' +
    (label ? '<y:NodeLabel>' + label + '</y:NodeLabel>' : '') + '<y:Shape type="rectangle"/></y:ShapeNode></data></node>';
}
function edge(id, s, t) {
  return '<edge id="' + id + '" source="' + s + '" target="' + t + '"><data key="d10"><y:PolyLineEdge><y:Path sx="0.0" sy="0.0" tx="0.0" ty="0.0"/><y:LineStyle color="#000000" type="line" width="1.0"/><y:Arrows source="none" target="crows_foot_one"/></y:PolyLineEdge></data></edge>';
}
var g = '<?xml version="1.0" encoding="UTF-8"?>\n<graphml xmlns="http://graphml.graphdrawing.org/xmlns" xmlns:y="http://www.yworks.com/xml/graphml">' +
  '<key for="node" id="d6" yfiles.type="nodegraphics"/><key for="edge" id="d10" yfiles.type="edgegraphics"/><graph id="G" edgedefault="directed">' +
  node('a', 'Proliferation\nto Th2') + node('bb', 'IL-4') + node('ccc', '') + node('dddd', '') +
  edge('e128', 'a', 'bb') + edge('e129', 'ccc', 'dddd') + '</graph></graphml>';
var d = yr.render(g, { DOMParser: DP }), bad = 0;
function ok(what, v) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (v ? '' : '  ' + d.errors.join(' | '))); }
ok('a line between named ends is named by them', d.errors.indexOf('the line from "Proliferation to Th2" to "IL-4": unknown arrow crows_foot_one') >= 0);
ok('no warning names a line with names by its id', !d.errors.some(function (x) { return /edge e128/.test(x); }));
ok('a line whose ends have no name is named by their kinds', d.errors.indexOf('the line from a rectangle to a rectangle: unknown arrow crows_foot_one') >= 0);
console.log(bad ? bad + ' wrong' : 'all ok');
process.exit(bad ? 1 : 0);
