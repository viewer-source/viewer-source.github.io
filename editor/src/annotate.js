// Annotate: identifiers written from exact names, on the whole map or a selection, silent, one undo step. The name
// tables come from the site's annotation/ folder (beside renderers/), read once a page and kept in memory; the page's
// offline worker keeps their copy as it keeps every file of the site. Nothing about the map is sent anywhere.
// The format object (propFmt(): PF_CD, PF_SB) gives the items and writes them:
//   fmt.ids.items(ids|null) -> [{ id, kind, label, keys, members }]   kind as match.js names it, complex 'complex';
//     keys every key the item holds under any qualifier; members: a complex's member ids among the items
//   fmt.ids.writeAll([{ id, is, encodedBy, property, note }]) -> true when the map changed (one undo step)
//   fmt.ids.procs() -> [{ id, nodes, keys, ins: [node], outs: [node], cats: [node], enz: [node] }]   the map's processes,
//     for the second layer (cats) and their Rhea reaction (enz: the catalysts; keys: the process's own identifiers;
//     nodes: the node ids that stand for it, its square)
//   fmt.ids.writeAll([{ id, proc: true, is }]) writes a process's identifiers (its reaction's RDF, its glyph's)
//   items' nodes: every node id that stands for the item (a CellDesigner species' aliases)
// What is written, and when an item is left as it is: renderers/annotation/match.js exact() and complex(), then
// renderers/annotation/layer2.js (learned names, families, previous symbols, charged forms, reactions); the learned
// table is joined by the open map's own label and identifier pairs.
import { V, shared } from './state.js';
import TB from '../../renderers/annotation/tables.js';
import L2 from '../../renderers/annotation/layer2.js';
import FD from '../../renderers/annotation/find.js';
import PR from '../../renderers/annotation/process.js';
import ON from '../../renderers/annotation/online.js';

var ix, learnedText, loading;   // the index once built here (the learned table kept as text, joined by each map's pairs); the read under way
var heads;   // each table's head (source, date, release) by index() name, from the worker or the index here: the notes line's sources
function base() { return String((V && V.renderers) || '/renderers/').replace(/renderers\/?$/, 'annotation/'); }
function gunzip(r) {
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).text();
}
function headsOf(I) { var h = {}; Object.keys(I || {}).forEach(function (k) { if (I[k] && I[k].head) h[k] = { head: I[k].head }; }); return h; }
// every table read (tables.json names each file) from at, the index built once: here when no worker runs, and in the
// worker (editor/worker/annotate.js) by the same code
function load(at, step) {
  return fetch(at + 'tables.json').then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(function (head) {
    var T = head.tables || {}, names = TB.NAMES.filter(function (n) { return T[n] && T[n].file; });
    var done = 0;
    if (step) step(0, names.length);
    return Promise.all(names.map(function (n) { return fetch(at + T[n].file).then(gunzip).then(function (t) { if (step) step(++done, names.length); return t; }); })).then(function (texts) {
      var by = {};
      names.forEach(function (n, j) { by[n] = texts[j]; });
      var learned = by.learned || '';
      delete by.learned;
      return { ix: TB.index(by), learned: learned };
    });
  });
}
function tables() {
  if (ix) return Promise.resolve(ix);
  if (loading) return loading;
  loading = load(base(), progress).then(function (r) { ix = r.ix; learnedText = r.learned; heads = headsOf(ix); return ix; });
  loading.catch(function () { loading = undefined; });   // tried again at the next Annotate
  return loading;
}
// The tables' worker (renderers/annotation/worker.js, built from editor/worker/annotate.js): the 12 MB of tables
// unpacked, indexed and searched off the page's thread, so Annotate and Find never stop the page; the page sends the
// map's items and gets back what to write. offAsk(op, args) a promise; where no worker runs (none in this browser, a
// copy of the viewer without its file, a failure once) the same runs are made here, as before
var offW, offCalls, offSeq, offNo;
function offDown() {
  offNo = true;
  var w = offW, c = offCalls || {};
  offW = null; offCalls = {};
  if (w) try { w.terminate(); } catch (e) {}
  Object.keys(c).forEach(function (k) { c[k][1]('worker failed'); });
}
// the wait said (msgs.js sayBusy, through shared.busy): nothing under 1 s, then what is read and for what, that it goes
// on in the background and the person can keep working (the owner, top session), from 5 s with the files counted as they come
var waits, waitAt, waitT, got;
function progress(d, n) { got = [d, n]; busyShow(); }
var waitFor;   // what the wait is for: Annotate or Find
function busyShow() {
  if (!shared.busy) return;
  var t = !waits ? '' : Date.now() - waitAt < 1000 ? '' : 'Reading name tables for ' + waitFor + ' in the background' + (Date.now() - waitAt >= 5000 && got && got[1] ? ' (' + got[0] + ' of ' + got[1] + ')' : '') + '. You can keep working.';
  shared.busy(t);
}
function tick() { busyShow(); if (waits) waitT = setTimeout(tick, 250); }
function busy(p, op) {
  if (!waits) { waits = 0; waitAt = Date.now(); got = null; waitT = setTimeout(tick, 250); waitFor = op === 'annotate' ? 'Annotate' : 'Find'; }
  waits++;
  var end = function () { if (--waits) return; clearTimeout(waitT); waitT = null; busyShow(); };
  p.then(end, end);
  return p;
}
function offAsk(op, args) { return busy(offAsk1(op, args), op); }
function offAsk1(op, args) {
  if (!offNo && !offW && typeof Worker !== 'undefined' && V && V.renderers) {
    offCalls = {}; offSeq = 0;
    try {
      offW = new Worker(V.renderers + 'annotation/worker.js' + (V.build || ''));
      offW.onmessage = function (e) {
        var m = e.data, c = offCalls[m.id];
        if (m.progress) { progress(m.progress[0], m.progress[1]); return; }
        if (!c) return;
        delete offCalls[m.id];
        if (m.heads) heads = m.heads;
        if ('err' in m) c[1](m); else c[0](m.out);
      };
      offW.onerror = function (e) { if (e && e.preventDefault) e.preventDefault(); offDown(); };
    } catch (e) { offNo = true; offW = null; }
  }
  var here = function () { return tables().then(function (I) { return run(op, I, learnedText, args); }); };
  if (!offW) return here();
  return new Promise(function (res, rej) {
    var id = ++offSeq;
    offCalls[id] = [res, rej];
    offW.postMessage({ id: id, op: op, at: new URL(base(), location.href).href, args: args });
  }).then(null, function (m) {
    if (m && m.tables) throw new Error(m.err);   // the tables not reached from the worker: not reached from here either
    return here();   // the worker failed: this run made here
  });
}
// the notes line's text: the identifiers, the day of the run and the tables they came from (tables.js sourcesOf), so a
// map traces which release of each source annotated it: 'uniprot:P23219 hgnc:9604 (<run date>; HGNC <its release date>)'
function noteOf(all, day, kind, tier, I) { var src = TB.sourcesOf(all, kind, tier, I); return all.join(' ') + ' (' + day + (src ? '; ' + src : '') + ')'; }
function today() { var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }
// what one run writes: both layers (layer2.js planAll), the open map's own pairs added to the learned names (learned:
// the learned table's text)
function plan(items, procs, I, learned) {
  var day = today(), pairs = [];
  items.forEach(function (it) { var k = it.label && L2.identity(it.kind, it.keys, I); if (k) pairs.push({ label: it.label, kind: it.kind, keys: k, map: '' }); });
  var J = Object.assign({}, I, { learned: TB.index({ learned: learned != null ? learned : learnedText || '' }, pairs).learned });
  var W = L2.planAll(items, procs || [], J), out = [];
  items.forEach(function (it) {
    var r = W[it.id];
    if (!r) return;
    var all = r.is.concat(r.encodedBy, r.property);
    if (all.length) out.push({ id: it.id, is: r.is, encodedBy: r.encodedBy, property: r.property, note: noteOf(all, day, it.kind, r.tier, J) });
  });
  return out;
}
// the processes' Rhea reactions (process.js plan), on the whole map or on the processes among ids, after the elements:
// what this run writes on them counts (items: the whole map's). No notes line on a process
function planProcs(items, ids, procs, list, I) {
  var want = ids ? procs.filter(function (p) { return ids.indexOf(p.id) >= 0 || (p.nodes || []).some(function (n) { return ids.indexOf(n) >= 0; }); }) : procs;
  if (!want.length) return [];
  var got = {};
  items.forEach(function (it) { got[it.id] = (it.keys || []).slice(); });
  list.forEach(function (w) { if (got[w.id]) got[w.id] = got[w.id].concat(w.is, w.encodedBy); });
  return PR.plan(PR.keyed(want, items, got), I).map(function (w) { return { id: w.id, proc: true, is: w.is, encodedBy: [], property: [] }; });
}
// The runs (run(op, ...)), on the tables I and the learned table's text, with the map's items as plain data: made in
// the worker, or here. annotate { items: the run's, all: the whole map's, procs, ids } -> what to write; find { items, id, text, procs,
// twins } -> { res, item, same } or null; proc { procs, pid, items, have } -> process.js find's result or null
function runAnnotate(I, learned, a) { var list = plan(a.items, a.procs, I, learned); return list.concat(planProcs(a.all, a.ids, a.procs, list, I)); }
function runFind(I, learned, a) {
  var items = a.items, item = items.filter(function (it) { return (it.nodes || [it.id]).indexOf(a.id) >= 0; })[0];
  if (!item) return null;
  var pairs = [];
  items.forEach(function (it) { if (it === item) return; var k = it.label && L2.identity(it.kind, it.keys, I); if (k) pairs.push({ label: it.label, kind: it.kind, keys: k, map: '' }); });
  var J = Object.assign({}, I, { learned: TB.index({ learned: learned || '' }, pairs).learned });
  var res = FD.find(item, a.text, J, { items: items, procs: a.procs });
  var same = [], name = function (l) { return l.replace(/\s+/g, ' ').trim().toLowerCase(); };   // the format's other boxes of the same name and kind with no identifiers (fmt.ids.twins: SBGN-ML)
  if (a.twins && item.label) items.forEach(function (it) { if (it !== item && it.kind === item.kind && !(it.keys || []).length && it.label && name(it.label) === name(item.label)) same.push(it.id); });
  return { res: res, item: item, same: same };
}
function runProc(I, learned, a) {
  var p = a.procs.filter(function (q) { return q.id === a.pid; })[0];
  return p ? PR.find(PR.keyed([p], a.items)[0], I, a.have) : null;
}
// online { kind, answers, keys } -> online.js parse's result: Search online's answers, fetched by the page (findOnline),
// read against the tables (the genes the site's HGNC table holds, ChEBI's charged forms folded)
function runOnline(I, learned, a) { return ON.parse(a.kind, a.answers, I, a.keys); }
function run(op, I, learned, a) { return (op === 'annotate' ? runAnnotate : op === 'find' ? runFind : op === 'online' ? runOnline : runProc)(I, learned, a); }
// fmt: the map's format object; ids: the nodes' ids (null: the whole map); warn: the editor's word by the pointer
function annotate(fmt, ids, warn) {
  if (!fmt || !fmt.ids || !fmt.ids.items) return Promise.resolve(false);
  var procs = fmt.ids.procs ? fmt.ids.procs() : [], items = fmt.ids.items(ids || null) || [];
  return offAsk('annotate', { items: items, all: ids ? fmt.ids.items(null) || [] : items, procs: procs, ids: ids || null }).then(function (all) {
    // the person kept working during the wait: an element or process taken out meanwhile is left out
    var now = {}; (fmt.ids.items(null) || []).concat(fmt.ids.procs ? fmt.ids.procs() : []).forEach(function (x) { now[x.id] = 1; });
    all = all.filter(function (w) { return now[w.id]; });
    return all.length ? fmt.ids.writeAll(all) : false;
  }, function () { if (warn) warn('Annotate needs its name tables; not reached.'); return false; });
}
// Find in Properties (renderers/annotation/find.js): what the name gives one element, the whole map read for the
// reaction check and the learned names joined by the map's own pairs (the element's own left out). Resolves to
// { res, item, same } or null; warn as annotate's
function findFor(fmt, id, text, warn) {
  if (!fmt || !fmt.ids || !fmt.ids.items) return Promise.resolve(null);
  return offAsk('find', { items: fmt.ids.items(null) || [], id: id, text: text, procs: fmt.ids.procs ? fmt.ids.procs() : [], twins: !!fmt.ids.twins })
    .then(null, function () { if (warn) warn('Find needs its name tables; not reached.'); return null; });
}
// what Find writes, one undo step: the sure answer with Annotate's notes line; a row picked (or a family's rows ticked:
// one as that protein, two or more each under hasVersion) with no mark, replacing what the element held of its kind
// (links: its identifiers as Properties reads them, { q, key }), on others too (the same name's boxes); a pick drops
// the element's "Annotated automatically" line, which would no longer say what it holds
function findWrite(fmt, id, kind, links, got, others) {
  var del = FD.replaced(kind, links), w;
  if (got.sure) {
    var all = got.sure.is.concat(got.sure.encodedBy, got.sure.property);
    w = { is: got.sure.is, encodedBy: got.sure.encodedBy, property: got.sure.property, note: noteOf(all, today(), kind, got.sure.tier, heads) };
  } else {
    var rows = got.rows || [];
    if (!rows.length) return false;
    if (rows.length === 1) w = { is: rows[0].write.is, encodedBy: rows[0].write.encodedBy, property: rows[0].write.property };
    else w = { is: [], encodedBy: [], property: [], version: [].concat.apply([], rows.map(function (r) { return r.version || r.write.is; })) };
    w.noteDrop = true;
    if (got.online) w.online = ON.noteOf(rows.length === 1 ? w.is.concat(w.encodedBy, w.property) : w.version, got.online, today());   // Search online's pick: its own line, the database, its release and the day
  }
  var list = [Object.assign({ id: id, del: del }, w)];
  (others || []).forEach(function (o) { list.push(Object.assign({ id: o, del: [] }, w)); });
  return fmt.ids.writeAll(list);
}
// Find's Search online (renderers/annotation/online.js): the name alone sent to the kind's database (UniProt, ChEBI),
// from the page, each request at most 15 s; the answers read in the tables' worker. Resolves to parse's result, mode
// 'off' when nothing was reached (offline: the browser says it has no connection; tables: the service answered but the
// name tables were not reached), or null for a kind with no service
function ask1(url, sent) {
  var c = typeof AbortController !== 'undefined' ? new AbortController() : null, t = c ? setTimeout(function () { c.abort(); }, 15000) : null;
  return fetch(url, c ? { signal: c.signal } : undefined).then(function (r) {
    return r.text().then(function (x) { return { sent: sent, status: r.status, text: x, release: r.headers.get('x-uniprot-release') || '' }; });
  }).then(function (a) { clearTimeout(t); return a; }, function () { clearTimeout(t); return { sent: sent, status: 0, text: '', release: '' }; });
}
function findOnline(kind, text, keys) {   // keys: the element's own, its answers held marked current
  var Q = ON.queries(kind, text);
  if (!Q) return Promise.resolve(null);
  var off = function (no) { return { mode: 'off', offline: !!no, head: '', rows: [], online: { db: Q.db, release: '', sent: [] } }; };
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return Promise.resolve(off(true));
  var got = Q.first ? Q.urls.reduce(function (p, u, i) {   // ChEBI: the read name, then the name as written if that gave nothing
    return p.then(function (list) {
      var last = list[list.length - 1];
      if (last && last.status === 200 && /"chebi_accession"/.test(last.text)) return list;
      return ask1(u, Q.sent[i]).then(function (a) { return list.concat([a]); });
    });
  }, Promise.resolve([])) : Promise.all(Q.urls.map(function (u, i) { return ask1(u, Q.sent[i]); }));
  return got.then(function (answers) {
    if (!answers.some(function (a) { return a.status; })) return off(typeof navigator !== 'undefined' && navigator.onLine === false);
    return offAsk('online', { kind: kind, answers: answers, keys: keys || [] }).then(function (r) { return r || off(false); },
      function () { var o = off(false); o.tables = true; return o; });   // the service answered, the name tables did not: said as that, not as the network
  }).then(null, function () { return off(false); });
}
// Find on a process (pid: its id as fmt.ids.procs gives it; have: the keys it holds): process.js find, the whole map's
// items read for its chemicals' and catalysts' identities. Resolves to its result or null
function findProc(fmt, pid, have, warn) {
  if (!fmt || !fmt.ids || !fmt.ids.procs) return Promise.resolve(null);
  return offAsk('proc', { procs: fmt.ids.procs(), pid: pid, items: fmt.ids.items(null) || [], have: have })
    .then(null, function () { if (warn) warn('Find needs its name tables; not reached.'); return null; });
}
// the text of Find's circled i (tables.js datesLine), tables.json read alone, once a page; '' when it was not reached
var datesText;
function tablesDates() {
  if (datesText) return datesText;
  datesText = fetch(base() + 'tables.json').then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(function (head) { return TB.datesLine(head, today()); }, function () { datesText = undefined; return ''; });   // '': not reached, asked again next time
  return datesText;
}
// the menu's item for a map whose format writes identifiers (not GraphML)
function annotateItem(fmt, ids, warn) {
  return fmt && fmt.ids && fmt.ids.items ? ['Annotate', function () { annotate(fmt, ids, warn); }] : null;
}
function onlineDb(kind) { return ON.db(kind); }   // Search online's database for a kind (create.js names it beside the button)
export { onlineDb, annotate, annotateItem, plan, planProcs, findFor, findWrite, findOnline, findProc, tablesDates, load, run, headsOf };
