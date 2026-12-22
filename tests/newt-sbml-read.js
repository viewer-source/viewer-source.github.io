// Newt's SBML-type maps (map language sbml: Newt's SBML palette, CellDesigner's classes) read by sbgnml_read.js as the
// converter's sbgnml.read reads them (its docs/SBGNML.md, Newt's SBML maps): every class drawn as its SBGN glyph, with
// its unit, state, dashed border and count, a residue variable a state variable of its site, a binding region left out
// and said, the unknown gate a ? gate; and the GraphML written for every glyph, so none opens empty.
//   node tests/newt-sbml-read.js
// Files: tests/newt-sbml/newt-sbml-classes.sbgn (written by Newt's own writer, every class) and PTK6_Activates_STAT3.nwt
// (one of Newt's SBML samples).
var fs = require('fs'), path = require('path');
var sr = require(path.join(__dirname, '..', 'renderers/converter/sbgnml_read.js'));
var DP = require('@xmldom/xmldom').DOMParser;
var dir = path.join(__dirname, 'newt-sbml'), bad = 0, n = 0;
function check(ok, what) { n++; if (!ok) { bad++; console.log('WRONG ' + what); } }
function read(f) { return sr.read(fs.readFileSync(path.join(dir, f), 'utf8'), { DOMParser: DP }); }

var m = read('newt-sbml-classes.sbgn'), by = {};
m.nodes.forEach(function (d) { by[d.labels[0]] = d; });
var want = {   // label: [kind, states, units, dashed, count, undrawn unit]
  PROTEIN: ['Macromolecule', ['@Y705', 'active'], [], false, 1, ''],
  RECEPTOR: ['Macromolecule', [], [], true, 1, ''],
  ION_CHANNEL: ['Macromolecule', [], [], false, 2, ''],
  TRUNCATED_PROTEIN: ['Macromolecule', ['@S10'], ['mt:prot'], false, 1, 'truncated'],
  GENE: ['NucleicAcidFeature', [], ['ct:gene'], false, 1, ''],
  RNA: ['NucleicAcidFeature', [], ['ct:mRNA'], false, 1, ''],
  SIMPLE_MOLECULE: ['SimpleChemical', [], [], false, 1, ''],
  ION: ['SimpleChemical', [], [], false, 1, ''],
  UNKNOWN_MOLECULE: ['UnspecifiedEntity', [], [], false, 1, ''],
  DRUG: ['UnspecifiedEntity', [], [], false, 1, ''],   // no compound identifier
  PHENOTYPE_SBML: ['Phenotype', [], [], false, 1, ''],
  DEGRADATION: ['EmptySet', [], [], false, 1, ''],
  CPLX: ['Complex', [], [], false, 1, ''],
  '?': ['Operator', [], [], false, 1, '']
};
Object.keys(want).forEach(function (k) {
  var d = by[k], w = want[k];
  if (!d) { check(false, k + ': not read'); return; }
  check(d.kind === w[0], k + ': kind ' + d.kind + ', expected ' + w[0]);
  check(JSON.stringify(d.states.map(function (s) { return s[0]; })) === JSON.stringify(w[1]), k + ': states ' + JSON.stringify(d.states.map(function (s) { return s[0]; })));
  check(JSON.stringify(d.units) === JSON.stringify(w[2]), k + ': units ' + JSON.stringify(d.units));
  check(!!d.dashed === w[3], k + ': dashed ' + !!d.dashed);
  check(d.count === w[4], k + ': count ' + d.count);
  check((d.data['Unit of information'] || '') === w[5], k + ': undrawn unit ' + JSON.stringify(d.data['Unit of information']));
});
check(m.nodes.size === 18, 'glyphs read: ' + m.nodes.size + ', expected 18');
check(Array.from(m.nodes.values()).filter(function (d) { return d.kind === 'Process'; }).length === 3, 'three processes (truncated process one of them)');
check(m.messages.some(function (x) { return x[0] === 'left out' && /^binding region: 1 left out/.test(x[1]); }), 'the binding region said as left out');
var g = sr.graphml(fs.readFileSync(path.join(dir, 'newt-sbml-classes.sbgn'), 'utf8'), { DOMParser: DP }).text;
check((g.match(/<node /g) || []).length === 18, 'GraphML nodes: ' + (g.match(/<node /g) || []).length);
check(/<y:BorderStyle[^>]*type="dashed"/.test(g), 'the hypothetical receptor drawn dashed in the GraphML');
check(/>ct:gene</.test(g) && />ct:mRNA</.test(g), 'the gene and RNA units drawn');

var p = read('PTK6_Activates_STAT3.nwt'), kinds = {};
p.nodes.forEach(function (d) { kinds[d.kind] = (kinds[d.kind] || 0) + 1; });
check(p.nodes.size >= 20 && kinds.Macromolecule >= 5 && kinds.Complex >= 1 && kinds.Process >= 1, 'PTK6: glyphs ' + JSON.stringify(kinds));
check(!p.messages.some(function (x) { return x[0] === 'left out' && /^(protein|gene|complex sbml|simple molecule)\b/.test(x[1]); }), 'PTK6: no class left out ' + JSON.stringify(p.messages));
check(p.arcs.length > 0 && p.arcs.every(function (a) { return p.nodes.has(a.source) && p.nodes.has(a.target); }), 'PTK6: every line joins two glyphs read');

console.log(bad ? bad + ' of ' + n + ' checks wrong' : 'all ' + n + ' checks ok');
process.exit(bad ? 1 : 0);
