// renderers/converter/sbgnml_read.js: the sites a glyph's extension keeps (its properties, as the converter's writer keeps
// them) come back as they were written. A family's members keep their sites one to a line, though the glyph's note gives
// them on one line for the tools that show notes.
//   node tests/sbgnml-read-ptm.js
var path = require('path'), sr = require(path.join(__dirname, '..', 'renderers/converter/sbgnml_read.js'));
var DP = require('@xmldom/xmldom').DOMParser;
var RDF = 'xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns:bqbiol="http://biomodels.net/biology-qualifiers/"';
function glyph(id, label, notes, links, props, svs) {
  return '<glyph class="macromolecule" id="' + id + '">' +
    (notes ? '<notes><html xmlns="http://www.w3.org/1999/xhtml"><body>' + notes + '</body></html></notes>' : '') +
    '<extension><annotation><rdf:RDF ' + RDF + '><rdf:Description rdf:about="#' + id + '">' + links + '</rdf:Description></rdf:RDF></annotation>' +
    '<properties xmlns="https://viewer-source.github.io/ns/drawing">' + props.map(function (p) { return '<property name="' + p[0] + '">' + p[1] + '</property>'; }).join('') + '</properties></extension>' +
    '<label text="' + label + '"/><bbox x="0" y="0" w="80" h="40"/>' +
    (svs || []).map(function (s, k) { return '<glyph class="state variable" id="' + id + '_sv' + k + '"><state value="' + s + '"/><bbox x="0" y="30" w="32.5" h="15"/></glyph>'; }).join('') + '</glyph>';
}
function read(g) {
  var M = sr.read('<?xml version="1.0"?><sbgn xmlns="http://sbgn.org/libsbgn/0.3"><map id="m" language="process description">' + g + '</map></sbgn>', { DOMParser: DP }), out = null;
  M.nodes.forEach(function (d) { out = d.data; });
  return out;
}
var bad = 0;
function check(what, got, want) {
  if (got === want) console.log('ok    ' + what);
  else { bad++; console.log('WRONG ' + what + ': ' + JSON.stringify(got) + ', want ' + JSON.stringify(want)); }
}
// 1. a family's members (AKT, as the converter writes it): the note's one-line sites do not replace the property's lines
var akt = read(glyph('n7', 'AKT', 'AKT1: P@S473 P@T308\nAKT2: P@S474 P@T309',
  '<bqbiol:hasVersion><rdf:Bag><rdf:li rdf:resource="http://identifiers.org/hgnc.symbol:AKT1"/><rdf:li rdf:resource="http://identifiers.org/uniprot:P31749"/>' +
  '<rdf:li rdf:resource="http://identifiers.org/hgnc.symbol:AKT2"/><rdf:li rdf:resource="http://identifiers.org/uniprot:P31751"/></rdf:Bag></bqbiol:hasVersion>',
  [['Member annotation', '[{"symbol": "AKT1", "props": [["HGNC symbol", "AKT1"], ["UniProt", "P31749"], ["PTM", "P@S473\\nP@T308"]]}, {"symbol": "AKT2", "props": [["HGNC symbol", "AKT2"], ["UniProt", "P31751"], ["PTM", "P@S474\\nP@T309"]]}]']], ['P', 'P']));
var members = JSON.parse(akt['Member annotation'] || '[]').map(function (m) { return (m.props.filter(function (x) { return x[0] === 'PTM'; })[0] || [])[1]; });
check('AKT1 keeps its two sites on two lines', members[0], 'P@S473\nP@T308');
check('AKT2 keeps its two sites on two lines', members[1], 'P@S474\nP@T309');
// 2. a site-less line (PCK1's Ub, F069): kept in the extension's PTM, the site links merged in without dropping any
var site = '<bqbiol:hasProperty><rdf:Bag><rdf:li rdf:resource="urn:sbgn:site:n9_sv0:P@S90"/></rdf:Bag></bqbiol:hasProperty>';
check('PCK1 keeps Ub beside its site', read(glyph('n9', 'PCK1', '', site, [['PTM', 'Ub\nP@S90']], ['P'])).PTM, 'Ub\nP@S90');
check('a site link the property lacks is added after its lines', read(glyph('n9', 'PCK1', '', site, [['PTM', 'Ub']], ['P'])).PTM, 'Ub\nP@S90');
check('a property alone', read(glyph('n9', 'PCK1', '', '', [['PTM', 'Ub']])).PTM, 'Ub');
if (bad) { console.log(bad + ' wrong'); process.exit(1); }
console.log('all ok');
