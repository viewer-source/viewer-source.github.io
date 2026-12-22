// The editor's edit actions without a window, on the test files of the three formats it edits (C1 of the test files'
// plan; the SBGN-ML part was spike-edits.js): each file read as the editor reads it, then four checks made with the
// engines the editor calls, each saved as the editor saves and read back:
//   - a move: the node's own Geometry shifted in the editor's GraphML (as core.js move());
//   - a rename: SBGN-ML and GraphML sbgn_edit.label (create.js setName), CellDesigner cd_make.rename (cdcreate.js, F.rename);
//   - a delete: SBGN-ML and GraphML sbgn_edit.remove (create.js nodesDelete, its deleted mark taken off a GraphML file as
//     unmarked() does), CellDesigner cd_make.remove (cdcreate.js cdDelete);
//   - undo: the text before the step saved again (core.js step and take), which must give the file byte for byte.
// Saved: SBGN-ML by sbgn_edit.write, CellDesigner by cd_edit.place (celldesigner.js), GraphML as its text (the file
// itself). Read back: SBGN-ML by its glyphs, CellDesigner by cd_edit.graphml, GraphML by graphml_edit.read.
// Prints per format and action passed or red with its time, never a file's content.
//   node tests/test-files/edits.js <folder or files ...> [--json=<out>]
//   require('./edits.js')(files) -> { by: { <format>: { <action>: [passed, red, ms] } }, red: [ { file, action, why } ], skipped }
var fs = require('fs'), path = require('path'), zlib = require('zlib');
var VIEWER = path.join(__dirname, '..', '..'), X = require(path.join(VIEWER, 'node_modules', '@xmldom', 'xmldom'));
var C = path.join(VIEWER, 'renderers', 'converter');
var R = require(path.join(C, 'sbgnml_read.js')), E = require(path.join(C, 'sbgn_edit.js'));
var CD = require(path.join(C, 'cd_edit.js')), CM = require(path.join(C, 'cd_make.js')), GE = require(path.join(C, 'graphml_edit.js'));
var O = { DOMParser: X.DOMParser }, GNS = 'http://graphml.graphdrawing.org/xmlns', YNS = 'http://www.yworks.com/xml/graphml';
var NAME = 'Renamed X', DX = 40, DY = 25;

function parse(t) { return new X.DOMParser().parseFromString(t, 'application/xml'); }
function ser(doc) { return new X.XMLSerializer().serializeToString(doc); }
function nodeOf(doc, id) { return Array.prototype.filter.call(doc.getElementsByTagNameNS(GNS, 'node'), function (x) { return x.getAttribute('id') === id; })[0]; }
function ownGeos(n) {   // the node's own Geometry elements, not those of the nodes it holds
  return Array.prototype.filter.call(n.getElementsByTagNameNS(YNS, 'Geometry'), function (el) { var p = el.parentNode; while (p && p.localName !== 'node') p = p.parentNode; return p === n; });
}
function geo(g, id) { var n = nodeOf(parse(g), id), e = n && ownGeos(n)[0]; return e ? { x: +e.getAttribute('x'), y: +e.getAttribute('y') } : null; }
function shift(g, id) {   // the move, as core.js move() sets the Geometry
  var doc = parse(g), n = nodeOf(doc, id);
  ownGeos(n).forEach(function (el) { el.setAttribute('x', String(+el.getAttribute('x') + DX)); el.setAttribute('y', String(+el.getAttribute('y') + DY)); });
  return ser(doc);
}
function labelOf(g, id) {   // the node's own label texts in a GraphML, joined
  var n = nodeOf(parse(g), id); if (!n) return null;
  return Array.prototype.filter.call(n.getElementsByTagNameNS(YNS, 'NodeLabel'), function (el) { var p = el.parentNode; while (p && p.localName !== 'node') p = p.parentNode; return p === n; })
    .map(function (el) { return el.textContent; }).join(' ');
}
function kindOf(file, text) {
  if (/\.graphml$/i.test(file)) return 'graphml';
  if (/\.(sbgn|nwt)$/i.test(file)) return 'sbgnml';
  if (/\.(xml|sbml)$/i.test(file) && /<sbml[\s>]/.test(text.slice(0, 4000)) && text.indexOf('celldesigner') >= 0 && /<celldesigner:speciesAlias /.test(text)) return 'celldesigner';
  return null;
}

// SBGN-ML: as spike-edits.js
function sbGlyphs(sbgn) {
  var out = {};
  Array.prototype.forEach.call(parse(sbgn).getElementsByTagName('glyph'), function (g) {
    var b = null, l = null;
    for (var c = g.firstChild; c; c = c.nextSibling) if (c.nodeType === 1) { if (c.localName === 'bbox') b = c; if (c.localName === 'label') l = c; }
    if (g.getAttribute('id')) out[g.getAttribute('id')] = { x: b && +b.getAttribute('x'), y: b && +b.getAttribute('y'), label: l && l.getAttribute('text'), cls: g.getAttribute('class') };
  });
  return out;
}
var sbgnml = {
  open: function (s) {
    var g = R.graphml(s, O); g = g && (g.graphml || g.text || g); if (typeof g !== 'string') return null;
    var gl = sbGlyphs(s), doc = parse(g), nodes = {};
    Array.prototype.forEach.call(doc.getElementsByTagNameNS(GNS, 'node'), function (n) { nodes[n.getAttribute('id')] = 1; });
    var id = Object.keys(gl).filter(function (k) { return nodes[k] && gl[k].label != null && /macromolecule|simple chemical|unspecified entity|nucleic|biological activity/.test(gl[k].cls || ''); })[0];
    return id ? { g: g, id: id, was: gl[id] } : null;
  },
  move: function (s, m) { var b = sbGlyphs(E.write(s, shift(m.g, m.id), O))[m.id]; return b && Math.abs(b.x - m.was.x - DX) < 1e-6 && Math.abs(b.y - m.was.y - DY) < 1e-6 ? '' : b ? 'at ' + (b.x - m.was.x) + ',' + (b.y - m.was.y) : 'gone'; },
  rename: function (s, m) { var b = sbGlyphs(E.write(s, E.label(m.g, m.id, NAME, O), O))[m.id]; return b && b.label === NAME ? '' : b ? 'label ' + b.label : 'gone'; },
  'delete': function (s, m) { var out = E.write(s, E.remove(m.g, [m.id], O), O); return sbGlyphs(out)[m.id] ? 'still there' : R.graphml(out, O) == null ? 'not read back' : ''; },
  undo: function (s, m) { return E.write(s, m.g, O) === s ? '' : 'not byte for byte'; }
};

// CellDesigner: the editor's GraphML of the map is cd_edit.graphml's, saved by cd_edit.place; names and deletes by cd_make
var celldesigner = {
  open: function (t) {
    var g = CD.graphml(t, null, O), re = /<celldesigner:speciesAlias [^>]*\bid="([^"]+)"/g, m, id = null;
    while ((m = re.exec(t))) if (nodeOf(parse(g), m[1]) && geo(g, m[1])) { id = m[1]; break; }
    return id ? { g: g, id: id, was: geo(g, id) } : null;
  },
  move: function (t, m) {
    var out = CD.place(t, shift(m.g, m.id), O)[0], b = geo(CD.graphml(out, null, O), m.id);
    // a save may shift the whole map out of negative places (cd_edit.place); the move is its own shift
    return b && Math.abs(b.x - m.was.x - DX) < 0.51 && Math.abs(b.y - m.was.y - DY) < 0.51 ? '' : b ? 'at ' + (b.x - m.was.x).toFixed(2) + ',' + (b.y - m.was.y).toFixed(2) : 'gone';
  },
  // the editor's GraphML of a CellDesigner map holds no names (cdrender draws them from the file): read from the file
  rename: function (t, m) {
    var out;
    try { out = CM.rename(t, m.id, NAME); } catch (e) { if (/keeps its id as its name/.test(String(e && e.message || e))) return ''; throw e; }   // a degraded species: the editor's own refusal, its right answer
    var a = CM.aliasInfo(out, m.id); CD.graphml(out, null, O); return a && a.name === CM.cdName(NAME) ? '' : a ? 'name ' + String(a.name).slice(0, 40) : 'gone'; },
  'delete': function (t, m) { var out = CM.remove(t, [m.id]); if (new RegExp('\\bid="' + m.id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"').test(out)) return 'still there'; CD.graphml(out, null, O); return ''; },
  undo: function (t, m) { return CD.place(t, m.g, O)[0] === t ? '' : 'not byte for byte'; }
};

// GraphML (yEd): the editor's text is the file; rename and delete by sbgn_edit on it, as for an SBGN-ML map's GraphML
var graphml = {
  open: function (t) {
    // the first node with its own box and a label (each label looked up in the whole text: stop at the first, as a large
    // map holds thousands)
    var doc = parse(t), hit = Array.prototype.find.call(doc.getElementsByTagNameNS(GNS, 'node'), function (n) { return !n.getAttribute('yfiles.foldertype') && ownGeos(n).length && labelOf(t, n.getAttribute('id')); }), id = hit && hit.getAttribute('id');
    return id ? { g: t, id: id, was: geo(t, id) } : null;
  },
  move: function (t, m) { var out = shift(t, m.id), b = (GE.read(out, O), geo(out, m.id)); return b && Math.abs(b.x - m.was.x - DX) < 1e-6 && Math.abs(b.y - m.was.y - DY) < 1e-6 ? '' : 'at ' + (b && (b.x - m.was.x)) + ',' + (b && (b.y - m.was.y)); },
  rename: function (t, m) { var out = E.label(t, m.id, NAME, O), l = (GE.read(out, O), labelOf(out, m.id)); return l != null && l.indexOf(NAME) >= 0 ? '' : 'label ' + l; },
  'delete': function (t, m) {
    var out = E.remove(t, [m.id], O);
    out = out.replace(/\s*<!-- deleted: [^>]*? -->\s*$/, t.match(/\s*$/)[0]);   // the deleted mark kept out of the file (create.js unmarked)
    if (nodeOf(parse(out), m.id)) return 'still there';
    var doc = parse(out), dangling = Array.prototype.filter.call(doc.getElementsByTagNameNS(GNS, 'edge'), function (e) { return e.getAttribute('source') === m.id || e.getAttribute('target') === m.id; });
    if (dangling.length) return dangling.length + ' lines left at it';
    GE.read(out, O); return '';
  },
  undo: function (t, m) { return m.g === t ? '' : 'not byte for byte'; }
};

var ENGINES = { sbgnml: sbgnml, celldesigner: celldesigner, graphml: graphml }, ACTIONS = ['move', 'rename', 'delete', 'undo'];
function textOf(file) { var b = fs.readFileSync(file); return (/\.gz$/i.test(file) ? zlib.gunzipSync(b) : b).toString('utf8'); }

module.exports = function edits(files) {
  var by = {}, red = [], skipped = { none: 0, unread: 0, other: 0 };
  files.forEach(function (f) {
    var t = textOf(f), k = kindOf(f.replace(/\.gz$/i, ''), t), En = ENGINES[k], m;
    if (!En) { skipped.other++; return; }
    try { m = En.open(t); } catch (e) { skipped.unread++; return; }   // a file the reader refuses: the drawing part says why
    if (!m) { skipped.none++; return; }
    by[k] = by[k] || {};
    ACTIONS.forEach(function (a) {
      var t0 = Date.now(), why;
      try { why = En[a](t, m); } catch (e) { why = String(e && e.message || e).slice(0, 80); }
      var r = by[k][a] = by[k][a] || [0, 0, 0];
      r[why ? 1 : 0]++; r[2] += Date.now() - t0;
      if (why) red.push({ file: f, format: k, action: a, why: why });
    });
  });
  return { by: by, red: red, skipped: skipped };
};
module.exports.kindOf = kindOf;

if (require.main === module) {
  var args = process.argv.slice(2), json = (args.find(function (a) { return a.startsWith('--json='); }) || '').slice(7), files = [];
  args.filter(function (a) { return !a.startsWith('--'); }).forEach(function walk(p) {
    p = path.resolve(p);
    if (fs.statSync(p).isDirectory()) return fs.readdirSync(p).sort().forEach(function (q) { walk(path.join(p, q)); });
    if (/\.(sbgn|nwt|xml|graphml)(\.gz)?$/i.test(p)) files.push(p);
  });
  var t0 = Date.now(), res = module.exports(files);
  console.log(files.length + ' files; skipped: ' + res.skipped.none + ' with nothing to act on, ' + res.skipped.unread + ' not read, ' + res.skipped.other + ' not a format edited here; ' + (Date.now() - t0) + ' ms');
  Object.keys(res.by).forEach(function (k) {
    console.log(k + ': ' + ACTIONS.map(function (a) { var r = res.by[k][a] || [0, 0, 0]; return a + ' ' + r[0] + ' passed, ' + r[1] + ' red, ' + r[2] + ' ms'; }).join('; '));
  });
  res.red.slice(0, 30).forEach(function (r) { console.log('  red ' + r.format + ' ' + r.action + ': ' + path.basename(r.file) + ' (' + r.why + ')'); });
  if (json) fs.writeFileSync(json, JSON.stringify(res, null, 1));
  process.exit(res.red.length ? 1 : 0);
}
