// An Activity Flow activity's unit with no text given its own size and look (sbgn_edit iconProps and iconPropsOf in their
// AF form: SBGN unit at's size, SBGN unit look), written by sbgn_edit.write as the unit's bbox and a render style naming
// it, read back by the editor's reader (renderers/converter/sbgnml_read.js) and drawn by yrender actUnit. On the APP
// breakdown sample (every unit styled by the file) and on the demo's AF files. Checks:
//   1. the reader keeps a style naming the unit as SBGN unit look, and yrender draws its fill and outline;
//   2. iconPropsOf gives its size and look as drawn; iconProps sets size, fill, outline colour and width;
//   3. write: the unit's bbox and style as set, read back to the same properties, drawn the same, the file stable;
//   4. its activity resized keeps the unit's own size (its centre at afUnitBox's), written so;
//   5. Back to default (iconProps null): the unit out of every style, at afUnitBox, drawn white in the activity's outline;
//   6. through Process Description and back: each unit a style names made again under that id, its look kept;
//   7. a unit removed: out of every style, a unit given again white.
// A unit with text (its icon in the editor's GraphML, drawn as a Process Description unit is), on the files that have one:
//   8. iconProps sets its size, fill, outline, text colour and size: drawn so; written as its bbox and a style naming it,
//      read back the same, the file stable;
//   9. its activity resized keeps its size, at afUnitBox's centre; Back to default: afUnitBox's size, its colours kept;
//  10. its text taken away: its look kept as SBGN unit look; a textless unit given a text (unit, then unitValue, as the
//      editor types one) keeps its look, also when saved with the empty unit between; the unit's id kept.
//  11. Remove unit of information text (unitDelete, its icon gone): its look kept, in the editor as in the file read back;
//  12. its unit made another kind: its size as afUnitBox gives it, in the editor as in the file read back;
//  13. a file's textless unit given a text (a Newt style naming it): its look and font read back as the editor has them.
//   node tests/sbgn-af-unit-look.js [SBGN-ML files ...]   (default: the APP breakdown sample, test-maps/sbgn-ml/af and maps/sbgn-ml/af)
var fs = require('fs'), path = require('path');
var here = path.join(__dirname, '..'), se = require(path.join(here, 'renderers/converter/sbgn_edit.js'));
var RB = require('./lib/readback.js'), yr = require(path.join(here, 'renderers/yrender/yrender.js'));
var DP = require('@xmldom/xmldom').DOMParser, opt = { DOMParser: DP, file: true };
var data = here;   // maps and test-maps: the site data linked beside the viewer for tests
var args = process.argv.slice(2), files = [];
(args.length ? args : [path.join(data, 'maps/sample-lloret-app-breakdown-images.sbgn'), path.join(data, 'test-maps/sbgn-ml/af'), path.join(data, 'maps/sbgn-ml/af')]).forEach(function walk(p) {
  var st; try { st = fs.statSync(p); } catch (e) { return; }
  if (st.isDirectory()) fs.readdirSync(p).sort().forEach(function (f) { walk(path.join(p, f)); });
  else if (/\.(sbgn|nwt)$/.test(p)) files.push(p);
});
function drawA(g) { return yr.render(g, { DOMParser: DP }).svg; }
function d3(svg) { return svg.replace(/-?\d+\.\d+/g, function (v) { return String(Math.round(parseFloat(v) * 100) / 100); }); }   // to 0.01: a box read back from its ratios differs in the fourth decimal
function prop(g, id, name) {
  var k = (new RegExp('attr.name="' + name + '"[^>]*id="(d\\d+)"').exec(g) || [])[1];
  if (!k) return null;
  var i = g.indexOf('<node id="' + id + '"'), e = g.indexOf('</node>', i), m = new RegExp('<data key="' + k + '">([^<]*)<').exec(g.slice(i, e));
  return m ? m[1].trim() : null;
}
function unitEl(s, id) {   // activity id's first unit of information in the file
  var doc = new DP().parseFromString(s, 'application/xml'), gs = doc.getElementsByTagNameNS('*', 'glyph');
  for (var i = 0; i < gs.length; i++) if (gs[i].getAttribute('id') === id) return Array.prototype.filter.call(gs[i].childNodes, function (c) { return c.localName === 'glyph' && c.getAttribute('class') === 'unit of information'; })[0] || null;
  return null;
}
function unitBox(s, id) { var u = unitEl(s, id), b = u && Array.prototype.filter.call(u.childNodes, function (c) { return c.localName === 'bbox'; })[0]; return b ? ['x', 'y', 'w', 'h'].map(function (k) { return +b.getAttribute(k); }) : null; }
var bad = 0, n = 0;
function ok(c, what) { n++; if (!c) { bad++; console.log('FAIL ' + what); } }
var U = 'UnitOfInformation', texted = 0;
function textUnit(s, g, name) {   // 8 to 10 on the file's first activity whose unit has text
  var acts = se.activities(g, opt), id = Object.keys(acts).filter(function (a) { var p = acts[a] != null && se.iconPropsOf(g, a, 0, U, opt); return p && !p.bare && unitEl(s, a); })[0];
  if (!id) return;
  texted++;
  var p0 = se.iconPropsOf(g, id, 0, U, opt), uid = unitEl(s, id).getAttribute('id');
  var want = { w: Math.round(p0.w * 1.5), h: Math.round(p0.h * 1.25), fill: '#FFCC00', line: '#0000FF', width: 3, text: '#FF0000', font: 14 };
  var g2 = se.iconProps(g, id, 0, U, want, opt), dr = drawA(g2), at = dr.indexOf('data-n="' + id + '"') >= 0 ? dr : '';
  ok(/fill="#FFCC00"/.test(dr) && /stroke="#0000FF"/.test(dr) && /font-size="14"[^>]*fill="#FF0000"/.test(dr), name + ': a unit with text drawn in its own look');
  var s2 = se.write(s, g2, opt), r2 = RB.graphml(s2), q2 = se.iconPropsOf(r2, id, 0, U, opt), ub = unitBox(s2, id);
  ok(Math.abs(ub[2] - want.w) < 0.01 && Math.abs(ub[3] - want.h) < 0.01, name + ': a unit with text written at its size ' + ub);
  ok(q2 && !q2.bare && Math.abs(q2.w - want.w) < 0.01 && q2.fill === '#FFCC00' && q2.line === '#0000FF' && q2.width === 3 && q2.text === '#FF0000' && q2.font === 14, name + ': a unit with text read back (' + JSON.stringify(q2) + ')');
  ok(d3(drawA(r2)) === d3(drawA(g2)), name + ': a unit with text drawn as set');
  ok(se.write(s2, r2, opt) === s2, name + ': a unit with text, the file stable');
  var B = (function () { var m = new RegExp('<node id="' + id + '"[\\s\\S]*?<y:Geometry height="([^"]+)" width="([^"]+)" x="([^"]+)" y="([^"]+)"').exec(r2); return [+m[3], +m[4], +m[2], +m[1]]; })();
  var r3 = se.resize(r2, id, [B[0], B[1], B[2] * 1.4, B[3] * 1.2], opt), s3 = se.write(s2, r3, opt), u3 = unitBox(s3, id), q3 = se.iconPropsOf(r3, id, 0, U, opt);
  var a3 = se.afUnitBox([B[0], B[1], B[2] * 1.4, B[3] * 1.2], se.activities(r3, opt)[id], q3 ? unitEl(s3, id) && 'x' : '');
  ok(Math.abs(u3[2] - want.w) < 0.01 && Math.abs(u3[3] - want.h) < 0.01 && Math.abs(q3.w - want.w) < 0.01, name + ': its activity resized, a unit with text keeps its size ' + u3);
  ok(d3(drawA(RB.graphml(s3))) === d3(drawA(r3)), name + ': resized, the unit with text drawn as the editor has it');
  var r4 = se.iconProps(r2, id, 0, U, null, opt), q4 = se.iconPropsOf(r4, id, 0, U, opt), s4 = se.write(s2, r4, opt), ub4 = unitBox(s4, id);
  var b4 = se.afUnitBox(B, se.activities(r4, opt)[id], unitEl(s4, id) ? Array.prototype.filter.call(unitEl(s4, id).childNodes, function (c) { return c.localName === 'label'; })[0].getAttribute('text') : '');
  ok(Math.abs(q4.w - b4[2]) < 0.01 && Math.abs(q4.h - b4[3]) < 0.01 && Math.abs(ub4[2] - b4[2]) < 0.01 && q4.fill === '#FFCC00', name + ': Back to default, afUnitBox\'s size, its colours kept (' + JSON.stringify(q4) + ' ' + ub4 + ')');
  // 10. text taken away, then given again
  var g5 = se.unitValue(r2, id, 0, '', opt), s5 = se.write(s2, g5, opt), r5 = RB.graphml(s5), q5 = se.iconPropsOf(r5, id, 0, U, opt);
  ok(q5 && q5.bare && q5.fill === '#FFCC00' && q5.line === '#0000FF' && unitEl(s5, id).getAttribute('id') === uid, name + ': its text taken away, its look kept, its id too (' + JSON.stringify(q5) + ')');
  var g6 = se.unit(r5, id, '', opt), g7 = se.unitValue(g6, id, 0, 'mt:x', opt), q7 = se.iconPropsOf(g7, id, 0, U, opt);
  ok(q7 && !q7.bare && q7.fill === '#FFCC00' && q7.line === '#0000FF', name + ': a text typed in again, its look on the icon (' + JSON.stringify(q7) + ')');
  var u7 = se.actUnitBoxes(g7, opt)[id];
  ok(u7 && u7[5] && Math.abs(u7[2] - q7.w) < 0.01 && Math.abs(u7[3] - q7.h) < 0.01, name + ': actUnitBoxes gives its icon\'s box');
  [se.write(s5, g7, opt), se.write(se.write(s5, g6, opt), g7, opt)].forEach(function (s7, k) {
    var q8 = se.iconPropsOf(RB.graphml(s7), id, 0, U, opt);
    ok(q8 && !q8.bare && q8.fill === '#FFCC00' && q8.line === '#0000FF' && unitEl(s7, id).getAttribute('id') === uid, name + ': a text typed in again, written and read back with its look' + (k ? ', saved with the empty unit between' : '') + ' (' + JSON.stringify(q8) + ')');
    ok(d3(drawA(RB.graphml(s7))) === d3(drawA(g7)), name + ': a text typed in again, drawn as the editor has it' + (k ? ', saved between' : ''));
  });
  // 11. Remove unit of information text
  var g9 = se.unitDelete(r2, id, 0, opt), q9 = se.iconPropsOf(g9, id, 0, U, opt), s9 = se.write(s2, g9, opt), q10 = se.iconPropsOf(RB.graphml(s9), id, 0, U, opt);
  ok(q9 && q9.bare && q9.fill === '#FFCC00' && q9.line === '#0000FF' && q10 && q10.fill === '#FFCC00' && q10.line === '#0000FF', name + ': Remove text, its look kept (' + JSON.stringify(q9) + ' ' + JSON.stringify(q10) + ')');
  ok(d3(drawA(RB.graphml(s9))) === d3(drawA(g9)), name + ': Remove text, drawn as the editor has it');
  // 12. its unit made another kind
  var k11 = se.activities(r2, opt)[id] === 'simple chemical' ? 'macromolecule' : 'simple chemical', g11 = se.activity(r2, id, k11, opt), s11 = se.write(s2, g11, opt);
  var q11 = se.iconPropsOf(g11, id, 0, U, opt), q12 = se.iconPropsOf(RB.graphml(s11), id, 0, U, opt);
  ok(q11 && q12 && Math.abs(q11.w - q12.w) < 0.01 && Math.abs(q11.h - q12.h) < 0.01, name + ': made ' + k11 + ', its size the file\'s (' + JSON.stringify(q11) + ' ' + JSON.stringify(q12) + ')');
  ok(d3(drawA(RB.graphml(s11))) === d3(drawA(g11)), name + ': made ' + k11 + ', drawn as the editor has it');
}
function typed(s, g, ids, name) {   // 13
  ids.slice(0, 3).forEach(function (id) {
    var g7 = se.unitValue(se.unit(g, id, '', opt), id, 0, 'P', opt), q7 = se.iconPropsOf(g7, id, 0, U, opt), q8 = se.iconPropsOf(RB.graphml(se.write(s, g7, opt)), id, 0, U, opt);
    var d = ['w', 'h', 'fill', 'line', 'width', 'text', 'font'].filter(function (k) { return typeof q7[k] === 'number' ? Math.abs(q7[k] - q8[k]) > 0.01 : q7[k] !== q8[k]; });
    ok(!d.length, name + ': a textless unit given a text, read back as the editor has it (' + d.map(function (k) { return k + ' ' + q7[k] + ' against ' + q8[k]; }).join(', ') + ')');
  });
}
files.forEach(function (f) {
  var s = fs.readFileSync(f, 'utf8'), g = RB.graphmlOr(s), name = path.basename(f);
  if (!g) return;
  textUnit(s, g, name);
  var acts = se.activities(g, opt), ids = Object.keys(acts).filter(function (id) { return acts[id] && se.iconPropsOf(g, id, 0, 'UnitOfInformation', opt) && se.iconPropsOf(g, id, 0, 'UnitOfInformation', opt).bare; });
  if (!ids.length) return;
  typed(s, g, ids, name);
  var id = ids[0], p0 = se.iconPropsOf(g, id, 0, 'UnitOfInformation', opt);
  if (/app-breakdown/.test(name)) {   // 1. the file's own unit styles
    ok(ids.every(function (a) { return prop(g, a, 'SBGN unit look'); }), name + ': every unit keeps its style as SBGN unit look');
    ok(/fill="#9CCB9C"/i.test(drawA(g)), name + ': a unit drawn in its own fill');
    ok(p0.fill === '#9CCB9C' && p0.line === '#3C8A3C', name + ': iconPropsOf gives the file\'s look (' + JSON.stringify(p0) + ')');
  }
  // 2 and 3: size, fill, outline colour and width set, written, read back
  var want = { w: Math.round(p0.w * 1.5), h: Math.round(p0.h * 1.25), fill: '#FFCC00', line: '#0000FF', width: 3 };
  var g2 = se.iconProps(g, id, 0, 'UnitOfInformation', want, opt), p2 = se.iconPropsOf(g2, id, 0, 'UnitOfInformation', opt);
  ok(Math.abs(p2.w - want.w) < 1e-6 && Math.abs(p2.h - want.h) < 1e-6 && p2.fill === '#FFCC00' && p2.line === '#0000FF' && p2.width === 3, name + ': iconProps sets them (' + JSON.stringify(p2) + ')');
  var c0 = [p0.w, p0.h], b0 = se.iconPropsOf(g, id, 0, 'UnitOfInformation', opt);
  var s2 = se.write(s, g2, opt), r2 = RB.graphml(s2), q2 = se.iconPropsOf(r2, id, 0, 'UnitOfInformation', opt), ub = unitBox(s2, id);
  ok(Math.abs(ub[2] - want.w) < 0.01 && Math.abs(ub[3] - want.h) < 0.01, name + ': written bbox ' + ub);
  ok(q2 && Math.abs(q2.w - want.w) < 0.01 && q2.fill === '#FFCC00' && q2.line === '#0000FF' && q2.width === 3, name + ': read back (' + JSON.stringify(q2) + ')');
  ok(d3(drawA(r2)) === d3(drawA(g2)), name + ': drawn as set');
  ok(se.write(s2, r2, opt) === s2, name + ': the file stable');
  // 4. the activity resized keeps the unit's own size
  var b = se.boxOf ? null : null, B = (function () { var m = new RegExp('<node id="' + id + '"[\\s\\S]*?<y:Geometry height="([^"]+)" width="([^"]+)" x="([^"]+)" y="([^"]+)"').exec(r2); return [+m[3], +m[4], +m[2], +m[1]]; })();
  var r3 = se.resize(r2, id, [B[0], B[1], B[2] * 1.4, B[3] * 1.2], opt), q3 = se.iconPropsOf(r3, id, 0, 'UnitOfInformation', opt);
  ok(Math.abs(q3.w - want.w) < 0.01 && Math.abs(q3.h - want.h) < 0.01, name + ': resize keeps its size (' + q3.w + ' ' + q3.h + ')');
  var s3 = se.write(s2, r3, opt), u3 = unitBox(s3, id);
  ok(Math.abs(u3[2] - want.w) < 0.01 && Math.abs(u3[3] - want.h) < 0.01, name + ': resized, written at its size ' + u3);
  ok(d3(drawA(RB.graphml(s3))) === d3(drawA(r3)), name + ': resized, drawn as the editor has it');
  // 5. Back to default
  var r4 = se.iconProps(r2, id, 0, 'UnitOfInformation', null, opt), s4 = se.write(s2, r4, opt), q4 = se.iconPropsOf(RB.graphml(s4), id, 0, 'UnitOfInformation', opt);
  ok(q4.fill === '#FFFFFF' && !prop(RB.graphml(s4), id, 'SBGN unit look'), name + ': Back to default, white in the activity\'s outline (' + JSON.stringify(q4) + ')');
  var uid = unitEl(s4, id).getAttribute('id');
  ok(!new RegExp('idList="([^"]* )?' + uid + '( [^"]*)?"').test(s4), name + ': Back to default, the unit in no style');
  ok(d3(drawA(RB.graphml(s4))) === d3(drawA(r4)), name + ': Back to default, drawn as the editor has it');
  // 6. through Process Description and back (a process added and deleted, then the view switch to Activity Flow,
  // sbgn_edit turn): every unit a style names made again under that id (sbgn_edit formerUnit), its look read back as the
  // file had it; a unit no style names keeps no look (its id may be new: nothing names it)
  var looks0 = {}, uids0 = {};
  ids.forEach(function (a) { var u = unitEl(s, a); uids0[a] = u && u.getAttribute('id'); looks0[a] = prop(g, a, 'SBGN unit look'); });
  var gb = (function () { var m = /<y:Geometry height="([^"]+)" width="([^"]+)" x="([^"]+)" y="([^"]+)"/.exec(g); return [+m[3], +m[4]]; })(), DPr = se.defaults(s, opt, 'process');
  var gp = se.add(g, { id: 'zz_proc', cls: 'process', label: '', box: [gb[0] - 400, gb[1] - 400, DPr.w, DPr.h] }, opt), sp = se.write(s, gp, opt);
  ok(!se.isAf(sp) && !unitEl(sp, id), name + ': a process added turns it Process Description, the units cut');
  var gq = se.remove(se.graphml(sp, gp, opt), ['zz_proc'], opt), sq = se.turn(se.write(sp, gq, opt), true, opt), rq = RB.graphml(sq);
  ok(se.isAf(sq), name + ': the process deleted, the view switch turns it Activity Flow again');
  var named = function (u) { return new RegExp('idList="([^"]* )?' + u.replace(/[^\w-]/g, '\\$&') + '( [^"]*)?"').test(s); };
  var prot = function (a) { var u = unitEl(s, a), e = u && Array.prototype.filter.call(u.childNodes, function (c) { return c.localName === 'entity'; })[0]; return !e || e.getAttribute('name') === 'macromolecule'; };   // a protein's unit: not made again by the turn (Protein auxiliary unit decides)
  var lost = ids.filter(function (a) { if (prot(a)) return false; var u = unitEl(sq, a); return !u || (named(uids0[a]) && u.getAttribute('id') !== uids0[a]) || prop(rq, a, 'SBGN unit look') !== looks0[a]; });
  ok(!lost.length, name + ': through PD and back, each unit under its own id, its look kept (' + lost.slice(0, 3).map(function (a) { var u = unitEl(sq, a); return a + ' ' + (u && u.getAttribute('id')) + ' ' + prop(rq, a, 'SBGN unit look') + ' against ' + uids0[a] + ' ' + looks0[a]; }).join('; ') + ')');
  // 7. Remove unit of information (activity(g, id, '')): the unit out of every style naming it, so a unit given to the
  // activity again is white (no former look taken back)
  var ra = ids.filter(function (a) { return !prot(a) && named(uids0[a]); })[0];
  if (ra) {
    var gr = se.activity(g, ra, '', opt), sr = se.write(s, gr, opt);
    ok(!unitEl(sr, ra) && !new RegExp('idList="([^"]* )?' + uids0[ra] + '( [^"]*)?"').test(sr), name + ': a unit removed, no style names it');
    var u0e = Array.prototype.filter.call(unitEl(s, ra).childNodes, function (c) { return c.localName === 'entity'; })[0].getAttribute('name');
    var sa = se.write(sr, se.activity(se.graphml(sr, gr, opt), ra, u0e, opt), opt);
    ok(unitEl(sa, ra) && !prop(RB.graphml(sa), ra, 'SBGN unit look'), name + ': a unit given again takes no former look');
  }
});
console.log((bad ? 'FAILED ' + bad + ' of ' : 'ok ') + n + ' checks, ' + files.length + ' files, ' + texted + ' with a unit with text');
process.exit(bad ? 1 : 0);
