// Elements no one can see on a map: copies lying exactly on one another (the same kind and labels, the same place and
// size), and an element wholly under another drawn in front of it that does not hold it. Found from the boxes, the
// holders and the drawing's order alone; the editor marks them while editing (core.js hidMarks) and never writes the
// marks into the file. Imports nothing, so a test runs it under Node (tests/hidden.js).


// items: [{ kind, sig (its labels, joined), box: [x, y, w, h], up: the index of its holder or null, z: its place in the
// drawing (higher is in front), skip: left out (a reaction's square), open: drawn with no fill, so it covers nothing }]
// returns { stacks: [[i, ...] back to front, the last the one seen], covered: [[i, j]]: i wholly under j }
export function findHidden(items) {
  var TOL = 0.5;   // map units: two boxes this close on every side are the same place
  var CELL = 200;   // the grid the search goes through, so its time grows with the map, not with its square
  var same = function (a, b) { return Math.abs(a[0] - b[0]) <= TOL && Math.abs(a[1] - b[1]) <= TOL && Math.abs(a[2] - b[2]) <= TOL && Math.abs(a[3] - b[3]) <= TOL; };
  var inside = function (a, b) { return a[0] >= b[0] - TOL && a[1] >= b[1] - TOL && a[0] + a[2] <= b[0] + b[2] + TOL && a[1] + a[3] <= b[1] + b[3] + TOL; };
  var live = [];
  items.forEach(function (n, i) { if (!n.skip && n.box && n.box[2] > 0 && n.box[3] > 0) live.push(i); });
  var byZ = function (a, b) { return items[a].z - items[b].z; };
  // stacked copies: the same kind and labels in the same place (within TOL: sorted by x, each joined to those close after it)
  var bucket = new Map();
  live.forEach(function (i) {
    var k = items[i].kind + '\u0000' + items[i].sig;
    if (!bucket.has(k)) bucket.set(k, []);
    bucket.get(k).push(i);
  });
  var stacks = [], stacked = new Set();
  bucket.forEach(function (idx) {
    if (idx.length < 2) return;
    idx.sort(function (p, q) { return items[p].box[0] - items[q].box[0]; });
    var root = new Map(), find = function (i) { while (root.get(i) !== i) { root.set(i, root.get(root.get(i))); i = root.get(i); } return i; };
    idx.forEach(function (i) { root.set(i, i); });
    for (var a = 0; a < idx.length; a++)
      for (var c = a + 1; c < idx.length && items[idx[c]].box[0] - items[idx[a]].box[0] <= TOL; c++)
        if (same(items[idx[a]].box, items[idx[c]].box) && same(items[find(idx[a])].box, items[idx[c]].box)) root.set(find(idx[c]), find(idx[a]));   // near the stack's first too: no chain drifting off
    var groups = new Map();
    idx.forEach(function (i) { var r = find(i); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(i); });
    groups.forEach(function (g) { if (g.length > 1) { g.sort(byZ); stacks.push(g); g.forEach(function (i) { stacked.add(i); }); } });
  });
  // covered: wholly inside an element drawn in front of it that neither holds it nor is held by it
  var holds = function (a, b) { for (var u = items[b].up, guard = 0; u != null && guard < 1000; u = items[u].up, guard++) if (u === a) return true; return false; };
  var grid = new Map();
  live.forEach(function (j) {
    var b = items[j].box;
    for (var gx = Math.floor(b[0] / CELL); gx <= Math.floor((b[0] + b[2]) / CELL); gx++)
      for (var gy = Math.floor(b[1] / CELL); gy <= Math.floor((b[1] + b[3]) / CELL); gy++) {
        var k = gx + ',' + gy;
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(j);
      }
  });
  var covered = [];
  live.forEach(function (i) {
    if (stacked.has(i)) return;
    var a = items[i], here = new Set(), by = null;   // the cells of its corner, and of the corner half a unit right and down (a cover may start up to TOL inside it)
    [a.box[0], a.box[0] + TOL].forEach(function (x) { [a.box[1], a.box[1] + TOL].forEach(function (y) { (grid.get(Math.floor(x / CELL) + ',' + Math.floor(y / CELL)) || []).forEach(function (j) { here.add(j); }); }); });
    here.forEach(function (j) {
      if (j === i || items[j].z <= a.z || !inside(a.box, items[j].box)) return;
      if (holds(j, i) || holds(i, j)) return;
      if (items[j].open) return;   // a frame drawn with no fill (a compartment as an outline): what lies inside it shows
      if (by == null || items[j].z > items[by].z) by = j;
    });
    if (by != null) covered.push([i, by]);
  });
  stacks.sort(function (p, q) { return items[p[0]].box[1] - items[q[0]].box[1] || items[p[0]].box[0] - items[q[0]].box[0]; });
  covered.sort(function (p, q) { return items[p[0]].box[1] - items[q[0]].box[1] || items[p[0]].box[0] - items[q[0]].box[0]; });
  return { stacks: stacks, covered: covered };
}

// the words said about what was found: name(i) gives an element's name as read on the map
export function hiddenWords(found, name, keep) {   // keep: a map edited for its layout alone (SBML), where nothing is removed, so no way to remove is offered
  var nS = found.stacks.length, nC = found.covered.length, n = nS + nC;
  if (!n) return null;
  var names = [];
  found.stacks.forEach(function (g) { names.push(name(g[g.length - 1]) || 'an element with no name'); });
  found.covered.forEach(function (p) { names.push(name(p[0]) || 'an element with no name'); });
  names = names.filter(function (x, i, a) { return a.indexOf(x) === i; });
  var list = names.length > 4 ? names.slice(0, 4).join(', ') + ' and more' : join(names), one = n === 1;
  var text = (one ? 'An element lies under another, so nobody sees it: ' : 'Some elements lie under others, so nobody sees them: ') + list + '.\n\n' +
    (one ? 'It is' : 'They are') + ' still in the file and in what the map says. ' + (one ? 'The place is' : 'Each place is') + ' marked with red squares' + (keep ? '.' : ': right-click it and choose Remove hidden elements.');
  return { title: 'Hidden elements on this map', text: text, short: 'elements hidden under others (' + list + ')', places: n };
}
function join(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
