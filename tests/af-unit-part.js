// An Activity Flow activity's unit drawn as a fragment of its molecule (experimental, beyond SBGN): the unit's
// <drawing part="a b"/> in the viewer's drawing namespace, read by renderers/converter/sbgnml_read.js as the node
// property SBGN unit part, drawn by yrender actUnit (partSvg): the whole unit light grey and dashed, the stretch from a to
// b in the unit's own fill. On the two APP breakdown samples (six fragment units each). Checks:
//   1. the reader gives SBGN unit part on the six units and on no other; yrender draws a dashed whole and a filled piece;
//   2. a malformed or whole part ("0 1", "0.8 0.2", "x") draws a plain unit;
//   3. the file written unchanged is stable; the part kept through a resize of its activity and a change of the unit's
//      look. Through Process Description a protein's unit is cut and not made again by the turn back (Protein auxiliary
//      unit decides), so its part goes with it: checked as such.
//   node tests/af-unit-part.js
var fs = require('fs'), path = require('path');
var here = path.join(__dirname, '..'), se = require(path.join(here, 'renderers/converter/sbgn_edit.js'));
var RB = require('./lib/readback.js'), yr = require(path.join(here, 'renderers/yrender/yrender.js'));
var DP = require('@xmldom/xmldom').DOMParser, opt = { DOMParser: DP, file: true };
var files = ['maps/sample-lloret-app-breakdown.sbgn', 'maps/sample-lloret-app-breakdown-lines-2.sbgn'].map(function (f) { return path.join(here, f); });
var WANT = { sapp: '0 0.4', c99: '0.35 1', c83: '0.45 1', ab: '0.35 0.75', p3: '0.45 0.75', aicd: '0.75 1' };
function drawA(g) { return yr.render(g, { DOMParser: DP }).svg; }
function prop(g, id, name) {
  var k = (new RegExp('attr.name="' + name + '"[^>]*id="(d\\d+)"').exec(g) || [])[1];
  if (!k) return null;
  var i = g.indexOf('<node id="' + id + '"'), e = g.indexOf('</node>', i), m = new RegExp('<data key="' + k + '">([^<]*)<').exec(g.slice(i, e));
  return m ? m[1].trim() : null;
}
function parts(s) {   // activity id -> its unit's part as the file has it
  var out = {}, re = /<glyph id="(\w+)" class="biological activity"[\s\S]*?<\/glyph>\s*<\/glyph>/g, m;
  while ((m = re.exec(s))) { var p = /part="([^"]*)"/.exec(m[0]); if (p) out[m[1]] = p[1]; }
  return out;
}
var bad = 0, n = 0;
function ok(c, what) { n++; if (!c) { bad++; console.log('FAIL ' + what); } }
function norm(o) { var r = {}; Object.keys(o).sort().forEach(function (k) { r[k] = o[k].split(/\s+/).map(Number).join(' '); }); return JSON.stringify(r); }
function same(a, what) { ok(norm(a) === norm(WANT), what + ' (' + JSON.stringify(a) + ')'); }
files.forEach(function (f) {
  var s = fs.readFileSync(f, 'utf8'), g = RB.graphml(s), name = path.basename(f);
  same(parts(s), name + ': the file holds the six parts');
  var acts = Object.keys(se.activities(g, opt)), got = {};
  acts.forEach(function (a) { var v = prop(g, a, 'SBGN unit part'); if (v) got[a] = v; });
  same(got, name + ': read as SBGN unit part on those six only');
  var svg = drawA(g);
  ok((svg.match(/stroke-dasharray/g) || []).length === 6, name + ': six dashed wholes drawn');
  ok(/fill="#EEEEEE"/i.test(svg), name + ': the rest of the molecule light grey');
  // 2. a part that is no fragment draws a plain unit
  ['0 1', '0.8 0.2', 'x', '0.2 1.5'].forEach(function (v) {
    var s2 = s.replace('part="0 0.4"', 'part="' + v + '"'), d2 = drawA(RB.graphml(s2));
    ok((d2.match(/stroke-dasharray/g) || []).length === 5, name + ': part "' + v + '" drawn as a plain unit');
  });
  // 3. kept through the editor's changes
  ok(se.write(s, g, opt) === s, name + ': written unchanged, the file stable');
  var B = (function () { var m = new RegExp('<node id="c99"[\\s\\S]*?<y:Geometry height="([^"]+)" width="([^"]+)" x="([^"]+)" y="([^"]+)"').exec(g); return [+m[3], +m[4], +m[2], +m[1]]; })();
  var sr = se.write(s, se.resize(g, 'c99', [B[0], B[1], B[2] * 1.4, B[3] * 1.2], opt), opt);
  same(parts(sr), name + ': its activity resized, the part kept');
  var p0 = se.iconPropsOf(g, 'ab', 0, 'UnitOfInformation', opt);
  var sl = se.write(s, se.iconProps(g, 'ab', 0, 'UnitOfInformation', { w: p0.w * 2, h: p0.h, fill: '#FFCC00', line: p0.line, width: 1 }, opt), opt);
  same(parts(sl), name + ': the unit\'s size and fill changed, the part kept');
  ok(/stroke-dasharray/.test(drawA(RB.graphml(sl))) && /fill="#FFCC00"/i.test(drawA(RB.graphml(sl))), name + ': the piece drawn in its new fill');
  var gb = (function () { var m = /<y:Geometry height="([^"]+)" width="([^"]+)" x="([^"]+)" y="([^"]+)"/.exec(g); return [+m[3], +m[4]]; })(), DPr = se.defaults(s, opt, 'process');
  var gp = se.add(g, { id: 'zz_proc', cls: 'process', label: '', box: [gb[0] - 400, gb[1] - 400, DPr.w, DPr.h] }, opt), sp = se.write(s, gp, opt);
  var gq = se.remove(se.graphml(sp, gp, opt), ['zz_proc'], opt), sq = se.turn(se.write(sp, gq, opt), true, opt);
  ok(!Object.keys(parts(sp)).length, name + ': in Process Description no part (the units cut)');
  ok(se.isAf(sq), name + ': back in Activity Flow');
});
console.log((bad ? 'FAILED ' + bad + ' of ' : 'ok ') + n + ' checks, ' + files.length + ' files');
process.exit(bad ? 1 : 0);
