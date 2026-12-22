// A CellDesigner reaction's Cardinality rows (cd_make.participants, read by create.js rxCounts) name each reactant and
// product as Properties' Name row shows it: CellDesigner's codes read back (_space_, _alpha_), a line break (_br_) a
// space, &amp; and the other XML escapes as typed; a species' id where it has no name. Node, no browser.
//   node tests/cd-participant-names.js
var path = require('path'), mk = require(path.join(__dirname, '..', 'renderers/converter/cd_make.js'));
var bad = 0, ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (v ? '' : '  ' + more)); };
var t = mk.empty(), A = mk.species(t, { cls: 'PROTEIN', name: 'A', box: [100, 100] }); t = A.text;
var B = mk.species(t, { cls: 'PROTEIN', name: 'B', box: [400, 100] }); t = B.text;
var C = mk.species(t, { cls: 'SIMPLE_MOLECULE', name: 'C', box: [250, 300] }); t = C.text;
t = mk.rename(t, A.alias, 'PKA cat\nα & "q" <x>');
t = mk.rename(t, B.alias, 'two\nlines');
var r = mk.reaction(t, { type: 'STATE_TRANSITION', from: A.alias, to: B.alias }); t = r.text;
t = mk.product(t, r.reaction, C.alias).text;
var P = mk.participants(t, r.reaction), names = P.map(function (p) { return p.name; });
ok('three rows, reactant first', P.length === 3, JSON.stringify(P));
ok('a line break shown as a space, codes and escapes read back', names[0] === 'PKA cat α & "q" <x>', JSON.stringify(names[0]));
ok('the base product\'s line break a space', names[1] === 'two lines', JSON.stringify(names[1]));
ok('an added product by its name', names[2] === 'C', JSON.stringify(names[2]));
ok('no row keeps _br_', !names.some(function (n) { return /_br_/.test(n); }), JSON.stringify(names));
console.log(bad ? bad + ' wrong' : 'all ok');
process.exit(bad ? 1 : 0);
