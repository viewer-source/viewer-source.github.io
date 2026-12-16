// A join of three versions of an SBGN-ML map (editor/src/merge.js with sbjoin.js, as core.js joins) where a line comes
// from one side and the glyph it ends at from the other: the end is put back on the glyph at the offset its own side
// had, so a catalysis whose process was moved on the other side still ends on the process (the case: a session's
// rewrite of a map joined with the owner's save left two catalyses ending where the processes had been). Under Node, on
// a small map written here: the line from mine and the glyph from theirs, the other way round, an end at a port of a
// process moved, both from one side (nothing changed, byte for byte as the join alone), and a GraphML file (no edits).
//   node tests/merge-line-ends.js
var fs = require('fs'), path = require('path');
var esb = require(require.resolve('esbuild', { paths: [path.join(__dirname, '..')] }));
function load(f) { var s = esb.transformSync(fs.readFileSync(path.join(__dirname, '../editor/src', f), 'utf8'), { format: 'cjs' }).code, M = { exports: {} }; new Function('module', 'exports', s)(M, M.exports); return M.exports; }
var merge3 = load('merge.js').merge3, fits = [load('sbjoin.js').sbJoinEnds], bad = 0;
function ok(what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (v ? '' : '  ' + (more || ''))); }

var BASE = '<?xml version="1.0" encoding="UTF-8"?>\n<sbgn xmlns="http://sbgn.org/libsbgn/0.3">\n  <map language="process description">\n' +
  '    <glyph id="s" class="simple chemical">\n      <label text="A"/>\n      <bbox x="100" y="100" w="40" h="40"/>\n    </glyph>\n' +
  '    <glyph id="p" class="process" orientation="horizontal">\n      <bbox x="200" y="110" w="20" h="20"/>\n' +
  '      <port id="p.1" x="190" y="120"/>\n      <port id="p.2" x="230" y="120"/>\n    </glyph>\n' +
  '    <glyph id="e" class="macromolecule">\n      <label text="E"/>\n      <bbox x="172" y="40" w="76" h="34"/>\n    </glyph>\n' +
  '    <arc id="c" class="catalysis" source="e" target="p">\n      <start x="210" y="74"/>\n      <end x="210" y="110"/>\n    </arc>\n' +
  '    <arc id="u" class="consumption" source="s" target="p.1">\n      <start x="140" y="120"/>\n      <end x="190" y="120"/>\n    </arc>\n' +
  [1, 2, 3, 4, 5, 6, 7, 8].map(function (i) { return '    <glyph id="x' + i + '" class="simple chemical">\n      <label text="X' + i + '"/>\n      <bbox x="' + (400 + 60 * i) + '" y="' + (300 + 10 * i) + '" w="40" h="40"/>\n    </glyph>\n'; }).join('') +
  '  </map>\n</sbgn>\n';   // x1 to x8 unmoved, so a move of a few glyphs is not taken for a shift of the whole map (merge.js frame)
// x and y of the element at the head of the part of t that starts with head (a tag and its id), and of its child tag
function set(t, head, child, xy) {
  var a = t.indexOf(head); if (a < 0) throw new Error('no ' + head);
  var at = child ? t.indexOf('<' + child + ' ', a) : a, gt = t.indexOf('>', at);
  return t.slice(0, at) + t.slice(at, gt).replace(/\sx="[^"]*"/, ' x="' + xy[0] + '"').replace(/\sy="[^"]*"/, ' y="' + xy[1] + '"') + t.slice(gt);
}
function get(t, head, child) {
  var a = t.indexOf(head), at = t.indexOf('<' + child + ' ', a), tag = t.slice(at, t.indexOf('>', at));
  return [parseFloat(/\sx="([^"]*)"/.exec(tag)[1]), parseFloat(/\sy="([^"]*)"/.exec(tag)[1])];
}
var near = function (p, q) { return Math.abs(p[0] - q[0]) < 0.01 && Math.abs(p[1] - q[1]) < 0.01; };
// the process moved by d: its box, its ports and the ends at it (as the editor writes a move of the process)
function moveP(t, d) {
  t = set(t, '<glyph id="p"', 'bbox', [200 + d[0], 110 + d[1]]); t = set(t, '<port id="p.1"', null, [190 + d[0], 120 + d[1]]); t = set(t, '<port id="p.2"', null, [230 + d[0], 120 + d[1]]);
  t = set(t, '<arc id="c"', 'end', [210 + d[0], 110 + d[1]]); return set(t, '<arc id="u"', 'end', [190 + d[0], 120 + d[1]]);
}
// the enzyme moved by d, its catalysis's start with it (as the editor writes a move of the enzyme alone)
function moveE(t, d) { var s0 = get(t, '<arc id="c"', 'start'); t = set(t, '<glyph id="e"', 'bbox', [172 + d[0], 40 + d[1]]); return set(t, '<arc id="c"', 'start', [s0[0] + d[0], s0[1] + d[1]]); }

// 1. mine moves the enzyme and the process (the catalysis changed, mine); theirs moves the process back further: both changed
// the process, mine kept; nothing mixed
var mine = moveE(moveP(BASE, [0, 200]), [30, 0]), theirs = moveP(BASE, [0, -50]);
var m = merge3(BASE, mine, theirs, fits);
ok('1 both changed the process: mine kept, the catalysis on it', near(get(m.text, '<arc id="c"', 'end'), [210, 310]), get(m.text, '<arc id="c"', 'end'));
// 2. the owner's case: base has the process moved down (an earlier save); theirs is a rewrite with it back up; mine moves
// the enzyme only. The process comes from theirs, the catalysis from mine (its start moved): its end goes with the process
var B2 = moveP(BASE, [0, 180]), M2 = moveE(B2, [22, 180]), T2 = BASE;
var j0 = merge3(B2, M2, T2), j1 = merge3(B2, M2, T2, fits);
ok('2 without the step the end stays where the process was (the fault)', near(get(j0.text, '<arc id="c"', 'end'), [210, 290]), get(j0.text, '<arc id="c"', 'end'));
ok('2 the catalysis from mine ends on the process from theirs', near(get(j1.text, '<arc id="c"', 'end'), [210, 110]), get(j1.text, '<arc id="c"', 'end'));
ok('2 its start stays mine', near(get(j1.text, '<arc id="c"', 'start'), [232, 254]), get(j1.text, '<arc id="c"', 'start'));
ok('2 the consumption (from base, unchanged) keeps its port end', near(get(j1.text, '<arc id="u"', 'end'), [190, 120]), get(j1.text, '<arc id="u"', 'end'));
ok('2 no clash, not broken', !j1.broken && j1.clashes === 0, JSON.stringify([j1.broken, j1.clashes]));
// 3. the other way round: the catalysis from theirs (its enzyme moved there), the process from mine (moved here)
var M3 = moveP(BASE, [40, 0]), T3 = moveE(BASE, [0, -20]), j3 = merge3(BASE, M3, T3, fits);
ok('3 the catalysis from theirs ends on the process from mine', near(get(j3.text, '<arc id="c"', 'end'), [250, 110]), get(j3.text, '<arc id="c"', 'end'));
ok('3 its start stays theirs', near(get(j3.text, '<arc id="c"', 'start'), [210, 54]), get(j3.text, '<arc id="c"', 'start'));
// 4. an end at a port: the consumption changed in mine (its start), the process moved in theirs: the end goes to the port
var B4 = moveP(BASE, [0, 60]), M4 = set(B4, '<arc id="u"', 'start', [140, 125]), j4 = merge3(B4, M4, BASE, fits);
ok('4 the consumption from mine ends on the port from theirs', near(get(j4.text, '<arc id="u"', 'end'), [190, 120]), get(j4.text, '<arc id="u"', 'end'));
// 5. nothing mixed (each line with its glyphs on one side): the result is the join alone, byte for byte
var M5 = moveE(BASE, [10, 10]), T5 = set(set(BASE, '<glyph id="s"', 'bbox', [80, 100]), '<arc id="u"', 'start', [120, 120]);
ok('5 nothing mixed: the same text as the join alone', merge3(BASE, M5, T5, fits).text === merge3(BASE, M5, T5).text);
// 6. not SBGN-ML: no edits
var G = '<?xml version="1.0"?>\n<graphml>\n  <graph id="G">\n    <node id="n1"><geo x="1" y="2"/></node>\n    <edge id="e1" source="n1" target="n1"/>\n  </graph>\n</graphml>\n';
ok('6 a GraphML file: the same text as the join alone', merge3(G, G.replace('x="1"', 'x="5"'), G.replace('y="2"', 'y="9"'), fits).text === merge3(G, G.replace('x="1"', 'x="5"'), G.replace('y="2"', 'y="9"')).text);
console.log(bad ? bad + ' wrong' : 'all ok');
process.exit(bad ? 1 : 0);
