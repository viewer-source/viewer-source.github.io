// sbgn_edit.js's icon properties (iconProps: a state variable's or unit of information's own size, fill, outline colour
// and width, text colour and size) against the editor's reader (renderers/converter/sbgnml_read.js), on every SBGN-ML
// test map with a state variable or unit of information (Process Description; an Activity Flow map's unit is its
// activity's, not edited so). On each map: a file's state variable and a file's unit of information each given every
// property, a macromolecule made with a state variable and a unit that are given them too, as the editor sets them on
// its GraphML (g2); then s2 = write(s, g2), the SBGN-ML file saved. Checks:
//   1. the reader's GraphML of s2 is drawn by yrender exactly as g2 (the editor shows what the file will hold), and as
//      the editor draws it once it takes the file's icons back (iconsBack);
//   2. write(s2, conv(s2)) is s2 (the written file is stable);
//   3. each icon set reads back with what was set, and every other icon of the map as it was (an icon's own look
//      changes no other: the reader takes a glyph's first text size and outline width for icons with none of their own);
//   4. Back to default (iconProps(..., null)) gives each a new icon's size on the map (a state variable of the same
//      text made on the same glyph, a unit's box), written and read back so;
//   5. clones: a copy of the made macromolecule (the same label, state variable and unit) given the same looks, as the
//      editor gives a copy's twin icons (sbcreate.js iconTwins): both read back with them, through 1 to 4 as the others.
//   node tests/sbgn-icon-props.js [SBGN-ML files or folders ...]   (default: test-maps/sbgn-ml, maps, downloads)
var fs = require('fs'), path = require('path'), os = require('os');
var here = path.join(__dirname, '..'), se = require(path.join(here, 'renderers/converter/sbgn_edit.js'));
var RB = require('./lib/readback.js');
var yr = require(path.join(here, 'renderers/yrender/yrender.js'));
var X = require('@xmldom/xmldom'), DP = X.DOMParser, opt = { DOMParser: DP, file: true };   // file: as the editor edits an SBGN-ML map (sbgn.js sbO)
var args = process.argv.slice(2), files = [];
var copied = function (p) { var d = path.join(here, 'downloads'), b = path.basename(p); return path.dirname(p) === d && (fs.existsSync(path.join(here, 'maps', b)) || fs.existsSync(path.join(here, 'maps', 'sbgn-ml', b))); };
(args.length ? args : ['test-maps/sbgn-ml', 'maps', 'downloads'].map(function (p) { return path.join(here, p); })).forEach(function walk(p) {
  var st; try { st = fs.statSync(p); } catch (e) { return; }
  if (st.isDirectory()) { if (!/(^|\/)(\.git|node_modules|validation)$/.test(p)) fs.readdirSync(p).sort().forEach(function (f) { walk(path.join(p, f)); }); }
  else if (/\.(sbgn|nwt)$/.test(p) && !/-sbgnml\.sbgn$/.test(p) && !copied(p)) files.push(p);
});
var Y = 'http://www.yworks.com/xml/graphml';
// clone markers left out: the reader draws them on a map that shows them, the editor's GraphML holds none for the copy
// made here (5.)
function draw(g) { return yr.render(g, { DOMParser: DP }).svg.replace(/<g class="sbgn-clone">[\s\S]*?<\/g>/g, ''); }
// a place written to 4 decimals in the file and read back as a ratio of its glyph's box may differ from the editor's in
// the 4th decimal: drawings compared number by number to 0.002
function sameDrawing(a, b) {
  var re = /-?\d+(\.\d+)?/g, na = a.match(re) || [], nb = b.match(re) || [];
  if (na.length !== nb.length || a.replace(re, '0') !== b.replace(re, '0')) return false;
  return na.every(function (v, k) { return Math.abs(parseFloat(v) - parseFloat(nb[k])) < 0.002; });
}
function icons(g) {   // [node id, kind, j] of every icon in the GraphML, node by node
  var doc = new DP().parseFromString(g, 'application/xml'), kind = {}, out = [];
  Array.prototype.forEach.call(doc.getElementsByTagNameNS(Y, 'Resource'), function (r) { var gn = r.getElementsByTagNameNS(Y, 'GenericNode')[0]; kind[r.getAttribute('id')] = gn ? (gn.getAttribute('configuration') || '').replace('com.yworks.sbgn.', '') : ''; });
  Array.prototype.forEach.call(doc.getElementsByTagName('node'), function (n) {
    var c = {};
    Array.prototype.forEach.call(n.childNodes, function (d) {
      if (d.localName !== 'data') return;
      Array.prototype.forEach.call(d.getElementsByTagNameNS(Y, 'NodeLabel'), function (l) {
        var up = l.parentNode; while (up && up.localName !== 'node') up = up.parentNode;
        if (up !== n || !l.getAttribute('iconData')) return;
        var k = kind[l.getAttribute('iconData')];
        if (k !== 'StateVariable' && k !== 'UnitOfInformation') return;
        c[k] = (c[k] || 0); out.push([n.getAttribute('id'), k, c[k]++]);
      });
    });
  });
  return out;
}
function propsAll(g) { var o = {}; icons(g).forEach(function (q) { o[q.join('|')] = se.iconPropsOf(g, q[0], q[2], q[1], opt); }); return o; }
function sameProps(a, b) { return !!a && !!b && ['w', 'h', 'width', 'font'].every(function (k) { return Math.abs(a[k] - b[k]) < 0.01; }) && ['fill', 'line', 'text'].every(function (k) { return a[k] === b[k]; }); }
function show(p) { return p ? [p.w, p.h, p.fill, p.line, p.width, p.text, p.font].join(' ') : 'none'; }
var SV = { fill: '#FFEECC', line: '#AA0000', width: 2, text: '#0000FF', font: 12 }, UI = { fill: '#CCFFCC', line: '#0055AA', width: 1.5, text: '#AA00AA', font: 8 };
var tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sbgn-icon-props-')), bad = 0, ran = 0, set = 0;
var bases = RB.files(files), made = [];
files.forEach(function (f, i) {
  var g = bases[i], s = fs.readFileSync(f, 'utf8');
  if (!g || se.isAf(s)) return;
  var all = icons(g), sv = all.filter(function (q) { return q[1] === 'StateVariable'; })[0], ui = all.filter(function (q) { return q[1] === 'UnitOfInformation'; })[0];
  if (!sv && !ui) return;
  var D = se.defaults(s, opt), g2 = g, want = {};
  var put = function (q, o) {   // every property, its size a little larger than it is
    var p = se.iconPropsOf(g2, q[0], q[2], q[1], opt), o2 = Object.assign({ w: Math.round((p.w + 7) * 100) / 100, h: Math.round((p.h + 3) * 100) / 100 }, o);
    g2 = se.iconProps(g2, q[0], q[2], q[1], o2, opt);
    want[q.join('|')] = o2;
  };
  if (sv) put(sv, SV);
  if (ui) put(ui, UI);
  var docB = new DP().parseFromString(g, 'application/xml'), right = 0, top = 0;
  Array.prototype.forEach.call(docB.getElementsByTagNameNS(Y, 'Geometry'), function (geo) { right = Math.max(right, parseFloat(geo.getAttribute('x')) + parseFloat(geo.getAttribute('width'))); top = Math.min(top, parseFloat(geo.getAttribute('y'))); });
  g2 = se.add(g2, { id: 'iconmade', cls: 'macromolecule', label: 'Icons made', box: [Math.round(right + 100), Math.round(top), D.w, D.h], fill: D.fill, font: D.font }, opt);
  g2 = se.state(g2, 'iconmade', 'P', -0.25, -0.5, opt);
  g2 = se.unit(g2, 'iconmade', 'ct:x', opt);
  put(['iconmade', 'StateVariable', 0], { fill: '#FFEECC', line: '#00AA00', width: 3, text: '#FF0000', font: 11 });
  put(['iconmade', 'UnitOfInformation', 0], UI);
  g2 = se.add(g2, { id: 'iconcopy', cls: 'macromolecule', label: 'Icons made', box: [Math.round(right + 100), Math.round(top + D.h + 60), D.w, D.h], fill: D.fill, font: D.font }, opt);
  g2 = se.state(g2, 'iconcopy', 'P', -0.25, -0.5, opt);
  g2 = se.unit(g2, 'iconcopy', 'ct:x', opt);
  put(['iconcopy', 'StateVariable', 0], { fill: '#FFEECC', line: '#00AA00', width: 3, text: '#FF0000', font: 11 });
  put(['iconcopy', 'UnitOfInformation', 0], UI);
  var s2 = se.write(s, g2, opt), p2 = path.join(tmp, i + path.extname(f));
  fs.writeFileSync(p2, s2);
  made.push({ f: f, s: s, g: g, g2: g2, s2: s2, p2: p2, want: want });
});
var after = RB.files(made.map(function (m) { return m.p2; }), true);
made.forEach(function (m, i) {
  ran++;
  var name = path.relative(here, m.f), c2 = after[i], why = [];
  if (!c2) { bad++; console.log('DIFFERENT ' + name + ': the reader cannot read the file written'); return; }
  var drawn = draw(c2);
  if (!sameDrawing(draw(m.g2), drawn)) why.push('the editor\'s drawing differs from the reader\'s of the file written');
  if (!sameDrawing(draw(se.iconsBack(m.g2, m.s2, opt)), drawn)) why.push('the editor\'s drawing after iconsBack differs');
  if (se.write(m.s2, c2, opt) !== m.s2) why.push('write(s2, conv(s2)) is not s2');
  var before = propsAll(m.g), now = propsAll(c2);
  Object.keys(m.want).forEach(function (k) {
    set++;
    var w = m.want[k], p = now[k], wp = { w: w.w, h: w.h, fill: w.fill, line: w.line, width: w.width, text: w.text, font: w.font };
    if (!sameProps(p, wp)) why.push(k + ' read back as ' + show(p) + ', set ' + show(wp));
  });
  Object.keys(before).forEach(function (k) { if (!m.want[k] && !sameProps(before[k], now[k])) why.push(k + ' changed: ' + show(before[k]) + ' to ' + show(now[k])); });
  // Back to default: each icon set given the size a new one of its text gets on the map
  var g3 = c2;
  // all given Back to default together (iconProps' also): one reset while the others keep their sizes set above would count
  // those sizes as the map's
  Object.keys(m.want).forEach(function (k) {
    var q = k.split('|'), also = Object.keys(m.want).filter(function (k2) { return k2 !== k && k2.split('|')[1] === q[1]; }).map(function (k2) { var q2 = k2.split('|'); return [q2[0], +q2[2]]; });
    g3 = se.iconProps(g3, q[0], +q[2], q[1], null, opt, also);
  });
  var s3 = se.write(m.s2, g3, opt), c3 = RB.texts([s3], true)[0];
  if (!c3) why.push('the reader cannot read the file written after Back to default');
  else Object.keys(m.want).forEach(function (k) {
    var q = k.split('|'), p = se.iconPropsOf(c3, q[0], +q[2], q[1], opt), ed = se.iconPropsOf(g3, q[0], +q[2], q[1], opt), text = q[1] === 'StateVariable' ? 'P' : 'ct:x', fresh;
    if (q[1] === 'StateVariable') {   // a state variable of its text made on the same glyph: the made size
      var t4 = se.state(g3, q[0], labelOf(g3, q) || text, 0.5, 0, opt), n4 = icons(t4).filter(function (x) { return x[0] === q[0] && x[1] === q[1]; }).length - 1;
      fresh = se.iconPropsOf(t4, q[0], n4, q[1], opt);
    } else {   // a unit of its text made on the same glyph: the made size (the map's usual unit size, sbgn_edit fileIconSize)
      var t5 = se.unit(g3, q[0], labelOf(g3, q), opt), n5 = icons(t5).filter(function (x) { return x[0] === q[0] && x[1] === q[1]; }).length - 1;
      fresh = se.iconPropsOf(t5, q[0], n5, q[1], opt);
    }
    if (!p || !ed || Math.abs(p.w - ed.w) > 0.01 || Math.abs(p.h - ed.h) > 0.01) why.push(k + ' Back to default read back as ' + show(p) + ', set ' + show(ed));
    else if (!fresh || Math.abs(p.w - fresh.w) > 0.01 || Math.abs(p.h - fresh.h) > 0.01) why.push(k + ' Back to default is ' + p.w + ' x ' + p.h + ', a new one ' + (fresh ? fresh.w + ' x ' + fresh.h : 'none'));
  });
  if (why.length) { bad++; console.log('DIFFERENT ' + name + ': ' + why.join('; ')); }
});
function labelOf(g, q) {   // the icon's text
  var doc = new DP().parseFromString(g, 'application/xml'), kind = {}, text = {};
  Array.prototype.forEach.call(doc.getElementsByTagNameNS(Y, 'Resource'), function (r) { var gn = r.getElementsByTagNameNS(Y, 'GenericNode')[0], l = gn && gn.getElementsByTagNameNS(Y, 'NodeLabel')[0]; kind[r.getAttribute('id')] = gn ? (gn.getAttribute('configuration') || '').replace('com.yworks.sbgn.', '') : ''; text[r.getAttribute('id')] = l ? Array.prototype.filter.call(l.childNodes, function (c) { return c.nodeType === 3; }).map(function (c) { return c.data; }).join('') : ''; });
  var n = Array.prototype.filter.call(doc.getElementsByTagName('node'), function (x) { return x.getAttribute('id') === q[0]; })[0], k = 0, out = '';
  Array.prototype.forEach.call(n.getElementsByTagNameNS(Y, 'NodeLabel'), function (l) {
    var up = l.parentNode; while (up && up.localName !== 'node') up = up.parentNode;
    if (up !== n || !l.getAttribute('iconData') || kind[l.getAttribute('iconData')] !== q[1]) return;
    if (k++ === +q[2]) out = text[l.getAttribute('iconData')];
  });
  return out;
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(ran + ' SBGN-ML maps, ' + set + ' icons given their own size, fill, outline, text colour and size, then Back to default: ' + (bad ? bad + ' different' : 'all the same'));
process.exit(bad ? 1 : 0);
