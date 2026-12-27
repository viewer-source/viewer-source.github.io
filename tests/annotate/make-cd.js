// Writes tests/annotate/annotate-test.xml, the CellDesigner map tests/annotate.js annotates: node tests/annotate/make-cd.js tests/annotate/annotate-test.xml
var C = require('../../renderers/converter/cd_make.js'), fs = require('fs');
var t = C.empty({ id: 'annotate_test', W: 900, H: 600 });
function T(r) { return r && r.text != null ? r.text : r; }
t = T(C.compartment(t, { name: 'cytosol', box: [20, 20, 860, 560] }));
var A = {};
function sp(cls, name, box) { var r = C.species(t, { cls: cls, name: name, box: box }); t = r.text; A[name] = r.alias; return r.alias; }
sp('PROTEIN', 'PTGS1', [60, 80, 80, 40]);
sp('SIMPLE_MOLECULE', 'arachidonic acid', [200, 80, 90, 30]);
sp('SIMPLE_MOLECULE', 'AA', [340, 80, 70, 30]);
sp('PROTEIN', 'PTGS2', [460, 80, 80, 40]);
t = C.setIds(t, A.PTGS2, ['uniprot:P35354'], []);
sp('PHENOTYPE', 'apoptotic process', [600, 80, 120, 40]);
var cx = sp('COMPLEX', 'SMAD complex', [60, 250, 360, 120]);
['SMAD2', 'SMAD3', 'SMAD4'].forEach(function (n, k) { var a = sp('PROTEIN', n, [80 + k * 110, 290, 90, 40]); t = T(C.join(t, a, cx)); });
fs.writeFileSync(process.argv[2], t);
console.log(JSON.stringify(A), Object.keys(A).map(function (n) { var I = C.aliasInfo(t, A[n]); return n + ':' + I.cls + ':' + I.complex + ':' + I.id; }).join(' '));
