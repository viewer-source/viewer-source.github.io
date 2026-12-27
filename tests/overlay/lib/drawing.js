// A copy of the rebuilt editor's lib/drawing.js at e7b0be5d, a helper of the overlay tests only.
// L2 Drawing model (notes/core-design.md, L2; notes/meaning-layer-design.md, part A): what is drawn, by handle.
//
// Plain data in five parts and one order:
//   glyphs { id: { kind, look, box, parent, label, paint, refs, group, copies, way, ports, ... } }
//   aux    { id: { of, kind, value, site, at, ... } }        small items on a glyph (state variables, units)
//   arcs   { id: { kind, from, to, points, count, paint, ... } }
//   groups { id: { name, kind, refs, residues, ... } }       facts several glyphs share (a CellDesigner species)
//   layer  { id: { kind: 'background', picture, box, zi } } attached to nothing, in no order: a picture under or over the
//                                                          map (CellDesigner's layer texts naming one), zi its Z-Index;
//          { kind: 'text', words, box, size, paint }          a free text (a layer text naming no picture, row 23c)
//   order  [ glyph and arc ids ]                             one order for drawing and for clicks
// An arc's end is { glyph, port } (a port the glyph names in its ports), { glyph, at } (an outline point),
// { arc, seg, f } (a place along another arc) or { aux } (an item on a glyph: an ER assignment to a state variable,
// existence or location; notes/er-book/design.md, section 1). Ids are handles of the session, opaque: no code reads
// their letters.
// A glyph lies inside a glyph (parent) or on a line (on: { arc, seg, f }, an ER outcome on its statement line: seg the
// segment, 0 to the line's bend points, f the share of it), never both. Its box is kept, a square centred on the place,
// written by the change that moves or bends the line (editor/moving.js follow); the place is the truth.
// Glyph and line kinds are the formats' words, never checked here; ER's (section 1): entity, perturbing agent, outcome,
// variable value, implicit xor, interaction (the circle of an n-ary one, and the line of each arm or of a binary one),
// fork, phenotype, the logical operators; aux kinds state variable (its name in variable, no value), existence,
// location, unit of information; a line's relation 'cis' or 'trans' (checked), beside count.
//
//   create(data)        -> a drawing; the data checked whole, refused with its problems
//   d.get(id), d.partOf(id), d.has(id)
//   d.children(id)      the glyphs whose parent it is;  d.arcsAt(id) the arcs ending on it (a glyph, an arc or an aux
//                       item);  d.onLine(id) the glyphs placed on the arc id;  d.placed() how many glyphs lie on lines
//   d.auxOf(id)         its aux items;  d.members(groupId) the glyphs of a group;  d.group(id) a glyph's group record
//   d.order             the drawing order (read only);  d.place(id) an item's place in it
//   d.applyOps(ops)     the operations of a change (lib/change.js) applied in turn, all or nothing: each is checked
//                       against the drawing first (a `from`, an item or a place that does not match refuses it, as a
//                       stale change) and must leave the drawing whole (below); a refusal leaves it as it was
//   d.check()           -> the problems found by checking everything again from the data, the indices included ([] when
//                       whole): every parent a glyph and no cycle of parents, every arc end there (its port too), no arc
//                       ending on itself, every aux item on a glyph, every group named exists, order holding every
//                       glyph and arc once, no cycle of arcs ending on arcs; a glyph on a line: the line there, no parent
//                       beside it, its place on one of the line's segments, nothing it hangs on hanging on it in turn
//                       (an outcome on a line that ends on it); a line's relation cis or trans
//   d.data()            -> a plain copy of the data;  d.newId(letter) -> an id never used in this drawing; with
//                       d.tag set (a tab's, L10's two tabs) the id carries it, so two tabs never give one id twice;
//                       inside d.scope ({ tag, n }: one change of a tab, set by L8) the ids are the change's own,
//                       the same in every tab that writes it, and the same when it is written again
//   The map itself is '@map' (never an item's id): two keys, set by { op: 'set', id: '@map', key, from, to }: notation
//   ('pd', 'af', 'er'; an Activity Flow map turned Process Description and back, its file's language; never set into or
//   out of 'er', which a map has only as its file opened it) and viewBase (an
//   object or undefined: what an SBGN-ML file is taken to have been opened as after the editor's AF views turned it,
//   sbgnml-turn.js view; undefined, the file as opened)
//   d.with(ops)         -> a new drawing: a copy with the operations applied (as applyOps), this one unchanged; for an
//                       adapter that looks at the drawing as a change leaves it, or as it was before one
// Items given back by get are the drawing's own: read them, never change them; every change goes through applyOps.
(function () {
  'use strict';
  var C = typeof require === 'function' ? require('./change.js') : globalThis.FreshChange;
  var same = C.same, clone = C.clone;
  var PARTS = ['glyphs', 'aux', 'arcs', 'groups', 'layer'];
  var MAP = '@map', MAP_KEYS = {   // the map's own keys and the values each takes
    notation: function (v) { return /^(pd|af|er)$/.test(v); },
    viewBase: function (v) { return v === undefined || (!!v && typeof v === 'object' && !Array.isArray(v)); }
  };

  function create(data) {
    data = data || {};
    var d = new Drawing();
    d.notation = data.notation || 'pd';
    if (data.viewBase !== undefined) d.viewBase = clone(data.viewBase);
    PARTS.forEach(function (p) {
      Object.keys(data[p] || {}).forEach(function (id) {
        if (id === MAP) throw new Error('drawing: the id ' + MAP + ' is the map\'s own');
        if (d.where.has(id)) throw new Error('drawing: id ' + id + ' is used twice');
        d[p][id] = clone(data[p][id]); d.where.set(id, p); d.seen.add(id);
      });
    });
    d.order = (data.order || []).slice();
    index(d);
    var problems = d.check();
    if (problems.length) throw new Error('drawing: ' + problems.slice(0, 5).join('; ') + (problems.length > 5 ? ' ...' : ''));
    return d;
  }

  function Drawing() {
    this.notation = 'pd';
    // no prototype, so an id such as constructor or __proto__ is only ever an id
    this.glyphs = Object.create(null); this.aux = Object.create(null); this.arcs = Object.create(null); this.groups = Object.create(null); this.layer = Object.create(null);
    this.order = [];
    this.where = new Map();   // id -> its part
    this.seen = new Set();    // every id this drawing has held, so none is given twice
    this.n = 0;
  }
  var D = Drawing.prototype;

  // ---- the indices: what lies inside, what ends here, what hangs on, who shares a group
  function index(d) {
    var x = d.ix = { children: new Map(), arcsAt: new Map(), auxOf: new Map(), members: new Map(), onLine: new Map() }, self = d;
    Object.keys(d.glyphs).forEach(function (id) {
      var g = self.glyphs[id];
      if (g.parent != null) put(x.children, g.parent, id);
      if (g.group != null) put(x.members, g.group, id);
      if (onArc(g) != null) put(x.onLine, g.on.arc, id);
    });
    d.rank = new Map(); d.rankN = 0;   // an item on a glyph keeps its place among the glyph's items, through a remove and its undo
    Object.keys(d.aux).forEach(function (id) { d.rank.set(id, d.rankN++); put(x.auxOf, self.aux[id].of, id); });
    Object.keys(d.arcs).forEach(function (id) { ends(self.arcs[id]).forEach(function (t) { put(x.arcsAt, t, id); }); });
  }
  function put(m, k, v) { var s = m.get(k); if (!s) m.set(k, s = new Set()); s.add(v); }
  function take(m, k, v) { var s = m.get(k); if (s) { s.delete(v); if (!s.size) m.delete(k); } }
  function list(m, k) { var s = m.get(k); return s ? Array.from(s) : []; }
  function endOn(e) { return e && (e.glyph != null ? e.glyph : e.arc != null ? e.arc : e.aux); }
  function onArc(g) { return g.on && typeof g.on === 'object' ? g.on.arc : null; }
  function ends(a) {
    var t = [], f = endOn(a.from), o = endOn(a.to);
    if (f != null) t.push(f);
    if (o != null && o !== f) t.push(o);
    return t;
  }

  D.get = function (id) { var p = this.where.get(id); return p ? this[p][id] : undefined; };
  D.has = function (id) { return this.where.has(id); };
  D.partOf = function (id) { return this.where.get(id); };
  D.children = function (id) { return list(this.ix.children, id); };
  D.onLine = function (id) { return list(this.ix.onLine, id); };
  D.placed = function () { var n = 0; this.ix.onLine.forEach(function (s) { n += s.size; }); return n; };
  D.arcsAt = function (id) { return list(this.ix.arcsAt, id); };
  D.auxOf = function (id) { var r = this.rank; return list(this.ix.auxOf, id).sort(function (a, b) { return r.get(a) - r.get(b); }); };
  D.members = function (id) { return list(this.ix.members, id); };
  D.group = function (id) { var g = this.glyphs[id]; return g && g.group != null ? this.groups[g.group] || null : null; };
  D.place = function (id) { return this.order.indexOf(id); };
  D.newId = function (letter) {
    var id;
    if (this.scope) { id = (letter || 'x') + this.scope.tag + '_' + (++this.scope.n); this.seen.add(id); return id; }
    do { id = (letter || 'x') + (++this.n) + (this.tag || ''); } while (this.seen.has(id));
    this.seen.add(id);
    return id;
  };
  D.with = function (ops) { var c = create(this.data()); c.n = this.n; c.tag = this.tag; c.scope = this.scope; this.seen.forEach(function (id) { c.seen.add(id); }); c.applyOps(ops); return c; };   // the ids held before count as used (newId)
  D.data = function () {
    var self = this, o = { notation: this.notation };
    if (this.viewBase !== undefined) o.viewBase = clone(this.viewBase);
    PARTS.forEach(function (p) { if (p !== 'layer' || Object.keys(self.layer).length) o[p] = clone(self[p]); });   // most maps have no layer items
    var r = this.rank, ax = {};   // the items on glyphs in their places, so a copy keeps them (with, a journal's snapshot)
    Object.keys(o.aux).sort(function (a, b) { return r.get(a) - r.get(b); }).forEach(function (k) { ax[k] = o.aux[k]; });
    o.aux = ax;
    o.order = this.order.slice();
    return o;
  };

  // ---- what makes the drawing whole, asked of one item
  function endProblem(d, e, self) {
    if (!e || typeof e !== 'object') return 'an end that is not an object';
    var on = (e.glyph != null) + (e.arc != null) + (e.aux != null);
    if (on !== 1) return e.aux != null ? 'an end on an item and on a glyph or an arc' : 'an end on neither a glyph nor an arc, or on both';
    if (e.aux != null) {
      if (!d.aux[e.aux]) return 'an end on ' + e.aux + ', no glyph item';
      if (e.port != null || e.at != null) return 'an end on item ' + e.aux + ' with a port or a point';
    } else if (e.glyph != null) {
      var g = d.glyphs[e.glyph];
      if (!g) return 'an end on ' + e.glyph + ', no glyph';
      if (e.port != null && !(g.ports && Object.prototype.hasOwnProperty.call(g.ports, e.port)))
        return 'an end on port ' + e.port + ', which ' + e.glyph + ' does not have';
    } else {
      if (!d.arcs[e.arc] && e.arc !== self) return 'an end on ' + e.arc + ', no arc';
      if (e.arc === self) return 'an arc ending on itself';
    }
    return null;
  }
  function parentProblem(d, id, parent) {
    if (parent == null) return null;
    if (parent === id) return 'a cycle of parents: ' + id + ' in itself';
    if (!d.glyphs[parent]) return 'parent ' + parent + ' is no glyph';
    for (var p = parent, n = 0; p != null; p = d.glyphs[p] ? d.glyphs[p].parent : null) {
      if (p === id) return 'a cycle of parents through ' + id;
      if (++n > 1e6) return 'a cycle of parents above ' + id;
    }
    return null;
  }
  // arcs ending on arcs never go round: each would hold the other, and neither could be deleted
  function arcCycle(d, id, it) {
    var seen = new Set(), stack = [it];
    while (stack.length) {
      var a = stack.pop();
      [a.from, a.to].forEach(function (e) {
        if (!e || e.arc == null || seen.has(e.arc)) return;
        seen.add(e.arc);
        if (e.arc !== id && d.arcs[e.arc]) stack.push(d.arcs[e.arc]);
      });
    }
    return seen.has(id) ? 'a cycle of arcs ending on arcs through ' + id : null;
  }
  // the same for the whole drawing in one pass (each arc visited once), for check() and create
  function arcCycles(d) {
    var state = new Map(), out = [];   // 1 on the path, 2 done
    Object.keys(d.arcs).forEach(function (start) {
      if (state.get(start)) return;
      var stack = [[start, 0]];
      state.set(start, 1);
      while (stack.length) {
        var top = stack[stack.length - 1], a = d.arcs[top[0]], e = [a.from, a.to][top[1]++];
        if (top[1] > 2) { state.set(top[0], 2); stack.pop(); continue; }
        if (!e || e.arc == null || !d.arcs[e.arc] || e.arc === top[0]) continue;
        var st = state.get(e.arc);
        if (st === 1) out.push(e.arc + ': a cycle of arcs ending on arcs through ' + e.arc);
        else if (!st) { state.set(e.arc, 1); stack.push([e.arc, 0]); }
      }
    });
    return out;
  }
  // a glyph on a line (ER's outcome): the line there, no parent beside it; its place on a segment the line has is asked
  // at the end of the change (applyOps) and in check(), as a bend point and the places on its line change in one change
  function onProblem(d, it) {
    var o = it.on;
    if (!o || typeof o !== 'object' || Array.isArray(o)) return 'on a line that is not an object';
    if (it.parent != null) return 'inside ' + it.parent + ' and on a line at once';
    if (o.arc == null || !d.arcs[o.arc]) return 'on ' + o.arc + ', no arc';
    if (!Number.isInteger(o.seg) || o.seg < 0 || !(typeof o.f === 'number' && o.f >= 0 && o.f <= 1)) return 'on ' + o.arc + ' at no place (seg ' + o.seg + ', f ' + o.f + ')';
    return null;
  }
  function segProblem(d, it) {
    var o = it.on, n = (d.arcs[o.arc].points || []).length;
    return o.seg > n ? 'on ' + o.arc + ' at segment ' + o.seg + ', which has ' + (n + 1) : null;
  }
  // what an item hangs on (cannot go before it does): a glyph its parent and its line, an arc what its ends are on, an
  // aux item its glyph
  function hangsOnOf(d, id, it) {
    var p = d.where.get(id), out = [];
    if (p === 'glyphs') { if (it.parent != null) out.push(it.parent); if (onArc(it) != null) out.push(it.on.arc); }
    else if (p === 'arcs') ends(it).forEach(function (t) { out.push(t); });
    else if (p === 'aux') out.push(it.of);
    return out;
  }
  // nothing an item hangs on hangs on it in turn: past parents (parentProblem) and arcs on arcs (arcCycle), the cycles
  // a glyph on a line makes (an outcome on a line that ends on it, or on a glyph inside it)
  function hangCycle(d, id, it) {
    var seen = new Set(), stack = hangsOnOf(d, id, it);
    while (stack.length) {
      var x = stack.pop();
      if (x === id) return 'a cycle of items hanging on each other through ' + id;
      if (seen.has(x)) continue;
      seen.add(x);
      var p = d.where.get(x), y = p && d[p][x];
      if (y) hangsOnOf(d, x, y).forEach(function (t) { stack.push(t); });
    }
    return null;
  }
  // the same for the whole drawing: every cycle of hanging passes through a glyph on a line, as parents never reach an
  // arc and arcs on arcs are arcCycles'
  function onCycles(d) {
    var out = [];
    d.ix.onLine.forEach(function (s) { s.forEach(function (g) { var c = d.glyphs[g] && hangCycle(d, g, d.glyphs[g]); if (c) out.push(g + ': ' + c); }); });
    return out;
  }

  function itemProblem(d, part, id, it, whole) {
    if (!it || typeof it !== 'object' || Array.isArray(it)) return id + ' is not an object';
    if (part === 'glyphs') {
      var pp = parentProblem(d, id, it.parent);
      if (pp) return id + ': ' + pp;
      if (it.group != null && !d.groups[it.group]) return id + ': group ' + it.group + ' does not exist';
      if (it.on != null) {
        var op = onProblem(d, it) || (whole ? null : hangCycle(d, id, it));
        if (op) return id + ': ' + op;
      } else if (!whole && it.parent != null && d.ix && d.ix.onLine.size) {
        var hc = hangCycle(d, id, it);
        if (hc) return id + ': ' + hc;
      }
    } else if (part === 'aux') {
      if (!d.glyphs[it.of]) return id + ': on ' + it.of + ', no glyph';
      if (!whole && d.ix && d.ix.onLine.size) { var ac = hangCycle(d, id, it); if (ac) return id + ': ' + ac; }
    } else if (part === 'layer') {
      if (!Array.isArray(it.box) || it.box.length !== 4 || !it.box.every(isFinite)) return id + ': a layer item with no box';
    } else if (part === 'arcs') {
      var a = endProblem(d, it.from, id) || endProblem(d, it.to, id) || (it.relation !== undefined && !/^(cis|trans)$/.test(it.relation) ? 'relation ' + JSON.stringify(it.relation) + ', not cis or trans' : null) ||
        (whole ? null : arcCycle(d, id, it) || (d.ix && d.ix.onLine.size ? hangCycle(d, id, it) : null));
      if (a) return id + ': ' + a;
    }
    return null;
  }

  // ---- one operation, checked then applied; returns nothing, throws with the drawing unchanged
  function applyOp(d, o) {
    var part, it, self = d;
    if (o.op === 'add') {
      part = o.part;
      if (PARTS.indexOf(part) < 0) throw new Error('add ' + o.id + ': no part ' + part);
      if (o.id === MAP) throw new Error('add ' + o.id + ': the id is the map\'s own');
      if (d.where.has(o.id)) throw new Error('add ' + o.id + ': the id is in use');
      var ordered = part === 'glyphs' || part === 'arcs';
      if (!ordered && o.at !== undefined) throw new Error('add ' + o.id + ': only glyphs and arcs have a place');
      var at = o.at;
      if (ordered && !(Number.isInteger(at) && at >= 0 && at <= d.order.length)) throw new Error('add ' + o.id + ': no place ' + at + ' in the order');
      it = clone(o.item);
      d.where.set(o.id, part);   // so an arc may name itself in the check, and the parent walk sees the new glyph
      var pr = itemProblem(d, part, o.id, it);
      if (pr) { d.where.delete(o.id); throw new Error('add ' + pr); }
      d[part][o.id] = it; d.seen.add(o.id);
      if (ordered) d.order.splice(at, 0, o.id);
      link(d, part, o.id, it);
    } else if (o.op === 'remove') {
      part = d.where.get(o.id);
      if (!part) throw new Error('remove ' + o.id + ': no such item');
      if (part !== o.part) throw new Error('remove ' + o.id + ': it is in ' + part + ', not ' + o.part);
      it = d[part][o.id];
      if (!same(it, o.item)) throw new Error('remove ' + o.id + ': the item is not the one named (a stale change)');
      var hang = d.children(o.id).length + d.arcsAt(o.id).length + d.auxOf(o.id).length + d.onLine(o.id).length +
        (part === 'groups' ? d.members(o.id).length : 0);
      if (hang) throw new Error('remove ' + o.id + ': items still hang on it');
      if (part === 'glyphs' || part === 'arcs') {
        // the operation names the place: checked there, the search only to word a refusal (large deletes stay linear)
        if (d.order[o.at] !== o.id) throw new Error('remove ' + o.id + ': its place is ' + d.order.indexOf(o.id) + ', not ' + o.at);
        d.order.splice(o.at, 1);
      } else if (o.at !== undefined) throw new Error('remove ' + o.id + ': only glyphs and arcs have a place');
      unlink(d, part, o.id, it);
      delete d[part][o.id]; d.where.delete(o.id);
    } else if (o.op === 'set' && o.id === MAP) {
      if (!Object.prototype.hasOwnProperty.call(MAP_KEYS, o.key)) throw new Error('set ' + o.key + ' of the map: the map has no such key');
      if (!same(d[o.key], o.from)) throw new Error('set ' + o.key + ' of the map: it is not what the change found (a stale change)');
      if (!MAP_KEYS[o.key](o.to)) throw new Error('set ' + o.key + ' of the map: no value ' + JSON.stringify(o.to));
      // ER is its own format (notes/er-book/principles.md, principle 0): no change turns a map into or out of it
      if (o.key === 'notation' && o.from !== o.to && (o.from === 'er' || o.to === 'er')) throw new Error('set notation of the map: ' + (o.from === 'er' ? 'an Entity Relationship map stays Entity Relationship' : 'no map is turned into Entity Relationship'));
      if (o.to === undefined) delete d[o.key]; else d[o.key] = clone(o.to);
    } else if (o.op === 'set') {
      part = d.where.get(o.id);
      if (!part) throw new Error('set ' + o.id + ': no such item');
      it = d[part][o.id];
      if (o.key === 'z') {
        if (d.order[o.from] !== o.id) {
          var z = d.order.indexOf(o.id);
          throw new Error('set z of ' + o.id + ': ' + (z < 0 ? 'it has no place' : 'its place is ' + z + ', not ' + o.from));
        }
        z = o.from;
        if (!(Number.isInteger(o.to) && o.to >= 0 && o.to < d.order.length)) throw new Error('set z of ' + o.id + ': no place ' + o.to);
        d.order.splice(z, 1); d.order.splice(o.to, 0, o.id);
        return;
      }
      if (!same(it[o.key], o.from)) throw new Error('set ' + o.key + ' of ' + o.id + ': it is not what the change found (a stale change)');
      var next = Object.assign({}, it);
      if (o.to === undefined) delete next[o.key]; else next[o.key] = clone(o.to);
      var p2 = itemProblem(d, part, o.id, next);
      if (p2) throw new Error('set ' + o.key + ' of ' + o.id + ': ' + p2);
      if (part === 'glyphs' && o.key === 'ports') {
        d.arcsAt(o.id).forEach(function (aid) {
          var a = self.arcs[aid];
          [a.from, a.to].forEach(function (e) {
            if (e && e.glyph === o.id && e.port != null && !(next.ports && Object.prototype.hasOwnProperty.call(next.ports, e.port)))
              throw new Error('set ports of ' + o.id + ': ' + aid + ' ends on port ' + e.port);
          });
        });
      }
      var keep = part === 'aux' && o.key !== 'of';   // an item on a glyph keeps its place among the glyph's items (session 20)
      if (!keep) unlink(d, part, o.id, it);
      if (o.to === undefined) delete it[o.key]; else it[o.key] = next[o.key];
      if (!keep) link(d, part, o.id, it);
    } else {
      throw new Error('no operation ' + JSON.stringify(o.op));
    }
  }

  function link(d, part, id, it) {
    var x = d.ix;
    if (part === 'glyphs') { if (it.parent != null) put(x.children, it.parent, id); if (it.group != null) put(x.members, it.group, id); if (onArc(it) != null) put(x.onLine, it.on.arc, id); }
    else if (part === 'aux') { if (!d.rank.has(id)) d.rank.set(id, d.rankN++); put(x.auxOf, it.of, id); }
    else if (part === 'arcs') ends(it).forEach(function (t) { put(x.arcsAt, t, id); });
  }

  function unlink(d, part, id, it) {
    var x = d.ix;
    if (part === 'glyphs') { if (it.parent != null) take(x.children, it.parent, id); if (it.group != null) take(x.members, it.group, id); if (onArc(it) != null) take(x.onLine, it.on.arc, id); }
    else if (part === 'aux') take(x.auxOf, it.of, id);
    else if (part === 'arcs') ends(it).forEach(function (t) { take(x.arcsAt, t, id); });
  }


  // the glyphs on lines a change touched (the glyph set or added, or the points of its line set): their places asked
  // once the whole change is in, so a bend point and the places it renumbers go in one change in any order
  function touchedOn(d, ops) {
    var out = new Set();
    if (!d.ix.onLine.size) return out;
    ops.forEach(function (o) {
      if (o.op === 'remove' || o.id === MAP) return;
      var p = d.where.get(o.id);
      if (p === 'glyphs' && d.glyphs[o.id].on != null) out.add(o.id);
      else if (p === 'arcs') d.onLine(o.id).forEach(function (g) { out.add(g); });
    });
    return out;
  }
  D.applyOps = function (ops) {
    var done = [];
    try {
      for (var i = 0; i < ops.length; i++) { applyOp(this, ops[i]); done.push(ops[i]); }
      var self = this;
      touchedOn(this, ops).forEach(function (g) { var sp = segProblem(self, self.glyphs[g]); if (sp) throw new Error(g + ': ' + sp); });
    } catch (e) {
      var self = this;
      done.reverse().forEach(function (o) { applyOp(self, C.invert({ name: 'x', ops: [o] }).ops[0]); });
      e.message = 'drawing: ' + (i < ops.length ? 'operation ' + i : 'the change') + ' refused: ' + e.message;
      throw e;
    }
  };

  D.check = function () {
    var self = this, out = [], seenOrder = new Set();
    PARTS.forEach(function (p) {
      Object.keys(self[p]).forEach(function (id) {
        if (self.where.get(id) !== p) out.push(id + ': not recorded in ' + p);
        var pr = itemProblem(self, p, id, self[p][id], true);
        if (pr) out.push(pr);
      });
    });
    arcCycles(this).forEach(function (pr) { out.push(pr); });
    Object.keys(this.glyphs).forEach(function (id) { var g = self.glyphs[id]; if (g.on != null && !onProblem(self, g)) { var sp = segProblem(self, g); if (sp) out.push(id + ': ' + sp); } });
    this.order.forEach(function (id) {
      var p = self.where.get(id);
      if (p !== 'glyphs' && p !== 'arcs') out.push('order: ' + id + ' is no glyph or arc');
      if (seenOrder.has(id)) out.push('order: ' + id + ' twice');
      seenOrder.add(id);
    });
    ['glyphs', 'arcs'].forEach(function (p) {
      Object.keys(self[p]).forEach(function (id) { if (!seenOrder.has(id)) out.push('order: ' + id + ' missing'); });
    });
    var kept = this.ix;
    index(this);
    onCycles(this).forEach(function (pr) { out.push(pr); });
    ['children', 'arcsAt', 'auxOf', 'members', 'onLine'].forEach(function (k) {
      if (!kept) return;
      var a = kept[k], b = self.ix[k], keys = new Set(Array.from(a.keys()).concat(Array.from(b.keys())));
      keys.forEach(function (key) {
        var x = Array.from(a.get(key) || []).sort().join(' '), y = Array.from(b.get(key) || []).sort().join(' ');
        if (x !== y) out.push('index ' + k + ' of ' + key + ': kept ' + (x || 'none') + ', from the data ' + (y || 'none'));
      });
    });
    return out;
  };

  // two points of a curve a unit or less apart are one sharp corner in it, as yEd draws them
  function corner(p, q) { return !!q && Math.hypot(q[0] - p[0], q[1] - p[1]) <= 1.01; }
  var api = { create: create, MAP: MAP, corner: corner };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else globalThis.FreshDrawing = api;
})();
