// A site map's address on a site of short IDs (map_ids: yes, the demo): the ID alone, the only form the page reads
// (book/map-identity.md, The address is the ID alone). The tests name maps by their list id (the file name, as the list's
// data-id has it); this turns an address that names one into the address of its ID, read from the site's index.json
// (mapId; a website folder's from folderIds). A map with no ID there (kept in a browser, a GitHub map a test plays)
// keeps its list id, which the page still reads for such a map; an address already an ID is left as it is.
//   var mapId = require('./lib/map-id.js');
//   await page.goto(await mapId.url(base + '#test-glycolysis-sbgn'), ...)   the whole address, its hash turned
//   await mapId.hash(page, 'test-glycolysis-sbgn')                          the hash alone, for the page shown
var lists = {};
function index(origin) {
  if (!lists[origin]) lists[origin] = fetch(origin + '/index.json').then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; }).then(function (l) {
    var o = { map: {}, folder: {} };
    (Array.isArray(l) ? l : []).forEach(function (m) {
      if (m.mapId && !(m.id in o.map)) o.map[m.id] = m.mapId;
      var g = m.group || '', ids = m.folderIds, parts = g.split('/');
      if (Array.isArray(ids) && g && ids.length === parts.length) ids.forEach(function (f, i) { var p = parts.slice(0, i + 1).join('/'); if (f && !(p in o.folder)) o.folder[p] = f; });
    });
    return o;
  });
  return lists[origin];
}
async function turn(origin, h) {
  if (!h || !/^https?:/.test(origin)) return h;
  var x = /^([0-9a-z]{6,}(?:\.[1-9][0-9]*)?)\/.+$/.exec(h);   // an ID with words after it: the ID alone
  if (x) return x[1];
  var o = await index(origin), f = /^folder=(.+)$/.exec(h);
  if (f) { var p = f[1]; try { p = decodeURIComponent(p); } catch (e) {} return o.folder[p] || h; }
  return o.map[h] || h;
}
async function url(u) {
  if (typeof u !== 'string' || u.indexOf('#') < 0) return u;
  var k = u.indexOf('#'), head = u.slice(0, k), origin = /^https?:\/\/[^/?#]+/.exec(head);
  return head + '#' + await turn(origin ? origin[0] : '', u.slice(k + 1));
}
async function hash(page, h) {
  var origin = /^https?:\/\/[^/?#]+/.exec(page.url()), lead = String(h || '').indexOf('#') === 0 ? '#' : '';
  return lead + await turn(origin ? origin[0] : '', String(h || '').slice(lead.length));
}
module.exports = { url: url, hash: hash };
