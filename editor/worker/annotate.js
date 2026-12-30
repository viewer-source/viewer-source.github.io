// The name tables' worker (book viewer/smart-opening-3, piece 8): Annotate's and Find's tables fetched, unpacked and
// indexed here, off the page's thread, and their runs made here, so a first press never stops the page. Built into
// renderers/annotation/worker.js by editor/build.js from editor/src/annotate.js's load and runOn (the tables whole, or
// in pieces fetched as the runs read them), the same code the page
// runs where no worker can be made. The page asks { id, op, at, args } (at: the annotation folder's address) and gets
// { id, out, heads } or { id, err, tables }, and { progress: [files read, of] } while the tables come (tables: the tables were not reached, so the page does not try them again).
import { load, runOn, headsFor } from '../src/annotate.js';

var got = null, loading = null;
// only (warm): in pieces or nothing (null), never the whole tables; a press that finds such a read under way waits for it,
// and reads the whole tables if it found no pieces
function tables(at, only) {
  if (got) return Promise.resolve(got);
  if (!loading) loading = load(at, function (d, n) { self.postMessage({ progress: [d, n] }); }, !!only).then(function (r) { if (r) got = r; else loading = null; return r; }, function (e) { loading = null; throw e; });
  return only ? loading : loading.then(function (r) { return r || tables(at); });
}
self.onmessage = function (e) {
  var m = e.data;
  var reached = function (x) { self.postMessage({ id: m.id, err: String(x && x.message || x), tables: true }); };
  tables(m.at, m.op === 'warm' || m.op === 'prefetch').then(function (T) {
    if (m.op === 'prefetch') { (T && T.lazy ? T.lazy.every(m.args.gap) : Promise.resolve(0)).then(function (n) { self.postMessage({ id: m.id, out: n }); }, function (e) { self.postMessage({ id: m.id, err: String(e && e.message || e) }); }); return; }   // every piece, one at a time; never the whole tables
    if (m.op === 'warm' && (!T || !T.lazy)) { self.postMessage({ id: m.id, out: null }); return; }   // warm: only pieces, never the whole tables
    runOn(T, m.op === 'warm' ? 'annotate' : m.op, m.args, m.op === 'warm' && { cap: m.args.cap || Infinity }).then(function (out) { self.postMessage({ id: m.id, out: m.op === 'warm' ? null : out, heads: headsFor(T) }); },
      function (x) { if (x && x.tables) reached(x); else self.postMessage({ id: m.id, err: String(x && x.message || x) }); });
  }, reached);
};
