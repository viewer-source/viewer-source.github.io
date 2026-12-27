// Annotate: identifiers written from exact names, on the whole map or a selection, silent, one undo step. The name
// tables come from the site's annotation/ folder (beside renderers/), read once a page and kept in memory; the page's
// offline worker keeps their copy as it keeps every file of the site. Nothing about the map is sent anywhere.
// The format object (propFmt(): PF_CD, PF_SB) gives the items and writes them:
//   fmt.ids.items(ids|null) -> [{ id, kind, label, keys, members }]   kind as match.js names it, complex 'complex';
//     keys every key the item holds under any qualifier; members: a complex's member ids among the items
//   fmt.ids.writeAll([{ id, is, encodedBy, property, note }]) -> true when the map changed (one undo step)
// What is written, and when an item is left as it is: renderers/annotation/match.js exact() and complex().
import { V } from './state.js';
import TB from '../../renderers/annotation/tables.js';
import M from '../../renderers/annotation/match.js';

var ix, loading;   // the index once built; the read under way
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
      ix = TB.index(by);
      return ix;
    });
  });
  loading.catch(function () { loading = undefined; });   // tried again at the next Annotate
  return loading;
}
function today() { var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }
// what one run writes: each item's keys from its exact name, then each complex from its members' identities, members
// annotated in the same run counted
function plan(items, I) {
  var out = [], got = {}, day = today();
  function put(it, r) {
    var all = r.is.concat(r.encodedBy, r.property);
    if (!all.length) return;
    out.push({ id: it.id, is: r.is, encodedBy: r.encodedBy, property: r.property, note: all.join(' ') + ' (' + day + ')' });
  }
  items.forEach(function (it) {
    got[it.id] = it.keys || [];
    if (it.kind === 'complex') return;
    var r = M.exact(it.kind, it.label, I, it.keys);
    if (!r) return;
    got[it.id] = got[it.id].concat(r.is);
    put(it, r);
  });
  items.forEach(function (it) {
    if (it.kind !== 'complex') return;
    var r = M.complex((it.members || []).map(function (m) { return got[m] || []; }), I, it.keys);
    if (r) put(it, r);
  });
  return out;
}
// fmt: the map's format object; ids: the nodes' ids (null: the whole map); warn: the editor's word by the pointer
function annotate(fmt, ids, warn) {
  if (!fmt || !fmt.ids || !fmt.ids.items) return Promise.resolve(false);
  return tables().then(function (I) {
    var list = plan(fmt.ids.items(ids || null) || [], I);
    return list.length ? fmt.ids.writeAll(list) : false;
  }, function () { if (warn) warn('Annotate needs its name tables; not reached.'); return false; });
}
// the menu's item for a map whose format writes identifiers (not GraphML)
function annotateItem(fmt, ids, warn) {
  return fmt && fmt.ids && fmt.ids.items ? ['Annotate', function () { annotate(fmt, ids, warn); }] : null;
}
export { annotate, annotateItem, plan };
