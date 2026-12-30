// The name tables read in pieces (book viewer/smart-opening-3, section 2): tools/annotation/split.js cuts each large
// table by the keys its lookups use (PARTS) into pieces of 20 to 50 KB gzipped, every piece a table of its own (the
// rows holding a key of its range, in the table's order); pieces.json names them. lazy() gives the engines (match.js,
// layer2.js, find.js, process.js) an index of the same shape as tables.js index(), filled as they read it: a key read
// in a piece not yet in is noted and answered as missing, the run is made again once those pieces are in, until a run
// reads nothing missing; that run read every key it used whole, so it answers as the whole tables do (checked on the
// gate maps by tests/annotate-pieces.js). A table kept whole (the small ones, and the processes', whose lookups go
// through all of it) is read at its first use. Rows are kept once per table, so a row met through two kinds of key is
// one object, as in the whole index. Reads no network and names no page: fetch(file) is given.
'use strict';
var TB = require('./tables.js');

function low(a) { return (a || []).map(function (x) { return String(x).toLowerCase(); }); }
// per table, its kinds of key: keys(fields of a row) as tables.js index() files them, and the index's fields they fill
var PARTS = {
  hgnc: {
    name: { keys: function (f) { return [String(f[1]).toLowerCase()].concat(low(f[2]), low(f[3])); }, fields: ['symbol', 'alias', 'previous'] },
    id: { keys: function (f) { return [f[0]]; }, fields: ['id'] },
    acc: { keys: function (f) { return f[4] || []; }, fields: ['acc'] },
    stem: { keys: function (f) { return [TB.stem(f[1])]; }, fields: ['stems'], slim: [0, 1] },   // slim: a row cut to these columns (the others left empty), all its kind of key reads
    // the map's own pairs (layer2.js identity): a row's HGNC number by its number or a UniProt accession, in slim rows,
    // filed as keyId and keyAcc (as) beside the whole rows' id and acc
    keys: { keys: function (f) { return [f[0]].concat(f[4] || []); }, fields: ['id', 'acc'], as: ['keyId', 'keyAcc'], slim: [0, 1, 4] }
  },
  chebi: {
    name: { keys: function (f) { return [String(f[1]).toLowerCase()].concat(low(f[2])); }, fields: ['name', 'synonym'] },
    id: { keys: function (f) { return [f[0]]; }, fields: ['id'] }
  }
};
PARTS['go-bp'] = PARTS.chebi;
// UniProt's catalysts by accession (layer 2's reactions, Find on a process), the charged forms of a chemical by each of
// its members, the families' names: each read one key at a time
PARTS.rhea = { acc: { keys: function (f) { return [f[0]]; }, fields: ['of', 'rx', 'gene'] } };
PARTS['chebi-groups'] = { id: { keys: function (f) { return f[2] || []; }, fields: ['of'] } };
PARTS.groups = { name: { keys: function (f) { return [String(f[0]).toLowerCase()]; }, fields: ['name'] } };
// The layout the pieces were cut by, written by split.js into pieces.json (layout) and checked by the page before it
// reads a piece (editor/src/annotate.js load): code whose PARTS differ from the pieces' reads the whole tables. The keys
// functions are read in the page minified, so their text is not part of it: CUT is raised with any change to one
// (tests/annotate-pieces-layout.js fails until it is).
var CUT = 1;
function layout() {
  return CUT + ':' + Object.keys(PARTS).sort().map(function (n) {
    return n + '(' + Object.keys(PARTS[n]).map(function (p) { var q = PARTS[n][p]; return p + '=' + q.fields.join(',') + (q.as ? '>' + q.as.join(',') : '') + (q.slim ? '/' + q.slim.join(',') : ''); }).join(';') + ')';
  }).join(' ');
}
// a table's name in tables.json and pieces.json, and in the index
var PROP = { hgnc: 'hgnc', chebi: 'chebi', 'go-cc': 'goCc', 'go-bp': 'goBp', complexes: 'complexes', groups: 'groups', 'chebi-groups': 'chebiGroups',
  rhea: 'rhea', 'rhea-reactions': 'rheaReactions', side: 'side', learned: 'learned' };

// the piece of a part holding key k: the last whose first key is k or before it
function locate(B, k) { var lo = 0, hi = B.length - 1; while (lo < hi) { var mid = (lo + hi + 1) >> 1; if (B[mid][0] <= k) lo = mid; else hi = mid - 1; } return lo; }

// head: pieces.json; fetch(file) -> a promise of the file's text (unpacked); learned: the learned table's text, read
// before, if the head has one
function lazy(head, fetch) {
  var T = head.tables || {}, byProp = {}, holders = {}, whole = {}, got = {}, wanted = {}, canon = {}, L;
  Object.keys(T).forEach(function (n) { if (PROP[n]) byProp[PROP[n]] = n; });
  function want(key) { if (!got[key]) wanted[key] = 1; }
  // a large table: its fields as proxies over the objects its pieces fill (H.__fill), a key answered only once the piece
  // of its range is in
  function holder(n) {
    var e = T[n], H = { head: e.head, rows: e.rows }, parts = PARTS[n], fieldPart = {}, fill = {};
    canon[n] = {};
    Object.defineProperty(H, '__fill', { enumerable: false, value: fill });
    Object.keys(parts).forEach(function (p) {
      var B = e.parts && e.parts[p];
      if (!B) return;
      var have = function (i) { var key = n + '|' + p + '|' + i; if (got[key] || !B.length) return true; want(key); return false; };   // a part with no rows: every key answered, missing
      parts[p].fields.forEach(function (f0, j) {
        var f = parts[p].as ? parts[p].as[j] : f0, o = fill[f] = {};
        fieldPart[f] = p;
        H[f] = new Proxy(o, {
          get: function (t, k) { return typeof k !== 'string' || have(locate(B, k)) ? Reflect.get(t, k) : undefined; },
          has: function (t, k) { return typeof k !== 'string' || have(locate(B, k)) ? Reflect.has(t, k) : false; },
          getOwnPropertyDescriptor: function (t, k) { return typeof k !== 'string' || have(locate(B, k)) ? Reflect.getOwnPropertyDescriptor(t, k) : undefined; },
          ownKeys: function (t) { L.wide++; B.forEach(function (x, i) { have(i); }); return Reflect.ownKeys(t); }   // every key: the whole part (the engines ask startingKeys instead)
        });
      });
    });
    // the keys of a field that start with s, sorted (match.js startingKeys): once the pieces of that range are in
    Object.defineProperty(H, 'starting', { enumerable: false, value: function (f, s) {
      var p = fieldPart[f], B = p && e.parts[p];
      if (!B) return null;
      if (!B.length) return [];
      var i0 = locate(B, s), end = s + '\uffff', all = true;
      for (var i = i0; i < B.length && (i === i0 || B[i][0] <= end); i++) { var key = n + '|' + p + '|' + i; if (!got[key]) { want(key); all = false; } }
      return all ? Object.keys(fill[f]).filter(function (k) { return k.lastIndexOf(s, 0) === 0; }).sort() : [];
    } });
    return H;
  }
  // a piece's text added to its table's fields: only the fields of its own kind of key, and only the keys of its own
  // range (a row with several keys is in several pieces, and holds there keys of other ranges, their lists not whole)
  function addPiece(n, p, i, text) {
    var B = T[n].parts[p], lo = B[i][0], hi = i + 1 < B.length ? B[i + 1][0] : null;
    var I = TB.index(obj(n, text))[PROP[n]], fill = holders[PROP[n]].__fill, C = PARTS[n][p].slim ? (canon[n + '|' + p] || (canon[n + '|' + p] = {})) : canon[n];   // a slim part's rows (cut) never stand for the whole rows
    var one = function (r) { return r && typeof r === 'object' && r.id != null ? (C[r.id] || (C[r.id] = r)) : r; };
    PARTS[n][p].fields.forEach(function (f, j) {
      var src = I[f], dst = fill[PARTS[n][p].as ? PARTS[n][p].as[j] : f];
      Object.keys(src).forEach(function (k) { if (k < lo || hi !== null && k >= hi) return; var v = src[k]; dst[k] = Array.isArray(v) ? v.map(one) : one(v); });
    });
  }
  function obj(n, text) { var o = {}; o[n] = text; return o; }
  Object.keys(T).forEach(function (n) { if (PROP[n] && PARTS[n] && T[n].parts) holders[PROP[n]] = keep(holder(n)); });
  var top = new Proxy({}, {
    get: function (o, k) {
      if (typeof k !== 'string') return Reflect.get(o, k);
      if (holders[k]) return holders[k];
      var n = byProp[k];
      if (!n) return Reflect.get(o, k);
      if (whole[k]) { touched[k] = 1; return whole[k]; }
      want(n + '|whole');
      return null;
    },
    ownKeys: function () { Object.keys(byProp).forEach(function (k) { if (!holders[k] && !whole[k]) want(byProp[k] + '|whole'); }); return Object.keys(byProp); },
    getOwnPropertyDescriptor: function (o, k) { return byProp[k] ? { value: top[k], enumerable: true, configurable: true, writable: true } : undefined; }
  });
  // every piece and table wanted and not yet in, fetched (one fetch each, also for two runs at once: pending); resolves
  // when they are in. bg: a run in the background (the edit-mode warm-up, the idle fetch of every piece): its files two
  // at a time, at low priority, none started while a press's run is fetching (book viewer/smart-opening-9, improvement 2:
  // a Find pressed during the warm-up waited for all of it); a press's files at once, at high priority, and a file it
  // needs still queued for the background started at once. bg { cap }: the background run's bytes (the files' sizes as
  // fetch tells them through its third argument) capped: once cap is reached, its queued files are dropped and the run
  // ends unfinished, the rest left to the press (improvement 7: the warm-up at about 500 KB a map)
  var pending = {}, bgQ = [], bgRun = 0, presses = 0;
  function bgNext() {
    while (!presses && bgRun < 2 && bgQ.length) {
      var j = bgQ.shift();
      if (j.started) continue;
      if (j.B && j.B.used >= j.B.cap) { j.drop(); continue; }
      j.counted = true; bgRun++; j.kick();
    }
  }
  function more(bg) {
    var keys = Object.keys(wanted).filter(function (k) { return !got[k]; });
    wanted = {};
    if (!bg) presses++;
    var all = Promise.all(keys.map(function (key) {
      if (pending[key]) { if (!bg) pending[key].job.kick(); return pending[key]; }
      L.asked++;
      var a = key.split('|'), n = a[0], file = a[1] === 'whole' ? T[n].file : T[n].parts[a[1]][+a[2]][1];
      var job = { started: false, counted: false, kick: null, drop: null, B: bg && typeof bg === 'object' ? bg : null };
      var gate = new Promise(function (r, no) {
        job.kick = function () { if (!job.started) { job.started = true; r(); } };
        job.drop = function () { if (!job.started) { job.started = true; delete pending[key]; L.asked--; var e = new Error('capped'); e.capped = true; no(e); } };
      });
      var sized = function (n) { if (job.B) job.B.used += n; };
      var end = function () { if (pending[key] === p) delete pending[key]; if (job.counted) { bgRun--; bgNext(); } };
      var p = pending[key] = gate.then(function () { return fetch(a[1] === 'whole' ? file : 'pieces/' + head.version + '/' + file, bg ? 'low' : 'high', sized); }).then(function (text) {
        if (a[1] === 'whole') { texts[PROP[n]] = text; whole[PROP[n]] = TB.index(obj(n, text))[PROP[n]]; }
        else addPiece(n, a[1], +a[2], text);
        got[key] = 1; L.done++;
        if (L.step) L.step(L.done, L.asked);
      }).then(end, function (e) { end(); throw e; });
      p.job = job;
      if (bg) bgQ.push(job); else job.kick();
      return p;
    }));
    if (bg) bgNext();
    var out = function () { if (!bg) { presses--; bgNext(); } };
    return all.then(function () { out(); return keys.length; }, function (e) { out(); throw e; });
  }
  // what the engines keep on a table between runs (process.js: the reactions by chemical and each reaction's sides by
  // group on rheaReactions; find.js: the complexes by name), dropped after a run that read something missing, as it may
  // have been built from what was missing: a whole table that run read is built again from its text, a cut one loses
  // what was added on it
  var texts = {}, touched = {};
  function keep(o) { if (o && typeof o === 'object') Object.defineProperty(o, '__base', { enumerable: false, value: Object.keys(o) }); return o; }
  function forget() {
    Object.keys(touched).forEach(function (k) { if (whole[k] && texts[k] != null) whole[k] = TB.index(obj(byProp[k], texts[k]))[k]; });
    Object.keys(holders).forEach(function (k) { var o = holders[k], b = o.__base; Object.keys(o).forEach(function (x) { if (b.indexOf(x) < 0) delete o[x]; }); });
  }
  // fn(ix) run until it reads nothing missing; resolves with its answer (an error thrown only by a run that read nothing
  // missing); bg: a run in the background (more): true, or { cap: bytes } for a capped one
  function until(fn, bg) {
    if (bg && typeof bg === 'object') bg.used = bg.used || 0;
    function round() {
      wanted = {}; touched = {};
      var out, err, failed = false;
      try { out = fn(top); } catch (x) { err = x; failed = true; }
      if (!Object.keys(wanted).some(function (k) { return !got[k]; })) { if (failed) throw err; return out; }
      forget();
      return more(bg).then(round);
    }
    return Promise.resolve().then(round);
  }
  // the heads of every table, as tables.js sourcesOf reads them (ix[name].head)
  function heads() { var h = {}; Object.keys(byProp).forEach(function (k) { h[k] = { head: T[byProp[k]].head }; }); return h; }
  // a table kept whole read at once (the learned table, which every run reads as text)
  function preload(n, text) { whole[PROP[n]] = TB.index(obj(n, text))[PROP[n]]; got[n + '|whole'] = 1; }
  // every piece and cut-out table not yet in, fetched one at a time with gap ms between (the idle fetch of every
  // piece, annotate.js prefetchAll); stop() true ends it; resolves with the count fetched
  function every(gap, stop) {
    var keys = [];
    Object.keys(T).forEach(function (n) {
      if (!PROP[n]) return;
      if (PARTS[n] && T[n].parts) Object.keys(T[n].parts).forEach(function (p) { T[n].parts[p].forEach(function (x, i) { keys.push(n + '|' + p + '|' + i); }); });
      else if (T[n].file) keys.push(n + '|whole');
    });
    var i = 0, n = 0;
    function next() {
      while (i < keys.length && got[keys[i]]) i++;
      if (i >= keys.length || stop && stop()) return Promise.resolve(n);
      wanted = {}; wanted[keys[i++]] = 1; n++;
      return more(true).then(function () { return new Promise(function (r) { setTimeout(r, gap); }); }).then(next);
    }
    return next();
  }
  L = { ix: top, until: until, heads: heads, preload: preload, every: every, asked: 0, done: 0, wide: 0, step: null, pieces: function () { return Object.keys(got).length; } };
  return L;
}

module.exports = { lazy: lazy, PARTS: PARTS, PROP: PROP, locate: locate, layout: layout };
