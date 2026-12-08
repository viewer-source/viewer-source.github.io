// A state variable's new icon takes a number no icon of the file has (sbgn_edit.js svIcon): on a GraphML map whose one
// icon has no box of its own (as the glycogen maps' icons), used by a label of AKT1, a state variable added on AKT1 and
// one on PKA. Checks: the new icon is number 2, the old icon and AKT1's label of it unchanged, the new label right after
// AKT1's name (the old label not read as a state variable), the second state variable sharing the new icon.
//   node tests/sv-icon-number.js
var path = require('path'), se = require(path.join(__dirname, '..', 'renderers/converter/sbgn_edit.js'));
var X = require('@xmldom/xmldom'), opt = { DOMParser: X.DOMParser }, bad = 0;
var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
var node = function (id, name, x) {
  return '    <node id="' + id + '">\n      <data key="d6">\n        <y:GenericNode configuration="com.yworks.sbgn.Macromolecule">\n' +
    '          <y:Geometry height="40" width="60" x="' + x + '" y="20"/>\n          <y:Fill color="#FFFFFF" transparent="false"/>\n' +
    '          <y:BorderStyle color="#000000" type="line" width="1.0"/>\n          <y:NodeLabel modelName="internal" modelPosition="c" visible="true">' + name + '</y:NodeLabel>' +
    (id === 'n1' ? '\n          ' + OLD : '') + '\n        </y:GenericNode>\n      </data>\n    </node>\n';
};
var OLD = '<y:NodeLabel iconData="1" modelName="custom" visible="true"><y:LabelModel><y:SmartNodeLabelModel distance="4.0"/></y:LabelModel><y:ModelParameter><y:SmartNodeLabelModelParameter nodeRatioX="0.25" nodeRatioY="-0.5" offsetX="0.0" offsetY="0.0"/></y:ModelParameter></y:NodeLabel>';
var ICON = '<y:Resource id="1"><y:GenericNode configuration="com.yworks.sbgn.StateVariable"><y:NodeLabel>P@S9</y:NodeLabel></y:GenericNode></y:Resource>';
var t = '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<graphml xmlns="http://graphml.graphdrawing.org/xmlns" xmlns:y="http://www.yworks.com/xml/graphml" xmlns:yed="http://www.yworks.com/xml/yed/3">\n' +
  '  <key for="node" id="d6" yfiles.type="nodegraphics"/>\n  <key for="graphml" id="d7" yfiles.type="resources"/>\n  <graph edgedefault="directed" id="G">\n' +
  node('n1', 'AKT1', 10) + node('n2', 'PKA', 200) + '  </graph>\n  <data key="d7">\n    <y:Resources>\n      ' + ICON + '\n    </y:Resources>\n  </data>\n</graphml>\n';
var g = se.state(t, 'n1', 'P@S15', 0.25, 0.5, opt), g2 = se.state(g, 'n2', 'P@S15', -0.25, 0.5, opt);
var ids = (g2.match(/<y:Resource id="[^"]*"/g) || []).map(function (m) { return m.slice(16, -1); });
ok('the new icon is number 2, the old one kept', ids.join(' ') === '1 2', ids.join(' '));
ok('the old icon unchanged', g2.indexOf(ICON) > 0);
ok('AKT1\'s label of the old icon unchanged', g2.indexOf(OLD) > 0);
ok('the new label right after AKT1\'s name', /AKT1<\/y:NodeLabel><y:NodeLabel [^>]*iconData="2"/.test(g), g.slice(g.indexOf('AKT1<'), g.indexOf('AKT1<') + 120));
ok('the second state variable shares the new icon', (g2.match(/iconData="2"/g) || []).length === 2);
console.log(bad ? bad + ' WRONG' : 'all ok');
process.exit(bad ? 1 : 0);
