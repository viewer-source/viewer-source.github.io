import { formatOfMap, shared, V, stemOf, keyOf as keyIn, byKey, filePath, recInPlace, RK } from './state.js';
import { dirWhole, answer, dirMake, folderQueue, subDir, hidPublish, drawnStale, ahead, api, siteApi, siteRepo, cloudOn, keptFlush, waitText, listFailSet, listFailKind, listLine, b64, blobSha, ghTooBig, ghTooLarge, tooLargeErr, changed, drawText, freeName, gh, graphmlOf, ghRead, heldText, joined, localBox, map, mapKeysAt, mapTop, note, on, origFolderDrop, origRead, origWrite, otherKept, repo, sendFailed, site, src, stop, toFolder, token, unkeep, warn, whyFailed, noteSay } from './core.js';
import { cdMk, cdPicSource, cdpy, isCd } from './celldesigner.js';
import { noLayout } from './graphml.js';
import { NEW_ID, sbOwnEntry, sbOwnKind, sbUpAuto } from './sbgn.js';
import { keepAsked, keepGate, opsAll, opsDone, opsHas, opsKeep } from './outbox.js';
import { minervaComplexes, bytesSha, fitPixels, glyphsNamed, keptGlyphs, minervaProject, packEntries, packPlan, pngSize, settleGlyphs, svgPixels, unzip, zip } from './minerva.js';
import { ask } from './say.js';
import Places from '../../places.js';

// a failure handled here noted where tests read it (self.__failures; release/empty-handlers.js)
function failed(where, e) { var l = self.__failures || (self.__failures = []); if (l.length < 500) l.push({ where: where, at: Date.now(), what: String(e && e.message ? (e.name || 'Error') + ': ' + e.message : e).slice(0, 300) }); }
    // ---------- the reader's own storage (editor/src/own.js) ----------
    // What a reader without a GitHub token keeps (three layers: this browser, a folder on the computer,
    // GitHub): the drafts' writes, the folder's record, and the reader's own maps with their groups, the list's right-click
    // menu, Add map (to the site with a token), the drop, Delete map and Deleted. Moved out of the
    // viewer, so a page without the Edit tab loads none of it; the viewer keeps the
    // database's opening (V.draftDo, one place for its version), the drafts' read, the folder's name, the list's refresh
    // and the maps arrived on the site (V.arrived), and asks this part for the reader's maps (own, below).
    function draftPut(id, rec) { keepAsked(); rec.id = id; V.drafts[id] = rec; V.draftIds(); return V.draftSet ? V.draftSet(id, rec) : V.draftDo('readwrite', function (st) { return st.put(rec, id); }); }   // under its map's ID (atlas-app.html draftSet)
    function draftDrop(id) {
      if (V.kept && V.kept.id === id && V.kept.draft) V.dropKept();
      if (!V.drafts[id]) return Promise.resolve();
      delete V.drafts[id]; V.draftIds();
      return (V.draftSet ? V.draftSet(id, null) : V.draftDo('readwrite', function (st) { return st.delete(id); })).catch(function (e) { failed("own.js draftDrop", e); });
    }
    // the reader's folder (layer 2), kept beside the drafts (store folder): its handle (key dir), read
    // once per page, and the files written here (key files: map id -> { name, mod, size }), read afresh each time, since
    // another tab of the site may have written one since; its name in localStorage (V.folderName)
    var dirP, dirNow;
    function __run1() {   // run at start, in order (__start)
    dirP = null; dirNow = null;
    try { if (V.mapIds && V.loadMoved) V.loadMoved(); } catch (e) { failed("own.js __run1", e); }   // the site's old IDs, read ahead: the first ID made here is free of them (placesTaken)
    }
    function folder() {
      if (!V.folderName() || !window.indexedDB) return Promise.resolve(null);
      if (!dirP) { dirP = V.draftDo('readonly', function (st) { return st.get('dir'); }, 'folder'); dirP.then(function (d) { dirNow = d || null; }, function (e) { failed("own.js folder", e); }); }
      dirP.catch(function () { dirP = null; });
      return Promise.all([dirP, V.draftDo('readonly', function (st) { return st.get('files'); }, 'folder')])   // a failed read rejects: never taken for no folder
        .then(function (r) { return r[0] ? { dir: r[0], files: r[1] || {} } : null; });
    }
    function folderSet(dir) {   // a folder chosen: its name said only once it is stored
      return V.draftDo('readwrite', function (st) { st.put({}, 'files'); return st.put(dir, 'dir'); }, 'folder')
        .then(function () { dirP = Promise.resolve(dir); dirNow = dir; try { localStorage.setItem(V.folderKey, dir.name); } catch (e) { failed("own.js folderSet", e); } });
    }
    // the folder's handle at hand, read ahead by folder(): a press asks the browser with it at once, inside the press (core.js folderAsk)
    function folderNow() { return V.folderName() ? dirNow : null; }
    function folderFile(id, w) {   // one file written: only its own entry changed, in one step
      id = rid(id);
      return V.draftDo('readwrite', function (st) {
        var q = st.get('files');
        q.onsuccess = function () { var r = q.result || {}; r[id] = w; st.put(r, 'files'); };
        return q;
      }, 'folder').then(function (x) { if (mine[id] && !mine[id].site) fromSoon(); return x; });   // its file moved: the folder's record follows
    }
    function folderForget() {   // the folder gone or refused: Choose a folder offered again
      try { localStorage.removeItem(V.folderKey); } catch (e) { failed("own.js folderForget", e); }
      dirP = null; dirNow = null;
      return V.draftDo('readwrite', function (st) { st.delete('files'); return st.delete('dir'); }, 'folder').catch(function (e) { failed("own.js folderForget", e); });
    }
    // The reader's own maps (the third layer): maps a reader adds (a file
    // chosen with Add map in the list's right-click menu or dropped on the page, or one in their folder), drawn in this browser by the editor's
    // renderers and edited as any map, only where the Edit tab is. Kept in IndexedDB (store mine: { id, title, file, text,
    // svg, width, height, at, hidden, group; on the site with a token: site, path, sha, saved, siteTitle) and, with a
    // folder and no token, as their files in it. Delete map puts one in Deleted (hidden, with deleted: the time; below),
    // the same file added again brings it back. Example maps: the site's maps marked example: true in their pages
    // (below, exampleIds), every other map being the reader's, however it was made
    var MINE_KEY, mine, mineURLs, ORIG;
    // The maps of this browser are kept by their record id (mine-..., the store mine and the folder's record), and listed
    // under their ID where it is their own (withMine, mkey): rid gives a record id for either, through the entry's stem,
    // and byRec an object of records read, written and deleted by either alike
    var recOfKey;   // every key a record had in the list this visit (withMine), so an editor holding the key it had before its ID changed (idSaid, ownTake) still finds it
    function rid(x) {
      var own = function (k) { return !!k && Object.prototype.hasOwnProperty.call(mine, k); };
      if (typeof x !== 'string' || !mine || own(x)) return x;
      var s = stemOf(x); return s !== x && own(s) ? s : own(recOfKey[x]) ? recOfKey[x] : x;
    }
    function byRec(t) {
      return new Proxy(t, {
        get: function (o, x) { return o[rid(x)]; },
        set: function (o, x, v) { o[rid(x)] = v; return true; },
        has: function (o, x) { return rid(x) in o; },
        deleteProperty: function (o, x) { delete o[rid(x)]; return true; }
      });
    }
    // the key a record takes in the list: its ID where it is its own, its record id where it has none or shares it (a
    // copy out of GitHub carries its GitHub map's: mineId), or another entry has it; taken: the other entries' keys
    function mkey(r, taken) {
      if (!r || !V.mapIds || !r.mapId || r.from) return r && r.id;
      var o = taken ? taken[r.mapId] : V.byId && V.byId[r.mapId];
      return o && !(o.mine && o.stem === r.id) && !(r.site && stemOf(o) === r.site) ? r.id : r.mapId;
    }
    function __run2() {   // run at start, in order (__start)
    MINE_KEY = 'atlas-mine', recOfKey = {}, mine = byRec({}), mineURLs = byRec({}), ORIG = 'atlas-edit-originals';
    RK.when(function () { var all = origAll(), t = localStorage.getItem(ORIG); if (t && Object.keys(all).length && JSON.stringify(RK.out(all)) !== t) origSet(all); });   // the colours' Original under the IDs once the list is in   // ORIG: each map's own colours, origAll below
    }
    function mineFlag() { try { if (Object.keys(mine).length) localStorage.setItem(MINE_KEY, '1'); else localStorage.removeItem(MINE_KEY); } catch (e) { failed("own.js mineFlag", e); } }
    var mineIn;
    function __run3() {   // run at start, in order (__start)
    mineIn = (function () {
      var has; try { has = localStorage.getItem(MINE_KEY); } catch (e) { failed("own.js __run3", e); }
      if (!window.indexedDB) return Promise.resolve();
      return (has ? Promise.resolve(true) : draftsDbThere()).then(function (there) {   // no flag: it may not have been written (localStorage full), so the database is asked whether it exists, never opened when it does not
        if (!there) return;
        return V.draftDo('readonly', function (st) { return st.getAll(); }, 'mine').then(function (all) {
          (all || []).forEach(function (r) { if (r && r.id && !mine[r.id]) mine[r.id] = r; });
          var legacy = null; try { legacy = localStorage.getItem('atlas-mine-group'); localStorage.removeItem('atlas-mine-group'); } catch (e) { failed("own.js __run3", e); }
          if (legacy && mineGroups().indexOf(legacy) < 0) mineGroupsSet(mineGroups().concat([legacy]));   // the single group of an older version, named by the reader
          Object.keys(mine).forEach(function (k) {
            var r = mine[k], had = r.mapId;
            if (r.group === undefined) { r.group = legacy || ''; minePut(r).catch(function (e) { failed("own.js __run3", e); }); return; }
            mineId(r);
            if (r.mapId !== had) V.draftDo('readwrite', function (st) { return st.put(r, r.id); }, 'mine').catch(function (e) { failed("own.js __run3", e); });   // a map kept here before IDs in the browser: its ID now
        });
        if (!has && Object.keys(mine).length) mineFlag();   // written again where it can be
        return movedMine();
        });
      }).catch(function (e) { failed("own.js __run3", e); });
    })();
    }
    // whether this browser holds the database of kept work (atlas-edit-drafts) at all, without opening it (which would
    // make it); a browser that cannot say is taken as holding none, as before
    function draftsDbThere() {
      if (!window.indexedDB.databases) return Promise.resolve(false);
      return window.indexedDB.databases().then(function (l) { return (l || []).some(function (d) { return d && d.name === 'atlas-edit-drafts'; }); }, function () { return false; });
    }
    // a map in this browser's record has its ID from the moment it comes in (New map, Add map from file, a drop, a copy, a
    // copy out of GitHub: book/map-identity-2.md, With it), kept in the record beside the map, never in its file; a copy
    // out of GitHub carries the GitHub map's, a map on GitHub the ID its page has (onSite)
    function mineId(r) {
      if (!V.mapIds || r.site) return;
      if (r.from) { if (r.from.mapId) r.mapId = r.from.mapId; else delete r.mapId; return; }   // a copy: the GitHub map's ID, or none where it has none
      if (!r.mapId) r.mapId = mapIdNew();
    }
    // an ID kept in this browser's record or a folder's that the site has moved (book/map-ids-book/build.md, piece 4c,
    // and any later change): the ID that map has now, by the page's list of old IDs (atlas-app.html loadMoved), asked for
    // every ID the register does not hold, whatever its form (review of 24 December 2026, point 5); ids: [ID], gives
    // {old: new} for those moved
    function movedMap(ids) {
      var held = {};   // the site's IDs (its rows, its maps), not this browser's own maps', which are the ones asked about
      if (plc) plc.rows.forEach(function (r) { if (r.kind === 'folder') held[r.id] = 1; else if (r.mapId && r.deleted !== 'forever') held[r.mapId] = 1; });
      (V.siteList || []).concat((V.maps || []).filter(function (m) { return !m.mine; })).forEach(function (m) { if (m.mapId) held[m.mapId] = 1; });
      if (!V.loadMoved || !ids.some(function (i) { return i && !held[i]; })) return Promise.resolve({});
      return V.loadMoved().then(function (m) { var o = {}; ids.forEach(function (i) { if (i && m[i]) o[i] = m[i]; }); return o; }, function () { return {}; });
    }
    function movedMine() {   // the browser's records: a map's ID, and a copy's GitHub map's ID, each its ID now
      var ks = Object.keys(mine), ids = [];
      ks.forEach(function (k) { ids.push(mine[k].mapId, mine[k].from && mine[k].from.mapId); });
      return movedMap(ids).then(function (to) {
        ks.forEach(function (k) {
          var r = mine[k], ch = false;
          if (r.mapId && to[r.mapId]) { r.mapId = to[r.mapId]; ch = true; }
          if (r.from && r.from.mapId && to[r.from.mapId]) { r.from.mapId = to[r.from.mapId]; ch = true; }
          if (ch) V.draftDo('readwrite', function (st) { return st.put(r, r.id); }, 'mine').catch(function (e) { failed("own.js movedMine", e); });
        });
      });
    }
    function minePut(r) {
      mineId(r);
      keepAsked();   // a reader who keeps only maps of their own is asked too, after the same ten minutes
      var prev = mine[r.id], had = prev && prev.from;
      mine[r.id] = r; mineFlag();
      if (r.from || had || !r.site) fromSoon();   // a copy from GitHub renamed, moved or deleted, an own map's ID or text: the folder's record of it too (fromSave)
      return V.draftDo('readwrite', function (st) { return st.put(r, r.id); }, 'mine').catch(function (e) {
        if (!prev && mine[r.id] === r) { delete mine[r.id]; mineFlag(); }   // a map new here that the browser did not keep is not listed as kept
        throw roomSaid(e);
      });
    }
    // the browser's storage full (its quota, a nearly full disk): said in a person's words, never QuotaExceededError
    function roomSaid(e) { return e && (e.name === 'QuotaExceededError' || /quota/i.test(e.message || '')) ? new Error('this browser has no room left for it') : e; }
    function mineShown() { return Object.keys(mine).map(function (k) { return mine[k]; }).filter(function (r) { return !r.hidden; }); }
    // the reader's groups (each named at once when added, no predefined name): as many as they
    // like, each named when made, kept in their browser in the order made (atlas-mine-groups); a map in no group stands
    // at the top of the list. Never a name of the site's groups or another of theirs (the two would merge)
    var GROUPS_KEY;
    function __run4() {   // run at start, in order (__start)
    GROUPS_KEY = 'atlas-mine-groups';
    keepGate(function () { return !V.keepDue || V.keepDue(); });
    }
    function mineGroups() {
      try { var a = JSON.parse(localStorage.getItem(GROUPS_KEY) || '[]'); return Array.isArray(a) ? a.filter(function (g) { return typeof g === 'string' && g; }) : []; } catch (e) { return []; }
    }
    function mineGroupsSet(a) { gAllMemo = null; try { if (a.length) localStorage.setItem(GROUPS_KEY, JSON.stringify(a)); else localStorage.removeItem(GROUPS_KEY); } catch (e) { failed("own.js mineGroupsSet", e); } }
    // kept for every atlas page of this address; on a page whose site has a group of the same name, that group of the
    // reader's is not shown (its maps stand at the top), so the two never merge
    var groupsHere, gk;
    function __run5() {   // run at start, in order (__start)
    groupsHere = []; gk = null; gAllMemo = null;
    }
    function upSet(ps) { var s = new Set(); ps.forEach(function (p) { if (!p) return; s.add(p); V.gAbove(p).forEach(function (u) { s.add(u); }); }); return s; }   // the paths and every group holding them
    function groupsNow() {   // once per list made: the reader's groups on this page (a group of the site's, one holding only groups too, is the site's), and the paths the group checks read
      var sl = V.siteList || [];
      var kept = ghKept().concat(webKept());   // the groups kept when empty, both tabs': the data repository's, as its maps' groups
      gk = { site: upSet(sl.map(function (m) { return m.group || ''; }).concat(kept)), now: upSet(sl.map(function (m) { var g = V.movedOf(m.id); return g === null ? m.group || '' : g; })) };
      groupsHere = mineGroups().filter(function (g) { return !gk.site.has(g); });
      gk.mine = upSet(groupsHere);
      return groupsHere;
    }
    // a group of the reader's: one they made, a group holding one (a folder's group with only folders in it), or any group
    // inside one (a site group moved there too); never a group of the site's. Its name is never written to the site
    function ownGroup(name) {
      if (!name || !gk || gk.site.has(name)) return false;
      if (gk.mine.has(name)) return true;
      for (var u = gUp(name); u; u = gUp(u)) if (gk.mine.has(u) && !gk.site.has(u)) return true;
      return false;
    }
    function knownGroup(name) { return !!name && (ownGroup(name) || (!!gk && (gk.site.has(name) || gk.now.has(name)))); }   // a group the list holds: the reader's, or the site's (its maps somewhere inside, where the build or this browser has them)
    function sameName(a, b) { return String(a).toLowerCase() === String(b).toLowerCase(); }   // as a Mac: case kept as typed, never told apart
    // Groups inside groups: a group is a path, "A/B" the group B inside A; '' no group (the list's top)
    // (the viewer's helpers, atlas-app.html: the group holding p, the name its heading shows, p is a or inside it, a path)
    function gUp(p) { return V.gUp(p); }
    function gLeaf(p) { return V.gLeaf(p); }
    function gIn(p, a) { return V.gIn(p, a); }
    function gJoin(up, leaf) { return V.gJoin(up, leaf); }
    var gAllMemo;
    function gAll() {   // every group's path the list knows, the groups holding groups too; made once per list (or change of the reader's groups)
      if (gAllMemo && gAllMemo.maps === V.maps) return gAllMemo.all;
      var ns = (V.siteList || []).map(function (m) { var g = V.movedOf(m.id); return g === null ? m.group || '' : g; }).concat(mineGroups(), ghKept(), webKept(), V.listGroups()), all = Array.from(upSet(ns));
      gAllMemo = { maps: V.maps, all: all, low: new Set(all.map(function (g) { return g.toLowerCase(); })) };
      return all;
    }
    function groupTaken(v, was) {   // another group at this path, the site's or the reader's, whatever the case
      return !sameName(v, was || '') && (gAll(), gAllMemo.low.has(String(v).toLowerCase()));
    }
    function mineValid(v, was) { return v === was || !groupTaken(v, was); }
    // a name typed in place in the list, one way for groups and maps (inPlace): the field where the line was; Enter or a click elsewhere keeps it, Esc leaves it; o.bad(v) gives why a name is
    // refused (the field red, kept open). The list is not built again while it is open (V.naming, the viewer's
    // buildList), so a save or a folder scan meanwhile never drops what is being typed
    var naming;
    function __run6() {   // run at start, in order (__start)
    naming = null;
    }
    function inPlace(at, o) {
      if (naming) naming(true);
      var f = document.createElement('input'), done = false;
      f.type = 'text'; f.className = o.cls; f.maxLength = o.max; f.value = o.value; f.placeholder = o.label;
      f.setAttribute('aria-label', o.label);
      var lv = at.style.getPropertyValue('--m2-lv'); if (lv) f.style.setProperty('--m2-lv', lv);   // at the line's level (a group inside a group)
      at.replaceWith(f);
      f.scrollIntoView({ block: 'nearest' });
      f.focus(); f.select();
      var end = naming = function (keep) {
        if (done) return; done = true; naming = null;
        o.end(keep ? f.value.trim() : null);
        V.refreshMine();
      };
      f.addEventListener('input', function () { f.classList.remove('m2-bad'); f.title = ''; });
      f.addEventListener('keydown', function (e) {
        e.stopPropagation();
        if (e.key === 'Escape') return end(false);
        if (e.key !== 'Enter') return;
        e.preventDefault();
        var why = o.bad && o.bad(f.value.trim());
        if (why) { f.classList.add('m2-bad'); f.title = why; return; }
        end(true);
      });
      f.addEventListener('blur', function () {
        if (!document.hasFocus()) return;   // another window or tab: the field waits, its blur comes when the reader clicks elsewhere here
        if (pressed) document.addEventListener('click', function () { setTimeout(function () { end(true); }, 0); }, { once: true, capture: true });
        else end(true);   // a press elsewhere (a map) gets its click before the list is built again
      });
    }
    // a group's name: Rename group in its menu, or a new group (Add group, New group inside): made at
    // once as New group, last of the top level's folders (first inside the group right-clicked for New group inside), its name
    // then typed in place as a rename; a new group left empty or with Esc is not made; a name another group beside it
    // has is refused, and so is a slash (it would put the group inside another)
    // A group renamed, moved, lifted out or removed changes the path of everything it holds in one step (remap): the
    // reader's maps and groups, site maps moved in this browser, the reader's order, which groups are closed. A site
    // map whose page names the group (with a token) gets the new path in its page, every page in one commit; an example
    // among them becomes the reader's (example: dropped; an undo gives the mark back, and Restore example maps brings the
    // examples back beside it, examplesToSite). Maps with no page of their own (the group SBGN-ML, the external ones)
    // follow in this browser only, as their group comes from the build
    function canRenameGroup(name) { return !!name && (ownGroup(name) || V.isListed(name)); }
    function cleanName(v) { return (v || '').replace(/["\\]/g, '').trim(); }   // as the pages' front matter holds it
    function remap(fn) {   // fn(path): its new path, or null where it stays. Gives what an undo needs
      var gh = !!(repo() && token()), log = { gs: mineGroups(), recs: {}, moved: {}, pages: {}, pubs: {}, ex: [], order: V.orderNow(), closed: Object.assign({}, V.closed) }, sent = [], pubs = {};
      var path = function (g) { var n = fn(g); return n === null ? g : n; };
      var kept = ghGsList();   // the GitHub tab's groups kept when empty follow their paths, on GitHub
      if (kept.some(function (g) { return fn(g) !== null; })) { log.ghgs = kept.slice(); ghGsSet(ghGsUniq(kept.map(path)).filter(function (g) { return !ownGroup(g); }), true); }   // into a group of this browser's: its name never written to GitHub
      var wk = ghWebList();   // the Website tab's kept folders follow their paths too
      if (wk.some(function (g) { return fn(g) !== null; })) { log.ghweb = wk.slice(); ghWebSet(ghGsUniq(wk.map(path)).filter(function (g) { return !ownGroup(g); }), true); }
      mineGroupsSet(log.gs.map(path).filter(function (g, i, a) { return g && a.indexOf(g) === i; }));
      log.packed = packedGroups.slice(); log.gone = goneRead();   // the groups packed once and the places of groups deleted follow their paths too
      packedGroups = packedGroups.map(path).filter(function (g, i, a) { return g && a.indexOf(g) === i; }); packedSaved(); mgMemo = null;
      var gone = {}; Object.keys(log.gone).forEach(function (g) { var n = path(g); if (n && !(n in gone)) gone[n] = log.gone[g]; }); goneWrite(gone);
      Object.keys(mine).forEach(function (id) { var r = mine[id], n = fn(r.group || ''); if (n === null) return; log.recs[id] = r.group; r.group = n; minePut(r).catch(function (e) { failed("own.js remap", e); }); });
      var plFile = placesOn() && !plWeb(), plWebFile = plWeb() && webOn();   // the GitHub tab on places.tsv: its maps follow their folder's ID there (placesRemap), no page written; the Website tab on it (2d): its rows the same
      (V.siteList || []).forEach(function (m) {   // every map of the groups, also one in Deleted or hidden as an example
        if (plWebFile || (plFile && m.placed)) return;
        var mg = m.placed ? m.pageGroup || '' : m.group || '';   // placed: its page's group, which the Website tab follows
        var mv = V.movedOf(m.id), g = mv === null ? mg : mv, n = fn(g);
        if (n === null) return;
        var out = !ownGroup(g) && !ownGroup(n);   // from and to groups of the site's: a group of the reader's (as the list had it before this change) is never named on the site
        var page = gh && out && g === mg && canRename(m, true);   // its page names the group: written there; a move kept in this browser stays here
        log.moved[m.id] = mv;
        V.setMoved(m.id, n);
        if (page) { log.pages[m.id] = g; sent.push([m.id, n]); if (m.example) log.ex.push(m.id); }
        if (gh && out && m.published && !m.publicAt) { log.pubs[m.id] = g; (pubs[n] = pubs[n] || []).push(m.id); }   // a map of published/: its page, in the site repository
      });
      V.groupsRemap(fn);   // the reader's order of the groups and of the maps in each, which are closed
      log.plBack = placesRemap(fn);
      pubsTo(pubs);
      log.sent = pagesTo(sent, null);
      V.refreshMine();
      return log;
    }
    function unmap(log) {   // remap undone: everything as the log found it
      if (log.plAlso) placesDo(log.plAlso, 'Folder moved back in the viewer');
      if (log.plBack) placesDo(log.plBack, 'Folder renamed back in the viewer');
      mineGroupsSet(log.gs);
      if (log.ghgs) ghGsSet(log.ghgs, true);
      if (log.ghweb) ghWebSet(log.ghweb, true);
      if (log.packed) { packedGroups = log.packed; packedSaved(); mgMemo = null; goneWrite(log.gone); }
      Object.keys(log.recs).forEach(function (id) { var r = mine[id]; if (r) { r.group = log.recs[id]; minePut(r).catch(function (e) { failed("own.js unmap", e); }); } });
      var back = [], pubs = {};
      Object.keys(log.moved).forEach(function (id) {
        if (id in log.pages) { V.setMoved(id, log.pages[id]); back.push([id, log.pages[id]]); }   // there until a build of its page written back
        else V.setMoved(id, log.moved[id]);
      });
      Object.keys(log.pubs).forEach(function (id) { var g = log.pubs[id]; (pubs[g] = pubs[g] || []).push(id); });
      Object.keys(V.closed).forEach(function (k) { delete V.closed[k]; }); Object.assign(V.closed, log.closed); V.saveClosed();
      V.orderPut(log.order);
      pubsTo(pubs);
      var p = pagesTo(back, log.ex);
      V.refreshMine();
      return p;
    }
    function pubsTo(pubs) { Object.keys(pubs).forEach(function (g) { pubGroupTo(pubs[g], g).catch(function (e) { warn(pubSay(e, 'Published maps not moved to ' + (g || 'the top') + ' on the website')); }); }); }
    function pagesTo(list, ex) {   // [[id, group]]: their pages given those groups, one commit (ex: ids marked example again)
      if (!list.length) return Promise.resolve();
      var ids = list.map(function (x) { return x[0]; }), gs = {};
      list.forEach(function (x) { gs[x[0]] = x[1]; });
      return opSend('group', { ids: ids, g: list[0][1], gs: gs, ex: ex || null }, ids).catch(function (e) { warn('Folders changed in this browser only. Not on GitHub (' + (e && e.message ? e.message : e) + ').'); });
    }
    function ghPath(p) { return p.split('/').map(encodeURIComponent).join('/'); }   // a path for GitHub's contents API, each part encoded
    function siteGroupTo(ids, g, ex, gs, stems) {   // maps/<id>.md of every map given: group g (gs: each its own), example: dropped; one commit on the pages as
      // the commit read has them (a page gone meanwhile left out), three tries
      var tries = 0, post = ghPost;
      var go = function () {
        return api('/git/ref/heads/main').then(ghJson).then(function (ref) {
          return Promise.all(ids.map(function (id, i) {
            var stem = stems && stems[i] || stemOf(id);   // the name kept when it was asked (opStems), else the list's
            return api('/contents/' + ghPath(filePath('maps', stem, '.md')) + '?ref=' + ref.object.sha).then(function (r) { return r.status === 404 ? null : ghJson(r); }).then(function (d) {
              if (!d) return null;
              var md = textOf(d.content), fm = /^---(\r?\n)([\s\S]*?)\r?\n---/.exec(md);
              var gOf = gs && gs[id] != null ? gs[id] : g;
              if (!fm) return null;
              var head = fm[2].replace(/^group:[^\r\n]*/m, 'group: ' + JSON.stringify(gOf)).replace(/^example:.*(\r?\n|$)/m, '').replace(/\r?\n$/, '');
              if ((ex || []).indexOf(id) >= 0) head += fm[1] + 'example: true';
              if (!/^group:/m.test(head)) head += fm[1] + 'group: ' + JSON.stringify(gOf);
              return { path: filePath('maps', stem, '.md'), mode: '100644', type: 'blob', content: '---' + fm[1] + head + md.slice(3 + fm[1].length + fm[2].length) };
            });
          })).then(function (tree) {
            tree = tree.filter(Boolean);
            if (!tree.length) return;
            return api('/git/commits/' + ref.object.sha).then(ghJson).then(function (c) { return post('/git/trees', { base_tree: c.tree.sha, tree: tree }); })
              .then(function (t) { return post('/git/commits', { message: 'Folder renamed in the viewer: ' + g, tree: t.sha, parents: [ref.object.sha] }); })
              .then(function (n) { return post('/git/refs/heads/main', { sha: n.sha }, 'PATCH'); });
          });
        }).catch(function (e) { if (e.status === 422 && ++tries < 3) return go(); throw e; });
      };
      return go();
    }
    function remapU(fn, also, disk) {   // one step of the list's undo: the paths changed (fn), then also() (a place in the order); disk: [from, to], the group's folder moved with it
      var log = null, web = webTab(), run = function () {   // web: the tab of the step, kept for its redo whatever tab is shown then
        plWebAt = web;
        try {
          log = fn ? remap(fn) : { gs: mineGroups(), recs: {}, moved: {}, pages: {}, pubs: {}, ex: [], order: V.orderNow(), closed: Object.assign({}, V.closed), sent: Promise.resolve() };
          if (also) { var ab = also(); if (ab && ab.places) log.plAlso = ab.places; V.refreshMine(); }
        } finally { plWebAt = null; }
        return disk ? Promise.all([log.sent, diskGroup(disk[0], disk[1])]) : log.sent;
      };
      var fwd = run();
      listDid(function () { var l = log; return fwd.then(function () { return Promise.all([unmap(l), disk && diskGroup(disk[1], disk[0])]); }); }, function () { fwd = run(); return fwd; });
      return fwd;
    }
    function moveFn(was, to) { return function (g) { return g === was ? to : g.indexOf(was + '/') === 0 ? to + g.slice(was.length) : null; }; }   // a group and all it holds to another path
    // a group given another place: its path inside `into` ('' the top), before the group `before` beside it there (null:
    // after the last); refused where it would go into itself or a group inside it, or where a group there has its name
    // and holds something. An empty group of that very path (one kept when emptied, which the Website tab does not draw)
    // takes the group in: remap joins the two paths into one.
    // The order is the list's: the site's groups in the reader's order (the viewer's), the reader's own in theirs
    function groupCan(g, into) { var to = gJoin(into, gLeaf(g)); return !gIn(into, g) && (to === g || !groupTaken(to, g) || emptyAt(to)); }
    function emptyAt(p) {   // a group at exactly path p that holds no map, here or anywhere inside it (Deleted aside)
      if (gAll().indexOf(p) < 0 || inGroup(p, true).length) return false;
      if (Object.keys(mine).some(function (id) { return !mine[id].hidden && gIn(mine[id].group || '', p); })) return false;
      return !(V.siteList || []).some(function (m) { var mv = V.movedOf(m.id); return !m.binned && gIn(mv === null ? m.group || '' : mv, p); });
    }
    function groupMove(g, into, before) {
      if (!groupCan(g, into)) return Promise.resolve(false);
      var to = gJoin(into, gLeaf(g));
      return diskGate(function () { return to === g ? Promise.resolve('') : groupNo(g, to); }, function () {
        return remapU(to === g ? null : moveFn(g, to), function () {
          if (V.closed[into]) { delete V.closed[into]; V.saveClosed(); }   // the group it went into opened, so it stays in sight
          groupPlace(to, before);
          return { places: placesGroupAt(to, before) };   // its place in places.tsv: one step with the move
        }, to === g ? null : [g, to]).then(function () { return true; });
      });
    }
    function groupPlace(g, before) {   // g and all it holds before `before`, else after the last group beside it
      var d = V.groupOrder(), sub = d.filter(function (p) { return gIn(p, g); }), rest = d.filter(function (p) { return !gIn(p, g); }), up = gUp(g);
      var at = before ? rest.indexOf(before) : -1;
      if (at < 0) { at = rest.length; var k = up ? rest.indexOf(up) : -1; if (k >= 0) { at = k + 1; while (at < rest.length && gIn(rest[at], up)) at++; } }
      var to = rest.slice(0, at).concat(sub.length ? sub : [g], rest.slice(at));
      V.groupsOrder(to);
      var gs = mineGroups(), rank = function (x) { var i = to.indexOf(x); return i < 0 ? 1e6 + gs.indexOf(x) : i; };
      mineGroupsSet(gs.slice().sort(function (a, b) { return rank(a) - rank(b); }));
      var kept = ghGsList(), rk = function (x) { var i = to.indexOf(x); return i < 0 ? 1e6 + kept.indexOf(x) : i; };   // the GitHub tab's kept groups in the new order, on GitHub
      if (kept.length) ghGsSet(kept.slice().sort(function (a, b) { return rk(a) - rk(b); }), true);
    }
    function besideAfter(g) {   // the group after g among those beside it, null when g is the last
      var d = V.groupOrder(), up = gUp(g), k = d.indexOf(g);
      for (var i = k + 1; k >= 0 && i < d.length; i++) {
        if (gIn(d[i], g)) continue;   // inside g
        if (up && !gIn(d[i], up)) return null;   // past the group holding it
        if (gUp(d[i]) === up) return d[i];
      }
      return null;
    }
    function firstInside(g) { var d = V.groupOrder(); for (var i = 0; i < d.length; i++) if (gUp(d[i]) === g) return d[i]; return null; }   // the first group inside g ('' the top)
    function renameGroup(was, inside) {   // was: the group renamed; none: a new group, at the bottom of the top level or first inside the group `inside`
      if (naming) naming(true);   // the open field ends first: it rebuilds the list, so the heading is looked up after it
      var box = document.getElementById('m2-list'), at = null, fresh = null;
      var webNew = !was && privOn() && webTab(), webWas = webNew ? ghWebList().slice() : null;   // made in the Website tab: kept in places.tsv (maps/groups.json's web where there is none) until a map goes in
      var ghNew = !was && !webNew && privOn() && !(inside && ownGroup(inside)), ghWas = null;   // made on GitHub (the data repository's folders, places.tsv; maps/groups.json where there is none): a site of private maps with a token, not inside a group of this browser's
      if (!was) {
        if (inside && V.closed[inside]) { delete V.closed[inside]; V.saveClosed(); }
        fresh = was = gJoin(inside || '', 'New folder');
        for (var k = 2; groupTaken(was); k++) was = fresh + ' ' + k;
        fresh = was;
        if (webNew && webOn()) webNewAt = was;   // places.tsv: drawn while named, its row written once named
        else if (webNew) ghWebKeep(webWas.concat([was]), true);   // its place is the drawing's: the top level's bottom, or first inside `inside`
        else if (ghNew) {   // last of the GitHub tab's groups, or first inside `inside`; written once named
          ghWas = ghGs && ghGs.repo === repo() ? ghGs.groups.slice() : [];   // as kept, put back if no name is given
          var now = ghGsNow(), gi = inside ? now.indexOf(inside) + 1 : now.length;
          ghGsKeep(now.slice(0, gi).concat([was], now.slice(gi)), undefined, true);
          if (placesOn()) plNew = { path: was, inside: inside || '' };   // drawn from places.tsv: the new one in its place until named
        } else mineGroupsSet(inside ? [was].concat(mineGroups()) : mineGroups().concat([was]));
        V.refreshMine();
      }
      var unmade = function () { plNew = null; webNewAt = null; if (webNew && webOn()) return; if (webNew) ghWebKeep(webWas); else if (ghNew) ghGsKeep(ghWas); else mineGroupsSet(mineGroups().filter(function (g) { return g !== fresh; })); };
      if (!(at = box.querySelector('.m2-group:not(.m2-bin):not(.m2-link-group)[data-group="' + CSS.escape(was) + '"]'))) {   // not in sight (a search): no new group left behind
        if (fresh) { unmade(); V.refreshMine(); }
        return;
      }
      if (fresh && at.scrollIntoView) at.scrollIntoView({ block: 'nearest' });   // a new folder at the list's bottom: its field in sight
      var up = gUp(was), path = function (v) { return gJoin(up, cleanName(v)); };
      var why = function (v) { v = cleanName(v); return !v ? '' : v.indexOf('/') >= 0 ? 'A folder name cannot hold /.' : groupTaken(path(v), was) ? 'Folder name taken.' : ''; };
      inPlace(at, { cls: 'm2-group-edit', max: 60, value: gLeaf(was), label: 'Name of the folder', bad: why,
        end: function (v) {
          var to = v && !why(v) ? path(v) : null;
          if (fresh && !to) return unmade();
          if (fresh && webNew && webOn()) {   // places.tsv: its website row, at the top level's end or first inside, one step
            webNewAt = null;
            var wn = placesNew(to, !!inside, 'website');
            if (wn) listDid(function () { placesDo(wn.back, 'Folder made in the viewer undone: ' + to); V.refreshMine(); return Promise.resolve(); }, function () { wn.back = placesDo(wn.fwd, 'Folder made in the viewer: ' + to) || wn.back; V.refreshMine(); return Promise.resolve(); });
            V.refreshMine();
            return;
          }
          if (fresh && webNew) {   // a new folder of the Website tab's: written under the name typed, one step
            var wmade = webWas.concat([to]);
            ghWebKeep(webWas, true);
            ghWebSet(wmade);
            listDid(function () { return ghWebSet(wmade.filter(function (g) { return g !== to; })); }, function () { return ghWebSet(wmade); });
            return;
          }
          if (fresh && ghNew) {   // a new group of GitHub's: written under the name typed, one step
            plNew = null;
            var made = ghGs.groups.map(function (g) { return g === fresh ? to : g; });
            ghGsKeep(ghWas);
            ghGsSet(made);
            var pn = placesNew(to, !!inside);
            listDid(function () { if (pn) placesDo(pn.back, 'Folder made in the viewer undone: ' + to); return ghGsSet(made.filter(function (g) { return g !== to; })); }, function () { if (pn) pn.back = placesDo(pn.fwd, 'Folder made in the viewer: ' + to) || pn.back; return ghGsSet(made); });
            return;
          }
          if (fresh) {   // a new group: made under the name typed, one step
            if (to !== fresh) mineGroupsSet(mineGroups().map(function (g) { return g === fresh ? to : g; }));
            var gAt = mineGroups().indexOf(to);
            listDid(function () { removeGroup(to); }, function () { groupBack(to, gAt); });
            return;
          }
          if (to && to !== was) diskGate(function () { return groupNo(was, to); }, function () { return remapU(moveFn(was, to), null, [was, to]); });
        } });
    }
    function groupMade(g) { if (g && !mineGroups().some(function (x) { return sameName(x, g); })) mineGroupsSet(mineGroups().concat([g])); }   // a folder inside the reader's folder: a group of theirs, after the others
    function groupBack(name, at) { var gs = mineGroups().filter(function (g) { return g !== name; }); gs.splice(Math.min(at, gs.length), 0, name); mineGroupsSet(gs); V.refreshMine(); }
    var pressed;
    function __run7() {   // run at start, in order (__start)
    pressed = false;
    document.addEventListener('pointerdown', function () { pressed = true; }, true);
    document.addEventListener('pointerup', function () { setTimeout(function () { pressed = false; }, 0); }, true);
    }
    function removeGroup(name) {   // the group goes, its maps at the top of the list (a group made and undone, or emptied by Delete group)
      mineGroupsSet(mineGroups().filter(function (g) { return g !== name; }));
      var out = Object.keys(mine).filter(function (k) { var r = mine[k]; if (r.group !== name) return false; r.group = ''; minePut(r).catch(function (e) { failed("own.js removeGroup", e); }); return true; });
      if (out.length) diskSync(out);   // their files to the folder itself
      V.regroupOut(name);   // site maps moved into it back to their own groups
      if (V.closed[name]) { delete V.closed[name]; V.saveClosed(); }
      V.refreshMine();
    }
    // the right-click menu over the list, where the Edit tab is: on a map Rename map, Cut, Copy, Paste, Make a copy and its other
    // own items only; on a group of theirs Rename group first; on a group or the empty space New SBGN-ML map, New CellDesigner map, Add map from file (into the group
    // clicked, if it is the reader's or with a token the site's, else at the top), Add group; Delete map, or Delete group
    // last of all (items.last). The viewer asks for them (listItems) and shows the menu, its own entries (Open all groups, ...) between
    var addTo;
    // the group a file goes into from a place in the list, for Add map from file and a file dropped there alike: a map's
    // row, a heading, a No maps yet or a row being added; the reader's groups, and with a token the site's too; '' the
    // list's top (no group there, a group of links, Deleted)
    function fileGroupAt(el) {
      var t = el && el.closest && el.closest('#m2-list .m2-map, #m2-list .m2-group, #m2-list .m2-empty, #m2-list .m2-wait');
      if (!t || t.classList.contains('m2-link-group') || t.classList.contains('m2-binned') || t.dataset.bin) return '';
      var gh = !!(repo() && token()), m = t.classList.contains('m2-map') ? V.byId[t.dataset.id] : null;
      if (m) return m.mine || gh ? m.group || '' : '';
      var g = t.dataset.group || '';
      return g && (ownGroup(g) || gh) ? g : '';
    }
    // while a file is dragged over the page, where it would go: the whole group lit (heading and rows), else a line at
    // the list's top; gone once it is dropped or leaves the page (no dragover for a moment)
    var fileOff;
    function fileMark(g) {
      var box = document.getElementById('m2-list');
      if (!box) return;
      Array.prototype.forEach.call(box.querySelectorAll('.m2-file-in, .m2-file-top'), function (x) { x.classList.remove('m2-file-in', 'm2-file-top'); });
      if (g === null) return;
      if (!g) { var top = box.querySelector('.m2-group, .m2-item'); if (top) top.classList.add('m2-file-top'); return; }
      var q = '[data-group="' + CSS.escape(g) + '"]';
      Array.prototype.forEach.call(box.querySelectorAll('.m2-group:not(.m2-link-group)' + q + ', .m2-map:not(.m2-binned)' + q + ', .m2-empty' + q + ', .m2-wait' + q), function (x) { x.classList.add('m2-file-in'); });
    }
    function __run8() {   // run at start, in order (__start)
    addTo = '';
    }
    // New folder, on every right-click of the list but Deleted: a folder at the bottom of the top level, named in place
    function newFolderItem() { return webTab() && !privOn() ? null : ['New folder', function () { renameGroup(null); }]; }   // the Website tab keeps it in places.tsv (groups.json's web where there is none; privOn), drawing none of this browser's folders
    function listItems(e) {
      var t = e.target.closest('.m2-map, .m2-group, .m2-empty'), m = t && t.classList.contains('m2-map') ? V.byId[t.dataset.id] : null;
      var gh = !!(repo() && token()), tg = t && !t.classList.contains('m2-link-group') && t.dataset.group;
      var g = fileGroupAt(e.target), onGroup = t && !m && ownGroup(g);
      var into = m ? m.group || '' : tg && (knownGroup(tg) || t.classList.contains('m2-empty')) ? tg : '';   // a new map: into the group clicked, whoever's it is
      var items = [['New SBGN-ML map', function () { listMade(function () { return newMap(into); }); }], ['New CellDesigner map', function () { listMade(function () { return newMap(into, 'cd'); }); }], ['Add map from file', function () { addTo = g; picker.click(); }]];
      var nf = newFolderItem(); if (nf) items.push(nf);
      if (canRestoreExamples()) items.push(['Restore example maps', restoreExamples]);   // maps back into the list, rarely: the group's end
      var backs = backable();
      if (backs.length) items.push(["Back to the website's versions", function () { backToSite(backs); }]);   // every website map edited in this view, one's own maps untouched
      var editing = V.grid.classList.contains('m2-editing') && V.chosen && V.chosen.id === (m && m.id);   // while editing, current is the editor's own
      // Deleted (as a mailbox's or the Mac's Bin): on a map in it Restore, then Delete forever last; on its heading
      // Delete all forever. Nothing else there (a deleted map is not renamed, copied, moved or edited)
      if (m && m.binned) {   // several deleted maps selected (Cmd+A in Deleted, Cmd or Shift with a click): Restore N maps, Delete N maps forever
        var bsel = V.picked();
        if (bsel.indexOf(m.id) < 0) V.pickSet([]);
        else if (bsel.length > 1) {
          var bms = bsel.map(function (id) { return V.byId[id]; }).filter(function (x) { return x && x.binned; });
          var bm = [['Restore ' + bms.length + ' maps', function () { restoreManyU(bms); }]]; bm.last = [['Delete ' + bms.length + ' maps forever', function () { erase(bms); }, false, ERASE_KEY]]; return bm;
        }
        var bi = [['Restore', function () { restoreU(m); }]]; bi.last = [['Delete forever', function () { erase([m]); }, false, ERASE_KEY]]; return bi;
      }
      if (t && t.dataset.bin) { var bh = [], gone = V.maps.filter(function (x) { return x.binned; }); if (gone.length) bh.last = [['Delete all forever', function () { erase(gone); }]]; return bh; }   // an empty Deleted: nothing to delete
      // on a map: Rename map, Cut, Copy, Paste, Make a copy, at the top; Delete map last of all, under a line of its own, away
      // from the others; on the map being edited too, editing ended first (binU)
      var mapItems = [], x = e.clientX, y = e.clientY;
      // on one of several maps selected (the viewer's picked, as in Finder): Move N maps to... and Delete N maps, for
      // those that can be; a right click on a map outside the selection makes it the selection alone
      var sel = V.picked();
      if (m && sel.indexOf(m.id) < 0) V.pickSet([]);   // a map outside the selection: the selection is that map
      else if (m && sel.length > 1) {
        var ms = sel.map(function (id) { return V.byId[id]; }).filter(Boolean), del = workMaps(ms).filter(function (x) { return canDelete(x, gh); });
        mapItems = mapItems.concat(clipItems(ms, ms.length));
        if (clip) mapItems.push(pasteItem(m.group || ''));
        mapItems = mapItems.concat(tabItem(ms, ''));
        if (nf) mapItems.push(null, nf);   // anywhere in the list: a new folder at the top level's bottom
        var cds = ms.filter(function (q) { return !q.binned; });
        if (cds.length && packable(cds)) {   // offered only when every map can go in (packPlan refuses any other format, and two formats in one)
          if (mapItems.length) mapItems.push(null);
          mapItems.push(packItem('Download ' + cds.length + ' maps as MINERVA zip', function () { packZip(cds, false, cds[0].group || mapName(cds[0])); }));
          mapItems.push(packItem('Download ' + cds.length + ' maps as COMBINE archive', function () { packZip(cds, false, cds[0].group || mapName(cds[0]), true); })); }
        items = mapItems;   // the selected maps' own items only; the list's (new maps, groups) on a heading or the empty space, as Finder
        if (del.length) items.last = [['Delete ' + del.length + (del.length > 1 ? ' maps' : ' map'), function () { binU(del, true); }, false, DEL_KEY]];
        return items;
      }
      if (m && canRename(m, gh)) mapItems.push(['Rename map', function () { renameMap(m.id); }]);
      else if (m && gh && !m.binned && twinBase(m)) mapItems.push(['Rename map', null, true, null, null, 'Named as its GraphML map']);   // an SBGN-ML copy: greyed, its reason on hover
      if (m) mapItems = mapItems.concat(clipItems([m], 1));   // the clipboard, then Make a copy (Finder's Duplicate)
      if (m && clip) mapItems.push(pasteItem(m.group || ''));
      if (m && webBare(m)) { if (canCopy(m)) mapItems.push(['Make a copy', function () { webCopy(m); }]); }   // in Website: a copy on the website, as a public version's
      else if (m && canCopy(m)) mapItems.push(['Make a copy', function () { listMade(function () { return copyMap(m.id); }); }]);
      if (m && canTop(m)) mapItems.push(['Set as top level', function () { topU(m); }]);   // the list's own Move, first in the project's group
      if (m && backable().indexOf(m) >= 0) mapItems.push(["Back to the website's version", function () { backToSite([m]); }]);   // its changes kept in this view let go, a copy of them into Deleted
      if (m) mapItems = mapItems.concat(tabItem([m], ''));   // Move to website, or in Website Move to GitHub
      if (m && isPub(m) && !m.publicAt && gh && !editing) mapItems.push(['Remove from website', function () { unpublishU(m); }]);   // a map kept in the site repository's published/ (an example): its files taken off; not while it is edited
      // on a map its own items only, as Finder's menu on a file; the list's items (new maps, Add group, Restore example
      // maps) on a group's heading and the list's empty space, where a group's own items come first under a line
      if (m) items = nf ? mapItems.concat(mapItems.length ? [null] : [], [nf]) : mapItems;   // New folder too, a group of its own under the map's items
      items.mapItems = m ? items.length : 0;   // the viewer puts the map's downloads after them
      var siteG = t && !m && tg && !ownGroup(tg) && !t.dataset.bin && canRenameGroup(tg) ? tg : null;   // a site group: renamed too
      // a group of CellDesigner or of SBGN-ML maps only, with the groups inside it: packed whole when it is a project (or none holds it),
      // a project inside it left out; a group inside a project alone, as maps selected are
      var pj = t && !m && tg && !t.dataset.bin ? projectOf(tg) : null, whole = !pj || pj === tg;
      var packMs = t && !m && tg && !t.dataset.bin ? inSightGroup(tg, true).filter(function (q) { return !pj || projectOf(q.group) === pj; }) : [];
      var packG = packMs.length && packable(packMs) ? tg : null;
      if (packG) items = [packItem('Download as MINERVA zip', function () { packZip(packMs, whole, packG); }), packItem('Download as COMBINE archive', function () { packZip(packMs, whole, packG, true); }), null].concat(items);
      if (onGroup || siteG) {   // a group's own items: Rename group, New group inside, Cut, Paste into it, Move out of this group (one level up)
        var hg = siteG || g, gi = [['Rename folder', function () { renameGroup(hg); }]];
        if (!webTab() || privOn()) gi.push(['New folder inside', function () { renameGroup(null, hg); }]);   // as New folder; in the Website tab kept in places.tsv (groups.json's web where there is none)
        gi.push(['Cut', function () { clipSet({ cut: true, group: hg, rows: [], web: webTab(), held: tabFolderRows(hg).map(function (m) { return m.id; }) }); }]);   // no key shown: no folder is ever selected, so Cmd+X cuts the map shown
        if (clip) gi.push(pasteItem(hg));
        if (folderCopyCan(hg)) gi.push(['Make a copy', function () { folderCopy(hg); }]);   // as a map's Make a copy: "<name> copy" right after it
        if (gUp(hg)) gi.push(['Move out of this folder', function () { groupMove(hg, gUp(gUp(hg)), besideAfter(gUp(hg))); }, !groupCan(hg, gUp(gUp(hg)))]);
        gi = gi.concat(tabItem(tabFolderRows(hg), hg));
        items = gi.concat([null], items);
      }
      if (!m && clip && !onGroup && !siteG && !(t && t.dataset.bin)) items = [pasteItem(into)].concat([null], items);   // a heading not the reader's, or the empty space (the top level)
      // items.last: put by the viewer under its own entries too, so Delete map is the menu's last line
      var dg = t && !m && tg && !t.dataset.bin ? groupMaps(tg, gh) : null;   // Delete group: its maps into Deleted, each remembering its group
      if (dg && (dg.length || ((onGroup || ghKept().some(function (x) { return gIn(x, tg); })) && !inGroup(tg, true).length) || (webTab() && webKept().indexOf(tg) >= 0 && !V.listRows().some(function (r) { return gIn(r[1], tg); })))) (items.last = items.last || []).push(['Delete folder', function () { deleteGroupU(tg, dg); }]);
      if (m && canDelete(m, gh)) items.last = [['Delete map', function () { binU([m]); }, false, DEL_KEY]];   // one on the site already: with a token, its page there too
      return items;
    }
    // a reader's own map moved to another group, theirs or the site's ('': no group, at the top of the list): by Move to
    // in the list's menu or by dragging it there (the viewer's dropPlace); put before the map `before`, else at the
    // group's end. A map on its way to the site goes where the site puts it, so it is not moved
    // A site map too: kept in this browser (V.setMoved), and with a token written to its maps/<id>.md (group, and order
    // after the group's last on the site), as Rename map; the build's own maps (no page of their own) stay in this browser
    function movable(m) {
      if (!m) return false;
      if (isPub(m)) return !m.binned;   // a map of published/ as any map: its page in the site repository with a token (pubFront), else this browser
      var r = m.mine && mine[m.id]; return m.mine ? !!r && !r.site : true;
    }
    function moveTo(id, g, before, k, many) {   // k: its place among `many` maps moved together (their order on the site); before true: first in the group (Move to)
      g = g || '';
      var m = V.byId[id], r = mine[id], sent = null;
      var disk = null;
      if (r) {
        r.group = g; minePut(r).catch(function (e) { failed("own.js moveTo", e); });
        disk = diskSync([id]);   // its file into the group's folder
        if (r.pub && r.site && g !== (m ? m.group || '' : '') && !plGh(r.site)) {
          if (ownGroup(g)) V.setMoved(r.site, g);   // the build's entry of it, when it comes, stays in this group
          else sent = pubMove(r.site, g, k, before === true ? many || 1 : 0);
        }
      } else if (m && isPub(m)) {   // a map of published/ the build drew: kept in this browser, and its page on the site given the group
        if (g !== (m.group || '') && !plGh(id)) {
          V.setMoved(id, g);
          if (!ownGroup(g) && !m.publicAt && repo() && token() && siteRepo()) sent = pubMove(id, g, k, before === true ? many || 1 : 0);
        }
      } else if (m) {
        if (g !== (m.group || '') && !plGh(id)) {   // a reorder in its own group is the reader's order alone; a map places.tsv places: the file alone (placesMove)
          // to the site with a token, the move kept in this browser too until the build has it; a reader's group stays theirs
          // (its name never written to the site, where it would merge with theirs); the build's own maps (no page) here only
          if (repo() && token() && canRename(m, true) && !ownGroup(g)) g = g.replace(/["\\]/g, '');
          V.setMoved(id, g);
          if (repo() && token() && canRename(m, true) && !ownGroup(g)) sent = toSiteGroup(id, g, k, before === true ? many || 1 : 0).then(function () { return true; }, function (e) {
            if (!e || !e.noPage) warn((m.topic || m.title) + ' moved in this browser only. Not on GitHub (' + (e && e.message ? e.message : e) + ').');
            return false;
          });
        }
      } else return Promise.resolve();
      put(id, g, before);
      // into another group where its name is taken for its format: renamed "<name> (1)", Finder's Keep both, once the move
      // is written. A site map's new name goes where its move went: its page with a token into one of the site's groups,
      // else this browser (no token, a group of the reader's own, a map with no page), so no group ever shows two
      var moved = !!m && g !== (m.group || ''), n = m && mapName(m);
      var keep = moved && nameTaken(n, g, fmtOf(m), id, m.tab), local = r ? !!(r.pub && ownGroup(g)) : !(canRename(m, !!(repo() && token())) && !ownGroup(g));   // a published map's record in a group of the reader's own: its name kept here, as its group
      return Promise.resolve(sent).then(function (ok) {
        if (keep) { var done = nameTo(V.byId[id] || m, freeTitle(n, g, fmtOf(m), null, id, m.tab), local || ok === false); V.refreshMine(); return done; }
      }).then(function (v) { return Promise.resolve(disk).then(function () { return v; }); });
    }
    function moveMany(ids, g, before) {   // several maps selected, one after another (each a commit with a token), in their order
      var top = before === true, run = top ? ids.slice().reverse() : ids;   // first in the group: the last put first, so they keep their order
      return run.reduce(function (p, id) { return p.then(function () { return moveTo(id, g, before, ids.indexOf(id), ids.length); }); }, Promise.resolve());
    }
    var pageWas;
    function __run9() {   // run at start, in order (__start)
    pageWas = {};
    }   // a page's order as the last move found it (moveU's undo puts it back; the build's may lag)
    function toSiteGroup(id, g, k, top) {   // maps/<id>.md: its group and its order (after the group's last, k after it; top: n maps before its first); one commit
      var at = moveAt(id, g, k, top);
      return siteFront(id, { set: { group: JSON.stringify(g.replace(/["\\]/g, '')), order: String(at) }, drop: ['example'], was: ['order'] }, 'Map moved in the viewer');   // moved out of its group: the reader's
    }
    function put(id, g, before) {   // a map into the reader's order of group g, the group opened so the map stays in sight
      if (g && V.closed[g]) { delete V.closed[g]; V.saveClosed(); }
      V.placeMap(id, g, before); V.refreshMine();
    }
    // Cut, Copy and Paste in the list, as in Finder, in place of a Move to submenu of every group: maps cut or copied
    // (the selected ones, else the map clicked or shown), a group cut; Paste into the group clicked (a heading, a map's
    // group, the list's empty space the top level). Cut rows stay greyed until a paste moves them (one step of the list's
    // undo, as a drag); a copy pasted is a new map in that group (Copy of <name> in its own group, its own name in
    // another, made free there), undone into Deleted, and can be pasted again. A Website row stands for its working map:
    // Cut moves that map and its public version follows (goLive). Pasted in the other tab: a move there, or a copy (pasteAway)
    var clip;   // undefined until something is cut or copied: { cut, ids: maps, live: maps whose public version follows, rows: list rows greyed, web: taken in the Website tab } or { cut: true, group, rows: [], web, held: the rows in it }
    function keyOf(l) { return (DEL_KEY && DEL_KEY.charAt(0) === '\u2318' ? '\u2318' : 'Ctrl+') + l; }
    function clipSet(c) {
      clip = c;
      var st = document.getElementById('m2-cut-style');
      if (!st) { st = document.createElement('style'); st.id = 'm2-cut-style'; document.head.appendChild(st); }
      var sel = !c || !c.cut ? [] : c.group != null ? ['#m2-list .m2-group[data-group=' + JSON.stringify(c.group) + ']'] : c.rows.map(function (id) { return '#m2-list .m2-map[data-id=' + JSON.stringify(id) + ']'; });
      st.textContent = sel.length ? sel.join(', ') + ' { opacity: .45; }' : '';
    }
    function clipOf(ms, cut) {   // the maps of rows ms that can be cut (moved) or copied; null if none
      var c = { cut: cut, ids: [], live: [], rows: [], web: webTab() };   // web: taken in the Website tab (a cut there moves website rows, places.tsv)
      ms.forEach(function (m) {
        var w = webOk(m), x = w || m;
        if (!x || x.binned || (cut ? !movable(x) : w ? !c.web || !canCopy(w) : !canCopy(x))) return;   // a public version copied by its working map in Website, as its Make a copy
        c.ids.push(x.id); c.rows.push(m.id); if (w) c.live.push(x.id);
      });
      return c.ids.length ? c : null;
    }
    function clipItems(ms, n) {   // Cut and Copy for rows ms (n: how many, in the label)
      var cu = clipOf(ms, true), co = clipOf(ms, false), w = n > 1 ? ' ' + n + ' maps' : '', out = [];
      if (cu) out.push(['Cut' + w, function () { clipSet(cu); }, false, keyOf('X')]);
      if (co) out.push(['Copy' + w, function () { clipSet(co); }, false, keyOf('C')]);
      return out;
    }
    // Pasted in the other tab (book/website-editing.md, Moving between the tabs): a cut moves its maps, or its folder with
    // all it holds, there (tabMove); a copy makes maps of their own there, public in Website. clipIts: those that can go,
    // a folder's rows as they were when it was cut
    function clipAway(c) { return !!c.web !== webTab() && !tabsOff(); }
    function clipIts(c) { return tabMovable((c.group != null ? c.held : c.rows).map(function (id) { return V.byId[id]; }).filter(function (m) { return m && (c.group == null || gIn(m.group || '', c.group)); }), !!c.web); }
    function awayCan(c, g) {
      if (!(repo() && token() && siteRepo()) || V.oneRepo || V.publishAll || ownGroup(g || '')) return false;
      if (!c.cut) return c.ids.some(function (id) { var m = V.byId[id]; return m && !m.binned && canCopy(m); });
      return tabSome(c);
    }
    function tabSome(c) { return clipIts(c).length > 0 || (c.group != null && !c.held.length && placesOn() && !!placesFid(c.group, c.web ? 'website' : 'github')); }   // something of a cut can go: a map, or a folder that is empty
    // The list's drag onto the other tab (atlas-app.html): what is dragged, rows of the tab in sight or folder g, held as
    // a cut is, null where none of it can go; dropped at into (as tabMove's, before: a row of the list), or with none, on
    // the tab itself, as by the menu. Resolves true once moved
    function tabHeld(rows, g) {
      if (!(repo() && token() && siteRepo()) || V.oneRepo || V.publishAll || tabsOff() || (g && ownGroup(g))) return null;
      var c = { cut: true, rows: rows, web: webTab() };
      if (g) { c.group = g; c.held = tabFolderRows(g).map(function (m) { return m.id; }); }
      return tabSome(c) ? c : null;
    }
    function tabDrop(c, into) {
      var b = into && into.before && c.group == null ? V.byId[into.before] : null;
      return tabMove(clipIts(c), c.web ? 'github' : 'website', c.group || '', into && { to: into.to, before: b ? (c.web ? b.id : webRowId(b)) : c.group != null ? into.before : null });
    }
    function pasteAway(c, g) {
      if (c.cut) return tabMove(clipIts(c), c.web ? 'github' : 'website', c.group != null ? c.group : '', { to: g, before: null }).then(function (yes) { if (yes && clip === c) clipSet(null); });   // answered no: still cut
      var ms = c.ids.map(function (id) { return V.byId[id]; }).filter(function (m) { return m && !m.binned && canCopy(m); }), name = function (m) { return ((m.group || '') === g ? 'Copy of ' : '') + mapName(m); };
      return (c.web ? Promise.resolve(true) : tabAsk(ms.map(function (m) { return { m: m }; }), '', true)).then(function (yes) {
        if (!yes) return;
        if (naming) naming(true);
        return listMade(function () {
          return ms.reduce(function (p, m) { return p.then(function () { return c.web ? copyOf(m, null, name(m), false, null, g) : webMade(m, function () { return textNow(m); }, name(m), g); }); }, Promise.resolve())
            .catch(function (e) { warn('No copy made (' + (e && e.message ? e.message : e) + ').'); });
        });
      });
    }
    function pasteCan(g) {
      if (!clip) return false;
      if (clipAway(clip)) return awayCan(clip, g);
      if (clip.group != null) return knownGroup(clip.group) && g !== clip.group && g !== gUp(clip.group) && groupCan(clip.group, g);
      if (webCut(clip)) return webCutRows(clip, g).length > 0;
      return clip.ids.some(function (id) { var m = V.byId[id]; return m && !m.binned && (!clip.cut || (m.group || '') !== g); });
    }
    function pasteItem(g) {   // Paste into group g, greyed when nothing can go there
      var n = !clip ? 0 : clip.group != null ? 1 : clip.cut && clipAway(clip) ? clipIts(clip).length || clip.ids.length : clip.ids.length;
      var name = !clip ? 'Paste' : clip.group != null ? 'Paste folder' : n > 1 ? 'Paste ' + n + ' maps' : 'Paste map';
      return [name, function () { pasteInto(g); }, !pasteCan(g), keyOf('V')];
    }
    function pasteInto(g) {
      var c = clip; g = g || '';
      if (!c || !pasteCan(g)) return;
      if (clipAway(c)) return pasteAway(c, g);
      if (c.group != null) { clipSet(null); return groupMove(c.group, g, firstInside(g)); }
      var ms = c.ids.map(function (id) { return V.byId[id]; }).filter(function (m) { return m && !m.binned; });
      if (c.cut) { clipSet(null); return cutTo(c, ms, g); }
      if (naming) naming(true);
      var rowOf = {}; c.ids.forEach(function (id, i) { rowOf[id] = V.byId[c.rows[i]]; });
      return listMade(function () {
        return ms.reduce(function (p, m) {
          var r = c.web && webTab() && rowOf[m.id];   // a copy taken in Website: on the website, as Make a copy there makes one
          if (r && (webOk(r) || webBare(r))) return p.then(function () { return webCopyOf(r, g); });
          return p.then(function () { return copyOf(m, null, ((m.group || '') === g ? 'Copy of ' : '') + mapName(m), false, null, g); });
        }, Promise.resolve()).catch(function (e) { warn('No copy made (' + (e && e.message ? e.message : e) + ').'); });
      });
    }
    // Make a copy on a folder's heading, as Finder's Duplicate: a new folder "<name> copy" ("<name> copy 2", ... where
    // that is taken) right after it beside it, the folders inside it made again in their order (with places.tsv, the empty
    // ones too) and a copy of every map in it in the same place there, under its own name (in Website as that tab's Make
    // a copy makes one: public, following its map, its GitHub row right under its original's). One step of the list's
    // undo: the copies into Deleted and the folders made gone, as Delete folder; redone, both back
    function folderCopyName(g) { var b = gJoin(gUp(g), gLeaf(g) + ' copy'), to = b; for (var k = 2; groupTaken(to); k++) to = b + ' ' + k; return to; }
    function folderCopyMaps(g, web) {   // the folder's maps in the tab, in the list's order, those that can be copied
      return V.listRows().filter(function (r) { return gIn(r[1], g); }).map(function (r) { return V.byId[r[0]]; })
        .filter(function (m) { if (!m || m.binned) return false; if (!web) return canCopy(m); var w = webOk(m) || webBare(m); return !!w && canCopy(w); });
    }
    function folderCopyCan(g) { var web = webTab(), sp = web ? 'website' : 'github'; return folderCopyMaps(g, web).length > 0 || (placesOn() && (!web || webOn()) && !!placesFid(g, sp)); }
    function folderCopy(g) {
      if (naming) naming(true);
      var web = webTab(), sp = web ? 'website' : 'github', to = folderCopyName(g), ms = folderCopyMaps(g, web);
      var into = function (p) { return to + p.slice(g.length); };
      if (placesOn() && (!web || webOn())) {   // the folders first, so the copy stands right after the original and keeps the empty ones
        var t = Places.tree(plc.rows, sp), subs = t.folders.filter(function (p) { return gIn(p, g) && p !== g; }), sib = t.folders.filter(function (p) { return gUp(p) === gUp(g); }), nx = sib[sib.indexOf(g) + 1] || null, acts = [];   // nx: the folder after it beside it in the file (an empty one too)
        var taken = placesTaken(), ids = {};
        [g].concat(subs).forEach(function (p) {
          var q = into(p), id = Places.folderId(taken); taken[id] = 1; ids[q] = id;
          acts.push({ do: 'put', kind: 'folder', id: id, space: sp, folder: q === to ? placesFid(gUp(g), sp) || '' : ids[gUp(q)], before: q === to ? (nx ? placesFid(nx, sp) : null) : null, name: gLeaf(q) });
        });
        placesDo(acts, 'Folder copied in the viewer: ' + to);
        V.refreshMine();
      } else if (!(repo() && token())) groupMade(to);   // kept in this browser: a folder of the reader's
      if (V.closed[to]) { delete V.closed[to]; V.saveClosed(); }
      var gone = null, run = function () {
        return ms.reduce(function (p, m) {
          return p.then(function () { return web ? webCopyOf(m, into(m.group || '')) : copyOf(m, null, mapName(m), false, null, into(m.group || '')); });
        }, Promise.resolve()).catch(function (e) { warn('Not every map copied (' + (e && e.message ? e.message : e) + ').'); });
      };
      var drop = function () {   // the folders made: gone as Delete folder takes them (dated while a copy in Deleted is in them)
        plWebAt = web; var a = placesGone(to, []); plWebAt = null;
        gone = a ? placesDo(a, 'Folder copy undone in the viewer: ' + to) : null;
        if (!placesOn()) groupGo(to);
      };
      var back = function () { if (gone) placesDo(gone, 'Folder copied in the viewer: ' + to); else if (!placesOn() && !(repo() && token())) groupMade(to); gone = null; };
      if (!ms.length) {   // an empty folder (places.tsv): the folders alone, one step
        listDid(function () { drop(); V.refreshMine(); return Promise.resolve(); }, function () { back(); V.refreshMine(); return Promise.resolve(); });
        return Promise.resolve();
      }
      var fwd = listMade(run), e = listPast[listPast.length - 1], u = e.undo, r = e.redo;
      e.undo = function () { return Promise.resolve(u()).then(function () { drop(); V.refreshMine(); }); };
      e.redo = function () { back(); return r(); };
      return fwd;
    }
    // a cut taken in the Website tab and pasted there, with the website's rows in places.tsv: the rows move, their working
    // maps stay where they are in GitHub (the two tabs arranged apart)
    function webCut(c) { return !!c && c.cut && c.web && webOn() && plWeb(); }
    function webCutRows(c, g) { return c.rows.map(function (id) { return V.byId[id]; }).filter(function (m) { return m && !m.binned && !m.priv && (m.group || '') !== (g || ''); }); }
    function cutTo(c, ms, g) {   // the maps ms of a cut c into group g, a Website row's working map then followed by its public version (goLive)
      if (webCut(c)) {
        var rs = webCutRows(c, g), f = rs.length && placesFolder(g || '', 'website'); if (!f) return;
        placesStep(f.acts.concat(rs.map(function (m) { return { do: 'put', kind: 'map', id: webRowId(m), space: 'website', folder: f.id, before: null, mapId: plMid(webRowId(m)) }; })), 'Moved on the website in the viewer: ' + rs.map(webRowId).join(', '));
        return Promise.resolve();
      }
      var go = ms.filter(function (m) { return movable(m) && (m.group || '') !== g; }), live = go.filter(function (m) { return c.live.indexOf(m.id) >= 0; });
      if (!go.length) return;
      return Promise.resolve(moveU(go.map(function (m) { return m.id; }), g, true)).then(function () { live.forEach(function (m) { goLive(V.byId[m.id] || m); }); });
    }
    // a Website row dragged into another group: as Cut and Paste there (webMoveCan: whether it can go)
    function webMoveCan(id, g) { var m = V.byId[id]; if (webOn()) return !!m && !m.binned && (m.group || "") !== (g || "") && !!(repo() && token()); var c = m && clipOf([m], true); return !!c && c.ids.some(function (x) { var w = V.byId[x]; return w && !w.binned && (w.group || '') !== (g || ''); }); }
    function webMove(id, g, before) {   // before: the list row it was dropped before, none: the folder's end
      var m = V.byId[id], b = before && before !== id ? V.byId[before] : null;
      if (webOn()) {   // places.tsv: its website row into the folder, before the row it was dropped on, else at its end; its working map stays where it is in GitHub
        var f = m && placesFolder(g || '', 'website'); if (!f) return;
        placesStep(f.acts.concat([{ do: 'put', kind: 'map', id: webRowId(m), space: 'website', folder: f.id, before: b && (b.group || '') === (g || '') ? webRowId(b) : null, mapId: plMid(webRowId(m)) }]), 'Map moved on the website in the viewer: ' + webRowId(m));
        return Promise.resolve();
      }
      var c = m && clipOf([m], true); if (!c || !webMoveCan(id, g)) return; return cutTo(c, c.ids.map(function (x) { return V.byId[x]; }).filter(Boolean), g || ''); }
    // the group a paste by Cmd+V goes into: the selected map's, else the map shown's
    function pasteHere() { var sel = V.picked(), m = V.byId[sel[0]] || (V.chosen && V.byId[V.chosen.id]); var w = m && !webTab() && webOk(m); return (w || m) ? ((w || m).group || '') : ''; }   // in Website a row's website folder
    // Make a copy, in the list's menu: a new map named Copy of <name> (as in Google Docs), in the same group right under
    // the original, opened at once (no name field: one command at a time, as Finder's Duplicate). Of a reader's own map, or of the site's
    // GraphML or CellDesigner map as it is now (the edits this page holds, else GitHub's version, else the site's);
    // with a token every copy goes to the site, as Add map does
    function canCopy(m) { return !!m && (m.mine ? !!mine[m.id] : !!graphmlOf(m)); }   // a reader's own map, or any site map drawn from its own file (its text read from the site, as textNow does)
    // Names as in Finder, the format being the extension the list shows: two maps may share a name unless they are in
    // the same group and of the same format. A name taken there is refused when typed (Rename map); a name the viewer
    // makes (Make a copy, New map, Add map from file), or a clash a move or a Restore brings, takes (1), (2), ... after it
    function fmtOf(m) { return ((m.downloads || [])[0] || {}).label || ''; }   // its own file's
    // a text that is not well-formed XML, in a reader's words with the line, else null (asked only of a file that failed)
    function xmlBroken(t) {
      if (typeof DOMParser === 'undefined' || !/^\s*(\ufeff)?</.test(t || '')) return null;
      var pe = new DOMParser().parseFromString(t, 'application/xml').getElementsByTagName('parsererror')[0];
      if (!pe) return null;
      var line = /line (\d+)/.exec(pe.textContent || '');
      return 'not well-formed XML' + (line ? ' (line ' + line[1] + ')' : '') + ': the file cannot be read';
    }
    function fmtOfText(t) { return isCd(t) ? 'CellDesigner' : (sbOwnKind(t) || { label: 'GraphML' }).label; }
    function extOfText(t) { return isCd(t) ? '.xml' : (sbOwnKind(t) || { ext: '.graphml' }).ext; }
    function extOf(fmt) { return { 'CellDesigner': '.xml', 'SBGN-ML': '.sbgn', 'SBML': '.sbml' }[fmt] || '.graphml'; }   // a format's name (fmtOf) to the ending a new file of it takes
    function mapName(m) { return m.mine ? m.title : m.topic || m.title; }
    // A map's name kept in its own file, so a map downloaded and added again is listed by the name it had here. SBGN-ML
    // has no element for it: the map's drawing extension (name), and Newt's mapName where the file has one; a
    // CellDesigner or SBML file (no SBGN-ML map in it): its model's name. GraphML has no place for it. Written by a
    // download (named), read by Add map from file, a drop and a folder's new file (mineAdd, addFiles)
    function xmlUn(v) { return String(v).replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'); }
    function xmlAt(v) { return String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
    function sbHead(t) {   // the SBGN-ML map's start tag and what comes before its first glyph or arc: [start, end, selfClosed] in t
      var m = /<(\w+:)?map\b[^>]*?(\/?)>/.exec(t);
      if (!m) return null;
      var a = m.index + m[0].length, rest = t.slice(a), e = rest.search(/<(\w+:)?(glyph|arc|arcgroup|bbox)\b|<\/(\w+:)?map>/);
      return [m.index, a, a + (e < 0 ? rest.length : e), !!m[2]];
    }
    function nameIn(t) {   // the map's name its file holds, '' for none
      t = String(t || '');
      var h = sbHead(t);
      if (!h) { var md = /<model\b[^>]*?\sname="([^"]*)"/.exec(t); return md ? xmlUn(md[1]).trim() : ''; }
      var seg = t.slice(h[1], h[2]), d = /<(\w+:)?drawing\b[^>]*?\sname="([^"]*)"/.exec(seg), nw = /<(\w+:)?mapName>([^<]*)<\/(\w+:)?mapName>/.exec(seg);
      if (d && xmlUn(d[2]).trim()) return xmlUn(d[2]).trim();
      var n = nw ? xmlUn(nw[2]).trim() : '';
      return /^Pathway #sbgn-network-container/.test(n) ? '' : n;   // Newt's own name of a map not named
    }
    function nameOut(t, name, stem) {   // t with the map's name written (where the file says another, or the name is not its file's)
      t = String(t || ''); name = String(name || '').trim();
      if (!name || nameIn(t) === name || (!nameIn(t) && name === stem)) return t;
      var at = xmlAt(name), h = sbHead(t), m;
      if (!h) {   // a model's file
        m = /<model\b[^>]*?(\/?)>/.exec(t);
        if (!m) return t;
        var tag = /\sname="[^"]*"/.test(m[0]) ? m[0].replace(/\sname="[^"]*"/, ' name="' + at + '"') : m[0].replace(/(\s*\/?>)$/, ' name="' + at + '"$1');
        return t.slice(0, m.index) + tag + t.slice(m.index + m[0].length);
      }
      var seg = t.slice(h[1], h[2]);
      seg = seg.replace(/(<(\w+:)?mapName>)[^<]*(<\/(\w+:)?mapName>)/, function (all, a, p, b) { return a + name.replace(/&/g, '&amp;').replace(/</g, '&lt;') + b; });   // Newt's too, so Newt shows it
      var d = /<(\w+:)?drawing\b[^>]*?(\/?)>/.exec(seg), x = /<(\w+:)?extension\s*>/.exec(seg);
      if (d) {
        var dt = /\sname="[^"]*"/.test(d[0]) ? d[0].replace(/\sname="[^"]*"/, ' name="' + at + '"') : d[0].replace(/(\s*\/?>)$/, ' name="' + at + '"$1');
        seg = seg.slice(0, d.index) + dt + seg.slice(d.index + d[0].length);
      } else {
        var el = '<drawing xmlns="https://viewer-source.github.io/ns/drawing" name="' + at + '"/>';
        if (x) seg = seg.slice(0, x.index + x[0].length) + el + seg.slice(x.index + x[0].length);
        else {
          var nt = /<\/(\w+:)?notes>/.exec(seg), pre = /<(\w+:)?map\b/.exec(t.slice(h[0]))[1] || '', ind = (/\n([ \t]*)<[^\/]/.exec(t.slice(h[1], h[2] + 40)) || [0, '    '])[1];
          var put = '\n' + ind + '<' + pre + 'extension>' + el + '</' + pre + 'extension>';
          if (h[3]) return t.slice(0, h[1] - 2) + '>' + put + '\n</' + pre + 'map>' + t.slice(h[1]);   // an empty map, self-closed
          seg = nt ? seg.slice(0, nt.index + nt[0].length) + put + seg.slice(nt.index + nt[0].length) : put + seg;
        }
      }
      return t.slice(0, h[1]) + seg + t.slice(h[2]);
    }
    function named(m, t, file) { return m ? nameOut(t, mapName(m), String(file || '').split('/').pop().replace(/\.(graphml|xml|sbgn|nwt|sbml)$/i, '')) : t; }   // a download of map m's file t: its name in it
    function bare(v) { return String(v || '').replace(/["\\]/g, '').trim(); }   // as a site page keeps a name
    function nameTaken(name, group, fmt, id, tab) {   // another map of this name (and tab, as the list shows them) and format in the group, Deleted left out
      var key = bare(name) + (tab ? ' (' + tab + ')' : ''), seen = {};
      var all = (V.maps || []).concat(mineShown().map(function (r) { return { id: mkey(r), mine: true, title: r.title, group: r.group || '', downloads: [{ label: fmtOfText(r.text) }] }; }));   // records not in the list yet
      return all.some(function (m) {
        if (seen[m.id]) return false; seen[m.id] = 1;
        return m.id !== id && !m.binned && !m.deleted && (m.group || '') === (group || '') && fmtOf(m) === fmt && sameName(bare(mapName(m)) + (m.tab ? ' (' + m.tab + ')' : ''), key);
      });
    }
    function freeTitle(t, group, fmt, also, id, tab) {   // t, else t (1), t (2), ... free in the group for that format (nor one of also)
      var f = t;
      for (var k = 1; nameTaken(f, group, fmt, id, tab) || (also || []).some(function (a) { return sameName(a, f); }); k++) f = t + ' (' + k + ')';
      return f;
    }
    function nameTo(m, v, local) {   // a map's name set: the reader's record (and its page, once on the site), a site map's page, or with local this browser's name of it
      var shown = mapName(m);
      if (!v || v === shown) return;
      if (m.mine) {
        var r = mine[m.id]; if (!r) return;
        r.title = v; minePut(r).catch(function (e) { failed("own.js nameTo", e); });
        if (r.site && !(r.pub && local)) {   // its page on the site too, the list's name over the site's until the build has it
          var sid = r.site, was0 = renamed[sid] ? renamed[sid].was : r.siteTitle || shown;
          renamed[sid] = { was: was0, to: v };
          var sent = (r.pub ? pubName(sid, v) : toSiteName(sid, shown, v)).catch(function (e) { delete renamed[sid]; warn(r.pub ? pubSay(e, shown + ' renamed in this browser only. Not on the website') : shown + ' renamed in this browser only. Not on GitHub (' + (e && e.message ? e.message : e) + ').'); });
        }
        if (V.current && V.current.id === m.id) {   // the map on screen, and the editor's own name of it
          document.getElementById('m2-title').textContent = v;
          if (map && map.id === m.id) map.title = v;
        }
        return sent;
      } else if (local) {
        renamed[m.id] = { was: renamed[m.id] ? renamed[m.id].was : (V.siteList || []).filter(function (x) { return x.id === m.id; }).map(function (x) { return x.topic; })[0] || shown, to: v, local: true };
        namedSave();
      } else {
        var was = renamed[m.id] ? renamed[m.id].was : shown;
        renamed[m.id] = { was: was, to: v };
        var pub = isPub(m);
        return (pub ? pubName(m.id, v) : toSiteName(m.id, shown, v)).catch(function (e) { delete renamed[m.id]; V.refreshMine(); warn(pub ? pubSay(e, shown + ' not renamed') : shown + ' not renamed (' + (e && e.message ? e.message : e) + ').'); });
      }
    }
    function freeFile(name) {   // a file name no map of the reader's has (-2, -3, ... before the extension)
      var files = Object.keys(mine).map(function (k) { return mine[k].file; }), ext = (name.match(/\.[^.]+$/) || [''])[0], base = name.slice(0, name.length - ext.length), f = name;
      for (var k = 2; files.indexOf(f) >= 0; k++) f = base + '-' + k + ext;
      return f;
    }
    // a map's text as it is now: the editor's own while it is edited (every move in), the reader's record, this browser's
    // draft, the text the viewer keeps, GitHub's version, else the site's file (also when GitHub cannot be read)
    function textNow(m) {
      if (on && site && site.id === m.id) return Promise.resolve(src());
      if (m.mine) return Promise.resolve(mine[m.id].text);
      var t = V.drafts[m.id] && V.drafts[m.id].text || heldText(m);
      if (t) return Promise.resolve(t);
      var p = ahead(m);
      if (!p) return Promise.reject(new Error('its file was not found'));
      return Promise.all([p.sitePub, p.gh.catch(function () { return null; })]).then(function (x) { return x[1] ? x[1].text : x[0]; });
    }
    // Back to the website's version (Website and GitHub, book/keeping.md): a website map's changes kept in this view (this
    // browser, the folder) let go, a copy of them made first and put into Deleted as '<name> (your changes)', so Restore
    // brings them back as a map of one's own; the map then shows as the website has it. Several (the list's Back to the
    // website's versions) one after another. Not with a token: GitHub keeps the owner's changes, drafts are not used
    function backable() {
      if (repo() && token()) return [];
      return V.maps.filter(function (m) { return !m.mine && !m.binned && V.drafts[m.id]; });   // every website map with changes, as the bar offers it: the copy is made from the kept text itself
    }
    // One step of the list's undo (as Restore example maps): undone, each map's kept changes and its folder file are back
    // and the copy made in Deleted goes; redo lets them go again (a new copy)
    function backToSite(ms) {
      var done = [], step = {}, fwd = backRun(ms, done);
      step.undo = function () { return fwd.then(function () { return backUndo(done); }); };
      step.redo = function () { var again = done.map(function (x) { return V.byId[x.id]; }); done = []; fwd = backRun(again, done); return fwd; };
      listDid(step.undo, step.redo, step);
      return fwd.then(function () { var k = listPast.indexOf(step); if (!done.length && k >= 0) listPast.splice(k, 1); });   // nothing let go: no step
    }
    function backUndo(done) {   // editing of one of them ends first, as backRun's does: the draft is put back under no editor
      var ed = V.grid.classList.contains('m2-editing') && V.chosen && done.some(function (x) { return x.id === V.chosen.id; }), st = document.getElementById('m2-ed-stop');
      if (ed && (!st || st.hidden)) { warn('Not undone while the map is being edited. Leave editing, then undo.'); return Promise.resolve(); }
      if (ed) st.click();
      return new Promise(function (res) { setTimeout(res, ed ? 300 : 0); }).then(function () {
        return Promise.all(done.map(function (x) {
          var c = V.byId[x.copy]; if (c) erase([c]);
          return draftPut(x.id, Object.assign({}, x.d)).then(function () { return folderMove(x.id, false); });
        }));
      }).catch(function (e) { warn('Back to the website\'s version not undone (' + (e && e.message ? e.message : e) + ').'); }).then(function () {
        V.refreshMine();
        var c = V.current && V.byId[V.current.id];
        if (c && done.some(function (x) { return x.id === c.id; }) && !V.grid.classList.contains('m2-editing')) V.put(c, true);   // shown with its changes again
      });
    }
    function backRun(ms, done) {   // done: { id, d (the kept changes let go), copy (the copy's id) } of each map let go
      ms = ms.filter(function (m) { return m && !m.mine && V.drafts[m.id]; });
      if (!ms.length) return Promise.resolve();
      var ed = V.grid.classList.contains('m2-editing') && V.chosen && ms.some(function (m) { return m.id === V.chosen.id; }), st = document.getElementById('m2-ed-stop');
      if (ed && (!st || st.hidden)) return Promise.resolve();   // editing that cannot end now: nothing let go under it
      // its last change kept in this browser first, while it is open (a move a moment ago), then editing ends
      return Promise.all(ms.map(function (m) { return keptFlush(m.id); })).then(function () {
        if (ed) st.click();
        return new Promise(function (res) { setTimeout(res, ed ? 300 : 0); });
      }).then(function () { return Promise.all(ms.map(function (m) { return keptFlush(m.id); })); }).then(function () {
        return ms.reduce(function (p, m) {
          return p.then(function () {
            var d = V.drafts[m.id]; if (!d || !d.text) return;
            return copyOf(m, function () { return d.text; }, mapName(m) + ' (your changes)', false)
              .then(function (r) { done.push({ id: m.id, d: d, copy: mkey(r) }); var c = V.byId[keyIn(r.id)]; return c ? bin(c, true) : null; })
              .then(function () { return folderMove(m.id, true); })   // the map's edited file in the folder to its Deleted too: the folder holds no changed file under the website map's name
              .then(function () { return unkeep(m.id); });
          }).catch(function (e) { warn(mapName(m) + ' not set back to the website\'s version (' + (e && e.message ? e.message : e) + ').'); });
        }, Promise.resolve());
      }).then(function () {
        V.refreshMine();
        var c = V.current && V.byId[V.current.id];
        if (c && ms.some(function (m) { return m.id === c.id; })) V.put(c, true);   // the map shown as the website has it
      });
    }
    function copyMap(id) {
      if (naming) naming(true);
      var m = V.byId[id]; if (!m || !canCopy(m)) return;
      var r0 = m.mine ? mine[id] : null;
      return copyOf(m, null, 'Copy of ' + (r0 ? r0.title : m.topic || m.title), true).catch(function (e) { warn('No copy made (' + (e && e.message ? e.message : e) + ').'); });
    }
    // a map of the reader's made from map m, right under it in its group, in every way maps are kept (GitHub with a token,
    // else this browser and the folder): its text, t() (no t: m's text now), named name (made free in the group); go (or
    // go() once made): shown once made, after made(record). Gives the new record. The format, the extension and the name
    // check follow the text, so a tool's text of another format (fromTool) lands as its own kind; a text the reader's
    // maps cannot take is refused as Add map refuses it
    function copyOf(m, t, name, go, made, into, web) {   // into: another group to make it in (Paste), at that group's end; web: its place is in Website (webCopyOf)
      var id = m.id, r0 = m.mine ? mine[id] : null, other = into != null && into !== (m.group || ''), group = other ? into : m.group || '', fmt = fmtOf(m), title = freeTitle(name, group, fmt), next = other ? null : after(id);   // next: read before the copy is in the list
      var slug = function (v) { return v.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'map'; };   // a name of no letters a to z (another script, signs): never an empty file name
      var ext = r0 ? (r0.file.match(/\.[^.]+$/) || ['.xml'])[0] : extOf(fmt);
      var file = freeFile(slug(title) + ext);
      var gh = !!(repo() && token());
      return mineIn.then(function () { return t ? t() : textNow(m); }).then(function (t) {
        if (fmtOfText(t) !== fmt) { title = freeTitle(name, group, fmtOfText(t)); ext = extOfText(t); file = freeFile(slug(title) + ext); }
        if (gh) { ext = siteExt(t); if (!ext) throw new Error(siteWhy(t)); }
        var made = r0 && t === r0.text ? Promise.resolve({ svg: r0.svg, width: r0.width, height: r0.height }) : drawText(t);
        return made.then(function (d) {
          var r = { id: newId(), title: title, file: file, text: t, svg: d.svg, width: d.width, height: d.height, at: Date.now(), src: textHash(t), hidden: false, group: group };
          if (!gh) return minePut(r).then(function () { toFolder(r.id, r.file, r.text); return r; });
          return toSite(title, ext, t, group, siteOrder(group), other ? null : m.mine ? (r0 && r0.site) || null : id, web).then(function (s) { return minePut(onSite(r, s, title)).then(function () { return r; }); });   // a copy under its original in places.tsv
        });
      }).then(function (r) {
        put(mkey(r), group, next);
        if (made) made(r);
        if (typeof go === 'function' ? go() : go) V.go(mkey(r)); else V.refreshMine();
        return r;
      });
    }
    // The save clash in this browser or the folder (a map changed by another tab of the site since this page opened it;
    // on GitHub the versions are joined instead, core.js joinOpen): never written over. The reader's version, its text t(),
    // is kept as a map of their own right under it, named '<name> (your version)', and editing goes on there; no merge.
    // Gives the copy's title
    function keepBeside(id, t, said) {   // said(title, id, name): the copy made (its name and list id; the map's name), before it is opened
      id = keyIn(id); var m = V.byId[id]; if (!m) return Promise.reject(new Error('the map is no longer in the list'));   // a file name or record id kept from before (an outbox record): its key
      if (!canCopy(m)) return Promise.reject(new Error('a map of this kind cannot be copied'));
      var r0 = m.mine ? mine[id] : null, was = r0 ? r0.title : m.topic || m.title;
      var still = function () { return on && site && site.id === id; };   // still being edited once the copy is made: editing goes on there
      return copyOf(m, t, was + ' (your version)', still, function (r) {
        var now = t();   // moves made on the map while the copy was drawn and sent: the copy takes them
        if (now !== r.text) { r.text = now; mine[r.id] = r; minePut(r).catch(function (e) { failed("own.js keepBeside", e); }); if (!(repo() && token())) toFolder(r.id, r.file, now); }
        said(r.title, r.id, was);
      });
    }
    // A clash on GitHub joined by element (core.js otherKept): the version that lost where both changed the same item,
    // text, kept silently as a map of the reader's right under the map, '<name> (other version)', not opened. Gives its title
    function keepOther(id, text) {
      id = keyIn(id); var m = V.byId[id]; if (!m) return Promise.reject(new Error('the map is no longer in the list'));   // a file name or record id kept from before (an outbox record): its key
      if (!canCopy(m)) return Promise.reject(new Error('a map of this kind cannot be copied'));
      var r0 = m.mine ? mine[id] : null, was = r0 ? r0.title : m.topic || m.title;
      return copyOf(m, function () { return text; }, was + ' (other version)', false).then(function (r) { return r.title; });
    }
    // A tool's text as a new map of the reader's, right under its source (map id) in its group, opened, in every way maps
    // are kept (copyOf), one step of the list's undo (into Deleted, as a copy). name: the tool's, else '<source> (label)'
    // given by the caller. Gives { id, name }; a text the reader's maps cannot take is refused, nothing added
    function fromTool(id, text, name) {
      id = keyIn(id); var m = V.byId[id]; if (!m) return Promise.reject(new Error('the map is no longer in the list'));   // a file name or record id kept from before (an outbox record): its key
      if (m.binned) return Promise.reject(new Error('the map is in Deleted'));   // its group may be gone and its place is Deleted's: restored first
      if (naming) naming(true);
      var t = String(text == null ? '' : text), out = null, err = null;
      name = String(name == null ? '' : name).replace(/\s+/g, ' ').trim() || 'Unnamed map';   // a tool's name taken as text, as a typed name
      var go = function () {
        return listMade(function () { return copyOf(m, function () { return t; }, name, true, function (r) { out = r; }).catch(function (e) { err = e; }); })
          .then(function () { if (err) throw err; return { id: out.id, name: out.title }; });
      };
      var p = (toolLast || Promise.resolve()).then(go, go);   // one at a time: two at once would take the same free name and file, and one undo step would claim both maps
      toolLast = p.catch(function (e) { failed("own.js fromTool", e); });
      return p;
    }
    var toolLast;   // the last map a tool asked for, made or refused
    // what is kept in this browser now for a map edited without GitHub: its draft, or the reader's record (null: none),
    // read afresh, as another tab of the site may have written it since this page opened the map
    // A clash found: this page's copy of the record taken from what was read, so opening the map again shows the newer version
    function keptNow(s) {
      return V.draftDo('readonly', function (st) { return st.get(s.mine ? rid(s.id) : !V.draftKey ? s.id : V.draftKey(s.id)); }, s.mine ? 'mine' : 'maps').then(function (r) {   // a draft under its map's ID (draftKey), a map of this browser under its own id
        var k = r ? r.text : null;
        if (k !== s.known) { if (s.mine) { if (r) mine[s.id] = r; } else if (r) V.drafts[s.id] = r; else if (V.drafts[s.id]) { delete V.drafts[s.id]; V.draftIds(); } }
        return k;
      });
    }
    function moveAt(id, g, k, top) {   // a map's order: after the group's last, k after it; top: n maps before its first
      if (ghWebList().indexOf(g) >= 0 && !(V.siteList || []).some(function (s) { return s.group === g && s.id !== id; })) return webLast() + 1 + (k | 0);   // into a Website folder still empty: after the website's last, so the folder stays at the bottom where it was made
      return top ? siteFirst(g) - top + (k | 0) : siteOrder(g) + (k | 0);
    }
    function webLast() { return (V.listRows ? V.listRows() : []).reduce(function (a, r) { var m = V.byId[r[0]]; return m ? Math.max(a, V.webOrderOf(m)) : a; }, siteOrder('') - 1); }   // the website's highest number (its rows and the site's maps)
    function siteFirst(group) { var os = (V.siteList || []).filter(function (s) { return s.group === group; }).map(function (s) { return s.order || 0; }); return os.length ? Math.min.apply(null, os) : 1; }   // the group's first on the site
    function siteOrder(group) { return (V.siteList || []).reduce(function (a, s) { return (!group || s.group === group) ? Math.max(a, s.order || 0) : a; }, 0) + 1; }   // after the group's last on the site
    function after(id) {   // the map after id in its group, so a copy lands right under the original
      var ms = V.maps, i = ms.findIndex(function (x) { return x.id === id; });
      return i >= 0 && ms[i + 1] && (ms[i + 1].group || '') === (ms[i].group || '') ? ms[i + 1].id : null;
    }
    function __run10() {   // run at start, in order (__start)
    try { localStorage.removeItem('atlas-examples'); } catch (e) { failed("own.js __run10", e); }
    }   // the choice of hiding example maps, removed: the maps shown again
    function letGo(url) {   // an old version's address let go once nothing on the page uses it (a link or picture shown, the map on screen)
      setTimeout(function () {
        var used = (V.current && (V.current.image === url || (V.current.downloads || []).some(function (d) { return d.url === url; }))) ||
          Array.prototype.some.call(document.querySelectorAll('a[href], img[src]'), function (e) { return e.getAttribute('href') === url || e.getAttribute('src') === url; });
        if (used) letGo(url); else URL.revokeObjectURL(url);
      }, 10000);
    }
    // A reader's map has no click data from a build (atlas-data/<id>.json): view mode's menu (Show annotation, Copy name,
    // Find in all maps) reads its molecules from its own drawing (drawText: the data-n groups and the role classes, as
    // the three formats draw them): each group's kind by its shape's class, its name by its largest named text, its box
    // measured where the drawing places it, as on a site map. The role names (c-, t-, hl) are the renderers' (yrender.js
    // role, cdrender.js ROLE, their masters): read here only, kept in step with them. Compartments and processes left out, as
    // the build's data leaves them; no annotations, the file has none the viewer reads
    function clickOf(svg) {   // a promise of the nodes, read 400 groups at a time so a large map never holds the page
      var KIND = { protein: 'Macromolecule', metabolite: 'SimpleChemical', gene: 'NucleicAcidFeature', complex: 'Complex', white: '' };
      var box = document.createElement('div'), out = [], k = 0;
      box.style.cssText = 'position:absolute;left:-100000px;top:0;width:10px;height:10px;overflow:hidden;visibility:hidden';
      box.innerHTML = String(svg || '').replace(/^\s*<\?xml[^>]*>\s*/, '');
      document.body.appendChild(box);
      var gs = Array.prototype.slice.call(box.querySelectorAll('svg g[data-n]'));
      var own = function (g, sel) { return Array.prototype.filter.call(g.querySelectorAll(sel), function (x) { return x.closest('g[data-n]') === g; }); };
      var size = function (t) { return parseFloat(t.getAttribute('font-size')) || 0; };
      function one(g) {
        var sh = own(g, '[class^="c-"], [class*=" c-"]')[0], rm = sh && /(?:^| )c-(?:hl)?([A-Za-z]+)/.exec(sh.getAttribute('class')), role = rm && rm[1].toLowerCase();   // c-hlProtein: a highlighted protein
        if (!role || !(role in KIND)) return;
        // its name: its own texts of a role (t-page: a name drawn outside its shape), not its icons' (t-white on a coloured node), the largest
        var ts = own(g, 'text').filter(function (t) { var c = t.getAttribute('class') || ''; return /(?:^| )t-/.test(c) && (role === 'white' || !/(?:^| )t-white\b/.test(c)); });
        var big = Math.max.apply(null, ts.map(size).concat(0)), label = '';
        ts.filter(function (t) { return size(t) === big; }).forEach(function (t) { var x = t.textContent.trim(); if (x) label += !label ? x : /-$/.test(label) ? x : ' ' + x; });   // a wrapped name: IL-1 stays IL-1
        if (!label || (role === 'white' && /^(AND|OR|NOT|\u2261|\u03c4)$/.test(label))) return;   // a logic gate, an equivalence, a delay: no molecule
        var b = g.getBBox(), m = g.getCTM(); if (!m || !b.width) return;
        var xs = [], ys = [];
        [[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]].forEach(function (c) { xs.push(m.a * c[0] + m.c * c[1] + m.e); ys.push(m.b * c[0] + m.d * c[1] + m.f); });
        var x0 = Math.min.apply(null, xs), y0 = Math.min.apply(null, ys);
        var rec = { label: label, 'class': KIND[role], box: [x0, y0, Math.max.apply(null, xs) - x0, Math.max.apply(null, ys) - y0], props: [] };
        if (g.getAttribute('data-k')) rec.kind = g.getAttribute('data-k');   // CellDesigner's own kind (cdrender kindMark): the heading names it
        out.push(rec);
      }
      return new Promise(function (res, rej) {
        (function step() {
          try { for (var end = Math.min(gs.length, k + 400); k < end; k++) one(gs[k]); }
          catch (e) { box.remove(); rej(e); return; }
          if (k < gs.length) setTimeout(step, 0); else { box.remove(); res(out); }
        })();
      });
    }
    function mineEntry(r) {
      var u = mineURLs[r.id];
      if (!u || u.at !== r.at) {   // new addresses for a new version, the old ones let go
        if (u) { letGo(u.svg); letGo(u.text); }
        u = mineURLs[r.id] = { at: r.at, svg: URL.createObjectURL(new Blob([r.svg], { type: 'image/svg+xml' })), text: URL.createObjectURL(new Blob([r.text], { type: 'application/xml' })) };
      }
      var fmt = fmtOfText(r.text), cdm = fmt === 'CellDesigner';
      var e = { id: r.id, stem: r.id, title: r.title, group: knownGroup(r.group) ? r.group : '', topic: r.id, mine: true, file: r.file, width: r.width, height: r.height, scale: 1, v: String(r.at),
        image: u.svg, colours: true, legend: cdm ? 'celldesigner' : 'sbgn', downloads: [{ label: fmt, url: u.text }] };
      // scale 1: its picture is the editor's drawing, one unit a pixel (the viewer's default 1.5 is the build's pictures), so it
      // opens at the size the editor draws it and is fitted on the size it keeps
      // colours: its picture drawn with the role classes (drawText, core.js), so Settings' Map colours (File, Default) apply
      if (sbOwnKind(r.text)) sbOwnEntry(e, function () { return r.text; }, r.file);   // edited as a site's SBGN-ML map, from the GraphML sbOwn makes of its text (sbgn.js); SBML too, its layout alone
      e.clickOwn = function () { if (!u.nodes) u.nodes = new Promise(function (res) { setTimeout(res, 200); }).then(function () { return clickOf(r.svg); }).catch(function (err) { u.nodes = null; throw err; }); return u.nodes; };   // no build's click data: its molecules read from its drawing once per version, after the map is shown, in steps (Recon 2's 9,000: about 1 s in all)
      if (r.mapId) e.mapId = r.mapId;   // its ID, its address (#<ID>): given in this browser (mineId), or on GitHub as it was sent (toSiteMany), before the list reads its page
      if (r.pub) { e.tag = 'public'; e.published = true; }   // a map of published/ written again, on its way to the site (Unpublish undone)
      return e;
    }
    // with a token a map added goes to the site (toSite): until the site's build has it, it is shown from this
    // browser as a reader's map with `site` (its id there), dropped once the site lists that id built from its last save
    // (withMine; arrived: the old id to the site's, so the map shown follows). atlas-hidden-maps: the site's maps an older
    // version's Remove map hid in this browser only; read until they are moved into Deleted (binMigrate)
    var HIDDEN_KEY;
    function __run11() {   // run at start, in order (__start)
    HIDDEN_KEY = 'atlas-hidden-maps';
    RK.when(function () { var a = siteHidden(); if (a.length && JSON.stringify(a.map(RK.key)) !== localStorage.getItem(HIDDEN_KEY)) hiddenSet(a); });   // under the IDs once the list is in
    }
    function hiddenSet(ids) { try { if (ids.length) localStorage.setItem(HIDDEN_KEY, JSON.stringify(ids.map(RK.key))); else localStorage.removeItem(HIDDEN_KEY); } catch (e) { failed("own.js hiddenSet", e); } }   // each under its map's ID
    function siteHidden() { try { var a = JSON.parse(localStorage.getItem(HIDDEN_KEY) || '[]'); return Array.isArray(a) ? a.map(RK.id).filter(function (x, i, b) { return b.indexOf(x) === i; }) : []; } catch (e) { return []; } }
    // A map on its way to the site stays the reader's until the build is of its last save (the entry's src, the file's
    // blob sha) and nothing of it waits: not while it is edited, not with moves GitHub does not have yet (then
    // the site's entry is left out meanwhile); an hour on, the build is taken as it is
    function withMine(list) {
      var ids = {}, held = {}, stems = {}; list.forEach(function (m) { ids[m.id] = m; if (!m.mine && !(stemOf(m) in stems)) stems[stemOf(m)] = m; });   // stems: the site's maps by the name their files have (a twin's GraphML map, a sent map's r.site)
      Object.keys(mine).forEach(function (k) {
        var r = mine[k], s = r.site && stems[r.site];
        if (!s) return;
        var waits = (on && site && rid(site.id) === k) || (r.saved != null && r.text !== r.saved);
        if (waits || (r.sha && s.src && s.src !== r.sha && Date.now() - r.at < 3600000)) { held[s.id] = 1; return; }
        var k1 = keyIn(k); if (k1 !== s.id) { V.arrived[k1] = s.id; V.orderSwap(k1, s.id); } delete mine[k];   // r.site the stem its files have, s.id its key in the list; k1 the record's key there, its ID (the site's map's too) where it is its own
        delete mineURLs[k]; mineFlag();
        V.draftDo('readwrite', function (st) { return st.delete(k); }, 'mine').catch(function (e) { failed("own.js withMine", e); });
        var shownK = function () { var h = location.hash.slice(1); return h === k || (!!r.mapId && h === r.mapId); };   // its address: its list id, or its ID
        if (shownK()) setTimeout(function () { if (shownK() && V.byId[s.id]) V.go(s.id); }, 0);   // shown: the site's map in its place
      });
      list = siteNamed(list.filter(function (m) { return !held[m.id]; }));
      var moved = movedSites(), hid = siteHidden(), gh = !!(repo() && token()), pend = binPending(), n0 = Object.keys(pend).length, binned = [], pd = placesDeleted();
      list = list.filter(function (m) {
        if (moved[stemOf(m)] || moved[m.id]) return false;   // copied to the folder and not back yet: its copy stands in its place (moveOut, moveBack; from.site its file name, or its key in a copy made while the copies wrote that)
        if (hiddenGone[m.id]) return false;   // deleted forever here, the build not run since
        var tb = twinBase(m), tp = tb && (stems[tb + '-graphml'] || stems[tb]), ms = stemOf(m), ts = tp && stemOf(tp), d = pd && ms in pd ? pd[ms] : pd && tp && ts in pd ? pd[ts]   // places.tsv's deleted column, the map's own row (a twin's is marked with its GraphML map's), else its GraphML map's
          : tp && m.deleted && m.deleted === tp.deleted ? binState(tp, pend) : (tp && binState(tp, pend)) || binState(m, pend);   // a twin in Deleted with its GraphML map (the build gives it the same date), or on its own
        if (d === 'forever') return false;   // deleted forever, the build not run since
        if (!d && (!gh || hid.indexOf(m.id) < 0)) return true;   // an older version's hiding: without a token no longer hides (a map is kept or deleted), with one it is in Deleted until moved there (binMigrate)
        if (gh) binned.push(keepCopy(m, { binned: d ? Date.parse(d) || Date.now() : Date.now() }));   // deleted: seen in Deleted with a token, else not at all
        return false;
      });
      if (Object.keys(pend).length !== n0) binPendingSet(pend);   // entries the build has now let go
      var taken = {}; list.concat(binned).forEach(function (m) { taken[m.id] = m; });   // a key another entry has: the record id (mkey)
      var keyed = function (r) { var e = mineEntry(r), k = mkey(r, taken); if (k !== e.id) e.id = k; taken[k] = e; recOfKey[k] = r.id; return e; };
      var own = mineShown().sort(function (a, b) { return a.title.localeCompare(b.title); }).map(keyed);
      Object.keys(mine).forEach(function (k) { var r = mine[k]; if (r.hidden && !r.gone) binned.push(Object.assign(keyed(r), { binned: r.deleted || r.at })); });
      return own.concat(list, binned);
    }
    // Example maps: the site's maps whose pages say example: true (and the SBGN-ML twins of those in the group GraphML);
    // every other map is the reader's, whoever or whatever made it. They are never hidden (a map is kept or
    // deleted, as in Finder; hiding them was removed). Restore example maps puts them back as the
    // site's backup keeps them: the data repository's examples/, the same paths as in maps/. With a token one commit
    // copies it over maps/ (an example deleted, even forever, comes back) and drops their edited SBGN-ML copies
    // (maps/sbgn-ml/<name>-sbgn.sbgn), so the build writes those again from the GraphML maps; in this browser, with or
    // without a token, their drafts, Deleted marks, moves to other groups and names given meanwhile are let go
    var exBackup;
    function __run12() {   // run at start, in order (__start)
    exBackup = null;
    }   // with a token: whether the data repository has examples/, asked once
    function backupKnown() {
      if (exBackup !== null || !(repo() && token())) return;
      exBackup = false;
      api('/contents/examples?ref=main').then(function (r) { exBackup = r.ok; }, function () { exBackup = null; });
    }
    function exampleIds() { return (V.siteList || []).filter(function (m) { return m.example; }).map(function (m) { return m.id; }); }
    function canRestoreExamples() {
      if (V.grid.classList.contains('m2-editing') && V.chosen && V.chosen.example) return false;   // its moves would be saved over the restored file (while editing, current is the editor's own)
      backupKnown();
      return exampleIds().length > 0 || (exBackup === true && !!(repo() && token()));
    }
    function restoreExamples() {
      var gh = !!(repo() && token());   // nothing asked: the examples' earlier versions stay in the data repository's history
      // shown restored at once; with a token GitHub's commit follows, and if it fails the list goes back as it was.
      // One step of the list's undo: the list and this browser's kept edits of the examples put back, with a token also
      // the files the restore changed on GitHub (examplesBack); redo restores again
      var ids = exampleIds(), was = null, done = null, step = {};
      var fwd = run();
      function run() {
        was = examplesWas(ids);
        examplesHere(ids, gh);
        if (!gh) return Promise.resolve();
        return examplesToSite().then(function (r) {
          done = r;
          examplesHere(r.ids.map(keyIn).filter(function (id) { return ids.indexOf(id) < 0; }), gh);   // file names given back: their keys   // deleted forever before (or with no page of their own): shown once the build has them
        }).catch(function (e) {
          examplesPut(was);
          var k = listPast.indexOf(step); if (k >= 0) listPast.splice(k, 1);   // nothing restored: no step left to undo
          warn('Example maps not restored (' + (e && e.message ? e.message : e) + ').');
        });
      }
      step.undo = function () {
        return fwd.then(function () {
          if (!gh || !done) { examplesPut(was); return; }
          return examplesBack(done).then(function (kept) {
            examplesPut(was);
            if (kept.length) warn('Restore undone, except for maps changed since: ' + kept.join(', ') + '.');
          }, function (e) { warn('Restore not undone (' + (e && e.message ? e.message : e) + '). Your earlier edits are in the map\'s history on GitHub.'); });
        });
      };
      step.redo = function () { done = null; fwd = run(); return fwd; };
      listDid(step.undo, step.redo, step);
    }
    function examplesAll(ids) { return ids.concat(ids.map(stemOf).filter(function (s) { return /-graphml$/.test(s); }).map(function (s) { return keyIn(twinOf(s)); })); }   // with their SBGN-ML twins, by their keys
    function examplesWas(ids) {   // what a restore lets go: the list's records of these examples and this browser's kept edits
      var was = { ids: ids, at: Date.now(), pend: binPending(), hidden: siteHidden(), moved: {}, renamed: {}, gone: {}, drafts: {}, pd: placesDeleted() };   // pd: places.tsv's deleted column
      examplesAll(ids).forEach(function (id) { was.moved[id] = V.movedOf(id); was.renamed[id] = renamed[id]; was.gone[id] = hiddenGone[id]; if (V.drafts[id]) was.drafts[id] = V.drafts[id]; });
      return was;
    }
    function examplesPut(was) {   // the list and the kept edits as they were before a restore
      binPendingSet(was.pend); hiddenSet(was.hidden);
      var pd = placesDeleted();   // the examples' rows as they were (a restore refused, or undone)
      if (pd && was.pd) Object.keys(was.moved).forEach(function (id) { if (id in was.pd && was.pd[id] && pd[id] !== was.pd[id]) placesMark(id, was.pd[id]); });
      Object.keys(was.moved).forEach(function (id) {
        V.setMoved(id, was.moved[id]);
        if (was.renamed[id]) renamed[id] = was.renamed[id]; else delete renamed[id];
        if (was.gone[id]) hiddenGone[id] = was.gone[id]; else delete hiddenGone[id];
      });
      namedSave();
      Object.keys(was.drafts).forEach(function (id) { if (!(V.drafts[id] && (V.drafts[id].at || 0) > was.at)) draftPut(id, Object.assign({}, was.drafts[id])).catch(function (e) { failed("own.js examplesPut", e); }); });   // an edit made after the restore kept
      var m = V.current && V.byId[V.current.id];
      if (m && was.drafts[m.id] && !V.grid.classList.contains('m2-editing')) V.put(m, true);   // shown: with its kept edits again
      V.refreshMine();
    }
    // a restore's commit undone: each path it changed under maps/ put back as it was before (null: one it added goes), in
    // one commit on main, three tries; only a path still as the restore left it (done.after): one changed since (an edit
    // saved after the restore, another tab's delete) is kept, and its map named (the promise's value)
    function examplesBack(done) {
      var tries = 0;
      var go = function () {
        return api('/git/ref/heads/main').then(ghJson).then(function (ref) {
          return api('/git/commits/' + ref.object.sha).then(ghJson).then(function (c) {
            return api('/git/trees/' + c.tree.sha).then(ghJson).then(function (root) {
              var m = root.tree.filter(function (f) { return f.path === 'maps' && f.type === 'tree'; })[0];
              return m ? api('/git/trees/' + m.sha + '?recursive=1').then(ghJson) : { tree: [] };
            }).then(function (x) {
              if (x.truncated) throw new Error('too many maps to read at once');
              var now = {}; x.tree.forEach(function (f) { if (f.type === 'blob') now[filePath('maps', f.path)] = f.sha; });
              var kept = [], tree = [];
              Object.keys(done.before).forEach(function (p) {
                if ((now[p] || null) === (done.after[p] || null)) { if (done.before[p] || now[p]) tree.push({ path: p, mode: '100644', type: 'blob', sha: done.before[p] }); }
                else kept.push(p.replace(/^maps\//, '').replace(/\.[^./]+$/, '').replace(/^(extra|sbgn-ml|colours)\//, '').split('/')[0]);
              });
              kept = kept.filter(function (k, i) { return kept.indexOf(k) === i; });
              if (!tree.length) return kept;
              return ghPost('/git/trees', { base_tree: c.tree.sha, tree: tree })
                .then(function (t) { return ghPost('/git/commits', { message: 'Example maps restored in the viewer: undone', tree: t.sha, parents: [ref.object.sha] }); })
                .then(function (n) { return ghPost('/git/refs/heads/main', { sha: n.sha }, 'PATCH'); })
                .then(function () { shared.ghDir = null; return kept; });
            });
          });
        }).catch(function (e) { if (e.status === 422 && ++tries < 3) return go(); throw e; });
      };
      return go();
    }
    function examplesHere(ids, gh) {   // this browser's changes to these examples (and their SBGN-ML twins) let go, the list drawn again
      var all = examplesAll(ids);
      var pend = binPending(), deleted = {};
      (V.siteList || []).forEach(function (m) { deleted[m.id] = m.deleted; });
      all.forEach(function (id) {
        if (gh && deleted[id]) pend[id] = ['', Date.now()]; else delete pend[id];   // in Deleted on the build still: out of it until the build has the restore
        unkeep(id).catch(function (e) { failed("own.js examplesHere", e); }); delete hiddenGone[id]; delete renamed[id]; V.setMoved(id, null);
      });
      namedSave();
      binPendingSet(pend);
      var pd = gh && placesDeleted();   // places.tsv's deleted column: the examples restored out of it, as the commit put their files back
      if (pd) all.forEach(function (id) { if (pd[id]) placesMark(id, ''); });
      if (V.kept && all.indexOf(V.kept.id) >= 0) V.dropKept();
      var m = V.current && V.byId[V.current.id];
      if (m && all.indexOf(m.id) >= 0 && !V.grid.classList.contains('m2-editing')) V.put(m, true);   // shown: as the site has it
      hiddenSet(siteHidden().filter(function (id) { return all.indexOf(id) < 0; }));   // an older version's hiding
      V.refreshMine();
    }
    // examples/ over maps/ in one commit on main, three tries; the ids restored. An example the reader has made their own
    // (its page no longer says example: true: its group renamed, or the map moved to another group) is kept: its files
    // (maps/<id>.*, maps/extra/<id>/, its edited SBGN-ML twin, its Original record) go to a new id first, <name>-2-<format>,
    // and the example comes back beside it in its own group. One whose page still says example: true is renewed
    function examplesToSite() {
      var tries = 0, post = ghPost;
      var go = function () {
        return api('/git/ref/heads/main').then(ghJson).then(function (ref) {
          return api('/git/commits/' + ref.object.sha).then(ghJson).then(function (c) {
            return api('/git/trees/' + c.tree.sha).then(ghJson).then(function (root) {
              var at = function (n) { return root.tree.filter(function (f) { return f.path === n && f.type === 'tree'; })[0]; };
              if (!at('examples')) throw new Error('this site has no example maps to restore');
              return Promise.all([api('/git/trees/' + at('examples').sha + '?recursive=1').then(ghJson),
                at('maps') ? api('/git/trees/' + at('maps').sha + '?recursive=1').then(ghJson) : { tree: [] }]);
            }).then(function (x) {
              if (x[0].truncated || x[1].truncated) throw new Error('too many maps to read at once');
              var blobs = x[0].tree.filter(function (f) { return f.type === 'blob' && /^maps\//.test(f.path); });
              var ids = blobs.filter(function (f) { return /^maps\/[^/]+\.md$/.test(f.path); }).map(function (f) { return f.path.slice(5, -3); });
              if (!ids.length) throw new Error('the example set is empty');
              var now = x[1].tree.filter(function (f) { return f.type === 'blob'; }), shaOf = {};   // paths under maps/
              now.forEach(function (f) { shaOf[f.path] = f.sha; });
              var saved = {}; blobs.forEach(function (f) { saved[f.path.slice(5)] = f.sha; });
              var changed = ids.filter(function (id) { return shaOf[id + '.md'] && shaOf[id + '.md'] !== saved[id + '.md']; });
              return Promise.all(changed.map(function (id) {   // a changed page: still an example, or the reader's now
                return api('/git/blobs/' + shaOf[id + '.md']).then(ghJson).then(function (b) {
                  var md = textOf(b.content);
                  return /^example:[ \t]*"?true"?[ \t]*\r?$/m.test(md) ? null : id;
                });
              })).then(function (taken) {
                taken = taken.filter(Boolean);
                var tree = [], twin = function (id) { return 'sbgn-ml/' + twinOf(id) + '.sbgn'; };
                var put = function (path, sha) { tree.push({ path: filePath('maps', path), mode: '100644', type: 'blob', sha: sha }); };
                taken.forEach(function (id) {
                  var used = function (n) { return now.some(function (f) { return f.path.indexOf(n + '.') === 0 || f.path.indexOf('extra/' + n + '/') === 0 || f.path === twin(n) || f.path === 'colours/' + n + '.json' || f.path === 'colours/' + twinOf(n) + '.json' || f.path.indexOf(twinOf(n) + '.') === 0; }); };
                  var k = 2, nid; do { nid = id.replace(/(-graphml|-celldesigner)?$/, '-' + k++ + '$1'); } while (used(nid));
                  now.forEach(function (f) {
                    var to = f.path.indexOf(id + '.') === 0 ? nid + f.path.slice(id.length)
                      : f.path.indexOf('extra/' + id + '/') === 0 ? 'extra/' + nid + '/' + f.path.slice(id.length + 7).split(id).join(nid)
                      : f.path === twin(id) ? twin(nid) : f.path === 'colours/' + id + '.json' ? 'colours/' + nid + '.json'
                      : f.path === 'colours/' + twinOf(id) + '.json' && /-graphml$/.test(id) ? 'colours/' + twinOf(nid) + '.json' : null;
                    if (!to) return;
                    put(to, f.sha);
                    if (!saved[f.path]) put(f.path, null);   // what the backup does not hold again goes with it
                  });
                });
                blobs.forEach(function (f) { put(f.path.slice(5), f.sha); });
                ids.forEach(function (id) { if (shaOf[twin(id)] && taken.indexOf(id) < 0 && !saved[twin(id)]) put(twin(id), null); });   // a renewed example's edited twin goes where examples/ holds none; else the backup's twin is put back above
                // maps with no page of their own deleted (maps/deleted.json): the examples' twins and the external examples back
                var back = [], binRead = shaOf['deleted.json'] ? api('/git/blobs/' + shaOf['deleted.json']).then(ghJson) : Promise.resolve(null);
                return binRead.then(function (b) {
                  if (!b) return;
                  var o = binFileRead(b), twins = ids.map(twinOf);   // a taken example comes back too, at its own id, with its twin
                  Object.keys(o).forEach(function (id) { if (/^external-/.test(id) || twins.indexOf(id) >= 0) { delete o[id]; back.push(id); } });
                  if (back.length) tree.push({ path: BIN_FILE, mode: '100644', type: 'blob', content: binFileText(o) });
                }).then(function () { return post('/git/trees', { base_tree: c.tree.sha, tree: tree }); })
                  .then(function (t) { return post('/git/commits', { message: 'Example maps restored in the viewer' + (taken.length ? '; kept as the reader\'s: ' + taken.join(', ') : ''), tree: t.sha, parents: [ref.object.sha] }); })
                  .then(function (n) { return post('/git/refs/heads/main', { sha: n.sha }, 'PATCH'); })
                  .then(function () {
                    shared.ghDir = null;
                    var before = {}, after = {};   // each path as it was and as the restore left it, for the undo (examplesBack)
                    return Promise.all(tree.map(function (f) {
                      before[f.path] = shaOf[f.path.slice(5)] || null;
                      if (f.content == null) { after[f.path] = f.sha; return null; }
                      return blobSha(f.content).then(function (h) { after[f.path] = h; });
                    })).then(function () { return { ids: ids.concat(back), before: before, after: after }; });
                  });
              });
            });
          });
        }).catch(function (e) { if (e.status === 422 && ++tries < 3) return go(); throw e; });
      };
      return go();
    }
    // New map, made in place: an empty SBGN-ML map of the reader's, Process Description, named Unnamed map (2, 3, ... while taken), in
    // the group right-clicked or at the top, opened at once in the Edit window with the palette, nothing asked (no name
    // needed to start, as in Google Docs; a click on it shown names it).
    // With a token it goes to GitHub at once (toSite) and every change is saved there; else kept as any map of theirs
    // (this browser, their folder). Its map id (NEW_ID, sbgn.js) marks the file as made here (madeHere, sbgn.js), so it is edited from the
    // empty base; an SBGN-ML file of another editor from the converter's GraphML of it (sbOwn)
    function newId() { return 'mine-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
    // A CellDesigner map too: the reader picks the
    // format in the menu, New SBGN-ML map or New CellDesigner map; an empty CellDesigner file as cd_make writes one, edited
    // with the CellDesigner palette (cdcreate.js)
    var making;
    function __run13() {   // run at start, in order (__start)
    making = false;
    }
    function newMap(group, fmt) {
      if (making) return Promise.resolve();   // one at a time: a second click meanwhile would take the same name
      making = true;
      var F = fmt === 'cd' ? 'CellDesigner' : 'SBGN-ML';
      var files = mineShown().map(function (r) { return r.file; });   // a deleted map's file name free too (in a folder its file is in Deleted/)
      var title = 'Unnamed map', file;
      var ext = fmt === 'cd' ? '.xml' : '.sbgn', text;
      for (var k = 2; nameTaken(title, group, F); k++) title = 'Unnamed map ' + k;
      file = title.toLowerCase().replace(/ /g, '-') + ext;
      for (k = 2; files.indexOf(file) >= 0; k++) file = title.toLowerCase().replace(/ /g, '-') + '-' + k + ext;   // the file's name apart from the map's: unique among all the reader's
      var nv = V.notation ? V.notation.val : {}, ch = (nv.bind ? ' association="on"' : '') + (nv.clone ? ' clones="on"' : '') + (nv.sitesShown ? ' sites="on"' : '');   // Settings, Notation: a new map's own choices
      if (fmt !== 'cd') text = '<?xml version="1.0" encoding="UTF-8"?>\n<sbgn xmlns="http://sbgn.org/libsbgn/0.3">\n  <map id="' + NEW_ID + '" language="process description">\n' + (ch ? '    <extension><drawing xmlns="https://viewer-source.github.io/ns/drawing"' + ch + '/></extension>\n' : '') + '  </map>\n</sbgn>\n';
      return mineIn.then(function () { return fmt === 'cd' ? cdpy().then(function () { text = cdMk.empty({ id: 'untitled' }); }) : null; })
        .then(function () { return drawText(text); }).then(function (d) {
        var r = { id: newId(), title: title, file: file, text: text, svg: d.svg, width: d.width, height: d.height, at: Date.now(), src: textHash(text), hidden: false, group: group || '' };
        var up = repo() && token() ? toSite(title, ext, text, r.group, siteOrder(r.group)).then(function (s) { onSite(r, s, title); }, function (e) { failed("own.js newMap", e); }) : null;   // not sent: the editor says so and tries again
        return Promise.resolve(up).then(function () { return minePut(r); }).then(function () {
          toFolder(r.id, r.file, r.text);
          V.refreshMine(); V.go(mkey(r));
          var tries = 0;
          (function edit() {   // the Edit tab shows once the editor has taken the map shown
            var eb = document.querySelector('#m2-rail .m2-ri[data-win="edit"]');
            var here = location.hash === '#' + r.id || (!!r.mapId && location.hash === '#' + r.mapId);   // with a token its address is its ID (map identity)
            var itsOwn = V.current && (stemOf(V.current) === r.id || (!!r.mapId && V.current.mapId === r.mapId));   // the new map shown, not the one before it (the address changes first: Edit pressed then started on the map before, drawn for a frame)
            if (eb && eb.offsetParent && itsOwn) { if (V.win !== 'edit') eb.click(); return; }
            if (++tries < 100 && here) setTimeout(edit, 50);   // not once another map is chosen
          })();
        });
      }).catch(function (e) { warn('New map not made (' + (e && e.message ? e.message : e) + ').'); })
        .then(function () { making = false; });
    }
    // a map's name typed in place (any map):
    // Rename map in the list's menu, or Return on the map shown; the reader's maps in their record (title), the site's with a
    // token in their maps/<id>.md (topic, the name the list shows; the title too where it was the same), shown at once
    // while the site's list still has the old name. Maps whose name the build takes from elsewhere (the SBGN-ML groups,
    // their edited copies under maps/sbgn-ml/) are not renamed; an SBGN-ML map with a page of its own (maps/<id>.sbgn) is
    var renamed, NAMED_KEY, nk;
    function __run14() {   // run at start, in order (__start)
    renamed = byKey({});   // site map id -> { was, to }: the list's name before and the one given here
    liveNow = byKey({}); tabNow = byKey({}); tabN = 0;   // by key or file name: the moves give list keys, privEntry reads file names
    // a site map's name given in this browser only (local: no token, or a clash in a group of the reader's own, where the
    // site's page is not the place): kept per page as the moves are, until the site's own name of it changes
    NAMED_KEY = 'atlas-named:' + location.pathname;
    try { nk = RK.in(JSON.parse(localStorage.getItem(NAMED_KEY) || '{}')); Object.keys(nk).forEach(function (id) { renamed[id] = Object.assign({ local: true }, nk[id]); }); } catch (e) { failed("own.js __run14", e); }
    RK.when(function () { recInPlace(renamed); if (namedStale()) namedSave(); });   // under the IDs once the list is in
    }
    function namedOut() { var o = {}; Object.keys(renamed).forEach(function (id) { if (renamed[id].local) o[id] = { was: renamed[id].was, to: renamed[id].to }; }); return RK.out(o); }   // each under its map's ID
    function namedStale() { try { return JSON.stringify(namedOut()) !== (localStorage.getItem(NAMED_KEY) || '{}'); } catch (e) { return false; } }
    function namedSave() {
      var o = namedOut();
      try { if (Object.keys(o).length) localStorage.setItem(NAMED_KEY, JSON.stringify(o)); else localStorage.removeItem(NAMED_KEY); } catch (e) { failed("own.js namedSave", e); }
    }
    // A map of the data repository is on the website when its page (maps/<id>.md) says so: public: its public name, made
    // from its name when it goes there, and published: live, the map as last saved, which the build draws for visitors
    // (build.py stage_public; a page an earlier viewer published at a commit still says that commit). Offered with a
    // token on a map of the data repository only (setup 2): a folder or this browser has no site of the person's own;
    // setup 1 and 3 show every map as saved.
    // The maps kept in the site repository's published/ (the examples a new site starts with) stay maps of their own
    // there, edited in place, taken off by Remove from website (unpublishU)
    // a map's public version the build drew (publicAt: its map is the owner's private one) is moved in this browser as a
    // map of published/ is, but has no page of its own in the site repository: no Remove from website, rename or page write of
    // published/'s kind
    function isPub(m) { return !!m && (!!m.published || (!!m.mine && !!mine[m.id] && !!mine[m.id].pub)); }
    function canTab(m) { return !!m && !!m.priv && !m.binned && !!(repo() && token() && siteRepo()) && !V.oneRepo; }   // while it is edited too
    function pubName0(m) { return (m && m.publicName) || ''; }
    function slug(t) { return String(t || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'map'; }
    var pubGiven;   // public names written from this page (map ID -> name), taken before the list has read them back
    function publicNameFor(m) {   // its name in small letters joined by dashes, free among every map's ID and public name (its own ID does not count)
      pubGiven = pubGiven || byKey({});
      var taken = {}, mark = function (n, x) { if (n && !taken[n]) taken[n] = fmtOf(x) || '?'; };
      (V.siteList || []).concat(V.maps || []).forEach(function (x) { if (x.id === m.id) return; mark(x.id, x); mark(x.publicName, x); });
      Object.keys(pubGiven).forEach(function (id) { if (id !== m.id) mark(pubGiven[id], V.byId[id] || {}); });
      var base = slug(mapName(m)), id = base, fmt = fmtOf(m);
      if (taken[id] && taken[id] !== fmt) id = base = base + '-' + ({ 'CellDesigner': 'celldesigner', 'SBGN-ML': 'sbgn', 'GraphML': 'graphml' }[fmt] || 'map');   // taken by a map in another format: the format's word
      for (var k = 2; taken[id]; k++) id = base + '-' + k;
      return id;
    }
    // Short IDs (on unless map_ids: no in _config.yml; book File names and map IDs): a map is given one when it comes into
    // this browser's record or into GitHub, eight characters of Crockford's base32 (digits and small letters without i, l, o, u), free
    // among every ID this site's list knows. Written into its row of places.tsv in the newer form (piece 4a), else into the map's page (map-id); never into its file or its name; kept
    // through every move, so an ID is never given to another map
    var idGiven;   // idGiven: map ID -> { id } written from this page, before the list reads them back
    function idNow(m) { idGiven = idGiven || byKey({}); return idGiven[m.id] || (m.mapId ? { id: m.mapId } : null); }
    // a new map ID, free among every map's and every folder's (places.tsv) this page knows and those in taken ({id: 1})
    function mapIdNew(taken) {
      taken = Object.assign(placesTaken(), taken || {});
      idGiven = idGiven || byKey({});
      (V.siteList || []).concat(V.maps || [], V.publicVersions || []).forEach(function (x) { if (x.mapId) taken[x.mapId] = 1; });
      Object.keys(idGiven).forEach(function (k) { taken[idGiven[k].id] = 1; });
      Object.keys(mine).forEach(function (k) { if (mine[k].mapId) taken[mine[k].mapId] = 1; });
      Object.keys(recIds || {}).forEach(function (k) { taken[k] = 1; });   // the folder's record: an ID it names stays that map's
      return Places.newId(taken);   // the one maker (places.js newId): eight characters, a letter first, from crypto
    }
    // Moving between the tabs (book/website-editing.md): a map is in GitHub or in Website, one file with one ID in one
    // place. Move to website makes its page say public (public: <name>, published: live, so visitors see it as last
    // saved), Move to GitHub takes both lines out; its row in places.tsv goes to the other tab, into the folder of the
    // same path there, made if missing, at its end. A folder goes with all it holds, joins the folder of its path there if
    // there is one, else keeps its ID. The row and every page in one commit (the outbox's kind move, tabWrite), so a
    // folder's move never stops half way; one step of the list's undo. A site without places.tsv: the pages alone, whose
    // group: both tabs follow
    var tabNow, tabN;   // set at start (__run14). tabNow: map id -> { pub: its public name or null, at: published:, name, group: where the move changes them, n: the move, w: when GitHub had it }, over the page as read until a page that new is read
    function tabMeta(id, meta) {   // a page's lines with the move under way
      var t = tabNow[id];
      if (t && t.w && (meta.written || '') >= t.w) { delete tabNow[id]; t = null; }
      if (!t) return meta;
      var o = Object.assign({}, meta, { public: t.pub || '', published: t.at || '' });
      if (t.name != null) { if (o.title === o.topic || o.topic === undefined) o.title = t.name; o.topic = t.name; }
      if (t.group != null) o.group = t.group;
      return o;
    }
    function tabHold(p, n) { tabNow[p.id] = { pub: p.pub, at: p.at, was: p.was, name: p.name, group: p.group, n: n }; }
    function tabLetGo(a) {   // a move refused, or sent by another tab of this browser: the pages as GitHub has them (a later move of a map keeps its own)
      pubGiven = pubGiven || byKey({}); idGiven = idGiven || byKey({});
      a.pages.forEach(function (p) {
        if (p.gave && idGiven[p.id] && idGiven[p.id].id === p.gave && !idGiven[p.id].w) delete idGiven[p.id];   // its first ID was not written: given again by the next move
        if (tabNow[p.id] && tabNow[p.id].n !== a.n) return;
        delete tabNow[p.id]; delete pubGiven[p.id]; V.pageSent(p.id, null);
      });
    }
    function tabOffs() {   // public names a build may still list, their maps moved to GitHub from this page
      var o = {}; Object.keys(tabNow).forEach(function (id) { if (!tabNow[id].pub && tabNow[id].was) o[tabNow[id].was] = 1; }); return o;
    }
    function tabsOff() { return !document.querySelector('.m2-space-sw'); }   // a style of one list, no tabs: a map on the website has its own row there, tagged public
    function tabMovable(rows, web) {   // those of the list's rows that can go to the other tab (web: from Website): { m: the map, row, g: its folder }
      return rows.map(function (r) {
        var m = r && !r.binned ? (web && !tabsOff() ? webOk(r) : r) : null, g = (r && r.group) || '';
        return m && canTab(m) && (web ? !tabsOff() || isLive(m) : !isLive(m)) ? { m: m, row: r, g: ownGroup(g) ? '' : g } : null;
      }).filter(Boolean);
    }
    function tabFolderRows(g) {   // a folder's rows in the tab in sight, those inside its folders too; while searching those found only
      var seen = (document.getElementById('m2-search') || {}).value ? Array.prototype.map.call(document.querySelectorAll('#m2-list .m2-map:not(.m2-binned)'), function (b) { return b.dataset.id; }) : null;
      return V.listRows().filter(function (r) { return gIn(r[1], g) && (!seen || seen.indexOf(r[0]) >= 0); }).map(function (r) { return V.byId[r[0]]; }).filter(function (m) { return m && !m.binned; });
    }
    // the menu's item for these rows ([] where none can go): of folder g with all it holds ('' : the maps alone)
    function tabItem(rows, g) {
      if (!(repo() && token() && siteRepo()) || V.oneRepo || V.publishAll) return [];
      var web = tabsOff() ? !tabMovable(rows, false).length : webTab(), its = tabMovable(rows, web), to = web ? 'GitHub' : 'website';
      if (g && (ownGroup(g) || !(its.length || (!rows.length && placesOn() && placesFid(g, web ? 'website' : 'github'))))) return [];
      if (!g && !its.length) return [];
      var some = g && its.length < rows.length;   // a folder with maps that stay (those the build makes alone, the example maps): said before, and the folder stays with them
      return [['Move ' + (some ? its.length + ' of ' + rows.length + ' maps ' : !g && rows.length > 1 ? its.length + (its.length > 1 ? ' maps' : ' map') + ' ' : '') + 'to ' + to, function () { tabMove(its, web ? 'github' : 'website', g); }]];
    }
    function tabAsk(its, g, copy) {   // the one question before anything goes to the website (copy: a copy of each, pasted there); a folder with no map in it goes unasked
      if (!its.length) return Promise.resolve(true);
      var n = its.length, m = its[0].m, h = !copy && idNow(m);
      var what = copy ? (n > 1 ? 'these ' + n + ' copies' : 'this copy') : g ? 'the ' + (n > 1 ? n + ' maps' : 'map') + ' in this folder' : n > 1 ? 'these ' + n + ' maps' : 'this map';
      var text = 'Anyone can see and download ' + what + ' on your website' + (n === 1 && !copy && (h || !V.mapIds) ? ', at ' + location.origin + location.pathname + '#' + (h ? h.id : pubName0(m) || publicNameFor(m)) + ',' : '') + ' in a minute or two.';
      its.forEach(function (it) {   // elements hidden under others, found when the map was last edited in this visit (core.js hidPublish)
        var hw = hidPublish(it.m.id); if (!hw) return;
        text += ' ' + (n > 1 ? mapName(it.m) : 'It') + ' has ' + hw.short + '. Readers will not see ' + (hw.places === 1 ? 'it' : 'them') + ', but ' + (hw.places === 1 ? 'it is' : 'they are') + ' in the file and in what the map says.';
      });
      return ask(copy ? { title: 'Paste on website', text: text, yes: 'Paste' } : { title: 'Move to website', text: text, yes: 'Move to website' });
    }
    // the maps its, or folder g with them and all it holds, to the other tab; into: { to: a folder there ('' the top),
    // before: the map's id or the folder's path there it goes before, null at the end } as pasted or dropped, left out
    // (the menu): the folder of the same path. Resolves true once moved, nothing where answered no
    function tabMove(its, to, g, into) {
      return (to === 'website' ? tabAsk(its, g) : Promise.resolve(true)).then(function (yes) { if (!yes) return; tabGo(its, to, g, into); return true; });
    }
    function tabInto(g, into) {   // a folder's path here to its path in the other tab
      return !into ? function (p) { return p; } : g ? function (p) { return gJoin(into.to, gLeaf(g)) + p.slice(g.length); } : function () { return into.to; };
    }
    function plRow(kind, id, space) { return plc.rows.filter(function (r) { return r.kind === kind && r.id === id && r.space === space; })[0] || null; }
    // the move's actions on places.tsv ([] on a site without it): the folders it needs in the other tab, each map's row
    // there at the end of its folder and gone here, and the folder moved (g) with those inside it gone here when nothing
    // of theirs stays. A map with a row in both tabs (kept by an earlier viewer) is left with one; in a folder moved to
    // the website, the GitHub rows of maps that are in Website already go too, as the list does not show them there
    function tabActs(its, to, g, into) {
      if (!placesOn()) return [];
      var from = to === 'website' ? 'github' : 'website', acts = [], end = [], gone = {}, dated = {}, keep = {}, at = {}, taken = placesTaken(), moved = [], path = tabInto(g, into), top = g && into ? path(g) : null, first = into && !g && into.before ? stemOf(into.before) : null;   // the map it goes before: its row, by file name
      its.forEach(function (it) { gone['map ' + stemOf(it.m)] = 1; });   // rows by file name
      var same = {};   // the ID a folder keeps, by its path there
      if (g) {
        var t = Places.tree(plc.rows, from), byPath = {};
        Object.keys(t.path).forEach(function (id) { if (t.path[id] != null) byPath[t.path[id]] = id; });
        moved = t.folders.filter(function (p) { return gIn(p, g); });
        moved.slice().reverse().forEach(function (p) {   // the deepest first
          var id = byPath[p], rs = plc.rows.filter(function (r) { return r.space === from && (r.folder || '') === id && !gone[r.kind + ' ' + r.id]; });
          if (from === 'github') rs = rs.filter(function (r) {
            var w = r.kind === 'map' && !r.deleted && plRow('map', r.id, 'website'), m = V.byId[keyIn(r.id)];
            if (!w || w.deleted || (m && V.inSight(m))) return true;
            end.push({ do: 'drop', kind: 'map', id: r.id, space: from }); return false;
          });
          if (rs.some(function (r) { return !r.deleted && !dated[r.id]; })) return;   // something of it stays, and with it the folder
          if (rs.some(function (r) { return r.deleted !== 'forever'; })) { dated[id] = 1; end.push({ do: 'mark', kind: 'folder', id: id, space: from, deleted: new Date().toISOString().slice(0, 10) }); return; }   // it holds maps in Deleted: there with them, as Delete folder leaves it, back with a Restore
          rs.forEach(function (r) { end.push({ do: 'row', row: Object.assign({}, r, { folder: '' }) }); });   // maps deleted forever that still name it
          gone['folder ' + id] = 1; keep[p] = 1; same[path(p)] = id;
          end.push({ do: 'drop', kind: 'folder', id: id, space: from });
        });
      }
      var folder = function (p) {   // the folder of path p in the other tab, made where missing: under its own ID when it goes from here
        if (!p) return '';
        if (p in at) return at[p];
        var id = placesFid(p, to), there = id === null && Places.tree(plc.rows, to).path;
        if (there) Object.keys(there).forEach(function (f) { if (id === null && there[f] != null && sameName(there[f], p)) id = f; });   // Alpha and alpha are one name, as in the list
        if (id === null) {
          var up = folder(gUp(p));
          id = same[p] || Places.folderId(taken); taken[id] = 1;
          acts.push({ do: 'put', kind: 'folder', id: id, space: to, folder: up, before: p === top && into.before ? placesFid(into.before, to) : null, name: gLeaf(p) });
        }
        return (at[p] = id);
      };
      moved.forEach(function (p) { if (keep[p] || dated[placesFid(p, from)]) folder(path(p)); });   // the empty ones too
      its.forEach(function (it) {
        var id = stemOf(it.m), there = plRow('map', id, to);   // the rows by file name
        if (into || !(to === 'website' && there && !there.deleted)) {   // in Website already (published at a commit by an earlier viewer): its place there kept, unless put in one
          acts.push({ do: 'put', kind: 'map', id: id, space: to, folder: folder(path(it.g)), before: first, name: it.name || mapName(it.m), mapId: plMid(id) });
          if (there && there.deleted) acts.push({ do: 'mark', kind: 'map', id: id, space: to, deleted: '' });   // its row there in Deleted: live again (a row deleted forever is never reused: places.js refuses the put)
        }
        if (plRow('map', id, from)) end.push({ do: 'drop', kind: 'map', id: id, space: from });
      });
      return acts.concat(end);
    }
    function tabGo(its, to, g, into) {
      var web = to === 'website', path = tabInto(g, into), names = {}, given = {}, called = {}, page = into && !placesOn();   // page: a site without places.tsv, the folder a line of the map's page
      its.forEach(function (it) {   // a name taken in the folder it goes into, for its format: "<name> (1)", as within a tab
        var q = path(it.g), k = q + '\n' + fmtOf(it.m), n = mapName(it.m), v = freeTitle(n, q, fmtOf(it.m), called[k], it.m.id);
        (called[k] = called[k] || []).push(v); if (v !== n) it.name = v;
      });
      var acts = tabActs(its, to, g, into), line = function (v) { return JSON.stringify(bare(v)); };
      var more = function (it, p, back) {   // the lines beside: the name and the folder where the move changes them, with what the list shows of them
        var n = back ? mapName(it.m) : it.name, q = back ? it.m.group || '' : path(it.g);
        if (it.name) { p.spec.follow = true; p.spec.set = Object.assign({ topic: line(n) }, p.spec.set); p.name = n; }
        if (page) { p.spec.set = Object.assign({ group: line(q) }, p.spec.set); p.group = q; }
        return p;
      };
      pubGiven = pubGiven || byKey({}); idGiven = idGiven || byKey({});
      var fwd = its.map(function (it) {
        var m = it.m, gave, name = pubName0(m) || (web ? publicNameFor(m) : ''), set = { public: JSON.stringify(name), published: JSON.stringify('live') };
        names[m.id] = name;
        if (!web) return more(it, { id: m.id, spec: { drop: ['public', 'published'] }, pub: null, at: '', was: name });
        pubGiven[m.id] = name;   // taken for the maps after it
        if (V.mapIds && !idNow(m)) { var id = gave = mapIdNew(given); given[id] = 1; idGiven[m.id] = { id: id }; if (!plIdForm()) set['map-id'] = JSON.stringify(id); }   // in the newer form its row alone holds it (acts, below)
        return more(it, { id: m.id, spec: { set: set, drop: ['map-id-trial'] }, pub: name, at: 'live', gave: gave });
      });
      var back = its.map(function (it) {
        var m = it.m, was = m.publishedAt || (liveNow[m.id] ? 'live' : '');
        return more(it, was ? { id: m.id, spec: { set: { public: JSON.stringify(names[m.id]), published: JSON.stringify(was) } }, pub: names[m.id], at: was } : { id: m.id, spec: { drop: ['public', 'published'] }, pub: null, at: '', was: names[m.id] }, true);
      });
      acts.forEach(function (a) { if (a.do === 'put' && a.kind === 'map' && !a.mapId && idGiven[a.id]) a.mapId = idGiven[a.id].id; });   // an ID this move gave: its row's in places.tsv's newer form
      var what = g ? 'folder ' + g : its.map(function (it) { return stemOf(it.m); }).join(', '), e;
      var say = function (there) { return 'Moved to ' + (there ? 'the website' : 'GitHub') + ' in the viewer: ' + what; };
      var said = function (w) { return function (err) { warn(pubSay(err, w, true)); throw err; }; };
      var r = tabRun(acts, fwd, say(web)); if (!r) { fwd.forEach(function (p) { if (p.gave) delete idGiven[p.id]; }); return Promise.resolve(); }
      var sent = r.sent.catch(function (err) { listPast.splice(listPast.indexOf(e) >>> 0, 1); return said('Not moved')(err); });
      e = { undo: function () { return sent.then(function () { var b = tabRun(r.back, back, say(!web)); if (b) { acts = b.back; return b.sent; } }).catch(said('Not undone')).catch(function (e) { failed("own.js undo", e); }); },
        redo: function () { var b = tabRun(acts, fwd, say(web)); if (!b) return Promise.resolve(); r = b; return b.sent.catch(said('Not redone')).catch(function (e) { failed("own.js redo", e); }); } };
      listDid(e.undo, e.redo, e);
      return sent.catch(function (e) { failed("own.js tabGo", e); });
    }
    // one move shown at once and sent: { back: the actions that undo it on places.tsv, sent } or null where nothing was done
    function tabRun(acts, pages, message) {
      var back = acts.length ? placesHere(acts) : []; if (!back) return null;
      placesFlush();   // the list's changes before it are sent before it
      tabN = Math.max(tabN + 1, Date.now());
      var a = { acts: acts, pages: pages, message: message, n: tabN }, to = {}, sites = {};
      if (V.publicVersions || V.byId) Object.keys(V.byId).forEach(function (id) { var w = siteWork(V.byId[id]); if (w) sites[w.id] = id; });
      pages.forEach(function (p) {
        tabHold(p, a.n); delete liveNow[p.id];
        if (p.pub) pubGiven[p.id] = p.pub; else { delete pubGiven[p.id]; if (sites[p.id]) to[sites[p.id]] = p.id; }
        V.pageSent(p.id, '');
      });
      V.tabKeep(to);
      privRows();
      return { back: back, sent: opSend('move', a, pages.map(function (p) { return p.id; })).catch(function (err) {   // refused: the list back as it was
        tabLetGo(a); if (back.length) placesHere(back); placesStale(); V.tabKeep({}); privRows(); privSoon();
        throw err;
      }).then(function (x) { privSoon(); return x; }) };
    }
    function tabWrite(a, tries) {   // the outbox's send: places.tsv and the pages as the newest commit has them, changed, in one commit; refused meanwhile (409, 422): again, three tries
      var at = new Date().toISOString(), rows = null, text = null;
      return api('/git/ref/heads/main').then(ghJson).then(function (ref) {
        var h = ref.object.sha, read = function (path) { return api('/contents/' + path + '?ref=' + h).then(function (r) { return r.status === 404 ? null : ghJson(r); }); };
        return Promise.all([api('/git/commits/' + h).then(ghJson), a.acts.length ? read('places.tsv') : null].concat(a.pages.map(function (p) { return read(ghPath(filePath('maps', p.stem || stemOf(p.id), '.md'))); }))).then(function (got) {
          var tree = a.pages.map(function (p, i) { var d = got[i + 2]; return { path: filePath('maps', p.stem || stemOf(p.id), '.md'), mode: '100644', type: 'blob', content: frontText(p.id, d ? textOf(d.content) : null, frontEdit(p.id, p.spec), at) }; });
          if (a.acts.length) {
            var pl = got[1] ? Places.parse(textOf(got[1].content)) : { rows: [], unread: [] };
            if (pl.unread.length) { placesUnread(pl.unread); throw new Error('places.tsv on GitHub has lines this viewer cannot read (' + pl.unread[0] + '), not written'); }
            rows = Places.apply(pl.rows, a.acts).rows; text = Places.write(rows);
            tree.push({ path: 'places.tsv', mode: '100644', type: 'blob', content: text });
          }
          return ghPost('/git/trees', { base_tree: got[0].tree.sha, tree: tree });
        }).then(function (t) { return ghPost('/git/commits', { message: a.message, tree: t.sha, parents: [h] }); })
          .then(function (c) { return ghPost('/git/refs/heads/main', { sha: c.sha }, 'PATCH'); });
      }).then(function () {
        shared.ghDir = null;
        return text === null ? at : blobSha(text).then(function (sha) { placesSent(rows, sha, a.acts); return at; });
      }, function (e) {
        if ((e.status === 409 || e.status === 422) && tries < 3) return new Promise(function (ok) { setTimeout(ok, 500 * (tries + 1)); }).then(function () { return tabWrite(a, tries + 1); });
        throw e;
      });
    }
    // Editing a website map directly (book/website-editing.md): the first save of a map edited as a website row makes its
    // public version follow the map as saved (published: live), so each save is on the website after its build; written
    // once, no question, the bar says it while editing (only a map an earlier viewer published at a commit is not live yet)
    var liveNow;   // ids made to follow their map (goLive) in this page, set at start (__run14)
    function isLive(m) { return !!m && (m.publishedAt === 'live' || !!liveNow[m.id]); }   // its public version follows the map as saved
    function goLive(m) {
      if (!m || !m.priv || m.binned || V.oneRepo || !pubName0(m) || m.publishedAt === 'live' || !(repo() && token() && siteRepo())) return Promise.resolve();
      var id = m.id, name = pubName0(m), was = m.publishedAt, c = privNow && privNow[stemOf(m)], meta0 = c && c.meta;
      m.publishedAt = 'live'; liveNow[id] = 1;   // liveNow: the list's next rows know it before the private maps are read again (isLive)
      if (c) c.meta = Object.assign({}, meta0, { public: name, published: 'live' });   // the kept row too: privSaved's fast path rebuilds the row from it, which would find the map not live at the next save
      return siteFront(id, { set: { public: JSON.stringify(name), published: JSON.stringify('live') } }, 'Map edited on the website in the viewer')
        .catch(function (e) { if (e === WAIT) return; m.publishedAt = was; delete liveNow[id]; if (c) c.meta = meta0; m.liveRefused = true; V.refreshMine(); warn(pubSay(e, 'The website does not follow this map', true)); });   // a Website row renamed shows the build's name again   // the bar's notice gone with it (its next look)
    }
    function siteCommit(files, message) {   // files [{ path, text }, or { path, gone: true }] in one commit on the site repository's main, three tries
      var post = function (p, b, how) { return siteApi(p, { method: how || 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then(ghJson); }, tries = 0;
      var go = function () {
        return siteApi('/git/ref/heads/main').then(ghJson).then(function (ref) {
          return siteApi('/git/commits/' + ref.object.sha).then(ghJson).then(function (c) {
            return post('/git/trees', { base_tree: c.tree.sha, tree: files.map(function (f) { return { path: f.path, mode: '100644', type: 'blob', sha: f.gone ? null : undefined, content: f.gone ? undefined : f.text }; }) }).catch(function (e) { e.tree = true; throw e; });
          }).then(function (t) { return post('/git/commits', { message: message, tree: t.sha, parents: [ref.object.sha] }); })
            .then(function (n) { return post('/git/refs/heads/main', { sha: n.sha }, 'PATCH'); });
        }).catch(function (e) { if (e.status === 422 && !e.tree && ++tries < 3) return go(); throw e; });   // a refused tree is final; a moved branch tried again
      };
      return go();
    }
    function pubFail(what, data) { return function (e) { if (e !== WAIT) warn(pubSay(e, what, data)); }; }   // an undo or redo refused: said (the list's steps swallow a throw)
    function pubSay(e, what, data) { return what + ' (' + (e && (e.status === 401 || e.status === 403 || e.status === 404) ? 'the token cannot write to ' + (data ? repo() : siteRepo()) + '). Connect a token with Contents: Read and write.' : (e && e.message ? e.message : e) + ').'); }
    // a map of published/ written again (Unpublish undone): w { id, ext, title, group, order, text, md: its page as it
    // was, else one made of the fields }; the record of it shown from this browser until the build has it
    function pubWrite(w) {
      return Promise.resolve().then(function () {
        var bare1 = function (v) { return String(v || '').replace(/["\\]/g, ''); };   // the build reads the front matter's quotes plainly (as toSiteMany's pages)
        var md = w.md != null ? w.md : '---\ntitle: ' + JSON.stringify(bare1(w.title)) + '\ntopic: ' + JSON.stringify(bare1(w.title)) + '\ngroup: ' + JSON.stringify(bare1(w.group)) + '\norder: ' + (w.order | 0) + '\n---\n';
        return siteCommit([{ path: filePath('published', w.stem, w.ext), text: w.text }, { path: filePath('published', w.stem, '.md'), text: md }], 'Map published in the viewer: ' + w.stem + w.ext);
      }).then(function () {
        delete hiddenGone[w.id];
        return Promise.all([blobSha(w.text), drawText(w.text)]).catch(function () { return null; });   // on the site already: no drawing here, the build's shown when it comes
      }).then(function (x) {
        if (!x) { V.refreshMine(); return w; }
        var r = { id: w.rec || newId(), title: w.title, file: w.id + w.ext, text: w.text, svg: x[1].svg, width: x[1].width, height: x[1].height, at: Date.now(), src: textHash(w.text), hidden: false, group: w.group, pub: true, pubOrder: w.order | 0 };
        w.rec = r.id;
        return minePut(onSite(r, { id: w.id, path: filePath('published', w.stem, w.ext), sha: x[0], text: w.text }, w.title)).then(function () { put(mkey(r), w.group); V.refreshMine(); return w; });
      });
    }
    function pubOf(m) {   // a map of published/: its id on the site, its two paths and what undo needs to write it again
      var r = m.mine ? mine[m.id] : null, sid = r ? r.site : m.id, file = r ? r.file : (m.editPath || '').split('/').pop();
      return { sid: sid, stem: r ? r.site : stemOf(m), rec: r ? r.id : null, ext: (file.match(/\.[^.]+$/) || [''])[0], title: mapName(m), group: m.group || '', order: r ? r.pubOrder | 0 : m.order || 0 };
    }
    function pubGroupTo(ids, g) {   // pages of maps of published/ (published/<id>.md) given group g, in one commit on the site repository
      return Promise.all(ids.map(function (id) {
        var path = filePath('published', stemOf(id), '.md');
        return siteApi('/contents/' + path + '?ref=main', { headers: { Accept: 'application/vnd.github.raw' } }).then(function (r) { return r.ok ? r.text() : null; }).then(function (md) {
          return md && /^group:/m.test(md) ? { path: path, text: md.replace(/^group:[^\r\n]*/m, 'group: ' + JSON.stringify(g.replace(/["\\]/g, ''))) } : null;
        });
      })).then(function (fs) { fs = fs.filter(Boolean); return fs.length ? siteCommit(fs, 'Folder renamed in the viewer: ' + g) : null; });
    }
    // the page of a map of published/ (published/<sid>.md) with these lines set (values as written there), one commit on the site
    // repository
    var pubQ;   // page writes, one after another per map, so none reads a page an earlier one is changing
    function pubFront(sid, set, message) {
      pubQ = pubQ || {};
      var go = function () { return pubFrontNow(sid, set, message); };
      var p = pubQ[sid] = (pubQ[sid] || Promise.resolve()).then(go, go);
      return p;
    }
    function pubFrontNow(sid, set, message) {   // gives the lines as they were before
      var path = filePath('published', stemOf(sid), '.md');
      return siteApi('/contents/' + path + '?ref=main', { headers: { Accept: 'application/vnd.github.raw' } }).then(function (r) {
        if (!r.ok) { var e = new Error('its page on the website was not read'); e.status = r.status; throw e; }
        return r.text();
      }).then(function (md) {
        var was = {};
        Object.keys(set).forEach(function (k) {
          var re = new RegExp('^' + k + ':[ \\t]*([^\\r\\n]*)', 'm'), x = md.match(re);
          was[k] = x ? x[1] : null;
          if (x) md = md.replace(re, function () { return k + ': ' + set[k]; });
          else if (/\n---[ \t]*\r?\n?$/.test(md)) md = md.replace(/\n---[ \t]*\r?\n?$/, function (end) { return '\n' + k + ': ' + set[k] + end; });
          else throw new Error('its page on the website has no ' + k + ' line');
        });
        return siteCommit([{ path: path, text: md }], message + ': ' + sid).then(function () { return was; });
      });
    }
    function pubMove(sid, g, k, top) {   // its page: its group and its order there (as toSiteGroup), the refusal said
      var at = moveAt(sid, g, k, top);
      return pubFront(sid, { group: JSON.stringify(g.replace(/["\\]/g, '')), order: String(at) }, 'Published map moved in the viewer').then(function (was) { pageWas[sid] = was; return true; }, function (e) {
        warn(pubSay(e, 'Published map not moved to ' + (g || 'No folder') + ' on the website')); return false;
      });
    }
    function pubName(sid, v) {   // its page: its name (title and topic)
      var q = JSON.stringify(String(v).replace(/["\\]/g, ''));
      return pubFront(sid, { title: q, topic: q }, 'Published map renamed in the viewer');
    }
    function unpublish(p) {   // the copy's files off the site (those still there: GitHub refuses a tree deleting a missing path); the list without it at once (hiddenGone until the build no longer lists it)
      var want = [filePath('published', p.stem, p.ext), filePath('published', p.stem, '.md')];
      var addrs = [p.sid, p.rec].filter(Boolean);   // the addresses that show it: its list ids, and its ID (the address of a map with one)
      addrs.slice().forEach(function (k) { var x = V.byId && V.byId[k]; if (x && x.mapId) addrs.push(x.mapId); });
      return siteApi('/contents/published?ref=main').then(function (r) { return r.status === 404 ? [] : ghJson(r); }).then(function (d) {
        var there = (d || []).map(function (f) { return f.path; }).filter(function (q) { return want.indexOf(q) >= 0; });
        return there.length ? siteCommit(there.map(function (q) { return { path: q, gone: true }; }), 'Map unpublished in the viewer: ' + p.sid + p.ext) : null;
      }).then(function () {
        hiddenGone[p.sid] = 1;
        if (p.rec && mine[p.rec]) {
          var u = mineURLs[p.rec]; if (u) { letGo(u.svg); letGo(u.text); }
          delete mine[p.rec]; delete mineURLs[p.rec]; mineFlag();
          V.draftDo('readwrite', function (st) { return st.delete(p.rec); }, 'mine').catch(function (e) { failed("own.js unpublish", e); });
        }
        if (addrs.indexOf(location.hash.slice(1)) >= 0) leaveIf([{ id: p.rec || p.sid, site: p.sid }]);
        V.refreshMine();
      });
    }
    function unpublishU(m) {   // a map of published/: no confirm; undone by Cmd+Z, its files written again with the text it had
      var p = pubOf(m), w = null;
      var page = siteApi('/contents/' + filePath('published', p.stem, '.md') + '?ref=main', { headers: { Accept: 'application/vnd.github.raw' } }).then(function (r) { return r.ok ? r.text() : null; }, function () { return null; });   // its page with the text under the map, written back as it was
      var fwd = Promise.all([textNow(m), page]).then(function (x) { w = { id: p.sid, stem: p.stem, rec: null, ext: p.ext, title: p.title, group: p.group, order: p.order, text: x[0], md: x[1] }; return unpublish(p); }).catch(function (err) { listPast.splice(listPast.indexOf(e) >>> 0, 1); warn(pubSay(err, 'Not unpublished')); throw err; });
      // the undo's record (w.rec) is the one the redo takes away, so a redo leaves no row behind
      var e = { undo: function () { return fwd.then(function () { return pubWrite(w); }).catch(pubFail('Not published again')); },
        redo: function () { return unpublish(Object.assign({}, p, { rec: w.rec })).catch(pubFail('Not unpublished')); } };
      listDid(e.undo, e.redo, e);
      return fwd.catch(function (e) { failed("own.js unpublishU", e); });
    }
    function canDelete(m, gh) { return !!m && !isPub(m) && (m.mine ? !!mine[m.id] && (!mine[m.id].site || !!gh) : !!gh); }   // every map in sight, with a token the site's too (one with no page of its own: maps/deleted.json)
    // a Website row (a published map's public version, Website and GitHub): renamed by its working map, as an edit made
    // in Website (book/website-editing.md)
    function siteWork(m) { return m && V.workOf ? V.workOf(m) : null; }
    function canRename(m, gh) { var w = siteWork(m); if (w) return !!gh && !w.binned && canRename(w, gh); if (isPub(m)) return !m.publicAt && !!gh && !!siteRepo() && !m.binned; return !!m && (m.mine ? !!mine[m.id] && (!mine[m.id].site || !!gh) : !!gh && !/^maps\/sbgn-ml\//.test(m.editPath || '')); }   // one on its way to the site: in its page there too
    // A Website row's own items (book/website-editing.md, the folder's actions): each done on its working map as an edit
    // made in Website, its public version following the map from then on (goLive), so visitors see it after the build,
    // the row at once (the viewer's siteVers). Not for visitors
    function workMaps(ms) { var seen = {}; return ms.map(function (m) { return webOk(m) || m; }).filter(function (m) { if (seen[m.id]) return false; seen[m.id] = 1; return true; }); }   // rows as the maps a deletion acts on: a Website row by its working map, once each
    function webOk(m) { var w = siteWork(m); return w && !w.binned && !!(repo() && token() && siteRepo()) && !V.oneRepo ? w : null; }
    // A Website row dragged among its group's rows (book/website-editing.md, Order in Website): the website's order,
    // written to the page that gives the row its place (its working map's, else its own), as a move to another group
    // writes order: (toSiteGroup). The public version keeps its commit; only its place changes, as its group does
    // (build.py stage_public). The rows' numbers kept where they already rise; one row's page written where a number
    // fits between its new neighbours, else the group's numbers made to rise one by one from its first. One step of
    // the list's undo, each page written back
    function webPage(m) {   // the page holding a Website row's place: { id, pub } or null
      if (!m || m.binned || !(repo() && token())) return null;
      var w = siteWork(m);
      if (w) return webOk(m) && canRename(m, true) ? { id: w.id, pub: false } : null;
      if (isPub(m)) return canRename(m, true) && !mine[m.id] ? { id: m.id, pub: true } : null;
      return !m.mine && !m.priv && canRename(m, true) ? { id: m.id, pub: false } : null;
    }
    function webOrderCan(ids) { if (webOn()) return ids.length > 1 && !!(repo() && token()); return ids.length > 1 && ids.every(function (id) { return !!webPage(V.byId[id]); }); }
    function webNumbers(ids, at, moved) {   // ids in their new order, at: each one's number now, moved: the row dragged. Gives { id: number } of those that change
      var was = ids.map(function (id) { return at[id]; }), k = ids.indexOf(moved), out = {};
      var rest = was.filter(function (n, i) { return i !== k; }), rises = rest.every(function (n, i) { return !i || n > rest[i - 1]; });
      if (k >= 0 && rises) {   // only the dragged row: a whole number between its new neighbours
        var lo = k > 0 ? was[k - 1] : null, hi = k < ids.length - 1 ? was[k + 1] : null;
        var n = lo === null ? hi - 1 : hi === null ? lo + 1 : hi - lo >= 2 ? lo + Math.floor((hi - lo) / 2) : null;
        if (n !== null) { if (n !== was[k]) out[moved] = n; return out; }
      }
      var start = Math.min.apply(null, was);   // else the group's numbers rising one by one from its first
      ids.forEach(function (id, i) { if (start + i !== at[id]) out[id] = start + i; });
      return out;
    }
    function webPut(nums, rows) {   // the numbers shown at once, each page written; a refusal puts the row back where GitHub has it
      Object.keys(nums).forEach(function (id) { V.webPlace(id, nums[id]); });
      V.refreshMine();
      return Promise.all(Object.keys(nums).map(function (id) {
        var p = rows[id], set = String(nums[id]);
        var go = p.pub ? pubFront(p.id, { order: set }, 'Published map moved in the viewer') : siteFront(p.id, { set: { order: set } }, 'Map moved in the viewer');
        return go.catch(function (e) {
          if (e === WAIT) return;
          V.webPlace(id, null); V.refreshMine();
          var m = V.byId[id]; warn((m ? mapName(m) : id) + ' not moved on the website (' + (e && e.message ? e.message : e) + ').');
        });
      }));
    }
    function webOrder(ids, moved) {   // ids: the group's Website rows in their new order, moved: the row dragged
      if (webOn()) {   // places.tsv: the row dragged put before the row after it there, one write
        var m = V.byId[moved], k = ids.indexOf(moved), nx = k >= 0 && k < ids.length - 1 ? webRowId(V.byId[ids[k + 1]]) : null, f = m && placesFolder(m.group || '', 'website');
        if (f) placesStep(f.acts.concat([{ do: 'put', kind: 'map', id: webRowId(m), space: 'website', folder: f.id, before: nx, mapId: plMid(webRowId(m)) }]), 'Map moved on the website in the viewer: ' + webRowId(m));
        return Promise.resolve();
      }
      if (!webOrderCan(ids)) return Promise.resolve();
      var at = {}, rows = {};
      ids.forEach(function (id) { var m = V.byId[id]; at[id] = V.webOrderOf(m); rows[id] = webPage(m); });
      var fwd = webNumbers(ids, at, moved), back = {};
      if (!Object.keys(fwd).length) return Promise.resolve();
      Object.keys(fwd).forEach(function (id) { back[id] = at[id]; });
      listDid(function () { return webPut(back, rows); }, function () { return webPut(fwd, rows); });
      return webPut(fwd, rows);
    }
    // A Website folder dragged among the folders beside it: the website lists the folders by their maps' numbers (index.json
    // sorted by order:), so its rows take numbers between the rows before and after its new place, their own order kept;
    // a row after it whose number no longer rises takes the next one. One step of the list's undo, as webOrder
    function webGroupCan(ids) { if (webOn()) return !!(repo() && token()); return ids.length > 0 && ids.every(function (id) { return !!webPage(V.byId[id]); }); }
    function webGroupNumbers(seq, block, at) {   // seq: every Website row in its new order, block: the folder's rows. Gives { id: number } of those that change
      var k = seq.indexOf(block[0]), n = block.length, out = {};
      var lo = k > 0 ? at[seq[k - 1]] : null, hi = k + n < seq.length ? at[seq[k + n]] : null;
      var start = lo === null ? (hi === null ? 0 : hi - n) : hi === null || hi - lo - 1 < n ? lo + 1 : lo + 1 + Math.floor((hi - lo - 1 - n) / 2);
      var prev = null;
      seq.forEach(function (id, i) {
        var want = i >= k && i < k + n ? start + i - k : at[id];
        if (i >= k && prev !== null && want <= prev) want = prev + 1;   // from the folder on, every number above the one before it
        if (want !== at[id]) out[id] = want;
        prev = want;
      });
      return out;
    }
    function webGroupOrder(seq, block) {
      if (!webGroupCan(block)) return Promise.resolve();
      var at = {}, rows = {};
      seq.forEach(function (id) { at[id] = V.webOrderOf(V.byId[id]); });
      var fwd = webGroupNumbers(seq, block, at), back = {};
      if (Object.keys(fwd).some(function (id) { return !webPage(V.byId[id]); })) { warn('The folder is not moved on the website: a map after it cannot be written from here.'); return Promise.resolve(); }
      if (!Object.keys(fwd).length) return Promise.resolve();
      Object.keys(fwd).forEach(function (id) { back[id] = at[id]; rows[id] = webPage(V.byId[id]); });
      listDid(function () { return webPut(back, rows); }, function () { return webPut(fwd, rows); });
      return webPut(fwd, rows);
    }
    function webItems(m, x, y) {
      var w = webOk(m), top = [], last = [];
      if (!w) return { top: top, last: last };
      if (canRename(m, true)) top.push(['Rename map', function () { renameMap(m.id); }]);
      top = top.concat(clipItems([m], 1));
      if (clip) top.push(pasteItem(m.group || ''));   // the row's website folder, not its working map's GitHub one
      if (canCopy(w)) top.push(['Make a copy', function () { webCopy(m); }]);
      top = top.concat(tabItem([m], ''));
      if (canDelete(w, true)) last.push(['Delete map', function () { webDelete(m); }, false, DEL_KEY]);
      return { top: top, last: last };
    }
    // Make a copy in Website: Copy of <name> right under it, a map of the data repository as Make a copy makes one in
    // GitHub, public at once and following its map (published: live) under a public name of its own; of the version
    // visitors see (the working map's when it follows the map, else the public version's file). Its row shows at once;
    // undone into Deleted, which takes it off the website again. A Website row with no working map (an outside file, a
    // CaSQ model, an SBGN-ML copy; places.tsv) is copied the same way, its copy's GitHub row right under its own there
    function webCopy(m) {
      var w = webOk(m) || webBare(m); if (!w || !canCopy(w)) return;
      if (naming) naming(true);
      return listMade(function () { return webCopyOf(m); }).catch(function (e) { warn('No copy made (' + (e && e.message ? e.message : e) + ').'); });
    }
    // the copy of Website row m (webCopy), right under it, or at the end of folder into (Paste of a copy taken in
    // Website), its one row in places.tsv in Website. A site without places.tsv: the copy's page gives the website its folder
    function webCopyOf(m, into) {
      var wk = webOk(m), w = wk || webBare(m); if (!w || !canCopy(w)) return Promise.resolve();
      var away = into != null && (into || '') !== (m.group || '');
      var seen = wk && isLive(wk) ? function () { return textNow(wk); } : function () { return textNow(m); };
      return webMade(webOn() ? Object.assign({}, w, { group: m.group || '' }) : w, seen, 'Copy of ' + mapName(m), away ? into || '' : null);
    }
    function webMade(m, text, name, into) {   // a copy of m made in Website: public at once, following its file
      return copyOf(m, text, name, false, null, into, webOn()).then(function (r) {
        var sid = r.site; if (!sid) return;
        var name = publicNameFor({ id: sid, topic: r.title, title: r.title });
        pubGiven = pubGiven || byKey({}); pubGiven[sid] = name; liveNow[sid] = 1;
        V.refreshMine();
        return siteFront(sid, { set: { public: JSON.stringify(name), published: JSON.stringify('live') } }, 'Map copied on the website in the viewer')
          .then(function () { privSoon(); if (!privRun) privRead(); })
          .catch(function (e) { if (e === WAIT) return; delete pubGiven[sid]; delete liveNow[sid]; warn(pubSay(e, 'The copy is not on the website', true)); });
      });
    }
    // a Website row with no working map, as the source of its copy: the map in its GitHub folder (its github row's path,
    // the top level with none), so the copy lands right under it there; null outside the Website tab on places.tsv
    function webBare(m) {
      if (!m || m.binned || m.priv || m.mine || siteWork(m) || !webTab() || !webOn() || !(repo() && token())) return null;
      return Object.assign({}, m, { group: m.group || '' });
    }
    // Delete map in Website: its working map into Deleted (a map in Deleted is never on the website: build.py
    // stage_public), its row gone at once, the next row shown; Cmd+Z brings both back
    function webDelete(m) {
      var w = webOk(m); if (!w || !canDelete(w, true)) return;
      return binU([w], false, [m.id, w.id], { place: webOn() ? null : webFirstGoes(m) });   // places.tsv: the folder's place is its row's   // the row, and its working map where that is shown (editing it)
    }
    // the website lists its folders by their first map's number (index.json sorted by order:), so a folder whose first map
    // is deleted would move after another folder: its next map takes that number (its page's order:, as a drag writes
    // it), the order inside the folder unchanged. { fwd, back, rows } for webPut, or null
    function webFirstGoes(m) {
      var g = m.group || '', at = V.webOrderOf(m), rest = V.listRows().filter(function (r) { return r[1] === g && r[0] !== m.id; }).map(function (r) { return V.byId[r[0]]; }).filter(Boolean);
      if (!rest.length) return null;
      var first = rest.reduce(function (a, b) { return V.webOrderOf(b) < V.webOrderOf(a) ? b : a; }), was = V.webOrderOf(first), p = webPage(first);
      if (!p || at >= was) return null;
      var fwd = {}, back = {}, rows = {};
      fwd[first.id] = at; back[first.id] = was; rows[first.id] = p;
      return { fwd: fwd, back: back, rows: rows };
    }
    function siteNamed(list) {   // the names given here over the site's list (copies: the site's own entries untouched)
      return list.map(function (m) {
        var n = renamed[m.id];
        if (!n) return m;
        if ((m.topic === n.to && !V.pageBehind(m)) || (n.local && m.topic !== n.was)) { delete renamed[m.id]; if (n.local) namedSave(); return m; }   // the build has it, or the site renamed it since
        return m.topic === n.was ? Object.assign({}, m, { topic: n.to }) : m;
      });
    }
    // a Website row (siteWork) is renamed by its working map: the field shows the row's name, the working map's page takes
    // the new one and, as any edit made in Website, its public version follows the map from then on (goLive, nothing
    // asked), so visitors get the name after the build; the address stays. Undo gives the working map its name back, the
    // public version still following the map, as after an edit undone
    function renameMap(id) {
      if (naming) naming(true);
      var m = V.byId[id], b = document.querySelector('#m2-list .m2-map[data-id="' + CSS.escape(id) + '"]');
      if (!m || !b || !canRename(m, repo() && token())) return;
      var w = siteWork(m), t = w || m, shown = w ? m.topic : m.mine ? m.title : m.topic, was = w ? mapName(w) : shown;
      var site = !w && m.mine && mine[id] ? mine[id].site : null;
      var to = w ? function (n) { var c = listCur(w.id); if (!c) return; goLive(c); nameTo(c, n); V.refreshMine(); if (V.current && V.current.id === id) document.getElementById('m2-title').textContent = n; }
        : function (n) { var c = listCur(id, site); if (c) nameTo(c, n); };
      inPlace(b, { cls: 'm2-group-edit m2-map-edit' + (b.classList.contains('m2-sub') ? ' m2-sub' : ''), max: 120, value: shown, label: 'Name of the map',
        bad: function (v) { return v && v !== shown && nameTaken(v, t.group, fmtOf(t), t.id, t.tab) ? 'Name taken by a map of this format in this folder.' : ''; },
        end: function (v) {
          if (!v || v === shown || nameTaken(v, t.group, fmtOf(t), t.id, t.tab)) return;
          if (w) to(v); else nameTo(m, v);
          listDid(function () { to(was); }, function () { to(v); });
        } });
    }
    function toSiteName(id, was, v) {   // maps/<id>.md: its topic, and its title where it was the same; one commit
      var q = JSON.stringify(v.replace(/["\\]/g, ''));   // the build reads the front matter's quotes plainly
      var n = renamed[id];
      return siteFront(id, { need: 'topic', follow: true, set: { topic: q }, show: n ? { was: n.was, to: n.to } : { was: was, to: v } }, 'Map renamed in the viewer');
    }
    // one way to make or update a reader's map, for files added here and found in their folder (the editor): by its id,
    // else by its file's name and content: the same file again, as
    // first added or as it is now, brings its map back with the reader's changes kept; another file of the same name is
    // a map of its own (its folder file written beside, -2), never over the one edited
    function textHash(t) {   // FNV-1a and the length: tells two files apart, never sent anywhere
      var h = 2166136261;
      for (var i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); }
      return (h >>> 0).toString(36) + '.' + t.length;
    }
    // the reader's map a file is: the same name and the same text as now or as first added; a map kept by an older version
    // (no src) by its name alone, its src then taken from the file added; one gone to the site is not theirs here
    function mineMatch(name, text, h) {
      h = h || textHash(text);
      return Object.keys(mine).map(function (k) { return mine[k]; })
        .filter(function (r) { return !r.site && r.file === name && (r.text === text || (r.src ? r.src === h : true)); })[0] || null;
    }
    function mineAdd(name, text, d, id, group, named) {   // group: the reader's group it was added into (undefined: where it was, else at the top); named: the name a new map takes in place of its file's
      var h = textHash(text), old = id ? mine[id] : mineMatch(name, text, h);
      var back = !id && old && old.text !== text && old.src === h;   // the file as first added, the map since edited: the edits kept (an older map, matched by name alone, takes the new file)
      var r = { id: old ? old.id : newId(), title: old ? old.title : freeTitle(named || nameIn(text) || name.replace(/\.(graphml|xml|sbgn|nwt|sbml)$/i, ''), group || '', fmtOfText(text)),
        file: old ? old.file : name, text: back ? old.text : text, svg: back ? old.svg : d.svg, width: back ? old.width : d.width, height: back ? old.height : d.height,
        at: back ? old.at : Date.now(), src: old ? old.src || (id ? undefined : h) : h, hidden: false, group: group !== undefined ? group : old && old.group || '' };
      if (old && old.site) ['site', 'path', 'sha', 'saved', 'siteTitle'].forEach(function (k) { r[k] = old[k]; });   // on GitHub already: its file there, its new text sent once connected
      if (old && old.from) r.from = old.from;   // a copy from GitHub (moveOut), changed in the folder: still where it came from
      if (old && old.mapId) r.mapId = old.mapId;   // the same map: its ID
      return minePut(r).then(function () { return old && old.hidden ? folderMove(r.id, false) : null; }).then(function () { return r; });   // out of Deleted: its folder file too
    }
    // Files being added, shown at once in the list where they will stand (addPaint, after every list built): each file a
    // grey row with a small spinner after the group's maps, the group's heading counting adding k of n; a row goes when
    // its map is in the list (without a token one after another, with one all at once after the commit); a file not
    // added stays a red row with its reason until clicked. Shown only once adding takes longer than ADD_AFTER, so a
    // quick pick never flashes. Not while searching, nor under a closed group (the count stays on its heading)
    var adding, ADD_AFTER;
    function __run15() {   // run at start, in order (__start)
    adding = [], ADD_AFTER = 300;
    }   // { group, rows: [{ name, f, why }], n, done, shown }
    function addPaint() {
      var box = document.getElementById('m2-list');
      if (!box) return;
      Array.prototype.forEach.call(box.querySelectorAll('.m2-item.m2-wait, .m2-pend-n'), function (x) { x.remove(); });
      Array.prototype.forEach.call(box.querySelectorAll('.m2-empty[hidden]'), function (x) { x.hidden = false; });   // only addPaint hides them
      adding = adding.filter(function (b) { return b.rows.length || b.done < b.n; });
      if (document.getElementById('m2-search').value.trim()) return;
      var count = {};
      adding.forEach(function (b) { if (b.shown && b.done < b.n) { var c = count[b.group] = count[b.group] || [0, 0]; c[0] += b.done; c[1] += b.n; } });
      adding.forEach(function (b) {
        if (!b.shown) return;
        var g = b.group, head = g ? box.querySelector('.m2-group:not(.m2-link-group)[data-group="' + CSS.escape(g) + '"]') : null;
        if (g && !head) return;   // its heading being renamed: back at the next list
        if (head && count[g] && !head.querySelector('.m2-pend-n')) head.appendChild(Object.assign(document.createElement('span'), { className: 'm2-pend-n', textContent: 'adding ' + count[g][0] + ' of ' + count[g][1] }));
        if (head && head.classList.contains('m2-shut')) return;
        var maps = box.querySelectorAll('.m2-map:not(.m2-binned)[data-group="' + CSS.escape(g) + '"]' + (g ? '' : '.m2-mine'));
        var at = box.querySelectorAll('.m2-wait[data-group="' + CSS.escape(g) + '"]'), empty = g && box.querySelector('.m2-empty[data-group="' + CSS.escape(g) + '"]');
        at = at.length ? at[at.length - 1] : maps.length ? maps[maps.length - 1] : empty || head;
        if (empty) empty.hidden = true;
        b.rows.forEach(function (r) {
          var row = document.createElement('div');
          row.className = 'm2-item m2-wait' + (g ? ' m2-sub' : '') + (r.why ? ' m2-wait-bad' : '');
          row.setAttribute('data-group', g);   // a file dropped on it goes into its group
          row.title = r.why ? r.name + ' not added (' + r.why + '). Click to dismiss.' : 'Adding ' + r.name;
          if (!r.why) row.appendChild(Object.assign(document.createElement('span'), { className: 'm2-spin' }));
          row.appendChild(Object.assign(document.createElement('span'), { className: 'm2-name', textContent: r.name.replace(/\.(graphml|xml|sbgn|nwt|sbml)$/i, '') }));
          if (r.why) {
            row.appendChild(Object.assign(document.createElement('span'), { className: 'm2-wait-why', textContent: r.why }));
            row.addEventListener('click', function () { var i = b.rows.indexOf(r); if (i >= 0) b.rows.splice(i, 1); addPaint(); });
          }
          if (at) at.after(row); else box.insertBefore(row, box.firstChild);   // in no group and none of theirs yet: the list's top
          at = row;
        });
      });
    }
    function unreadWhy(name) {   // why a file of a kind the editor does not read is not added, by its ending
      var x = (/\.([a-z0-9]+)$/i.exec(name) || [])[1], k = x && { gpml: 'GPML (WikiPathways, PathVisio)', json: 'JSON', pdf: 'PDF', png: 'PNG', svg: 'SVG', jpg: 'JPEG', jpeg: 'JPEG', txt: 'text', csv: 'CSV', tsv: 'TSV', cys: 'Cytoscape', owl: 'BioPAX' }[x.toLowerCase()];
      return k ? k + ' is not read by this editor' : 'not a map file this editor reads (GraphML, CellDesigner, SBGN-ML, SBML, a MINERVA zip or a COMBINE archive)';
    }
    function addFiles(list, group, proj) {   // a reader's files, drawn and kept; group: Add map or a drop on a group of theirs; proj: a MINERVA project's or COMBINE archive's maps (openZip)
      list = Array.prototype.slice.call(list);   // the picker's list empties when it is reset
      var picked = list.filter(function (f) { return /\.(graphml|xml|sbgn|nwt|sbml)$/i.test(f.name) || (!proj && /\.(zip|omex)$/i.test(f.name)); });
      var unread = proj ? [] : list.filter(function (f) { return picked.indexOf(f) < 0; });   // a kind the editor does not read (a drop takes any file): its red row, never nothing
      if (!picked.length && !unread.length) return Promise.resolve();
      var gh = repo() && token(), last = null, top = null, out = [];   // with a token: all drawn first, then sent in one commit; top: a project's top level
      var b = { group: group || '', rows: picked.map(function (f) { return { name: f.name, f: f }; }).concat(unread.map(function (f) { return { name: f.name, f: f, why: unreadWhy(f.name) }; })), n: picked.length, done: 0, shown: false };
      adding.push(b);
      if (group && V.closed[group]) { delete V.closed[group]; V.saveClosed(); }
      var timer = setTimeout(function () { b.shown = true; V.refreshMine(); }, ADD_AFTER);
      var topNamed = function (f, t) {   // a project's top level whose file says only what it is (map.xml, overview.xml, basemap.xml, no name inside): named after the zip, as its group is
        if (!proj || !group || f.zipPath !== proj.maps[0].path) return '';
        return /^(map|overview|basemap)$/i.test((nameIn(t) || f.name.replace(/\.(graphml|xml|sbgn|nwt|sbml)$/i, '')).trim()) ? group : '';
      };
      var rowOf = function (f) { return b.rows.filter(function (r) { return r.f === f; })[0]; };
      var gone = function (f) { var r = rowOf(f); if (r) b.rows.splice(b.rows.indexOf(r), 1); };
      var why = function (f, e) { var r = rowOf(f), w = e && e.message ? e.message : String(e); if (r) r.why = w; else b.rows.push({ name: f.name, f: f, why: w }); };
      return picked.reduce(function (p, f) {
        if (/\.(zip|omex)$/i.test(f.name) && !f.zipPath) return p.then(function () { return openZip(f); }).then(function () { gone(f); b.done++; }, function (e) { why(f, e); b.done++; });   // a group of its own, added on its own
        return p.then(function () { return f.text(); }).then(sbUpAuto).then(function (t) {
          var drawn = (f.drawn ? Promise.resolve(f.drawn) : drawText(t, null, 'adding')).catch(function (e) { var x = xmlBroken(t); throw x ? new Error(x) : e; });   // a project's maps drawn already (openZip); a file that is not XML said so, not by the reader that stopped on it
          if (gh) return drawn.then(function (d) {   // with a token: to the site, shown from here until built
            var ext = siteExt(t), title = freeTitle(topNamed(f, t) || nameIn(t) || f.name.replace(/\.(graphml|xml|sbgn|nwt|sbml)$/i, ''), group || '', fmtOfText(t), out.filter(function (o) { return fmtOfText(o.t) === fmtOfText(t); }).map(function (o) { return o.title; }));
            if (!ext) throw new Error(siteWhy(t));
            out.push({ f: f, d: d, t: t, ext: ext, title: title });
            b.done++; if (b.shown) addPaint();
          });
          var again = !proj && mineMatch(f.name, t);   // the same file added before: the map it brings back, said, as a reader adding the original to start over would otherwise get their edits back unawares
          var back = !!(again && again.hidden);   // out of Deleted: said so, as the map comes back with what it held
          if (back) again = null;
          return drawn.then(function (d) { return mineAdd(f.name, t, d, proj ? newId() : null, group || undefined, topNamed(f, t)); }).then(function (r) {   // a project's map always a map of its own
            if (back) noteSay('Brought back from Deleted: ' + r.title + '.');
            else if (again) noteSay(again.text !== t && again.src === textHash(t) ? 'Already in your maps, with your changes: ' + r.title + '.' : 'Already in your maps: ' + r.title + '.');
            else mapsLeftSay(r.title, t);
            if (proj) proj.ids[f.zipPath] = r.id;
            if (proj && f.zipPath === proj.maps[0].path) top = r.id;
            last = r.id; gone(f); b.done++; if (b.shown) V.refreshMine();   // the map in the list, its row gone
            return toFolder(r.id, r.file, r.text).catch(function (e) { why(f, new Error('kept in this browser only (folder: ' + (e && e.message ? e.message : e) + ')')); });
          });
        }).catch(function (e) { why(f, e); b.done++; });
      }, Promise.resolve()).then(function () {
        if (!out.length) return;
        var order = siteOrder(group);
        return toSiteMany(out.map(function (o) { return { title: o.title, ext: o.ext, text: o.t, group: group, order: order++ }; }), proj && siteProject(proj, out.map(function (o) { return o.f.zipPath; }))).then(function (ss) {
          return out.reduce(function (p, o, i) {   // a part GitHub refused said, the parts sent kept
            if (ss[i].err) { why(o.f, ss[i].err); return p; }
            var r = { id: newId(), title: o.title, file: o.f.name, text: o.t, svg: o.d.svg, width: o.d.width, height: o.d.height, at: Date.now(), hidden: false, group: group || '' };
            return p.then(function () { return minePut(onSite(r, ss[i], o.title)); }).then(function () { last = r.id; if (proj && o.f.zipPath === proj.maps[0].path) top = r.id; gone(o.f); mapsLeftSay(o.title, o.t); }, function (e) { why(o.f, e); });
          }, Promise.resolve());
        }).catch(function (e) { out.forEach(function (o) { if (rowOf(o.f) && !rowOf(o.f).why) why(o.f, e); }); });
      }).then(function () { if (proj && !gh) return keepProject(proj); }).then(fin, function (e) { b.rows.forEach(function (r) { if (!r.why) r.why = e && e.message ? e.message : String(e); }); fin(); });
      function fin() {
        clearTimeout(timer);
        b.done = b.n;
        b.rows = b.rows.filter(function (r) { return r.why; });   // only what was not added stays, in red
        b.shown = b.rows.length > 0;
        if (proj && !last) mineGroupsSet(mineGroups().filter(function (x) { return x !== group; }));   // nothing of the project landed (GitHub refused the commit): no empty group left
        V.refreshMine();
        if (proj && !gh) proj.maps.forEach(function (m) {   // the top level first, its submaps after in the zip's order (the list would sort them by name); placeMap reads the list as last made
          if (proj.ids[m.path]) { V.placeMap(keyIn(proj.ids[m.path]), group); V.refreshMine(); }   // the record's key in the list (its ID where it is its own)
        });
        if (last) V.go(top || last);   // a project's top level shown
        if (proj) { recsNow = null; projRecs(); }   // its record read for the top level mark and the pack
      }
    }
    // A zip is taken only as a MINERVA project in CellDesigner or SBGN-ML, an .omex as a COMBINE archive (minerva.js):
    // one new group of the reader's, named after the zip (a second of the same name numbered), its top level first and its submaps after under their file names.
    // Its pictures and its other files are kept the way its maps are, with the project's record (which map came from
    // which path of the zip, so a pack gives MINERVA the same names): with a token in the data repository, in the
    // commit of the maps (pictures in maps/glyphs/, where the build looks beside a map; the other files and the record
    // in maps/minerva/<record>/); else in this browser (store folder, key minerva:<record>), and with a folder in it as well (pictures in
    // glyphs/, the other files and the record in the hidden .viewer/minerva/<record>/). A picture of a name kept already
    // as another file is numbered and the maps' notes follow it. A zip that is not a project is refused whole, nothing added
    function openZip(f) {
      var gh = repo() && token();
      return f.arrayBuffer().then(unzip).then(function (es) {
        var p = minervaProject(es);
        return settleGlyphs(p, gh ? siteGlyphs() : localGlyphs()).then(function () {
          Object.keys(p.glyphs).forEach(function (g) { held[g] = p.glyphs[g]; });   // its maps drawn with them before any store has them
          var files = p.maps.map(function (m) {   // a map an archive lists with another ending (or none) added as .xml, as it is read by its content
            var n = m.path.split('/').pop(); if (!/\.(graphml|xml|sbgn|nwt|sbml)$/i.test(n)) n += '.xml';
            var x = new File([m.text], n, { type: 'text/xml' }); x.zipPath = m.path; return x;
          });
          return files.reduce(function (q, x, i) {   // every map drawn before anything is added: a map that cannot be drawn refuses the whole zip
            return q.then(function () { return drawText(p.maps[i].text, null, 'adding'); }).then(function (d) { x.drawn = d; }, function (e) {
              throw new Error('the map ' + x.name.replace(/\.(graphml|xml|sbgn|nwt|sbml)$/i, '') + ' cannot be drawn (' + (e && e.message ? e.message : e) + ')');
            });
          }, Promise.resolve()).then(function () {
            var base = f.name.replace(/\.(zip|omex)$/i, '').replace(/["\\]/g, '').trim() || (p.omex ? 'COMBINE archive' : 'MINERVA project'), g = base;
            for (var k = 2; !mineValid(g); k++) g = base + ' ' + k;
            mineGroupsSet([g].concat(mineGroups()));   // first of the reader's groups, as Add group makes one
            p.rec = 'mz-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); p.zip = f.name; p.size = f.size; p.ids = {};
            return addFiles(files, g, p);
          });
        });
      });
    }
    function bytes64(d) { var s = ''; for (var i = 0; i < d.length; i += 0x8000) s += String.fromCharCode.apply(null, d.subarray(i, i + 0x8000)); return btoa(s); }
    function siteGlyphs() {   // the pictures in maps/glyphs/ on GitHub: name -> blob sha (none yet: none)
      var got = api('/contents/maps/glyphs?ref=main').then(function (r) { return r.status === 404 ? [] : ghJson(r); }).then(function (d) { return dirWhole('maps/glyphs', d).then(function (y) { return y || d; }); }).then(function (d) {
        var o = {}; (Array.isArray(d) ? d : []).forEach(function (x) { o['glyphs/' + x.name] = x.sha; }); return o;
      });
      return function (n) { return got.then(function (o) { return o[n] || null; }); };
    }
    function folderGlyphs() {   // the pictures in the folder's glyphs/ (no folder, or none there: none)
      var dir = (V.folderName() ? folder() : Promise.resolve(null)).then(function (f) { return f && f.dir.getDirectoryHandle('glyphs'); }).catch(function () { return null; });
      return function (n) {
        return dir.then(function (d) { return d && d.getFileHandle(n.slice(7)); }).then(function (h) { return h && h.getFile(); })
          .then(function (fl) { return fl && fl.arrayBuffer(); }).then(function (a) { return a ? bytesSha(new Uint8Array(a)) : null; }).catch(function () { return null; });
      };
    }
    // a picture a map's notes name (glyphs/x.png), for its drawing (celldesigner.js cdPicsFor): an SVG of the same name
    // first, drawn in its place; from the first place that has it: a zip opened on this page (held), GitHub's maps/glyphs/
    // with a token, the folder's glyphs/, the projects this browser keeps. A Blob of its type, or null
    var held, ghPics, storedAll, picShas;   // picShas: a picture read from GitHub by its blob sha, as base64, once a page
    function __run30() {   // run at start, in order (__start)
    held = {}; ghPics = null; storedAll = null; picShas = {}; recsNow = null; recIds = null; recErr = null; mgMemo = null; packing = false;
    try { packedGroups = JSON.parse(localStorage.getItem('atlas-minerva-groups') || '[]'); } catch (e) { packedGroups = []; }
    if (!Array.isArray(packedGroups)) packedGroups = [];
    cdPicSource(picRead, function (t) { return glyphsNamed(t.replace(/&(lt|gt|quot|apos|amp);/g, function (m, e) { return { lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' }[e]; })); }, picKeep);
    followed = {}; picQ = Promise.resolve();
    }
    // a picture put on here (celldesigner.js cdPicKeep, from Properties, the menu or a drop): PNG or SVG by its bytes,
    // named after its file (letters, digits, dot, dash and underscore kept) and numbered when another picture of that
    // name is kept (an SVG and a PNG of one name count as one, as a note naming x.png draws x.svg), and kept at once where
    // the maps are kept, before the map naming it is saved, so a note never names a picture that is nowhere: on this page,
    // and with a token in GitHub's maps/glyphs/, else in this browser and in the folder when one is chosen. An SVG is kept
    // as SVG (its PNG made only when a MINERVA zip or COMBINE archive is written); the note always names the PNG, as MINERVA reads it.
    // Gives { note, file, type, bytes }; refused with the reason (not a picture, GitHub refusing it)
    var followed, picQ;
    // the keeps and follows one after another: two at once (two drops) would read the same free name and the same browser
    // record, the second write losing the first picture; on GitHub two writes at once to one branch are refused
    function inTurn(fn) { var p = picQ.then(fn); picQ = p.catch(function (e) { failed("own.js inTurn", e); }); return p; }
    function picKeep(f) { return inTurn(function () { return keepNow(f); }); }
    function keepNow(f) {
      return f.arrayBuffer().then(function (a) {
        var d = new Uint8Array(a), png = d.length > 8 && d[0] === 0x89 && d[1] === 0x50 && d[2] === 0x4e && d[3] === 0x47;
        var svg = !png && /<svg[\s>]/i.test(new TextDecoder().decode(d.subarray(0, 65536)));
        if (!png && !svg) throw new Error(f.name + ' is not a PNG or SVG');
        var stem = f.name.replace(/\.[^.]*$/, '').replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^[-.]+|-+$/g, '') || 'image', ext = png ? '.png' : '.svg', other = png ? '.svg' : '.png';
        var gh = repo() && token(), look = gh ? siteGlyphs() : localGlyphs();
        return bytesSha(d).then(function (sha) {
          var free = function (k) {
            var s = 'glyphs/' + (k < 2 ? stem : stem + '-' + k);
            return Promise.all([look(s + ext), look(s + other)]).then(function (r) { return (!r[0] || r[0] === sha) && !r[1] ? { s: s, there: r[0] === sha } : free(k < 2 ? 2 : k + 1); });
          };
          return free(1);
        }).then(function (n) {
          var file = n.s + ext;
          held[file] = d;
          return (n.there ? Promise.resolve() : picStore(file, d, gh)).then(function () { return { note: n.s + '.png', file: file, type: png ? 'image/png' : 'image/svg+xml', bytes: d }; });
        });
      });
    }
    // a picture kept where the maps are: with a token GitHub's maps/glyphs/ (a failure refuses it), else this browser (its
    // record minerva:mz-pictures, beside the zips' records, read by storedPic) and the folder's glyphs/ when one is chosen
    function picStore(file, d, gh) {
      if (gh) {   // a file of that name already there is the same picture (picKeep's free name, follow's lookup missed it): left as it is
        var at = '/contents/' + ghPath(filePath('maps', file));
        return api(at + '?ref=main').then(function (r) {
          if (r.ok) return;
          return api(at, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: 'Image: ' + file, content: bytes64(d), branch: 'main' }) }).then(ghJson);
        }).then(function () { ghPics = null; }, function (e) { throw new Error('image not saved to GitHub (' + (e && e.message ? e.message : e) + ')'); });
      }
      return picInBrowser(file, d).then(function () { return picToFolder(file, d); });
    }
    function picInBrowser(file, d) {   // the record minerva:mz-pictures alone (moveOut into this browser: no folder written)
      var blob = new Blob([d]);
      return V.draftDo('readonly', function (st) { return st.get('minerva:mz-pictures'); }, 'folder').then(function (r) {
        r = r || { id: 'mz-pictures', glyphs: {} }; r.glyphs[file] = blob; r.at = Date.now(); storedAll = null;
        return V.draftDo('readwrite', function (st) { return st.put(r, 'minerva:mz-pictures'); }, 'folder');
      }).catch(function (e) { throw new Error('image not kept in this browser (' + (e && e.message ? e.message : e) + ')'); });   // refused: else the note names an image gone after a reload
    }
    function picToFolder(file, d) {
      if (!V.folderName()) return Promise.resolve();
      return folder().then(function (f) {
        if (!f) return;
        return f.dir.queryPermission({ mode: 'readwrite' }).then(function (perm) { if (perm === 'granted') return putIn(f.dir, file, d); });
      }).catch(function (e) { warn('Image ' + file + ' not saved to the folder (' + (e && e.message ? e.message : e) + ').'); });
    }
    function putIn(dir, path, data) {   // a file at a path under dir, its folders made
      var parts = path.split('/'), name = parts.pop();
      return parts.reduce(function (q, x) { return q.then(function (d) { return d.getDirectoryHandle(x, { create: true }); }); }, Promise.resolve(dir))
        .then(function (d) { return d.getFileHandle(name, { create: true }); }).then(function (h) { return h.createWritable(); })
        .then(function (w) { return w.write(data).then(function () { return w.close(); }); });
    }
    function picRead(n, quiet) {   // quiet: read only, the picture not copied where the maps are now (a pack writes nothing)
      var svg = n.replace(/\.png$/i, '.svg'), names = svg !== n ? [svg, n] : [n];
      return names.reduce(function (q, m) { return q.then(function (b) { return b || picFrom(m, quiet); }); }, Promise.resolve(null));
    }
    function picFrom(n, quiet) {
      var follow = quiet ? function (x, b) { return b; } : followTo;
      var type = /\.svg$/i.test(n) ? 'image/svg+xml' : 'image/png', blob = function (d) { return d ? new Blob([d], { type: type }) : null; };
      if (Object.prototype.hasOwnProperty.call(held, n)) return Promise.resolve(blob(held[n]));
      var tok = repo() && token();
      if (tok && !ghPics) { ghPics = siteGlyphs(); setTimeout(function () { ghPics = null; }, 60000); }   // the listing read once a minute at most
      var fromGh = tok ? ghPics(n).then(function (sha) {   // by its sha: from the pack of a first opening (privPack), or read once on this page
        if (!sha) return null;
        var k = privPk && privPk.take(sha, true), one = function () { return api('/git/blobs/' + sha).then(ghJson).then(function (d) { return (d.content || '').replace(/\s/g, ''); }); };
        var b = picShas[sha] || (picShas[sha] = k ? k.then(function (v) { return v === null ? one() : v; }) : one());
        b.catch(function () { if (picShas[sha] === b) delete picShas[sha]; });
        return b.then(function (b64) { return blob(b64Bytes(b64)); });
      }) : Promise.resolve(null);
      return fromGh.catch(function () { return null; }).then(function (b) {
        if (b) return b;
        return (V.folderName() && /^glyphs\/[^/]+$/.test(n) ? folder() : Promise.resolve(null)).then(function (f) { return f && f.dir.getDirectoryHandle('glyphs'); }).then(function (d) { return d && d.getFileHandle(n.slice(7)); })
          .then(function (h) { return h && h.getFile(); }).then(function (fl) { return fl ? follow(n, blob(fl), 'folder') : null; }).catch(function () { return null; });
      }).then(function (b) { return b || storedPic(n).then(function (d) { return d && follow(n, blob(d), 'browser'); }).catch(function () { return null; }); });
    }
    // a picture found below where the maps are kept now (a token connected, a folder chosen after it was put on): copied
    // there once per page, so the build and the folder have it as they have the map naming it
    function followTo(n, b, from) {
      var gh = repo() && token(), to = gh ? 'gh' : V.folderName() && from === 'browser' ? 'folder' : null;
      if (to && !followed[n]) {
        followed[n] = 1;
        inTurn(function () { return b.arrayBuffer().then(function (a) { var d = new Uint8Array(a); return to === 'gh' ? picStore(n, d, true) : picToFolder(n, d); }); })
          .catch(function (e) { followed[n] = 0; warn('Image ' + n + ' not moved with its map (' + (e && e.message ? e.message : e) + ').'); });
      }
      return b;
    }
    // without a token: the pictures kept in the folder, else on this page or in this browser (two zips naming the same
    // picture, as HIDmap's and AsthmaMap's overview.png: the second numbered)
    function localGlyphs() {
      var f = folderGlyphs();
      return function (n) {
        return f(n).then(function (s) {
          if (s) return s;
          if (Object.prototype.hasOwnProperty.call(held, n)) return bytesSha(held[n]);
          return storedPic(n).then(function (b) { return b && b.arrayBuffer().then(function (a) { return bytesSha(new Uint8Array(a)); }); });
        });
      };
    }
    function storedPic(n) {   // a picture of the projects this browser keeps: the store read once for a batch of names
      if (!storedAll) { storedAll = V.draftDo('readonly', function (st) { return st.getAll(keysFrom('minerva:')); }, 'folder').catch(function () { return []; }); setTimeout(function () { storedAll = null; }, 2000); }
      return storedAll.then(function (all) {
        var r = (all || []).filter(function (x) { return x && /^mz-/.test(x.id || '') && x.glyphs && x.glyphs[n]; })[0];
        return r ? r.glyphs[n] : null;
      });
    }
    function projectRecord(p, maps) { return JSON.stringify({ zip: p.zip, maps: maps, glyphs: Object.keys(p.glyphs), kept: Object.keys(p.kept) }, null, 1) + '\n'; }
    // with a token: the project's files for the commit of its maps (toSiteMany): its pictures and other files as blobs
    // made first, the record from the maps' ids on the site (paths: the zip path of each map sent, in the order sent)
    function siteProject(p, paths) {
      var at = filePath('maps/minerva', p.rec) + '/', files = [];
      Object.keys(p.glyphs).forEach(function (g) { files.push({ path: filePath('maps', g), data: p.glyphs[g] }); });
      Object.keys(p.kept).forEach(function (k) { files.push({ path: at + k, data: p.kept[k] }); });
      return {
        blobs: function () {
          return files.reduce(function (q, x) {
            return q.then(function (out) { return ghPost('/git/blobs', { content: bytes64(x.data), encoding: 'base64' }).then(function (b) { out.push({ path: x.path, mode: '100644', type: 'blob', sha: b.sha }); return out; }); });
          }, Promise.resolve([]));
        },
        record: function (ids) {
          var maps = paths.map(function (pa, i) { p.ids[pa] = ids[i]; return { id: ids[i], path: pa }; });
          return { path: at + 'record.json', mode: '100644', type: 'blob', content: projectRecord(p, maps) };
        }
      };
    }
    // without a token: the project in this browser, and in the folder when one is chosen
    function keepProject(p) {
      var maps = p.maps.filter(function (m) { return p.ids[m.path]; }).map(function (m) { return { id: p.ids[m.path], path: m.path, file: mine[p.ids[m.path]].file }; });
      if (!maps.length) return Promise.resolve();
      var blobs = function (o) { var r = {}; Object.keys(o).forEach(function (k) { r[k] = new Blob([o[k]]); }); return r; };
      var rec = { id: p.rec, zip: p.zip, size: p.size, maps: maps, glyphs: blobs(p.glyphs), kept: blobs(p.kept), at: Date.now() };
      return V.draftDo('readwrite', function (st) { return st.put(rec, 'minerva:' + rec.id); }, 'folder')   // beside the folder's record, under keys of their own: no new store, so the database keeps its version
        .then(function () { storedAll = null; })   // the last read of the store no longer holds it
        .catch(function (e) { warn('Images of ' + p.zip + ' not kept in this browser (' + (e && e.message ? e.message : e) + ').'); })
        .then(function () { return folderProject(p, maps); });
    }
    function folderProject(p, maps) {
      if (!V.folderName()) return Promise.resolve();
      return folder().then(function (f) {
        if (!f) return;
        return f.dir.queryPermission({ mode: 'readwrite' }).then(function (perm) {
          if (perm !== 'granted') return;
          var at = '.viewer/minerva/' + p.rec + '/', all = Object.keys(p.glyphs).map(function (g) { return [g, p.glyphs[g]]; })
            .concat(Object.keys(p.kept).map(function (k) { return [at + k, p.kept[k]]; }), [[at + 'record.json', projectRecord(p, maps)]]);
          return all.reduce(function (q, x) { return q.then(function () { return putIn(f.dir, x[0], x[1]); }); }, Promise.resolve());
        });
      }).catch(function (e) { warn('Images of ' + p.zip + ' not saved to the folder (' + (e && e.message ? e.message : e) + ').'); });
    }
    // a zip found in the folder (core.js syncFolder): opened with no undo step (the page's own scan, not the reader's
    // act), and not when this browser keeps a project from a zip of that name and size (the folder chosen again)
    function openZipFolder(file) {
      return V.draftDo('readonly', function (st) { return st.getAll(keysFrom('minerva:')); }, 'folder').catch(function () { return []; }).then(function (all) {
        if ((all || []).some(function (r) { return r && /^mz-/.test(r.id || '') && r.zip === file.name && r.size === file.size; })) return;
        return addFiles([file], '');
      });
    }
    // ---------- Download as MINERVA zip and as COMBINE archive ----------
    // The projects opened from zips (their records: which map came from which path of the zip, the zip's other files),
    // read where the maps are kept: with a token GitHub's maps/minerva/<record>/, else this browser (its key minerva:mz-...).
    // [{ id, maps: [{ id, path }], kept: { path: () => bytes } }], read once a minute at most
    var recsNow, recIds, recErr, mgMemo, packing, packedGroups;
    function projRecs() {
      if (recsNow) return recsNow;
      var gh = repo() && token();
      if (!gh) recErr = null;   // GitHub not read: an earlier failure there no longer refuses a pack
      // a record's map as this list has it: by its id where this browser opened the zip, else (another browser, data
      // cleared: the folder's maps added under new ids) by its file name, each of the list's maps taken once
      var claimed = {};
      var asListed = function (x) {
        var c = mine[x.id];
        if (!c && x.file) { var k = Object.keys(mine).filter(function (i) { return mine[i].file === x.file && !claimed[i]; })[0]; c = k ? mine[k] : null; }
        if (c) claimed[c.id] = 1;
        return { id: c ? c.site || c.id : x.id, also: x.id, path: x.path };
      };
      var bytesOfBlob = function (b) { return function () { return b.arrayBuffer().then(function (a) { return new Uint8Array(a); }); }; };
      var fromGh = function () {   // maps/minerva/ as one tree (from the root's, as a listing stops at 1,000), then each record.json
        var blobOf = function (sha) { return function () { return api('/git/blobs/' + sha).then(ghJson).then(function (d) { return Uint8Array.from(atob((d.content || '').replace(/\s/g, '')), function (c) { return c.charCodeAt(0); }); }); }; };
        var under = function (sha, name) { return api('/git/trees/' + sha).then(ghJson).then(function (t) { return (t.tree || []).filter(function (f) { return f.path === name && f.type === 'tree'; })[0] || null; }); };
        return api('/git/ref/heads/main').then(ghJson).then(function (ref) { return api('/git/commits/' + ref.object.sha).then(ghJson); })
          .then(function (c) { return under(c.tree.sha, 'maps'); }).then(function (m) { return m && under(m.sha, 'minerva'); }).then(function (d) {
          return d ? api('/git/trees/' + d.sha + '?recursive=1').then(ghJson) : { tree: [] };
        }).then(function (tr) {
          if (tr.truncated) throw new Error('too many zip records to read at once');
          var recs = {};
          (tr.tree || []).forEach(function (x) { if (x.type !== 'blob') return; var k = x.path.indexOf('/'); if (k > 0) (recs[x.path.slice(0, k)] = recs[x.path.slice(0, k)] || {})[x.path.slice(k + 1)] = x.sha; });
          return Promise.all(Object.keys(recs).map(function (id) {
            var files = recs[id];
            if (!files['record.json']) return null;
            return blobOf(files['record.json'])().then(function (d) {
              var r = JSON.parse(new TextDecoder().decode(d)), kept = {};
              (r.kept || []).forEach(function (k) { if (files[k]) kept[k] = blobOf(files[k]); });
              return { id: id, maps: r.maps || [], kept: kept };
            }).catch(function () { return null; });   // one record that cannot be read left out: the others still count
          }));
        });
      };
      var fromBrowser = function () {
        return V.draftDo('readonly', function (st) { return st.getAll(keysFrom('minerva:')); }, 'folder').then(function (all) {
          return (all || []).filter(function (r) { return r && /^mz-/.test(r.id || '') && Array.isArray(r.maps); }).map(function (r) {
            var kept = {}; Object.keys(r.kept || {}).forEach(function (k) { kept[k] = bytesOfBlob(r.kept[k]); });
            return { id: r.id, maps: r.maps.map(asListed), kept: kept };
          });
        }).catch(function () { return []; });
      };
      var fromFolder = function () {   // .viewer/minerva/<record>/ beside the maps (another browser, or this one's data cleared)
        if (!V.folderName()) return Promise.resolve([]);
        var file = function (d, path) { return path.split('/').slice(0, -1).reduce(function (q, x) { return q.then(function (h) { return h.getDirectoryHandle(x); }); }, Promise.resolve(d)).then(function (h) { return h.getFileHandle(path.split('/').pop()); }).then(function (h) { return h.getFile(); }); };
        return folder().then(function (f) { return f && f.dir.getDirectoryHandle('.viewer').then(function (v) { return v.getDirectoryHandle('minerva'); }); }).then(function (m) {
          if (!m) return [];
          var it = m.values(), out = [];
          return (function next() { return it.next().then(function (x) { if (x.done) return out; if (x.value.kind === 'directory') out.push(x.value); return next(); }); })().then(function (ds) {
            return Promise.all(ds.map(function (d) {
              return file(d, 'record.json').then(function (fl) { return fl.text(); }).then(function (tx) {
                var r = JSON.parse(tx), kept = {};
                (r.kept || []).forEach(function (k) { kept[k] = function () { return file(d, k).then(function (fl) { return fl.arrayBuffer(); }).then(function (a) { return new Uint8Array(a); }); }; });
                return { id: d.name, maps: (r.maps || []).map(asListed), kept: kept };
              }).catch(function () { return null; });
            }));
          });
        }).catch(function () { return []; });
      };
      // every place read, the same record (its id) taken from the first that has it: GitHub, this browser, the folder.
      // A GitHub read that fails is not kept: the next pack tries again and refuses with the reason (recErr)
      var got = Promise.all([gh ? fromGh().then(function (l) { recErr = null; return l; }, function (e) { recErr = e; return []; }) : Promise.resolve([]), fromBrowser(), fromFolder()]);
      recsNow = got.then(function (ls) {
        var seen = {}, l = [];
        ls.forEach(function (x) { (x || []).filter(Boolean).forEach(function (r) { if (!seen[r.id]) { seen[r.id] = 1; l.push(r); } }); });
        recIds = {}; l.forEach(function (r) { r.maps.forEach(function (m) { recIds[m.id] = r; if (m.also) recIds[m.also] = r; }); });
        mgMemo = null; V.refreshMine();
        if (recErr) recsNow = null;
        return l;
      });
      setTimeout(function () { recsNow = null; }, 60000);
      return recsNow;
    }
    function sameMap(x, m) { return x.id === m.id || x.also === m.id || (!!m.mine && x.id === stemOf(m)) || (!!mine[m.id] && !!mine[m.id].site && mine[m.id].site === x.id); }   // a record's map, by its id in any way of keeping
    function recOf(m) { var r = mine[m.id]; return recIds && (recIds[m.id] || (r && (recIds[r.id] || (r.site && recIds[r.site])))) || null; }   // the list's key (its ID), the record's id, or the site's file name
    function packedSaved() { try { localStorage.setItem('atlas-minerva-groups', JSON.stringify(packedGroups)); } catch (e) { failed("own.js packedSaved", e); } }
    // a MINERVA group: opened from a zip, a map in it naming a picture, or packed once in this browser
    function minervaGroup(g) {   // once per list made (the list's maps, the records)
      if (!g) return false;
      memoNow();
      if (!(g in mgMemo.g)) mgMemo.g[g] = packedGroups.indexOf(g) >= 0 || inGroup(g).some(function (m) { return recOf(m) || (m.mine && mine[m.id] && /Glyph:|<(?:\w+:)?image\b[^>]*\s(?:xlink:)?href=/.test(mine[m.id].text || '')); });
      return mgMemo.g[g];
    }
    function packFmt(m) { var f = m.mine ? (mine[m.id] ? fmtOfText(mine[m.id].text) : '') : fmtOf(m); return f === 'CellDesigner' || f === 'SBGN-ML' ? f : null; }
    function packable(ms) { var f = packFmt(ms[0]); return !!f && ms.every(function (m) { return packFmt(m) === f; }); }   // maps a pack takes: CellDesigner or SBGN-ML, all of one
    // the list's grey mark: the first map of a MINERVA group is its top level
    function memoNow() { if (!mgMemo || mgMemo.maps !== V.maps) mgMemo = { maps: V.maps, g: Object.create(null), first: Object.create(null), r: Object.create(null) }; }   // no inherited names: a group called constructor is a group
    function firstOf(g) { memoNow(); if (!(g in mgMemo.first)) mgMemo.first[g] = inGroup(g)[0] || null; return mgMemo.first[g]; }
    // the project holding g: the MINERVA group nearest it, taken up to a MINERVA group holding it while their maps come
    // from one zip (a group made inside a project, a map of it moved there); a project from another zip moved inside a
    // project stays its own
    function projectOf(g) {
      var p = null;
      for (var u = g; u; u = gUp(u)) if (minervaGroup(u)) { if (p && !oneZip(p, u)) break; p = u; }
      return p;
    }
    function oneZip(a, b) {   // two MINERVA groups of one project: no zip record between them tells them apart
      var ra = recsIn(a), rb = recsIn(b);
      return !ra.length || !rb.length || ra.some(function (r) { return rb.indexOf(r) >= 0; });
    }
    function recsIn(g) { memoNow(); if (!(g in mgMemo.r)) mgMemo.r[g] = inGroup(g).map(recOf).filter(function (r, i, a) { return r && a.indexOf(r) === i; }); return mgMemo.r[g]; }   // the zips its maps came from
    function isTop(m) { return !!m && !m.binned && !!m.group && !!recIds && firstOf(m.group) === m && projectOf(m.group) === m.group; }
    // Set as top level: the map moved first in the project's own group; one from a group made inside it changes
    // places with the top level, which goes first in that group, so the project keeps one map at its top. One undo step
    function canTop(m) { var p = !!m && !m.binned && !!m.group && !!recIds && projectOf(m.group); return !!p && firstOf(p) !== m && movable(m); }
    function topU(m) {
      var p = projectOf(m.group), old = firstOf(p), from = m.group;
      if (from === p || !old || !movable(old)) return moveU([m.id], p, true);
      var a = moveStep([m.id], p, true), b = null, both = a.fwd.then(function () { b = moveStep([old.id], from, true); return b.fwd; });   // the two moves one step of the undo
      listDid(function () { return both.then(function () { return b.undo(); }).then(function () { return a.undo(); }); }, function () { return Promise.resolve(a.redo()).then(function () { return b.redo(); }); });
      return both;
    }
    // a map's file name in the zip, with the ending .xml MINERVA reads a map by: the path it came with (a submap at the
    // root, a map of an archive's folder, goes there under its file's name), its file's name, else its name in the list
    function zipPath(m, rec, top) {
      var at = rec && rec.maps.filter(function (x) { return sameMap(x, m); })[0];
      var base = at ? at.path.split('/').pop().replace(/\.(xml|sbgn|sbml|graphml|nwt)$/i, '') + '.xml' : m.mine && mine[m.id] && mine[m.id].file ? mine[m.id].file.replace(/\.[^.]*$/, '') + '.xml' : bare(mapName(m)).replace(/[\/\\:*?"<>|]+/g, '-') + '.xml';
      return top ? base : 'submaps/' + base;
    }
    // a picture drawn into a PNG of px pixels, stretched to them as the editor draws it in its box: an SVG (its own
    // proportions given up, its viewBox kept) or a PNG of other proportions than its box
    function toPng(src, px) {
      return new Promise(function (ok, no) {
        var c = document.createElement('canvas'); c.width = px[0]; c.height = px[1];
        var g = c.getContext('2d'); if (!g) return no(new Error('too large for this browser to draw'));
        g.drawImage(src, 0, 0, px[0], px[1]);
        c.toBlob(function (b) { if (!b) return no(new Error('too large for this browser to draw')); b.arrayBuffer().then(function (a) { ok(new Uint8Array(a)); }); }, 'image/png');
      });
    }
    function svgSize(s) {   // an SVG's own size in units: its width and height, else its viewBox's, else the browser's 300 by 150
      var n = function (a) { var v = s && s.getAttribute(a) || ''; return /%/.test(v) ? 0 : parseFloat(v) || 0; }, vb = (s && s.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
      return n('width') && n('height') ? [n('width'), n('height')] : vb.length === 4 && vb[2] > 0 && vb[3] > 0 ? [vb[2], vb[3]] : [300, 150];
    }
    function svgPng(blob, px) {
      return blob.text().then(function (t) {
        var doc = new DOMParser().parseFromString(t, 'image/svg+xml'), s = doc.documentElement;
        if (!s || s.localName !== 'svg' || doc.getElementsByTagName('parsererror').length) throw new Error('not a readable SVG');
        if (!s.getAttribute('viewBox')) s.setAttribute('viewBox', '0 0 ' + svgSize(s).join(' '));
        s.setAttribute('width', px[0]); s.setAttribute('height', px[1]); s.setAttribute('preserveAspectRatio', 'none');
        var u = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(doc)], { type: 'image/svg+xml' }));
        return new Promise(function (ok, no) {
          var im = new Image();
          im.onload = function () { toPng(im, px).then(ok, no); };
          im.onerror = function () { no(new Error('not an SVG this browser can draw')); };
          im.src = u;
        }).then(function (d) { URL.revokeObjectURL(u); return d; }, function (e) { URL.revokeObjectURL(u); throw e; });
      });
    }
    function pngFitted(d, px) {
      return createImageBitmap(new Blob([d], { type: 'image/png' })).then(function (bm) { return toPng(bm, px).then(function (x) { bm.close(); return x; }); }, function () { throw new Error('not a PNG this browser can read'); });
    }
    // one CellDesigner or SBGN-ML map's Download as MINERVA zip, or with omex as COMBINE archive, for the viewer's
    // downloads of it (the map's menu, the list's, the Downloads window): [label, go, greyed] or null
    function zipOne(m, omex) { m = m && V.byId[m.id]; return m && !m.binned && packFmt(m) ? packItem('Download as ' + (omex ? 'COMBINE archive' : 'MINERVA zip'), function () { packZip([m], false, mapName(m), omex); }) : null; }
    // a menu's Download as MINERVA zip or COMBINE archive: while one is being made, both greyed, saying which, in place of a pop-up
    function packItem(label, go) { return packing ? ['Making the ' + packing + '...', go, true] : [label, go]; }
    // Download as MINERVA zip, or with omex as COMBINE archive (the same files, minerva.js packEntries, the ending .omex,
    // and beside each PNG made from an SVG the SVG itself, the image's master; MINERVA refuses a zip holding an SVG):
    // ms the maps in the list's order (a group's, one map, a selection), whole a group packed whole (its kept files go
    // back with it). The top level first: the group's first map if among them, else the first. Refused whole with the
    // reason; what is left out or changed on the way said once it is downloaded
    function packZip(ms, whole, name, omex) {
      if (packing) return;   // its menu item greyed meanwhile (packItem)
      var what = omex ? 'COMBINE archive' : 'MINERVA zip';
      packing = what; storedAll = null;   // the pictures this browser keeps read afresh: the last read may be up to 2 s old
      var said = [], fitted = [];
      ms = ms.filter(function (m) { return m && !m.binned; });
      var g = ms[0] && ms[0].group, first = g ? inGroup(g)[0] : null;
      if (first && ms.indexOf(first) > 0) ms = [first].concat(ms.filter(function (m) { return m !== first; }));
      return projRecs().then(function () {
        if (recErr) throw new Error('zip records not read from GitHub (' + (recErr.message || recErr) + '). Try again in a moment');
        return Promise.all(ms.map(function (m) { return textNow(m); }));
      }).then(function (texts) {
        var taken = { 'submaps/mapping.xml': 1 }, renamed = [];
        var maps = ms.map(function (m, i) {   // two maps of one file name (two copies of one zip): the second numbered, said
          var p0 = zipPath(m, recOf(m), i === 0), p = p0;
          for (var k = 2; taken[p.toLowerCase()]; k++) p = p0.replace(/\.xml$/i, '') + '-' + k + '.xml';
          taken[p.toLowerCase()] = 1;
          if (p !== p0) renamed.push(p);
          return { m: m, text: texts[i], title: mapName(m), path: p };
        });
        if (renamed.length) said.push('Numbered, so each name is used once: ' + renamed.join(', ') + '.');
        var cxs = [];
        maps.forEach(function (x) { minervaComplexes(x.text).forEach(function (n) { if (cxs.indexOf(n) < 0) cxs.push(n); }); });
        if (cxs.length) said.push('MINERVA opens it, but every download of the map and its image fail there while a complex carries a unit of information or is a multimer: ' + cxs.join(', ') + '. The file is unchanged.');
        var top = recOf(ms[0]) || ms.map(recOf).filter(Boolean)[0] || null;   // the project of the top level, else of the first map from a zip
        var plan = packPlan(maps), kept = {}, missing = [];
        if (plan.other.length) said.push('Images not in glyphs/ left as the map names them: ' + plan.other.join(', ') + '.');
        var others = ms.map(recOf).filter(function (r, i, a) { return r && r !== top && a.indexOf(r) === i; });
        if (whole && top) {
          kept = top.kept;
          missing = top.maps.filter(function (x) { return !ms.some(function (m) { return sameMap(x, m); }); }).map(function (x) { return x.path; });
          if (others.length && others.some(function (r) { return Object.keys(r.kept).length; })) said.push('Links of maps from another zip left out. Only the top map\'s links are kept.');
        } else if (ms.some(function (m) { var r = recOf(m); return r && Object.keys(r.kept).length; })) said.push('Links between maps left out. Download the whole folder to keep them.');
        var keptNames = Object.keys(kept);
        return keptNames.reduce(function (q, k) { return q.then(function (o) { return kept[k]().then(function (d) { o[k] = d; return o; }); }); }, Promise.resolve({})).then(function (keptBytes) {
          var linked = keptGlyphs(keptBytes), pics = {};
          var named = plan.map(function (n) { return n.name; });
          return named.concat(linked.filter(function (x) { return named.indexOf(x) < 0; })).reduce(function (q, gname) {
            return q.then(function () { return picRead(gname, true); }).then(function (b) {
              var n = plan.filter(function (x) { return x.name === gname; })[0];
              if (!b) { if (n) throw new Error(gname + ', named in ' + n.maps.join(', ') + ', was not found or not read'); return; }
              if (/svg/.test(b.type)) {
                var box = n && n.box || null;
                var master = omex ? b.arrayBuffer().then(function (a) { pics[gname.replace(/\.png$/i, '.svg')] = new Uint8Array(a); }) : Promise.resolve();   // the archive keeps the SVG, the master, beside its PNG (MINERVA refuses a zip holding an SVG: its zip PNG only)
                return master.then(function () { return box ? Promise.resolve(svgPixels(box)) : b.text().then(function (t) { return svgPixels(svgSize(new DOMParser().parseFromString(t, 'image/svg+xml').documentElement)); }); })
                  .then(function (px) { return svgPng(b, px); }).then(function (d) { pics[gname] = d; if (n && n.mixed) said.push(gname + ' is on boxes of different shapes. Its PNG fits the first one.'); },
                    function (e) { throw new Error(gname + ' not made into a PNG (' + e.message + ')'); });
              }
              return b.arrayBuffer().then(function (a) {   // MINERVA keeps a picture's proportions from the box's top-left corner: one of other proportions resampled to its box's, stretched as here
                var d = new Uint8Array(a), sz = pngSize(d), px = sz && n && n.box ? fitPixels(sz, n.box) : null;
                if (!sz) throw new Error(gname + ' is not a PNG');
                if (n && n.mixed) said.push(gname + ' is on boxes of different shapes. Its PNG fits the first one.');
                if (!px) { pics[gname] = d; return; }
                return pngFitted(d, px).then(function (x) { pics[gname] = x; fitted.push(gname.replace(/^glyphs\//, '')); }, function (e) { throw new Error(gname + ' not fitted to its box (' + e.message + ')'); });
              });
            });
          }, Promise.resolve()).then(function () {
            Object.keys(pics).forEach(function (x) { if (/\.png$/i.test(x) && pics[x].length > 5 * 1048576) said.push(x + ' is ' + (pics[x].length / 1048576).toFixed(1) + ' MB. MINERVA opens it, but its editor refuses images over 5 MB.'); });
            var e = packEntries(maps.map(function (x) { return { path: x.path, text: x.text }; }), pics, keptBytes, missing);
            if (fitted.length) said.push(fitted.length + ' image' + (fitted.length > 1 ? 's' : '') + ' stretched to ' + (fitted.length > 1 ? 'their boxes' : 'its box') + ' as shown here: ' + fitted.join(', ') + '.');
            if (e.z.length) said.push('Z-Index set from nesting: ' + e.z.join(', ') + '.');
            if (e.gone.length) said.push('Links to maps no longer in the folder left out: ' + e.gone.join(', ') + '.');
            return zip(e.entries);
          });
        });
      }).then(function (bytes) {
        var u = URL.createObjectURL(new Blob([bytes], { type: 'application/zip' })), a = document.createElement('a');
        a.href = u; a.download = (bare(name) || (omex ? 'COMBINE archive' : 'MINERVA project')).replace(/[\/\\:*?"<>|]+/g, '-') + (omex ? '.omex' : '.zip'); document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(u); }, 10000);
        packing = false;
        if (whole && name && packedGroups.indexOf(name) < 0) { packedGroups.push(name); packedSaved(); mgMemo = null; V.refreshMine(); }   // the group packed (its top level and every map inside it)
        if (said.length) warn(what + ' downloaded, with these changes:\n\n' + said.join('\n'));
      }, function (e) { packing = false; var r = String(e && e.message ? e.message : e); warn(what + ' not downloaded' + (/\.$/.test(r) ? ': ' + r : ' (' + r + ').')); })
        .catch(function (e) { packing = false; warn(what + ' downloaded, but something failed after it (' + (e && e.message ? e.message : e) + ').'); });
    }
    var picker;
    function __run16() {   // run at start, in order (__start)
    picker = document.createElement('input');
    picker.type = 'file'; picker.multiple = true; picker.accept = '.graphml,.xml,.sbgn,.nwt,.sbml,.zip,.omex'; picker.hidden = true;
    picker.addEventListener('change', function () { var l = Array.prototype.slice.call(picker.files), to = addTo; listMade(function () { return addFiles(l, to); }); picker.value = ''; });
    document.body.appendChild(picker);
    document.addEventListener('dragover', function (e) {
      if (!e.dataTransfer || Array.prototype.indexOf.call(e.dataTransfer.types, 'Files') < 0) return;
      e.preventDefault();
      fileMark(fileGroupAt(e.target));
      clearTimeout(fileOff); fileOff = setTimeout(function () { fileMark(null); }, 250);
    });
    document.addEventListener('dragleave', function (e) {   // out of the window: the marks gone at once (a busy page may hold the timer)
      if (!e.relatedTarget && (e.clientX <= 0 || e.clientY <= 0 || e.clientX >= window.innerWidth || e.clientY >= window.innerHeight)) { clearTimeout(fileOff); fileMark(null); }
    });
    document.addEventListener('drop', function (e) {   // a file dropped on a group goes to its end, as Add map from file there; elsewhere to the top
      clearTimeout(fileOff); fileMark(null);
      if (!e.dataTransfer || !e.dataTransfer.files.length) return;
      e.preventDefault();
      var g = fileGroupAt(e.target), l = Array.prototype.slice.call(e.dataTransfer.files);
      listMade(function () { return addFiles(l, g); });
    });
    }
    // With a token GitHub is where the reader's maps are kept: a map made or added goes there at once (toSite), and a
    // map of theirs still only in this browser (made before connecting, or its sending failed) is sent when the page
    // opens connected, when a token is connected, and when it is edited. Its record keeps the site's id, the file's
    // path and sha, and the text GitHub has (saved), so editing saves there (core.js push) and withMine knows when the
    // build has it. The file kinds the site's build takes: a yEd GraphML, a CellDesigner file, an SBGN-ML map; an SBML
    // model as maps/<id>.sbml (maps/*.xml are read as CellDesigner)
    function siteExt(t) { return isCd(t) || sbOwnKind(t) ? extOfText(t) : /yworks\.com/.test(t.slice(0, 5000)) ? '.graphml' : null; }
    function siteWhy(t) { return (t && noLayout(t)) || 'not a GraphML, CellDesigner, SBGN-ML or SBML file'; }
    // an SBGN-ML file with several maps: the reader draws the first, so the rest are said once, when the file is added
    function mapsLeftSay(title, t) { if (!/<([\w.-]+:)?sbgn[\s>]/.test(t.slice(0, 3000))) return; var n = (t.match(/<([\w.-]+:)?map[\s>]/g) || []).length; if (n > 1) noteSay(title + ': only the first of its ' + n + ' maps is read.'); }
    function onSite(r, s, title) { r.site = s.id; r.path = s.path; r.sha = s.sha; r.saved = s.text; r.siteTitle = title; if (s.mapId) r.mapId = s.mapId; return r; }
    // readers' maps put on the site (ext from siteExt: only what the build takes, any other file would stop it): each
    // file as maps/<id><ext> and its maps/<id>.md (title, group, order), all in one commit on main (the files' text in
    // the tree: three writes and one build for any number), so the build makes them maps of the site; ids from the
    // titles, made unique among maps/ and the ids sent before in the same call, read again on each try (a commit of
    // another page or tab meanwhile: done again on the newest main, three tries). More than BULK of text, or a tree
    // GitHub refuses (too large), is sent as two halves, one after the other. Gives per map the id, the file's path, its
    // blob sha (the build's src once it has drawn this very file) and the text, or { err } for a part not sent
    var BULK, BLOB_AT;
    function __run17() {   // run at start, in order (__start)
    BULK = 20e6; BLOB_AT = 1e6;
    }
    function toSiteMany(items, extra) {   // extra: a MINERVA project's files and record (siteProject), in the same commit, never split
      if (!(repo() && token())) return Promise.reject(new Error('not connected to GitHub'));
      var j = ghJson, post = ghPost, used = {}, more = extra ? extra.blobs() : Promise.resolve(null), rowIds = plIdForm();
      more.catch(function (e) { failed("own.js toSiteMany", e); });   // a failure is said by the commit that waits for it
      var slugOf = function (base) { return (base.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'map').replace(/-(sbgn|sbgnml)$|^external-/, function (x) { return x === 'external-' ? 'map-external-' : x + '-map'; }); };   // the build's own ids end or start so
      var plain = function (v) { return JSON.stringify(String(v || '').replace(/["\\]/g, '')); };   // the build reads the front matter's quotes plainly: none inside
      var mdOf = function (base, it) { return '---\ntitle: ' + plain(base) + '\ntopic: ' + plain(base) + '\ngroup: ' + plain(it.group) + '\norder: ' + (it.order | 0) + '\n' + (it.mapId && !rowIds ? 'map-id: ' + plain(it.mapId) + '\n' : '') + '---\n'; };   // in places.tsv's newer form the ID goes into its row alone (placesMadeActs)
      if (V.mapIds) { var mids = {}, held = items.some(function (it) { return it.mapId && !it.ownId; }) ? ghIds() : {}; items = items.map(function (it) { var mid = it.mapId && (it.ownId || !held[it.mapId]) && !mids[it.mapId] ? it.mapId : mapIdNew(mids); mids[mid] = 1; return Object.assign({}, it, { mapId: mid }); }); }   // every map that comes into GitHub has its ID from then on, given once, kept through the tries and halves; a map of this browser keeps the ID it had here unless the site holds it already (book/map-identity-2.md, With it)
      var halves = function (part) {
        var h = Math.ceil(part.length / 2);
        return send(part.slice(0, h)).then(function (a) { return send(part.slice(h)).then(function (b) { return a.concat(b); }); });
      };
      var send = function (part) {
        var big = part.map(function (it) { return ghTooBig(it.text); });   // a file GitHub's API would refuse as too large: not sent, the others go
        if (big.some(Boolean)) {
          if (extra) return Promise.resolve(part.map(function (it, i) { return { err: tooLargeErr(big[i] || big.filter(Boolean)[0]) }; }));
          var rest = part.filter(function (it, i) { return !big[i]; });
          return (rest.length ? send(rest) : Promise.resolve([])).then(function (out) { var k = 0; return part.map(function (it, i) { return big[i] ? { err: tooLargeErr(big[i]) } : out[k++]; }); });
        }
        if (!extra && part.length > 1 && part.reduce(function (n, it) { return n + it.text.length; }, 0) > BULK) return halves(part);
        // a project's maps as blobs too, and any map's file over BLOB_AT: the tree then holds shas only, small however large
        // the files (GitHub refuses a tree whose files are given inline past some size, 422 "your input was too large to
        // process", which kept a large CellDesigner map in this browser for good; a blob may be up to 100 MB)
        var tries = 0, texts = extra || part.some(function (it) { return it.text.length > BLOB_AT; }) ? part.reduce(function (q, it) {
          return q.then(function (out) { return post('/git/blobs', { content: it.text, encoding: 'utf-8' }).then(function (b) { out.push(b.sha); return out; }); });
        }, Promise.resolve([])) : Promise.resolve(null);
        texts.catch(function (e) { failed("own.js send", e); });
        // the map's file, its page and its row of places.tsv in one commit (review of 24 December 2026, point 3): the
        // branch, the maps' listing and places.tsv read at one commit, the rows' actions made on that table, the branch
        // moved without force; moved meanwhile (409, 422): all read again and made again, three tries (as tabWrite)
        var go = function () {
          var ids, h, acts = null, rows = null, text = null, late = null;
          return api('/git/ref/heads/main').then(j).then(function (ref) {
            h = ref.object.sha;
            var pl = placesOn() ? api('/contents/places.tsv?ref=' + h).then(function (r) { return r.status === 404 ? (plStart === repo() || plEmpty === repo() ? {} : null) : j(r); }) : Promise.resolve(null);   // none on a new site: started in this commit
            return Promise.all([api('/contents/maps?ref=' + h).then(mapsNone).then(function (d) { return dirWhole('maps', d).then(function (y) { return y || d; }); }), pl, api('/git/commits/' + h).then(j), more, texts]);
          }).then(function (cm) {
            var d = cm[0], got = !cm[1] ? null : cm[1].content ? Places.parse(textOf(cm[1].content)) : { rows: [], unread: [] };   // {}: none yet, started here
            var taken = Object.assign({}, used); d.forEach(function (f) { taken[f.name.replace(/\.[^.]+$/, '')] = 1; });
            (V.maps || []).forEach(function (m) { if (m.publicName) taken[m.publicName] = 1; });   // a published map's public name is its address: a new map never takes it as its ID
            ((got && got.rows) || []).concat(plc ? plc.rows : []).forEach(function (r) { if (r.kind === 'map') taken[r.id] = 1; });   // a file name a row holds, a map deleted forever above all, is never given again: its row keeps its ID (point 1)
            ids = part.map(function (it) { var s = slugOf(it.title), id = s; for (var k = 2; taken[id]; k++) id = s + '-' + k; taken[id] = 1; return id; });
            if (got && got.unread.length) placesUnread(got.unread);   // not read whole: the map goes alone, its row given on GitHub (the data repository's Action)
            else if (got) {
              acts = placesMadeActs(part, ids);
              try { rows = Places.apply(got.rows, acts).rows; text = Places.write(rows); } catch (e) { late = acts; acts = null; rows = null; text = null; }   // not on GitHub's table as it is (a folder made here, not sent yet): the rows sent after, through the outbox, as before
            }
            var c = cm[2], t = cm[3] ? cm[3].concat([extra.record(ids)]) : [];
            part.forEach(function (it, i) {
              var base = it.title.replace(/["\\]/g, '');   // the build reads the front matter's quotes plainly
              t.push(Object.assign({ path: filePath('maps', ids[i], it.ext), mode: '100644', type: 'blob' }, cm[4] ? { sha: cm[4][i] } : { content: it.text }), { path: filePath('maps', ids[i], '.md'), mode: '100644', type: 'blob', content: mdOf(base, it) });
            });
            if (text !== null) t.push({ path: 'places.tsv', mode: '100644', type: 'blob', content: text });
            return post('/git/trees', { base_tree: c.tree.sha, tree: t }).catch(function (e) { e.tree = true; throw e; });
          }).then(function (t) { return post('/git/commits', { message: part.length === 1 ? 'Map added in the viewer: ' + ids[0] + part[0].ext : part.length + ' maps added in the viewer', tree: t.sha, parents: [h] }); })
            .then(function (c) { return post('/git/refs/heads/main', { sha: c.sha }, 'PATCH'); })
            .then(function () {
              if (late) placesDo(late, ids.length === 1 ? 'Map added in the viewer: ' + ids[0] : ids.length + ' maps added in the viewer');
              if (!acts) return ids;
              placesHere(acts);   // this browser's rows at once, then GitHub's as written (the next read leaves them)
              return blobSha(text).then(function (sha) { placesSent(rows, sha, acts); return ids; });
            }).catch(function (e) {
              if (e.tree && !extra && part.length > 1 && e.status !== 401 && e.status !== 403) throw Object.assign(e, { split: true });
              if ((e.status === 409 || e.status === 422) && !ghTooLarge(e) && ++tries < 3) return new Promise(function (ok) { setTimeout(ok, 500 * tries); }).then(go);
              throw e;
            });
        };
        return Promise.all(part.map(function (it) { return blobSha(it.text); })).then(function (shas) {
          return go().then(function (ids) {
            shared.ghDir = null;
            return ids.map(function (stem, i) { used[stem] = 1; delete hiddenGone[stem]; binClear(stem); if (part[i].mapId) { idGiven = idGiven || byKey({}); idGiven[stem] = { id: part[i].mapId }; } return { id: stem, path: filePath('maps', stem, part[i].ext), sha: shas[i], text: part[i].text, mapId: part[i].mapId }; });   // the listing read again next time
          }, function (e) { return e.split ? halves(part) : part.map(function () { return { err: e }; }); });
        });
      };
      return send(items);
    }
    // the IDs the site holds: its maps' (Deleted too), its folders', its public versions', those sent from this page; not
    // the maps of this browser alone, whose IDs are checked against these when they go to GitHub
    function ghIds() {
      var o = {};
      if (plc) plc.rows.forEach(function (r) { if (r.kind === 'folder') o[r.id] = 1; });
      (V.siteList || []).concat(V.publicVersions || []).forEach(function (m) { if (m.mapId) o[m.mapId] = 1; });
      (V.maps || []).forEach(function (m) { var r = m.mine && mine[m.id]; if (m.mapId && (!r || r.site)) o[m.mapId] = 1; });
      Object.keys(idGiven || {}).forEach(function (k) { o[idGiven[k].id] = 1; });
      return o;
    }
    // a map of this browser sent to GitHub under another ID than its own (the site holds that one): said in one line; once
    // its record has the new ID (stored), the list made again and, when it is the map shown, opened at its new address
    function idSaid(was, n, stored) {
      if (!was || !n.mapId || was === n.mapId) return stored;
      warn(n.title + ' has a new ID, ' + n.mapId + ': ' + was + ' is taken on this site.');
      var shown = (V.current && stemOf(V.current) === n.id) || location.hash.slice(1).toLowerCase() === was;
      return stored.then(function (x) { V.refreshMine(); if (shown) V.go(n.id); return x; });
    }
    function toSite(title, ext, text, group, order, after, web) { return toSiteMany([{ title: title, ext: ext, text: text, group: group, order: order, after: after, web: web }]).then(function (a) { if (a[0].err) throw a[0].err; return a[0]; }); }
    // one map of the reader's to GitHub; its record then, or null (gone or hidden). One send per map at a time, and one
    // at a time across this site's tabs (the record read again inside the lock: another tab may have sent it)
    var upping;
    function __run18() {   // run at start, in order (__start)
    upping = {};
    }
    function oneAtATime(f) { return navigator.locks && navigator.locks.request ? navigator.locks.request('atlas-own-to-site', f) : f(); }
    function upOne(id) {
      id = rid(id);
      if (upping[id]) return upping[id];
      var p = upping[id] = oneAtATime(function () {
        return V.draftDo('readonly', function (st) { return st.get(id); }, 'mine').then(function (stored) {
          if (stored && stored.site && mine[id] && !mine[id].site) mine[id] = Object.assign({}, mine[id], ['site', 'path', 'sha', 'saved', 'siteTitle', 'mapId'].reduce(function (o, k) { o[k] = stored[k]; return o; }, {}));   // sent by another tab: its ID as sent too
          var r = mine[id];
          if (!r || r.hidden || r.from) return null;   // a folder copy: back to its own file by moveBack, never a new map
          if (r.site) return r;
          var ext = siteExt(r.text), title = r.title.replace(/\.(graphml|xml|sbgn|nwt|sbml)$/i, '');
          if (!ext) throw new Error(siteWhy(r.text));
          return toSiteMany([{ title: title, ext: ext, text: r.text, group: r.group || '', order: siteOrder(r.group || ''), mapId: r.mapId }]).then(function (a) {   // with the ID it has in this browser
            if (a[0].err) throw a[0].err;
            var s = a[0];
            if (!mine[id]) return null;
            var n = onSite(Object.assign({}, mine[id]), s, title), was = r.mapId;
            if (n.hidden) siteBin(s.id, true).catch(function (e) { failed("own.js upOne", e); });   // deleted while it was sent: its page there too
            if (n.title !== title) {   // renamed while it was sent: its page there too
              renamed[s.id] = { was: title, to: n.title };
              toSiteName(s.id, title, n.title).catch(function () { delete renamed[s.id]; });
            }
            return idSaid(was, n, minePut(n)).then(function () { return n; });
          });
        });
      });
      p.then(function () { delete upping[id]; }, function () { delete upping[id]; });
      return p;
    }
    function savedMine(s, t, took) {   // a save on GitHub of a reader's map on its way to the site: its sha and text learnt; took: t is a join of versions, the record's text too
      var r = mine[s.id];
      if (r && r.site) minePut(Object.assign({}, r, { sha: s.sha, saved: t }, took ? { text: t } : {})).catch(function (e) { failed("own.js savedMine", e); });
    }
    function toGh(s) {   // the reader's map edited, not saving on GitHub yet: sent (or its place there taken up), then saved there
      if (!mine[s.id]) return Promise.resolve();
      return upOne(s.id).then(function (n) {
        delete mineStuck[rid(s.id)];
        if (!n || !n.path) return;   // gone, or sent by an older version (its file's sha not known)
        if (site !== s || !on || !(repo() && token())) { if (n.text !== n.saved) upAll(); return; }   // left meanwhile: its last changes sent all the same
        s.pending = false; s.path = n.path; s.sha = n.sha; s.saved = n.saved;
        localBox(); V.refreshMine();
        if (src() !== n.saved) { shared.dirty = true; changed(); }
      }, function (e) {
        var why = whyFailed(e);
        if (why !== 'other') { mineStuck[rid(s.id)] = 1; sendFailed(why); }   // kept in this browser, sent with the connection back (opsDrain)
        else if (site === s && ghTooLarge(e)) warn('Not on GitHub, kept in this browser only: ' + ((mine[rid(s.id)] || {}).title || s.id) + ' (' + (e.tooLarge ? e.message : 'too large for GitHub') + '). Download it to keep a copy.');
        else if (site === s) warn('Not on GitHub: kept in this browser, sent again with your next change (' + String(e && e.message ? e.message : e).replace(/\.$/, '').replace(/^GitHub refused \((.*)\)$/, '$1') + ').');
      });
    }
    // every map of the reader's not on GitHub, or with changes GitHub does not have (a save that failed, a disconnect,
    // a file changed in the folder meanwhile), sent one after another once the site's list is in (a map's order is
    // after its group's last); what went said in grey, what did not in red
    var upRun;
    function __run19() {   // run at start, in order (__start)
    upRun = null;
    }
    function upAll() {
      if (!(repo() && token())) return Promise.resolve();
      if (upRun) return upRun;
      var went = [], failed = [], big = 0, stuck = null, fail = function (r) { return function (e) { var why = whyFailed(e); if (why !== 'other') { mineStuck[r.id] = 1; stuck = why; } else if (ghTooLarge(e)) { big++; failed.push(r.title + ' (' + (e.tooLarge ? e.message : 'too large for GitHub') + ')'); } else failed.push(r.title + ' (' + (e && e.message ? e.message : e) + ')'); }; };
      var sent = function (r) { return function () { delete mineStuck[r.id]; went.push(r.title); }; };
      var listIn = function (n) { return V.siteList || !n ? Promise.resolve() : new Promise(function (res) { setTimeout(res, 500); }).then(function () { return listIn(n - 1); }); };
      return (upRun = mineIn.then(moveBack).then(function () { return listIn(60); }).then(function () {
        return Object.keys(mine).reduce(function (q, id) {
          return q.then(function () {
            var r = mine[id];
            if (!r || r.hidden || r.from || fromHeld[id] || (on && site && rid(site.id) === id)) return;   // the map edited: its own way (toGh, push); a folder copy not yet back: moveBack's; a file of a question left for later (fromAsk): not a new map yet
            if (!r.site) return upOne(id).then(function (n) { if (n) sent(r)(); }, fail(r));
            if (r.path && r.saved != null && r.text !== r.saved) return putMine(r).then(sent(r), fail(r));
            delete mineStuck[id];
          });
        }, Promise.resolve());
      }).then(function () {
        upRun = null;
        if (went.length || failed.length) V.refreshMine();
        if (stuck) sendFailed(stuck);   // the Edit window's line and the clouds (core.js, msgs.js), never red for a lost connection
        if (failed.length) warn('Not on GitHub, kept in this browser only: ' + failed.join(', ') + '.' + (big ? ' Download ' + (big > 1 ? 'them' : 'it') + ' to keep a copy.' : ''));
        else if (went.length && !stuck) note();
      }));
    }
    // a reader's map's changes GitHub does not have, saved on the sha last known; refused as older (its last save
    // learnt by no record, a tab closed meanwhile): GitHub's file read, and if it is already this text only its sha is
    // learnt, else a file changed there since is left and said
    function putMine(r) {
      var t = r.text, learn = function (sha) { var n = mine[r.id]; if (n) return minePut(Object.assign({}, n, { sha: sha, saved: t })); }, big = ghTooBig(t);
      if (big) return Promise.reject(tooLargeErr(big));
      return api('/contents/' + r.path, { method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'Moved in the viewer: ' + r.path.split('/').pop(), content: b64(t), sha: r.sha || undefined, branch: 'main' }) })
        .then(function (q) {
          if (q.ok) return answer(q).then(function (d) { return learn(d.content.sha); });
          if (q.status !== 409 && q.status !== 422) throw ghErr(q.status);
          return Promise.all([api('/contents/' + r.path + '?ref=main').then(answer),
            api('/contents/' + r.path + '?ref=main', { headers: { Accept: 'application/vnd.github.raw' } }).then(function (x) { return x.text(); })])
            .then(function (f) { if (f[1] !== t) throw new Error('changed on GitHub since'); return learn(f[0].sha); });
        });
    }
    // ---------- The switch from GitHub to a folder (notes/from-scratch-plan.md, idea 3) ----------
    // Copy my maps to a folder, then disconnect (core.js askOff): every map of the site's own that the list shows, and
    // every map of the reader's on its way to the site, is written into the folder chosen as GitHub has it (with the
    // moves this browser keeps for it, which then count as a change), each file read back before the next, with
    // Original's colours (maps/colours/<id>.json) and the pictures of maps/glyphs/; the copies become maps of the
    // reader's (their title and group kept) that remember where they came from (from: the site's id, path, sha, title,
    // group, the text and colours copied). Only once every map is there is the token removed; GitHub is left as it is.
    // While a copy has `from`, connected or not, it stands in the site's map's place (withMine) and is never sent as a
    // new map (upAll, upOne). Connected again (moveBack, before upAll): unchanged, the copy goes and the site's map is
    // shown; changed, its file (and colours) saved over GitHub's on the sha copied (changed there meanwhile: the two
    // joined by element as a send after a lost connection is, joinBack), renamed or moved its page follows, and it is shown from this browser until the
    // build has the save (a map on its way, as any sent); deleted, or deleted for good, while in the folder: the site's
    // map into Deleted there. A step refused keeps `from`, so the next connection tries again from there
    function movedSites() { var o = {}; Object.keys(mine).forEach(function (k) { var r = mine[k]; if (r.from) o[r.from.site] = k; }); return o; }
    function toMove() {
      // maps of published/ stay where they are, on the site: a folder copy would come back as a map of the data repository
      var wait = Object.keys(mine).map(function (k) { return mine[k]; }).filter(function (r) { return r.site && !r.hidden && !r.from && !r.pub; });
      return (V.maps || []).filter(function (m) { return !m.mine && !m.binned && !m.published && graphmlOf(m) && formatOfMap(m); }).concat(wait);
    }
    function ghRaw(path) {   // GitHub's text of a file and its sha, or null when it is not there
      return api('/contents/' + path + '?ref=main', { headers: { Accept: 'application/vnd.github.raw' } }).then(function (r) {
        if (r.status === 404) return null;
        if (!r.ok) throw new Error('GitHub refused (' + r.status + ')');
        return r.text().then(function (t) { return blobSha(t).then(function (sha) { return { text: t, sha: sha }; }); });
      });
    }
    function writeBack(dir, name, t) {   // the file written and read back; a file of that name with other content: beside it
      return dir.getFileHandle(name).then(function (h) { return h.getFile().then(function (fl) { return fl.text(); }); }, function () { return null; }).then(function (old) {
        return old === null || old === t ? name : freeName(dir, name, 2);
      }).then(function (nm) {
        var h;
        return dir.getFileHandle(nm, { create: true }).then(function (x) { h = x; return h.createWritable(); })
          .then(function (w) { return w.write(t).then(function () { return w.close(); }); })
          .then(function () { return h.getFile(); }).then(function (fl) {
            return fl.text().then(function (back) {
              if (back !== t) throw new Error(nm + ' did not read back as written');
              return { name: nm, mod: fl.lastModified, size: fl.size };
            });
          });
      });
    }
    // say(text): the progress, in the window. Resolves to { n, dir, ids: site id (and a map on its way: its own id) -> copy id }; on a failure the copies
    // made are let go from the list (their files stay in the folder, taken again by the next try) and the token stays.
    // dir null: into this browser (the copies, their own colours in its record of colours, the pictures in its record)
    function moveOut(dir, say) {
      var maps = toMove(), made = [], ids = {}, cols = {};
      fromBusy = true;   // the folder's record written once, at the end (fromSave), never half
      return mineIn.then(function () { return dir && folder(); }).then(function (f) {
        return f && f.dir.isSameEntry(dir).then(function (same) { return same; }, function () { return false; });
      }).then(function (same) {
        return same || !dir ? null : folderSet(dir);   // the same folder again: its record of the files kept (a copy stopped before)
      }).then(function () {
        return api('/contents/maps/colours?ref=main').then(function (r) { return r.status === 404 ? [] : ghJson(r); }).then(function (d) { return dirWhole('maps/colours', d).then(function (y) { return y || d; }); })
          .then(function (l) { (Array.isArray(l) ? l : []).forEach(function (x) { cols[x.name] = x.sha; }); });
      }).then(function () {
        return maps.reduce(function (q, m, i) {
          return q.then(function () {
            var w0 = m.site !== undefined && mine[m.id] === m, stem = w0 ? m.site : stemOf(m), sid = stem, title = w0 ? m.title : mapName(m), group = (w0 ? m.group : m.group) || '';
            say('Copying ' + (i + 1) + ' of ' + maps.length + ': ' + title);
            var url = w0 ? null : graphmlOf(m), F = w0 ? null : formatOfMap(m), path = w0 ? m.path : filePath('maps', url.split('?')[0].split('/').pop());
            if (F && F.ahead && F.ahead.path) path = F.ahead.path(m) || path;   // an SBGN-ML map edited as a copy of its own (a public version: none)
            var file = path.split('/').pop();
            return (w0 ? Promise.resolve({ text: m.saved != null ? m.saved : m.text, sha: m.sha || null }) : ghRaw(path).then(function (g) {
              return g || fetch(url, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(title + ' not read (' + r.status + ')'); return r.text(); }).then(function (t) { return { text: t, sha: null }; });
            })).then(function (g) {
              var dr = !w0 && V.drafts[m.id], t = w0 ? m.text : dr && dr.text ? dr.text : g.text;   // moves kept in this browser: in the copy, a change to send back
              var sub = dir ? diskDir(group) || '' : '';   // its group's folder inside (diskSync), made with the first map
              return (dir ? dirMake({ dir: dir }, sub).then(function (gd) { return writeBack(gd, file, t); }) : Promise.resolve({ name: file })).then(function (w) {
                var nm = w.name; w.name = gJoin(sub, nm);
                return Promise.all([drawText(t), blobSha(t)]).then(function (dd) {
                  var d = dd[0], r = { id: newId(), title: title, file: nm, text: t, svg: d.svg, width: d.width, height: d.height, at: Date.now(), src: textHash(t), hidden: false, group: group,
                    from: { site: sid, path: path, sha: g.sha, saved: g.text, title: w0 ? m.siteTitle || title : title, group: group, fileSha: dd[1], mapId: m.mapId || undefined } };   // fileSha: the file as written, which a rename in Finder keeps
                  return minePut(r).then(function () { made.push(r.id); ids[sid] = r.id; ids[m.id] = r.id; return dir && folderFile(r.id, w); }).then(function () {
                    if (!cols[stem + '.json']) return;
                    return ghRaw(filePath('maps/colours', stem, '.json')).then(function (c) {
                      if (!c) return;
                      r.from.cols = c.text; r.from.colSha = c.sha;
                      if (!dir) return minePut(r).then(function () { if (!origKeep(r.id, JSON.parse(c.text))) throw new Error('not kept in this browser'); });
                      return minePut(r).then(folder).then(function (f) { return origWrite(f, w.name, JSON.parse(c.text)); });
                    }).catch(function (e) { throw new Error(title + ' colours not copied (' + (e && e.message ? e.message : e) + ')'); });
                  });
                });
              });
            });
          });
        }, Promise.resolve());
      }).then(function () {   // every picture of maps/glyphs/ (the ones the maps' notes name among them)
        return api('/contents/maps/glyphs?ref=main').then(function (r) { return r.status === 404 ? [] : ghJson(r); }).then(function (d) { return dirWhole('maps/glyphs', d).then(function (y) { return y || d; }); }).then(function (list) {
          return (Array.isArray(list) ? list : []).filter(function (x) { return x.type === 'file'; }).reduce(function (q, x) {
            return q.then(function () {
              say('Copying images: ' + x.name);
              return api('/contents/' + ghPath(filePath('maps/glyphs', x.name)) + '?ref=main', { headers: { Accept: 'application/vnd.github.raw' } })
                .then(function (r) { if (!r.ok) throw new Error('image ' + x.name + ' not read (GitHub ' + r.status + ')'); return r.arrayBuffer(); })
                .then(function (a) {
                  if (!dir) return picInBrowser('glyphs/' + x.name, new Uint8Array(a));   // this browser's record of pictures, a folder remembered left alone
                  return putIn(dir, 'glyphs/' + x.name, a).then(function () { return dir.getDirectoryHandle('glyphs'); }).then(function (g) { return g.getFileHandle(x.name); })
                    .then(function (h) { return h.getFile(); }).then(function (fl) { if (fl.size !== a.byteLength) throw new Error('image ' + x.name + ' did not read back as written'); });
                });
            });
          }, Promise.resolve());
        });
      }).then(function () {
        if (made.length !== maps.length) throw new Error('only ' + made.length + ' of ' + maps.length + ' maps copied');
        maps.forEach(function (m) { if (m.site !== undefined && mine[m.id] === m) dropCopy(m.id); });   // a map on its way: its copy in its place
        V.refreshMine();
        fromBusy = false;
        if (dir) return folderQueue(function () { return fromSave(true); }).then(function () { return { n: made.length, dir: dir, ids: ids }; });   // the folder's own record, before the token goes (core.js askOff)
        return { n: made.length, dir: dir, ids: ids };
      }).catch(function (e) {
        fromBusy = false;
        return Promise.all(made.map(function (k) { origDrop(k); return dropCopy(k); })).then(function () { V.refreshMine(); throw e; });
      });
    }
    function dropCopy(k) {   // a copy's record let go from this browser (its file stays where it is)
      if (mine[k] && mine[k].from) fromSoon();
      delete mine[k]; var u = mineURLs[k]; if (u) { letGo(u.svg); letGo(u.text); } delete mineURLs[k]; mineFlag();
      return V.draftDo('readwrite', function (st) { return st.delete(k); }, 'mine').catch(function (e) { failed("own.js dropCopy", e); });
    }
    function putOn(path, t, sha) {   // a file saved over GitHub's on the sha known: its new sha, or null when GitHub's was changed since
      return api('/contents/' + path, { method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'Moved in the viewer: ' + path.split('/').pop(), content: b64(t), sha: sha || undefined, branch: 'main' }) })
        .then(function (q) {
          if (q.ok) return answer(q).then(function (d) { return d.content.sha; });
          if (q.status !== 409 && q.status !== 422 && !(q.status === 404 && sha)) throw ghErr(q.status);   // 404 with a sha: the file gone since
          return ghRaw(path).then(function (g) { return g && g.text === t ? g.sha : null; });
        });
    }
    function moveBack() {
      if (!(repo() && token())) return Promise.resolve();
      var joins = [], said = [], failed = [], back = 0, ks;
      return fromAdopt(true).then(function () {   // the folder's record first (another browser, its data cleared, a rename in Finder)
        ks = Object.keys(mine).filter(function (k) { return mine[k].from && !fromHeld[k]; });
        return ks.length ? folder().catch(function () { return null; }) : 'none';
      }).then(function (f) {
        if (f === 'none') return;
        return ks.reduce(function (q, k) {
          return q.then(function () {
            var r = mine[k]; if (!r || !r.from) return;
            var fr = r.from, t = r.text, join = null, keep = function () { return minePut(r); };
            if (r.hidden) return siteBin(fr.site, true).then(function () { return dropCopy(k); });   // deleted (or for good) while in the folder: in Deleted on the site too
            return fromBase(fr).then(function () { return f ? origRead(f, r.file) : origAll()[k] || null; }).then(function (c) {   // no folder: copied into this browser, its colours in this browser's record
              if (c) c = Object.assign({}, c, { sent: undefined });
              var cols = c ? JSON.stringify(c) : null, colsWas = fr.cols ? JSON.stringify(JSON.parse(fr.cols)) : null;
              var named = r.title === fr.title, grouped = (r.group || '') === fr.group, colsSame = !cols || cols === colsWas;
              if (t === fr.saved && named && grouped && colsSame) { V.arrived[k] = keyIn(fr.site); V.orderSwap(k, fr.site); back++; origDrop(k); return dropCopy(k); }   // unchanged: the site's map in its place
              if (t !== fr.saved) return siteGone(fr).then(function (g) {   // deleted on GitHub meanwhile: the newer work kept, its ID with it
                if (g === 'forever') return putBack(k, r, fr, t).then(function (n) { back++; said.push(r.title + ' was deleted on GitHub meanwhile. Put back with your changes.'); return n; });
                if (g === 'bin') return siteBin(fr.site, false).then(function () { said.push(r.title + ' was in Deleted on GitHub. Put back with your changes.'); return go(); });
                return go();
              });
              return go();
              function go() { return (t === fr.saved ? Promise.resolve(fr.sha) : putOn(fr.path, t, fr.sha).then(function (sha) {
                return sha === null ? joinBack(fr, t).then(function (x) {   // joined: GitHub's changes in the copy, drawn too
                  t = x.text; join = x.j ? { k: k, j: x.j, other: x.other } : null;
                  if (x.d) { r.text = t; r.svg = x.d.svg; r.width = x.d.width; r.height = x.d.height; }
                  return x.sha;
                }) : sha;
              })).then(function (sha) {
                fr.saved = t; fr.sha = sha; r.at = Date.now();
                return keep().then(function () {
                  if (colsSame) return;
                  return putOn(filePath('maps/colours', fr.site, '.json'), JSON.stringify(c, null, 1) + '\n', fr.colSha).then(function (cs) {
                    if (cs) { fr.cols = cols; fr.colSha = cs; } else said.push(r.title + ': its colours were changed on GitHub too. GitHub\u2019s are kept.');   // never written over
                    return keep();
                  });
                }).then(function () {
                  if (/^maps\/sbgn-ml\//.test(fr.path)) return;   // an SBGN-ML copy of its own: no page of its own (canRename)
                  if (!named) renamed[fr.site] = { was: fr.title, to: r.title };   // the list shows the new name until the build has the page
                  return (named ? Promise.resolve() : toSiteName(fr.site, fr.title, r.title).then(function () { fr.title = r.title; return keep(); }, function (e) { delete renamed[fr.site]; throw e; }))
                    .then(function () { return grouped ? null : toSiteGroup(fr.site, r.group || '', 0).then(function () { fr.group = r.group || ''; return keep(); }); });
                }).then(function () {   // all of it on GitHub: a map on its way, shown from this browser until the build has the save
                  var n = Object.assign({}, r, { site: fr.site, path: fr.path, sha: fr.sha || null, saved: t, siteTitle: fr.title });
                  delete n.from; back++; if (join) joins.push(join);   // back whole: a clash then said, its other version kept
                  return minePut(n);
                });
              }); }
            }).catch(function (e) { failed.push(r.title + ' (' + (e && e.message ? e.message : e) + ')'); });
          });
        }, Promise.resolve());
      }).then(function () {
        V.refreshMine();
        // a clash, or versions that could not be joined: GitHub's kept as '<map> (other version)' under the map, said as a send's is
        return joins.filter(function (x) { return x.j.real; }).reduce(function (q, x) {
          return q.then(function () { var r = mine[x.k]; return otherKept(x.k, r ? r.title : 'A map', x.j, x.other).then(function (l) { said.push(l); }); });
        }, Promise.resolve());
      }).then(function () {
        return folderQueue(function () { return fromSave(true); }).catch(function (e) { failed("own.js moveBack", e); });   // every copy back: the folder's record removed; one not back yet stays in it
      }).then(function () {
        if (said.length || failed.length) tellBack(back, said, failed);   // all back cleanly, joins without a clash included: nothing said
      });
    }
    // The copy changed and GitHub's file too since it was copied: the three versions joined by element (core.js joined,
    // merge.js), as the outbox joins a send after a lost connection, drawn (a text that cannot be drawn is never sent) and
    // saved on the sha GitHub gives now (ghRead: its own, not one worked out from the text); GitHub's file gone: the copy
    // written again. Gives { text, sha, j, other, d }; GitHub changed once more meanwhile: refused, the copy keeps `from`
    // and the next connection tries again
    function joinBack(fr, t) {
      return ghRead(fr.path).then(function (g) {
        var j = g ? joined(fr.saved, t, g.text) : null, text = j ? j.text : t;
        return (text === t ? Promise.resolve(null) : drawText(text)).then(function (d) {
          if (g && text === g.text) return { text: text, sha: g.sha, j: j, other: g.text, d: d };   // nothing of the copy's beyond what GitHub has
          return putOn(fr.path, text, g ? g.sha : null).then(function (sha) {
            if (sha === null) throw new Error('changed on GitHub again while joining');
            return { text: text, sha: sha, j: j, other: g ? g.text : null, d: d };
          });
        });
      });
    }
    // Connected to GitHub again after a folder: a change of setup, so what did not go back cleanly is said in a window
    // (as Disconnect's, one OK), never only in the status line; silent when every copy went back
    function tellBack(back, said, failed) {
      var esc = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
      var veil = document.createElement('div'), w = document.createElement('div'), was = document.activeElement;
      veil.className = 'm2-me-veil'; w.className = 'm2-ask m2-back';
      w.setAttribute('role', 'alertdialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-labelledby', 'm2-back-h');
      w.innerHTML = '<h3 id="m2-back-h">Connected to GitHub again</h3>' +
        (back ? '<p>' + back + (back === 1 ? ' map' : ' maps') + ' back on GitHub.</p>' : '') +
        said.map(function (l) { return '<p>' + esc(l) + '</p>'; }).join('') +
        (failed.length ? '<p>Not on GitHub yet: ' + failed.map(esc).join(', ') + '. Kept in the folder, sent when you connect.</p>' : '') +
        '<div class="m2-ask-row"><button type="button" class="m2-ui-ask m2-ask-no">OK</button></div>';
      veil.appendChild(w); document.body.appendChild(veil);
      var ok = w.querySelector('button');
      var close = function () { veil.remove(); window.removeEventListener('keydown', key, true); if (was && was.isConnected && was.focus) was.focus(); };
      var key = function (e) {   // the page behind takes no keys; Esc, Enter or Space on OK close it
        e.stopImmediatePropagation();
        if (e.key === 'Escape') { e.preventDefault(); close(); } else if (e.key === 'Tab') { e.preventDefault(); ok.focus(); }
      };
      ok.addEventListener('click', close);
      veil.addEventListener('pointerdown', function (e) { if (e.target === veil) close(); });
      window.addEventListener('keydown', key, true);
      ok.focus();
    }
    // ---------- The folder's own record of where its copies came from (book/map-identity-2.md) ----------
    // As a working copy of git or Subversion carries .git or .svn, a folder the maps were copied into carries
    // .viewer/from-github.json: the site's repository and, for each copy, its file in the folder, the site map's id, its
    // ID, path, title and group on GitHub, the sha GitHub had (the base of a save or a join) and the sha of the file as
    // written (fileSha: a rename in Finder keeps it), its colours' sha, and its name, group and Deleted state now (name,
    // in, deleted) where they changed in the editor. Written at the move out before the token goes (moveOut), kept up by
    // every rename, move and delete made here (fromSoon: minePut, folderFile, filesEdit, dropCopy), never by a save (the
    // shas stay as copied, so a change is seen at the return), removed once every copy is back (moveBack). This browser's
    // record of the copies (from) is only a cache of it: read with the folder in any browser (fromAdopt, from core.js
    // syncFolder and moveBack), the folder's says which file is which map. A map of the person's own in the folder (no
    // GitHub origin) has its entry too, { file, id, fileSha }, with no site: its ID lives here, so a cleared cache or
    // another browser reads it back (fromAdopt: by its file, else by fileSha after a rename in Finder; ownTake)
    var FROM_DIR, FROM_FILE, fromLast, fromTimer, fromBusy, fromKnown, fromLost, fromHeld, fromAsked, ownLost, ownSha;
    function __run36() {   // run at start, in order (__start)
    FROM_DIR = '.viewer', FROM_FILE = 'from-github.json', fromLast = null, fromTimer = null, fromBusy = false, fromKnown = false;
    fromLost = [], fromHeld = {}, fromAsked = false;   // fromLost: entries matched to no file yet, kept in the record; fromHeld: files of a question left for later, sent as nothing
    ownLost = [], ownSha = {}, recIds = {};   // ownLost: own maps' entries whose file is there but not read as a map (Deleted/), kept; ownSha: id -> [text, sha]; recIds: every ID the record named, never given anew
    }
    function textSha(k) {   // git's blob sha of an own map's text (its file as last written or read), kept while the text is the same
      var r = mine[k], c = ownSha[k];
      if (c && c[0] === r.text) return Promise.resolve(c[1]);
      return blobSha(r.text || '').then(function (h) { ownSha[k] = [r.text, h]; return h; });
    }
    function ownHere(r, w) { return !!(r && !r.from && !r.site && r.mapId && w && w.name && !r.gone); }   // an own map with its file in the folder (Deleted/ too)
    function fromEntry(r, w) {
      var fr = r.from, e = { file: w && w.name ? w.name : null, site: fr.site, path: fr.path, sha: fr.sha || null, title: fr.title, group: fr.group || '' };
      if (fr.mapId) e.id = fr.mapId;
      if (fr.fileSha) e.fileSha = fr.fileSha;
      if (fr.colSha) e.colSha = fr.colSha;
      if (r.title !== fr.title) e.name = r.title;
      if ((r.group || '') !== (fr.group || '')) e.in = r.group || '';
      if (r.hidden) e.deleted = true;
      return e;
    }
    // the record written as this browser's copies are now (each with its file in the folder, or deleted), the entries not
    // matched yet kept as read; force: written (or removed, when nothing is left) also when this page has not written it yet
    function fromSave(force) {
      if (fromBusy || !(force || fromKnown)) return Promise.resolve();
      return folder().catch(function () { return null; }).then(function (f) {
        if (!f) return;
        var es = [], sites = {}, own = [], files = {};
        Object.keys(mine).forEach(function (k) {
          var r = mine[k], w = f.files[k];
          if (ownHere(r, w)) { own.push(k); return; }
          if (!r.from || !(w && w.name || r.hidden)) return;   // a copy into this browser (moveOut without a folder): not this folder's
          sites[r.from.site] = 1; es.push(fromEntry(r, w));
        });
        fromLost.forEach(function (e) { if (!sites[e.site]) es.push(e); });
        return Promise.all(own.map(textSha)).then(function (shas) {
        own.forEach(function (k, i) { var w = f.files[k]; files[w.name] = 1; es.push({ file: w.name, id: mine[k].mapId, fileSha: shas[i] }); });
        ownLost.forEach(function (e) { if (!files[e.file]) es.push(e); });
        if (!es.length && !force && !fromLast) return;
        var json = es.length ? JSON.stringify({ about: 'The IDs of the maps in this folder and, for those copied from GitHub, where they came from, so each keeps its ID. Written by the map viewer\u2019s editor.', repo: repo() || undefined, maps: es }, null, 1) + '\n' : '';
        if (json === fromLast) return;
        return f.dir.queryPermission({ mode: 'readwrite' }).then(function (p) {
          if (p !== 'granted') return;
          return f.dir.getDirectoryHandle(FROM_DIR, { create: !!json }).then(function (v) {
            if (!json) return v.removeEntry(FROM_FILE).catch(function (e) { if (!e || e.name !== 'NotFoundError') throw e; });
            var h;
            return v.getFileHandle(FROM_FILE, { create: true }).then(function (x) { h = x; return h.createWritable(); })
              .then(function (w) { return w.write(json).then(function () { return w.close(); }); })
              .then(function () { return h.getFile(); }).then(function (fl) { return fl.text(); })
              .then(function (back) { if (back !== json) throw new Error('the folder\u2019s record did not read back as written'); });
          }, function (e) { if (json || !e || (e.name !== 'NotFoundError' && e.name !== 'TypeMismatchError')) throw e; }).then(function () { fromLast = json; fromKnown = true; });
        });
        });
      });
    }
    function fromSoon() {   // after a change, once (the changes of one gesture in one write), in turn with the folder's other writes
      if (fromTimer || fromBusy || !fromKnown) return;
      fromTimer = setTimeout(function () { fromTimer = null; folderQueue(function () { return fromSave(false); }).catch(function (e) { failed("own.js fromSoon", e); }); }, 200);
    }
    function fromRead(f) {   // the folder's record, or null (none, not allowed, not a record)
      return f.dir.getDirectoryHandle(FROM_DIR).then(function (v) { return v.getFileHandle(FROM_FILE); }).then(function (h) { return h.getFile(); })
        .then(function (fl) { return fl.text(); }).then(function (t) { var o = JSON.parse(t); return o && Array.isArray(o.maps) ? o : null; }, function () { return null; })
        .then(function (o) {   // an ID of before 24 December 2026 read as the ID that map has now (movedMap); written so at the record's next write
          if (!o) return o;
          return movedMap(o.maps.map(function (e) { return e && e.id; })).then(function (to) { o.maps.forEach(function (e) { if (e && to[e.id]) e.id = to[e.id]; }); return o; });
        });
    }
    function fromCopy(site) { return Object.keys(mine).filter(function (k) { return mine[k].from && mine[k].from.site === site; })[0] || null; }   // this browser's copy of a site map
    // a file of the folder taken as the copy of entry e: its record given e's link (the text as copied kept where this
    // browser has it at the same sha); found: matched by its path, else by its sha (a rename in Finder: the new path and,
    // the group being the file's folder, its group followed); this browser's own copy of that map, under another file, let go
    function fromAttach(k, e, found) {
      var r = mine[k], k0 = fromCopy(e.site), old = r.from && r.from.site === e.site ? r.from : k0 ? mine[k0].from : null;
      if (r.from && r.from.site === e.site && !found) return Promise.resolve(false);   // this browser's copy, the same file: its own record as it is (kept up live here)
      var fr = { site: e.site, path: e.path, sha: e.sha || null, title: e.title, group: e.group || '' };
      if (e.id) fr.mapId = e.id;
      if (e.fileSha) fr.fileSha = e.fileSha;
      if (e.colSha) fr.colSha = e.colSha;
      if (old && (old.sha || null) === fr.sha) fr.saved = old.saved;
      if (old && old.colSha === fr.colSha) fr.cols = old.cols;
      var n = Object.assign({}, r, { from: fr, title: e.name != null ? e.name : e.title, group: found ? r.group || '' : e.in != null ? e.in : e.group || '' });
      if (e.deleted) { n.hidden = true; n.deleted = n.deleted || Date.now(); }
      return (k0 && k0 !== k ? dropCopy(k0) : Promise.resolve()).then(function () { return minePut(n); }).then(function () { return true; });
    }
    function fromMark(e) {   // an entry deleted here, or chosen for Deleted, with no file: a mark, so moveBack puts its site map into Deleted
      var k0 = fromCopy(e.site);
      if (k0) return minePut(Object.assign({}, mine[k0], { hidden: true, gone: true, text: '', svg: '' }));
      return minePut({ id: newId(), title: e.name || e.title, file: '', text: '', svg: '', width: 0, height: 0, at: Date.now(), hidden: true, gone: true, group: e.in != null ? e.in : e.group || '',
        from: { site: e.site, path: e.path, sha: e.sha || null, title: e.title, group: e.group || '', mapId: e.id } });
    }
    // The folder's record read and each of its entries placed: by its file (the same path), else by the sha of a file no
    // entry names (renamed in Finder, unchanged), else left (renamed and changed, or deleted in Finder). ask (connected,
    // at the return): what is left is asked in one window (fromAsk), never doubled unseen; else kept in the record for then
    function fromAdopt(ask) {
      var changed = false;
      return mineIn.then(folder).catch(function () { return null; }).then(function (f) {
        if (!f) return;
        return f.dir.queryPermission({ mode: 'read' }).then(function (p) { return p === 'granted' ? fromRead(f).then(function (r) { return r || false; }) : null; }, function () { return null; }).then(function (rec) {
          if (rec === null || (rec && rec.repo && repo() && rec.repo !== repo())) return;   // not allowed, or another site's folder: left as it is
          fromKnown = true;
          if (!rec) { fromSoon(); return; }   // none yet: written with the own maps' IDs
          var es = rec.maps.filter(function (e) { return e && typeof e.site === 'string' && typeof e.path === 'string'; }), byName = {}, claimed = {}, lost = [];
          var owns = rec.maps.filter(function (e) { return e && !e.site && typeof e.file === 'string' && typeof e.id === 'string'; }), ownGot = {}, ownNamed = {}, ownLeft = [], ghosts = {};
          owns.forEach(function (e) { recIds[e.id] = 1; ownNamed[e.file] = 1; });
          es.forEach(function (e) { if (e.id) recIds[e.id] = 1; });
          Object.keys(f.files).forEach(function (k) { var w = f.files[k]; if (mine[k] && w && w.name) byName[w.name] = k; });
          return owns.reduce(function (q, e) {   // an own map by its file: the record's ID is its ID
            return q.then(function () { return hasFile(f, e.file); }).then(function (there) {
              var k = byName[e.file], r = k && mine[k];
              if (k && !there) ghosts[k] = 1;   // this browser's map of a file not there now (renamed or deleted in Finder)
              if (!there || !r || r.from || r.site || ownGot[k]) { ownLeft.push(e); return; }
              ownGot[k] = 1;
              return ownTake(k, e.id, ghosts).then(function (c) { changed = changed || c; });
            });
          }, Promise.resolve()).then(function () { return es.reduce(function (q, e) {
            return q.then(function () {
              if (!e.file) { if (e.deleted && !fromCopy(e.site)) { changed = true; return fromMark(e); } return; }   // deleted for good while in the folder
              return hasFile(f, e.file).then(function (there) {
                var k = there ? byName[e.file] : null;
                if (there && !k) return;   // a file the scan made no map of (a site's map's own file, one not drawn): left as it is
                if (k) { claimed[k] = 1; return fromAttach(k, e, false).then(function (c) { changed = changed || c; }); }
                if (e.deleted) { if (!fromCopy(e.site)) { changed = true; return fromMark(e); } return; }   // in Deleted/, as the list left it
                lost.push(e);
              });
            });
          }, Promise.resolve()); }).then(function () {
            Object.keys(mine).forEach(function (k) { if (mine[k].from) claimed[k] = 1; });
            var free = Object.keys(mine).filter(function (k) { var r = mine[k]; return !claimed[k] && !r.site && !r.hidden && f.files[k] && f.files[k].name && f.files[k].name.indexOf(BIN_DIR + '/') !== 0; });
            return Promise.all(free.map(function (k) { return blobSha(mine[k].text); })).then(function (shas) {
              var left = [];
              return lost.reduce(function (q, e) {
                return q.then(function () {
                  var i = free.findIndex(function (k, j) { return !claimed[k] && (shas[j] === e.fileSha || shas[j] === e.sha); });
                  if (i < 0) { left.push(e); return; }
                  claimed[free[i]] = 1; changed = true;
                  return fromAttach(free[i], Object.assign({}, e, { file: f.files[free[i]].name }), true);   // renamed in Finder: matched by itself, the rename followed
                });
              }, Promise.resolve()).then(function () {
                // an own map's entry whose file is not there: renamed in Finder, unchanged (its fileSha), on a file no entry
                // names; else kept while its file is there unread (Deleted/), dropped when gone (deleted, or renamed and changed: a new ID)
                ownLost = [];
                return ownLeft.reduce(function (q, e) {
                  return q.then(function () {
                    var i = e.fileSha ? free.findIndex(function (k, j) { return !claimed[k] && !ownGot[k] && !ownNamed[f.files[k].name] && shas[j] === e.fileSha; }) : -1;
                    if (i >= 0) { ownGot[free[i]] = 1; return ownTake(free[i], e.id, ghosts).then(function (c) { changed = true; }); }
                    return hasFile(f, e.file).then(function (there) { if (there) ownLost.push(e); else changed = true; });
                  });
                }, Promise.resolve());
              }).then(function () {
                var open = free.filter(function (k) { return !claimed[k]; });
                fromLost = left;
                if (!ask || !left.length || fromAsked) return;
                fromAsked = true;
                return fromAsk(left, open, f).then(function (picks) {
                  if (!picks) { open.forEach(function (k) { fromHeld[k] = 1; }); left.forEach(function (e) { var k0 = fromCopy(e.site); if (k0) fromHeld[k0] = 1; }); return; }   // Later: nothing sent of these until asked again
                  fromLost = [];
                  return picks.reduce(function (q, x, i) {
                    var e = left[i];
                    return q.then(function () {
                      changed = true;
                      if (x === 'bin') return fromMark(e);
                      if (x === 'keep') { var k0 = fromCopy(e.site); return k0 ? dropCopy(k0) : null; }   // GitHub's map as it is; this browser's copy of it let go
                      return fromAttach(x, Object.assign({}, e, { file: f.files[x].name }), true);   // the file chosen: that map, changed
                    });
                  }, Promise.resolve());
                });
              });
            });
          }).then(function () { if (changed) { V.refreshMine(); fromSoon(); } });
        });
      });
    }
    // an own map given the ID the folder's record names for it (by its file, or by its text after a rename in Finder); a
    // map of this browser holding that ID already: let go when its file is not there (ghosts: the same map, renamed in
    // Finder), else given another. true when it changed
    function ownTake(k, id, ghosts) {
      var r = mine[k];
      if (!r || r.mapId === id) return Promise.resolve(false);
      var was = r.mapId, q = Promise.resolve();
      Object.keys(mine).forEach(function (j) {
        var o = mine[j];
        if (j === k || o.mapId !== id || o.site || o.from) return;
        var t = {}; t[id] = 1;
        q = q.then(function () { return ghosts && ghosts[j] ? dropCopy(j) : minePut(Object.assign({}, o, { mapId: mapIdNew(t) })); });
      });
      return q.then(function () { return minePut(Object.assign({}, r, { mapId: id })); }).then(function () {
        if (was && location.hash.slice(1).toLowerCase() === was) V.go(k);   // shown at the ID this browser gave it: at its own now
        return true;
      });
    }
    // One window for the copies whose file is not where it was: for each, the likely file first (same format; the same
    // folder, then the nearest name), every other file the record does not name, then keep GitHub's map as it is or put
    // it in Deleted there. Resolves to one pick per entry (a map id, 'keep' or 'bin'), or null for Later (Esc)
    function fromAsk(left, open, f) {
      var esc = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
      var ext = function (p) { var m = /\.[^./]+$/.exec(p || ''); return m ? m[0].toLowerCase() : ''; };
      var dirOf = function (p) { var i = (p || '').lastIndexOf('/'); return i < 0 ? '' : p.slice(0, i); };
      var near = function (a, b) { a = gLeaf(a).toLowerCase(); b = gLeaf(b).toLowerCase(); var n = 0; while (n < a.length && a.charAt(n) === b.charAt(n)) n++; return n; };
      var rows = left.map(function (e) {
        var c = open.filter(function (k) { return ext(f.files[k].name) === ext(e.file); }).sort(function (x, y) {
          var px = f.files[x].name, py = f.files[y].name, dx = dirOf(px) === dirOf(e.file) ? 1 : 0, dy = dirOf(py) === dirOf(e.file) ? 1 : 0;
          return dy - dx || near(py, e.file) - near(px, e.file) || (px < py ? -1 : 1);
        });
        return { e: e, c: c };
      });
      return new Promise(function (res) {
        var veil = document.createElement('div'), w = document.createElement('div'), was = document.activeElement;
        veil.className = 'm2-me-veil'; w.className = 'm2-ask m2-back m2-from';
        w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-labelledby', 'm2-from-h');
        w.innerHTML = '<h3 id="m2-from-h">Maps not where they were</h3>' +
          '<p>' + (rows.length === 1 ? 'This map was' : 'These maps were') + ' copied from GitHub to the folder, and ' + (rows.length === 1 ? 'its file is' : 'their files are') + ' not there under the same name any more.</p>' +
          rows.map(function (x, i) {
            var o = x.c.map(function (k) { return '<option value="' + esc(k) + '">Update it from ' + esc(f.files[k].name) + '</option>'; }).join('') +
              '<option value="keep">Keep it on GitHub as it is</option><option value="bin">Move it to Deleted on GitHub</option>';
            return '<p class="m2-from-row"><label for="m2-from-' + i + '">' + (x.c.length ? 'This looks like <b>' + esc(x.e.name || x.e.title) + '</b> on GitHub (was ' + esc(x.e.file) + ')' : '<b>' + esc(x.e.name || x.e.title) + '</b> (was ' + esc(x.e.file) + ') is not in the folder') + '</label><br>' +
              '<select id="m2-from-' + i + '">' + o + '</select></p>';
          }).join('') +
          (open.length ? '<p>Files not chosen here go to GitHub as new maps.</p>' : '') +
          '<div class="m2-ask-row"><button type="button" class="m2-ui-ask m2-ask-no m2-from-later">Later</button><button type="button" class="m2-ui-ask m2-ask-yes m2-from-go">Continue</button></div>';
        veil.appendChild(w); document.body.appendChild(veil);
        var sels = Array.prototype.slice.call(w.querySelectorAll('select')), go = w.querySelector('.m2-from-go'), later = w.querySelector('.m2-from-later');
        var keys = [].concat(sels, [later, go]);
        var close = function (v) { veil.remove(); window.removeEventListener('keydown', key, true); if (was && was.isConnected && was.focus) was.focus(); res(v); };
        var key = function (e) {   // the page behind takes no keys; Esc is Later, Tab goes round the window
          e.stopImmediatePropagation();
          if (e.key === 'Escape') { e.preventDefault(); close(null); }
          else if (e.key === 'Tab') { e.preventDefault(); var i = keys.indexOf(document.activeElement); keys[(i + (e.shiftKey ? keys.length - 1 : 1)) % keys.length].focus(); }
        };
        sels.forEach(function (s) {   // one file for one map: a file taken by another row is not offered twice
          s.addEventListener('change', function () {
            var taken = sels.map(function (x) { return x.value; });
            sels.forEach(function (x, i) { Array.prototype.forEach.call(x.options, function (op) { op.disabled = op.value !== 'keep' && op.value !== 'bin' && taken.indexOf(op.value) >= 0 && taken[i] !== op.value; }); });
          });
        });
        var seen = {};
        sels.forEach(function (s) { var op = Array.prototype.filter.call(s.options, function (o) { return o.value !== 'keep' && o.value !== 'bin' && !seen[o.value]; })[0]; s.value = op ? op.value : 'keep'; if (op) seen[op.value] = 1; });
        if (sels[0]) sels[0].dispatchEvent(new Event('change'));
        later.addEventListener('click', function () { close(null); });
        go.addEventListener('click', function () { close(sels.map(function (s) { return s.value; })); });
        window.addEventListener('keydown', key, true);
        go.focus();
      });
    }
    function blobText(sha) { return api('/git/blobs/' + sha).then(ghJson).then(function (d) { return textOf(d.content || ''); }); }   // a version by its sha, as git keeps it
    // the text as copied (and its colours), read from GitHub by their shas where this browser does not have them (a copy
    // taken from the folder's record): the base an unchanged copy is told by, and a join's
    function fromBase(fr) {
      return Promise.all([fr.saved === undefined && fr.sha ? blobText(fr.sha).then(function (t) { fr.saved = t; }) : null,
        fr.cols === undefined && fr.colSha ? blobText(fr.colSha).then(function (t) { fr.cols = t; }) : null]);
    }
    // a copy changed in the folder whose map was deleted on GitHub meanwhile: 'bin' (in Deleted there), 'forever' (its
    // page gone), else ''. An SBGN-ML copy of its own has no page
    function siteGone(fr) {
      if (/^maps\/sbgn-ml\//.test(fr.path)) return Promise.resolve('');
      return ghRaw(filePath('maps', fr.site, '.md')).then(function (p) { return !p ? 'forever' : /^deleted:/m.test(p.text) ? 'bin' : ''; });
    }
    function putBack(k, r, fr, t) {   // deleted for good on GitHub: sent again as the map it was, under its ID
      var ext = siteExt(t) || (/\.[^./]+$/.exec(fr.path) || [''])[0];
      return toSiteMany([{ title: r.title, ext: ext, text: t, group: r.group || '', order: siteOrder(r.group || ''), mapId: fr.mapId, ownId: true }]).then(function (a) {   // ownId: the map's own ID, which the site's list may still hold until its build
        if (a[0].err) throw a[0].err;
        var n = onSite(Object.assign({}, r), a[0], r.title);
        delete n.from;
        return idSaid(fr.mapId, n, minePut(n));
      });
    }
    // ---------- Delete map, Deleted, Restore, Delete forever ----------
    // (as a mailbox's or the Mac's Bin). Delete map, the last line of the list's
    // menu on a reader's map or, with a token, on any site map (one with no page of its own: maps/deleted.json), puts the map in Deleted: a group of
    // its own at the end of the list, closed on every page load, seen only by a reader with a token (site maps) or in
    // their own browser (their maps). A deleted map keeps its name and group, gives up its name (a new map may take it:
    // nameTaken leaves Deleted out) and is not edited. Restore puts it back into its group, as "<name> (1)" when its group
    // has that name in its format by then (as Finder);
    // Delete forever takes it out for good: a reader's record and its folder file, a site map's files in one commit (git
    // history still has them). A site map's state is its page's front matter (deleted: <date>, ISO in UTC), kept here
    // meanwhile (atlas-bin-pending: id -> [the date, '' for restored; when]) until the build has it, at most an hour
    // (another device or tab may have changed it since)
    var BIN_KEY;
    function __run20() {   // run at start, in order (__start)
    BIN_KEY = 'atlas-bin-pending';
    RK.when(function () { var o = binPending(); if (Object.keys(o).length && JSON.stringify(RK.out(o)) !== localStorage.getItem(BIN_KEY)) binPendingSet(o); });   // under the IDs once the list is in
    }
    function binPending() { try { var o = JSON.parse(localStorage.getItem(BIN_KEY) || '{}'); return byKey(o && typeof o === 'object' && !Array.isArray(o) ? RK.in(o) : {}); } catch (e) { return byKey({}); } }
    function binPendingSet(o) { try { if (Object.keys(o).length) localStorage.setItem(BIN_KEY, JSON.stringify(RK.out(o))); else localStorage.removeItem(BIN_KEY); } catch (e) { failed("own.js binPendingSet", e); } }   // each under its map's ID
    function binState(m, pend) {   // a site map's date in Deleted, '' if not; what this page did wins until the build has it (then let go)
      var p = pend[m.id];
      var since = Array.isArray(p) && m.written && m.written >= new Date(p[1]).toISOString();   // a build of this write or a later one (another tab's, another device's): the build's word
      if (!Array.isArray(p) || since || ((m.deleted || '') === p[0] && !V.pageBehind(m)) || Date.now() - p[1] > 3600000) { delete pend[m.id]; return m.deleted || ''; }   // an earlier build that agrees settles nothing
      return p[0];
    }
    function binClear(id) { var p = binPending(); if (id in p) { delete p[id]; binPendingSet(p); } }
    function textOf(b64) { return new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\n/g, '')), function (c) { return c.charCodeAt(0); })); }   // GitHub's base64 content as text
    function ghPost(path, body, method) { return api(path, { method: method || 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(ghJson); }
    function ghErr(s) { var e = new Error('GitHub refused (' + s + ')'); e.status = s; return e; }
    function ghJson(r) { return r.ok ? answer(r) : r.json().catch(function () { return {}; }).then(function (d) { var e = new Error('GitHub refused (' + r.status + (d && d.message ? ': ' + d.message : '') + ')'); e.status = r.status; throw e; }); }
    // maps/<id>.md's front matter changed by edit({ get, set, drop }) in one commit, the closing line and the body as they were
    // One page write at a time from this page: two at once on main refuse each other (409, the branch moved), as several
    // maps restored together did; a write still refused (another tab, an editor save) is read and tried up to three times
    // more; a write that never answers holds the next ones 30 s at most from its start
    function __run21() {   // run at start, in order (__start)
    }
    // spec: the page's edit as data, so it can be kept and sent later: set { line: value }, drop [line], follow: the title
    // takes set.topic where it was the topic, need: a line the page must have, was: lines read before (this page's undo
    // of a move); show: what the list shows meanwhile (a name: { was, to }), kept beside it
    function siteFront(id, spec, message) {
      V.pageSent(id, '');   // held from the moment it is asked for, also while it waits behind other writes; then until a build of this write
      var show = spec.show; delete spec.show;
      return opSend('front', { id: id, stem: stemOf(id), spec: spec, message: message }, [id], show).catch(function (e) { V.pageSent(id, null); throw e; });
    }
    function frontEdit(id, spec) {
      return function (f) {
        if (spec.need && f.get(spec.need) === null) throw new Error('its page has no ' + spec.need + ' line');
        if (spec.was) { var w = {}; spec.was.forEach(function (k) { w[k] = f.get(k); }); pageWas[id] = w; }
        if (spec.follow && spec.set && f.get('title') === f.get('topic')) f.set('title', spec.set.topic);
        (spec.drop || []).forEach(function (k) { f.drop(k); });
        Object.keys(spec.set || {}).forEach(function (k) { f.set(k, spec.set[k]); });
      };
    }
    // The list's outbox (notes/offline.md, The plan to build, items 1 to 3): every change the list sends to GitHub (a
    // page's edit, a group renamed, Deleted's file, Delete forever) is first kept in this browser (outbox.js, ops), then
    // sent with every change kept before it, in the order kept (opsRound: one round at a time in this tab, the lock
    // atlas-ops across tabs, so order holds across tabs and visits), and let go once GitHub has it. A send that fails for
    // want of a connection, with GitHub's 5xx or the token refused ends the round: it and every change after it stay,
    // nothing is said per action (core.js sendFailed: the Edit window's line and the cloud, or the token's window) and the
    // caller gets WAIT, so the list keeps showing the change; the next round is core.js sendWaiting's (the connection
    // back, every 30 s, the page opened, the next save) or the next change's. GitHub refusing a change for another
    // reason lets it go: its caller, when it is this tab's, gets the refusal and puts the list back; else opUndone does.
    var WAIT, opsWait, opsLast, opsOut, opsAwait, opsStuckNow, mineStuck, roundRun, idsMemo, RUN;
    function __run31() {   // run at start, in order (__start)
    WAIT = { waiting: true }, opsWait = [], opsLast = null, opsOut = {}, opsAwait = {}, opsStuckNow = null, mineStuck = {}, roundRun = null, idsMemo = null;
    RUN = {
      front: function (a) { return frontWrite(a.id, frontEdit(a.id, a.spec), a.message, 0, a.stem); },
      group: function (a) { return siteGroupTo(a.ids, a.g, a.ex, a.gs, a.stems); },
      bin: function (a) {
        var at = new Date().toISOString();   // written: the viewer waits for a build that new
        return binFileWrite(function (o) { a.ids.forEach(function (id) { if (a.on) o[id] = { deleted: a.date, written: at }; else delete o[id]; }); },
          (a.on ? 'Deleted in the viewer: ' : 'Restored in the viewer: ') + a.ids.map(stemOf).join(', '), 0).then(function () { return at; });
      },
      erase: function (a) { return siteErase(a.ids, a.gone, a.stems); },
      groups: function (a) { return ghGsWrite(a.groups, 'Folders changed in the viewer', 0, a.web !== undefined ? a.web : ghWebList()); },
      move: function (a) { return tabWrite(a, 0); },
      places: function (a) { return placesWrite(a.acts, a.message || 'Places changed in the viewer', 0); }
    };
    }
    // one tab sends at a time; a send that never answers lets the others go after a minute (taken as no connection:
    // kept, tried again; each kind of change written twice gives the same result)
    function opLocked(f) {
      var g = function () { return Promise.race([f(), new Promise(function (ok, no) { setTimeout(function () { no(new TypeError('no connection (no answer in a minute)')); }, 60000); })]); };
      return navigator.locks && navigator.locks.request ? navigator.locks.request('atlas-ops', g) : g();
    }
    // the names the maps' files are stored under (V.stemOf), kept with a change when it is asked, so a change waiting in
    // the outbox is written to the files it was asked for
    function opStems(a) {
      if (a && a.ids && !a.stems) a.stems = a.ids.map(function (id) { return stemOf(id); });
      if (a && a.pages) a.pages.forEach(function (p) { if (p.stem == null) p.stem = stemOf(p.id); });
    }
    function opSend(kind, args, ids, show) {
      opStems(args);
      var op = { key: repo(), kind: kind, args: args, ids: ids, show: show || null };
      idsMemo = null;
      return opsKeep(op).then(function () {
        opsWait.push(op);
        opsAwait[op.seq] = 1;   // its refusal is this caller's to say
        var round = function (n) {   // a round under way may have read the store before this change was in it: one more
          return opsRound().then(function () {
            var x = opsOut[op.seq];
            if (!x && n < 3 && opsWait.some(function (o) { return o.seq === op.seq; }) && !opsStuckNow) return round(n + 1);
            delete opsOut[op.seq]; delete opsAwait[op.seq];
            if (x && x.e) throw x.e;
            return x ? x.r : WAIT;
          });
        };
        return round(0);
      }, function () {   // a browser that keeps nothing: sent at once, as before
        return opLocked(function () { return RUN[kind](args); }).then(function (r) { opAfter(op, r); return r; });
      });
    }
    function opsRound() {   // every change kept for this site sent in order, stopping at the first that must wait
      if (!(repo() && token())) return Promise.resolve({ sent: 0, stuck: null, back: [] });
      if (roundRun) return roundRun;
      var out = { sent: 0, stuck: null, back: [] }, failed = [];
      roundRun = opsLoad().then(function (all) {   // opsStuckNow: the last round ended on a change that waits
        return all.reduce(function (q, op) {
          return q.then(function () {
            if (out.stuck) return;
            return opLocked(function () {
              return opsHas(op.seq).then(function (still) {
                if (!still) return { gone: true };   // sent by another tab
                return RUN[op.kind](op.args).then(function (r) { return opsDone(op.seq).then(function () { return { r: r }; }); });   // let go inside the lock, so no other tab sends it again
              });
            }).then(function (x) {
              opForget(op);
              if (x.gone) { opsOut[op.seq] = { r: op.at }; if (op.kind === 'move') moveGone(op); return; }
              opAfter(op, x.r); opsOut[op.seq] = { r: x.r }; out.sent++;
              if ((opsLast || []).indexOf(op.seq) >= 0) out.back = out.back.concat(op.ids || []);
            }, function (e) {
              var why = whyFailed(e);
              if (why !== 'other') { out.stuck = why; return; }
              opForget(op);
              opsOut[op.seq] = { e: e };
              if (!opsAwait[op.seq]) failed.push(opUndone(op, e));
              return opsDone(op.seq);
            });
          });
        }, Promise.resolve());
      }).then(function () {
        opsStuckNow = out.stuck; idsMemo = null;
        if (out.stuck) { opsHold(); sendFailed(out.stuck); }
        if (failed.length) { V.refreshMine(); warn('Not changed on GitHub: ' + failed.join(', ') + '. The list shows the GitHub version.'); }
        return out;
      }, function () { return out; });
      roundRun = roundRun.then(function (x) { roundRun = null; return x; });
      return roundRun;
    }
    function moveGone(op) { tabLetGo(op.args); placesStale(); privSoon(); }   // a move another tab of this browser has sent: read again from GitHub
    function opForget(op) { opsWait = opsWait.filter(function (o) { return o.seq !== op.seq; }); idsMemo = null; }
    function opAfter(op, r) {   // GitHub has it: what the page holds until a build of it
      var a = op.args;
      if (op.kind === 'front') V.pageSent(a.id, r);
      else if (op.kind === 'move') a.pages.forEach(function (p) { V.pageSent(p.id, r); if (p.gave && idGiven && idGiven[p.id]) idGiven[p.id].w = 1; if (tabNow[p.id] && tabNow[p.id].n === a.n) tabNow[p.id].w = r; });
      else if (op.kind === 'bin') a.ids.forEach(function (id) { V.pageSent(id, a.on ? r : null); });   // restored: no line left to wait for
      else if (op.kind === 'erase') hiddenSet(siteHidden().filter(function (id) { return a.ids.indexOf(id) < 0; }));
    }
    function opUndone(op, e) {   // refused when sent by a later round: the list back to how GitHub has it, said once
      var a = op.args;
      if (op.kind === 'places') { placesStale(); privSoon(); return 'the places (' + (e && e.message ? e.message : e) + ')'; }   // read again from GitHub
      if (op.kind === 'move') { tabLetGo(a); placesStale(); privSoon(); }   // read again from GitHub
      if (op.kind === 'groups') { if (ghGs) { ghGs.sha = ''; ghGsWrote.at = 0; } privSoon(); return 'the folders (' + (e && e.message ? e.message : e) + ')'; }   // read again from GitHub
      (op.ids || []).forEach(function (id) {
        V.pageSent(id, null);
        if (op.kind === 'group' || (op.kind === 'front' && a.spec.set && 'group' in a.spec.set)) V.setMoved(id, null);
        if (op.kind === 'bin' || binOf(op)) binClear(id);
        if (op.show && op.show.to) delete renamed[id];
        if (op.kind === 'erase') delete hiddenGone[id];
      });
      return (op.ids || []).map(function (id) { var m = V.byId[id]; return m ? mapName(m) : id; }).join(', ') + ' (' + (e && e.message ? e.message : e) + ')';
    }
    function binOf(op) {   // a page's edit into Deleted (its date) or out of it (''), else null
      var sp = op.kind === 'front' && op.args.spec;
      if (!sp) return null;
      if (sp.set && 'deleted' in sp.set) return [JSON.parse(sp.set.deleted)];
      return (sp.drop || []).indexOf('deleted') >= 0 ? [''] : null;
    }
    // what the list shows of the changes still waiting (an earlier visit's, another tab's): names, held states, erased maps;
    // the held states kept past their hour while they wait. The last change of a map wins
    function opsHold() {
      var pend = binPending(), n = 0, any = false, moves = false;
      opsWait.forEach(function (op) {
        if (op.kind === 'move') {
          op.args.pages.forEach(function (p) { tabHold(p, op.args.n); V.pageSent(p.id, ''); if (p.gave) { idGiven = idGiven || byKey({}); if (!idGiven[p.id]) idGiven[p.id] = { id: p.gave }; } });
          any = moves = true; return;
        }
        var b = op.kind === 'bin' ? [op.args.on ? op.args.date : ''] : binOf(op);
        (op.ids || []).forEach(function (id) {
          if (op.show && op.show.to) { renamed[id] = { was: op.show.was, to: op.show.to }; any = true; }
          if (op.kind === 'erase') { hiddenGone[id] = 1; any = true; }
          if (op.kind === 'front' || op.kind === 'bin') V.pageSent(id, '');
          if (b) { pend[id] = [b[0], Date.now()]; n++; }
        });
      });
      if (n) binPendingSet(pend);
      if (moves) privRows();   // once, after the last: the list never drawn between two moves of a map
      return any || n > 0;
    }
    function opsLoad() {   // this site's waiting changes, as stored now (another tab's too)
      return opsAll(repo()).then(function (all) {
        opsWait.filter(function (o) { return o.kind === 'move' && !all.some(function (x) { return x.seq === o.seq; }); }).forEach(moveGone);
        opsWait = all; idsMemo = null;
        if (opsLast === null) { opsLast = all.map(function (o) { return o.seq; }); if (opsHold()) V.refreshMine(); }
        return all;
      }, function () { return opsWait; });
    }
    // the list's changes, then the reader's own maps not on GitHub yet (upAll, after the round: its own sends are changes
    // of the list too). Gives the round's { sent, stuck, back: the ids of maps of the last visit's changes sent }
    function opsDrain() {
      return opsRound().then(function (x) { return x.stuck ? x : upAll().then(function () { return x; }, function () { return x; }); });
    }
    // the maps whose changes wait (the list's rows: a reader's own map by its own id), for the grey line and the clouds;
    // worked out once for a list drawn
    function opsIds() {
      if (idsMemo) return idsMemo;
      var bySite = {}, o = {};
      Object.keys(mine).forEach(function (k) { if (mine[k].site) bySite[mine[k].site] = k; });
      opsWait.forEach(function (op) { (op.ids || []).forEach(function (id) { o[keyIn(bySite[id] || id)] = 1; }); });   // each by its key in the list (a map of this browser's record id: its ID where it is its own)
      Object.keys(mineStuck).forEach(function (k) { if (mine[k]) o[keyIn(k)] = 1; });
      idsMemo = Object.keys(o);
      setTimeout(function () { idsMemo = null; }, 0);
      return idsMemo;
    }
    function frontText(id, md0, edit, at) {   // page <id>.md's text (md0; null: a page made now) with its front matter changed by edit, stamped written: at
      var md = md0 === null ? '---\ntitle: ' + JSON.stringify((V.byId[id] && mapName(V.byId[id])) || id) + '\n---\n' : md0;
      var fm = /^---(\r?\n)([\s\S]*?)\r?\n---/.exec(md);   // the front matter only, in the file's line ends
      if (!fm) throw new Error('its page has no front matter');
      var nl = fm[1], head = fm[2];
      edit({
        get: function (k) { var x = head.match(new RegExp('^' + k + ':[ \\t]*([^\\r\\n]*)', 'm')); return x ? x[1].replace(/^"(.*)"$/, '$1') : null; },
        set: function (k, v) { var re = new RegExp('^' + k + ':[^\\r\\n]*', 'm'); head = re.test(head) ? head.replace(re, function () { return k + ': ' + v; }) : head + nl + k + ': ' + v; },
        drop: function (k) { head = head.replace(new RegExp('^' + k + ':.*(\\r?\\n|$)', 'm'), '').replace(/\r?\n$/, ''); }
      });
      head = /^written:/m.test(head) ? head.replace(/^written:[^\r\n]*/m, function () { return 'written: ' + JSON.stringify(at); }) : head + nl + 'written: ' + JSON.stringify(at);
      md = '---' + nl + head + fm[0].slice(3 + nl.length + fm[2].length) + md.slice(fm[0].length);
      return md;
    }
    function frontWrite(id, edit, message, tries, stem) {
      stem = stem || stemOf(id);   // the name kept when it was asked, else the list's
      var path = '/contents/' + ghPath(filePath('maps', stem, '.md')), at = new Date().toISOString();   // written: when this page last wrote it (the viewer waits for a build that new, V.pageBehind)
      var pm = V.byId[id], bare = !!pm && !!pm.priv && !pm.mine;   // a map file of the data repository with no page beside it (saved there from outside, or saved back after its page went): its page made at the first write, as the list already shows it
      return api(path + '?ref=main').then(function (r) {
        if (r.status === 404 && bare) return { content: null, sha: undefined };
        if (!r.ok) { var e = new Error(r.status === 404 ? 'it has no page of its own' : 'GitHub refused (' + r.status + ')'); e.noPage = r.status === 404; e.status = r.status; throw e; }
        return answer(r);
      })
        .then(function (d) {
          var md = frontText(id, d.content === null ? null : textOf(d.content), edit, at);
          return api(path, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: message + ': ' + id, content: b64(md), sha: d.sha, branch: 'main' }) });
        }).then(function (r) {
          if ((r.status === 409 || r.status === 422) && tries < 3) return new Promise(function (ok) { setTimeout(ok, 500 * (tries + 1)); }).then(function () { return frontWrite(id, edit, message, tries + 1, stem); });   // read again: another write came first
          if (!r.ok) throw ghErr(r.status);
          return at;
        });
    }
    function siteBin(id, on, topic) {   // a site map into Deleted (on) or out of it (its new name, when its own was taken)
      var day = new Date().toISOString().slice(0, 10);
      if (placesHas(id)) {   // places.tsv's deleted column alone; a restore under a new name still writes it as the page's topic (what a map is stays in its page)
        var dWas = (placesDeleted() || {})[id] || day;   // its date in Deleted, put back if the topic is refused
        placesMark(id, on ? day : '');
        if (on || !topic || pageless((V.siteList || []).filter(function (x) { return x.id === id; })[0])) return Promise.resolve();
        var rn = renamed[id], sp = { set: { topic: JSON.stringify(topic.replace(/["\\]/g, '')) }, follow: true };
        if (rn) sp.show = { was: rn.was, to: rn.to };
        return siteFront(id, sp, 'Map restored in the viewer').catch(function (e) { placesMark(id, dWas); V.refreshMine(); throw e; });
      }
      placesMark(id, on ? day : '');
      if (pageless((V.siteList || []).filter(function (x) { return x.id === id; })[0])) return pagelessBin(id, on);   // its line in maps/deleted.json
      var pend = binPending(), was = pend[id], date = new Date().toISOString().slice(0, 19) + 'Z';
      pend[id] = [on ? date : '', Date.now()]; binPendingSet(pend);
      var n = renamed[id], spec = on ? { set: { deleted: JSON.stringify(date) } } : { drop: ['deleted'] };
      if (!on && topic) { spec.set = { topic: JSON.stringify(topic.replace(/["\\]/g, '')) }; spec.follow = true; if (n) spec.show = { was: n.was, to: n.to }; }
      return siteFront(id, spec, on ? 'Map deleted in the viewer' : 'Map restored in the viewer').catch(function (e) {
        var p = binPending(); if (was === undefined) delete p[id]; else p[id] = was; binPendingSet(p);
        placesMark(id, on ? '' : day);   // its rows as the page stays
        V.refreshMine(); throw e;
      });
    }
    // A map the build makes with no page of its own (an SBGN-ML twin, an external example, an SBML group's map: its entry
    // says pageless) keeps its Deleted state in maps/deleted.json (id -> { deleted: <date> or "forever", written: <when> }),
    // which build.py reads; a restored map's line goes. Written one write at a time, as the pages, read again when GitHub
    // refuses it; the maps asked for in one go (Delete group, its undo) in one write
    var BIN_FILE;
    function __run22() {   // run at start, in order (__start)
    BIN_FILE = 'maps/deleted.json';
    }
    function pageless(m) { return !!m && !m.mine && !!m.pageless; }
    function binFileRead(d) { try { var o = d && d.content ? JSON.parse(textOf(d.content)) : {}; return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch (e) { return {}; } }
    function binFileText(o) { return JSON.stringify(o, null, 1) + '\n'; }
    function binFileGet(ref) { return api('/contents/' + BIN_FILE + '?ref=' + (ref || 'main')).then(function (r) { return r.status === 404 ? {} : ghJson(r); }); }
    function binFileWrite(edit, message, tries) {
      return binFileGet().then(function (d) {
        var o = binFileRead(d); edit(o);
        return api('/contents/' + BIN_FILE, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: message, content: b64(binFileText(o)), sha: d.sha || undefined, branch: 'main' }) });
      }).then(function (r) {
        if ((r.status === 409 || r.status === 422) && tries < 3) return new Promise(function (ok) { setTimeout(ok, 500 * (tries + 1)); }).then(function () { return binFileWrite(edit, message, tries + 1); });
        if (!r.ok) throw ghErr(r.status);
      });
    }
    // The GitHub tab's groups where the data repository has no places.tsv (with one, its rows hold every folder and
    // this file is neither read nor written: ghGsList): a group exists through its maps' group: lines and
    // through maps/groups.json ({ "groups": [paths in the list's order] }), so a group emptied by Move to, a drag or
    // Delete map stays, with No maps yet, until Delete group; a group made there (Add group, New group inside) is one of
    // them, so the maps moved into it are written to their pages. The file is written whole (the GitHub tab's groups as
    // the list orders them, the empty ones in their places), through the outbox (kind groups), and read with the maps'
    // listing (privRead); kept in this browser for the next load (GHGS_KEY). build.py reads no .json in maps/ but
    // deleted.json
    var GHGS_FILE, GHGS_KEY, ghGs;
    function __run33() {   // run at start, in order (__start)
    GHGS_FILE = 'maps/groups.json'; GHGS_KEY = 'atlas-gh-groups';
    ghGs = (function () { try { var o = JSON.parse(localStorage.getItem(GHGS_KEY) || 'null'); return o && Array.isArray(o.groups) ? o : null; } catch (e) { return null; } })();
    }
    function ghGsOn() { return privOn() && !!ghGs && ghGs.repo === repo(); }
    function ghGsList() { return ghGsOn() && !placesOn() ? ghGs.groups : []; }   // with places.tsv the file holds every folder (ghKept, webKept): maps/groups.json neither read nor written
    // The Website tab's folders made there and waiting for their first map (New folder, New folder inside in that tab): no
    // public version shows them, so maps/groups.json keeps them under web, the owner's alone (a visitor reads no data
    // repository, and build.py no .json in maps/ but deleted.json). Drawn in the Website tab only while it shows no map in them
    function ghWebList() { return ghGsOn() && !placesOn() ? ghGs.web || [] : []; }
    function ghWebKeep(web, passing) { ghGsKeep(ghGsList().slice(), undefined, passing, web); }
    function ghWebSet(web, quiet) {   // as ghGsSet, the Website tab's kept folders
      if (!privOn() || placesOn()) return Promise.resolve();
      if (ghGsOn() && ghWebList().join('\n') === web.join('\n')) return Promise.resolve();
      ghWebKeep(web.slice());
      ghGsWrote.at = Date.now();
      if (!quiet) V.refreshMine();
      return opSend('groups', { groups: ghGsList().slice(), web: web.slice() }, []).catch(function (e) { warn('Folders changed in this browser only. Not on GitHub (' + (e && e.message ? e.message : e) + ').'); });
    }
    function ghGsKeep(groups, sha, passing, web) {   // the groups as known now (sha: the file's, when read from GitHub); passing: a new group still being named, not kept for the next load; web: the Website tab's (kept as they are when not given)
      var same = !!ghGs && ghGs.repo === repo();
      ghGs = { repo: repo(), groups: groups, web: web || (same && ghGs.web) || [], sha: sha !== undefined ? sha : same ? ghGs.sha : null };
      gAllMemo = null;
      if (!passing) try { localStorage.setItem(GHGS_KEY, JSON.stringify(ghGs)); } catch (e) { failed("own.js ghGsKeep", e); }
    }
    var ghGsWrote;   // { shas: the file's shas this browser wrote, at: when it last wrote }: a listing read before GitHub has the write leaves the groups as written
    function __run34() {   // run at start, in order (__start)
    ghGsWrote = { shas: {}, at: 0 };
    }
    function ghGsUniq(a) { return a.filter(function (g, i) { return g && a.indexOf(g) === i; }); }
    function ghGsDrop() { ghGs = null; try { localStorage.removeItem(GHGS_KEY); } catch (e) { failed("own.js ghGsDrop", e); } }
    // the GitHub tab's groups in the list's order: those of the data repository's maps (the groups holding them too), the
    // kept ones where the file has them, after the group before them there
    function ghGsNow() {
      var out = [], add = function (g, at) { if (g && out.indexOf(g) < 0) out.splice(at == null ? out.length : at, 0, g); };
      V.maps.forEach(function (m) { if (m.priv && !m.mine && !m.binned && m.group && !ownGroup(m.group)) { V.gAbove(m.group).forEach(function (u) { add(u); }); add(m.group); } });
      var kept = ghGsList();
      kept.forEach(function (g, i) {
        if (out.indexOf(g) >= 0) return;
        for (var j = i - 1, at = 0; j >= 0; j--) { var k = out.indexOf(kept[j]); if (k >= 0) { at = k + 1; while (at < out.length && gIn(out[at], kept[j])) at++; break; } }
        add(g, at);
      });
      return out;
    }
    function ghGsSet(groups, quiet) {   // the groups written to GitHub (a change of nothing writes nothing); quiet: the caller draws the list
      if (!privOn() || placesOn()) return Promise.resolve();
      if (ghGs && ghGs.repo === repo() && ghGs.groups.join('\n') === groups.join('\n')) return Promise.resolve();
      ghGsKeep(groups.slice());
      ghGsWrote.at = Date.now();
      if (!quiet) V.refreshMine();
      return opSend('groups', { groups: groups.slice(), web: ghWebList().slice() }, []).catch(function (e) { warn('Folders changed in this browser only. Not on GitHub (' + (e && e.message ? e.message : e) + ').'); });
    }
    // before a change that may empty a group of the GitHub tab: what the groups are now, so the emptied one keeps its place
    function ghGsBefore() { return privOn() ? ghGsNow() : null; }
    function ghGsAfter(before) { if (before) ghGsSet(ghGsMerge(before, ghGsNow())); }
    function ghGsMerge(a, b) {   // a's groups in a's order, b's new ones after the group before them in b
      var out = a.slice();
      b.forEach(function (g, i) { if (out.indexOf(g) >= 0) return; var k = i ? out.indexOf(b[i - 1]) : -1; out.splice(k + 1, 0, g); });
      return out;
    }
    function ghGsWrite(groups, message, tries, web) {   // web: the Website tab's kept folders, written only when there are some
      var o = { groups: groups }; if (web && web.length) o.web = web;
      return api('/contents/' + GHGS_FILE + '?ref=main').then(function (r) { return r.status === 404 ? {} : ghJson(r); }).then(function (d) {
        if (d.content && !(ghGs && ghGs.repo === repo() && ghGs.sha)) {   // the file never read here (a fresh browser writing before its first listing): what GitHub has is kept, this browser's added
          var f = null; try { f = JSON.parse(textOf(d.content)); } catch (e) { failed("own.js ghGsWrite", e); }
          var str = function (a) { return Array.isArray(a) ? a.filter(function (g) { return typeof g === 'string' && g; }) : []; };
          if (f) { o.groups = groups = ghGsMerge(str(f.groups), groups); web = ghGsMerge(str(f.web), web || []); if (web.length) o.web = web; }
        }
        return api('/contents/' + GHGS_FILE, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: message, content: b64(JSON.stringify(o, null, 1) + '\n'), sha: d.sha || undefined, branch: 'main' }) });
      }).then(function (r) {
        if ((r.status === 409 || r.status === 422) && tries < 3) return new Promise(function (ok) { setTimeout(ok, 500 * (tries + 1)); }).then(function () { return ghGsWrite(groups, message, tries + 1, web); });
        if (!r.ok) throw ghErr(r.status);
        return answer(r).then(function (j) {
          var sha = j && j.content ? j.content.sha : null;
          if (sha) ghGsWrote.shas[sha] = 1;
          ghGsWrote.at = Date.now();
          if (ghGs && ghGs.repo === repo() && ghGs.groups.join('\n') === groups.join('\n') && (ghGs.web || []).join('\n') === (web || []).join('\n')) ghGsKeep(groups, sha);
        }, function (e) { failed("own.js ghGsWrite", e); });
      });
    }
    function ghGsRead(f) {   // privRead: maps/groups.json from the listing (f, or none), read when its sha is new; changes waiting to be sent win
      if (placesOn()) return false;
      var waiting = opsWait.filter(function (o) { return o.kind === 'groups'; }).pop();
      if (waiting) { var ww = waiting.args.web || []; if (!ghGsOn() || ghGs.groups.join('\n') !== waiting.args.groups.join('\n') || ghWebList().join('\n') !== ww.join('\n')) { ghGsKeep(waiting.args.groups.slice(), undefined, false, ww.slice()); return true; } return false; }
      if (f && ghGsWrote.shas[f.sha]) { if (ghGsOn() && ghGs.sha !== f.sha && ghGs.sha && ghGsWrote.shas[ghGs.sha]) return false; }   // its own write: nothing to read
      else if (Date.now() - ghGsWrote.at < 300000) return false;   // GitHub's listing may still give the file of before a write of this browser's (privText): read again once it has settled
      if (!f) { var had = ghGsList().length + ghWebList().length; if (!ghGs || ghGs.repo !== repo() || ghGs.sha) ghGsKeep([], null, false, []); return had > 0; }
      if (ghGs && ghGs.repo === repo() && ghGs.sha === f.sha) return false;
      return privText(f.path, f.sha).then(function (t) {
        var o = null; try { o = JSON.parse(t); } catch (e) { failed("own.js ghGsRead", e); }
        var gs = o && Array.isArray(o.groups) ? o.groups.filter(function (g) { return typeof g === 'string' && g; }) : [];
        var ws = o && Array.isArray(o.web) ? o.web.filter(function (g) { return typeof g === 'string' && g; }) : [];
        var changed = !ghGsOn() || ghGs.groups.join('\n') !== gs.join('\n') || ghWebList().join('\n') !== ws.join('\n');
        ghGsKeep(gs, f.sha, false, ws);   // a file that is not JSON: read as none, not read again until it changes
        return changed;
      }).catch(function () { return false; });
    }

    // places.tsv (book/map-places.md): where every folder and map of the list sits, one file at the data repository's
    // top, read and written by places.js. The GitHub tab's state: plc = { repo, sha, rows }, kept in this browser for the
    // next load (PLC_KEY, the file's text); read beside the maps' listing (privRead), a new sha taken unless this browser
    // wrote the file in the last five minutes (GitHub's API may still give the file of before); the changes still waiting
    // to be sent (opsWait, kind places) applied on top. Every list change of the GitHub tab is an action on the rows
    // (placesDo: applied here at once, then sent through the outbox, kind places, made again on GitHub's file when it
    // changed meanwhile), undone by the actions apply gave back
    var PLC_KEY, plc, plcWrote, plcTag, plStart, plEmpty;   // plcTag: GitHub's ETag of the file last read; plStart, plEmpty: a new site's table (placesOn)
    function __run35() {   // run at start, in order (__start)
    PLC_KEY = 'atlas-places'; plcWrote = { shas: {}, at: 0 }; plcTag = null; plStart = null; plEmpty = null; plSend = null; plWebAt = null; plNew = null; webTreeMemo = { rows: null, t: null }; webNewAt = null;
    plc = (function () { try { var o = JSON.parse(localStorage.getItem(PLC_KEY) || 'null'); return o && typeof o.text === 'string' ? { repo: o.repo, sha: o.sha || null, rows: Places.parse(o.text).rows } : null; } catch (e) { return null; } })();
    }
    var plWebAt;   // the tab a step was made in, while its redo runs (remapU); set in __run35
    function plWeb() { return plWebAt !== null ? plWebAt : webTab(); }
    // on where GitHub has the file with rows, and on a new site: a data repository whose maps/ holds nothing (plEmpty,
    // the last listing), no folder in maps/groups.json, and a site whose build shows no map (its index read). There the
    // first folder or map starts the file in the newer form, the register of maps (places.js apply on an empty table), so
    // its maps' IDs live in their rows from the start; once started (plStart) it stays on until GitHub has the file, so a
    // map made while the first write waits, or an undo of that write, keeps to the table; an empty file on such a site
    // counts. A site with maps and no file keeps maps/groups.json and the pages' group, order and map-id lines
    function placesOn() { return privOn() && !!plc && plc.repo === repo() && (plc.rows.length > 0 || plStart === repo() || (plEmpty === repo() && (!!plc.sha || plNew0()))); }
    function plNew0() {   // nothing on the site yet: started from here on
      var none = !(ghGs && ghGs.repo === repo() && (ghGs.groups.length || (ghGs.web || []).length))
        && Array.isArray(V.siteList) && !V.siteList.some(function (m) { return !m.mine && !m.priv; });   // nor a map the site's build shows (an atlas whose maps come from its own build); none before its index is read
      if (none) plStart = repo();
      return none;
    }
    function plStartSet(files) {   // privRead, once the listing, groups.json and places.tsv are read: files, the listing of maps/
      plEmpty = !files.length ? repo() : null;   // anything in maps/ (a map, a page, groups.json, deleted.json): not a new site
      if (plc && plc.repo === repo() && plc.sha) plStart = null;   // GitHub has the file: its rows decide
      else if (plStart !== repo()) plStart = null;
    }
    function placesKeep(rows, sha) {
      var same = !!plc && plc.repo === repo();
      plc = { repo: repo(), rows: rows, sha: sha !== undefined ? sha : same ? plc.sha : null };
      try { localStorage.setItem(PLC_KEY, JSON.stringify({ repo: plc.repo, sha: plc.sha, text: Places.write(rows) })); } catch (e) { failed("own.js placesKeep", e); }
    }
    function placesStale() { if (plc) plc.sha = null; plcWrote.at = 0; plcTag = null; }   // a write refused: the rows read again from GitHub, whole
    function placesWaiting(rows, sent) {   // the actions not yet on GitHub, applied on top of what was read; one that no longer applies is left out; sent: the actions just written, still in opsWait until the round lets them go
      opsWait.filter(function (o) { return (o.kind === 'places' || o.kind === 'move') && o.args.acts !== sent; }).forEach(function (o) { try { rows = Places.apply(rows, o.args.acts).rows; } catch (e) { failed("own.js placesWaiting", e); } });
      return rows;
    }
    function placesRead() {   // privRead: true when the rows changed
      if (Date.now() - plcWrote.at < 300000 && plc && plc.repo === repo()) return Promise.resolve(false);   // GitHub may still answer with the file of before this browser's write
      var at = plcWrote.at, tag = plc && plc.repo === repo() && plc.sha ? plcTag : null;
      return api('/contents/places.tsv?ref=main', tag ? { headers: { 'If-None-Match': tag } } : undefined).then(function (r) {   // unchanged since the last read: 304, nothing sent again
        if (r.status === 304) return null;
        if (r.status === 404) return {};
        var e = r.headers && r.headers.get ? r.headers.get('ETag') : null;
        return ghJson(r).then(function (d) { if (e && d && d.sha) plcTag = e; return d; });
      }).then(function (d) {
        if (!d || plcWrote.at !== at) return false;   // not changed; or a change made here while it was read: its rows stay, read again next time
        if (!d.sha) { var had = !!(plc && plc.repo === repo() && plc.rows.length); placesKeep([], null); return had; }
        if (plc && plc.repo === repo() && plc.sha === d.sha) return false;
        if (plcWrote.shas[d.sha] && plc && plc.repo === repo() && plc.sha) { plc.sha = d.sha; return false; }   // its own write (not after a refusal: then read whole)
        var was = plc && plc.repo === repo() ? Places.write(plc.rows) : '', got = Places.parse(textOf(d.content || ''));
        if (got.unread.length) { placesUnread(got.unread); return false; }   // part of the file not read: the rows as kept, nothing written from it
        var rows = placesWaiting(got.rows);
        placesKeep(rows, d.sha);
        return Places.write(rows) !== was;
      }).catch(function () { return false; });   // not read: the rows as kept
    }
    function placesWrite(acts, message, tries) {   // the outbox's send: GitHub's file read, the actions made on it, written with the sha read; refused meanwhile (409, 422): again, three tries
      var rows = null;
      return api('/contents/places.tsv?ref=main').then(function (r) { return r.status === 404 ? {} : ghJson(r); }).then(function (d) {
        var got = d.content ? Places.parse(textOf(d.content)) : { rows: [], unread: [] };
        if (got.unread.length) { placesUnread(got.unread); throw new Error('places.tsv on GitHub has lines this viewer cannot read (' + got.unread[0] + '), not written'); }   // written back, they would be gone
        rows = Places.apply(got.rows, acts).rows;   // a change that would leave the list wrong throws: not sent again
        return api('/contents/places.tsv', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: message, content: b64(Places.write(rows)), sha: d.sha || undefined, branch: 'main' }) });
      }).then(function (r) {
        if ((r.status === 409 || r.status === 422) && tries < 3) return new Promise(function (ok) { setTimeout(ok, 500 * (tries + 1)); }).then(function () { return placesWrite(acts, message, tries + 1); });
        if (!r.ok) throw ghErr(r.status);
        return answer(r).then(function (j) { placesSent(rows, j && j.content ? j.content.sha : null, acts); }, function (e) { failed("own.js placesWrite", e); });
      });
    }
    function placesSent(rows, sha, acts) {   // GitHub has the rows written with acts, the file's blob sha
      if (sha) plcWrote.shas[sha] = 1;
      plcWrote.at = Date.now();
      var later = opsWait.filter(function (o) { return (o.kind === 'places' || o.kind === 'move') && o.args.acts !== acts; }).length;
      if (!later && plc && plc.repo === repo()) placesKeep(placesWaiting(rows, acts), sha);   // nothing after it waiting: GitHub's rows are this browser's
    }
    // acts applied to the rows here at once and sent; gives the actions that undo them, or null where nothing was done
    // (no places file, or a change that would leave the list wrong: said in one line, nothing written)
    var plUnreadSaid;
    function placesUnread(unread) {   // said once per file content: what in places.tsv could not be read
      var k = unread.join('; ');
      if (plUnreadSaid === k) return;
      plUnreadSaid = k;
      warn('Folders not changed: the list\u2019s order on GitHub could not be read whole. Reload the page (places.tsv: ' + unread[0] + (unread.length > 1 ? ', and ' + (unread.length - 1) + ' more' : '') + ').');
    }
    function placesHere(acts) {   // applied to the rows here alone
      if (!placesOn() || !acts || !acts.length) return null;
      var got;
      try { got = Places.apply(plc.rows, acts); } catch (e) { warn('Places not changed (' + (e.places ? e.places[0] : e.message) + ').'); return null; }
      placesKeep(got.rows); plcWrote.at = Date.now();
      return got.back;
    }
    function placesFlush() {   // this step's actions gathered so far, sent
      var s = plSend; if (!s) return;
      plSend = null;
      opSend('places', { acts: s.acts, message: s.message || marksSay(s.acts) }, []).catch(function (e) { placesStale(); privSoon(); warn('Places changed in this browser only. Not on GitHub (' + (e && e.message ? e.message : e) + ').'); });
    }
    function placesDo(acts, message) {
      var back = placesHere(acts); if (!back) return null;
      if (!plSend) { plSend = { acts: [], message: null }; setTimeout(placesFlush, 0); }   // every change of one step (Delete folder and its maps' marks, a folder renamed and put in its place) in one write
      plSend.acts = plSend.acts.concat(acts);
      if (message && !plSend.message) plSend.message = message;
      return back;
    }
    function marksSay(acts) {   // a write of marks alone: its commit message by what they did
      var ms = acts.filter(function (a) { return a.do === 'mark' && a.kind === 'map'; }), d = ms.length ? ms[0].deleted : null;
      if (!ms.length) return 'Places changed in the viewer';
      return (d === 'forever' ? 'Deleted forever in the viewer: ' : d ? 'Deleted in the viewer: ' : 'Restored in the viewer: ') + ms.map(function (x) { return stemOf(x); }).join(', ');
    }
    // a GitHub-tab folder's ID by its path in the list ('' the top), null when the file has none of that path
    function placesFid(path, space) {   // space: 'website' for the Website tab's folders (default github)
      if (!path) return '';
      if (!placesOn()) return null;
      var t = Places.tree(plc.rows, space || 'github'), ids = Object.keys(t.path);
      for (var i = 0; i < ids.length; i++) if (t.path[ids[i]] === path) return ids[i];
      return null;
    }
    // the ID a map row of places.tsv's newer form carries, for the map of row id (its file name): the one this page gave
    // it, else the list's; undefined where none is known (a map moved between the tabs then keeps its other row's, apply)
    function plMid(id) {
      var m = V.byId && V.byId[id];
      if (!m || stemOf(m) !== id) (V.siteList || []).some(function (x) { return (stemOf(x) === id || webRowId(x) === id) && (m = x); });   // id: a file name
      var h = m ? idNow(m) : idGiven && idGiven[id];
      return h ? h.id : undefined;
    }
    // places.tsv's newer form, the register of maps: a map's ID in its row alone, its page holding none (book/map-ids-book/build.md,
    // piece 4a); a site without the file, or with the older form, keeps the ID in the map's page (map-id) as before
    function plIdForm() { return placesOn() && Places.newer(plc.rows); }
    function plRowMid(id) {   // the ID of the map of file name id in its row of the newer form, undefined where none
      if (!plIdForm()) return undefined;
      var r = plc.rows.filter(function (x) { return x.kind === 'map' && x.id === id && x.mapId && x.deleted !== 'forever'; })[0];
      return r ? r.mapId : undefined;
    }
    function placesHas(id) { id = stemOf(id); return !!id && placesOn() && plc.rows.some(function (r) { return r.kind === 'map' && r.id === id; }); }   // a map the file places, in either tab
    function placesDeleted() {   // the maps' deleted column, of the row in GitHub where there is one, else of the one in Website (id -> '', a date or forever), null without the file: Deleted read from it (withMine)
      if (!placesOn()) return null;
      var o = {}; plc.rows.forEach(function (r) { if (r.kind === 'map' && (r.space === 'github' || !(r.id in o))) o[r.id] = r.deleted || ''; });
      return byKey(o);   // by file name, as the rows are; read by a list key too
    }
    function plGh(id) { return placesHas(id) && !plWeb(); }   // a change of the GitHub tab to a map the file places: the file alone holds it (no page, no move kept here)
    // the list's reading (setMaps): every map of the GitHub tab given its folder and order by places.tsv, marked placed so
    // the reader's order (arrange) and the moves kept here (regroup) leave it alone; a map the file has no row for at its
    // folder's end (as build.py place_all). pageGroup, pageOrder: what its page says, which the website still follows (2d)
    function placed(list) {
      if (!placesOn()) return list;
      var at = {};
      ['website', 'github'].forEach(function (sp) { Places.tree(plc.rows, sp, true).maps.forEach(function (x, i) { at[x.id] = { path: x.path, i: i }; }); });   // a map in Website alone has its row there
      return list.map(function (m) {
        if (m.mine || !m.priv) return m;   // the GitHub tab's maps (the Website tab's are the website's: its pages, 2d)
        var pg = m.pageGroup !== undefined ? m.pageGroup : m.group || '', po = m.pageGroup !== undefined ? m.pageOrder : m.order, p = at[stemOf(m)];   // rows by file name
        var rid = plRowMid(stemOf(m));   // its ID from its row in the newer form, where its page holds none
        return keepCopy(m, p ? { group: p.path, order: p.i } : { group: pg, order: 1e6 + (po || 0) }, { placed: true, pageGroup: pg, pageOrder: po }, rid ? { mapId: rid } : {});
      });
    }
    // the GitHub tab's folders the list draws when empty: places.tsv's (with a new one being named, plNew, in its place), else
    // maps/groups.json's
    var plNew;   // set in __run35: { path, inside } while a new folder's name is typed
    function ghKept() {
      if (!placesOn()) return ghGsList();
      var f = Places.tree(plc.rows, 'github').folders.slice();
      if (plNew && f.indexOf(plNew.path) < 0) f.splice(plNew.inside ? f.indexOf(plNew.inside) + 1 : f.length, 0, plNew.path);
      return f;
    }
    // The Website tab on places.tsv (piece 2d): its rows' folders and order are the file's website rows, a row named by
    // its map's file name (a public version by its working map's, a map the build makes alone by its own); the build
    // gives visitors the same (build.py place_all). webOn: the file holds the website's rows
    function webOn() { return placesOn() && plc.rows.some(function (r) { return r.space === 'website'; }); }
    function webRowId(m) { if (!m) return null; var w = siteWork(m); return stemOf(w || m); }   // a row's id is its map's file name (a public version's: its working map's, else its public name)
    var webTreeMemo;   // set in __run35
    function webTree() { if (webTreeMemo.rows !== plc.rows) webTreeMemo = { rows: plc.rows, t: Places.tree(plc.rows, 'website') }; return webTreeMemo.t; }
    function webAt(id) {   // { group, order } of a Website row by its row's id, or null (no row: its folder's end, as the build)
      if (!id || !webOn()) return null;
      var t = webTree(), k = -1;
      for (var i = 0; i < t.maps.length; i++) if (t.maps[i].id === id) { k = i; break; }
      return k < 0 ? null : { group: t.maps[k].path, order: k };
    }
    function webPlaced(list) {   // the maps the build makes alone (CaSQ models, the Tests maps): their website rows' folders and order
      if (!webOn()) return list;
      return list.map(function (m) { if (m.priv || m.mine) return m; var a = webAt(stemOf(m)); return a ? Object.assign({}, m, a) : m; });
    }
    var webNewAt;   // a new Website folder while its name is typed (places.tsv); set in __run35
    function webKept() { if (!webOn()) return ghWebList(); var f = webTree().folders.slice(); if (webNewAt && f.indexOf(webNewAt) < 0) f.push(webNewAt); return f; }   // the Website tab's folders drawn when empty
    // a step of the list's undo made of actions on places.tsv: done now, undone by the actions it gave back
    function placesStep(acts, message) {
      var back = placesDo(acts, message); if (!back) return null;
      V.refreshMine();
      listDid(function () { var f = placesDo(back, message); if (f) acts = f; V.refreshMine(); return Promise.resolve(); },
        function () { var b = placesDo(acts, message); if (b) back = b; V.refreshMine(); return Promise.resolve(); });
      return back;
    }
    // IDs a new map or folder may not take (places.js taken): every row's, a map's or folder's old and new ID in the
    // site's redirect list (atlas-data/moved.json, read once: an ID given before is never given again), and every
    // map's this page lists
    function placesTaken() {
      if (V.mapIds && !V.moved && V.loadMoved) V.loadMoved();   // read for the next ID made, if not yet
      var o = Places.taken(plc ? plc.rows : [], V.moved || {});
      (V.maps || []).forEach(function (m) { if (m.mapId) o[m.mapId] = 1; });
      (V.siteList || []).forEach(function (m) { if (m.mapId) o[m.mapId] = 1; });
      return o;
    }
    // the folder of path in the GitHub tab, made where missing (each part of the path a folder row, at its level's end):
    // { id, acts } (acts: the rows to make first), or null where a part cannot be made (no places file)
    function placesFolder(path, space) {
      if (!placesOn()) return null;
      var sp = space || 'github', acts = [], up = '', id = '', taken = null, parts = path ? path.split('/') : [];
      for (var i = 0; i < parts.length; i++) {
        var p = (up ? up + '/' : '') + parts[i], f = acts.length ? null : placesFid(p, sp);   // below a folder made here, none is known
        if (f === null) { taken = taken || placesTaken(); f = Places.folderId(taken); taken[f] = 1; acts.push({ do: 'put', kind: 'folder', id: f, space: sp, folder: id, before: null, name: parts[i] }); }
        id = f; up = p;
      }
      return { id: id, acts: acts };
    }
    var pbWait;
    function __run23() {   // run at start, in order (__start)
    pbWait = {};
    }   // 'on' and 'off': the maps asked for in this turn of the page, written together
    function pagelessBin(id, on) {
      var k = on ? 'on' : 'off', w = pbWait[k], pend = binPending();
      if (!w) {
        w = pbWait[k] = { ids: [], was: {}, date: new Date().toISOString().slice(0, 19) + 'Z' };
        w.p = new Promise(function (ok) { setTimeout(ok, 0); }).then(function () { delete pbWait[k]; return pagelessWrite(w, on); });
      }
      if (w.ids.indexOf(id) < 0) { w.ids.push(id); w.was[id] = pend[id]; }
      pend[id] = [on ? w.date : '', Date.now()]; binPendingSet(pend);   // shown at once; the build's word once it has the write
      V.pageSent(id, '');
      return w.p;
    }
    function pagelessWrite(w, on) {
      var ids = w.ids;
      return opSend('bin', { ids: ids, on: on, date: w.date }, ids).catch(function (e) {
        ids.forEach(function (id) { V.pageSent(id, null); });
        var q = binPending(); ids.forEach(function (id) { if (w.was[id] === undefined) delete q[id]; else q[id] = w.was[id]; }); binPendingSet(q);
        V.refreshMine(); throw e;
      });
    }
    // Delete group (any group in sight): its maps into Deleted, as Delete map; Deleted shows maps only, and each keeps its
    // group, so Restore puts it back there. A group of the reader's goes from the list once its maps are in Deleted (its
    // place kept in atlas-groups-gone) and comes back with the first map restored into it, or with an undo; a site group
    // is its maps' and comes back with them. A map being edited stays, and with it the group. While searching, the
    // group's maps in sight only (the selection is what is seen)
    var GONE_KEY;
    function __run24() {   // run at start, in order (__start)
    GONE_KEY = 'atlas-groups-gone';
    }
    function goneRead() { try { var o = JSON.parse(localStorage.getItem(GONE_KEY) || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch (e) { return {}; } }
    function goneSet(name, at) { var o = goneRead(); if (at === null) delete o[name]; else o[name] = at; goneWrite(o); }
    function goneWrite(o) { try { if (Object.keys(o).length) localStorage.setItem(GONE_KEY, JSON.stringify(o)); else localStorage.removeItem(GONE_KEY); } catch (e) { failed("own.js goneWrite", e); } }
    function goneBack(name) {   // a group of the reader's deleted with its maps: back in its place (Restore of one of them), the groups holding it too
      var o = goneRead();
      if (!name) return;
      name.split('/').map(function (x, i, a) { return a.slice(0, i + 1).join('/'); }).forEach(function (g) {
        if (!(g in o)) return;
        goneSet(g, null);
        if (mineGroups().indexOf(g) < 0) groupBack(g, o[g]);
      });
    }
    function groupGo(name) {   // a group of the reader's out of the list, its place kept
      var at = mineGroups().indexOf(name);
      if (at < 0) return;
      goneSet(name, at); mineGroupsSet(mineGroups().filter(function (g) { return g !== name; }));
      if (V.closed[name]) { delete V.closed[name]; V.saveClosed(); }
      V.refreshMine();
    }
    function inGroup(name, all) { return V.maps.filter(function (m) { return !m.binned && (all ? gIn(m.group || '', name) : (m.group || '') === name); }); }   // all: the groups inside it too
    function inSightGroup(name, all) { return inGroup(name, all).filter(function (m) { return !V.inSight || V.inSight(m); }); }   // the heading's tab only: a Website heading never reaches the GitHub tab's working maps
    function webTab() { return !!document.querySelector('.m2-space-sw [data-space="site"][aria-pressed="true"]'); }
    function groupMaps(name, gh) {
      var q = (document.getElementById('m2-search') || {}).value;
      var seen = q ? Array.prototype.map.call(document.querySelectorAll('#m2-list .m2-map:not(.m2-binned)'), function (b) { return b.dataset.id; }) : null;
      var rows = webTab() ? V.listRows().filter(function (r) { return gIn(r[1], name); }).map(function (r) { return V.byId[r[0]]; }).filter(Boolean) : inSightGroup(name, true);   // the Website tab's rows are the public versions, not among V.maps
      return rows.filter(function (m) { return !seen || seen.indexOf(m.id) >= 0; })
        .map(function (m) { return siteWork(m) ? webOk(m) : m; })   // a Website row: its working map, as Delete map on the row (webDelete)
        .filter(function (m) { return m && canDelete(m, gh); });   // the groups inside it too; the map being edited among them (editing ends first, as Delete map: deleteGroupU)
    }
    function deleteGroupU(name, ms) {   // its maps and those of the groups inside it into Deleted; the reader's groups among them go once nothing is left in them (a map refused stays, with its group)
      var gs = mineGroups(), shut = Object.assign({}, V.closed), ks = ms.map(listKey), ed = ms.length ? edited(ks) : null, gsWas = ghGsBefore(), webWas = gsWas ? ghWebList().slice() : null;   // gsWas: the GitHub tab's groups, the deleted one and those inside it among them; webWas: the Website tab's kept
      var ghGo = function () {   // gone from the kept groups, but one holding a map refused
        if (gsWas) ghGsSet(ghGsMerge(gsWas, ghGsNow()).filter(function (g) { return !gIn(g, name) || inGroup(g, true).length; }));
        if (webWas) ghWebSet(webWas.filter(function (g) { return !gIn(g, name) || inGroup(g, true).length; }));
      };
      var empty = function (any) {
        groupsHere.filter(function (g) { return gIn(g, name); }).reverse().forEach(function (g) {   // the deepest first
          if (!inGroup(g, true).length) { if (any) groupGo(g); else removeGroup(g); }
        });
      };
      if (ms.length) nextOrStay(ms.map(function (m) { return m.id; }), ks);   // the map shown among them stays, in Deleted opened (its group has no map left)
      var pl = placesGone(name, ms.map(function (m) { return m.mine ? (mine[m.id] && mine[m.id].site) || m.id : m.id; })), plBack = pl && placesDo(pl, 'Folder deleted in the viewer: ' + name);
      if (!pl && !ms.length && placesOn() && placesFid(name, plWeb() ? 'website' : 'github')) { warn('Folder not deleted: it holds maps the list does not show.'); return Promise.resolve(); }
      var fwd = (ed ? keptFlush(ed) : Promise.resolve()).then(function () { return ms.length ? binMany(ms) : null; }).then(function () { empty(ms.length); ghGo(); if (plBack) V.refreshMine(); });   // a folder of places.tsv dropped: drawn no more
      listDid(function () {
        return fwd.then(function () {
          gs.forEach(function (g) { if (gIn(g, name) && mineGroups().indexOf(g) < 0) goneSet(g, null); });
          mineGroupsSet(gs);
          if (gsWas) ghGsSet(gsWas);
          if (webWas) ghWebSet(webWas);
          if (plBack) placesDo(plBack, 'Folder restored in the viewer: ' + name);
          Object.keys(shut).forEach(function (k) { if (gIn(k, name)) V.closed[k] = shut[k]; }); V.saveClosed();
          V.refreshMine();
          return restoreKeys(ks);
        });
      }, function () { if (pl) plBack = placesDo(pl, 'Folder deleted in the viewer: ' + name); fwd = Promise.resolve(ks.length ? binKeys(ks, true) : null).then(function () { empty(ks.length); ghGo(); }); return fwd; });
      return fwd;
    }
    // Cmd+Delete (Ctrl+Delete elsewhere; Delete or Backspace, the Mac's delete key; off a Mac also Delete alone, as File
    // Explorer, while the list holds the last press, listLast, the place the list's undo goes by) on the map shown (no folder is ever selected: a folder goes by its menu's Delete folder), with the list in
    // sight, in edit mode too when nothing on the map is selected (editing ends first, binU): Delete map, as the list's menu offers it (on maps selected
    // Delete N maps); the next map of its group shown first (the one above at the group's end; nextRow), as a mailbox goes on to the next
    // message. The key alone does nothing here, as in Finder: in edit mode it removes what is selected, so one key never
    // means both an object and the whole map. Not in a field, a menu or a name being given. On maps in Deleted (the one
    // shown, or those selected there): Delete forever, as their menu offers it, with no dialog (the key pressed again on
    // a deleted map means it); the next map of Deleted shown, as after Delete map. Delete alone never deletes forever: that
    // cannot be undone, so it keeps the modifier
    var DEL_KEY, DEL_MAC, ERASE_KEY;   // ERASE_KEY: Delete forever's, the modifier kept on every system
    function __run25() {   // run at start, in order (__start)
    DEL_MAC = /mac|iphone|ipad|ipod/i.test((navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || navigator.userAgent);
    DEL_KEY = DEL_MAC ? '\u2318\u232B' : 'Delete'; ERASE_KEY = DEL_MAC ? DEL_KEY : 'Ctrl+Delete';
    document.addEventListener('keydown', function (e) {
      var bare = !DEL_MAC && e.key === 'Delete' && !e.ctrlKey && !e.metaKey;   // Delete alone, off a Mac: only after a press in the list
      if ((e.key !== 'Delete' && e.key !== 'Backspace') || e.defaultPrevented || e.altKey || e.shiftKey || (!(e.ctrlKey || e.metaKey) && !(bare && listKeys()))) return;
      if (naming || document.querySelector('.m2-cx')) return;
      if (V.grid.classList.contains('m2-editing') && (shared.selN.length || shared.selP.length || shared.selE.length || shared.svSel || (shared.cdBgOn && shared.cdBgOn()))) return;   // something selected on the map: the key is not for the whole map (Esc first)
      if (!V.grid.classList.contains('m2-editing') && V.mapSelected && V.mapSelected()) return;   // view mode, an area, an item or a line selected on the map: the key is not for the whole map
      if (e.target.closest && e.target.closest('input, select, textarea, [contenteditable]')) return;
      var list = document.getElementById('m2-list'), m = V.chosen && V.byId[V.chosen.id], sel = V.picked();
      var bs = (sel.length > 1 || (sel.length === 1 && (!m || sel[0] !== m.id)) ? sel.map(function (id) { return V.byId[id]; }) : [m]).filter(Boolean);
      if (bs.length && list && list.offsetParent && bs.every(function (x) { return x.binned; })) { if (!bare) { e.preventDefault(); eraseKey(bs); } return; }
      if ((sel.length > 1 || (sel.length === 1 && (!m || sel[0] !== m.id))) && list && list.offsetParent) {   // maps selected in the list (not the one shown alone): those that can be deleted
        var ms = workMaps(sel.map(function (id) { return V.byId[id]; }).filter(Boolean)).filter(function (x) { return !x.binned && canDelete(x, !!(repo() && token())); });
        if (ms.length) { e.preventDefault(); binU(ms, true); }
        return;
      }
      var wm = m && !m.binned && webOk(m);
      if (wm && list && list.offsetParent) { if (canDelete(wm, true)) { e.preventDefault(); webDelete(m); } return; }   // a Website row: Delete map as its menu offers it
      if (!list || !list.offsetParent || !m || m.binned || !canDelete(m, !!(repo() && token()))) return;
      e.preventDefault();
      binU([m]);
    });
    }
    function eraseKey(ms) {   // Delete forever by the key: the map shown, if it goes, gives its place to the next map in Deleted (below, else above)
      var c = V.chosen && V.chosen.id, ids = ms.map(function (x) { return x.id; });
      var rows = Array.prototype.map.call(document.querySelectorAll('#m2-list .m2-map.m2-binned'), function (b) { return b.dataset.id; });
      var at = rows.indexOf(c), left = function (id) { return ids.indexOf(id) < 0; };
      var next = at >= 0 && !left(c) ? rows.slice(at + 1).filter(left)[0] || rows.slice(0, at).filter(left).pop() : null;
      V.pickSet([]);
      erase(ms);
      if (next) V.go(next);
    }
    function bin(m, quiet) {   // quiet: the list drawn again by the caller, once for several
      var say = function (e) { warn((m.mine ? m.title : m.topic) + ' not deleted (' + (e && e.message ? e.message : e) + ').'); }, sent = null;
      if (m.mine) {
        var r = mine[m.id]; if (!r) return;
        r.hidden = true; r.deleted = Date.now(); minePut(r).catch(function (e) { failed("own.js bin", e); });
        folderMove(m.id, true);
        sent = r.site && repo() && token() ? siteBin(r.site, true).catch(say) : null;   // on the site already: its page there too
      } else sent = siteBin(m.id, true).catch(say);
      if (!quiet) V.refreshMine();
      return Promise.resolve(sent);
    }
    function binMany(ms) {   // several maps into Deleted, all shown there at once; with a token their commits follow one at a time (siteFront's queue)
      V.pickSet([]);
      ms = ms.filter(function (m) { var b = twinBase(m); return !b || !ms.some(function (x) { return !x.mine && (stemOf(x) === b + '-graphml' || stemOf(x) === b); }); });   // a twin goes with its GraphML map
      var all = Promise.all(ms.map(function (m) { return bin(m, true); }));   // the build's own maps (pageless) in one write
      V.refreshMine();
      return all;
    }
    function restore(m) {   // back into its group under its own name, or "<name> (1)" where the group has it in the same format
      m = parentOf(m);
      goneBack(m.mine ? (mine[m.id] || {}).group : V.movedOf(m.id) || m.group);   // its group of the reader's, deleted with it (the record keeps it, the list shows none while it is gone): back first, so the name is looked up there
      var name = mapName(m), to = nameTaken(name, m.group, fmtOf(m), m.id, m.tab) ? freeTitle(name, m.group, fmtOf(m), null, m.id, m.tab) : null;
      var say = function (e) { warn((m.mine ? m.title : m.topic) + ' not restored (' + (e && e.message ? e.message : e) + ').'); };
      if (m.mine) {
        var r = mine[m.id]; if (!r) return;
        r.hidden = false; delete r.deleted; if (to) r.title = to;
        minePut(r).catch(function (e) { failed("own.js restore", e); });
        folderMove(m.id, false);
        var sent = r.site && repo() && token() ? siteBin(r.site, false, to).catch(say) : null;
      } else {
        var before = renamed[m.id];
        if (pageless(m)) to = null;   // no page to hold another name: back under its own
        if (to) renamed[m.id] = { was: before ? before.was : name, to: to };
        sent = siteBin(m.id, false, to).catch(function (e) { if (before) renamed[m.id] = before; else delete renamed[m.id]; say(e); });
      }
      V.refreshMine();
      return Promise.resolve(sent);   // the list's undo waits for it
    }
    // the group SBGN-ML's maps (build.py sbgn_map: <name>-sbgn, edited at maps/sbgn-ml/<name>-sbgn.sbgn) are their GraphML
    // map's twins, with no page of their own: in Deleted with it, restored and deleted forever with it; a twin deleted on
    // its own goes alone (its own row of places.tsv; maps/deleted.json on a site without the file)
    function twinOf(id) { return id.replace(/-graphml$/, '') + '-sbgn'; }   // a GraphML map's SBGN-ML twin (build.py sbgn_map)
    function twinBase(m) { return m && !m.mine && /^maps\/sbgn-ml\/[^/]+-sbgn\.sbgn$/.test(m.editPath || '') ? stemOf(m).replace(/-sbgn$/, '') : null; }   // the stem its GraphML map's files have (never a key)
    function parentOf(m) {
      var b = twinBase(m), l = V.siteList || [];
      if (!b) return m;
      var p = l.filter(function (x) { return !x.mine && stemOf(x) === b + '-graphml'; })[0] || l.filter(function (x) { return !x.mine && stemOf(x) === b; })[0];
      var pm = p && V.byId[p.id];
      return pm && pm.binned ? Object.assign({}, pm, { binned: m.binned }) : m;   // in Deleted with its GraphML map: restored and deleted forever with it; deleted alone: alone
    }
    // this browser's record of each map's own colours (create.js colsPick), by map id
    function origAll() { try { return RK.in(JSON.parse(localStorage.getItem(ORIG)) || {}); } catch (e) { return {}; } }   // each map's under its ID (rec.key)
    function origSet(all) { try { localStorage.setItem(ORIG, JSON.stringify(RK.out(all))); return true; } catch (e) { return false; } }
    function origDrop(id) { var all = origAll(); if (!(id in all)) return; delete all[id]; origSet(all); }   // a copy let go: its colours with it
    function origKeep(id, r) { var all = origAll(); all[id] = r; return origSet(all); }
    // Original's record (create.js colsPick) kept with the map on GitHub too, while the page is connected and the map is
    // there: maps/colours/<its GitHub id>.json in the data repository (the site's build reads no such folder; written with
    // gh, so no build is started), found by another computer; a reader's own map by the id it has on GitHub, none while
    // it waits to be sent. siteErase takes it with the map
    function origGhId() {
      if (!site || site.pending || !(repo() && token())) return null;
      if (site.mine) { var r = mine[site.id]; return r && r.site || null; }
      return stemOf(site.id) || null;
    }
    function origPut(rec, sent) {   // sent(): called once GitHub has it
      var gid = origGhId(), body = JSON.stringify(Object.assign({}, rec, { sent: undefined }));
      if (!gid) return;
      var p = repo() + '/contents/' + ghPath(filePath('maps/colours', gid, '.json'));
      var put = function (again) {
        return gh(p + '?ref=main').then(function (q) { return q.ok ? q.json() : {}; }).then(function (d) {
          return gh(p, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: 'Colours kept in the viewer: ' + gid, content: b64(body), sha: d.sha || undefined, branch: 'main' }) });
        }).then(function (q) { if (q.ok) return sent(); if ((q.status === 409 || q.status === 422) && !again) return put(true); throw q.status; });   // a write meanwhile: once more on the new sha
      };
      put(false).catch(function (e) { warn('Map colours kept in this browser only. Not on GitHub (' + (e && (e.status || e.message) || e) + ').'); });
    }
    function origGh() {   // the record on GitHub, or null (none, not connected, offline)
      var gid = origGhId();
      return gid ? gh(repo() + '/contents/' + ghPath(filePath('maps/colours', gid, '.json')) + '?ref=main', { headers: { Accept: 'application/vnd.github.raw' } }).then(function (q) { return q.ok ? q.json() : null; }).catch(function () { return null; }) : Promise.resolve(null);
    }
    function siteErase(ids, gone, stems) {   // every file of these site maps (maps/<id>.*, maps/extra/<id>/, maps/colours/<id>.json) in one commit on main, three tries;
      // gone: those with no page of their own ({ id, path: its edit_path }), their edited copies out and maps/deleted.json saying forever
      var tries = 0, post = ghPost; gone = gone || [];
      stems = stems || ids.map(function (id) { return stemOf(id); });   // the names its files are stored under, as kept when it was asked (opStems)
      var go = function () {
        var whole = function (p, x) { return dirWhole(p, x).then(function (y) { return y || x; }); };   // past 1,000 entries the git tree, else the listing as it came
        return api('/contents/maps?ref=main').then(ghJson).then(function (d) { return whole('maps', d); }).then(function (d) {
          var paths = d.filter(function (f) { return f.type === 'file' && stems.indexOf(f.name.replace(/\.[^.]+$/, '')) >= 0; }).map(function (f) { return f.path; });
          var twins = d.some(function (f) { return f.type === 'dir' && f.name === 'sbgn-ml'; }) ? api('/contents/maps/sbgn-ml?ref=main').then(ghJson).then(function (x) { return whole('maps/sbgn-ml', x); }).then(function (x) {   // a GraphML map's SBGN-ML twin, edited (build.py sbgn_map)
            x.forEach(function (f) { if (f.type === 'file' && stems.some(function (s) { return f.name === s.replace(/-graphml$/, '') + '-sbgn.sbgn'; })) paths.push(f.path); });
          }) : Promise.resolve();
          var extras = d.some(function (f) { return f.type === 'dir' && f.name === 'extra'; }) ? api('/contents/maps/extra?ref=main').then(ghJson).then(function (x) { return whole('maps/extra', x); }) : Promise.resolve([]);
          var kept = d.some(function (f) { return f.type === 'dir' && f.name === 'colours'; }) ? api('/contents/maps/colours?ref=main').then(ghJson).then(function (x) { return whole('maps/colours', x); }).then(function (x) {   // a map's own colours kept (create.js origPut)
            x.forEach(function (f) { if (f.type === 'file' && stems.indexOf(f.name.replace(/\.json$/, '')) >= 0) paths.push(f.path); });
          }) : Promise.resolve();
          return twins.then(function () { return kept; }).then(function () { return extras; }).then(function (x) {
            return Promise.all(x.filter(function (f) { return f.type === 'dir' && stems.indexOf(f.name) >= 0; }).map(function (f) { return api('/contents/' + f.path + '?ref=main').then(ghJson); }));
          }).then(function (ds) { ds.forEach(function (fs) { fs.forEach(function (f) { if (f.type === 'file') paths.push(f.path); }); }); return paths; });
        }).then(function (paths) {
          var tree = paths.map(function (p) { return { path: p, mode: '100644', type: 'blob', sha: null }; });
          if (!gone.length) return tree;
          var dirs = {}; gone.forEach(function (g) { var d = g.path.replace(/\/[^/]*$/, ''); (dirs[d] = dirs[d] || []).push(g.path); });
          return Promise.all(Object.keys(dirs).map(function (d) {   // an edited copy only where there is one
            return api('/contents/' + d + '?ref=main').then(function (r) { return r.ok ? r.json() : []; }).then(function (fs) {
              (Array.isArray(fs) ? fs : []).forEach(function (f) { if (f.type === 'file' && dirs[d].indexOf(f.path) >= 0) tree.push({ path: f.path, mode: '100644', type: 'blob', sha: null }); });
            });
          })).then(function () { return tree; });
        }).then(function (tree) {
          return api('/git/ref/heads/main').then(ghJson).then(function (ref) {
            // maps/deleted.json as this commit has it (a write meanwhile refuses the commit, which is then made again):
            // forever for the build's own maps, no line left for a map erased with a page (nor for its twin)
            var gj = gone.filter(function (g) { return !placesHas(g.id); });   // Deleted forever is places.tsv's deleted column where the map has a row (placesMark): maps/deleted.json only for one without
            if (placesOn() && !gj.length) return ref;
            return binFileGet(ref.object.sha).then(function (d) {
              var o = binFileRead(d), was = binFileText(o), at = new Date().toISOString();
              if (!placesOn()) ids.forEach(function (id) { delete o[id]; if (/-graphml$/.test(id)) delete o[twinOf(id)]; });
              gj.forEach(function (g) { o[g.id] = { deleted: 'forever', written: at }; });
              if (binFileText(o) !== was) tree.push({ path: BIN_FILE, mode: '100644', type: 'blob', content: binFileText(o) });
              return ref;
            });
          }).then(function (ref) {
            if (!tree.length) return;
            return api('/git/commits/' + ref.object.sha).then(ghJson).then(function (c) {
              return post('/git/trees', { base_tree: c.tree.sha, tree: tree });
            }).then(function (t) { return post('/git/commits', { message: 'Deleted forever in the viewer: ' + ids.map(stemOf).join(', '), tree: t.sha, parents: [ref.object.sha] }); })
              .then(function (c) { return post('/git/refs/heads/main', { sha: c.sha }, 'PATCH'); });
          });
        }).catch(function (e) { if (e.status === 422 && ++tries < 3) return go(); throw e; });
      };
      return go().then(function () { shared.ghDir = null; });
    }
    // A reader without a token who keeps their maps in a folder: a map deleted moves its file into the folder's Deleted/, Restore moves it back (beside a file
    // of the same name: -2, ...), Delete forever removes it there. The folder's scan reads the folders inside it (each a
    // group) but not Deleted/, so nothing there comes back as a map. Connected, the folder is not used (GitHub is where the maps are)
    var BIN_DIR;
    function __run26() {   // run at start, in order (__start)
    BIN_DIR = 'Deleted';
    }
    function folderMove(id, toBin) {
      id = rid(id);
      if (repo() && token()) return Promise.resolve();
      return folderQueue(function () { return folder().then(moveIn); }).catch(function (e) { warn('Not moved in the folder (' + String(e && e.message ? e.message : e).replace(/\.$/, '') + ').'); });   // in turn with the saves and the list's moves
      function moveIn(f) {
        if (!f || !f.files[id]) return;
        var w = f.files[id], inBin = w.name.indexOf(BIN_DIR + '/') === 0, k = w.name.lastIndexOf('/'), nm = w.name.slice(k + 1), sub = !inBin && k > 0 ? w.name.slice(0, k) : '';   // sub: a folder inside, the map's group
        var home = !toBin && mine[id] && !mine[id].site ? diskDir(mine[id].group) || '' : '';   // back from Deleted/: into its group's folder (diskSync), a site map's file to the folder itself
        if (inBin === toBin) return;
        return f.dir.queryPermission({ mode: 'readwrite' }).then(function (p) {
          if (p !== 'granted') return;
          return Promise.all([f.dir.getDirectoryHandle(BIN_DIR, { create: true }), subDir(f.dir, sub), toBin ? null : dirMake(f, home)]).then(function (ds) {
            var bd = ds[0], from = toBin ? ds[1] : bd, to = toBin ? bd : ds[2], h2;
            return from.getFileHandle(nm).then(function (h) { return h.getFile(); }).then(function (fl) {
              return to.getFileHandle(nm).then(function () { return freeName(to, nm, 2); }, function () { return nm; }).then(function (nm2) {
                return to.getFileHandle(nm2, { create: true }).then(function (x) { h2 = x; return x.createWritable(); })
                  .then(function (wr) { return wr.write(fl).then(function () { return wr.close(); }); })
                  .then(function () { return h2.getFile(); })
                  .then(function (nf) { return from.removeEntry(nm).then(function () { return folderFile(id, { name: toBin ? BIN_DIR + '/' + nm2 : gJoin(home, nm2), mod: nf.lastModified, size: nf.size }); }); })
                  .then(function () {   // Original's record follows (core.js origRead): from a folder inside into Deleted/ (by its file name there, unless a record has that name), back from Deleted/ into its group's folder or under another name (one under the new path taken out)
                    if (toBin) return sub && origRead(f, sub + '/' + nm).then(function (r) { return r && origRead(f, nm2).then(function (o) { return o || origWrite(f, nm2, r); }).then(function () { return origFolderDrop(f, sub + '/' + nm); }); });
                    var p2 = gJoin(home, nm2);
                    if (p2 === nm) return;
                    return origRead(f, nm).then(function (r) { return origFolderDrop(f, p2).then(function () { return r && origWrite(f, p2, r).then(function () { return origFolderDrop(f, nm); }); }); });
                  })
                  .then(function () { if (toBin) return dirTidy(f, sub); });   // a folder the list made, left empty: taken out
              });
            });
          });
        });
      }
    }
    // The folder and the list kept one, as in Finder (a reader without a token whose maps are in a folder): a map of
    // theirs has its file in the folder inside named by its group's path ('' the folder itself). A map moved to another
    // group moves its file there, a group renamed or moved moves its folder with all it holds (files that are no map
    // too), each undone and redone with the list; a file's name never changes, so a move into a group whose folder
    // already has a file (or a folder) of that name is refused before the list changes. A folder is made when the first
    // file goes into it (dirMake: a group with no map has none yet); one left empty goes only where the list made it.
    // Each change in turn with the saves (folderQueue), so none writes where a file has just moved from
    function diskDir(g) { return (g || '').split('/').some(function (x, i) { return x.charAt(0) === '.' || (!i && x.toLowerCase() === BIN_DIR.toLowerCase()); }) ? null : g || ''; }   // a group's folder: none for a group named as Deleted/ at the top or as a hidden folder (the scan reads neither), its maps' files left where they are
    function diskUsed() { return !!V.folderName() && !(repo() && token()); }
    function diskOn() {   // the folder, where the list may change it (allowed): else null
      return folder().then(function (f) { return f && f.dir.queryPermission({ mode: 'readwrite' }).then(function (p) { return p === 'granted' ? f : null; }); }).catch(function () { return null; });
    }
    function diskAt(f, id) { id = rid(id); var r = mine[id], w = f.files[id]; return r && !r.site && w && w.name && w.name.indexOf(BIN_DIR + '/') !== 0 ? w.name : null; }   // a reader's map's file (not one in Deleted/)
    function hasFile(f, p) { return subDir(f.dir, gUp(p)).then(function (d) { return d.getFileHandle(gLeaf(p)); }).then(function () { return true; }, function () { return false; }); }
    function hasDir(f, p) { return subDir(f.dir, p).then(function () { return true; }, function () { return false; }); }
    function diskNo(name, g) { return name + ' not moved: ' + (g ? 'the folder ' + g : 'the folder') + ' already has ' + (/\.[^.]+$/.test(name) ? 'a file' : 'a folder') + ' of that name.'; }
    function diskGate(no, go) { if (!diskUsed()) return go(); return no().then(function (x) { if (x) { warn(x); return false; } return go(); }); }   // a move the folder refuses: said, and the list left as it is
    function mapsNo(ids, g) {   // the maps' files into group g's folder: the refusal of the first that cannot go, else ''
      return diskOn().then(function (f) {
        if (!f) return '';
        var seen = {};
        return ids.reduce(function (q, id) {
          return q.then(function (no) {
            var at = no || diskDir(g) === null ? null : diskAt(f, id), to = at && gJoin(g || '', gLeaf(at));
            if (!at || to === at) return no;
            var twice = seen[to.toLowerCase()]; seen[to.toLowerCase()] = true;   // two of the maps moved: one name
            return (twice ? Promise.resolve(true) : hasFile(f, to)).then(function (x) { return x ? diskNo(gLeaf(at), g) : ''; });
          });
        }, Promise.resolve(''));
      });
    }
    function groupNo(from, to) {   // a group's folder to path `to`: refused where a file or folder has that path (not the group's own, a change of case)
      return diskOn().then(function (f) {
        if (!f || from.toLowerCase() === to.toLowerCase() || diskDir(to) === null) return '';
        return Promise.all([hasDir(f, from), hasDir(f, to), hasFile(f, to)]).then(function (h) { return h[0] && (h[1] || h[2]) ? diskNo(gLeaf(to), gUp(to)) : ''; });
      });
    }
    function filesEdit(fn) { return V.draftDo('readwrite', function (st) { var q = st.get('files'); q.onsuccess = function () { var r = q.result || {}; fn(r); st.put(r, 'files'); }; return q; }, 'folder').then(function (x) { fromSoon(); return x; }); }   // a group's folder moved: the folder's record follows (fromSave writes only a change)   // the folder's record changed in one step
    function fileMove(f, id, at, to) {   // one file to another folder inside, under its name, with Original's record (core.js origRead)
      id = rid(id);
      return hasFile(f, to).then(function (x) {
        if (x) throw new Error(diskNo(gLeaf(at), gUp(to)));
        return Promise.all([subDir(f.dir, gUp(at)), dirMake(f, gUp(to))]).then(function (ds) {
          var nm = gLeaf(at), h2;
          return ds[0].getFileHandle(nm).then(function (h) { return h.getFile(); }).then(function (fl) {
            return ds[1].getFileHandle(nm, { create: true }).then(function (h) { h2 = h; return h.createWritable(); })
              .then(function (wr) { return wr.write(fl).then(function () { return wr.close(); }); })
              .then(function () { return h2.getFile(); })
              .then(function (nf) { return ds[0].removeEntry(nm).then(function () { var w = { name: to, mod: nf.lastModified, size: nf.size }; f.files[id] = w; return folderFile(id, w); }); });
          });
        }).then(function () { return origRead(f, at).then(function (r) { return r && origWrite(f, to, r).then(function () { return origFolderDrop(f, at); }); }); })
          .then(function () { return dirTidy(f, gUp(at)); });
      });
    }
    function dirTidy(f, p) {   // a folder the list made (dirMake), now empty: taken out, then the one holding it likewise; a folder the reader made stays
      if (!p) return Promise.resolve();
      return folder().then(function (now) {
        if (!now || !now.files['dir:' + p]) return;
        return subDir(f.dir, p).then(function (d) { return d.values().next(); }).then(function (x) {
          if (!x.done) return;
          return subDir(f.dir, gUp(p)).then(function (d) { return d.removeEntry(gLeaf(p)); })
            .then(function () { return filesEdit(function (r) { delete r['dir:' + p]; }); })
            .then(function () { return dirTidy(f, gUp(p)); });
        });
      }).catch(function (e) { failed("own.js dirTidy", e); });
    }
    function moveInto(src, dst) {   // all a folder holds into another, each file copied then taken out; a folder inside likewise, taken out once empty
      var all = [], it = src.values();
      return (function next() { return it.next().then(function (x) { if (x.done) return all; all.push(x.value); return next(); }); })().then(function (hs) {
        return hs.reduce(function (q, h) {
          return q.then(function () {
            if (h.kind === 'directory') return dst.getDirectoryHandle(h.name, { create: true }).then(function (d) { return moveInto(h, d); }).then(function () { return src.removeEntry(h.name); });
            return h.getFile().then(function (fl) {
              return dst.getFileHandle(h.name, { create: true }).then(function (x) { return x.createWritable(); })
                .then(function (wr) { return wr.write(fl).then(function () { return wr.close(); }); })
                .then(function () { return src.removeEntry(h.name); });
            });
          });
        }, Promise.resolve());
      });
    }
    function dirMove(f, from, to) {   // a group's folder to another path, its record's entries (and Original's records) with it
      return Promise.all([hasDir(f, from), hasDir(f, to)]).then(function (h) {
        if (!h[0] || h[1]) return;   // no folder yet, or one there (a change of case goes through another name first)
        return dirMake(f, gUp(to)).then(function (into) { return Promise.all([subDir(f.dir, from), into.getDirectoryHandle(gLeaf(to), { create: true })]); })
          .then(function (ds) { return moveInto(ds[0], ds[1]); })
          .then(function () { return subDir(f.dir, gUp(from)).then(function (d) { return d.removeEntry(gLeaf(from)); }); })   // empty now: a folder holding anything is never removed (no recursive)
          .then(function () {
            var moved = [], into = function (n) { return n === from || n.indexOf(from + '/') === 0 ? to + n.slice(from.length) : null; };
            return filesEdit(function (r) {
              Object.keys(r).forEach(function (k) {
                var w = r[k], n = w && typeof w.name === 'string' ? into(w.name) : null, c = k.indexOf(':');
                if (n === null) return;
                if (!/^(dir|skip|seen|zip):/.test(k)) moved.push([w.name, n]);   // a map's file: its record of Original follows
                w.name = n;
                if (c > 0 && /^(dir|skip):/.test(k)) { delete r[k]; r[k.slice(0, c + 1) + n] = w; }
              });
            }).then(function () { return moved.reduce(function (q, x) { return q.then(function () { return origRead(f, x[0]).then(function (r) { return r && origWrite(f, x[1], r).then(function () { return origFolderDrop(f, x[0]); }); }); }); }, Promise.resolve()); });
          })
          .then(function () { return dirTidy(f, gUp(from)); });
      });
    }
    function diskSync(ids, quiet) {   // each map's file into its group's folder where it is not there yet (null: every map of the reader's; quiet: one that cannot go left unsaid)
      if (!diskUsed()) return Promise.resolve();
      return folderQueue(function () { return diskOn().then(function (f) { return f && syncIn(f, ids || Object.keys(mine), quiet); }); }).catch(function (e) { failed("own.js diskSync", e); });
    }
    function syncIn(f, ids, quiet) {
      return ids.reduce(function (q, id) {
        return q.then(function () {
          var g = diskDir((mine[id] || {}).group), at = g !== null && diskAt(f, id), to = at && gJoin(g, gLeaf(at));
          if (!at || to === at) return;
          return fileMove(f, id, at, to).catch(function (e) { if (!quiet) warn(String(e && e.message ? e.message : e).replace(/\.$/, '') + '.'); });
        });
      }, Promise.resolve());
    }
    function diskGroup(from, to) {   // a group renamed or moved: its folder, then any map of it whose file is elsewhere
      if (!diskUsed() || from === to || diskDir(from) === null || diskDir(to) === null) return Promise.resolve();
      return folderQueue(function () {
        return diskOn().then(function (f) {
          if (!f) return;
          var twice = from.toLowerCase() === to.toLowerCase(), mid = to + ' (moving)';   // a change of case alone: through another name, so the folder is not taken for its own target
          return (twice ? dirMove(f, from, mid).then(function () { return dirMove(f, mid, to); }) : dirMove(f, from, to))
            .then(folder).then(function (g) { return g && syncIn(g, Object.keys(mine).filter(function (id) { return gIn(mine[id].group || '', to); })); });
        });
      }).catch(function (e) { warn('Not moved in the folder (' + String(e && e.message ? e.message : e).replace(/\.$/, '') + ').'); });
    }
    function folderErase(id) {   // a reader's map's file in their folder (or its Deleted/); its entry kept if the file stays (the folder's scan then leaves it)
      id = rid(id);
      return folder().then(function (f) {
        if (!f || !f.files[id]) return;
        var nm = f.files[id].name, k = nm.lastIndexOf('/'), base = nm.slice(k + 1);   // in Deleted/ or a folder inside (its group)
        return f.dir.queryPermission({ mode: 'readwrite' }).then(function (p) {
          if (p !== 'granted') return;
          return subDir(f.dir, k > 0 ? nm.slice(0, k) : '').then(function (d) { return d.removeEntry(base); })
            .catch(function (e) { if (!e || e.name !== 'NotFoundError') throw e; }).then(function () {
            return origFolderDrop(f, nm.indexOf(BIN_DIR + '/') === 0 ? base : nm);   // Original's record with it (core.js): by its path, in Deleted/ by its name
          }).then(function () {
            return V.draftDo('readwrite', function (st) { var q = st.get('files'); q.onsuccess = function () { var r = q.result || {}; delete r[id]; st.put(r, 'files'); }; return q; }, 'folder');
          });
        });
      }).catch(function (e) { failed("own.js folderErase", e); });
    }
    var hiddenGone;
    function __run27() {   // run at start, in order (__start)
    hiddenGone = byKey({});
    }   // site maps let go here (the build still lists them until it runs again)
    function erase(ms) {
      ms = ms.filter(Boolean).map(parentOf).filter(function (m, i, a) { return a.findIndex(function (x) { return x.id === m.id; }) === i; }); if (!ms.length) return;
      // no confirmation dialog: Delete forever is chosen
      // from its own menu item, last and apart, so it is not hit by chance
      var site = [], stems = [], gone = [], gh = !!(repo() && token());   // stems: the names its files are stored under, read while the list still has it
      ms.forEach(function (m) {
        if (m.mine) {
          var r = mine[m.id]; if (!r) return;
          if (r.from) { folderErase(m.id); minePut(Object.assign({}, r, { hidden: true, gone: true, text: '', svg: '' })).catch(function (e) { failed("own.js erase", e); }); return; }   // a folder copy: a mark kept, so its site map goes into Deleted once connected (moveBack)
          if (r.site && gh) { site.push(r.site); stems.push(r.site); }   // on the site already (Delete map is offered on it only with a token)
          var u = mineURLs[m.id]; if (u) { letGo(u.svg); letGo(u.text); }
          var rk = rid(m.id); delete mine[rk]; delete mineURLs[rk]; mineFlag();
          V.draftDo('readwrite', function (st) { return st.delete(rk); }, 'mine').catch(function (e) { failed("own.js erase", e); });
          folderErase(m.id); fromSoon();   // its entry out of the folder's record
        } else { site.push(m.id); stems.push(stemOf(m)); if (pageless(m)) gone.push({ id: m.id, path: m.editPath }); }
      });
      if (!site.length) return V.refreshMine();
      var pdWas = placesDeleted() || {};   // each row's date in Deleted, put back if GitHub refuses the commit
      site.forEach(function (id) { hiddenGone[id] = 1; binClear(id); delete renamed[id]; draftDrop(id); placesMark(id, 'forever'); });
      namedSave();
      V.refreshMine();
      opSend('erase', { ids: site, stems: stems, gone: gone }, site).catch(function (e) {
        site.forEach(function (id) { delete hiddenGone[id]; if (pdWas[id] !== undefined) placesMark(id, pdWas[id] && pdWas[id] !== 'forever' ? pdWas[id] : new Date().toISOString().slice(0, 10), true); });   // its files still there: in Deleted again, at its date (unerase, the one way out of forever)
        V.refreshMine();
        warn('Not deleted forever (' + (e && e.message ? e.message : e) + '). The map stays in Deleted.');
      });
    }
    // the site's maps an older version hid in this browser (Remove map) moved into Deleted once, with a token
    function binMigrate() {
      var hid = siteHidden();
      if (!hid.length || !(repo() && token()) || !V.siteList) return;
      var ids = {}; V.siteList.forEach(function (m) { ids[m.id] = m; });
      var left = [];   // not moved (GitHub refused): kept hidden, tried again next time
      return hid.reduce(function (q, id) {
        return q.then(function () {
          var m = ids[id];
          if (!m || m.deleted || !canDelete(m, true)) return;
          return siteBin(id, true).catch(function () { left.push(id); });
        });
      }, Promise.resolve()).then(function () {
        hiddenSet(left);
        V.refreshMine();
      });
    }
    // Undo in the list (Cmd or Ctrl with Z, Shift with it or Y redoes), as Finder's Edit > Undo: every change the list
    // makes, each by the same functions taken back (a move, Delete and Restore, a name, a group made, renamed or removed,
    // a new map, a copy or files added, put in Deleted), the order dragged as it was. The keys go to the list while it is
    // where the last press was (or the last change came from), else to the map being edited (core.js); outside editing
    // always to the list. Delete forever is not undone (as emptying the Bin). One step at a time, after the change before
    var listPast, listLast, listAt, listStepping;   // listAt: when the list last took the keys (a press in it, a step of its own)
    function __run28() {   // run at start, in order (__start)
    listPast = [], listLast = false, listAt = 0, listStepping = Promise.resolve();
    }
    function listDid(undo, redo, e) { e = e || { undo: undo, redo: redo }; e.at = V.tick(true); listPast.push(e); if (listPast.length > 100) listPast.shift(); shared.listAhead = []; listLast = true; listAt = performance.now(); }
    function listKeys() { return listLast && listAt >= (mapKeysAt || 0); }   // the list holds the keys: its last press or step is newer than the map's taking them (core.js mapKeys)
    function listTop(back) { var s = back ? listPast : shared.listAhead; return s.length ? s[s.length - 1].at || 0 : 0; }   // when the list's next undo (or redo) was taken (V.tick)
    function toList() { var list = document.getElementById('m2-list'); return !!(list && list.offsetParent) && !(V.grid.classList.contains('m2-editing') && !listKeys()); }   // the list's undo or the map's: by the place of the last press, keys and buttons alike
    function listGo(back) {   // undo (or redo) for the keys and the Edit window's buttons: a setting newer than the place's step first, then the list's step; false: the map's own undo
      var tl = toList();
      if (V.setFirst(back, tl ? listTop(back) : mapTop(back))) return true;   // a setting changed after the list's or the map's step: undone first (V.setDid)
      if (!tl) return false;
      listStep(back); return true;
    }
    function listStep(back) {
      var s = (back ? listPast : shared.listAhead).pop();   // taken at the press, so the next press (and a setting's) sees the step after it
      if (!s) return;
      s.at = V.tick(); (back ? shared.listAhead : listPast).push(s);
      listStepping = listStepping.then(function () {
        return new Promise(function (ok) { ok(back ? s.undo() : s.redo()); }).catch(function (e) { failed("own.js listStep", e); }).then(function () { V.refreshMine(); });   // a throw never stops the steps after it
      });
    }
    function listCur(id, site) { return V.byId[id] || V.byId[keyIn(id)] || (site && V.byId[keyIn(site)]) || null; }   // a reader's map once the site's build took its place
    function listKey(m) { return { id: m.id, site: mine[m.id] ? mine[m.id].site || null : null }; }
    function edited(ks) {   // the map being edited among ks: its id (the working map behind a Website row edited, siteWork), else null
      if (!V.grid.classList.contains('m2-editing') || !V.chosen) return null;
      var w = siteWork(V.chosen), ids = [V.chosen.id].concat(w ? [w.id] : []), hit = null;
      ks.forEach(function (k) { var c = listCur(k.id, k.site); if (c && ids.indexOf(c.id) >= 0) hit = c.id; });
      return hit;
    }
    function leaveIf(ks) {   // the map being edited is not deleted: editing ends first (the Maps tab)
      if (!edited(ks)) return;
      V.win = 'list'; V.railMark(); if (V.chosen) V.put(V.chosen); else stop();   // as the Edit window's stop, also with the Edit panel on the right
    }
    // the map shown among the rows going into Deleted: the next map of its own group (the one below it, else the one
    // above), as a mailbox goes on to the next message; the maps outside any group count as one group. Every row of the
    // list counts, a closed group's too, so the result does not depend on which groups are open. null when the map shown
    // stays: no other map in its group, or not among the rows deleted (shownGoes). Asked before editing ends (leaveIf,
    // which shows the edited map again by its working map), opened after it
    function shownGoes(rowIds) { var c = V.chosen, w = siteWork(c); return !!c && (rowIds.indexOf(c.id) >= 0 || !!(w && rowIds.indexOf(w.id) >= 0)); }
    function nextRow(rowIds) {
      if (!shownGoes(rowIds)) return null;
      var c = V.chosen, rows = V.listRows(), ids = rows.map(function (r) { return r[0]; });
      var lit = document.querySelectorAll('#m2-list .m2-map.m2-on:not(.m2-binned)');
      var here = ids.indexOf(c.id) >= 0 ? c.id : lit.length === 1 ? lit[0].dataset.id : null;   // a Website row edited: its working map shown, the row lit
      var skip = rowIds.concat(here ? [here] : []), at = here ? ids.indexOf(here) : Math.max.apply(null, skip.map(function (id) { return ids.indexOf(id); }));
      if (at < 0) return null;
      var goes = function (id) { var w = siteWork(V.byId[id]); return skip.indexOf(id) >= 0 || !!(w && rowIds.indexOf(w.id) >= 0); };   // a Website row whose working map is deleted goes too (Delete folder)
      var g = rows[at][1], same = function (r) { return r[1] === g && !goes(r[0]); };
      var r = rows.slice(at + 1).filter(same)[0] || rows.slice(0, at).filter(same).pop();
      return r ? r[0] : null;
    }
    // every row of the tab in sight among those going (the map shown and a Website row's working map count as theirs)
    function tabEmptied(rowIds) {
      var c = V.chosen, skip = rowIds.concat(c ? [c.id] : []);
      return V.listRows().every(function (r) { var w = siteWork(V.byId[r[0]]); return skip.indexOf(r[0]) >= 0 || !!(w && rowIds.indexOf(w.id) >= 0); });
    }
    // the next map opened; else, with other maps left in the tab, the map shown stays, in Deleted opened, its row lit
    // there; the tab's last map deleted: the view empty, as an emptied folder
    function nextOrStay(rowIds, ks) {
      var next = nextRow(rowIds), stays = !next && shownGoes(rowIds), empty = stays && tabEmptied(rowIds);
      leaveIf(ks);
      var was = V.chosen && V.chosen.id;
      if (next) V.go(next); else if (empty) V.blank(); else if (stays) { V.binShow(); if (was) setTimeout(function () { if (V.byId[was] && V.byId[was].binned) V.go(was); }, 0); }   // opened again from Deleted, as a click there opens it: shown, not edited
    }
    function binKeys(ks, show) {   // show: a delete again (its redo), the map shown going as Delete map does
      var ms = ks.map(function (k) { return listCur(k.id, k.site); }).filter(function (m) { return m && !m.binned; }), ids = ms.map(function (m) { return m.id; });
      if (show) nextOrStay(ids, ks); else { var next = nextRow(ids); leaveIf(ks); if (next) V.go(next); }
      return ms.length ? binMany(ms) : null;
    }
    function restoreKeys(ks) { return Promise.all(ks.map(function (k) { var m = listCur(k.id, k.site); return m && m.binned ? restore(m) : null; })); }
    function binU(ms, many, rowIds, web) {   // rowIds: the rows deleted from, where not the maps' own; web: a delete made in the Website tab (webDelete)
      var ks = ms.map(listKey), ed = edited(ks);
      nextOrStay(rowIds || ms.map(function (m) { return m.id; }), ks);   // the map being edited: editing ends first (its waiting save sent), then it goes into Deleted
      // its last move kept in this browser and its folder first, so that write never lands after the move into Deleted
      var gsWas = ghGsBefore();   // a group of the GitHub tab emptied by the delete stays; one emptied in Website goes from both tabs
      var webWas = web && gsWas ? ghWebList().slice() : null, held = function (g) { return inGroup(g, true).length || !ms.some(function (m) { return gIn(m.group || '', g); }); };
      var gsGo = function () { if (web && gsWas) { ghGsSet(ghGsMerge(gsWas, ghGsNow()).filter(held)); ghWebSet(webWas.filter(held)); } else ghGsAfter(gsWas); };
      var place = web && web.place;   // the folder's next map taking the deleted first map's number, so the folder keeps its place on the website
      if (place) webPut(place.fwd, place.rows);
      var fwd = (ed ? keptFlush(ed) : Promise.resolve()).then(function () { return many ? binMany(ms) : bin(ms[0]); }).then(function (r) { gsGo(); return r; });
      listDid(function () { return fwd.then(function () { return restoreKeys(ks); }).then(function () { if (web && gsWas) { ghGsSet(gsWas); ghWebSet(webWas); } if (place) return webPut(place.back, place.rows); }); },
        function () { if (place) webPut(place.fwd, place.rows); return Promise.resolve(binKeys(ks, true)).then(gsGo); });
      return fwd;
    }
    function restoreU(m) {   // a twin by its GraphML map, as restore; a group of the reader's it brought back goes again with its undo
      var ks = [listKey(parentOf(m))], had = mineGroups().slice(), fwd = restore(m), made = mineGroups().filter(function (g) { return had.indexOf(g) < 0; })[0];
      listDid(function () { return fwd.then(function () { return binKeys(ks); }).then(function () { if (made && !inGroup(made).length) groupGo(made); }); }, function () { return restoreKeys(ks); });
    }
    function restoreManyU(ms) {   // several at once, one step of undo (as restoreU for each)
      var ks = ms.map(parentOf).map(listKey), had = mineGroups().slice(), fwd = restoreKeys(ks), made = mineGroups().filter(function (g) { return had.indexOf(g) < 0; });
      listDid(function () { return fwd.then(function () { return binKeys(ks); }).then(function () { made.forEach(function (g) { if (!inGroup(g).length) groupGo(g); }); }); }, function () { return restoreKeys(ks); });
      return fwd;
    }
    function listMade(run) {   // a new map, a copy or files added: undone into Deleted, as Finder's undo of a copy
      var ks = [], at = V.current ? V.current.id : location.hash.slice(1);   // at: the map shown before, shown again when the undo takes the one made away (its list id: an address may be its ID)
      var e = { undo: function () { return fwd.then(function () { var on1 = ks.some(function (k) { var c = listCur(k.id, k.site); return c && V.current && c.id === V.current.id; }); return Promise.resolve(binKeys(ks)).then(function () { if (on1 && at && V.byId[at] && !V.byId[at].binned) V.go(at); }); }); },
        redo: function () { return Promise.resolve(restoreKeys(ks)).then(function () { var c = ks.length === 1 && listCur(ks[0].id, ks[0].site); if (c) V.go(c.id); }); } };   // the copy shown again, as when it was made
      var fwd = mineIn.then(function () {
        var had = {}; Object.keys(mine).forEach(function (id) { had[id] = !mine[id].hidden; });   // a deleted map brought back by its file counts as made
        return Promise.resolve(run()).then(function () {
          Object.keys(mine).forEach(function (id) { if (!had[id] && !mine[id].hidden) ks.push(listKey(mine[id])); });
          if (!ks.length) listPast.splice(listPast.indexOf(e) >>> 0, 1);   // nothing made: no step left behind
        });
      });
      listDid(e.undo, e.redo, e);   // in the steps at once, so an undo meanwhile waits for it
      return fwd;
    }
    function moveU(ids, g, before) { return diskGate(function () { return mapsNo(ids, g); }, function () { var s = moveStep(ids, g, before); listDid(s.undo, s.redo); return s.fwd; }); }   // one step of the list's undo (none where the folder refuses it)
    function moveStep(ids, g, before) {   // a move by Move to or by dragging, and its undo: each map back to its group, its page as it was, its name, the order
      var o = V.orderNow(), o2 = null, gh = !!(repo() && token());
      var was = ids.map(function (id) {
        var m = V.byId[id], s = (V.siteList || []).filter(function (x) { return x.id === id; })[0];
        return { id: id, g: m ? m.group || '' : '', name: m ? mapName(m) : '', mv: V.movedOf(id), s: !mine[id] && s, pl: plGh(mine[id] ? mine[id].site : id), page: !mine[id] && !!m && gh && canRename(m, true) && !ownGroup(g || '') && !plGh(id) };
      });
      var gsWas = ghGsBefore();   // a group of the GitHub tab emptied by the move stays
      var pl = placesMove(ids, g, before), plBack = pl && placesDo(pl, 'Map moved in the viewer: ' + ids.map(stemOf).join(', '));
      var fwd = (ids.length > 1 ? moveMany(ids, g, before) : moveTo(ids[0], g, before)).then(function () { was.forEach(function (w) { w.pw = pageWas[w.id]; delete pageWas[w.id]; }); o2 = V.orderNow(); ghGsAfter(gsWas); });
      return { fwd: fwd, undo: function () {
        return fwd.then(function () {
          return was.reduce(function (p, w) {
            return p.then(function () {
              var m = V.byId[w.id]; if (!m) return;
              if (w.pl) return;   // places.tsv's undo puts it back (plBack)
              if (!w.s) return moveTo(w.id, w.g);
              V.setMoved(w.id, w.page ? w.g : w.mv);   // a site map: where this browser had it (its page written back: there until a build of that write)
              if (w.page && (m.group || '') !== w.g) {   // its page as before: the group it was in (the site's own where that was the reader's), order, example
                var o = w.pw && w.pw.order != null ? w.pw.order : w.s.order, set = { group: JSON.stringify((ownGroup(w.g) ? w.s.group || '' : w.g).replace(/["\\]/g, '')) };
                if (o != null) set.order = String(o);
                if (w.s.example) set.example = 'true';
                if (isPub(m)) { delete set.example; return pubFront(w.id, set, 'Published map moved back in the viewer').catch(function (e) { warn(pubSay(e, 'Published map not moved back on the website')); }); }
                return siteFront(w.id, { set: set }, 'Map moved back in the viewer').catch(function (e) { failed("own.js undo", e); });
              }
            }).then(function () {   // its name back, where the move gave it one: in this browser if that one is kept here
              var m = V.byId[w.id], n = renamed[w.id];
              if (m && mapName(m) !== w.name) return nameTo(m, w.name, !mine[w.id] && (n ? !!n.local : !gh));
            });
          }, Promise.resolve()).then(function () { V.orderPut(o); if (plBack) placesDo(plBack, 'Map moved back in the viewer: ' + ids.map(stemOf).join(', ')); });
        });
      }, redo: function () { if (pl) plBack = placesDo(pl, 'Map moved in the viewer: ' + ids.map(stemOf).join(', ')); return moveMany(ids, g, before).then(function () { if (o2) V.orderPut(o2); }); } };
    }
    // a group's paths changed (remap's fn: a rename, a move into another group): the GitHub tab's folder rows follow by
    // their IDs, so only the folder renamed or moved changes, never its maps or the folders inside it. A folder joined
    // into an empty one of the same path (remap joins the two): what it holds goes into that one, and it goes. Gives the
    // undo's actions, or null
    function placesRemap(fn) {
      var acts = []; plSpaces().forEach(function (sp) { acts = acts.concat(remapActs(fn, sp)); });
      return acts.length ? placesDo(acts, 'Folder changed in the viewer') : null;
    }
    function plSpaces() {   // where the file holds the list's folders: the tab in sight, or both in a style of one list, where a map on the website has its row in Website alone
      return !placesOn() ? [] : (tabsOff() ? ['github', 'website'] : [plWeb() ? 'website' : 'github']).filter(function (sp) { return sp === 'github' || webOn(); });
    }
    function remapActs(fn, sp) {
      var t = Places.tree(plc.rows, sp), byPath = {}, acts = [];
      Object.keys(t.path).forEach(function (id) { byPath[t.path[id]] = id; });
      Object.keys(byPath).forEach(function (p) {
        var n = fn(p); if (n === null || n === p || ownGroup(n)) return;
        var up = gUp(p); if (up && fn(up) !== null) return;   // carried by the folder above it
        var id = byPath[p], nu = gUp(n), into = nu ? byPath[nu] : '', there = byPath[n];
        if (into === undefined) {   // into a folder the file has no row for (one of the old records only): made first, as a move into it makes it
          var mk = placesFolder(nu, sp); if (!mk) return;
          acts = acts.concat(mk.acts); into = byPath[nu] = mk.id;
        }
        if (there && there !== id) {   // joined: its rows into the folder of that path, at its end, then it goes
          plc.rows.filter(function (r) { return r.space === sp && r.folder === id; }).forEach(function (r) { acts.push({ do: 'put', kind: r.kind, id: r.id, space: sp, folder: there, before: null }); });
          acts.push({ do: 'drop', kind: 'folder', id: id, space: sp });
        } else if (nu !== up) acts.push({ do: 'put', kind: 'folder', id: id, space: sp, folder: into, before: null, name: gLeaf(n) });
        else acts.push({ do: 'name', kind: 'folder', id: id, space: sp, name: gLeaf(n) });
      });
      return acts;
    }
    // the folder of path g put before the folder `before` (a path) beside it, else after the last there: its order in
    // places.tsv (groupPlace's); gives the undo's actions, or null
    function placesGroupAt(g, before) {
      var sp = plWeb() ? 'website' : 'github';
      if (!placesOn() || (sp === 'website' && !webOn())) return null;
      var id = placesFid(g, sp), b = before ? placesFid(before, sp) : null;
      if (!id) return null;
      var row = plc.rows.filter(function (r) { return r.kind === 'folder' && r.id === id && r.space === sp; })[0];
      if (b && !plc.rows.some(function (r) { return r.kind === 'folder' && r.id === b && r.space === sp && (r.folder || '') === (row.folder || ''); })) b = null;   // not beside it: after the last
      return placesDo([{ do: 'put', kind: 'folder', id: id, space: sp, before: b }], 'Folder moved in the viewer');
    }
    // a new folder of the GitHub tab, named to (a path): at the end of the level above it, or first inside it (first);
    // gives { fwd, back } actions, or null
    function placesNew(to, first, space) {
      if (!placesOn()) return null;
      var f = placesFolder(gUp(to), space); if (!f) return null;
      var taken = placesTaken(); f.acts.forEach(function (a) { taken[a.id] = 1; });
      var fwd = f.acts.concat([{ do: 'put', kind: 'folder', id: Places.folderId(taken), space: space || 'github', folder: f.id, before: first ? '^' : null, name: gLeaf(to) }]);
      var back = placesDo(fwd, 'Folder made in the viewer: ' + to);
      return back ? { fwd: fwd, back: back } : null;
    }
    // a map into Deleted (a date), out of it ('') or deleted forever: its rows in both tabs marked; the marks of one step
    // (Delete folder, Delete N maps, their undo) gathered into one write
    var plSend;   // set in __run35: the actions of this step, sent together (placesDo)
    function placesMark(id, deleted, unerase) {   // unerase: Delete forever refused, the row out of forever into Deleted
      if (!placesOn()) return;
      id = stemOf(id);   // the rows are by file name
      var acts = [];
      [id, twinOf(id)].forEach(function (x, i) {   // a GraphML map's SBGN-ML twin goes into Deleted and back with it (binMany, parentOf)
        if (i && (x === id || !twinBase((V.siteList || []).filter(function (y) { return stemOf(y) === x; })[0]))) return;   // a map of its own with a twin's name (foo-sbgn.sbgn beside foo-graphml) is not its twin
        if (plc.rows.some(function (r) { return r.kind === 'map' && r.id === x; })) acts.push(Object.assign({ do: 'mark', kind: 'map', id: x, deleted: deleted }, unerase ? { unerase: true } : {}));
      });
      if (!acts.length) return;
      if (deleted && deleted !== 'forever') {   // a Website folder left with nothing live in it goes into Deleted with its last map (piece 1: an emptied Website folder is gone), and comes back with it
        var gone = {}; acts.forEach(function (a) { gone[a.id] = 1; });
        var live = function (f) { return plc.rows.some(function (r) { return r.space === 'website' && r.folder === f && !r.deleted && !(r.kind === 'map' && gone[r.id]) && !(r.kind === 'folder' && gone['f:' + r.id]); }); };
        plc.rows.filter(function (r) { return r.kind === 'map' && r.space === 'website' && gone[r.id] && !r.deleted; }).forEach(function (r) {
          for (var f = r.folder, n = 0; f && n < 64; n++) {
            var fr = plc.rows.filter(function (x) { return x.kind === 'folder' && x.space === 'website' && x.id === f; })[0];
            if (!fr || fr.deleted || gone['f:' + f] || live(f)) break;
            gone['f:' + f] = 1; acts.push({ do: 'mark', kind: 'folder', id: f, space: 'website', deleted: deleted }); f = fr.folder;
          }
        });
      }
      if (!deleted) {   // restored into a folder that went into Deleted with it: the folder and those above it back too, or the map would show nowhere
        var byId = {}; plc.rows.forEach(function (r) { if (r.kind === 'folder') byId[r.id] = r; });
        plc.rows.filter(function (r) { return r.kind === 'map' && r.id === id && r.deleted !== 'forever'; }).forEach(function (r) {
          for (var f = byId[r.folder], n = 0; f && n < 64; f = byId[f.folder], n++) if (f.deleted && f.deleted !== 'forever' && !acts.some(function (a) { return a.kind === 'folder' && a.id === f.id; })) acts.unshift({ do: 'mark', kind: 'folder', id: f.id, space: f.space, deleted: '' });
        });
      }
      placesDo(acts, null);
    }
    // Delete folder in the GitHub tab: the folder's row and those of the folders inside it dated (their maps are dated
    // one by one, as they go into Deleted), an empty one dropped; null where the file has no such folder
    function placesGone(path, ids) {   // ids: the maps going into Deleted with it; a folder still holding another live map (the one edited, one a search hid) stays live
      var acts = []; plSpaces().forEach(function (sp) { acts = acts.concat(goneActs(path, ids, sp)); });
      return acts.length ? acts : null;
    }
    function goneActs(path, ids, sp) {
      var id = placesFid(path, sp); if (!id) return [];
      var t = Places.tree(plc.rows, sp), date = new Date().toISOString().slice(0, 10), acts = [];
      Object.keys(t.path).forEach(function (f) {
        if (!gIn(t.path[f], path)) return;
        if (t.maps.some(function (m) { return gIn(m.path, t.path[f]) && ids.indexOf(m.id) < 0; })) return;
        var holds = plc.rows.some(function (r) { return r.space === sp && r.folder === f && r.deleted !== 'forever' && !(r.kind === 'folder' && !t.maps.some(function (m) { return gIn(m.path, t.path[r.id] || ''); }) && !plc.rows.some(function (x) { return x.folder === r.id && x.kind === 'map'; })); });   // a folder inside that is dropped too does not count   // a map or a folder in it: kept, dated
        if (!holds) plc.rows.forEach(function (r) { if (r.space === sp && r.folder === f && r.deleted === 'forever') acts.push({ do: 'row', row: Object.assign({}, r, { folder: '' }) }); });   // maps deleted forever that still name it: to the top, so the folder can go
        acts.push(holds ? { do: 'mark', kind: 'folder', id: f, space: sp, deleted: date } : { do: 'drop', kind: 'folder', id: f, space: sp });
      });
      return acts;
    }
    // maps going onto GitHub (toSiteMany: Add map from file, New map, Make a copy, a Paste, an archive's maps): each a
    // row in the folder of its group in the tab it was made in, at its end, or a copy right under its original (item.after);
    // the actions, written by toSiteMany in the commit of the maps' files
    function placesMadeActs(items, ids) {
      var acts = [], folders = {};
      items.forEach(function (it, i) {
        var g = it.group || '', sp = it.web ? 'website' : 'github';   // web: a copy made in Website
        if (ownGroup(g)) g = '';   // a group of this browser's: on GitHub at the top
        var fk = sp + ' ' + g, f = folders[fk] || (folders[fk] = placesFolder(g, sp)); if (!f) return;
        if (f.acts.length) { acts = acts.concat(f.acts); folders[fk] = { id: f.id, acts: [] }; }
        var before = null;
        if (it.after) {   // the row after the original's in its folder, so the copy lands between them
          var af = stemOf(it.after);   // rows by file name; the original given by its key in the list (its map ID once IDs are on)
          var o = plc.rows.filter(function (r) { return r.kind === 'map' && r.id === af && r.space === sp; })[0];
          if (o && (o.folder || '') === f.id) {
            var sib = plc.rows.filter(function (r) { return r.kind === 'map' && r.space === sp && (r.folder || '') === f.id && !r.deleted && r.position > o.position; }).sort(function (a, b) { return a.position - b.position; });
            before = sib.length ? sib[0].id : null;
          }
        }
        acts.push({ do: 'put', kind: 'map', id: ids[i], space: sp, folder: f.id, before: before, name: it.title || '', mapId: it.mapId || undefined });   // a new row always: a file name a row holds is never given (toSiteMany)
      });
      return acts;
    }
    // the GitHub tab's maps ids moved into group g, before the map `before` there (true: first; none: at the end), as
    // actions on places.tsv; null in the Website tab (its rows are 2d's), into a group of this browser's, or with no file
    function placesMove(ids, g, before) {
      if (!placesOn() || plWeb() || ownGroup(g || '')) return null;
      var ps = ids.map(function (id) { var m = V.byId[id]; return !m ? null : m.mine ? (mine[id] && mine[id].site) || null : stemOf(m); }).filter(Boolean);   // a reader's own map by its id on GitHub; rows by file name
      var webs = tabsOff() ? ps.filter(function (id) { return !plRow('map', id, 'github') && plRow('map', id, 'website'); }) : [], w = webs.length ? placesFolder(g || '', 'website') : null;   // a style of one list: a map in Website alone keeps its one row there
      ps = ps.filter(function (id) { return webs.indexOf(id) < 0; });
      var f = ps.length ? placesFolder(g || '') : { id: '', acts: [] }; if (!f || !(ps.length || w)) return null;
      var acts = f.acts.concat(w ? w.acts : []), b = before === true ? '^' : before ? (mine[before] ? mine[before].site || null : stemOf(before)) : null;   // a reader's own map by its id on GitHub
      var put = function (l, sp, folder) {   // the last first, each before the one after it
        var b0 = b && b !== '^' && !plRow('map', b, sp) ? null : b;
        for (var i = l.length - 1; i >= 0; i--) acts.push({ do: 'put', kind: 'map', id: l[i], space: sp, folder: folder, before: i === l.length - 1 ? b0 : l[i + 1], mapId: plMid(l[i]) });
      };
      put(ps, 'github', f.id); if (w) put(webs, 'website', w.id);
      return acts;
    }
    // The owner's view of private maps (the book's Own sites, piece 3): where _config.yml does not say publish: all, the
    // build draws only the published maps, so the data repository's maps (maps/<id>.graphml, .xml or .sbgn with
    // maps/<id>.md) reach the list only here: with a token, read through GitHub's API and drawn in this browser
    // (drawText), each the entry the build would write for it (build.py main), handed to the list as a map of the
    // site (V.setPrivate), so it is opened, edited, renamed, moved, deleted and published as one. Its file and
    // picture are blobs, their addresses ending #/<id><ext> so the file name reads from them as from the build's
    // downloads. A drawing is kept in this browser under GitHub's blob shas of the map and its page (the folder
    // store's private-maps), so only a map changed since is read and drawn again; read again a moment after this page
    // writes to the data repository (privSoon), so a save, a rename, a move or a deletion shows; let go with the token
    // (privOff). build.py main is the master of the entry, its extra downloads (maps/extra/<id>/, build.py extra) too, read
    // by their blob shas and kept with the drawing (privExtras); left out here: the SVG, the group SBGN-ML of GraphML
    // twins (sbgn, edit_base), search.
    // The click data (piece 4): the site's build writes it into the data repository's branch click-data (build.py
    // private), atlas-data/<id>.<sha>.json, sha the map file's blob sha, so a map takes only the click data of the very
    // file drawn here; kept with the drawing under its own blob sha. A map whose file has none yet (its build still
    // running after a save) has an empty click panel, and the branch is read again every 30 s until it comes, for 15
    // minutes after the page opened or last wrote (privSince; a map the build cannot draw never gets one).
    // A map whose file came from outside the editor (a session's push, GitHub's own page) started no build, so its click
    // data never comes by itself: the page starts the site's build (privBuild) when none is queued or running and this
    // page wrote nothing in the last 15 minutes (its own save's build is on its way), at most once in 20 minutes in this
    // browser (BUILD_KEY), so a build that fails to write it starts no chain of builds
    // Kept in this browser as one record per map (PRIV_KEY:<id>, its extras' bytes left out), each extra download by its
    // blob sha (PRIV_X<sha>), and under PRIV_KEY the ids: one value of the browser's database may not pass about 133 MB
    // (Chrome), which all the maps in one record passed (184 MB, refused), so nothing was kept and every load read every
    // file again (1,224 reads, a quarter of GitHub's hourly allowance). Only a map whose record changed is written
    // (privKeepSig); a map or an extra no longer listed is deleted.
    var PRIV_KEY, PRIV_X, privRun, privURLs, privShown, privTimer, privSince, privPollT, privSig, privNow, privWrote, privBuilding, BUILD_KEY, privKeepSig, privKeepQ, privLimitT, privFirst, privFirstEnd;
    // privFirst: the first reading of them ended, read or not (none to read: at once), for the page's wait on an address
    // that may name one of them (atlas-app.html route)
    function __run32() {   // run at start, in order (__start)
    PRIV_KEY = 'private-maps', PRIV_X = 'private-maps-x:', privKeepSig = {}, privKeepQ = Promise.resolve(), privLimitT = null, privRun = null, privURLs = {}, privShown = false, privTimer = null, privSince = Date.now(), privPollT = null, privSig = '', privNow = null, privWrote = 0, privBuilding = false, BUILD_KEY = 'atlas-click-build';
    privWarmT = null; privWarmQ = []; privRedrawN = 0; privInputAt = 0; PRIV_HOLD = 3000;
    ['pointerdown', 'keydown', 'wheel'].forEach(function (k) { window.addEventListener(k, function () { privInputAt = Date.now(); }, { capture: true, passive: true }); });
    PACK_MIN = 20; privPk = null;
    privFirst = new Promise(function (r) { privFirstEnd = r; });
    mineIn.then(privRead).then(privFirstEnd, privFirstEnd);
    }
    function privOn() { return !V.publishAll && !!(repo() && token()); }
    function privSoon() {   // after a write to the data repository: its maps read again, once the writes have paused
      privSince = privWrote = Date.now();
      if (!privShown) return;
      clearTimeout(privTimer);
      privTimer = setTimeout(function () { if (privRun) privRun.then(privSoon); else privRead(); }, 3000);
    }
    function privMeta(md) {   // a page's front matter read as build.py entry() reads it: key: value lines, quotes taken off
      var o = {}, h = String(md || '').replace(/\r\n/g, '\n').split('---\n');   // line ends of either kind, as build.py front()
      if (h.length < 3) return o;
      h[1].split('\n').forEach(function (l) { var i = l.indexOf(':'); if (i > 0) o[l.slice(0, i).trim()] = l.slice(i + 1).trim().replace(/^"+|"+$/g, ''); });
      return o;
    }
    function privBody(md) {   // a page's text under its front matter, as build.py front() takes it
      var h = String(md || '').replace(/\r\n/g, '\n').split('---\n');
      return h.length < 3 ? '' : h.slice(2).join('---\n').trim();
    }
    function privHtml(t) {   // the page's text as the site's build makes it: paragraphs, lists (bullet or numbered), links (a {:...} after a link taken as opening a new tab), bold, italics, code
      var esc = function (x) { return x.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
      var inl = function (x) {
        return esc(x).replace(/`([^`]+)`/g, '<code>$1</code>')
          .replace(/\[([^\]]+)\]\(([^)\s]+)\)(\{:[^}]*\})?/g, function (_, a, u) { return /^(https?:|mailto:|#|\/)/.test(u) ? '<a href="' + u + '" target="_blank" rel="noopener">' + a + '</a>' : a; })
          .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*\w])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
      };
      return t.split(/\n\s*\n/).map(function (b) {
        var ls = b.split('\n');
        if (ls.every(function (l) { return /^\s*[-*] /.test(l); })) return '<ul>' + ls.map(function (l) { return '<li>' + inl(l.replace(/^\s*[-*] /, '')) + '</li>'; }).join('') + '</ul>';
        if (ls.every(function (l) { return /^\s*\d+\. /.test(l); })) return '<ol>' + ls.map(function (l) { return '<li>' + inl(l.replace(/^\s*\d+\. /, '')) + '</li>'; }).join('') + '</ol>';
        var hd = /^(#{1,6}) (.*)$/.exec(b);
        if (hd && ls.length === 1) return '<h' + hd[1].length + '>' + inl(hd[2]) + '</h' + hd[1].length + '>';
        return '<p>' + inl(ls.join('\n')) + '</p>';
      }).join('\n');
    }
    // A kept map's in-browser files (its picture, file, page text, click data and extra downloads as blob addresses) are
    // made the first time something reads them (privEntry's fields, privLazy), or at idle after the list is shown
    // (privWarm), never all at once at a reload: making all 286 of them held the page 1.7 to 2.1 s (book Reload
    // blinks, step 1; Loading maps, step 2). What is kept and saved is unchanged.
    function privMake(id, ext, c) {   // c: { sha, mdSha, text, svg, width, height, meta }
      var u = privURLs[id], k = c.sha + c.mdSha;
      if (u && u.k !== k && privNow && privNow[id] && privNow[id] !== c) return u;   // an older entry read after a newer one was made: the newer files
      if (!u || u.k !== k) {
        if (u) privLetGo(u);
        var svg = URL.createObjectURL(new Blob([c.svg], { type: 'image/svg+xml' })), text = URL.createObjectURL(new Blob([c.text], { type: 'application/xml' }));
        u = privURLs[id] = { k: k, raw: [svg, text], svg: svg + '#/' + id + '.svg', text: text + '#/' + id + ext };
        if (c.body) {   // its page's text, shown under the map or in the About this map window as a built map's (map-data.html: id, title, html)
          var tx = URL.createObjectURL(new Blob([JSON.stringify({ id: id, title: (c.meta && c.meta.title) || id, html: privHtml(c.body) })], { type: 'application/json' }));
          u.raw.push(tx); u.data = tx + '#/' + id + '.json';
        }
      }
      if (c.click && u.ck !== c.click.sha) {   // its click data, a blob of its own (the drawing's stay when only it came)
        var ck = URL.createObjectURL(new Blob([c.click.text], { type: 'application/json' }));
        if (u.ckRaw) { privLetGo({ raw: [u.ckRaw] }); u.raw = u.raw.filter(function (x) { return x !== u.ckRaw; }); }
        u.raw.push(ck); u.ckRaw = ck; u.ck = c.click.sha; u.click = ck + '#/' + id + '.json';
      }
      return u;
    }
    // a list entry copied with fields changed (as Object.assign), a field made at its first reading (privLazy) kept so,
    // never read by the copy (atlas-app.html keepCopy): the owner's maps not all made at once by the list's copies
    function keepCopy(m) {
      var o = Object.defineProperties({}, Object.getOwnPropertyDescriptors(m));
      [].slice.call(arguments, 1).forEach(function (more) { Object.keys(more).forEach(function (k) { Object.defineProperty(o, k, { value: more[k], writable: true, configurable: true, enumerable: true }); }); });
      return o;
    }
    function privLazy(e, name, make) {   // e[name] made at its first reading (or set), then a plain field
      var put = function (o, v) { Object.defineProperty(o, name, { value: v, writable: true, configurable: true, enumerable: true }); return v; };   // on the entry read (a copy that kept the getter, atlas-app.html keepCopy, gets its own)
      Object.defineProperty(e, name, { configurable: true, enumerable: true, get: function () { return put(this, make()); }, set: function (v) { put(this, v); } });
    }
    function privEntry(id, ext, c) {
      var u = function () { return privMake(id, ext, c); };
      var meta = tabMeta(id, c.meta), title = meta.title || id, cdm = ext === '.xml', fmt = cdm ? 'CellDesigner' : ext === '.sbgn' ? 'SBGN-ML' : ext === '.sbml' ? 'SBML' : 'GraphML';
      var e = { id: id, stem: id, title: title, topic: 'topic' in meta ? meta.topic : title, tab: '', page: '', group: meta.group || '', order: parseInt(meta.order, 10) || 0, kind: 'map', draft: false, tag: '',
        width: c.width, height: c.height, scale: 1, v: c.sha.slice(0, 8) + c.mdSha.slice(0, 8) + (c.click ? c.click.sha.slice(0, 6) : ''), src: c.sha, written: meta.written || '', colours: true, legend: cdm ? 'celldesigner' : 'sbgn',
        priv: true };
      privLazy(e, 'image', function () { return u().svg; });
      // the downloads' labels known at once (the list's formats read them, atlas-app.html formatOf), each file's
      // address made when it is first read (a download, a zip, a publish)
      var xs = c.extras || [], d = [{ label: fmt }].concat(xs.map(function (x) { return { label: privExtraLabel(x.name, x.b64) }; }));
      privLazy(d[0], 'url', function () { return u().text; });
      xs.forEach(function (x, i) { privLazy(d[i + 1], 'url', function () { return privExtraRow(u(), xs)[i].url; }); });
      if (meta.minerva) d.push({ label: 'MINERVA', url: meta.minerva });   // as build.py extra
      e.downloads = d;
      e.xv = (c.extras || []).map(function (x) { return x.sha; }).join();
      // scale 1 and colours: its picture is the editor's drawing with the role classes, as a reader's own map's (mineEntry)
      if (c.click) privLazy(e, 'annotation', function () { return u().click; });
      if (c.body) { privLazy(e, 'data', function () { return u().data; }); e.hasText = true; }
      if (meta.deleted) e.deleted = meta.deleted;
      if (meta.example === 'true') e.example = true;
      e.drawnText = function () { return c.text; };   // the text drawn, sha c.sha
      if (meta.public && (meta.published === 'live' || /^[0-9a-f]{40}$/.test(meta.published || ''))) { e.publicName = meta.public; e.publishedAt = meta.published; e.tag = 'public'; }   // on the website (tabGo): its public name, and live or the commit drawn for visitors
      var rowId = plRowMid(id);   // its short ID, kept through every move: its row's in places.tsv's newer form, else its page's
      if (rowId) e.mapId = rowId; else if (/^[0-9a-hjkmnp-tv-z]{6,}$/.test(meta['map-id'] || '')) e.mapId = meta['map-id'];
      if (sbOwnKind(c.text)) sbOwnEntry(e, function () { return c.text; }, filePath('maps', e.stem, ext));   // edited from the GraphML of its own text, saved into its file (sbgn.js)
      return e;
    }
    // the rest made at idle once the list is shown, the map shown's neighbours in the list first, in slices of about 40 ms,
    // so a few seconds after a reload every map is ready, as before (the arrow keys go from map to map at once)
    var privWarmT, privWarmQ;   // set in __run32
    function privWarmSoon() {
      clearTimeout(privWarmT); privWarmQ = [];
      privWarmT = setTimeout(function () { privWarmT = null; privIdle(privWarmStep, true); }, 1000);   // after the page is shown and quiet
    }
    function privIdle(f, first) { if (window.requestIdleCallback) requestIdleCallback(function () { f(first); }, { timeout: 2000 }); else setTimeout(function () { f(first); }, 50); }
    function privWarmStep(first) {
      var now = privNow;
      if (!now || !privShown) return;
      if (first) privWarmQ = privOrder(now);   // the map shown's neighbours first, hidden or not listed last
      // one map per step: a second one after a slow first held the page 100 to 160 ms (load-timeline.md)
      var c = null, id;
      while (privWarmQ.length && !c) { id = privWarmQ.shift(); c = now[id]; }
      if (c) { try { privExtraRow(privMake(id, c.ext, c), c.extras || []); } catch (x) { failed("own.js privWarmStep", x); } }
      if (privWarmQ.length) privIdle(privWarmStep, false);
    }
    // the listing of maps/ as ghJson gives it, [] where the data repository has no maps/ yet (a new one: GitHub answers
    // 404 for the folder while the repository itself answers), so its first map or folder can be made
    var mapsRepo;   // the repository known to answer
    function mapsNone(r) {
      if (r.status !== 404) return ghJson(r);
      var at = repo();
      if (mapsRepo === at) return [];
      return api('').then(function (q) { if (!q.ok) return ghJson(r); mapsRepo = at; return []; });
    }
    function privRead() {   // the data repository's maps into the list; the run under way given to a second caller
      if (!privOn()) return privOff(false);
      if (privRun) return privRun;
      var kept = privKept(), why = null;
      // whatever GitHub answers, the maps kept in this browser stay listed and the list's first line says why GitHub's list
      // is missing and when it comes back (core.js listFailSet); a token refused no longer lets the kept maps go (the
      // owner's ask, tests/github-tab-why.js); Disconnect still does (core.js)
      var list = api('/contents/maps?ref=main').then(function (r) {
        if (r.status === 401 || r.status === 403) { why = { kind: 'token' }; throw new Error('refused'); }   // a token GitHub no longer takes (expired, withdrawn)
        if (r.status === 429) { why = { kind: 'limit', at: (parseInt(r.headers.get('x-ratelimit-reset'), 10) * 1000) || 0 }; privLater(r); throw new Error('limit'); }   // GitHub's hourly allowance spent (core.js gh): read again at its reset
        if (r.status >= 500) { why = { kind: 'net' }; privLater(null); throw new Error('GitHub ' + r.status); }
        return mapsNone(r).catch(function (e) { if (!why) why = { kind: (e && e.status) >= 500 ? 'net' : 'access' }; throw e; });   // the data repository not found with this token
      }, function (e) { why = { kind: 'net' }; privLater(null); throw e; }).then(function (d) { return dirWhole('maps', d).then(function (y) { return y || d; }); });   // past 1,000 entries the git tree
      list.then(function () { listFailSet(null); try { localStorage.setItem('atlas-gh-read', String(Date.now())); } catch (e) { failed("own.js privRead", e); } }, function () { kept.then(function () { if (why) listFailSet(Object.assign({ kept: privShown }, why)); }); });
      // the branch click-data in one read, its tree: the click data's files and the pack of every file (privPack); none
      // before the first build that wrote it
      var clicks = api('/git/trees/click-data?recursive=1').then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; });
      // the maps kept in this browser shown at once, before GitHub's listing answers (it replaces them if anything changed),
      // so a reload has the owner's list in its place without waiting for GitHub; only drawings checked against their sha
      kept.then(function (k) {
        var ks = k && k.maps, ids = ks ? Object.keys(ks) : [];
        var ok = {}; ids.forEach(function (id) { if (ks[id].checked) ok[id] = ks[id]; });   // one not yet checked against its sha waits for GitHub; the others are listed at once
        if (privShown || !Object.keys(ok).length || !privOn()) return;
        privShow(ok, false, 0);
        if (why) listFailSet(Object.assign({}, why, { kept: true }));   // GitHub answered first: the line says the kept maps are shown
      });
      var pk = null, p = privRun = Promise.all([list, kept, clicks]).then(function (x) {
        var files = Array.isArray(x[0]) ? x[0] : [], had = (x[1] && x[1].maps) || {}, now = {}, md = {}, news = false, rank = { '.sbml': -1, '.graphml': 0, '.xml': 1, '.sbgn': 2 };   // a model first, so a drawing of its id wins (build.py drawn_beside)
        var cl = {}, pf = {};
        ((x[2] && x[2].tree) || []).forEach(function (f) { var m = /^(atlas-data|pack)\/([^/]+)$/.exec(f.path); if (m && f.type === 'blob') (m[1] === 'pack' ? pf : cl)[m[2]] = f.sha; });
        pk = privPk = privPack(pf);
        files.forEach(function (f) { if (/\.md$/.test(f.name)) md[f.name.slice(0, -3)] = f.sha; });
        var gsNews = ghGsRead(files.filter(function (f) { return f.type === 'file' && f.name === 'groups.json'; })[0]);   // the groups kept when empty
        var plNews = placesRead();   // places.tsv, at the data repository's top (beside maps/)
        // in the build's order (its GraphML maps, CellDesigner maps, then SBGN-ML maps), so of two files of one id the later
        // is taken, as the build writes its entry last; an SBML model first, so a drawing of its id is the map (build.py MAP_ENDINGS)
        var maps = files.filter(function (f) { return f.type === 'file' && /\.(graphml|xml|sbgn|sbml)$/.test(f.name) && !/-sbml\.xml$/.test(f.name); })
          .sort(function (a, b) { var x = a.name.match(/\.[^.]+$/)[0], y = b.name.match(/\.[^.]+$/)[0]; return rank[x] - rank[y] || (a.name < b.name ? -1 : 1); });
        var checks = [], got = {}, todo = maps.filter(function (f) {
          var ext = f.name.match(/\.[^.]+$/)[0], id = f.name.slice(0, -ext.length), c = had[id], mdSha = md[id] || '';
          f.ext = ext; f.id = f.stem = id; f.mdSha = mdSha;   // one kept without its page's text (body) is read again
          if (c && c.sha === f.sha && c.mdSha === mdSha && c.ext === ext && 'body' in c) { got[f.path] = c; return c.checked ? false : (checks.push(f), false); }
          return true;
        });
        var one = function (f) {
          return Promise.all([privText(f.path, f.sha), f.mdSha ? privText(filePath('maps', f.stem, '.md'), f.mdSha) : '']).then(function (t) {
            return privGive().then(function () { return drawText(t[0]); }).then(function (d) {   // the page given back before each drawing: a press waits one map at most
              news = true; got[f.path] = { ext: f.ext, sha: f.sha, mdSha: f.mdSha, text: t[0], svg: d.svg, width: d.width, height: d.height, meta: privMeta(t[1]), body: privBody(t[1]), checked: true };
              var o = had[f.id]; if (o && o.sha === f.sha && o.click) got[f.path].click = o.click;   // only its page changed: its click data still of this file
              if (privOn()) privKeepAdd(f.id, got[f.path]);   // kept at once, so a reload before the last map goes on from here
            });
          }).catch(function (e) {   // not read now (GitHub refused or not reached midway): the copy kept in this browser stays, never dropped for it
            var o = had[f.id];
            if (o && o.ext === f.ext && o.text) { got[f.path] = o; st.stale = true; return; }
            failed("own.js one", e);   // not a map this viewer can draw, and none kept: left out, as the build leaves out what it cannot draw
          });
        };
        var lane = function () { var f = todo.shift(); return f ? one(f).then(lane) : null; };   // four reads at a time
        var st = { missing: 0, news: false }, click = function (id) { return privClick(now[id], id, cl, st); };
        // a drawing kept before its text was checked against its sha (kept by a build of the viewer that read the file by
        // its path, which GitHub may answer with the text before a save for a while after it): drawn again when they differ
        var check = Promise.all(checks.map(function (f) {
          var c = got[f.path];
          return blobSha(c.text).then(function (s) { if (s === c.sha) { got[f.path] = Object.assign({}, c, { checked: true }); news = true; } else { delete got[f.path]; todo.push(f); } });
        }));
        // the files missing in this browser: many (a first opening), they come in the pack's few parts; a few, one by one
        var bulk = function () {
          var want = [];
          todo.forEach(function (f) { want.push(f.sha); if (f.mdSha) want.push(f.mdSha); });
          maps.forEach(function (f) { var s = cl[f.id + '.' + f.sha + '.json'], o = had[f.id]; if (s && !(o && o.click && o.click.sha === s)) want.push(s); });
          return pk.fill(want, true);
        };
        return check.then(bulk).then(function () { return Promise.all([lane(), lane(), lane(), lane()]); }).then(function () {
          maps.forEach(function (f) { if (got[f.path]) now[f.id] = got[f.path]; });
          return Promise.all(Object.keys(now).map(click).concat([privExtras(files, now, st)]));
        }).then(function () {
          if (!privOn()) return privOff(false);   // disconnected meanwhile
          return Promise.all([gsNews, plNews]).then(function (ch) { var gsChanged = ch[0] || ch[1];
            plStartSet(files);
            var was = privSig;
            privShow(now, news || st.news || Object.keys(had).length !== Object.keys(now).length, st.missing);
            if (gsChanged && privSig === was) V.refreshMine();   // only the groups changed: the list drawn again for them
            privRedraw();   // the drawings of other renderer code drawn again behind the list, map by map
          });
        });
      });
      p.catch(function (e) { failed("own.js privRead", e); }).then(function () { if (privRun === p) privRun = null; if (privPk === pk) privPk = null; });
      return p.catch(function (e) { failed("own.js privRead", e); });   // the listing refused or not reached: the list as it was
    }
    // a kept drawing made by other renderer code (an earlier release of the viewer) drawn again from its kept text, so the
    // list and edit mode show the renderer as it is now: one map per idle step, the map shown first, then by distance
    // from it in the list, the old picture shown meanwhile, each kept as soon as it is drawn. All 286 in one chain of
    // promise steps were one task of 17 to 45 s that held every press (notes/offline-first/investigate-presses.md)
    var privRedrawN, privInputAt;   // set in __run32: the run under way (a later run or privOff ends it); the last press, key or wheel
    var PRIV_HOLD;   // set in __run32 (3 s): the redraw held this long after the person's last press, key or wheel: what they started comes first (opening edit mode passes behind many steps)
    // the page given back before a drawing of the lanes: a plain new task (scheduler.yield's go ahead of other tasks, so
    // the steps of opening edit mode still waited for the last map); never held after a press, as edit mode in a browser
    // still on its first reading waits for the reading's end (privShow, then editMap)
    function privHeld() { var w = privInputAt + PRIV_HOLD - Date.now(); return w > 0 ? new Promise(function (r) { setTimeout(r, w); }).then(privHeld) : null; }
    function privGive() { return new Promise(function (r) { setTimeout(r, 0); }); }
    // a step in an idle period, or at the latest after twice the last map's drawing (50 ms at least), so the redraw takes
    // at most about a third of the processor: edit mode gives no idle period though the processor is idle (measured), and
    // with a fixed 1 s wait the steps ran between the many small steps of opening edit mode (at CPU 4x edit came at 66 s)
    function privIdleP(gap) {
      return new Promise(function (r) {
        var t = Math.max(50, gap || 0);
        if (window.requestIdleCallback) requestIdleCallback(function () { r(); }, { timeout: t }); else setTimeout(r, t);
      });
    }
    function privOrder(now) {   // the ids of now, the map shown first, then by distance from it in the list, the rest last
      var l = (V.maps || []).filter(function (m) { return m.priv && now[m.id]; }).map(function (m) { return m.id; }), cur = V.current ? l.indexOf(V.current.id) : -1;
      Object.keys(now).forEach(function (id) { if (l.indexOf(id) < 0) l.push(id); });
      return l.map(function (id, i) { return [cur < 0 ? i : Math.abs(i - cur), i, id]; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).map(function (x) { return x[2]; });
    }
    function privRedraw() {
      var n = ++privRedrawN, now = privNow;
      if (!now) return;
      var q = privOrder(now), last = 0;
      var step = function () {
        if (n !== privRedrawN || privNow !== now || !privOn()) return null;
        var id = q.shift(); if (!id) return null;
        var c = now[id];
        if (!c || !c.text || !c.svg || c.savedHere) return step();
        return drawnStale(c.text, c.svg).then(function (old) {
          if (!old) return step();
          return Promise.resolve(privHeld()).then(function () { return privIdleP(last * 2); }).then(function () {
            if (Date.now() - privInputAt < PRIV_HOLD) { q.unshift(id); return privHeld(); }   // a press came while it waited: this map again after the hold
            if (n !== privRedrawN || now[id] !== c) return null;
            var t0 = Date.now();
            return drawText(c.text).then(function (d) {
              last = Date.now() - t0;
              if (now[id] !== c) return;
              c.svg = d.svg; c.width = d.width; c.height = d.height;   // in place: the list's entry makes its picture from it when first shown
              privKeepAdd(id, c);
            }, function (e) { failed("own.js privRedraw", e); });
          }).then(step);
        });
      };
      return Promise.resolve(step()).catch(function (e) { failed("own.js privRedraw", e); });
    }
    // The first opening in bulk, later changes one file at a time: the site's build writes every file the
    // owner's maps need into the branch click-data's pack/ (build.py pack: part-NN.json {t: {sha: text}, b: {sha:
    // base64}} and index.json {parts: {name: [shas]}}), keyed by git blob sha. fill(shas): when PACK_MIN or more of them
    // are missing, the index is read and each part that holds PACK_MIN of them (or half its files) by its blob sha, in
    // one read each; take(sha) gives a file from them (a text checked against its sha), or null, and the file is then
    // read by itself, as is every file when fewer are missing (a reload, a save, a map changed upstream)
    var PACK_MIN, privPk;   // set in __run32
    function privPack(files) {
      var got = {}, index = null, read = {};
      var blob = function (sha) { return api('/git/blobs/' + sha, { headers: { Accept: 'application/vnd.github.raw' } }).then(function (r) { if (!r.ok) throw r.status; return r.text(); }).then(JSON.parse); };
      function fill(shas, glyphs) {   // glyphs: with the pictures of maps/glyphs/ (index.json's glyphs), which the maps drawn show
        var need = shas.filter(function (s) { return s && !(s in got); });
        if (need.length < PACK_MIN || !files['index.json']) return Promise.resolve();
        index = index || blob(files['index.json']).catch(function (e) { failed("own.js privPack", e); return { parts: {} }; });
        return index.then(function (ix) {
          if (glyphs) need = need.concat((ix.glyphs || []).filter(function (s) { return !(s in got); }));
          var set = {}; need.forEach(function (s) { set[s] = 1; });
          var parts = Object.keys(ix.parts || {}).filter(function (n) {
            var l = ix.parts[n] || [], c = l.filter(function (s) { return set[s]; }).length;
            return files[n] && !read[n] && c > 0 && (c >= PACK_MIN || c * 2 >= l.length);
          });
          return parts.reduce(function (q, n) {   // one part at a time, so a large one is held once
            read[n] = 1;
            return q.then(function () { return blob(files[n]); }).then(function (d) {
              Object.keys(d.t || {}).forEach(function (s) { if (set[s]) got[s] = { t: d.t[s] }; });
              Object.keys(d.b || {}).forEach(function (s) { if (set[s]) got[s] = { b: d.b[s] }; });
            }, function (e) { failed("own.js privPack", e); });
          }, Promise.resolve());
        });
      }
      function take(sha, b64) {   // b64: the file's bytes as base64 (an extra), else its text
        var g = got[sha];
        if (!g) return null;   // kept for the run: files of the same bytes (the same sha) in several maps
        if (b64) return Promise.resolve(g.b !== undefined ? g.b : bytes64(new TextEncoder().encode(g.t)));
        if (g.b !== undefined) return Promise.resolve(new TextDecoder().decode(b64Bytes(g.b)));
        return blobSha(g.t).then(function (s) { return s === sha ? g.t : null; });
      }
      return { fill: fill, take: take };
    }
    // a file of the data repository as of its blob sha in the listing just read: read by its path, the text checked
    // against the sha, and read by the sha itself when GitHub answered the path with another version (after a save, its
    // API may give the text before it for a while, which was then kept for good under the new sha: the PDH map's
    // drawing of before four saves shown in view mode)
    function privText(path, sha) {
      var k = privPk && privPk.take(sha);
      if (k) return k.then(function (t) { return t === null ? privTextRead(path, sha) : t; });
      return privTextRead(path, sha);
    }
    function privTextRead(path, sha) {
      return privRaw(path).then(function (t) {
        return blobSha(t).then(function (s) {
          if (s === sha) return t;
          return api('/git/blobs/' + sha).then(ghJson).then(function (d) { return new TextDecoder().decode(Uint8Array.from(atob((d.content || '').replace(/\s/g, '')), function (x) { return x.charCodeAt(0); })); });
        });
      });
    }
    function privRaw(path, ref) { return api('/contents/' + path.split('/').map(encodeURIComponent).join('/') + '?ref=' + (ref || 'main'), { headers: { Accept: 'application/vnd.github.raw' } }).then(function (r) { if (!r.ok) throw r.status; return r.text(); }); }
    function privClick(c, id, cl, st) {   // a map's click data: the file of its very version (cl: the branch's files by name), read when not kept already
      var name = id + '.' + c.sha + '.json', s = cl[name];
      if (!s && c.ext === '.sbml') return null;   // the build draws no SBML map, so none ever comes: not waited for
      if (!s) { st.missing++; if (c.click) { delete c.click; st.news = true; } return null; }
      if (c.click && c.click.sha === s) return null;
      var k = privPk && privPk.take(s);
      return (k ? k.then(function (t) { return t === null ? privRaw(filePath('atlas-data', name), 'click-data') : t; }) : privRaw(filePath('atlas-data', name), 'click-data')).then(function (t) { JSON.parse(t); c.click = { sha: s, text: t }; st.news = true; }).catch(function () { st.missing++; });
    }
    // the maps read (now) into the list, kept in this browser when changed; missing: maps whose click data the build
    // still writes, its branch read again every 30 s for 15 minutes after the last write (privClicks)
    function privShow(now, changed, missing) {
      privNow = now;
      if (changed) privKeep(now);
      Object.keys(privURLs).forEach(function (id) { if (!now[id]) { privLetGo(privURLs[id]); delete privURLs[id]; } });
      var list = privEntries(now), sig = privSigOf(list);
      clearTimeout(privPollT); privPollT = null;
      if (missing && Date.now() - privSince < 900000) privPollT = setTimeout(privPoll, 30000);   // the build of a save still writing it
      if (missing) privBuild();
      if (privShown && sig === privSig) return;   // nothing new: the list left as it is
      privShown = true; privSig = sig;
      V.setPrivate(list);
      privWarmSoon();
    }
    function privEntries(now) { return Object.keys(now).map(function (id) { return privEntry(id, now[id].ext, now[id]); }); }
    function privSigOf(list) { return list.map(function (e) { return [e.id, e.v, e.xv || '', e.publicName || '', e.publishedAt || ''].join(' '); }).join('\n'); }
    // a map's extra downloads (maps/extra/<id>/<file>, build.py extra and its ENDINGS): the folder's tree read once, a file
    // read by its blob sha only when not kept already (c.extras: [{ name, sha, b64 }], kept in this browser with the drawing)
    function privExtraLabel(name, b64) {   // build.py ENDINGS; SBML-qual a Boolean model, never a conversion of the map (build.py QUAL)
      var ends = [['-sbml.xml', 'SBML'], ['.xml', 'CellDesigner'], ['.graphml', 'GraphML'], ['.sbgn', 'SBGN-ML'], ['.png', 'PNG'], ['.csv', 'Annotation']];
      var n = name.toLowerCase(), l = ends.filter(function (x) { return n.slice(-x[0].length) === x[0]; })[0];
      return !l ? null : l[1] === 'SBML' && b64 && /sbml\/level3\/version\d+\/qual\//.test(atob(b64.slice(0, 5332))) ? 'Boolean model' : l[1];
    }
    function privExtras(files, now, st) {
      var ids = Object.keys(now), drop = function () { ids.forEach(function (id) { if (now[id].extras) { now[id] = Object.assign({}, now[id]); delete now[id].extras; st.news = true; } }); };
      if (!files.some(function (f) { return f.type === 'dir' && f.name === 'extra'; })) return drop();
      return api('/git/trees/main:maps/extra?recursive=1').then(function (r) { return r.ok ? r.json() : null; }).then(function (t) {
        if (!t || !Array.isArray(t.tree)) return;   // not read: the downloads as kept
        var by = {}, once = {};   // once: a file several maps carry (the same sha) read once
        ids.forEach(function (id) { (now[id].extras || []).forEach(function (y) { if (y.b64 && !once[y.sha]) once[y.sha] = Promise.resolve(y.b64); }); });
        t.tree.forEach(function (x) { var p = x.path.split('/'); if (x.type === 'blob' && p.length === 2 && privExtraLabel(p[1])) (by[p[0]] = by[p[0]] || []).push({ name: p[1], sha: x.sha }); });
        var pk = privPk, want = {};   // the extras not kept: many, from the pack's parts (privPack)
        ids.forEach(function (id) { (by[id] || []).forEach(function (x) { if (!once[x.sha]) want[x.sha] = 1; }); });
        return (pk ? pk.fill(Object.keys(want)) : Promise.resolve()).then(function () { return Promise.all(ids.map(function (id) {
          var want = (by[id] || []).sort(function (a, b) { return a.name < b.name ? -1 : 1; }), was = now[id].extras || [];
          if (want.map(function (x) { return x.name + x.sha; }).join() === was.map(function (x) { return x.name + x.sha; }).join()) return null;
          return Promise.all(want.map(function (x) {
            var k = was.filter(function (y) { return y.sha === x.sha; })[0];
            if (k) return k;
            var one = function () { return api('/git/blobs/' + x.sha).then(ghJson).then(function (d) { return (d.content || '').replace(/\s/g, ''); }); }, kb = pk && pk.take(x.sha, true);
            var b = once[x.sha] || (once[x.sha] = kb ? kb.then(function (v) { return v === null ? one() : v; }) : one());
            b.catch(function () { if (once[x.sha] === b) delete once[x.sha]; });
            return b.then(function (b64) { return { name: x.name, sha: x.sha, b64: b64 }; });
          })).then(function (l) { now[id] = Object.assign({}, now[id], { extras: l }); if (!l.length) delete now[id].extras; st.news = true; }, function (e) { failed("own.js privExtras", e); });   // one not read: the map's downloads as before
        })); });
      }).catch(function (e) { failed("own.js privExtras", e); });
    }
    // base64 to bytes in a plain loop: Uint8Array.from with a callback per byte took 3.6 s on 79 MB of extras, every load
    function b64Bytes(b64) { var t = atob(b64), n = t.length, a = new Uint8Array(n); for (var i = 0; i < n; i++) a[i] = t.charCodeAt(i); return a; }
    function privExtraRow(u, l) {   // the downloads of a map's extras, blobs named by their files (as the build's downloads/)
      var key = l.map(function (x) { return x.sha; }).join();
      if (u.xk !== key) {
        if (u.xRaw) { privLetGo({ raw: u.xRaw }); u.raw = u.raw.filter(function (x) { return u.xRaw.indexOf(x) < 0; }); }
        u.xk = key; u.xRaw = []; u.xRow = l.map(function (x) {
          var b = URL.createObjectURL(new Blob([b64Bytes(x.b64)]));
          u.xRaw.push(b); u.raw.push(b);
          return { label: privExtraLabel(x.name, x.b64), url: b + '#/' + x.name };
        });
      }
      return u.xRow;
    }
    function privRows() {   // the rows made again from the maps as read (a move between the tabs under way), nothing read
      if (!privShown || !privNow) return V.refreshMine();
      var list = privEntries(privNow); privSig = privSigOf(list);
      V.setPrivate(list);
    }
    function privBuild() {   // the site's build started for click data no build is writing (above)
      if (V.oneRepo || privBuilding || !privOn() || Date.now() - privWrote < 900000) return;
      var last = 0;
      try { last = +localStorage.getItem(BUILD_KEY) || 0; } catch (e) { failed("own.js privBuild", e); }
      if (Date.now() - last < 1200000) return;
      privBuilding = true;
      gh(siteRepo() + '/actions/workflows/build.yml/runs?per_page=5').then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
        if (!d || !privOn() || (d.workflow_runs || []).some(function (x) { return x.status !== 'completed'; })) return;   // not known, or a build already on its way
        try { localStorage.setItem(BUILD_KEY, String(Date.now())); } catch (e) { failed("own.js privBuild", e); }
        return gh(siteRepo() + '/actions/workflows/build.yml/dispatches', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ref: 'main' }) }).then(function (q) {
          if (!q.ok) return;
          privSince = Date.now();   // its click data looked for every 30 s for the next 15 minutes
          if (!privPollT) privPollT = setTimeout(privPoll, 30000);
        });
      }).catch(function (e) { failed("own.js privBuild", e); }).then(function () { privBuilding = false; });
    }
    function privPoll() {   // the 30 s wait for click data over: read now if the tab is seen, else once it is seen again
      privPollT = null;
      if (!document.hidden) return privClicks();
      document.addEventListener('visibilitychange', function back() {
        if (document.hidden) return;
        document.removeEventListener('visibilitychange', back);
        if (!privPollT && Date.now() - privSince < 900000) privClicks();
      });
    }
    // the branch's tree, the same read as privRead's, so the ETag of the load's answer asks "changed since?" and an unchanged
    // branch answers 304, not counted against the allowance
    function privClicks() {   // the click data alone read again: the branch's tree, then only the files come since
      if (!privOn()) return privOff(false);
      if (privRun || !privNow) return privRead();
      var now = privNow, st = { missing: 0, news: false };
      return api('/git/trees/click-data?recursive=1').then(function (r) { return r.ok ? r.json() : {}; }).then(function (d) {
        var cl = {}; ((d && d.tree) || []).forEach(function (f) { var m = /^atlas-data\/([^/]+)$/.exec(f.path); if (m && f.type === 'blob') cl[m[1]] = f.sha; });
        return Promise.all(Object.keys(now).map(function (id) { return privClick(now[id], id, cl, st); }));
      }).then(function () { if (privNow === now && privOn()) privShow(now, st.news, st.missing); }, function () {
        if (privNow === now && Date.now() - privSince < 900000) privPollT = setTimeout(privPoll, 30000);   // not reached: tried again
      });
    }
    // a map's file saved by the editor (core.js sendOne): its row follows from what the save knows, the file's new blob
    // sha, its text and the editor's drawing of it, with no listing read and nothing drawn again; drawn null (the map not
    // the one open, or changed since) or a map not in the list: the whole list read again (privSoon). Its click data is
    // the new version's, written by the build the save started (privClicks)
    function privSaved(path, sha, text, drawn) {
      var lv = /^maps\/([^/]+)\.(graphml|xml|sbgn|sbml)$/.exec(path);
      if (lv && V.liveOnSave && V.liveOnSave(lv[1])) goLive(V.byId[lv[1]]);   // edited as a website row: public as saved from now on
      var m = /^maps\/([^/]+)(\.(graphml|xml|sbgn|sbml))$/.exec(path), c0 = m && privShown && privNow && privNow[m[1]];
      privSince = privWrote = Date.now();
      if (!c0 || c0.ext !== m[2] || !drawn || privRun) return privSoon();
      var now = Object.assign({}, privNow), c = now[m[1]] = Object.assign({}, c0, { sha: sha, text: text, svg: drawn.svg, width: drawn.width, height: drawn.height, savedHere: true });
      delete c.click;
      privShow(now, true, 1);
    }
    function privLetGo(u) { setTimeout(function () { u.raw.forEach(function (x) { URL.revokeObjectURL(x); }); }, 60000); }   // an old version's blobs, once the list and the map shown have the new ones
    function privOff(drop) {   // the private maps out of the list; drop: their drawings kept in this browser too (the token gone)
      clearTimeout(privPollT); privPollT = null; privSig = ''; privNow = null; privRedrawN++;
      clearTimeout(privWarmT); privWarmT = null; privWarmQ = [];
      if (privShown) { privShown = false; V.setPrivate([]); }
      Object.keys(privURLs).forEach(function (id) { privLetGo(privURLs[id]); delete privURLs[id]; });
      if (drop && !V.publishAll) { privKeepSig = {}; privKeepQ = privKeepQ.then(function () { return V.draftDo('readwrite', function (st) { st.delete(keysFrom(PRIV_KEY + ':')); st.delete(keysFrom(PRIV_X)); return st.delete(PRIV_KEY); }, 'folder'); }).catch(function (e) { failed("own.js privOff", e); }); ghGsDrop(); placesDrop(); }
    }
    // the owner's maps kept in this browser ({ maps: { id: entry } }, null: none): the ids, then each map's record and its
    // extras' bytes in the same reading; a map or an extra not found is read from GitHub again (privRead, privExtras).
    // A browser that kept them in one record (before) gives that record; the next write replaces it
    function privKept() {
      return V.draftDo('readonly', function (st) {
        var head = st.get(PRIV_KEY), recs = {}, xs = {};
        head.onsuccess = function () {
          var k = head.result;
          if (!k || k.maps || !Array.isArray(k.ids)) return;
          k.ids.forEach(function (id) {
            var q = st.get(PRIV_KEY + ':' + id);
            q.onsuccess = function () {
              var c = recs[id] = q.result || null;
              (c && c.extras || []).forEach(function (x) { if (x.sha in xs) return; xs[x.sha] = null; var g = st.get(PRIV_X + x.sha); g.onsuccess = function () { xs[x.sha] = typeof g.result === 'string' ? g.result : null; }; });
            };
          });
        };
        return { get result() {
          var k = head.result;
          if (!k) return null;
          if (k.maps) return k;
          var maps = {};
          Object.keys(recs).forEach(function (id) {
            var c = recs[id]; if (!c) return;
            if (c.extras) { var l = c.extras.filter(function (x) { return xs[x.sha]; }).map(function (x) { return { name: x.name, sha: x.sha, b64: xs[x.sha] }; }); c = Object.assign({}, c); if (l.length) c.extras = l; else delete c.extras; }
            maps[id] = c; privKeepSig[id] = privKeepOne(c);
          });
          return { maps: maps };
        } };
      }, 'folder').catch(function () { return null; });
    }
    function keysFrom(a) { return window.IDBKeyRange.bound(a, a + '\uffff'); }   // the keys of the folder store that start with a
    function privKeepOne(c) {   // what a map's record holds, to write it only when that changed
      // the drawing's stamp too (data-drawn, the renderer code that drew it): a redraw after a renderer release most often
      // changes the stamp alone, and was then never kept, so every reload drew the same maps again
      var dr = c.svg ? / data-drawn="([^"]*)"/.exec(c.svg.slice(0, 400)) : null;
      return [c.ext, c.sha, c.mdSha, c.checked ? 1 : 0, 'body' in c ? c.body.length : -1, c.click ? c.click.sha : '', (c.extras || []).map(function (x) { return x.name + x.sha; }).join(), c.svg ? c.svg.length : 0, dr ? dr[1] : '', c.width, c.height].join('|');
    }
    function privKeepPut(st, c, id) {   // a map's record and its extras' bytes, in a write of the folder store
      var rec = Object.assign({}, c);
      if (c.extras) rec.extras = c.extras.map(function (x) { return { name: x.name, sha: x.sha }; });
      (c.extras || []).forEach(function (x) { if (x.b64) st.put(x.b64, PRIV_X + x.sha); });
      return st.put(rec, PRIV_KEY + ':' + id);
    }
    function privKeepAdd(id, c) {   // one map kept as soon as it is drawn (privRedraw, privRead's lanes), with the ids kept so far
      if (c.savedHere) return privKeepQ;
      var sig = privKeepOne(c);
      if (privKeepSig[id] === sig) return privKeepQ;
      privKeepQ = privKeepQ.then(function () {
        if (!privOn()) return null;
        return V.draftDo('readwrite', function (st) {
          privKeepSig[id] = sig;
          st.put({ id: PRIV_KEY, ids: Object.keys(privKeepSig) }, PRIV_KEY);
          return privKeepPut(st, c, id);
        }, 'folder').catch(function () { delete privKeepSig[id]; });
      }).catch(function (e) { failed("own.js privKeepAdd", e); });
      return privKeepQ;
    }
    function privKeep(now) {   // the maps read into this browser: the changed records one by one (each its own value), then the ids, then the rest deleted
      var ids = Object.keys(now), snap = {};
      ids.forEach(function (id) { snap[id] = now[id]; });
      privKeepQ = privKeepQ.then(function () {
        // a version known only from this page's save is not kept: GitHub's listing may name the one before for a while, and
        // a reload would show the kept one, then the listed one over the map being edited; the listing's version is kept
        // once it names the save (privRead)
        var todo = ids.filter(function (id) { return !snap[id].savedHere && privKeepSig[id] !== privKeepOne(snap[id]); }), xsNow = {};
        ids.forEach(function (id) { (snap[id].extras || []).forEach(function (x) { xsNow[x.sha] = 1; }); });
        var one = function () {
          var id = todo.shift(); if (!id) return null;
          var c = snap[id], sig = privKeepOne(c);
          return V.draftDo('readwrite', function (st) { return privKeepPut(st, c, id); }, 'folder').then(function () { privKeepSig[id] = sig; }, function () { delete privKeepSig[id]; }).then(one);
        };
        return Promise.resolve(one()).then(function () {
          return V.draftDo('readwrite', function (st) {
            st.put({ id: PRIV_KEY, ids: ids.filter(function (id) { return id in privKeepSig; }) }, PRIV_KEY);
            var ks = st.getAllKeys(keysFrom(PRIV_KEY + ':')), xk = st.getAllKeys(keysFrom(PRIV_X));
            ks.onsuccess = function () { ks.result.forEach(function (k) { var id = k.slice(PRIV_KEY.length + 1); if (!(id in snap)) { st.delete(k); delete privKeepSig[id]; } }); };
            xk.onsuccess = function () { xk.result.forEach(function (k) { if (!xsNow[k.slice(PRIV_X.length)]) st.delete(k); }); };
            return ks;
          }, 'folder');
        });
      }).catch(function (e) { failed("own.js privKeep", e); });
      return privKeepQ;
    }
    function privLater(r) {   // the maps read again a few seconds after GitHub's allowance comes back (x-ratelimit-reset); r null: GitHub not reached, in a minute
      var at = r ? parseInt(r.headers.get('x-ratelimit-reset'), 10) * 1000 : 0, wait = at > Date.now() ? at - Date.now() + 5000 : 60000;
      clearTimeout(privLimitT);
      privLimitT = setTimeout(function () { privLimitT = null; if (privOn()) privRead(); }, Math.min(wait, 3700000));
    }
    function placesDrop() { plc = null; plcTag = null; try { localStorage.removeItem(PLC_KEY); } catch (e) { failed("own.js placesDrop", e); } }   // places.tsv's copy in this browser (the private folders' names, map IDs and titles) let go with the token
    var own;
    function __run29() {   // run at start, in order (__start)
    window.addEventListener('online', function () {   // the connection back: a listing that found GitHub unreached read now, not at its minute
      if (listFailKind() !== 'net' || !privOn()) return;
      clearTimeout(privLimitT); privLimitT = null; privRead();
    });
    window.addEventListener('pointerdown', function (e) {   // where the last press was: the list, else elsewhere (a menu keeps it as it was)
      var t = e.target.closest ? e.target : e.target.parentElement;
      if (t && t.closest('.m2-cx, #m2-ed-undo, #m2-ed-redo')) return;   // the Undo and Redo buttons follow the press before them
      listLast = !!(t && t.closest('#m2-list')) && !(V.grid.classList.contains('m2-editing') && t.closest('.m2-map')); if (listLast) listAt = performance.now();   // a map chosen while editing: the keys to that map's undo, until the list itself changes (listDid)
    }, true);
    window.addEventListener('keydown', function (e) {   // Cut, Copy, Paste of maps while the list has the keys (the last press in it)
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || !listKeys()) return;
      var k = V.letter(e);
      if (k !== 'x' && k !== 'c' && k !== 'v') return;
      if (naming || V.typing() || document.querySelector('.m2-cx')) return;
      var ts = window.getSelection && String(window.getSelection() || '');
      if (k !== 'v' && ts) return;   // text selected on the page: the browser's own copy
      var list = document.getElementById('m2-list'); if (!list || !list.offsetParent) return;
      if (k === 'v') { if (!clip || !pasteCan(pasteHere())) return; e.preventDefault(); e.stopImmediatePropagation(); pasteInto(pasteHere()); return; }
      var sel = V.picked(), ms = (sel.length ? sel : V.chosen ? [V.chosen.id] : []).map(function (id) { return V.byId[id]; }).filter(Boolean);
      var c = clipOf(ms, k === 'x'); if (!c) return;
      e.preventDefault(); e.stopImmediatePropagation(); clipSet(c);
    }, true);
    window.addEventListener('keydown', function (e) {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      var k = V.letter(e);
      if (k !== 'z' && k !== 'y') return;
      if (naming || V.typing()) return;   // a field's own undo
      if (!listGo(k === 'z' && !e.shiftKey)) return;   // the map's undo (core.js)
      e.preventDefault(); e.stopImmediatePropagation();
    }, true);
    // what the viewer asks of this part (the list's entries and groups, a map's record)
    own = {
      read: function () { return mineIn; },
      privFirst: function () { return privFirst; },
      here: groupsNow, groups: function () { return groupsHere; }, order: mineGroups, kept: ghKept, placed: placed, placesOn: placesOn, folderId: function (path) { return placesOn() && path ? placesFid(path) : null; }, folderPath: function (id) { if (!placesOn()) return null; var t = Places.tree(plc.rows, 'github'); return t.path[id] != null ? t.path[id] : null; }, webKept: webKept, webOn: webOn, webAt: webAt, webPlaced: webPlaced, webFolderId: function (path) { return webOn() && path ? placesFid(path, 'website') : null; }, webFolderPath: function (id) { if (!webOn()) return null; var t = webTree(); return t.path[id] != null ? t.path[id] : null; },   // kept: the GitHub tab's groups that stay when empty; order: every group the reader made, on the site or not, in their order
      withMine: withMine, addPaint: addPaint, newFolderItem: newFolderItem, ask: ask, isGroup: ownGroup, movable: movable, webOrder: webOrder, webOrderCan: webOrderCan, webGroupOrder: webGroupOrder, webGroupCan: webGroupCan, webMove: webMove, webMoveCan: webMoveCan, moveTo: function (id, g, before) { return moveU([id], g, before); }, moveMany: moveU, groupMove: groupMove, groupCan: groupCan, did: listDid, rename: renameGroup, canRenameGroup: canRenameGroup, renameMap: renameMap, canRename: canRename, webItems: webItems, newMap: function (g, f) { return listMade(function () { return newMap(g, f); }); }, shown: mineShown, listItems: listItems,
      rec: function (id) { return mine[id] || null; }, backToSite: backToSite, backable: backable, zipOne: zipOne, named: named, nameIn: nameIn, goLive: goLive, isLive: isLive, tabHeld: tabHeld, tabDrop: tabDrop, tabOffs: tabOffs, naming: function () { return !!naming; }, isTop: isTop, cloud: cloudOn, waitLine: listLine, listFailKind: listFailKind,
      tool: { kind: function (id) { return fmtOf(V.byId[id] || {}); }, name: function (id) { var m = V.byId[id]; return m ? mapName(m) : ''; }, text: function (id) { var m = V.byId[id]; return m ? textNow(m) : Promise.reject(new Error('the map is no longer in the list')); }, add: fromTool }   // what a tool's run is handed (tools.js)
    };
    mineIn.then(upAll).then(binMigrate);
    mineIn.then(function () { projRecs(); });   // the projects from zips, for the list's top level mark
    }   // connected: the reader's maps kept in this browser go to GitHub

    export function __start() { __run1(); __run2(); __run3(); __run4(); __run5(); __run6(); __run7(); __run8(); __run9(); __run10(); __run11(); __run12(); __run13(); __run14(); __run15(); __run16(); __run17(); __run18(); __run19(); __run20(); __run21(); __run22(); __run23(); __run24(); __run25(); __run26(); __run27(); __run28(); __run29(); __run30(); __run31(); __run32(); __run33(); __run34(); __run35(); __run36(); }   // the part's statements, in their order
    export { rid, fromAdopt, diskDir, diskSync, groupMade, origAll, origKeep, privOff, privRead, privSaved, privSoon, opsDrain, opsIds, moveOut, toMove, draftDrop, draftPut, folder, folderFile, folderForget, folderNow, folderSet, keepBeside, keepOther, keptNow, listGo, mine, mineAdd, mineIn, mineMatch, minePut, openZipFolder, origGh, origPut, own, savedMine, toGh, upAll, upRun };
