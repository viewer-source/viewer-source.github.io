// The map shown, as its list id. A map of this browser is addressed by its ID (#<ID>, own.js mineId), as a map on
// GitHub is; its list id (mine-...) is read from this browser's record of it, the address itself for any other map.
//   var shownId = require('./lib/shown-id.js');
//   var id = await shownId(page);
module.exports = function (page) {
  return page.evaluate(function () {
    var h = location.hash.slice(1);
    return new Promise(function (res) {
      var q = indexedDB.open('atlas-edit-drafts');
      q.onsuccess = function () {
        try {
          var g = q.result.transaction('mine').objectStore('mine').getAll();
          g.onsuccess = function () { var r = (g.result || []).filter(function (x) { return x && (x.id === h || (x.mapId && x.mapId === h.toLowerCase())); })[0]; res(r ? r.id : h); };
          g.onerror = function () { res(h); };
        } catch (e) { res(h); }
      };
      q.onerror = function () { res(h); };
    });
  });
};
