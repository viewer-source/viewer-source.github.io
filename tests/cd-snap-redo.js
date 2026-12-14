// Snap map to grid on a CellDesigner map, as the editor runs it (core.js layTool; celldesigner.js cdRedraw makes the drawn file the base): the file drawn
// from the snapped GraphML becomes the map's base and its GraphML is made again from it; drawn again from that base and
// GraphML, the file must stay the same byte for byte (what a redo, a later move and an undo draw; every connection point
// kept: after Snap resizes a complex, a point between the five, ENE, must not be written back as the nearest side, E).
// Each map twice: read plainly, and read with its holds as the editor reads it with Process on its line (fit, the
// grid's block). Case: covid-renin-angiotensin, where a redo had written another file than the step (the snapped file
// drawn again from the original base read a snapped bend point, now on its square's straight line, into the hold).
//   node tests/cd-snap-redo.js [CellDesigner files or folders ...]   (default: maps/)
var fs = require('fs'), path = require('path');
var here = path.join(__dirname, '..'), DP = require('@xmldom/xmldom').DOMParser;
global.DOMParser = DP;
var ed = require(path.join(here, 'renderers/converter/cd_edit.js')), lay = require(path.join(here, 'renderers/layout/layout.js')), opt = { DOMParser: DP };
var files = [];
(process.argv.length > 2 ? process.argv.slice(2) : [path.join(here, 'maps')]).forEach(function walk(p) {
  var st = fs.statSync(p);
  if (st.isDirectory()) { if (!/(^|\/)(\.git|node_modules|extra)$/.test(p)) fs.readdirSync(p).sort().forEach(function (f) { walk(path.join(p, f)); }); }
  else if (/\.xml$/.test(p) && /<celldesigner:/.test(fs.readFileSync(p, 'utf8').slice(0, 4000))) files.push(p);
});
var bad = 0, n = 0;
var held = { DOMParser: DP, holds: true, fit: true, block: 16 };
files.forEach(function (f) {
  var base = fs.readFileSync(f, 'utf8');
  [[opt, 'plain'], [held, 'with holds']].forEach(function (w) {
    var r = lay.tidy(ed.graphml(base, w[0] === opt ? [0, 0] : null, w[0]), 'grid', [], true, w[0] === opt ? undefined : { grid: 8, route: 8, hold: { nodes: [], lines: [] } });
    if (r[1] <= 0) return;
    n++;
    var q1 = ed.draw(base, r[0], w[0]), g1 = ed.graphml(q1[1], w[0] === opt ? [0, 0] : null, w[0]), q2 = ed.draw(q1[1], g1, w[0]);
    if (q1[1] !== q2[1]) { bad++; console.log('different when drawn again from the snapped file (' + w[1] + '): ' + path.relative(here, f)); }
  });
});
console.log(n + ' snaps (each map plain and with holds): ' + (n - bad) + ' the same when drawn again from the snapped file, ' + bad + ' different');
process.exit(bad ? 1 : 0);
