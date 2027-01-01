// sbgn_edit.js's creating (the full editor) against the editor's reader (renderers/converter/sbgnml_read.js, as the editor reopens a file and the build reads it), on
// the demo's SBGN-ML maps: a macromolecule added on the map and one in a compartment, named, with state variables (one
// with a site, one empty), an existing macromolecule renamed and a state variable's value changed, state variables moved
// and deleted, a macromolecule of the file deleted; a simple chemical made on the map and in a compartment, named, a state
// variable on it refused, a file's own simple chemical renamed and another deleted, a state variable on a nucleic acid
// feature written (SBGN PD allows it), as the editor makes
// them on its GraphML (g2); then s2 = write(s, g2), the SBGN-ML file saved. Checks:
//   1. the reader's GraphML of s2 is drawn by yrender exactly as g2 (the editor shows what the file will hold);
//   2. graphml(s2, conv(s)) is drawn the same too (a draft reopened before the build: the base lacks what was made);
//   3. write(s2, conv(s2)) is s2 (the written file is stable), and s2 holds the glyphs, names and values made.
//   node tests/sbgn-create.js [SBGN-ML files or folders ...]   (default: maps/sbgn-ml, test-maps/sbgn-ml/pd)
var fs = require('fs'), path = require('path'), os = require('os');
var here = path.join(__dirname, '..'), se = require(path.join(here, 'renderers/converter/sbgn_edit.js'));
var RB = require('./lib/readback.js');
var yr = require(path.join(here, 'renderers/yrender/yrender.js'));
var X = require('@xmldom/xmldom'), DP = X.DOMParser, opt = { DOMParser: DP, file: true };   // file: as the editor edits an SBGN-ML map (sbgn.js sbO)
var args = process.argv.slice(2);
var files = [], KINDS = Object.keys(se.MAKE).filter(function (c) { return !/^(macromolecule|simple chemical)$/.test(c); });   // naf first, compartment last (kind0, kind7 below)
var copied = function (p) { var d = path.join(here, 'downloads'), b = path.basename(p); return path.dirname(p) === d && (fs.existsSync(path.join(here, 'maps', b)) || fs.existsSync(path.join(here, 'maps', 'sbgn-ml', b))); };   // downloads/: the build's copy of a file in maps/, read once
(args.length ? args : ['maps/sbgn-ml', 'test-maps/sbgn-ml/pd', 'downloads'].map(function (p) { return path.join(here, p); })).forEach(function walk(p) {
  var st; try { st = fs.statSync(p); } catch (e) { return; }
  if (st.isDirectory()) { if (!/(^|\/)(\.git|node_modules|validation)$/.test(p)) fs.readdirSync(p).sort().forEach(function (f) { walk(path.join(p, f)); }); }
  else if (/\.(sbgn|nwt)$/.test(p) && !/-sbgnml\.sbgn$/.test(p) && !copied(p)) files.push(p);
});
function conv(paths) { return RB.files(paths); }   // as the build reads them
function reread(paths) { return RB.files(paths, true); }   // what the editor wrote, read back as it reopens it
function draw(g) { var r = yr.render(g, { DOMParser: DP }); return r.svg; }
// a state variable moved on a glyph of the file is written to 4 decimals and read back as a ratio of its glyph's box, so
// its drawing may differ from the editor's in the 4th decimal: numbers compared to 3 decimals
function d3(svg) { return svg.replace(/-?\d+\.\d+/g, function (v) { return String(Math.round(parseFloat(v) * 1000) / 1000); }); }
// two drawings alike but for numbers within 0.01 (a circle's arc drawn as points: the editor's and the reader's sums
// part in the third decimal)
function near(a, b) {
  var N = /-?\d+(?:\.\d+)?/g, na = a.match(N) || [], nb = b.match(N) || [];
  if (a.replace(N, '#') !== b.replace(N, '#') || na.length !== nb.length) return false;
  return na.every(function (x, i) { return Math.abs(parseFloat(x) - parseFloat(nb[i])) <= 0.01; });
}
function glyphs(s) {   // [id, class, box, compartmentRef, has a state variable] of the top-level glyphs
  var doc = new DP().parseFromString(s.replace(/^\ufeff/, ''), 'application/xml'), out = [];
  Array.prototype.forEach.call(doc.getElementsByTagNameNS('*', 'glyph'), function (g) {
    var b = Array.prototype.filter.call(g.childNodes, function (c) { return c.localName === 'bbox'; })[0];
    if (!b) return;
    out.push({ id: g.getAttribute('id'), cls: g.getAttribute('class'), top: g.parentNode.localName === 'map', box: ['x', 'y', 'w', 'h'].map(function (k) { return parseFloat(b.getAttribute(k)); }),
               sv: Array.prototype.some.call(g.childNodes, function (c) { return c.localName === 'glyph' && c.getAttribute('class') === 'state variable'; }),
               ui: Array.prototype.filter.call(g.childNodes, function (c) { return c.localName === 'glyph' && c.getAttribute('class') === 'unit of information'; }).map(function (c) { return c.getAttribute('id'); }) });
  });
  return out;
}
function svOf(s, id) {   // the ids of a glyph's state variables in the file
  var doc = new DP().parseFromString(s.replace(/^\ufeff/, ''), 'application/xml'), g = Array.prototype.filter.call(doc.getElementsByTagName('glyph'), function (x) { return x.getAttribute('id') === id; })[0];
  return g ? Array.prototype.filter.call(g.childNodes, function (c) { return c.localName === 'glyph' && c.getAttribute('class') === 'state variable'; }).map(function (c) { return c.getAttribute('id'); }) : [];
}
function r3(b) { return b.map(function (v) { return Math.round(v * 1000) / 1000; }); }   // places as the editor writes them (fmt)
var bases = conv(files), made = [], tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sbgn-create-')), bad = 0, ran = 0;
files.forEach(function (f, i) {
  var g = bases[i];
  if (!g) return;
  var s = fs.readFileSync(f, 'utf8'), all = glyphs(s), D = se.defaults(s, opt);
  var right = Math.max.apply(null, all.map(function (q) { return q.box[0] + q.box[2]; }).concat([0])), top = Math.min.apply(null, all.map(function (q) { return q.box[1]; }).concat([0]));
  var g2 = se.add(g, { id: 'made1', cls: 'macromolecule', label: 'Made one', box: r3([right + 100, top, D.w, D.h]), fill: D.fill, font: D.font }, opt);
  g2 = se.state(g2, 'made1', 'P@S12', 0.25, -0.5, opt);
  g2 = se.state(g2, 'made1', '', -0.25, 0.5, opt);
  var comp = all.filter(function (q) { return q.cls === 'compartment' && q.top && q.box[2] > 2 * D.w && q.box[3] > 2 * D.h; })[0];
  if (comp) g2 = se.add(g2, { id: 'made2', cls: 'macromolecule', label: 'Made in a compartment', box: r3([comp.box[0] + 10, comp.box[1] + 10, D.w, D.h]), parent: comp.id, fill: D.fill, font: D.font, states: [['Ub', 0.5, 0]] }, opt);
  // simple chemicals: one on the map, named; one in a compartment; a state variable asked for and refused
  // (the glyph set the editor offers); a file's own simple chemical renamed and another deleted
  var C = se.defaults(s, opt, 'simple chemical');
  g2 = se.add(g2, { id: 'chem1', cls: 'simple chemical', label: 'ATP', box: r3([right + 220, top, C.w, C.h]), fill: C.fill, font: C.font }, opt);
  var g2a = se.state(g2, 'chem1', 'P', 0, 0.5, opt);
  if (g2a !== g2) bad++, console.log('DIFFERENT ' + path.relative(here, f) + ': a state variable added to a simple chemical');
  if (comp) g2 = se.add(g2, { id: 'chem2', cls: 'simple chemical', label: '', box: r3([comp.box[0] + 10, comp.box[1] + 20 + D.h, C.w, C.h]), parent: comp.id, fill: C.fill, font: C.font }, opt);
  var chem = all.filter(function (q) { return q.cls === 'simple chemical' && q.top && !q.sv; });
  if (chem[0]) g2 = se.label(g2, chem[0].id, 'Renamed chemical', opt);
  if (chem[1]) g2 = se.remove(g2, [chem[1].id], opt);
  var mac = all.filter(function (q) { return q.cls === 'macromolecule'; });
  if (mac[0]) g2 = se.label(g2, mac[0].id, 'Renamed & <x>', opt);
  var withSv = mac.filter(function (q) { return q.sv; })[0];
  if (withSv) g2 = se.stateValue(g2, withSv.id, 0, 'Ac', opt);
  // moved along the border and deleted: a made one and a file's own, a made one deleted, a file's macromolecule deleted
  g2 = se.stateMove(g2, 'made1', 0, 0, -0.5, opt);
  g2 = se.state(g2, 'made1', 'gone', 0.5, 0, opt);
  g2 = se.stateDelete(g2, 'made1', 2, opt);
  if (withSv) g2 = se.stateMove(g2, withSv.id, 0, 0.5, 0.25, opt);
  var svIds = withSv ? svOf(s, withSv.id) : [];
  if (svIds.length > 1) g2 = se.stateDelete(g2, withSv.id, 0, { DOMParser: DP, sbgn: s });   // the moved one, not the last: taken out by its id
  var doomed = mac.filter(function (q) { return q.top && q !== mac[0] && q !== withSv; })[0];
  if (doomed) g2 = se.remove(g2, [doomed.id], opt);
  // units of information and multimers: made1 a multimer with N:3 and two more units, one retyped, one
  // deleted; a file's macromolecule made a multimer with a unit; a file's multimer made single, one of its units deleted
  g2 = se.multimer(g2, 'made1', true, opt);
  g2 = se.unit(g2, 'made1', 'N:3', opt); g2 = se.unit(g2, 'made1', 'ct:gene', opt); g2 = se.unit(g2, 'made1', 'gone unit', opt);
  g2 = se.unitValue(g2, 'made1', 1, 'mt:prot & <x>', opt); g2 = se.unitDelete(g2, 'made1', 2, opt);
  if (mac[0]) g2 = se.unit(g2, mac[0].id, '', opt);   // an empty one, as Add unit of information makes it (N:2's size)
  var single = mac.filter(function (q) { return q !== mac[0] && q !== withSv && q !== doomed; })[0];
  if (single) { g2 = se.multimer(g2, single.id, true, opt); g2 = se.unit(g2, single.id, 'N:2', opt); }
  var multi = all.filter(function (q) { return /^(macromolecule|simple chemical|nucleic acid feature) multimer$/.test(q.cls) && q.ui.length && q.top; })[0];
  if (multi) { g2 = se.multimer(g2, multi.id, false, opt); g2 = se.unitDelete(g2, multi.id, 0, { DOMParser: DP, sbgn: s }); }
  // resized: a made macromolecule with state variables, a file's own with its lines, a file's own simple
  // chemical; the box written, what the glyph carries scaled with it
  var sized = [['made1', r3([right + 100, top - 8, D.w + 24, D.h + 8])]];   // under 1.2 times the height: the reader's map scale (median protein height) stays
  var big = mac.filter(function (q) { return q !== mac[0] && q !== withSv && q !== doomed; })[0];
  if (big) sized.push([big.id, r3([big.box[0] - 4, big.box[1] + 4, big.box[2] + 16, big.box[3] - 8])]);
  if (chem[0]) sized.push([chem[0].id, r3([chem[0].box[0], chem[0].box[1], chem[0].box[2] + 16, chem[0].box[3] + 8])]);
  sized.forEach(function (q) { g2 = se.resize(g2, q[0], q[1], opt); });
  // Properties' colours and border: fill, border colour and width of a file's macromolecule, a border colour
  // alone, no fill on a multimer made single, a simple chemical's fill; two glyphs made with a whole look (Set as default),
  // sharing one new style
  var styled = single || mac.filter(function (q) { return q !== mac[0] && q !== withSv && q !== doomed; })[0];
  if (styled) g2 = se.restyle(g2, styled.id, { fill: '#FFCC00', line: '#AA0000', width: 2.5 }, opt);
  if (mac[0]) g2 = se.restyle(g2, mac[0].id, { line: '#123456' }, opt);
  if (multi) g2 = se.restyle(g2, multi.id, { fill: null }, opt);
  if (chem[0]) g2 = se.restyle(g2, chem[0].id, { fill: '#00FF00' }, opt);
  ['made3', 'made4'].forEach(function (id, k) { g2 = se.add(g2, { id: id, cls: 'macromolecule', label: id, box: r3([right + 100, top + 100 + 80 * k, D.w, D.h]), fill: '#FFEEDD', line: '#0000FF', width: 3, multimer: true, font: D.font }, opt); });
  // the other glyphs of the palette: each made below the map, named but the empty set; a nucleic acid
  // feature with units of information (ct:mRNA, ct:gene, a state variable refused); a compartment made with a nucleic acid
  // feature and a complex in it; the made complex renamed
  var bottom = Math.max.apply(null, all.map(function (q) { return q.box[1] + q.box[3]; }).concat([0])), left = Math.min.apply(null, all.map(function (q) { return q.box[0]; }).concat([0]));
  var xk = left;
  KINDS.forEach(function (cls, k) {
    var K = se.defaults(s, opt, cls);
    g2 = se.add(g2, { id: 'kind' + k, cls: cls, label: cls === 'source and sink' ? '' : 'New ' + cls, box: r3([xk, bottom + 100, K.w, K.h]), fill: K.fill, line: K.line, width: K.width, font: K.font }, opt);
    xk += K.w + 40;
  });
  var naf = 'kind0';
  g2 = se.unit(g2, naf, 'ct:mRNA', opt); g2 = se.unit(g2, naf, 'ct:gene', opt);
  var g2n = se.state(g2, naf, 'P', 0, 0.5, opt);   // a state variable on a nucleic acid feature: SBGN PD allows one (findings 36, 39)
  if (g2n === g2) bad++, console.log('DIFFERENT ' + path.relative(here, f) + ': no state variable added to a nucleic acid feature');
  g2 = g2n;
  g2 = se.label(g2, 'kind2', 'Renamed complex', opt);
  var CN = se.defaults(s, opt, 'nucleic acid feature'), CX = se.defaults(s, opt, 'complex');
  g2 = se.add(g2, { id: 'inComp1', cls: 'nucleic acid feature', label: 'Gene in it', box: r3([left + 20, bottom + 300, CN.w, CN.h]), parent: 'kind7', fill: CN.fill, font: CN.font, units: ['ct:gene'] }, opt);
  g2 = se.add(g2, { id: 'inComp2', cls: 'complex', label: '', box: r3([left + 140, bottom + 300, CX.w, CX.h]), parent: 'kind7', fill: CX.fill, font: CX.font }, opt);
  // processes: made bare above (kind8 to kind10); a file's process made uncertain, a made one made omitted
  var proc = all.filter(function (q) { return q.cls === 'process'; })[0];
  if (proc) g2 = se.kind(g2, proc.id, 'uncertain process', opt);
  g2 = se.kind(g2, 'kind8', 'omitted process', opt);
  // the first arc of a made process (an end moved onto a glyph made in the same editing must not be lost on save):
  // a file's consumption whose target is a process moved onto kind9, at its centre
  var cons = (s.match(/<(?:\w+:)?arc [^>]*class="consumption"[^>]*>/g) || []).map(function (a) { return (a.match(/ id="([^"]+)"/) || [])[1]; }).filter(function (id) { return id && new RegExp('<edge id="' + id + '" ').test(g2); })[0];
  if (cons) g2 = g2.replace(new RegExp('(<edge id="' + cons + '" source="[^"]*" target=")[^"]*(")'), '$1kind9$2').replace(new RegExp('(<edge id="' + cons + '"[\\s\\S]*?<y:Path [^>]*?)tx="[^"]*" ty="[^"]*"'), '$1tx="0.0" ty="0.0"');
  g2 = se.countsPlace(g2, opt);   // every cardinality placed again on its line as it runs now, as the editor does after a change (sbgn.js sbPlace)
  var s2 = se.write(s, g2, opt), p2 = path.join(tmp, i + path.extname(f));
  fs.writeFileSync(p2, s2);
  made.push({ f: f, s: s, g: g, g2: g2, s2: s2, p2: p2, proc: proc, cons: cons, comp: !!comp, mac: mac[0], withSv: withSv, doomed: doomed, svIds: svIds, chem: chem, single: single, multi: multi, sized: sized });
});
var after = reread(made.map(function (m) { return m.p2; }));
made.forEach(function (m, i) {
  ran++;
  var name = path.relative(here, m.f), c2 = after[i], why = [];
  if (!c2) why.push('the reader cannot read the file written');
  else {
    var want = d3(draw(c2));
    var M = se.follow(m.s2, m.g2, opt), gf = Object.keys(M).length ? se.setPropsAll(m.g2, M, opt) : m.g2;   // as the editor follows the file written (sbgn.js sbKind)
    gf = se.endsRead(m.s2, gf, opt, [m.s, m.g]);   // the line ends the file is read back with at a glyph's centre, as the editor sets them (sbKind: brought there by the change, from the file opened)
    if (se.afShape(m.s2) !== se.afShape(m.s)) gf = se.graphml(m.s2, gf, opt);   // a change turned the file's language (an Activity Flow map given a state variable): the editor makes its GraphML again from it (sbKind)
    gf = se.iconsBack(gf, m.s2, opt);   // the state variables and units at the size the file written gives them, as the editor takes them after a change to them (sbgn.js iconsSettle)
    if (!near(d3(draw(gf)), want)) why.push('the editor\'s drawing differs from the reader\'s of the file written');
    // over the old base, as the editor reopens s2 fresh: a map with circles is drawn with its circle record (true arcs),
    // which the reader alone does not draw (its lines' points, within 0.1), so it is held to the editor's reopening
    var re = se.graphml(m.s2, m.g, opt), circ = /<(\w+:)?circle\s/.test(m.s2);
    if (d3(draw(re)) !== (circ ? d3(draw(se.graphml(m.s2, c2, opt))) : want)) why.push('graphml(s2, base) is drawn differently');
    if (se.write(m.s2, c2, opt) !== m.s2) why.push('write(s2, conv(s2)) is not s2');
  }
  if (m.s2.indexOf('id="made1"') < 0 || m.s2.indexOf('value="P" variable="S12"') < 0 || m.s2.indexOf('text="Made one"') < 0) why.push('made1 not written as made');
  if (m.comp && !/id="made2" compartmentRef="/.test(m.s2)) why.push('made2 not in its compartment');
  if (!/<(\w+:)?glyph class="simple chemical" id="chem1">\s*<(\w+:)?label text="ATP"\/>\s*(<(\w+:)?clone\/>\s*)?<(\w+:)?bbox [^>]*\/>\s*<\/(\w+:)?glyph>/.test(m.s2)) why.push('chem1 not written as made');   // a clone marker where the map marks its copies of ATP
  if (m.comp && !/class="simple chemical" id="chem2" compartmentRef="/.test(m.s2)) why.push('chem2 not in its compartment');
  if (m.chem[0] && m.s2.indexOf('text="Renamed chemical"') < 0) why.push('the chemical\'s rename not written');
  if (m.chem[1] && m.s2.indexOf('id="' + m.chem[1].id + '"') >= 0) why.push('a deleted simple chemical still in the file');
  if (m.mac && m.s2.indexOf('text="Renamed &amp; &lt;x&gt;"') < 0) why.push('the rename not written');
  if (m.withSv && m.svIds.length < 2 && m.s2.indexOf('value="Ac"') < 0) why.push('the state variable\'s value not written');
  if (m.svIds.length > 1 && (m.s2.indexOf('id="' + m.svIds[0] + '"') >= 0 || m.svIds.slice(1).some(function (x) { return m.s2.indexOf('id="' + x + '"') < 0; }))) why.push('the wrong state variable deleted');
  if (m.s2.indexOf('value="gone"') >= 0) why.push('a deleted state variable written');
  if (m.doomed && m.s2.indexOf('id="' + m.doomed.id + '"') >= 0) why.push('a deleted macromolecule still in the file');
  var cls2 = {}; glyphs(m.s2).forEach(function (q) { cls2[q.id] = q; });
  if (!cls2.made1 || cls2.made1.cls !== 'macromolecule multimer' || cls2.made1.ui.length !== 2 || m.s2.indexOf('text="mt:prot &amp; &lt;x&gt;"') < 0 || m.s2.indexOf('text="N:3"') < 0) why.push('made1 not a multimer with its two units');
  if (m.s2.indexOf('gone unit') >= 0) why.push('a deleted unit of information written');
  if (m.single && (!cls2[m.single.id] || cls2[m.single.id].cls !== 'macromolecule multimer')) why.push('a macromolecule not made a multimer');
  if (m.multi && (!cls2[m.multi.id] || / multimer$/.test(cls2[m.multi.id].cls) || cls2[m.multi.id].ui.indexOf(m.multi.ui[0]) >= 0 || cls2[m.multi.id].ui.length !== m.multi.ui.length - 1)) why.push('a multimer not made single, or the wrong unit deleted');
  var now = new DP().parseFromString(m.s2.replace(/^\ufeff/, ''), 'application/xml'), gl = now.getElementsByTagNameNS('*', 'glyph');
  m.sized.forEach(function (q) {
    var g = Array.prototype.filter.call(gl, function (x) { return x.getAttribute('id') === q[0]; })[0];
    var b = g && Array.prototype.filter.call(g.childNodes, function (c) { return c.localName === 'bbox'; })[0];
    if (!b || r3(['x', 'y', 'w', 'h'].map(function (k) { return parseFloat(b.getAttribute(k)); })).join() !== q[1].join()) why.push(q[0] + ' not resized as asked');
  });
  var cls2 = {}; glyphs(m.s2).forEach(function (q) { cls2[q.id] = q.cls; });
  if (cls2.made3 !== 'macromolecule multimer') why.push('made3 not a multimer');
  if (!/<(\w+:)?style [^>]*idList="made3 made4"/.test(m.s2)) why.push('made3 and made4 not in one style');
  KINDS.forEach(function (c, k) { if (cls2['kind' + k] !== (k === 8 ? 'omitted process' : c)) why.push('kind' + k + ' not written as a ' + c); });
  if (m.proc && cls2[m.proc.id] !== 'uncertain process') why.push('a file\'s process not made uncertain');
  if (m.cons && !(m.s2.match(/<(\w+:)?arc [^>]*>/g) || []).some(function (a) { return a.indexOf(' id="' + m.cons + '"') >= 0 && /target="kind9(\.\d+)?"/.test(a); })) why.push('the arc moved onto a made process not written so');
  if (m.s2.indexOf('text="ct:mRNA"') < 0 || m.s2.indexOf('text="Renamed complex"') < 0) why.push('the nucleic acid feature\'s units or the complex\'s name not written');
  if (!/<(\w+:)?glyph class="nucleic acid feature" id="kind0">[\s\S]*?<(\w+:)?state value="P"\/>[\s\S]*?<\/(\w+:)?glyph>/.test(m.s2)) why.push('the nucleic acid feature\'s state variable not written');
  if (!/id="inComp1" compartmentRef="kind7"/.test(m.s2) || !/id="inComp2" compartmentRef="kind7"/.test(m.s2)) why.push('the glyphs in the made compartment not in it');
  if (why.length) { bad++; console.log('DIFFERENT ' + name + ': ' + why.join('; ')); }
});
fs.rmSync(tmp, { recursive: true, force: true });
console.log(ran + ' SBGN-ML maps, every palette kind made, named, with state variables and units of information, resized (' + made.filter(function (m) { return m.single; }).length + ' made multimers, ' +
  made.filter(function (m) { return m.multi; }).length + ' multimers made single): ' + (bad ? bad + ' different' : 'all the same'));
process.exit(bad ? 1 : 0);
