// The name tables' worker (book viewer/smart-opening-3, piece 8): Annotate's and Find's tables fetched, unpacked and
// indexed here, off the page's thread, and their runs made here, so a first press never stops the page. Built into
// renderers/annotation/worker.js by editor/build.js from editor/src/annotate.js's load and run, the same code the page
// runs where no worker can be made. The page asks { id, op, at, args } (at: the annotation folder's address) and gets
// { id, out, heads } or { id, err, tables }, and { progress: [files read, of] } while the tables come (tables: the tables were not reached, so the page does not try them again).
import { load, run, headsOf } from '../src/annotate.js';

var got = null, loading = null;
function tables(at) {
  if (got) return Promise.resolve(got);
  if (!loading) loading = load(at, function (d, n) { self.postMessage({ progress: [d, n] }); }).then(function (r) { got = r; return r; }, function (e) { loading = null; throw e; });
  return loading;
}
self.onmessage = function (e) {
  var m = e.data;
  tables(m.at).then(function (T) {
    var out;
    try { out = run(m.op, T.ix, T.learned, m.args); } catch (x) { self.postMessage({ id: m.id, err: String(x && x.message || x) }); return; }
    self.postMessage({ id: m.id, out: out, heads: headsOf(T.ix) });
  }, function (x) { self.postMessage({ id: m.id, err: String(x && x.message || x), tables: true }); });
};
