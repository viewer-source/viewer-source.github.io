// A very long label wraps (release review D, D11): a node whose name has a line of more than 100 characters running
// past three times its width (at least 240 units) is drawn on several lines of at most that width, broken at a hyphen, a space, a comma or a slash where one
// falls, and the map's extent is the wrapped text's, so the map is not as wide as one name. A 530-character name of
// words joined by hyphens on a node 80 wide: the picture under 600 units wide (about 5,000 before), every letter still
// drawn, in order; a 2,000-letter word with no break: cut between letters, the picture under 600 wide too; a name that
// fits (12 letters) and a 60-letter name on the 80-wide node (wider than it, not long) drawn on one line as before.
//   node tests/long-label.js [yrender.js]   (default: this tree's renderers/yrender/yrender.js)
var fs = require('fs'), path = require('path'), here = path.join(__dirname, '..');
var DP = require('@xmldom/xmldom').DOMParser;
var yr = require(path.resolve(process.argv[2] || path.join(here, 'renderers/yrender/yrender.js')));
var bad = 0;
function ok(what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); }
function map(label) {
  return '<?xml version="1.0" encoding="UTF-8"?>\n<graphml xmlns="http://graphml.graphdrawing.org/xmlns" xmlns:y="http://www.yworks.com/xml/graphml">\n'
    + '<key for="node" id="d6" yfiles.type="nodegraphics"/>\n<graph edgedefault="directed" id="G">\n'
    + '<node id="n0"><data key="d6"><y:ShapeNode><y:Geometry height="40.0" width="80.0" x="100.0" y="100.0"/><y:Fill color="#FFFFFF" transparent="false"/>'
    + '<y:BorderStyle color="#000000" type="line" width="1.0"/><y:NodeLabel alignment="center" autoSizePolicy="content" fontFamily="Dialog" fontSize="12" fontStyle="plain" hasBackgroundColor="false" hasLineColor="false" height="18.0" horizontalTextPosition="center" iconTextGap="4" modelName="internal" modelPosition="c" textColor="#000000" verticalTextPosition="bottom" visible="true" width="' + (label.length * 7) + '" x="' + (40 - label.length * 3.5) + '" y="11.0">' + label + '</y:NodeLabel>'
    + '<y:Shape type="rectangle"/></y:ShapeNode></data></node>\n'
    + '<node id="n1"><data key="d6"><y:ShapeNode><y:Geometry height="40.0" width="80.0" x="300.0" y="100.0"/><y:Fill color="#FFFFFF" transparent="false"/>'
    + '<y:BorderStyle color="#000000" type="line" width="1.0"/><y:NodeLabel alignment="center" autoSizePolicy="content" fontFamily="Dialog" fontSize="12" fontStyle="plain" hasBackgroundColor="false" hasLineColor="false" height="18.0" horizontalTextPosition="center" iconTextGap="4" modelName="internal" modelPosition="c" textColor="#000000" verticalTextPosition="bottom" visible="true" width="70.0" x="5.0" y="11.0">PFKFB2 dimer</y:NodeLabel>'
    + '<y:Shape type="rectangle"/></y:ShapeNode></data></node>\n</graph>\n</graphml>\n';
}
function draw(label) {
  var r = yr.render(map(label), { DOMParser: DP });
  if (r.errors.length) return { err: r.errors.join(', ') };
  var w = +/<svg [^>]*width="(\d+)"/.exec(r.svg)[1];
  var texts = []; r.svg.replace(/<text [^>]*>([^<]*)<\/text>/g, function (m, t) { texts.push(t); });
  return { w: w, texts: texts };
}
var words = [], n = 0;
while (words.join('-').length < 530) words.push(['phospho', 'fructo', 'kinase', 'regulatory', 'subunit', 'isoform'][n++ % 6]);
var long = words.join('-');
var d = draw(long);
ok('530 letters: drawn', !d.err, d.err);
if (!d.err) {
  ok('530 letters: the picture under 600 wide', d.w < 600, d.w);
  var mine = d.texts.filter(function (t) { return t !== 'PFKFB2 dimer'; });
  ok('530 letters: on several lines', mine.length > 1, mine.length);
  ok('530 letters: every letter drawn, in order', mine.join('') === long, mine.join('').length + ' of ' + long.length);
  ok('530 letters: each line but the last ends at a hyphen', mine.slice(0, -1).every(function (t) { return /-$/.test(t); }), JSON.stringify(mine.slice(0, 3)));
}
var word = new Array(2001).join('x'), e = draw(word);
ok('2,000 letters with no break: drawn, the picture under 600 wide', !e.err && e.w < 600, e.err || e.w);
ok('2,000 letters with no break: every letter drawn', !e.err && e.texts.filter(function (t) { return t !== 'PFKFB2 dimer'; }).join('') === word);
var g = draw(new Array(61).join('y'));
ok('60 letters on a node 80 wide: one line, as the file has it', !g.err && g.texts.filter(function (t) { return t === new Array(61).join('y'); }).length === 1, JSON.stringify(g.texts));
var f = draw('PFKM protein');
ok('a name that fits: one line, as before', !f.err && f.texts.filter(function (t) { return t === 'PFKM protein'; }).length === 1 && f.texts.length === 2, JSON.stringify(f.texts));
console.log(bad ? bad + ' WRONG' : 'all ok');
process.exit(bad ? 1 : 0);
