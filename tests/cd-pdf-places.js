// Places on CellDesigner maps that the file leaves to the drawing tool, held against CellDesigner's own drawing (its
// PDF export, test-maps/celldesigner-pdf/, read by tools/truth/pdf_truth.js; MINERVA agrees on each):
//   1. a receptor (class PROTEIN, its protein of type RECEPTOR) takes its lines' 16 places on its own outline: the
//      top dipping to h/5 at the middle, the sides ending at 4h/5, the bottom's point at h; the edit points, kept in
//      the frame of the two places, then land where the author drew them (a line drawn with right angles keeps them)
//   2. a dissociation's square sits on segment tShapeIndex of its reactant's line counted from the point where the
//      three lines meet
//      a line's end at a place on the box's edge stays there, wherever the line goes; one inside goes out to the edge
//   3. the editor's places for a line's end on a receptor (cd_make aliasInfo's port) are the drawing's
//   4. Replace with SBGN glyphs (cd_make sbgnKinds) on the maps with receptors keeps every bend point where it is drawn
//      and every line's place (linkAnchor) as the file has it; only the receptors' lines' edit points are written again
//   node tests/cd-pdf-places.js [the data repository]   (default: the test-maps beside the viewer)
var fs = require('fs'), path = require('path');
var V = path.join(__dirname, '..'), cd = require(path.join(V, 'renderers/converter/cdrender.js'));
var mk = require(path.join(V, 'renderers/converter/cd_make.js')), xd = require(path.join(V, 'node_modules/@xmldom/xmldom'));
var data = process.argv[2] ? path.join(process.argv[2], 'test-maps') : path.join(V, 'test-maps');
var dir = path.join(data, 'celldesigner-pdf'), bad = 0, n = 0;
function ok(c, what) { n++; if (!c) { bad++; console.log('WRONG: ' + what); } }
var near = function (p, q, tol) { return Math.hypot(p[0] - q[0], p[1] - q[1]) <= (tol || 0.5); };
// 1. the 16 places on a receptor's box 0,0,80,50, and a plain protein's as before
var want = { N: [40, 10], NNE: [60, 5], NE: [80, 0], ENE: [80, 10], E: [80, 20], ESE: [80, 30], SE: [80, 40], SSE: [60, 45],
  S: [40, 50], SSW: [20, 45], SW: [0, 40], WSW: [0, 30], W: [0, 20], WNW: [0, 10], NW: [0, 0], NNW: [20, 5] };
Object.keys(want).forEach(function (k) { ok(near(cd.anchorAt('RECEPTOR', [0, 0, 80, 50], k), want[k], 1e-9), 'receptor ' + k + ' ' + cd.anchorAt('RECEPTOR', [0, 0, 80, 50], k)); });
ok(near(cd.anchorAt('PROTEIN', [0, 0, 80, 50], 'SE'), [80, 50], 1e-9), 'a plain protein\'s SE at its corner');
ok(cd.portClass('PROTEIN', 'RECEPTOR') === 'RECEPTOR' && cd.portClass('PROTEIN', 'GENERIC') === 'PROTEIN' && cd.portClass('SIMPLE_MOLECULE', null) === 'SIMPLE_MOLECULE', 'portClass');
function hits(f) { return cd.renderHits(fs.readFileSync(path.join(dir, f), 'utf8'), { DOMParser: xd.DOMParser })[1].reactions; }
if (!fs.existsSync(dir)) { console.log('no ' + dir + ': give the data repository'); process.exit(1); }
// the PD map's Microglial phagocytosis: TLR4 (a receptor) inhibits, its line from SE drawn with right angles; in the
// PDF it leaves the anchor at 905,1715, turns at 1105,1715 and 1105,1760.5
var h = hits('pd-microglial-phagocytosis-v01.xml').pdm2493.lines[0];
ok(near(h[0], [905, 1715]), 'TLR4 SE: ' + h[0]);
ok(Math.abs(h[1][1] - h[0][1]) < 0.5 && Math.abs(h[2][0] - h[1][0]) < 0.5, 'TLR4\'s line at right angles: ' + JSON.stringify(h));
// the drawn end at TLR4's E (on the box's edge) stays there with its line going west across the box; at its N (the
// top's dip, on the receptor's outline as drawn) with its line going up, it stays at the dip too
var D = new cd.Drawing(fs.readFileSync(path.join(dir, 'pd-microglial-phagocytosis-v01.xml'), 'utf8'), { DOMParser: xd.DOMParser });
var f = D.front('pdmb8d'), E = D.at('pdmb8d', 'E'), N = D.at('pdmb8d', 'N');
ok(near(D.whole('pdmb8d', E, [f[0] - 100, E[1]], true), E), 'TLR4 E, line west: ' + D.whole('pdmb8d', E, [f[0] - 100, E[1]], true));
ok(near(D.whole('pdmb8d', N, [N[0], f[1] - 100], true), N), 'TLR4 N, line up: ' + D.whole('pdmb8d', N, [N[0], f[1] - 100], true));
// 2. the PD map's Glycolysis, CDH1 from APC/C: the square where the PDF draws it, between the bend and the point
var g = hits('pd-glycolysis-v01.xml').gl178;
ok(near(g.at, [4463.5, 999.4], 0.6), 'the dissociation\'s square: ' + g.at);
// 3. the editor's port class for TLR4's alias
var t = fs.readFileSync(path.join(dir, 'pd-microglial-phagocytosis-v01.xml'), 'utf8'), A = mk.aliasInfo(t, 'pdmb8d');
ok(A.cls === 'PROTEIN' && A.port === 'RECEPTOR', 'aliasInfo of TLR4: ' + A.cls + ' ' + A.port);
// the same with each protein written type first (attribute order is the writer's)
var t2 = t.replace(/<celldesigner:protein id="([^"]+)" name="([^"]*)" type="(\w+)"/g, '<celldesigner:protein type="$3" id="$1" name="$2"');
ok(t2 !== t && mk.aliasInfo(t2, 'pdmb8d').port === 'RECEPTOR', 'aliasInfo of TLR4, type written first: ' + mk.aliasInfo(t2, 'pdmb8d').port);
// 4. Replace with SBGN glyphs: the bend points stay, the places stay
global.DOMParser = xd.DOMParser; global.cdrender = cd; var ed = require(path.join(V, 'renderers/converter/cd_edit.js'));
function bends(g) {
  var out = {}, re = /<edge id="([^"]+)"[\s\S]*?<\/edge>/g, m;
  while ((m = re.exec(g))) out[m[1]] = (m[0].match(/<y:Point x="[^"]+" y="[^"]+"/g) || []).map(function (p) { return p.match(/-?[\d.]+(?:e-?\d+)?/g).map(Number); });
  return out;
}
var anchors = function (x) { return x.match(/<celldesigner:linkAnchor position="\w+"\/>/g) || []; }, withBends = 0;
fs.readdirSync(dir).filter(function (f) { return /\.xml$/.test(f); }).forEach(function (f) {
  var x = fs.readFileSync(path.join(dir, f), 'utf8');
  if (!/<celldesigner:protein(?=\s)[^>]*\stype="RECEPTOR"/.test(x)) return;
  var y = mk.sbgnKinds(x).text, a = bends(ed.graphml(x, null, { DOMParser: xd.DOMParser })), b = bends(ed.graphml(y, null, { DOMParser: xd.DOMParser })), worst = 0;
  Object.keys(a).forEach(function (k) {
    if (a[k].length) withBends++;
    if (!b[k] || b[k].length !== a[k].length) { worst = Infinity; return; }
    a[k].forEach(function (p, i) { worst = Math.max(worst, Math.hypot(p[0] - b[k][i][0], p[1] - b[k][i][1])); });
  });
  ok(!/type="RECEPTOR"/.test(y), f + ': no receptor left');
  ok(worst < 0.01, f + ': every bend point where it was drawn (worst ' + worst + ')');
  ok(anchors(y).join() === anchors(x).join(), f + ': every line\'s place as the file had it');
});
ok(withBends > 20, 'maps with receptors and bent lines read (' + withBends + ' lines)');
console.log(n + ' checks: ' + (bad ? bad + ' wrong' : 'all right'));
process.exit(bad ? 1 : 0);
