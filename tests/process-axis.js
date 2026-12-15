// A process's antennas run along its square's axis (book/circles-now.html, A process's antennas): every process drawn
// level or upright has the ends of its consumptions and productions level or upright from its centre; ends along any
// other way belong only to a process the map turns, put on its line (bead) or on a circle (circlesIn). A file that keeps a
// turned process's tips but not its bead or circle draws a level square with its lines leaving it at a slant.
// Read as the viewer reads them (sbgnml_read graphml, beadsIn, circlesIn, roundForm), the SBGN-ML and GraphML maps of the
// folders given; a few seconds, no browser.
//   node tests/process-axis.js <folder> [<folder> ...]      e.g. maps of the site's data repository
var fs = require('fs'), path = require('path'), here = path.join(__dirname, '..');
var se = require(path.join(here, 'renderers/converter/sbgn_edit.js')), sr = require(path.join(here, 'renderers/converter/sbgnml_read.js'));
var DP = require('@xmldom/xmldom').DOMParser, opt = { DOMParser: DP };
// maps redrawn from a paper's figure, whose processes stand at the figure's slant, and maps taken from Reactome's
// diagram, whose lines leave a level process at Reactome's angles: kept as their source has them
var KNOWN = { 'sample-erk-u0126-pd.sbgn': 1, 'sample-lloret-fibril-organization.sbgn': 1,
  'circle-glucose-metabolism.sbgn': 1, 'circle-glucose-metabolism-sequential.sbgn': 1 };
var dirs = process.argv.slice(2);
if (!dirs.length) { console.log('give one or more folders of maps'); process.exit(2); }
var fails = 0, seen = 0, procs = 0;
function files(d) {
  var out = [];
  fs.readdirSync(d, { withFileTypes: true }).forEach(function (e) {
    var p = path.join(d, e.name);
    if (e.isDirectory()) out = out.concat(files(p)); else if (/\.(sbgn|sbgnml|sbgn-ml|graphml)$/i.test(e.name)) out.push(p);
  });
  return out;
}
function drawn(f) {   // the GraphML the viewer draws, its turned processes turned
  var s = fs.readFileSync(f, 'utf8');
  if (/\.graphml$/i.test(f)) return se.roundForm(s, opt);
  if (s.indexOf('<sbgn') < 0) return null;
  return se.roundForm(se.circlesIn(s, se.beadsIn(s, sr.graphml(s, opt).text, opt), opt), opt);
}
function level(o) { var a = Math.abs(Math.atan2(o[1], o[0]) * 180 / Math.PI) % 90; return Math.min(a, 90 - a) <= 0.25; }
dirs.forEach(function (dir) {
  files(dir).forEach(function (f) {
    var g; try { g = drawn(f); } catch (e) { return; }
    if (!g) return;
    seen++;
    var d = new DP({ onError: function () {} }).parseFromString(g, 'application/xml'), P = {}, free = {};
    Array.prototype.forEach.call(d.getElementsByTagNameNS('*', 'node'), function (n) {
      var c = n.getElementsByTagNameNS('*', 'GenericNode')[0];
      if (c && c.getAttribute('configuration') === 'com.yworks.sbgn.Process') P[n.getAttribute('id')] = 1;
    });
    (g.indexOf(se.BEAD) >= 0 ? se.beadIds(g, opt) : []).forEach(function (id) { free[id] = 1; });
    (se.graphmlCircles(g, opt) || []).forEach(function (c) { c.m.forEach(function (id) { free[id] = 1; }); });
    var bad = {};
    Array.prototype.forEach.call(d.getElementsByTagNameNS('*', 'edge'), function (e) {
      var p = e.getElementsByTagNameNS('*', 'Path')[0], a = e.getElementsByTagNameNS('*', 'Arrows')[0];
      if (!p) return;
      [['source', 'sx', 'sy'], ['target', 'tx', 'ty']].forEach(function (q) {
        var id = e.getAttribute(q[0]);
        if (!P[id] || free[id] || (a && (a.getAttribute(q[0]) || 'none') !== 'none')) return;   // a modifier has its head at the process
        var o = [+(p.getAttribute(q[1]) || 0), +(p.getAttribute(q[2]) || 0)];
        if (Math.hypot(o[0], o[1]) >= 0.5 && !level(o)) bad[id] = 1;
      });
    });
    procs += Object.keys(P).length;
    var ids = Object.keys(bad), name = path.basename(f);
    if (!ids.length) return;
    var reactome = ids.every(function (i) { return /^reactionVertex_\d+_\d+$/.test(i); });   // Reactome's own process ids: a map taken from its diagram, or a copy of one
    if (KNOWN[name] || reactome) { console.log('known ' + name + ': ' + ids.length + ' processes at their source\'s slant'); return; }
    fails++;
    console.log('FAIL ' + path.relative(process.cwd(), f) + ': level square, lines at a slant: ' + ids.join(' '));
  });
});
console.log(seen + ' maps, ' + procs + ' processes' + (fails ? ', ' + fails + ' maps FAIL' : ', all along their axis'));
process.exit(fails ? 1 : 0);
