// CellDesigner types SBGN does not have (notes/celldesigner-kinds.md in the working repository):
//   1. a drug drawn as CellDesigner's capsule whatever its identifiers, the file's DRUG kept; Replace with SBGN glyphs
//      (cd_make sbgnKinds) writes one with an identifier of a compound database (ChEBI, PubChem compound, KEGG compound,
//      DrugBank) as a simple molecule, drawn as the map's own citrate, and one with none, or another database's, as
//      unknown (the ellipse with no outline), its fill's role then an unknown's;
//   2. positive influence (POSITIVE_INFLUENCE, dashed too) drawn exactly as reduced physical stimulation.
//   node tests/cd-sbgn-look.js   (the demo's acly-celldesigner.xml)
var fs = require('fs'), path = require('path'), here = path.join(__dirname, '..');
var cdr = require(path.join(here, 'renderers/converter/cdrender.js')), DP = require('@xmldom/xmldom').DOMParser;
global.DOMParser = DP; global.cdrender = cdr;
var mk = require(path.join(here, 'renderers/converter/cd_make.js'));
var t = fs.readFileSync(path.join(here, 'test-maps/kept-for-tests/test-acly-celldesigner.xml'), 'utf8'), bad = 0, n = 0;
function is(what, ok) { n++; if (!ok) { bad++; console.log('WRONG ' + what); } }
function draw(x) { return cdr.render(x, { DOMParser: DP, classes: true }); }
var sp = /<species [^>]*name="citrate"[\s\S]*?<\/species>/.exec(t)[0];
function asDrug(id) {   // citrate made a drug, its identifier replaced by id ('' for none)
  var s = sp.replace(/<celldesigner:class>SIMPLE_MOLECULE</, '<celldesigner:class>DRUG<');
  s = id ? s.replace(/urn:miriam:obo\.chebi:CHEBI%3A16947/, id) : s.replace(/<rdf:li rdf:resource="urn:miriam:obo\.chebi:[^"]*"\/>/, '');
  return t.replace(sp, s);
}
var own = draw(t);
[['urn:miriam:obo.chebi:CHEBI%3A16947', true], ['urn:miriam:pubchem.compound:311', true], ['http://identifiers.org/drugbank/DB00945', true],
  ['urn:miriam:kegg.compound:C00158', true], ['urn:miriam:pubmed:123456', false], ['urn:miriam:pubchem.substance:311', false], ['', false]].forEach(function (c) {
  var x = asDrug(c[0]), svg = draw(x), w = mk.sbgnKinds(x).text, sv2 = draw(w), who = c[0] || 'no identifier';
  is('the file keeps DRUG (' + who + ')', /<celldesigner:class>DRUG</.test(x));
  is('drawn as CellDesigner\'s capsule with ' + who, svg !== own && /<path [^>]*class="c-metabolite"/.test(svg));
  if (c[1]) is('replaced: the simple molecule with ' + c[0], /<celldesigner:class>SIMPLE_MOLECULE</.test(w.slice(w.indexOf('name="citrate"'))) && sv2 === own);
  else is('replaced: unknown with ' + who + ', an ellipse with no outline', /<celldesigner:class>UNKNOWN</.test(w) && /<ellipse[^>]*stroke="none"/.test(sv2));
});
// 2. every reduced physical stimulation written as positive influence: the same drawing
var y = t.replace(/(["'>])REDUCED_PHYSICAL_STIMULATION(?=["'<])/g, '$1POSITIVE_INFLUENCE'), z = t.replace(/(["'>])REDUCED_PHYSICAL_STIMULATION(?=["'<])/g, '$1UNKNOWN_POSITIVE_INFLUENCE');
var u = t.replace(/(["'>])REDUCED_PHYSICAL_STIMULATION(?=["'<])/g, '$1UNKNOWN_REDUCED_PHYSICAL_STIMULATION');
if (y !== t) { is('positive influence drawn as physical stimulation', draw(y) === own); is('dashed positive influence drawn as the dashed stimulation', draw(z) === draw(u)); }
else console.log('note: acly has no reduced stimulation; part 2 skipped');
console.log(n + ' checks: ' + (bad ? bad + ' WRONG' : 'all right'));
process.exit(bad ? 1 : 0);
