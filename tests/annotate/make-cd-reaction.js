// Writes tests/annotate/annotate-reaction.xml, the CellDesigner map of layer 2's reaction tier in tests/annotate.js:
// COX2 (two genes by its name) catalysing arachidonic acid to PGH2, both identified; leucine (ChEBI's entry open).
//   node tests/annotate/make-cd-reaction.js tests/annotate/annotate-reaction.xml
var C = require('../../renderers/converter/cd_make.js'), fs = require('fs');
var t = C.empty({ id: 'annotate_reaction', W: 700, H: 400 });
function T(r) { return r && r.text != null ? r.text : r; }
t = T(C.compartment(t, { name: 'cytosol', box: [20, 20, 660, 360] }));
var A = {};
function sp(cls, name, box) { var r = C.species(t, { cls: cls, name: name, box: box }); t = r.text; A[name] = r.alias; return r.alias; }
sp('SIMPLE_MOLECULE', 'arachidonic acid', [60, 160, 110, 30]);
sp('SIMPLE_MOLECULE', 'PGH2', [480, 160, 80, 30]);
sp('PROTEIN', 'COX2', [280, 40, 80, 40]);
sp('SIMPLE_MOLECULE', 'leucine', [280, 300, 80, 30]);
t = C.setIds(t, A['arachidonic acid'], ['chebi:CHEBI:15843'], []);
t = C.setIds(t, A.PGH2, ['chebi:CHEBI:15554'], []);
var R = C.reaction(t, { from: A['arachidonic acid'], to: A.PGH2 }); t = R.text;
t = T(C.modifier(t, R.reaction, A.COX2, 'CATALYSIS'));
fs.writeFileSync(process.argv[2], t);
console.log(JSON.stringify(A), R.reaction);
