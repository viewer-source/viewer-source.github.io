// Do the editor's edit actions run without a window? Each SBGN-ML file under the folder
// given is read as the editor reads it (sbgnml_read.graphml), then three actions are made on its GraphML as the editor
// makes them: a move (the node's Geometry shifted, as core.js move()), a rename (sbgn_edit.label, as create.js setName)
// and a delete (sbgn_edit.remove, as create.js nodesDelete); each is saved (sbgn_edit.write, as sbgn.js saves) and read
// back, and undo is the GraphML before the action saved again, which must give the file byte for byte. Prints per action
// passed or red with its time, never a file's content.
//   node tests/test-files/spike-edits.js <folder>
var fs = require('fs'), path = require('path');
var VIEWER = path.join(__dirname, '..', '..');
var DP = require(path.join(VIEWER, 'node_modules', '@xmldom', 'xmldom')).DOMParser;
var R = require(path.join(VIEWER, 'renderers', 'converter', 'sbgnml_read.js')), E = require(path.join(VIEWER, 'renderers', 'converter', 'sbgn_edit.js'));
var O = { DOMParser: DP }, GNS = 'http://graphml.graphdrawing.org/xmlns', YNS = 'http://www.yworks.com/xml/graphml';
var files = [];
(function walk(d) { fs.readdirSync(d, { withFileTypes: true }).forEach(function (e) { var p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.sbgn$/.test(e.name)) files.push(p); }); })(path.resolve(process.argv[2]));
function glyphs(sbgn) {   // the file's glyphs read back: id -> { x, y, label }
  var doc = new DP().parseFromString(sbgn, 'application/xml'), out = {};
  Array.prototype.forEach.call(doc.getElementsByTagName('glyph'), function (g) {
    var b = null, l = null;
    for (var c = g.firstChild; c; c = c.nextSibling) if (c.nodeType === 1) { if (c.localName === 'bbox') b = c; if (c.localName === 'label') l = c; }
    if (g.getAttribute('id')) out[g.getAttribute('id')] = { x: b && +b.getAttribute('x'), y: b && +b.getAttribute('y'), label: l && l.getAttribute('text'), cls: g.getAttribute('class') };
  });
  return out;
}
function target(sbgn, g) {   // a top glyph with a box and a label, an entity pool node, that the GraphML has as a node
  var gl = glyphs(sbgn), doc = new DP().parseFromString(g, 'application/xml'), nodes = {};
  Array.prototype.forEach.call(doc.getElementsByTagNameNS(GNS, 'node'), function (n) { nodes[n.getAttribute('id')] = n; });
  return Object.keys(gl).filter(function (id) { return nodes[id] && gl[id].label != null && /macromolecule|simple chemical|unspecified entity|nucleic|biological activity/.test(gl[id].cls || ''); })[0];
}
function shift(g, id, dx, dy) {   // the move: every Geometry of the node shifted, as core.js move() sets them
  var doc = new DP().parseFromString(g, 'application/xml'), n = Array.prototype.filter.call(doc.getElementsByTagNameNS(GNS, 'node'), function (x) { return x.getAttribute('id') === id; })[0];
  var geos = n.getElementsByTagNameNS(YNS, 'Geometry'), own = Array.prototype.filter.call(geos, function (el) { var p = el; while (p && p.localName !== 'node') p = p.parentNode; return p === n; });
  own.forEach(function (el) { el.setAttribute('x', String(+el.getAttribute('x') + dx)); el.setAttribute('y', String(+el.getAttribute('y') + dy)); });
  return new (require(path.join(VIEWER, 'node_modules', '@xmldom', 'xmldom')).XMLSerializer)().serializeToString(doc);
}
var res = { move: [0, 0, 0], rename: [0, 0, 0], 'delete': [0, 0, 0], undo: [0, 0, 0] }, notes = [], t0 = Date.now(), skipped = 0;
function rec(k, ok, ms, why, f) { res[k][ok ? 0 : 1]++; res[k][2] += ms; if (!ok) notes.push(k + ' red: ' + path.basename(f) + (why ? ' (' + why + ')' : '')); }
files.forEach(function (f) {
  var s = fs.readFileSync(f, 'utf8'), g;
  try { g = R.graphml(s, O); g = g.graphml || g.text || g; if (typeof g !== 'string') throw new Error('no GraphML'); } catch (e) { skipped++; return; }
  var id = target(s, g);
  if (!id) { skipped++; return; }
  var b = glyphs(s)[id], t, out, back;
  t = Date.now();
  try { out = E.write(s, shift(g, id, 40, 25), O); back = glyphs(out)[id]; rec('move', back && Math.abs(back.x - b.x - 40) < 1e-6 && Math.abs(back.y - b.y - 25) < 1e-6, Date.now() - t, back ? 'at ' + (back.x - b.x) + ',' + (back.y - b.y) : 'gone', f); } catch (e) { rec('move', false, Date.now() - t, e.message.slice(0, 80), f); }
  t = Date.now();
  try { out = E.write(s, E.label(g, id, 'Renamed X', O), O); back = glyphs(out)[id]; rec('rename', back && back.label === 'Renamed X', Date.now() - t, back ? 'label ' + back.label : 'gone', f); } catch (e) { rec('rename', false, Date.now() - t, e.message.slice(0, 80), f); }
  t = Date.now();
  try { out = E.write(s, E.remove(g, [id], O), O); rec('delete', !glyphs(out)[id] && R.graphml(out, O) != null, Date.now() - t, 'still there', f); } catch (e) { rec('delete', false, Date.now() - t, e.message.slice(0, 80), f); }
  t = Date.now();
  try { rec('undo', E.write(s, g, O) === s, Date.now() - t, 'not byte for byte', f); } catch (e) { rec('undo', false, Date.now() - t, e.message.slice(0, 80), f); }
});
console.log(files.length + ' SBGN-ML files, ' + skipped + ' with no entity to act on, ' + (Date.now() - t0) + ' ms in all');
Object.keys(res).forEach(function (k) { console.log(k + ': ' + res[k][0] + ' passed, ' + res[k][1] + ' red, ' + res[k][2] + ' ms'); });
notes.slice(0, 20).forEach(function (n) { console.log('  ' + n); });
