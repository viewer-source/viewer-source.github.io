// Annotate's engines and writers under Node (notes/annotate-design.md, Tests): the first layer's exact matches on the
// sample tables (tests/annotate/tables/, cut by tools/annotation/tables.js --sample from tests/annotate/names.txt), and
// the writers of the qualifiers and the notes line in CellDesigner (cd_make setQual, noteLine) and SBGN-ML
// (sbgn_edit setIds with isEncodedBy and hasProperty, noteLine, written by write()).
//   node tests/annotate-match.js
var fs = require('fs'), path = require('path');
var here = path.join(__dirname, '..'), conv = path.join(here, 'renderers/converter');
var T = require(path.join(here, 'renderers/annotation/tables.js')), M = require(path.join(here, 'renderers/annotation/match.js'));
var mk = require(path.join(conv, 'cd_make.js')), se = require(path.join(conv, 'sbgn_edit.js')), rd = require(path.join(conv, 'sbgnml_read.js'));
var DP = require('@xmldom/xmldom').DOMParser, opt = { DOMParser: DP };
var bad = 0, n = 0;
function ok(c, s) { n++; if (!c) { bad++; console.log('FAIL', s); } }
function eq(a, b, s) { ok(JSON.stringify(a) === JSON.stringify(b), s + ': ' + JSON.stringify(a) + ' not ' + JSON.stringify(b)); }

var dir = path.join(__dirname, 'annotate/tables'), texts = {};
T.NAMES.forEach(function (k) { var f = path.join(dir, k + '.tsv'); if (fs.existsSync(f)) texts[k] = fs.readFileSync(f, 'utf8'); });
var ix = T.index(texts);

function run0(items) { return require(path.join(here, 'renderers/annotation/layer2.js')).planAll(items, [], ix, {}); }
// 1. exact matches
var P = M.exact('protein', 'PTGS1', ix, []);
eq(P && P.is, ['uniprot:P23219'], 'PTGS1 is');
ok(P && P.encodedBy.indexOf('hgnc:9604') >= 0 && P.encodedBy.indexOf('ncbigene:5742') >= 0 && P.encodedBy.indexOf('hgnc.symbol:PTGS1') >= 0, 'PTGS1 isEncodedBy holds HGNC, its symbol and NCBI Gene');
eq(P && P.property, [], 'PTGS1: no EC number written (hasProperty)');
eq(M.exact('protein', 'ptgs1', ix, []) && M.exact('protein', 'ptgs1', ix, []).is, ['uniprot:P23219'], 'case aside');
eq(M.exact('gene', 'PTGS1', ix, []).encodedBy, [], 'a gene: no isEncodedBy');
ok(M.exact('gene', 'PTGS1', ix, []).is.indexOf('hgnc:9604') >= 0, 'a gene: HGNC under is');
eq(M.exact('molecule', 'arachidonic acid', ix, []).is, ['chebi:CHEBI:15843'], 'arachidonic acid');
eq(M.exact('molecule', 'AA', ix, []), null, 'AA: no exact name, nothing');
eq(M.exact('molecule', 'leucine', ix, []), null, 'leucine: ChEBI has L- and D-leucine, nothing');
eq(M.exact('molecule', 'L-leucine', ix, []).is, ['chebi:CHEBI:15603'], 'L-leucine: written');
eq(M.exact('molecule', 'mevalonate', ix, []), null, 'mevalonate: (R)-mevalonate a part, nothing');
eq(M.exact('molecule', 'UDP-D-glucose', ix, []), null, 'UDP-D-glucose: UDP-alpha-D-glucose below it, nothing');
eq(M.exact('molecule', 'phosphatidylcholine', ix, []), null, 'phosphatidylcholine: a class, nothing');
eq(M.exact('molecule', 'sterol', ix, []), null, 'sterol: a class, nothing');
eq(run0([{ id: 'm', kind: 'molecule', label: 'mevalonate', keys: [], members: [], nodes: ['m'] }]).m, undefined, 'mevalonate: no charged-form write either');
eq(M.exact('compartment', 'cytosol', ix, []).is, ['go:GO:0005829'], 'cytosol');
eq(M.exact('phenotype', 'apoptotic process', ix, []).is, ['go:GO:0006915'], 'apoptotic process');
eq(M.exact('protein', 'AKT', ix, []), null, 'a family label: nothing');
eq(M.exact('protein', 'HSP90', ix, []), null, 'HSP90: no approved symbol, nothing');
eq(M.exact('protein', 'PTGS1', ix, ['uniprot:P23219']), null, 'an item holding UniProt: left as it is');
eq(M.exact('protein', 'PTGS1', ix, ['hgnc.symbol:PTGS2']), null, 'an item holding any of its kind: left');
eq(M.exact('molecule', 'ATP', ix, ['pubchem.compound:5957']), null, 'a chemical holding PubChem: left');
var sm = ['SMAD2', 'SMAD3', 'SMAD4'].map(function (s) { return M.exact('protein', s, ix, []).is; });
eq(M.complex(sm, ix, []), { is: ['complexportal:CPX-1'], encodedBy: [], property: [] }, 'SMAD2, SMAD3, SMAD4: CPX-1');
eq(M.complex([sm[0], sm[2]], ix, []).is, ['complexportal:CPX-3208'], 'SMAD2, SMAD4: CPX-3208');
eq(M.complex([sm[0], []], ix, []), null, 'a member unidentified: nothing');
eq(M.complex([sm[0], sm[1]], ix, []), null, 'no entry of those members: nothing');

// 2. CellDesigner: qualifiers and the notes line, on a species, a complex's member and a compartment
var t = mk.empty({ W: 800, H: 600 }), c = mk.compartment(t, { name: 'cytosol', box: [20, 20, 700, 500] }); t = c.text;
var s1 = mk.species(t, { cls: 'PROTEIN', name: 'PTGS1', box: [100, 100] }); t = s1.text;
var cx = mk.species(t, { cls: 'COMPLEX', name: 'cx', box: [300, 100] }); t = cx.text;
var m1 = mk.species(t, { cls: 'PROTEIN', name: 'SMAD2', box: [310, 120], complex: cx.alias }); t = m1.text;
var t0 = t;
t = mk.setIds(t, s1.alias, ['uniprot:P23219'], []);
t = mk.setQual(t, s1.alias, 'bqbiol:isEncodedBy', ['hgnc:9604', 'ncbigene:5742']);
t = mk.setQual(t, s1.alias, 'bqbiol:hasProperty', ['ec-code:1.14.99.1']);
t = mk.noteLine(t, s1.alias, 'Annotated automatically:', 'uniprot:P23219 hgnc:9604 (2026-12-27)');
var L = mk.idsOf(t, s1.alias).links.map(function (x) { return x.q + ' ' + x.key; });
eq(L, ['bqbiol:is uniprot:P23219', 'bqbiol:isEncodedBy hgnc:9604', 'bqbiol:isEncodedBy ncbigene:5742', 'bqbiol:hasProperty ec-code:1.14.99.1'], 'CellDesigner: the links read back by qualifier');
ok(/urn:miriam:ec-code:1\.14\.99\.1/.test(t) && /urn:miriam:ncbigene:5742/.test(t), 'CellDesigner: MIRIAM URNs');
ok(/Annotated automatically: uniprot:P23219 hgnc:9604 \(2026-12-27\)/.test(t), 'CellDesigner: the notes line');
var t2 = mk.noteLine(t, s1.alias, 'Annotated automatically:', 'go:GO:1 (2026-12-28)');
ok(/Annotated automatically: go:GO:1 \(2026-12-28\)/.test(t2) && !/hgnc:9604 \(2026-12-27\)/.test(t2), 'CellDesigner: the line replaced, not added twice');
ok(mk.setQual(t, s1.alias, 'bqbiol:isEncodedBy', ['hgnc:9604']) === t, 'CellDesigner: a key there already is not written twice');
t = mk.setIds(t, m1.alias, ['uniprot:Q15796'], []);
t = mk.noteLine(t, m1.alias, 'Annotated automatically:', 'uniprot:Q15796 (2026-12-27)');
eq(mk.idsOf(t, m1.alias).links.map(function (x) { return x.key; }), ['uniprot:Q15796'], 'CellDesigner: a member\'s own');
ok(/Annotated automatically: uniprot:Q15796/.test(t), 'CellDesigner: a member\'s notes line');
t = mk.setIds(t, c.alias, ['go:GO:0005829'], []);
t = mk.noteLine(t, c.alias, 'Annotated automatically:', 'go:GO:0005829 (2026-12-27)');
eq(mk.idsOf(t, c.alias).links.map(function (x) { return x.key; }), ['go:GO:0005829'], 'CellDesigner: a compartment\'s');
var doc = new DP({ onError: function (l, m) { if (l !== 'warning') ok(false, 'CellDesigner: XML ' + m); } }).parseFromString(t, 'application/xml');
ok(doc && doc.documentElement.localName === 'sbml', 'CellDesigner: the file parses');
ok(t0 !== t, 'CellDesigner: changed');

// 3. SBGN-ML: the editor's GraphML of a small file, the properties set, write() puts them in the file
var sb = '<?xml version="1.0" encoding="UTF-8"?>\n<sbgn xmlns="http://sbgn.org/libsbgn/0.3">\n  <map id="m" language="process description">\n' +
  '    <glyph id="g1" class="macromolecule">\n      <label text="PTGS1"/>\n      <bbox x="10" y="10" w="80" h="40"/>\n    </glyph>\n' +
  '    <glyph id="g2" class="simple chemical">\n      <label text="arachidonic acid"/>\n      <bbox x="200" y="10" w="40" h="40"/>\n    </glyph>\n  </map>\n</sbgn>\n';
var g = rd.graphml(sb, opt).text, gs = g;
gs = se.setIds(gs, 'g1', ['uniprot:P23219'], opt, 'is');
gs = se.setIds(gs, 'g1', ['hgnc:9604', 'ncbigene:5742'], opt, 'isEncodedBy');
gs = se.setIds(gs, 'g1', ['ec-code:1.14.99.1'], opt, 'hasProperty');
gs = se.noteLine(gs, 'g1', 'Annotated automatically:', 'uniprot:P23219 hgnc:9604 (2026-12-27)', opt);
gs = se.setIds(gs, 'g2', ['chebi:CHEBI:15843'], opt, 'is');
var out = se.write(sb, gs, opt);
ok(/identifiers\.org\/uniprot:P23219/.test(out) && /<bqbiol:isEncodedBy/.test(out) && /identifiers\.org\/ncbigene:5742/.test(out) && /<bqbiol:hasProperty/.test(out) && /identifiers\.org\/ec-code:1\.14\.99\.1/.test(out), 'SBGN-ML: the three qualifiers written');
ok(/Annotated automatically: uniprot:P23219 hgnc:9604 \(2026-12-27\)/.test(out), 'SBGN-ML: the notes line written');
ok(/CHEBI:15843/.test(out), 'SBGN-ML: the chemical');
var back = se.idsOf(rd.graphml(out, opt).text, out, 'g1', opt).map(function (x) { return x.q + ' ' + x.key; });
ok(back.indexOf('bqbiol:isEncodedBy ncbigene:5742') >= 0 && back.indexOf('bqbiol:hasProperty ec-code:1.14.99.1') >= 0 && back.indexOf('bqbiol:is uniprot:P23219') >= 0, 'SBGN-ML: read back from the file: ' + back.join(', '));
ok(se.write(sb, g, opt) === sb, 'SBGN-ML: nothing set, the file as it was');
var out2 = se.write(out, se.noteLine(rd.graphml(out, opt).text, 'g1', 'Annotated automatically:', 'go:GO:1 (2026-12-28)', opt), opt);
ok((out2.match(/Annotated automatically:/g) || []).length === 1 && /go:GO:1 \(2026-12-28\)/.test(out2), 'SBGN-ML: the line replaced, not added twice');

// 3. the second layer (renderers/annotation/layer2.js), the method's unit cases, on the sample tables
var L2 = require(path.join(here, 'renderers/annotation/layer2.js'));
function it(id, kind, label, keys, members) { return { id: id, kind: kind, label: label, keys: keys || [], members: members || [], nodes: [id] }; }
function run(items, procs, I) { return L2.planAll(items, procs, I || ix, {}); }
var W = run([it('c', 'protein', 'COX2'), it('aa', 'molecule', 'arachidonic acid', ['chebi:CHEBI:15843']), it('h2', 'molecule', 'PGH2', ['chebi:CHEBI:15554'])],
  [{ ins: ['aa'], outs: ['h2'], cats: ['c'] }]);
eq(W.c && W.c.is, ['uniprot:P35354'], 'COX2 catalysing arachidonic acid: PTGS2 by its reaction');
eq(W.c && W.c.tier, 'reaction', 'COX2: the reaction tier');
eq(run([it('c', 'protein', 'COX2')], []).c, undefined, 'COX2 with no process: two genes, nothing');
eq(run([it('m', 'protein', 'CaM')], []).m, undefined, 'CaM: nothing');
ok(L2.family('Sar1', ix) && L2.family('HSP90', ix), 'Sar1 and HSP90: families');
ok(!L2.family('COX2', ix), 'COX2 is no family (COX20 is no member)');
var A2 = run([it('p', 'protein', 'cPLA2', ['uniprot:P47712']), it('k', 'protein', 'COX-1', ['uniprot:P23219']), it('pc', 'molecule', 'phosphatidylcholine', ['chebi:CHEBI:57643']),
  it('aa', 'molecule', 'AA'), it('g2', 'molecule', 'PGG2', ['chebi:CHEBI:82629'])],
  [{ ins: ['pc'], outs: ['aa'], cats: ['p'] }, { ins: ['aa'], outs: ['g2'], cats: ['k'] }]);
eq(A2.aa && A2.aa.is, ['chebi:CHEBI:15843'], 'AA between cPLA2 and COX-1: arachidonic acid, the neutral entry');
eq(run([it('aa', 'molecule', 'AA')], []).aa, undefined, 'AA with no process: nothing');
eq(run([it('pc', 'molecule', 'PC')], []).pc, undefined, 'PC with no catalyst: nothing');
var S = run([it('x', 'complex', '', [], ['s2', 's4']), it('s2', 'protein', 'SMAD2'), it('s4', 'protein', 'SMAD4')], []);
eq(S.x && S.x.is, ['complexportal:CPX-3208'], 'a complex of exactly SMAD2 and SMAD4');
eq(run([it('x', 'complex', '', [], ['s2', 'u']), it('s2', 'protein', 'SMAD2'), it('u', 'protein', 'unknownthing')], []).x, undefined, 'a complex with a member unknown: nothing');
// learned names: one identity on every map, the open map's pairs counted; maps that disagree give nothing
var IL = Object.assign({}, ix, { learned: T.index({}, [{ label: 'COX-2', kind: 'protein', keys: ['hgnc:9605'], map: 'm1' }]).learned });
eq(run([it('c', 'protein', 'COX-2')], [], IL).c.is, ['uniprot:P35354'], 'learned: COX-2 as on another map');
var ID = Object.assign({}, ix, { learned: T.index({}, [{ label: 'COX-2', kind: 'protein', keys: ['hgnc:9605'], map: 'm1' }, { label: 'COX-2', kind: 'protein', keys: ['hgnc:7421'], map: 'm2' }]).learned });
eq(run([it('c', 'protein', 'COX-2')], [], ID).c, undefined, 'learned: maps that disagree give nothing');
var IF = Object.assign({}, ix, { learned: T.index({}, [{ label: 'COX2', kind: 'protein', keys: L2.identity('protein', ['hgnc:9605', 'hgnc:7421'], ix), map: 'm1' }]).learned });
eq(run([it('c', 'protein', 'COX2'), it('aa', 'molecule', 'arachidonic acid', ['chebi:CHEBI:15843']), it('h2', 'molecule', 'PGH2', ['chebi:CHEBI:15554'])],
  [{ ins: ['aa'], outs: ['h2'], cats: ['c'] }], IF).c, undefined, 'learned as a family (several genes on another map): no tier writes it, its reaction neither');
eq(L2.identity('molecule', ['chebi:CHEBI:32395'], ix), ['chebi:CHEBI:15843'], 'arachidonate and arachidonic acid one chemical');
eq(run([it('aa', 'molecule', 'arachidonic acid', ['chebi:CHEBI:32395'])], []).aa, undefined, 'an item the curator identified is left as it is');

console.log(bad ? bad + ' of ' + n + ' failed' : 'annotate-match: ' + n + ' checks passed');
process.exit(bad ? 1 : 0);
