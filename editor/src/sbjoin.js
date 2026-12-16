// ---------- the SBGN-ML part of joining versions (editor/src/sbjoin.js) ----------
// merge.js joins three versions of a map item by item, so a line can come from one side and the glyph it ends at from the
// other. SBGN-ML writes a line's start and end as places on the map, not as offsets from its glyph, so such a line keeps
// pointing where the glyph was on its own side. Each end whose glyph (or port) came from the other side is put back at
// the same offset from that glyph as on the line's own side; a port taken apart from its glyph the same way. Given the
// versions as merge.js reads them ({ R: the result, O, T, side: item key to 'o' or 't' }); gives the edits to the
// result's text, [{ s, e, str }], none for a file that is not SBGN-ML. Imports nothing.
export function sbJoinEnds(J) {
  var R = J.R, local = function (el) { return el.tag.split(':').pop(); };
  if (!R.root || local(R.root) !== 'sbgn') return [];
  var V = { o: J.O, t: J.T }, ids = new Map();
  var byId = function (v) {   // id -> element, the items of version v
    if (!ids.has(v)) { var m = {}; Object.keys(v.byPath).forEach(function (p) { var e = v.byPath[p]; if (e.key && e.at.id != null && !m[e.at.id]) m[e.at.id] = e; }); ids.set(v, m); }
    return ids.get(v);
  };
  var kid = function (el, tag) { return el.kids.filter(function (c) { return local(c) === tag; })[0] || null; };
  var xy = function (el) { var x = parseFloat(el.at.x), y = parseFloat(el.at.y); return x === x && y === y ? [x, y] : null; };
  var mid = function (g) { var b = kid(g, 'bbox'); if (!b) return null; var p = xy(b), w = parseFloat(b.at.w) || 0, h = parseFloat(b.at.h) || 0; return p && [p[0] + w / 2, p[1] + h / 2]; };
  var at = function (v, id) { var e = byId(v)[id]; return !e ? null : local(e) === 'port' ? xy(e) : local(e) === 'glyph' ? mid(e) : null; };
  var fix = {}, edits = [], num = function (v) { return String(+v.toFixed(3)); };
  var put = function (el, p) {   // el's x and y set to p in the result's text
    var tag = R.text.slice(el.s, el.oe);
    edits.push({ s: el.s, e: el.oe, str: tag.replace(/(\s)(x|y)(\s*=\s*)(["'])[^"']*\4/g, function (m, sp, ax, eq, q) { return sp + ax + eq + q + num(ax === 'x' ? p[0] : p[1]) + q; }) });
  };
  // where el (in the result, taken from side w) should be: at its offset from the thing id on side w, put on that thing
  // as the result has it; null when they agree or either is missing
  var follow = function (el, w, id, here) {
    var q = xy(el), wv = V[w], k = byId(R)[id], own = byId(wv)[id];
    if (!q || !k || !own || (J.side[k.key] === w && !here)) return null;   // a port moved with its glyph moves the lines at it too
    var a = at(wv, id), b = here || at(R, id), ew = byId(wv)[el.at.id != null ? el.at.id : el.up.at.id];   // a port itself, or the line holding a start or end
    if (!a || !b || !ew) return null;
    var e0 = local(el) === 'port' ? xy(ew) : xy(kid(ew, local(el)));   // the same point on side w, in its own frame
    if (!e0) return null;
    var p = [b[0] + e0[0] - a[0], b[1] + e0[1] - a[1]];
    return Math.abs(p[0] - q[0]) > 0.01 || Math.abs(p[1] - q[1]) > 0.01 ? p : null;
  };
  var items = byId(R);
  Object.keys(items).forEach(function (id) {   // ports first: a line at a port takes the port's new place
    var e = items[id], w = J.side[e.key], g = e.up;
    if (local(e) !== 'port' || !w || !g || g.at.id == null) return;
    var p = follow(e, w, g.at.id);
    if (p) { fix[id] = p; put(e, p); }
  });
  Object.keys(items).forEach(function (id) {
    var e = items[id], w = J.side[e.key];
    if (local(e) !== 'arc' || !w) return;
    [['start', 'source'], ['end', 'target']].forEach(function (q) {
      var pt = kid(e, q[0]), ref = e.at[q[1]];
      if (!pt || ref == null) return;
      var p = follow(pt, w, ref, fix[ref]);
      if (p) put(pt, p);
    });
  });
  return edits;
}
