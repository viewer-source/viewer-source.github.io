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
import { V } from './state.js';
import TB from '../../renderers/annotation/tables.js';
import L2 from '../../renderers/annotation/layer2.js';
import FD from '../../renderers/annotation/find.js';
import PR from '../../renderers/annotation/process.js';
import ON from '../../renderers/annotation/online.js';

var ix, learnedText, loading;   // the index once built (the learned table kept as text, joined by each map's pairs); the read under way
function base() { return String((V && V.renderers) || '/renderers/').replace(/renderers\/?$/, 'annotation/'); }
function gunzip(r) {
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).text();
}
// every table read (tables.json names each file), the index built once
function tables() {
  if (ix) return Promise.resolve(ix);
  if (loading) return loading;
  var at = base();
  loading = fetch(at + 'tables.json').then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(function (head) {
    var T = head.tables || {}, names = TB.NAMES.filter(function (n) { return T[n] && T[n].file; });
    return Promise.all(names.map(function (n) { return fetch(at + T[n].file).then(gunzip); })).then(function (texts) {
      var by = {};
      names.forEach(function (n, j) { by[n] = texts[j]; });
      learnedText = by.learned || '';
      delete by.learned;
      ix = TB.index(by);
      return ix;
    });
  });
  loading.catch(function () { loading = undefined; });   // tried again at the next Annotate
  return loading;
}
// the notes line's text: the identifiers, the day of the run and the tables they came from (tables.js sourcesOf), so a
// map traces which release of each source annotated it: 'uniprot:P23219 hgnc:9604 (<run date>; HGNC <its release date>)'
function noteOf(all, day, kind, tier, I) { var src = TB.sourcesOf(all, kind, tier, I); return all.join(' ') + ' (' + day + (src ? '; ' + src : '') + ')'; }
function today() { var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }
// what one run writes: both layers (layer2.js planAll), the open map's own pairs added to the learned names
function plan(items, procs, I) {
  var day = today(), pairs = [];
  items.forEach(function (it) { var k = it.label && L2.identity(it.kind, it.keys, I); if (k) pairs.push({ label: it.label, kind: it.kind, keys: k, map: '' }); });
  var J = Object.assign({}, I, { learned: TB.index({ learned: learnedText || '' }, pairs).learned });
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
// what this run writes on them counts. No notes line on a process
function planProcs(fmt, ids, procs, list, I) {
  var want = ids ? procs.filter(function (p) { return ids.indexOf(p.id) >= 0 || (p.nodes || []).some(function (n) { return ids.indexOf(n) >= 0; }); }) : procs;
  if (!want.length) return [];
  var items = fmt.ids.items(null) || [], got = {};
  items.forEach(function (it) { got[it.id] = (it.keys || []).slice(); });
  list.forEach(function (w) { if (got[w.id]) got[w.id] = got[w.id].concat(w.is, w.encodedBy); });
  return PR.plan(PR.keyed(want, items, got), I).map(function (w) { return { id: w.id, proc: true, is: w.is, encodedBy: [], property: [] }; });
}
// fmt: the map's format object; ids: the nodes' ids (null: the whole map); warn: the editor's word by the pointer
function annotate(fmt, ids, warn) {
  if (!fmt || !fmt.ids || !fmt.ids.items) return Promise.resolve(false);
  // a run that writes nothing says why by the pointer: an Activity Flow map's activities (no entity to read), nothing here, no
  // name matched, everything already held
  var say = function (t) { if (warn) warn(t); return false; }, af = !!(fmt.ids.af && fmt.ids.af());
  var AF = 'Nothing annotated. (Annotate reads entities and compartments; an Activity Flow map\'s activities are left as they are.)';
  if (af && !(fmt.ids.items(ids || null) || []).length) return Promise.resolve(say(AF));
  return tables().then(function (I) {
    var items = fmt.ids.items(ids || null) || [], procs = fmt.ids.procs ? fmt.ids.procs() : [], list = plan(items, procs, I);
    var all = list.concat(planProcs(fmt, ids, procs, list, I));
    if (all.length) return fmt.ids.writeAll(all);
    if (!items.length && !procs.length) return say('Nothing annotated. (No entity or compartment here.)');
    return say(af ? AF
      : items.some(function (it) { return it.kind !== 'complex' && !(it.keys || []).length; }) ? 'Nothing annotated. Find in an element\'s Properties searches further. (No name matched the site\'s tables.)'
        : 'Nothing annotated. (Every element already holds identifiers.)');
  }, function () { return say('Nothing annotated. Check the connection and try again (the name tables did not load).'); });
}
// Find in Properties (renderers/annotation/find.js): what the name gives one element, the whole map read for the
// reaction check and the learned names joined by the map's own pairs (the element's own left out). Resolves to
// { res, item } or null; warn as annotate's
function findFor(fmt, id, text, warn) {
  if (!fmt || !fmt.ids || !fmt.ids.items) return Promise.resolve(null);
  return tables().then(function (I) {
    var items = fmt.ids.items(null) || [], item = items.filter(function (it) { return (it.nodes || [it.id]).indexOf(id) >= 0; })[0];
    if (!item) return null;
    var pairs = [];
    items.forEach(function (it) { if (it === item) return; var k = it.label && L2.identity(it.kind, it.keys, I); if (k) pairs.push({ label: it.label, kind: it.kind, keys: k, map: '' }); });
    var J = Object.assign({}, I, { learned: TB.index({ learned: learnedText || '' }, pairs).learned });
    var res = FD.find(item, text, J, { items: items, procs: fmt.ids.procs ? fmt.ids.procs() : [] });
    var same = [];   // the format's other boxes of the same name and kind with no identifiers (fmt.ids.twins: SBGN-ML)
    if (fmt.ids.twins && item.label) items.forEach(function (it) { if (it !== item && it.kind === item.kind && !(it.keys || []).length && it.label && it.label.replace(/\s+/g, ' ').trim().toLowerCase() === item.label.replace(/\s+/g, ' ').trim().toLowerCase()) same.push(it.id); });
    return { res: res, item: item, same: same };
  }, function () { if (warn) warn('Find not run. Check the connection and try again (the name tables did not load).'); return null; });
}
// what Find writes, one undo step: the sure answer with Annotate's notes line; a row picked (or a family's rows ticked:
// one as that protein, two or more each under hasVersion) with no mark, replacing what the element held of its kind
// (links: its identifiers as Properties reads them, { q, key }), on others too (the same name's boxes); a pick drops
// the element's "Annotated automatically" line, which would no longer say what it holds
function findWrite(fmt, id, kind, links, got, others) {
  var del = FD.replaced(kind, links), w;
  if (got.sure) {
    var all = got.sure.is.concat(got.sure.encodedBy, got.sure.property);
    w = { is: got.sure.is, encodedBy: got.sure.encodedBy, property: got.sure.property, note: noteOf(all, today(), kind, got.sure.tier, ix) };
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
// from the page, each request at most 15 s; the answers read against the tables here. Resolves to parse's result, mode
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
    return tables().then(function (I) { return ON.parse(kind, answers, I, keys || []) || off(false); },
      function () { var o = off(false); o.tables = true; return o; });   // the service answered, the name tables did not: said as that, not as the network
  }).then(null, function () { return off(false); });
}
// Find on a process (pid: its id as fmt.ids.procs gives it; have: the keys it holds): process.js find, the whole map's
// items read for its chemicals' and catalysts' identities. Resolves to its result or null
function findProc(fmt, pid, have, warn) {
  if (!fmt || !fmt.ids || !fmt.ids.procs) return Promise.resolve(null);
  return tables().then(function (I) {
    var p = fmt.ids.procs().filter(function (q) { return q.id === pid; })[0];
    if (!p) return null;
    return PR.find(PR.keyed([p], fmt.ids.items(null) || [])[0], I, have);
  }, function () { if (warn) warn('Find not run. Check the connection and try again (the name tables did not load).'); return null; });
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
export { onlineDb, annotate, annotateItem, plan, planProcs, findFor, findWrite, findOnline, findProc, tablesDates };
