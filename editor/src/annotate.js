// Annotate: identifiers written from exact names, on the whole map or a selection, silent, one undo step. The name
// tables come from the site's annotation/ folder (beside renderers/), read once a page and kept in memory; the page's
// offline worker keeps their copy as it keeps every file of the site. Nothing about the map is sent anywhere.
// The format object (propFmt(): PF_CD, PF_SB) gives the items and writes them:
//   fmt.ids.items(ids|null) -> [{ id, kind, label, keys, members }]   kind as match.js names it, complex 'complex';
//     keys every key the item holds under any qualifier; members: a complex's member ids among the items
//   fmt.ids.writeAll([{ id, is, encodedBy, property, note }]) -> true when the map changed (one undo step)
//   fmt.ids.procs() -> [{ ins: [node], outs: [node], cats: [node] }]   the map's processes, for the second layer
//   items' nodes: every node id that stands for the item (a CellDesigner species' aliases)
// What is written, and when an item is left as it is: renderers/annotation/match.js exact() and complex(), then
// renderers/annotation/layer2.js (learned names, families, previous symbols, charged forms, reactions); the learned
// table is joined by the open map's own label and identifier pairs.
import { V } from './state.js';
import TB from '../../renderers/annotation/tables.js';
import L2 from '../../renderers/annotation/layer2.js';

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
    if (all.length) out.push({ id: it.id, is: r.is, encodedBy: r.encodedBy, property: r.property, note: all.join(' ') + ' (' + day + ')' });
  });
  return out;
}
// fmt: the map's format object; ids: the nodes' ids (null: the whole map); warn: the editor's word by the pointer
function annotate(fmt, ids, warn) {
  if (!fmt || !fmt.ids || !fmt.ids.items) return Promise.resolve(false);
  return tables().then(function (I) {
    var list = plan(fmt.ids.items(ids || null) || [], fmt.ids.procs ? fmt.ids.procs() : [], I);
    return list.length ? fmt.ids.writeAll(list) : false;
  }, function () { if (warn) warn('Annotate needs its name tables; not reached.'); return false; });
}
// the menu's item for a map whose format writes identifiers (not GraphML)
function annotateItem(fmt, ids, warn) {
  return fmt && fmt.ids && fmt.ids.items ? ['Annotate', function () { annotate(fmt, ids, warn); }] : null;
}
export { annotate, annotateItem, plan };
