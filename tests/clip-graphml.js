// graphml_edit.js's copy and paste (clipOut, clipIn) on the demo's and the test set's GraphML maps, as the editor does it
// (editor/src/create.js gmClipIn): a piece of a map (a compartment with what it holds where there is one, and its first
// top nodes, with the edges between them) cut from the file, pasted into the same map (shifted) and into another map.
// Checks:
//   1. the result reads as a yEd file (graphml_edit.read) with one more node per pasted node and one more edge per
//      pasted edge; every node, edge and graph id unique (but for ids the map had twice already); every edge's ends name nodes of the map;
//   2. the pasted edges' ends are pasted nodes; the map's own nodes and edges are as they were (their text unchanged);
//   3. each pasted top node's text is the copied one but for ids, edge ends, data keys, picture numbers and places;
//   4. every data element names a key the map declares, of the same kind as the one it named in the copy (yEd's type,
//      else the property's name);
//   5. yrender draws every pasted node and edge the source map drew; a map yrender cannot draw alone (a shape of yEd's it
//      does not know) is said once on a line of its own, its pastes still held to 1 to 4.
//   node tests/clip-graphml.js --data=<clone of the site's data repository> | GraphML files or folders ...
var fs = require('fs'), path = require('path');
var here = path.join(__dirname, '..'), GE = require(path.join(here, 'renderers/converter/graphml_edit.js')), yr = require(path.join(here, 'renderers/yrender/yrender.js'));
var X = require('@xmldom/xmldom'), opt = { DOMParser: X.DOMParser };
var args = process.argv.slice(2), dataArg = args.filter(function (a) { return /^--data=/.test(a); })[0], files = [];
args = args.filter(function (a) { return !/^--data=/.test(a); });
if (!args.length && !dataArg) { console.log('give --data=<clone of the site\'s data repository>, or GraphML files or folders'); process.exit(2); }
(args.length ? args : [path.join(dataArg.slice(7), 'maps'), path.join(dataArg.slice(7), 'test-maps')]).forEach(function walk(p) {
  var st; try { st = fs.statSync(p); } catch (e) { return; }
  if (st.isDirectory()) fs.readdirSync(p).sort().forEach(function (f) { walk(path.join(p, f)); });
  else if (/\.graphml$/.test(p)) files.push(p);
});
function at(tag, k) { var m = new RegExp('\\s' + k.replace(/\./g, '\\.') + '="([^"]*)"').exec(tag); return m ? m[1] : null; }
function blocks(t, name) {   // id -> its element's text, for every element of that name (nested ones counted)
  var out = {}, re = new RegExp('<(/?)' + name + '(?=[\\s>/])[^>]*?(/?)>', 'g'), m, st = [];
  while ((m = re.exec(t))) {
    if (m[1]) { var s = st.pop(); out[s[1]] = t.slice(s[0], m.index + m[0].length); }
    else if (m[2]) out[at(m[0], 'id')] = m[0];
    else st.push([m.index, at(m[0], 'id')]);
  }
  return out;
}
function keys(t) { var o = {}; (t.match(/<key(?=[\s>\/])[^>]*>/g) || []).forEach(function (k) { o[at(k, 'id')] = at(k, 'yfiles.type') || '@' + at(k, 'attr.name'); }); return o; }
function norm(s, K) {   // ids, ends, keys (by their kind), pictures, icons and places taken out
  return s.replace(/\s(id|source|target|refid|iconData)="[^"]*"/g, ' $1=""').replace(/(<data[^>]*\skey=")([^"]*)"/g, function (m, a, k) { return a + (K[k] || k) + '"'; })
    .replace(/<y:(Geometry|Point)\s[^>]*>/g, function (tag) { return tag.replace(/\s(x|y)="[^"]*"/g, ' $1=""'); }).replace(/\s+/g, ' ');
}
function piece(R) {   // the first compartment with content and what it holds, and the first three other top nodes
  var ids = {}, add = function (i) { ids[R.nodes[i].id] = 1; R.nodes[i].inside.forEach(function (c) { ids[R.nodes[c].id] = 1; }); };
  var c = R.nodes.findIndex(function (n) { return n.comp && n.kids.length && n.inside.length < 60; });
  if (c >= 0) add(c);
  R.nodes.filter(function (n, i) { return n.up == null && !n.comp && !ids[n.id]; }).slice(0, 3).forEach(function (n) { add(R.nodes.indexOf(n)); });
  return Object.keys(ids);
}
var bad = 0, done = 0, pasted = 0, edgesPasted = 0, keysMade = 0, undrawn = {};
function check(label, t0, t1, c, r, src) {
  var problems = [], R1;
  try { R1 = GE.read(t1, opt); } catch (e) { problems.push('not read: ' + e); }
  if (R1) {
    var R0 = GE.read(t0, opt), nNew = Object.keys(r.ids).filter(function (k) { return blocks(t1, 'node')[r.ids[k]] && !blocks(t0, 'node')[r.ids[k]]; }).length;
    var n0 = blocks(t0, 'node'), n1 = blocks(t1, 'node'), e0 = blocks(t0, 'edge'), e1 = blocks(t1, 'edge');
    var copied = Object.keys(blocks(src, 'node')).filter(function (k) { return r.ids[k] != null && c.all.indexOf(k) >= 0; });
    if (R1.nodes.length !== R0.nodes.length + copied.length) problems.push('nodes ' + R0.nodes.length + ' + ' + copied.length + ' != ' + R1.nodes.length);
    if (R1.edges.length !== R0.edges.length + r.arcs.length) problems.push('edges ' + R0.edges.length + ' + ' + r.arcs.length + ' != ' + R1.edges.length);
    var count = function (t) { var o = {}; (t.match(/<(node|edge|graph)(?=[\s>\/])[^>]*>/g) || []).forEach(function (tag) { var i = at(tag, 'id'); if (i != null) o[i] = (o[i] || 0) + 1; }); return o; }, c0 = count(t0), c1 = count(t1);
    Object.keys(c1).forEach(function (i) { if (c1[i] > 1 && c1[i] > (c0[i] || 0)) problems.push('id twice: ' + i); });   // one the map had twice already is the map's
    (t1.match(/<edge(?=[\s>\/])[^>]*>/g) || []).forEach(function (tag) { if (!n1[at(tag, 'source')] || !n1[at(tag, 'target')]) problems.push('edge ' + at(tag, 'id') + ': an end names no node'); });
    var mine = {}; Object.keys(r.ids).forEach(function (k) { mine[r.ids[k]] = 1; });
    r.arcs.forEach(function (a) { var tag = /^<edge[^>]*>/.exec(e1[a] || '')[0]; if (!tag || !mine[at(tag, 'source')] || !mine[at(tag, 'target')]) problems.push('pasted edge ' + a + ' leaves the paste'); });
    Object.keys(n0).forEach(function (k) { if (n1[k] == null) problems.push('own node gone: ' + k); else if (n0[k] !== n1[k] && !/<graph/.test(n0[k])) problems.push('own node changed: ' + k); });
    Object.keys(e0).forEach(function (k) { if (e0[k] !== e1[k]) problems.push('own edge changed: ' + k); });
    var K0 = keys(src), K1 = keys(t1);
    c.glyphs.forEach(function (g) {
      var a = norm(g.xml, K0), b = norm(blocks(t1, 'node')[r.ids[g.id]] || '', K1);
      if (a !== b) problems.push('pasted node ' + g.id + ' differs from the copy');
    });
    (t1.match(/<data(?=[\s>\/])[^>]*>/g) || []).forEach(function (tag) { if (!K1[at(tag, 'key')]) problems.push('data key not declared: ' + at(tag, 'key')); });
    var E0 = yr.elements(src, { DOMParser: X.DOMParser, classes: true }), E1 = yr.elements(t1, { DOMParser: X.DOMParser, classes: true });
    var alone = !E1 && yr.render(t0, { DOMParser: X.DOMParser, classes: true }).errors;   // the map's own limit of drawing, not the paste's
    if (alone && alone.length) undrawn[label.replace(/ into itself$/, '').replace(/^.* into /, '')] = alone.slice(0, 2).join(', ');
    else if (!E1) problems.push('yrender cannot draw it: ' + yr.render(t1, { DOMParser: X.DOMParser, classes: true }).errors.slice(0, 2).join(', '));
    else Object.keys(r.ids).forEach(function (k) { if (E0 && E0.one(k) && !E1.one(r.ids[k])) problems.push('not drawn: ' + k + ' as ' + r.ids[k]); });
    pasted += nNew; edgesPasted += r.arcs.length;
  }
  done++;
  if (problems.length) { bad++; console.log('PROBLEM ' + label + ': ' + problems.slice(0, 6).join('; ') + (problems.length > 6 ? ' (+' + (problems.length - 6) + ')' : '')); }
}
var texts = files.map(function (f) { return fs.readFileSync(f, 'utf8'); });
files.forEach(function (f, i) {
  var t = texts[i], R;
  try { R = GE.read(t, opt); } catch (e) { return; }
  var ids = piece(R);
  if (!ids.length) return;
  var c = GE.clipOut(t, ids, opt);
  if (!c) { bad++; console.log('PROBLEM ' + path.basename(f) + ': nothing copied'); return; }
  var r1 = GE.clipIn(t, c, { dx: 20, dy: 20 });
  check(path.basename(f) + ' into itself', t, r1.text, c, r1, t);
  var j = (i + 1) % files.length, t2 = texts[j];
  try { GE.read(t2, opt); } catch (e) { return; }
  var k2 = Object.keys(keys(t2)).length, r2 = GE.clipIn(t2, c, { dx: 300, dy: 40 });
  keysMade += Object.keys(keys(r2.text)).length - k2;
  check(path.basename(f) + ' into ' + path.basename(files[j]), t2, r2.text, c, r2, t);
});
Object.keys(undrawn).forEach(function (f) { console.log('NOT DRAWN ALONE ' + f + ' (the map\'s own shapes, not the paste): ' + undrawn[f]); });
console.log(files.length + ' maps, ' + done + ' pastes, ' + pasted + ' nodes and ' + edgesPasted + ' edges pasted, ' + keysMade + ' keys declared from copies; ' + (bad ? bad + ' with problems' : '0 problems'));
process.exit(bad ? 1 : 0);
