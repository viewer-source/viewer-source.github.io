// The complexes MINERVA cannot export (editor/src/minerva.js minervaComplexes; notation matrix finding 53, MINERVA's
// issue M5), named by Download as MINERVA zip and as COMBINE archive: a complex with a unit of information or a
// multimer, in SBGN-ML and CellDesigner, against the probe files MINERVA 22.0.6 answered (500 for each one named,
// converted for each one not), and SBGN's neuronal muscle signaling example (500), in Node.
// The probe folder holds no CellDesigner form of aux-cx-unit-mt (its SBGN-ML form is checked).
//   node tests/minerva-complexes.js <clone of the data repository>
var fs = require('fs'), path = require('path'), es = require('esbuild');
var src = es.buildSync({ entryPoints: [path.join(__dirname, '..', 'editor', 'src', 'minerva.js')], bundle: true, format: 'cjs', write: false }).outputFiles[0].text;
var mod = { exports: {} }; new Function('module', 'exports', src)(mod, mod.exports); var M = mod.exports;
var data = process.argv[2], P = path.join(data, 'test-maps', 'minerva', 'aux-units-2026-12-18', 'probes'), bad = 0;
var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
var of = function (f) { return M.minervaComplexes(fs.readFileSync(f, 'utf8')); };
[['aux-cx-unit.sbgn', ['C']], ['aux-cx-unit-mt.sbgn', ['C']], ['aux-cxm-nounit.sbgn', ['C']], ['aux-cxm.sbgn', ['C']], ['aux-cx-plain.sbgn', []],
 ['aux-cxm-nounit.cd.xml', ['C']], ['aux-cxm.cd.xml', ['C']], ['aux-cx-plain.cd.xml', []], ['aux-cx-unit.cd.xml', []],
 ['aux-sc.sbgn', []], ['aux-mm.cd.xml', []]].forEach(function (c) {
  var r = of(path.join(P, c[0]));
  ok(c[0] + (c[1].length ? ': names ' + c[1].join(', ') : ': names none') + ' (MINERVA ' + (c[1].length ? '500' : 'converts') + ')', JSON.stringify(r) === JSON.stringify(c[1]), JSON.stringify(r));
});
var n = of(path.join(data, 'test-maps', 'sets', 'quick', 'neuronal_muscle_signaling.sbgn'));
ok('neuronal muscle signaling: its complexes with units named (MINERVA 500)', n.length > 0, JSON.stringify(n));
ok('a member\'s label not taken for its complex\'s', M.minervaComplexes('<sbgn><map><glyph class="complex" id="c"><bbox x="0" y="0" w="9" h="9"/><glyph class="macromolecule" id="a"><label text="A"/></glyph><glyph class="unit of information" id="u"><label text="mt:prot"/></glyph></glyph></map></sbgn>').join() === 'an unnamed complex');
console.log(bad ? bad + ' wrong' : 'all ok');
process.exit(bad ? 1 : 0);
