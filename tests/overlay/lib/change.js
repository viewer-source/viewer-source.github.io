// A copy of the rebuilt editor's lib/change.js at e7b0be5d, a helper of the overlay tests only.
// L3 Change (notes/core-design.md, L3; notes/meaning-layer-design.md, part C): what one edit does, as plain data.
//
// A change is a name and a list of operations on the drawing, of three kinds only:
//   { op: 'add',    part, id, item, at }     a whole item put in; part is glyphs, aux, arcs, groups or layer; at its place in
//                                            the drawing order, required for glyphs and arcs, absent for the others
//   { op: 'remove', part, id, item, at }     the same fields, so the inverse is an add
//   { op: 'set',    id, key, from, to }      one key of an item; from absent: the key was not there, to absent: it goes.
//                                            The key 'z' is the item's place in the drawing order (a glyph or an arc).
//                                            The id '@map' is the map itself: its keys notation and viewBase (lib/drawing.js)
//                                            On a line's points, joint: [i, j] is where the point its reaction's lines meet
//                                            at stands in from and in to (a branched CellDesigner reaction), as two points
//                                            may lie at one place
// Kinds of edit are names ('move', 'rename', 'retype'), never new operations.
//
//   change(name, ops, shift) -> a change, its shape checked. shift: [sx, sy], the map moved out of negative places with
//                         the edit, folded into its operations (a format that writes it in one write: SBGN-ML); kept on
//                         the change so its writer writes the shifted axis as the file's editor does and the page
//                         follows it after an undo or redo
//   invert(change)     -> the change that undoes it: its operations reversed, each inverted; the same name; no shift
//                         (an undo by commit writes the numbers it puts back as a plain change does)
//   merge(a, b)        -> one change doing a then b (nudges in a row): when both only set keys, none of them z, and each
//                         set of a key starts where the one before it ended, one set per key from its first from to its
//                         last to, a key back where it started dropped; otherwise a's operations then b's
//   toJSON(change), fromJSON(text)
//   same(x, y), clone(x): plain data compared and copied (absent and undefined are the same)
(function () {
  'use strict';
  var PARTS = { glyphs: 1, aux: 1, arcs: 1, groups: 1, layer: 1 };

  function same(x, y) {
    if (x === y) return true;
    if (x === undefined || y === undefined || x === null || y === null) return false;
    if (typeof x !== 'object' || typeof y !== 'object') return false;
    if (Array.isArray(x) !== Array.isArray(y)) return false;
    if (Array.isArray(x)) {
      if (x.length !== y.length) return false;
      for (var i = 0; i < x.length; i++) if (!same(x[i], y[i])) return false;
      return true;
    }
    var kx = Object.keys(x).filter(function (k) { return x[k] !== undefined; }),
      ky = Object.keys(y).filter(function (k) { return y[k] !== undefined; });
    if (kx.length !== ky.length) return false;
    for (i = 0; i < kx.length; i++) if (!Object.prototype.hasOwnProperty.call(y, kx[i]) || !same(x[kx[i]], y[kx[i]])) return false;
    return true;
  }
  function clone(x) {
    if (x === null || typeof x !== 'object') return x;
    if (Array.isArray(x)) return x.map(clone);
    var o = {};
    Object.keys(x).forEach(function (k) {
      if (x[k] === undefined) return;
      if (k === '__proto__') Object.defineProperty(o, k, { value: clone(x[k]), enumerable: true, writable: true, configurable: true });
      else o[k] = clone(x[k]);
    });
    return o;
  }

  function checkOp(o, i) {
    var where = 'change: operation ' + i + ' ';
    if (!o || typeof o !== 'object') throw new Error(where + 'is not an object');
    if (typeof o.id !== 'string' || !o.id) throw new Error(where + 'has no id');
    if (o.op === 'add' || o.op === 'remove') {
      if (o.id === '@map') throw new Error(where + 'adds or removes the map itself');
      if (!PARTS[o.part]) throw new Error(where + 'names no part (glyphs, aux, arcs, groups, layer)');
      if (!o.item || typeof o.item !== 'object' || Array.isArray(o.item)) throw new Error(where + 'has no item');
      var ordered = o.part === 'glyphs' || o.part === 'arcs';
      if (ordered && !(Number.isInteger(o.at) && o.at >= 0)) throw new Error(where + 'has no place in the order (at)');
      if (!ordered && o.at !== undefined) throw new Error(where + 'gives a place, which only glyphs and arcs have');
    } else if (o.op === 'set') {
      if (typeof o.key !== 'string' || !o.key) throw new Error(where + 'sets no key');
      if (o.key === 'z' && !(Number.isInteger(o.from) && Number.isInteger(o.to))) throw new Error(where + 'sets z without two places');
      if (o.id === '@map' && o.key !== 'notation' && o.key !== 'viewBase') throw new Error(where + 'sets the map\'s ' + o.key + ', which it has not');
    } else {
      throw new Error(where + 'is ' + JSON.stringify(o.op) + ', not add, remove or set');
    }
  }
  function change(name, ops, shift) {
    if (typeof name !== 'string' || !name) throw new Error('change: no name');
    if (!Array.isArray(ops)) throw new Error('change: the operations are not a list');
    ops.forEach(checkOp);
    var c = { name: name, ops: ops };
    if (shift != null) {
      if (!Array.isArray(shift) || shift.length !== 2 || !shift.every(isFinite)) throw new Error('change: a shift is not two numbers');
      if (shift[0] || shift[1]) c.shift = [+shift[0], +shift[1]];
    }
    return c;
  }
  function sumShift(x, y) {   // two shifts as one (null: neither)
    if (!x && !y) return null;
    x = x || [0, 0]; y = y || [0, 0];
    return [x[0] + y[0], x[1] + y[1]];
  }
  function invertOp(o) {
    if (o.op === 'set') {
      var s = { op: 'set', id: o.id, key: o.key };
      if (o.to !== undefined) s.from = o.to;
      if (o.from !== undefined) s.to = o.from;
      ['touch', 'regrouped', 'grown', 'held', 'keepEnds', 'shift'].forEach(function (k) { if (o[k]) s[k] = o[k]; });   // how a format writes the box (CellDesigner's inner positions, session 19c; a holder resized, 19e; a holder grown keeping its ends, 19f), the same both ways
      if (o.joint) s.joint = [o.joint[1], o.joint[0]];
      if (o.key === 'z' && 'after' in o) { s.after = o.was; s.was = o.after; }
      if (o.key === 'namePoint' && 'was' in o) s.was = o.was;   // a CellDesigner name's point before (session 19g): the drawing holds none, the change carries it   // a place by its neighbour (stacking, 19f): put back after the one it was after
      return s;
    }
    var r = { op: o.op === 'add' ? 'remove' : 'add', part: o.part, id: o.id, item: o.item };
    if (o.at !== undefined) r.at = o.at;
    return r;
  }
  function invert(c) {
    return change(c.name, c.ops.slice().reverse().map(invertOp));
  }
  function merge(a, b) {
    var setsOnly = function (c) { return c.ops.every(function (o) { return o.op === 'set' && o.key !== 'z'; }); };
    var sh = sumShift(a.shift, b.shift);
    if (!setsOnly(a) || !setsOnly(b)) return change(a.name, a.ops.concat(b.ops), sh);
    // sets of distinct keys are independent: per key, its first from and its last to (and the later op's fmt, how it is
    // written), a key b sets that a did not put after a's (a run whose presses set other keys, session 20e)
    var byKey = new Map(), follows = true;
    a.ops.concat(b.ops).forEach(function (o) {
      var k = JSON.stringify([o.id, o.key]), m = byKey.get(k);
      if (!m) byKey.set(k, Object.assign({}, o));
      else if (!same(m.to, o.from)) follows = false;   // not in a row: the stale one must stay to be refused
      else { m.to = o.to; if (o.fmt) m.fmt = o.fmt; if (m.joint && o.joint) m.joint = [m.joint[0], o.joint[1]]; else delete m.joint; }   // the later op's to and how it is written, as actions.js fold; fields tied to from stay a's
    });
    if (!follows) return change(a.name, a.ops.concat(b.ops), sh);
    var ops = [];
    byKey.forEach(function (o) {
      if (same(o.from, o.to)) return;
      if (o.from === undefined) delete o.from;
      if (o.to === undefined) delete o.to;
      ops.push(o);
    });
    return change(a.name, ops, sh);
  }
  function toJSON(c) { return JSON.stringify(c); }
  function fromJSON(text) {
    var c = JSON.parse(text);
    return change(c && c.name, c && c.ops, c && c.shift);
  }

  var api = { change: change, sumShift: sumShift, invert: invert, merge: merge, toJSON: toJSON, fromJSON: fromJSON, same: same, clone: clone };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (typeof globalThis !== 'undefined' ? globalThis : this).FreshChange = api;
})();
