// Writes tests/annotate/process-test.xml, the CellDesigner map of tests/annotate-process.js: COX1 (by its name PTGS1
// identified) catalysing arachidonic acid to PGH2 (Rhea 23728, its one reaction that fits), and the same two
// chemicals turned by a reaction with no catalyst (Find lists from the chemicals alone).
//   node tests/annotate/make-cd-process.js tests/annotate/process-test.xml
var C = require('../../renderers/converter/cd_make.js'), fs = require('fs');
var t = C.empty({ id: 'annotate_process', W: 700, H: 520 });
function T(r) { return r && r.text != null ? r.text : r; }
t = T(C.compartment(t, { name: 'cytosol', box: [20, 20, 660, 480] }));
var A = {};
function sp(cls, name, box, key) { var r = C.species(t, { cls: cls, name: name, box: box }); t = r.text; A[key || name] = r.alias; return r.alias; }
sp('SIMPLE_MOLECULE', 'arachidonic acid', [60, 160, 110, 30], 'aa');
sp('SIMPLE_MOLECULE', 'PGH2', [480, 160, 80, 30], 'pgh2');
sp('PROTEIN', 'PTGS1', [280, 40, 80, 40], 'cox1');
sp('SIMPLE_MOLECULE', 'arachidonic acid', [60, 360, 110, 30], 'aa2');
sp('SIMPLE_MOLECULE', 'PGH2', [480, 360, 80, 30], 'pgh22');
t = C.setIds(t, A.aa, ['chebi:CHEBI:15843'], []);
t = C.setIds(t, A.pgh2, ['chebi:CHEBI:15554'], []);
t = C.setIds(t, A.aa2, ['chebi:CHEBI:15843'], []);
t = C.setIds(t, A.pgh22, ['chebi:CHEBI:15554'], []);
t = C.setIds(t, A.cox1, ['uniprot:P23219'], []);
var R = C.reaction(t, { from: A.aa, to: A.pgh2 }); t = R.text;
t = T(C.modifier(t, R.reaction, A.cox1, 'CATALYSIS'));
var R2 = C.reaction(t, { from: A.aa2, to: A.pgh22 }); t = R2.text;
fs.writeFileSync(process.argv[2], t);
console.log(JSON.stringify(A), R.reaction, R2.reaction);
