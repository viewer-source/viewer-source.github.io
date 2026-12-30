// Writes the CellDesigner maps of tests/annotate-find.js (Find in Properties):
//   find-test.xml: AA, COX2, cPLA2, Sar1 and PKA on their own, no reaction
//   find-reaction.xml: AA made from phosphatidylcholine by PLA2G4A and used by PTGS1 to PGH2; COX2, identified as
//     MT-CO2 (P00403), catalysing arachidonic acid to prostaglandin H2
//   node tests/annotate/make-cd-find.js tests/annotate
var C = require('../../renderers/converter/cd_make.js'), fs = require('fs'), path = require('path');
function T(r) { return r && r.text != null ? r.text : r; }
function map(id, W, H) {
  var M = { t: T(C.compartment(C.empty({ id: id, W: W, H: H }), { name: 'cytosol', box: [20, 20, W - 40, H - 40] })), A: {} };
  M.sp = function (cls, name, box, key) { var r = C.species(M.t, { cls: cls, name: name, box: box }); M.t = r.text; M.A[key || name] = r.alias; return r.alias; };
  M.rx = function (a, b, cat) { var R = C.reaction(M.t, { from: M.A[a], to: M.A[b] }); M.t = R.text; M.t = T(C.modifier(M.t, R.reaction, M.A[cat], 'CATALYSIS')); };
  return M;
}
var out = process.argv[2];
var A = map('find_test', 900, 400);
A.sp('SIMPLE_MOLECULE', 'AA', [60, 80, 70, 30]);
A.sp('PROTEIN', 'COX2', [200, 80, 80, 40]);
A.sp('PROTEIN', 'cPLA2', [340, 80, 80, 40]);
A.sp('PROTEIN', 'Sar1', [480, 80, 80, 40]);
A.sp('PROTEIN', 'PKA', [620, 80, 80, 40]);
fs.writeFileSync(path.join(out, 'find-test.xml'), A.t);
var B = map('find_reaction', 900, 500);
B.sp('SIMPLE_MOLECULE', 'phosphatidylcholine', [40, 100, 150, 30]);
B.sp('SIMPLE_MOLECULE', 'AA', [360, 100, 70, 30]);
B.sp('SIMPLE_MOLECULE', 'PGH2', [700, 100, 80, 30]);
B.sp('PROTEIN', 'PLA2G4A', [180, 30, 90, 40]);
B.sp('PROTEIN', 'PTGS1', [520, 30, 80, 40]);
B.rx('phosphatidylcholine', 'AA', 'PLA2G4A');
B.rx('AA', 'PGH2', 'PTGS1');
B.sp('SIMPLE_MOLECULE', 'arachidonic acid', [60, 330, 120, 30]);
B.sp('SIMPLE_MOLECULE', 'prostaglandin H2', [600, 330, 130, 30]);
B.sp('PROTEIN', 'COX2', [340, 250, 80, 40]);
B.t = C.setIds(B.t, B.A.COX2, ['uniprot:P00403'], []);
B.rx('arachidonic acid', 'prostaglandin H2', 'COX2');
fs.writeFileSync(path.join(out, 'find-reaction.xml'), B.t);
console.log(JSON.stringify(A.A), JSON.stringify(B.A));
