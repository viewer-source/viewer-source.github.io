import { formatOfMap, formatOfText, formats, putMap, resetDrawing, resetMap, shared, takeMap, V, stemOf, filePath, RK } from './state.js';
import GE from '../../renderers/converter/graphml_edit.js';   // the GraphML engine: the map's GraphML read and written as text
import H from '../../renderers/layout/holding.js';   // what holds what: regrouping, growing a holder, the holder a box lies in
import { bx, keyShift, liveFit, liveLines, liveOff, posePort, poseSize, shift, sizeLive, sizeOff, unshift } from './live.js';
import { AF_KINDS, drawGraphml, imagesAsk, imagesIn, noNegative, ringKey, rings, shiftedAhead, viewGraphml } from './drawing.js';
import { beyond, glyphArcs, glyphPort, joinAt, joinGuides, joinSolve, nodeCentre } from './geometry.js';
import { sbpy } from './engines.js';
import { noteSays, cardPress, ddOpen, hybOn, joinDo, joinPack, joinPlan, link, linkDown, linkMove, linkPaint, linkUp, moveSays, origAll, palDown, palShow, palUp, propFmt, setSize, sizable, svDown, svMarks, tool } from './create.js';
import { help, helpBox } from './help.js';
import { annotateItem } from './annotate.js';
import { merge3 } from './merge.js';
import { findHidden, hiddenWords } from './hidden.js';
import { ask } from './say.js';
import { markOff, markOn, msgNow, msgSetup, noteSay, say, sayFolder, sayWait, settle as msgSettle, windowSay } from './msgs.js';
import { outboxAll, outboxDone, outboxFresh, outboxGet, outboxKeep, outboxLoad } from './outbox.js';
import { rid, fromAdopt, diskDir, diskSync, groupMade, draftDrop, draftPut, folder, folderFile, folderForget, folderNow, folderSet, keepBeside, keepOther, keptNow, listGo, mine, mineAdd, mineIn, mineMatch, minePut, moveOut, opsDrain, opsIds, toMove, openZipFolder, savedMine, toGh, upAll, upRun, privOff, privRead, privSaved, privSoon } from './own.js';

// a failure handled here noted where tests read it (self.__failures; release/empty-handlers.js)
function failed(where, e) { var l = self.__failures || (self.__failures = []); if (l.length < 500) l.push({ where: where, at: Date.now(), what: String(e && e.message ? (e.name || 'Error') + ': ' + e.message : e).slice(0, 300) }); }
    // ---------- the editor's shared core (editor/src/core.js) ----------
    // Moves only: nodes and bend points of a map, nudged in the map window. A CellDesigner map is edited as the GraphML
    // its part makes of it, so selection, dragging, guides, the grid, undo and saving are one code for both formats.
    // Nothing is drawn twice: a move changes only the numbers of that position in the file's text (everything else stays
    // byte for byte, so yEd or CellDesigner opens it as before), and the map's renderer draws it again. A map of the site
    // is saved by itself, as in Google Docs: a few seconds after the last move its source file is
    // committed to the site's data repository with a GitHub token kept in this browser only, and the site's build redraws it; a
    // file opened from the computer is saved back into it (Chrome, Edge), else as a download.
    // The viewer's own names (the zoom z, the pan tx and ty, the map shown current, its picture img, ...) are read and
    // written through V, the object the viewer hands the editor (the editor in its own files).

    var lastSvg, lastFor, Y, G, drawing;
    function __run1() {   // run at start, in order (__start)
    lastSvg = null, lastFor = null;   // the last drawing and the texts it was drawn from (keepAhead), kept with the save (the kept drawing itself is the viewer's)
    Y = 'http://www.yworks.com/xml/graphml', G = 'http://graphml.graphdrawing.org/xmlns';
    drawing = false;
    }           // the renderer busy with the last move
    // the one place the map's text is set (release/check.js refuses another): a whole action goes through commit(), a
    // gesture's steps before its one undo step and the history (undo, redo, a kept history) through this alone
    function setText(t) { shared.text = t; return t; }
    function src() { return shared.F.now(); }   // the map's own file, as saved (a turned process level, book/file-form.md): as it is now (an SBGN-ML map's with the moves written in)
    function srcEd() { return shared.F.nowEd ? shared.F.nowEd() : shared.F.now(); }   // the file as the editor draws it (turned processes turned): what its own reckoning reads
    var box, overlay, on, map, name, handle, unsaved, reSel, reGh, doc, geos, points, nodes2, edges2, docText, x0, y0, undo, drag, band, ticket, nudgeAt, timer, gN, gE, mv, keyGuides, keyRun, keyDue, keyNear;
    function __run2() {   // run at start, in order (__start)
    box = document.getElementById('m2-editwin');
    overlay = document.getElementById('m2-edit-layer');
    on = false, map = null;    // editing, and the map object shown while editing
    name = '', handle = null;
    unsaved = {};   // by map id: a site map left with moves not saved on GitHub { id, name, site, text }; its sha read from site when used
    // the selection kept over a reload of this tab, applied when editing of the same map starts again
    reSel = (function () {
      try {
        var nav = performance.getEntriesByType('navigation')[0], r = JSON.parse(sessionStorage.getItem('atlas-edit-sel') || 'null');
        sessionStorage.removeItem('atlas-edit-sel');
        return nav && nav.type === 'reload' && r && r.path === location.pathname ? r : null;
      } catch (e) { return null; }
    })();
    // GitHub's version of that map as last saved (path, sha, text), so editing starts again without waiting for GitHub;
    // recheck reads GitHub just after, as after any start with a token
    reGh = reSel && reSel.gh && reSel.gh.path && reSel.gh.sha && typeof reSel.gh.text === 'string' ? reSel.gh : null;
    doc = null, geos = [], points = [], nodes2 = [], edges2 = [];
    docText = null;            // the text doc was read from (kept by a move, which changes both alike): the renderer reuses doc then
    x0 = 0, y0 = 0;            // where the drawing's top left is in yEd units
    undo = [], drag = null, band = null, ticket = 0, nudgeAt = 0, timer = null;
    // moving the item itself while it is dragged (in an editor it is already there while it moves):
    // the editor's drawing is put in the page as SVG with each node and arc in a group of its own (gN, gE: by id), so a
    // drag shifts the groups at once; an arc with only one end or some bends moving is hidden and drawn as plain lines
    // following the pointer (live) until the renderer has drawn the map again
    gN = null, gE = null, mv = null;
    // a move by the arrow keys shown on the drawing at once, as a drag (not only when the key is let go,
    // the drawing waiting for the keys to stop): what the keys moved since the map was last drawn
    keyGuides = null, keyRun = null, keyDue = null;
    }   // keyRun: how far the keys moved the selection since what holds what was last settled; keyDue: that settling, waiting for the keys to stop
    function keyFlush() { clearTimeout(timer); if (keyDue) keyDue(); }   // a press or another selection: the keys' run settled now
    function boxesBefore(B0) { var o = {}; nodes2.forEach(function (n, k) { o[n.id] = B0(k); }); return o; }   // every node's box before a change, by id (the map is read again before it is used)
    // the part of a selected line last pressed (a bend point or an end), which the arrow keys move as a drag would (by hand
    // or by keys the same; not every bend point of the line at once):
    // { k: the arc, p: a bend point } or { k, port: { k, end, n } }; a line selected with no part pressed is not moved by
    // the keys, as a drag on the line itself does not move it
    var TOKEN_KEY, AUTOSAVE, site, saveTimer, saving, saveAgain, stuck, siteRef, GRID_KEY, STEP0, stepOk, gridSet;
    function __run3() {   // run at start, in order (__start)
    // saving to the site: the maps are in the site's data repository (<owner>/<owner>-data, private), the map's source
    // maps/<file>.graphml; after a write the site's build is started (its workflow in <owner>/<owner>.github.io)
    TOKEN_KEY = V.tokenKey, AUTOSAVE = 3000;   // the key is the viewer's (it ignores drafts while a token is in)
    site = null;               // { path, sha } of the map being edited, when it is a map of this site
    saveTimer = null, saving = null, saveAgain = false, stuck = false;
    // the click data: the site's boxes of the nodes are those of its own version; the boxes of the
    // nodes moved since follow them, so a click and the search find a molecule where it is drawn now
    siteRef = null;   // { boxes (per node, yEd units, as in the site's version), x0, y0 (its drawing's frame) }
    // the grid: two settings, kept in this browser: the grid shown or hidden (shown by default, it
    // also says the map is being edited), snapping to it on or off (on by default; guides come first). Grid size 16 by default, the lessons' grid
    // (a multiple of the layout skill's 8): node centres on 16 px, bend points on the line step (lineStep), every second
    // line drawn stronger. The demo's maps are mostly not on any grid: a snapped drag moves a node onto it.
    // Grid size (near the Grid and Snap switches; 16 by default, 4 or another step where wanted):
    // one setting for the grid drawn, the snapping of nodes, bend points (the line step) and
    // compartment edges, and the widths and heights a node resized by its handles takes (Alt or Ctrl held, any size); a
    // field under the switches, any whole number from 1 to 100 typed, its arrow opening 4, 8, 16, 32 and 64 (the
    // browser's datalist shows only the options starting with the value
    // typed, so 8 alone): a list of the page's own in the right-click menu's look, all of them always
    GRID_KEY = 'atlas-edit-grid';
    STEP0 = 16, stepOk = function (v) { return v >= 1 && v <= 100 ? Math.round(v) : STEP0; };
    gridSet = (function () { try { var g = JSON.parse(localStorage.getItem(GRID_KEY) || '{}'); return { shown: g.shown !== false, snap: g.snap !== false, step: stepOk(+g.step) }; } catch (e) { return { shown: true, snap: true, step: STEP0 }; } })();
    }
    // the shift out of negative places (drawing.js, cd_edit.place) in whole blocks of the grid: the smallest even number of
    // steps that is 16 or more (16 on 4 and 8), so a map on the grid stays on it, its stronger lines too
    function gridBlock() { var s = gridSet.step; return 2 * s * Math.ceil(8 / s); }
    // the line grid, never drawn: ports (offsets from a node's centre) and bend points step on it. Half of Grid size, halved
    // again while above 8 (so a shape keeps enough places on a coarse grid), the grid itself when odd; it divides Grid
    // size, so with node centres on the grid a port and the bend points of its line meet on one lattice
    function lineStep() { var s = gridSet.step; if (s % 2) return s; s /= 2; while (s > 8 && s % 2 === 0) s /= 2; return s; }
    function gridKeep() { try { localStorage.setItem(GRID_KEY, JSON.stringify(gridSet)); } catch (e) { failed("core.js gridKeep", e); } }
    function gridButtons() {
      box.querySelector('#m2-ed-grid').setAttribute('aria-pressed', String(gridSet.shown));   // the switches in the tools row
      box.querySelector('#m2-ed-snap').setAttribute('aria-pressed', String(gridSet.snap));
    }
    // the grid one screen pixel wide (2 px is too heavy; 1 CSS px is 2 on a
    // Retina screen, smeared over 3 where a line falls between pixels): drawn on a canvas behind the map at the screen's own
    // pixels, each line on a whole pixel; the tones 7 % and 13 % black
    var gridCv, betweenT;
    // between(true): editing left for another map with the Edit window open; the map window keeps the editing look (grid,
    // the website frame and its mark) until editing is on the next map, or that map has nothing to edit (5 s at most)
    function between(b) {
      clearTimeout(betweenT); betweenT = null;
      if (!b && !V.grid.classList.contains('m2-ed-between')) return;
      V.grid.classList.toggle('m2-ed-between', !!b);
      if (b) betweenT = setTimeout(function () { between(false); }, 5000);
      else if (on) gridPaint();
      else { paint(); buttons(); }   // the next map has nothing to edit (or 5 s passed): the Edit window's panel, held through the switch, hidden now
    }
    function __run4() {   // run at start, in order (__start)
    gridCv = null;
    window.m2Grid = function () { gridPaint(); };   // the theme switched into or out of the dark map window
    }
    function gridPaint() {   // behind the drawing: lines at multiples of the step in yEd units
      var show = on && V.current === map && gridSet.shown;
      if (!show && V.grid.classList.contains('m2-ed-between')) return;   // another map being opened for editing: the grid stays as it is until editing is on it
      if (!show) { if (gridCv) gridCv.style.display = 'none'; return; }
      if (!gridCv || gridCv.parentNode !== V.view) {
        gridCv = document.createElement('canvas'); gridCv.id = 'm2-ed-gridcv'; gridCv.setAttribute('aria-hidden', 'true');
        gridCv.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none';
        V.view.insertBefore(gridCv, V.view.firstChild);
      }
      gridCv.style.display = '';
      // the canvas exactly as many pixels as the screen gives it (a pixel more or less and the browser rescales it, every
      // line smeared over two pixels again); k: screen pixels per CSS pixel of the map window
      var R = gridCv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1, W = V.view.clientWidth, H = V.view.clientHeight;
      var cw = Math.round(R.width * dpr), ch = Math.round(R.height * dpr), k = cw / W;
      if (gridCv.width !== cw || gridCv.height !== ch) { gridCv.width = cw; gridCv.height = ch; }
      var c = gridCv.getContext('2d'); c.clearRect(0, 0, cw, ch); c.lineWidth = 1;
      var s = gridSet.step; while (s * V.z < 6) s *= 2;   // never denser than 6 px on screen
      var a = s * V.z, ox = V.tx - x0 * V.z, oy = V.ty - y0 * V.z;
      var dk = document.documentElement.getAttribute('data-theme') === 'dark-flat';   // the dark map window: light lines
      [[dk ? 'rgba(255,255,255,.09)' : 'rgba(0,0,0,.07)', 1], [dk ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.13)', 0]].forEach(function (t) {   // finer lines, then every second stronger
        c.strokeStyle = t[0]; c.beginPath();
        [[ox, W, cw, true], [oy, H, ch, false]].forEach(function (A) {
          var i = Math.ceil(-A[0] / a), v;
          for (; (v = A[0] + i * a) <= A[1]; i++) {
            if (((i % 2) + 2) % 2 !== t[1]) continue;
            var d = Math.round(v * k) + 0.5;
            if (A[3]) { c.moveTo(d, 0); c.lineTo(d, ch); } else { c.moveTo(0, d); c.lineTo(cw, d); }
          }
        });
        c.stroke();
      });
      (gridFix || []).forEach(function (f) { f(c, function (x, y) { return [(ox + x * V.z) * k, (oy + y * V.z) * k]; }, V.z * k); });   // a part's own grid on the same canvas (circles.js: a circle's rings, in light blue)
    }
    function toGrid(v, st) { return Math.round(v / st) * st - v; }   // the correction that puts v on the grid
    function baseOf(pub, fr) {
      var all = (pub.match(/<y:Geometry\s[^>]*>/g) || []).map(function (tag) {
        var a = function (n) { var m = tag.match(new RegExp('\\s' + n + '="([^"]*)"')); return m ? parseFloat(m[1]) : NaN; };
        return [a('x'), a('y'), a('width'), a('height')];
      });
      if (all.length !== geos.length) {   // nodes made since (the full editor): the boxes of the nodes the site has, by id
        var d = new DOMParser().parseFromString(pub, 'application/xml'), by = {};
        if (d.getElementsByTagName('parsererror').length) return null;
        Array.prototype.forEach.call(d.getElementsByTagNameNS(G, 'node'), function (n) {
          var r = realizerOf(n), g = r && r.getElementsByTagNameNS(Y, 'Geometry')[0];
          if (g) by[n.getAttribute('id')] = [num(g, 'x'), num(g, 'y'), num(g, 'width'), num(g, 'height')];
        });
        return { ids: nodes2.map(function (n) { return n.id; }), boxes: nodes2.map(function (n) { return by[n.id] || null; }), x0: fr.x0, y0: fr.y0 };
      }
      return { ids: nodes2.map(function (n) { return n.id; }), boxes: nodes2.map(function (n) { return all[n.ag]; }), x0: fr.x0, y0: fr.y0 };
    }
    // the frame of the picture against the file saved (kept with the edited drawing, the start of the next editing): a
    // CellDesigner drawing is in the file's places, which already hold a shift (out of negative places, or the canvas fit), so 0, 0; the
    // editor's own frame (x0, y0) is that shift less (else back in edit mode the map jumps by the shift)
    function picX0() { return shared.F.ownFrame ? 0 : x0; }   // the picture in the file's own frame (F.ownFrame), else shifted out of negative places
    function picY0() { return shared.F.ownFrame ? 0 : y0; }
    function nowRef() { return { ids: nodes2.map(function (n) { return n.id; }), boxes: nodes2.map(function (n, i) { return boxOf(i); }), x0: x0, y0: y0 }; }   // ids: nodes made since keep their own boxes apart
    function owner() { var h = location.hostname; return /\.github\.io$/.test(h) ? h.split('.')[0] : null; }
    // the data repository; on a site of one repository (repositories: one in _config.yml) the site repository itself, every
    // map public as saved
    function repo() { var o = owner(); return !o ? null : V.oneRepo ? siteRepo() : o + '/' + o + '-data'; }
    function repoWord() { return V.oneRepo ? 'repository' : 'data repository'; }   // in the texts that name where maps are saved
    function siteRepo() { var o = owner(); return o ? o + '/' + o + '.github.io' : null; }   // the site's own repository: the maps kept in published/ (a new site's examples)
    function token() { try { return localStorage.getItem(TOKEN_KEY) || ''; } catch (e) { return ''; } }
    // GitHub's hourly allowance (5,000 requests) is the token owner's, shared by every page and tool reading with their
    // tokens. Once GitHub says it is spent (403 or 429 with x-ratelimit-remaining 0, or a retry-after), no request is
    // sent until the time it gives (x-ratelimit-reset), in every tab of this site (atlas-gh-wait in this browser), and the
    // answer is a 429 made here: never a 403, which the callers take as a token refused (the private maps let go)
    function ghWait() { var t = 0; try { t = +localStorage.getItem('atlas-gh-wait') || 0; } catch (e) { failed("core.js ghWait", e); } return t > Date.now() ? t : 0; }
    function ghLimited(until) {
      var d = new Date(until), msg = 'GitHub\'s hourly allowance is spent; GitHub is asked again at ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      return new Response(JSON.stringify({ message: msg }), { status: 429, statusText: 'Rate limit', headers: { 'Content-Type': 'application/json', 'x-ratelimit-reset': String(Math.floor(until / 1000)) } });
    }
    // the wait said to the owner once per wait, in a window at the page's foot (the map stays in view): a read refused
    // shows the maps kept in this browser, never a blank map, and the owner's maps are read again at that time (own.js)
    function ghLimitSay(until) {
      if ((gh.said || 0) >= until) return;
      gh.said = until;
      var at = new Date(until).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setTimeout(function () { windowSay('GitHub\'s hourly allowance is spent. Your maps come back at ' + at + '.', null, null, true); }, 0);
    }
    // What is left of the hour: GitHub's x-ratelimit headers of every answer, and its free /rate_limit asked once a visit
    // (not counted against the allowance); said in the list's first line only under ALLOW_SAY left (allowText), and this
    // visit's reads by kind (counted, free: a 304, held: not sent in a wait) in the developer window's GitHub reads
    // (dev/looks.js), also window.m2GhReads() in the console
    var ALLOW_SAY, ghLeft, ghReads, ghAsked;
    function __run4b() {   // run at start, in order (__start)
    ALLOW_SAY = 1500; ghLeft = null; ghReads = {}; ghAsked = false;
    window.m2GhReads = function () { return { left: ghLeft && { remaining: ghLeft.remaining, limit: ghLeft.limit, reset: new Date(ghLeft.reset).toLocaleTimeString() }, reads: JSON.parse(JSON.stringify(ghReads)) }; };
    }
    function ghKind(full, opt) {
      var p = full.replace(/^[^/]+\/[^/?]+/, '').split('?')[0], m = opt && opt.method && opt.method !== 'GET' ? opt.method + ' ' : '';
      if (/^\/git\/(blobs|trees|commits|refs?)\b/.test(p)) return m + p.split('/').slice(0, 3).join('/');
      if (/^\/contents\//.test(p)) { var q = p.split('/'); return m + 'contents/' + (q.length > 3 ? q[2] + '/<file>' : '<file>'); }
      return m + (p.split('/').slice(0, 3).join('/') || 'repository');
    }
    function ghCount(k, how) { if (!ghReads) ghReads = {}; var c = ghReads[k] || (ghReads[k] = { counted: 0, free: 0, held: 0 }); c[how]++; }
    function ghLeftSet(rem, lim, reset) {
      if (!(rem >= 0) || !(lim > 0)) return;
      var was = ghLeft && ghLeft.remaining < ALLOW_SAY;
      ghLeft = { remaining: rem, limit: lim, reset: reset * 1000 };
      if ((rem < ALLOW_SAY) !== !!was || rem < ALLOW_SAY) waitShow();
    }
    function ghAsk() {   // GitHub's /rate_limit, once a visit: free
      if (ghAsked || !token()) return; ghAsked = true;
      fetch('https://api.github.com/rate_limit', { headers: { Authorization: 'Bearer ' + token(), Accept: 'application/vnd.github+json' }, cache: 'no-store' })
        .then(function (r) { return r.ok ? r.json() : null; }).then(function (d) { var c = d && d.resources && d.resources.core; if (c && !ghLeft) ghLeftSet(c.remaining, c.limit, c.reset); }, function (e) { failed("core.js ghAsk", e); });
    }
    function allowText() {   // "1,200 of 5,000 left, back at 14:01", under ALLOW_SAY left; silent above
      var l = ghLeft;
      if (!l || l.remaining >= ALLOW_SAY || !(l.reset > Date.now())) return '';
      var f = function (n) { return n.toLocaleString('en-US'); };
      return 'GitHub: ' + f(l.remaining) + ' of ' + f(l.limit) + ' left this hour, back at ' + new Date(l.reset).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + '.';
    }
    function gh(full, opt) {
      opt = opt || {};
      opt.headers = Object.assign({ Authorization: 'Bearer ' + token(), Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }, opt.headers || {});
      opt.cache = 'no-store';
      var w = ghWait(), read = !opt.method || opt.method === 'GET', kd = ghKind(full, opt);
      if (w) { ghCount(kd, 'held'); if (read) ghLimitSay(w); return Promise.resolve(ghLimited(w)); }
      ghAsk();   // after the wait: while the allowance is spent nothing at all is sent, /rate_limit included
      // a read asked again (a listing, a file by its path) asks "changed since?" with the ETag of its last answer: a 304
      // is not counted against the allowance and is answered here with the text kept from that answer (this page only;
      // a blob by its sha never changes, so it is not kept)
      var tags = gh.tags || (gh.tags = {}), key = !opt.method || opt.method === 'GET' ? full + ' ' + opt.headers.Accept : null, had = key && !/\/git\/blobs\//.test(full) ? tags[key] : null;
      if (had) opt.headers = Object.assign({}, opt.headers, { 'If-None-Match': had.etag });
      return fetch('https://api.github.com/repos/' + full, opt).then(function (r) {
        ghCount(kd, r.status === 304 ? 'free' : 'counted');
        ghLeftSet(parseInt(r.headers.get('x-ratelimit-remaining'), 10), parseInt(r.headers.get('x-ratelimit-limit'), 10), parseInt(r.headers.get('x-ratelimit-reset'), 10));
        if (r.status === 304 && had) return new Response(had.body, { status: 200, headers: { 'Content-Type': had.type, ETag: had.etag } });
        var tag = r.ok && key && !/\/git\/blobs\//.test(full) ? r.headers.get('etag') : null;
        if (tag && !(+r.headers.get('content-length') > 1e6)) r.clone().text().then(function (b) { if (b.length <= 1e6) tags[key] = { etag: tag, body: b, type: r.headers.get('content-type') || 'application/json' }; }, function (e) { failed("core.js gh", e); });
        if (r.status !== 403 && r.status !== 429) return r;
        var spent = r.headers.get('x-ratelimit-remaining') === '0', after = parseInt(r.headers.get('retry-after'), 10), reset = parseInt(r.headers.get('x-ratelimit-reset'), 10);
        if (!spent && !(after > 0)) return r;   // a refusal of its own (a token without the right), as GitHub gave it
        var until = spent && reset > 0 ? reset * 1000 : Date.now() + (after > 0 ? after : 60) * 1000;
        try { localStorage.setItem('atlas-gh-wait', String(until)); } catch (e) { failed("core.js gh", e); }
        if (read) ghLimitSay(until);
        return ghLimited(until);
      });
    }
    // the data repository, or for the files of a map kept in published/ the site repository, so such a map
    // opened from the list is edited and saved in place; a write that went through starts the site's build
    function api(path, opt) {
      var r = gh((/^\/contents\/published\//.test(path) ? siteRepo() : repo()) + path, opt), write = opt && opt.method && opt.method !== 'GET';
      if (write) r.then(function (q) { if (q.ok) { startBuild(); if (!opt.fileSave) privSoon(); } }, function (e) { failed("core.js api", e); });   // privSoon: a private map's entry follows the write (own.js); a map's file saved tells it itself (sendOne, privSaved)
      return r;
    }
    function siteApi(path, opt) {   // the site repository itself (published/, own.js), its build started as api's
      var r = gh(siteRepo() + path, opt);
      if (opt && opt.method && opt.method !== 'GET') r.then(function (q) { if (q.ok) startBuild(); }, function (e) { failed("core.js siteApi", e); });
      return r;
    }
    // the site's build, started a few seconds after the last write (one build for a run of saves; GitHub keeps
    // only the newest waiting run), at once when the page is left; a token that may not start it (Actions write on
    // <owner>.github.io) is said in red at every save, as the site then shows the edits only at its next build
    var buildTimer, buildRefused;
    function __run5() {   // run at start, in order (__start)
    buildTimer = null, buildRefused = 0;
    }
    function dispatchBuild(keep) {
      var o = owner();
      return gh(o + '/' + o + '.github.io/actions/workflows/build.yml/dispatches', { method: 'POST', keepalive: !!keep, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ref: 'main' }) })
        .then(function (q) {
          if (q.ok) { buildRefused = 0; markOff('build'); }
          else if (q.status >= 500 || q.status === 429) { if (!keep) { clearTimeout(buildTimer); buildTimer = setTimeout(function () { buildTimer = null; dispatchBuild(false); }, 30000); } }   // GitHub not answering (or a proxy's error page), or its hourly allowance spent: started again later, nothing said, as the token was not refused
          else if (waitFail !== 'token') { buildRefused = q.status; warn(buildNote()); }   // the token refused meanwhile: its line stays (the latest changes are not saved), no build note after it
        }, function (e) { failed("core.js dispatchBuild", e); });
    }
    // on a site of one repository every write is a push to the site repository, which starts its build by itself
    function startBuild() { if (V.oneRepo) return; clearTimeout(buildTimer); buildTimer = setTimeout(function () { buildTimer = null; dispatchBuild(false); }, 4000); }
    function buildNote() { return 'Saved, but the website is not updated: the token cannot start its build (' + buildRefused + ').'; }
    function __run6() {   // run at start, in order (__start)
    addEventListener('pagehide', function () { if (buildTimer) { clearTimeout(buildTimer); buildTimer = null; dispatchBuild(true); } });
    }
    // GitHub's API takes a file in one request of at most some tens of MB (a 422 past it, measured near 56 MB of base64,
    // a 40 MB file refused in one report), whatever the encoding; git push, which takes 100 MB, is not open to a page.
    // A map's file whose base64 passes ghMost is never sent: said, kept in this browser
    function ghMost() { return 50e6; }
    function ghTooBig(t) { var n = new TextEncoder().encode(t).length; return Math.ceil(n / 3) * 4 > ghMost() ? n : 0; }   // its size in bytes when too large, else 0
    function tooLargeErr(n) { var mb = function (x) { return Math.round(x / 1e6); }, e = new Error('too large for GitHub: ' + mb(n) + ' MB, at most ' + mb(ghMost() * 3 / 4) + ' MB'); e.tooLarge = true; return e; }
    function ghTooLarge(e) { return !!e && (e.tooLarge || (e.status === 422 && /too large/i.test(e.message || ''))); }   // refused by GitHub as too large: never tried again as is
    function b64(t) {   // UTF-8 text to base64, in pieces (a map is a few hundred KB)
      var u = new TextEncoder().encode(t), s = '';
      for (var i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
      return btoa(s);
    }
    function changed() {   // after every move, undo or redo: the site's map is saved a few seconds after the last one
      edits++;
      if (passStay) { passStay = false; passing = ''; waitShow(); }   // a clash's line said until the reader's next change
      if (openSay) { if (msgNow() === openSay.t) quiet(); openSay = null; }   // the save clash said until the reader's next change
      goodNow();
      if (shared.F.moved) shared.F.moved();   // the format's own after a move (SBGN-ML: a file the move turned, its GraphML made again)
      if (site && site.pending) { localFor = site; clearTimeout(localTimer); localTimer = setTimeout(local, 800); localBox(); return; }   // no token: kept in this browser
      if (site && site.mine) { localFor = site; clearTimeout(localTimer); localTimer = setTimeout(local, 800); }   // a reader's map saved on GitHub: its record follows too, so no move waits on GitHub alone
      if (!site || !token() || stuck) return;
      if (site.after) keepOut(site, src());   // the save of the editing before still under way: this move kept in this browser at once
      note();
      clearTimeout(saveTimer); saveTimer = setTimeout(push, AUTOSAVE);
    }
    function push(again) {
      clearTimeout(saveTimer); saveTimer = null;
      if (!site || site.pending || !site.path || !shared.dirty || stuck) return Promise.resolve();   // kept in this browser (pending), or saved as a file: never GitHub
      if (saving) { saveAgain = true; return saving; }
      if (drawing) { saveTimer = setTimeout(push, 300); return Promise.resolve(); }   // the last move not yet in the file
      if (site.after) { keepOut(site, src()); saveTimer = setTimeout(push, 300); return Promise.resolve(); }   // kept in this browser meanwhile (a closed tab loses nothing)   // the save of the editing before still under way: its sha first
      var target = site, body = src(), big = ghTooBig(body);
      note();
      keepOut(target, body);   // kept in this browser first: a failed send, a reload or a closed tab loses nothing
      if (big) { warn('Not saved to GitHub: ' + mapName(target.id, target.id) + ' is ' + tooLargeErr(big).message + '. Kept in this browser. Download it to keep a copy.'); return Promise.resolve(); }
      // a save with no file known (no sha: GitHub would make a new file) of the site's entry of a public version: its own
      // file is its working map's, never one under the public name. Refused, the change kept in this browser (keepOut)
      var pv = V.byId[target.id];
      if (!target.sha && pv && pv.publicAt && !pv.priv && !pv.mine) { if (!target.refused) warn('Not saved to GitHub: ' + mapName(target.id, target.id) + ' is the website\'s version of a map, not its working file. Your change is kept in this browser.'); target.refused = true; return Promise.resolve(); }   // said once a map
      sending[target.id] = body;   // a text kept while this save is under way knows GitHub may have this one by then
      putOpen = target;   // GitHub's answer not in yet: the map may be edited again at once (editMap, after)
      saving = api('/contents/' + target.path, { method: 'PUT', fileSave: true, headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'Moved in the viewer: ' + target.path.split('/').pop(), content: b64(body), sha: target.sha || undefined, branch: 'main' }) })
        .then(function (r) {
          if (putOpen === target) putOpen = null;
          return answer(r).then(function (d) {
            if (r.ok) {
              var was = target.sha;
              if (was) (passed[target.path] = passed[target.path] || {})[was] = true;   // a version this save replaced: GitHub answering it later is not a change made elsewhere (recheck)
              target.sha = d.content.sha; target.saved = body;
              outSent(target, body, was);
              if (bank[target.id] && bank[target.id].kept !== target) forget(target.id);   // what was read ahead is older than this save (the copy kept on leaving waits for it: keepAhead)
              learnt(target.path, target.sha);   // the folder's listing read before is older for this map
              privSaved(target.path, target.sha, body, site === target && on && src() === body ? drawnNow() : keptDrawn(target.id, body));
              if (V.kept && V.kept.id === target.id) V.kept.sha = target.sha;
              var sm = V.byId[target.id];
              if (sm) target.v = V.ver(sm);   // the site's version still without this move
              if (target.mine) savedMine(target, body);   // a reader's map on its way to the site: its record shown until the build is of this save
              var ks = lastFor && lastFor[2] === target.id ? keptPic() : null;   // this map's drawing only, never the map edited before
              if (ks && site === target && src() === body && !target.mine) {
                var all = V.stored();
                var one = {}; one[target.id] = all[target.id] = { v: target.v, sha: target.sha, svg: ks, text: body, file: name, width: map.width, height: map.height, x0: picX0(), y0: picY0(), at: Date.now(), ref: siteRef, cur: nowRef(), pub: (sm && sm.publicName) || '' };   // pub: its public version, opened first by a reload (atlas-app.html keptKey)
                // the browser's storage full (a few large maps): the other maps' files left out first (their downloads after a
                // reload are then the site's), then this map's, then this map's drawing alone, else none of it (never an older one)
                var bare = function (o, keep) { Object.keys(o).forEach(function (k) { if (k !== keep) delete o[k].text; }); return o; };
                if (!V.store(all) && !V.store(bare(all, target.id)) && !V.store(bare(all)) && !V.store(bare(one))) { all = V.stored(); delete all[target.id]; V.store(all); }
              }
              if (site === target && src() === body) shared.dirty = false;
              var uk = unsaved[target.id];
              if (uk && uk.site === target && (uk.text === body || (site === target && !shared.dirty))) delete unsaved[target.id];
              note();
            } else if (r.status === 409 || r.status === 422) {
              // GitHub also refuses a save when its branch moved meanwhile (another page or tab saved meanwhile,
              // so the move would be 'Not saved'): the file as it is there now is read, and if it is
              // still what this page last saved, the save goes again on its new sha; only a file changed by someone
              // else stops saving
              return again ? conflict(target, body) : Promise.all([api('/contents/' + target.path + '?ref=main').then(answer),
                api('/contents/' + target.path + '?ref=main', { headers: { Accept: 'application/vnd.github.raw' } }).then(function (q) { return q.text(); })])
                .then(function (f) {
                  if (f[1] !== (target.saved || target.base)) return conflict(target, body);
                  target.sha = f[0].sha; saving = null; saveAgain = false;
                  return push(true);
                }, function () { sendFailed('net'); });   // GitHub not reached to compare: no clash claimed; the text waits in the outbox
            } else if (r.status === 401 || r.status === 403 || r.status === 404) {
              sendFailed('token');
            } else if (r.status >= 500 || r.status === 429) sendFailed('net');   // GitHub not answering for now, or its hourly allowance spent: as a lost connection, sent again later
            else warn('Not saved to GitHub (' + r.status + ': ' + (d.message || '') + '). Kept in this browser, tried again with your next change.');
          });
        })
        .catch(function (e) {   // a lost connection waits; a fault of the code (in the success branch: privSaved, the store) is said, never taken for Offline
          var w = whyFailed(e);
          if (w === 'other') warn('Not on GitHub, kept in this browser (' + (e && e.message ? e.message : e) + ').'); else sendFailed(w);
        })
        .then(function () {
          if (putOpen === target) putOpen = null;
          if (sending[target.id] === body) delete sending[target.id];
          if (saving !== ours) return; saving = null; if (saveAgain) { saveAgain = false; if (shared.dirty) return push(); } });
      var ours = saving;
      return saving;
    }
    // The outbox (outbox.js): with a token every save of a map is kept in this browser before it is sent, and let go once
    // GitHub has it. A send that fails for want of a connection (or GitHub not answering) is said by no message: the map
    // waits in the outbox and is sent again when the browser says the connection is back, at the next move, when the page
    // opens, and every half minute while anything waits. Said as states, not messages: once a send has failed and changes
    // still wait, the line in the Edit window (msgs.js; its window says "Offline: changes to 2 maps kept in this browser,
    // sent to GitHub when the connection is back.") and a crossed-out cloud by each map waiting; nothing online, nothing
    // once all is sent. A file changed on GitHub meanwhile (another tab, another device): the versions joined by element
    // (sendOne, merge.js), the other side's kept as a copy where both changed one item. A token refused: kept, said once.
    // Two tabs: one sends at a time (Web Locks), each record read afresh before it is sent, and a map being edited in
    // another tab (its lock atlas-edit-<key> held) is left to that tab's own saves
    var waitFail, sendRun, retryTimer, lastVisit, passing, passTimer, passStay, passAfter, sending, lockFree, putOpen, passed, CLOUD;
    function __run47() {   // run at start, in order (__start)
    waitFail = false, sendRun = null, retryTimer = null, lastVisit = null, passing = '', passTimer = null, passStay = false, passAfter = null, sending = {}, lockFree = null, putOpen = null, passed = {};
    CLOUD = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m2 2 20 20"/><path d="M5.782 5.782A7 7 0 0 0 9 19h8.5a4.5 4.5 0 0 0 1.307-.193"/><path d="M21.532 16.5A4.5 4.5 0 0 0 17.5 10h-1.79A7.008 7.008 0 0 0 10 5.07"/></svg>';
    addEventListener('online', function () { sendWaiting(); sendOpen(); });
    addEventListener('pagehide', keepNow);   // the tab left or hidden: the open map's moves not yet sent kept now (the save waits 3 s after the last move)
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') keepNow(); });
    }
    function keyOf(id) { return repo() + '|' + id; }
    function here() { var k = repo() + '|'; return outboxAll().filter(function (r) { return r.key.indexOf(k) === 0; }); }   // this site's records
    function savable() { return on && site && site.path && !site.pending && !stuck && !site.clashed && repo() && token(); }   // the map open saves on GitHub
    function keepNow() { if (savable() && shared.dirty && !drawing) { var t = src(), r = outboxGet(keyOf(site.id)); if (!r || r.text !== t) keepOut(site, t); } }
    function sendOpen() { if (savable() && shared.dirty && !saving && !saveTimer) push(); }   // the map open sends its own
    function mapName(id, fallback) { var m = V.byId[id]; return m ? m.topic || m.title : fallback || id; }
    function recOf(t, body, n) {
      return { key: keyOf(t.id), id: t.id, path: t.path, name: n || mapName(t.id, name), text: body, sha: t.sha || null, saved: t.saved != null ? t.saved : t.base != null ? t.base : null, also: sending[t.id] || null, mine: !!t.mine };
    }
    function keepOut(t, body) {
      if (!t || !t.id || !t.path || !(repo() && token())) return Promise.resolve();
      return outboxKeep(recOf(t, body)).catch(function (e) {   // the browser refused to keep it: said, as only the open tab holds the change now
        warn('Last change not kept in this browser (' + String(e && e.message ? e.message : e).replace(/\.$/, '') + '). Download the map.');
      });
    }
    // a save of map t went through with body: its record let go, or, when a newer text was kept meanwhile on the version
    // before (the tab hidden during the save), moved onto this save, so a later send does not take it for a change elsewhere
    function outSent(t, body, was) {
      var k = keyOf(t.id), r = outboxGet(k);
      if (r && r.text !== body && r.sha === (was || null)) { r.sha = t.sha; r.saved = body; r.also = null; outboxKeep(r).catch(function (e) { failed("core.js outSent", e); }); }
      else outboxDone(k, body);
      sendOk();
      if (here().some(function (x) { return x.id !== t.id; }) || opsIds().length) sendWaiting();   // the connection is back: the others go too, and the list's changes
    }
    function sendOk() {
      clearTimeout(retryTimer); retryTimer = null;
      waitFail = false;
      waitShow();
    }
    function sendFailed(why) {   // 'net': no connection, GitHub not answering; 'token': the token refused; also the list's changes' (own.js opsRound, upAll)
      if (why === 'token') {
        if (waitFail !== 'token') { warn('GitHub refused the token. Changes are kept in this browser. Connect with a new token.'); ghAgain(); }
        waitFail = 'token';
      } else {
        waitFail = 'net';
        clearTimeout(retryTimer); retryTimer = setTimeout(function () { retryTimer = null; sendWaiting(); sendOpen(); }, 30000);
      }
      waitShow();
    }
    function sendWhy(e) {   // a map's save: not found means the token cannot see the repository; a clash or a lost connection waits
      var s = typeof e === 'number' ? e : e && e.status;
      return s === 404 ? 'token' : !s || s === 409 ? 'net' : whyFailed(s);
    }
    // GitHub's answer read as JSON; a page that is not JSON (a proxy's or GitHub's own error page, a sign-in page of a
    // network) is no answer from GitHub: thrown as a lost connection, so the change waits in this browser and goes again
    function answer(q) {
      return q.text().then(function (t) {
        try { return JSON.parse(t); } catch (e) { throw new TypeError('no connection (an answer not from GitHub, ' + q.status + ')'); }
      });
    }
    // why a send to GitHub failed (a status it gave, or an error with one, or fetch's own): token, refused; net, no
    // connection or GitHub not answering (5xx); other, a refusal waiting will not fix. An error of the code is other
    function whyFailed(e) {
      var s = typeof e === 'number' ? e : e && e.status;
      if (s === 401 || s === 403) return 'token';
      if (s >= 500 || s === 429 || (!s && e instanceof TypeError && /fetch|network|load failed|^no connection/i.test(e.message || ''))) return 'net';
      return 'other';
    }
    function waitIds() { var o = {}; here().forEach(function (r) { o[r.id] = 1; }); opsIds().forEach(function (id) { o[id] = 1; }); return o; }   // the maps with a save or a change of the list waiting
    function waitingOf(id) { return !!waitFail && !!waitIds()[id]; }   // the cloud by a map: not on GitHub, and a send has failed
    function waitText() {
      var n = waitFail === 'net' ? Object.keys(waitIds()).length : 0;
      var w = n && ghWait(), at = w ? new Date(w).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
      if (w) return 'GitHub\'s hourly allowance is spent: changes to ' + n + (n > 1 ? ' maps' : ' map') + ' kept in this browser, sent at ' + at + '.';
      return n ? 'Offline: changes to ' + n + (n > 1 ? ' maps' : ' map') + ' kept in this browser, sent when back online.' : passing;
    }
    function cloudOn(b, id) {   // the cloud put by a row of the list, or taken away (buildList asks for each row, waitShow for the rows shown)
      var c = b.querySelector('.m2-cloud'), w = waitingOf(id);
      if (w && !c) { c = document.createElement('span'); c.className = 'm2-cloud'; c.title = 'Not on GitHub yet, kept in this browser'; c.innerHTML = CLOUD; var n = b.querySelector('.m2-fx') || b.querySelector('.m2-name'); if (n) n.after(c); else b.appendChild(c); }
      else if (!w && c) c.remove();
    }
    // why the owner's maps were not read from GitHub at the last try (own.js privRead): null once a listing came, else
    // { kind: 'limit' (the hourly allowance spent, at: its reset), 'token' (401, a token's own 403), 'access' (the data
    // repository not found with this token), 'net' (GitHub not reached, 5xx), kept: the browser's copy shown }. Said as the
    // list's first line, so the GitHub tab is never a bare No match (the owner's ask, tests/github-tab-why.js)
    var listFail;
    function listFailSet(f) {
      var was = JSON.stringify(listFail), k0 = listFail && listFail.kind; listFail = f || null;
      if (JSON.stringify(listFail) === was) return;
      waitShow();
      if ((listFail && listFail.kind) !== k0) { if (V.refreshMine) V.refreshMine(); if (box) buttons(); }   // the Edit window's token field comes or goes with it (buttons)   // the list drawn again: its sign-in under the line comes or goes (atlas-app.html buildList)
    }
    function listFailKind() { return listFail ? listFail.kind : ''; }
    function listFailText() {
      var f = listFail;
      if (!f) return '';
      var at = 0; try { at = +localStorage.getItem('atlas-gh-read') || 0; } catch (e) { failed("core.js listFailText", e); }
      var when = at ? ' (read ' + new Date(at).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + ')' : '';
      var kept = f.kept ? ', so the list shows your maps as last read from GitHub' + when + ', kept in this browser' : ', so your maps cannot be listed now';
      var pen = 'sign in below with the site\'s new token (or paste it in the Edit window, the pencil, and press Connect)';
      if (f.kind === 'limit') return 'GitHub\'s hourly allowance is spent' + kept + '. Read again at ' + new Date(f.at || Date.now() + 60000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + '.';
      if (f.kind === 'token') return 'GitHub no longer accepts this site\'s token (expired or withdrawn)' + kept + '. To read them again, ' + pen + '.';
      if (f.kind === 'access') return 'This site\'s token cannot read ' + (repo() || 'the data repository') + kept + '. Sign in below with a token that can read it.';
      return 'GitHub not reached' + kept + '. Tried again in a minute.';
    }
    function listLine() { return waitText() || listFailText() || allowText(); }   // the list's first line: changes waiting first, else why GitHub's list is missing
    function waitShow() {
      var t = waitText(), lt = t || listFailText() || allowText();
      sayWait(t);   // offline: the Edit window's line; a passing line: a note (msgs.js)
      var l = document.getElementById('m2-list');
      if (!l) return;
      t = lt;
      var w = l.querySelector(':scope > p.m2-wait');
      if (t && !w) { w = document.createElement('p'); w.className = 'm2-set-note m2-wait'; l.insertBefore(w, l.firstChild); }
      if (w) { if (t) w.textContent = t; else w.remove(); }
      l.querySelectorAll('.m2-map[data-id]').forEach(function (b) { cloudOn(b, b.getAttribute('data-id')); });
    }
    function passSay(t, stay) {   // a line said for a few seconds, then gone; stay: until the reader's next change (changed)
      if (passStay && !stay) return;   // a clash's line not taken away by a passing one
      passing = t; passStay = !!stay; waitShow();
      clearTimeout(passTimer); passTimer = stay ? null : setTimeout(function () { passing = ''; waitShow(); }, 6000);
    }
    // a lock held by this tab while it edits a map, so another tab's round leaves that map to this tab's saves
    function editLock(id) {
      editUnlock();
      if (!id || !navigator.locks || !(repo() && token())) return;
      var p = new Promise(function (res) { lockFree = res; });
      navigator.locks.request('atlas-edit-' + keyOf(id), function () { return p; }).catch(function (e) { failed("core.js editLock", e); });
    }
    function editUnlock() { if (lockFree) { lockFree(); lockFree = null; } }
    // the maps waiting in the outbox sent, one at a time, in one tab at a time (Web Locks); the map open in the editor
    // sends its own (push), a map edited in another tab is left to it
    function sendWaiting() {
      if (sendRun) return sendRun;
      var go = function () {
        return outboxLoad(true).then(function () {
          if (lastVisit === null) lastVisit = here().map(function (r) { return r.key; });   // what the last visit left
          if (!(repo() && token())) return;
          return (navigator.locks && navigator.locks.query ? navigator.locks.query() : Promise.resolve({ held: [] })).then(function (q) {
            var busy = (q.held || []).map(function (h) { return h.name; });
            var list = here().filter(function (r) { return !(on && site && site.id === r.id) && busy.indexOf('atlas-edit-' + r.key) < 0; }), back = [], says = [], sent = 0;
            return list.reduce(function (p, r) {
              return p.then(function () { return sendOne(r).then(function (x) { if (!x) return; sent++; if (lastVisit.indexOf(r.key) >= 0) back.push(r.key); if (x.say) says.push(x.say); waitShow(); }); });
            }, Promise.resolve()).then(function () { return null; }, function (e) {
              var why = sendWhy(e);
              if (why === 'other') warn('Not on GitHub, kept in this browser (' + e + ').');
              else sendFailed(why);
              return why;
            }).then(function (failed) {   // the list's changes (own.js) whatever became of the saves: their own order, their own failures
              return opsDrain().then(function (x) {
                if (!failed && !x.stuck && (sent || x.sent) && !(on && site && outboxGet(keyOf(site.id)))) sendOk();   // all through (the map open sends its own)
                x.back.forEach(function (id) { if (back.indexOf(keyOf(id)) < 0) back.push(keyOf(id)); });
                lastVisit = lastVisit.filter(function (k) { return back.indexOf(k) < 0; });
                if (says.length) passSay(says.join(' '), true);   // both changed the same item (merge.js): said until the next change
                // changes from the last visit sent: nothing said, the list's clouds going say it
              });
            });
          });
        });
      };
      var run = navigator.locks ? navigator.locks.request('atlas-outbox', go) : go();
      sendRun = run.catch(function (e) { failed("core.js sendWaiting", e); }).then(function () { sendRun = null; });
      return sendRun;
    }
    // one record sent, read afresh first (another tab may hold a newer text); GitHub's file read: already there, on the
    // version the text was made on, or changed elsewhere (not the page's own save under way when the text was kept): then
    // the three versions joined by element (joined: merge.js) and the result sent; where both changed the same item the
    // reader's wins and the other side is kept as '<map> (other version)' (x.say, the line). Gives { sha, text: what
    // GitHub has now, say }; throws GitHub's status, or the lost connection
    function sendOne(r) {
      return outboxFresh(r.key).then(function (cur) {
        if (!cur || cur.text !== r.text) return null;   // let go, or a newer text kept meanwhile (sent at the next round)
        return ghRead(r.path).then(function (g) {
          g = g || { sha: null, text: null };   // not on GitHub (a file made by the first save, or deleted there: written again)
          if (g.text === r.text) return { sha: g.sha, text: r.text };   // GitHub has it already (sent by another tab)
          var j = g.text != null && g.sha !== r.sha && g.text !== r.saved && g.text !== r.also ? joined(r.saved, r.text, g.text) : null, t = j ? j.text : r.text;
          if (t === g.text) return { sha: g.sha, text: t };   // nothing of the reader's beyond what is there
          return api('/contents/' + r.path, { method: 'PUT', fileSave: true, headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: 'Moved in the viewer: ' + r.path.split('/').pop(), content: b64(t), sha: g.sha || undefined, branch: 'main' }) })
            .then(function (q) { if (!q.ok) throw q.status; return answer(q); })
            .then(function (d) { privSaved(r.path, d.content.sha, t, site && site.id === r.id && on && src() === t ? drawnNow() : null); return { sha: d.content.sha, text: t, j: j, other: g.text }; });
        }).then(function (x) {
          learnt(r.path, x.sha); forget(r.id);   // what was read ahead of this map is older now
          if (r.mine) savedMine({ id: r.id, sha: x.sha }, x.text, x.text !== r.text);
          var u = unsaved[r.id];
          if (u && u.text === r.text) delete unsaved[r.id];
          return outboxDone(r.key, r.text).then(function () {
            if (!x.j || !x.j.real) return x;
            return otherKept(r.id, r.name, x.j, x.other).then(function (l) { x.say = l; return x; });
          });
        });
      });
    }
    // no token (the first layer): the map's file as edited and its drawing kept in this browser
    // (draftPut, own.js), a moment after the last move once the move is drawn, so a reload shows it and editing goes on from
    // it; the map back as the site has it (every move undone): let go. force: written now, the drawing as it is (another
    // map is being opened)
    var localTimer, localFor, lq;
    function __run7() {   // run at start, in order (__start)
    localTimer = null, localFor = null, lq = Promise.resolve();
    }
    function local(force) {
      clearTimeout(localTimer); localTimer = null;
      var s = localFor;
      if (!s || site !== s) return;
      var drawn = !drawing && lastFor && lastFor[0] === shared.text && lastFor[1] === shared.F.beside();
      if (!drawn && !force) { localTimer = setTimeout(local, 300); return; }
      localFor = null;
      if (s.clashed) return;   // kept beside already (clashed): the map itself is never written by this page again
      var t = src(), at = { width: map.width, height: map.height, x0: picX0(), y0: picY0(), ref: siteRef, cur: nowRef() };
      // this map's drawing only: the map edited before still drawn while this one's first redraw runs (another map opened
      // at once) is never stored with it; then this text is drawn for it here
      var own = lastFor && lastFor[2] === s.id ? keptPic() : null;
      // taken now: by the time the check below is done another map may be open (local(true) at opening), the globals its own
      var nm = name, back = !s.mine && atSite(), g0 = !s.mine && shared.F.g0 ? shared.F.g0() : null;
      var pic = function () { return own ? Promise.resolve({ svg: own, width: at.width, height: at.height }) : drawText(t, g0); };   // a site map's SBGN-ML drawn from the build's GraphML, as the site draws it
      var fail = function (e) { if (site === s) warn('Not kept in this browser. Download the map to keep your changes (' + String(e && e.message ? e.message : e).replace(/\.$/, '') + ').'); };
      // what this browser keeps of the map read afresh first: written by another tab since this page opened it, it is
      // not written over (clashed). One check and write at a time, so this page's own last write is the one compared
      lq = lq.then(function () { return keptNow(s).catch(function () { return s.known; }); }).then(function (k) {
        if (s.clashed) return;
        if (k !== s.known) return clashed(s, t, 'in another tab');
        return write();
      }).catch(fail);   // never left rejected: every later check and write waits on it
      function write() {
      if (V.keepTick) V.keepTick();   // a change kept: the bar's ten minutes
      if (s.mine) {   // a reader's own map: the map itself changed, in this browser and its folder (no draft), and on GitHub with a token
        if (!mine[s.id]) return;   // gone from this browser meanwhile: nothing to keep
        if (!mine[s.id].hidden) toFolder(s.id, nm, t);   // deleted meanwhile (its file moved into Deleted/): no new file at the folder's top
        return pic().then(function (d) { if (mine[s.id]) return minePut(Object.assign({}, mine[s.id], { text: t, svg: d.svg, width: d.width, height: d.height, at: Date.now() })).then(function () { s.known = t; }); })
          .then(function () {
            if (s.pending && site === s && src() === t) shared.dirty = false;   // saved on GitHub: dirty is the save's to clear
            if (s.pending && repo() && token() && mine[s.id]) toGh(s);   // not saving on GitHub yet: sent, or its place there taken up
            if (!on || site !== s) V.refreshMine();
          })
          .catch(fail);
      }
      if (back) { if (site === s) { shared.dirty = false; localBox(); } toFolder(s.id, nm, t, true); return draftDrop(s.id).then(function () { s.known = null; }); }   // a file in the folder back to the site's map too
      toFolder(s.id, nm, t);   // layer 2: the same file into the reader's folder, when there is one
      return pic().then(function (d) { return draftPut(s.id, { file: nm, v: s.v, text: t, svg: d.svg, width: d.width, height: d.height, x0: at.x0, y0: at.y0, ref: at.ref, cur: at.cur, at: Date.now() }); })
        .then(function () { s.known = t; if (site === s && src() === t) shared.dirty = false; })
        .catch(fail);
      }
    }
    // the map as the site has it: its text, or every move undone (a map shifted out of negative places never gives the
    // site's text back)
    // out of editing histKeep has emptied undo: a write still waiting after a quick leave counts the moves as they were
    // on leaving (leftMoves, set by stop), else it would take the map for the site's and drop the draft
    var leftMoves;
    function __run8() {   // run at start, in order (__start)
    leftMoves = null;
    }
    function atSite() {
      var n = !on && leftMoves && leftMoves.site === site ? leftMoves.n : undo.length;
      return site.pending && (src() === site.pub || (!n && !site.fromDraft && (!shared.F.asRead || src() === site.base)));   // a file written otherwise than read with no move (SBGN-ML, its opening's fixes) is a change
    }
    // a map's change still waiting to be kept in this browser written now, while it is open (Back to the website's version
    // reads the draft next): resolves once every write before it is done
    function keptFlush(id) {
      if (localFor && localFor.id === id && site === localFor) local(true);
      return lq.then(function () { return fq; }).then(function () {}, function (e) { failed("core.js keptFlush", e); });   // its folder file's write too (toFolder's queue)
    }
    function unkeep(id) {   // the reader's changes let go (Back to the site's map, a token connected): a write waiting dropped too
      if (localFor && localFor.id === id) { clearTimeout(localTimer); localTimer = null; localFor = null; }
      return draftDrop(id);
    }
    // layer 2: a folder the reader chooses on their computer, saved to automatically,
    // chosen once (Chrome, Edge: showDirectoryPicker), where every map kept in this browser is also written as its file, a
    // moment after the last move. A file this browser did not write is never overwritten: one there already, or changed
    // since by another program, gets the next free name beside it (acly-2.graphml). After a reload the browser may ask
    // again (Allow), unless it keeps the permission (Chrome 122 and later can). Its record: folder() in own.js
    var canFolder, folderOk, folderRefused, folderAsking, fq;
    function __run9() {   // run at start, in order (__start)
    canFolder = 'showDirectoryPicker' in window, folderOk = null, folderRefused = false, folderAsking = false, fq = Promise.resolve();
    }   // folderOk null: not known yet (no text 3 or 4); folderRefused: the browser's question closed or refused in this visit; folderAsking: its question open now (no line meanwhile)
    function folderCheck() {   // whether the page may write into the folder now (the Edit window's texts follow it)
      folderOk = null; localBox();
      return folder().then(function (f) {
        if (!f) return folderForget().then(function () { return null; });   // its record lost: Choose a folder again
        return f.dir.queryPermission({ mode: 'readwrite' });
      }).then(function (p) { folderOk = p === 'granted'; localBox(); }, function () { folderOk = false; localBox(); });
    }
    function lost(e) {   // the folder moved, deleted or refused for good: said, and Choose a folder offered again
      folderForget().then(function () { folderOk = null; localBox(); });
      warn('Not saved to the folder (' + String(e && e.message ? e.message : e).replace(/\.$/, '') + ').');
    }
    function freeName(dir, file, n) {
      var nm = file.replace(/(\.[^.]+)?$/, '-' + n + '$1');
      return dir.getFileHandle(nm).then(function () { return freeName(dir, file, n + 1); }, function () { return nm; });
    }
    // a folder inside the reader's folder by its path ('a/b'), made where make is set; '' the folder itself
    function subDir(dir, path, make) { return (path ? path.split('/') : []).reduce(function (q, x) { return q.then(function (d) { return d.getDirectoryHandle(x, { create: !!make }); }); }, Promise.resolve(dir)); }
    // a folder inside by its path, each part not there made and noted in the folder's record (dir:<path>), so that one
    // left empty by a later move may go (own.js dirTidy): a folder the reader made is never removed
    function dirMake(f, path) {
      var at = '';
      return (path ? path.split('/') : []).reduce(function (q, x) {
        return q.then(function (d) {
          var p = at = at ? at + '/' + x : x;
          return d.getDirectoryHandle(x).catch(function () {
            return d.getDirectoryHandle(x, { create: true }).then(function (n) { return folderFile('dir:' + p, { name: p, made: true }).then(function () { return n; }); });
          });
        });
      }, Promise.resolve(f.dir));
    }
    function folderQueue(fn) { var p = fq.then(fn); fq = p.catch(function (e) { failed("core.js folderQueue", e); }); return p; }   // a change of the folder in turn with the saves (toFolder), so none writes where a file has just moved from
    function toFolder(id, file, t, ours) {   // one at a time, in the order asked; the last argument: write only into a file this page wrote before
      id = rid(id);   // a map of this browser: its record id, which the folder's record has
      if (!canFolder || !V.folderName() || !file || (repo() && token())) return fq;   // connected: GitHub is the only place saved to
      fq = fq.then(function () {
        return folder().then(function (f) {
          if (!f) return;
          var w = f.files[id];
          if (w && w.name.indexOf('Deleted/') === 0) w = null;   // its file in Deleted/ (own.js folderMove): written anew beside the others
          if (ours && !w) return;
          return f.dir.queryPermission({ mode: 'readwrite' }).then(function (p) {
            folderOk = p === 'granted';
            if (!folderOk) { localBox(); return; }
            var r = !w && mine[id] && !mine[id].site ? mine[id] : null, g = r ? diskDir(r.group) || '' : '';   // a reader's map's first file: into the folder inside of its group (own.js diskSync)
            var path = w ? w.name : (g ? g + '/' : '') + file, k = path.lastIndexOf('/'), sub = k < 0 ? '' : path.slice(0, k), nm = path.slice(k + 1), dir;   // a file read from a folder inside (its group): written there
            return (w ? subDir(f.dir, sub) : dirMake(f, sub)).catch(function () { sub = ''; return f.dir; })   // its folder inside renamed or removed meanwhile: written in the folder itself, as a file gone is written anew
              .then(function (d) { dir = d; return d.getFileHandle(nm); }).then(function (h) { return h.getFile(); }, function () { return null; }).then(function (old) {
              // not written here (there before, or changed since by another program): beside it
              return old && !(w && old.lastModified === w.mod && old.size === w.size) ? freeName(dir, nm, 2) : nm;
            }).then(function (nm2) {
              var h;
              return dir.getFileHandle(nm2, { create: true }).then(function (x) { h = x; return h.createWritable(); })
                .then(function (wr) { return wr.write(t).then(function () { return wr.close(); }); })
                .then(function () { return h.getFile(); })
                .then(function (fl) { return folderFile(id, { name: (sub ? sub + '/' : '') + nm2, mod: fl.lastModified, size: fl.size }); })
                .then(function () {   // a new file: no record left under its path, and the map's own one (taken before) beside it
                  var p2 = (sub ? sub + '/' : '') + nm2;
                  if (w && w.name === p2) return;
                  return origFolderDrop(f, p2).then(function () { var r = origAll()[id]; if (r && (r.fill || r.node)) return origWrite(f, p2, r); });
                });
            });
          });
        });
      }).catch(function (e) { if (e && (e.name === 'NotFoundError' || e.name === 'NotAllowedError')) lost(e); else warn('Not saved to the folder (' + String(e && e.message ? e.message : e).replace(/\.$/, '') + ').'); });
      return fq;
    }
    // Original's record (create.js colsPick) beside the maps in the folder too, in its hidden .viewer/colours/<file>.json
    // (a name starting with a dot: hidden in Finder and the Explorer, never read by other programs), so it outlives the
    // browser's site data. By the map's path in the folder (a file in a folder inside: .viewer/colours/<folder>/<file>.json,
    // so two files of one name in two folders keep two records; a map of this browser by its record id, as toFolder, whatever key the list gives it); one in Deleted/ by its file name: written with the map's
    // first file (a record taken before), taken out when a new file takes a path (a record left by a map deleted or
    // moved), deleted with the map, moved with its file into and back from Deleted/ (own.js); a file renamed elsewhere
    // does not carry it (Original then starts from the map)
    function origFolderDir(f, make) { return f.dir.getDirectoryHandle('.viewer', { create: make }).then(function (d) { return d.getDirectoryHandle('colours', { create: make }); }); }
    function origAt(f, p, make) { var k = p.lastIndexOf('/'); return origFolderDir(f, make).then(function (d) { return subDir(d, k < 0 ? '' : p.slice(0, k), make); }).then(function (d) { return [d, p.slice(k + 1) + '.json']; }); }   // the record's folder and file name
    function origFolderName(id, f) { var w = f && f.files[rid(id)]; return w && w.name.indexOf('Deleted/') !== 0 ? w.name : null; }
    function origWrite(f, nm, rec) {
      return origAt(f, nm, true).then(function (a) { return a[0].getFileHandle(a[1], { create: true }); }).then(function (h) { return h.createWritable(); })
        .then(function (w) { return w.write(JSON.stringify(Object.assign({}, rec, { sent: undefined }))).then(function () { return w.close(); }); });
    }
    function origFolderDrop(f, nm) { return origAt(f, nm, false).then(function (a) { return a[0].removeEntry(a[1]); }).catch(function (e) { failed("core.js origFolderDrop", e); }); }   // none there: nothing to do
    function origRead(f, nm) {   // a record, or null (none, unreadable, not a record)
      return origAt(f, nm, false).then(function (a) { return a[0].getFileHandle(a[1]); }).then(function (h) { return h.getFile(); }).then(function (fl) { return fl.text(); })
        .then(function (t) { var r = JSON.parse(t); return r && typeof r === 'object' && !Array.isArray(r) && (r.fill || r.node) ? r : null; }).catch(function () { return null; });
    }
    function origToFolder(id, rec) {
      if (!canFolder || !V.folderName() || (repo() && token())) return;   // connected: GitHub has it
      fq = fq.then(function () {
        return folder().then(function (f) {
          var nm = origFolderName(id, f);
          if (!nm) return;   // the map not in the folder yet: written with its first file (toFolder)
          return f.dir.queryPermission({ mode: 'readwrite' }).then(function (p) { if (p === 'granted') return origWrite(f, nm, rec); });
        });
      }).catch(function (e) { if (e && (e.name === 'NotFoundError' || e.name === 'NotAllowedError')) lost(e); else warn('Map colours not saved to the folder (' + String(e && e.message ? e.message : e).replace(/\.$/, '') + ').'); });
    }
    function origFromFolder(id) {   // the record in the folder, or null
      if (!canFolder || !V.folderName() || (repo() && token())) return Promise.resolve(null);
      return folder().then(function (f) { var nm = origFolderName(id, f); return nm ? origRead(f, nm) : null; }).catch(function () { return null; });
    }
    function allToFolder() {   // every map kept in this browser, once a folder is chosen or allowed again
      var d = V.drafts;
      Object.keys(d).forEach(function (id) {
        var m = V.byId[id], f = d[id].file || (graphmlOf(m) || '').split('?')[0].split('/').pop();
        toFolder(id, f, d[id].text);
      });
      Object.keys(mine).forEach(function (id) { var r = mine[id]; if (!r.hidden && !r.site) toFolder(id, r.file, r.text); });   // one added to the site is not the folder's
      return fq;
    }
    function chooseFolder() {
      if (!canFolder) return Promise.resolve();
      return window.showDirectoryPicker({ id: 'atlas-maps', mode: 'readwrite' })
        .then(function (dir) { return folderSet(dir); })
        .then(function () { folderOk = true; localBox(); return allToFolder(); }).then(syncFolder)
        .catch(function (e) { if (e && e.name === 'AbortError') return; warn('No folder chosen (' + String(e && e.message ? e.message : e).replace(/\.$/, '') + ').'); throw e; });
    }
    // the browser asked to let the page write into the folder again (Chrome forgets it between visits until the person
    // picks Allow on every visit): from a press only (the pencil, the Edit window's line), the handle at hand so the
    // question is asked inside the press; already allowed, the browser answers at once and asks nothing. Not allowed
    // (closed, Don't allow): the grey line stays, and its press asks again
    function allowFolder() {
      var d = folderNow(), was, q;
      folderAsking = true;
      if (d) { was = Promise.resolve(d.queryPermission({ mode: 'readwrite' })).catch(function () { return null; }); q = Promise.resolve(d.requestPermission({ mode: 'readwrite' })); }   // both asked in the press: the state before the question, then the question
      else { was = Promise.resolve(null); q = folder().then(function (f) { if (!f) throw new Error('its record lost'); return f.dir.requestPermission({ mode: 'readwrite' }); }); }
      return Promise.all([q, was]).then(function (r) {
        folderAsking = false;
        if (r[0] === 'granted') {
          folderRefused = false;
          var before = folderOk; folderOk = true; localBox();
          if (r[1] !== 'granted' || before === false) return allToFolder().then(syncFolder);   // allowed now: the maps kept meanwhile written, the folder read
          return;
        }
        folderRefused = true; folderOk = false; localBox();
      }).catch(function (e) { folderAsking = false; localBox(); if (e && e.name === 'SecurityError') return; lost(e); });   // no press to ask in (SecurityError): nothing changed; the folder gone or its record lost: Choose a folder again
    }
    function folderAsk(e) {   // the pencil pressed to start editing, with a folder chosen and no token: the browser's own question now, if it has one
      var b = e.target && e.target.closest && e.target.closest('.m2-ri[data-win="edit"]');
      if (!b || on || !canFolder || !V.folderName() || (repo() && token()) || !folderNow()) return;
      allowFolder();
    }
    // the folder as the list of own maps: the GraphML and CellDesigner files a reader put there, and SBGN-ML ones made here (New map), are added, one changed
    // since by another program (yEd, CellDesigner) is read again; the files written here for the site's maps are left
    // out, a map in Deleted stays there (its file in the folder's Deleted/, not read). A zip put there is opened once as
    // a MINERVA project (own.js openZip; its maps then written beside it as any added map), noted as zip:<name> in the
    // folder's record whether it opened or was refused, so it is not opened again (a zip of that name changed later
    // neither: it is the reader's maps in the list that are worked on, not the zip)
    function syncFolder() {
      if (!canFolder || !V.folderName() || (repo() && token())) return Promise.resolve();   // connected: the folder not used
      var news = false;
      var all = function (dir) {
        var it = dir.values(), out = [];
        return (function next() { return it.next().then(function (x) { if (x.done) return out; out.push(x.value); return next(); }); })();
      };
      // the files of the folders inside it too, each folder a group (its path a group inside a group), each file's path
      // kept as its name (h.path); not Deleted/ (the maps deleted) nor a folder whose name starts with a dot (.viewer)
      var deep = function (dir, path) {
        return all(dir).then(function (hs) {
          return hs.reduce(function (q, h) {
            return q.then(function (out) {
              if (h.kind !== 'directory') { h.path = path ? path + '/' + h.name : h.name; return out.concat([h]); }
              if (h.name.charAt(0) === '.' || (!path && h.name === 'Deleted')) return out;
              return deep(h, path ? path + '/' + h.name : h.name).then(function (more) { return out.concat(more); }, function () { return out; });
            });
          }, Promise.resolve([]));
        });
      };
      return mineIn.then(folder).then(function (f) {   // the reader's maps read first, else one would be added twice
        if (!f) return;
        return f.dir.queryPermission({ mode: 'readwrite' }).then(function (p) {
          if (p !== 'granted') return;
          var ours = {}, siteFiles = {}, twice = {};
          Object.keys(f.files).forEach(function (id) { var n = f.files[id].name; if (!(ours[n] && id.indexOf('skip:') === 0)) ours[n] = id; });   // a file read as a map since: its map's entry, not the skip
          V.maps.forEach(function (m) { var n = (graphmlOf(m) || '').split('?')[0].split('/').pop(); if (!m.mine && n) { if (siteFiles[n] && siteFiles[n] !== m) twice[n] = 1; else siteFiles[n] = m; } });   // the site's maps' files (a draft kept here); a name two maps share, never read as either
          return deep(f.dir, '').then(function (hs) {
            var zips = hs.filter(function (h) { return h.kind === 'file' && h.path === h.name && /\.(zip|omex)$/i.test(h.name) && !f.files['zip:' + h.name]; });
            return zips.reduce(function (q, h) {
              return q.then(function () { return h.getFile(); }).then(function (fl) {
                return folderFile('zip:' + h.name, { name: h.name, mod: fl.lastModified, size: fl.size }).then(function () { return openZipFolder(fl); });
              }).catch(function (e) { failed("core.js syncFolder", e); });
            }, Promise.resolve()).then(function () { return hs; });
          }).then(function (hs) {
            return hs.filter(function (h) { return h.kind === 'file' && /\.(graphml|xml|sbgn|nwt|sbml)$/i.test(h.name); }).reduce(function (q, h) {
              return q.then(function () {
                var id = ours[h.path], top = h.path === h.name;   // top: a file of the folder itself, else of a folder inside it (its group)
                var no = id && id.indexOf('skip:') === 0 ? f.files[id] : null;   // read before and not a map (an .xml of another kind): read again only once it changes
                if (no) id = undefined;
                if (top && (!id || id === 'seen:' + h.name) && siteFiles[h.name] && !twice[h.name]) return siteEdited(f, h, siteFiles[h.name]);
                if (id ? !mine[id] : top && siteFiles[h.name.replace(/-\d+(\.[^.]+)$/, '$1')]) return;   // a site's map kept here
                var r = id ? mine[id] : null, w = r && f.files[r.id];
                if (r && r.hidden) return;
                return h.getFile().then(function (fl) {
                  if (r && w && fl.lastModified === w.mod && fl.size === w.size) return;
                  if (no && fl.lastModified === no.mod && fl.size === no.size) return;
                  return fl.text().then(function (t) {
                    // a file not written here: a map of its own only when no map of the reader's is this file (name and
                    // content), so their original beside the copy written here, or a map taken off the
                    // list, is left as it is
                    if (!id && mineMatch(h.name, t)) return;
                    var g = !id && !top ? h.path.slice(0, -h.name.length - 1) : undefined;   // a new file of a folder inside: in that group, made once the file is drawn as a map
                    return drawText(t).then(function (d) { if (g !== undefined) groupMade(g); return mineAdd(h.name, t, d, id || null, g); }, function (e) {
                      if (!id) folderFile('skip:' + h.path, { name: h.path, mod: fl.lastModified, size: fl.size }).catch(function (e) { failed("core.js syncFolder", e); });
                      throw e;
                    }).then(function (n) {
                      news = true;
                      return folderFile(n.id, { name: h.path, mod: fl.lastModified, size: fl.size });
                    });
                  });
                }).catch(function (e) { failed("core.js syncFolder", e); });   // not a map this viewer can draw: left out
              });
            }, Promise.resolve());
          });
        });
      }).then(function () { if (news) V.refreshMine(); }, function (e) { failed("core.js syncFolder", e); })
        .then(function () { return diskSync(null, true); })   // a map moved while the folder was not allowed (or before the folder followed the list): its file into its group's folder
        .then(function () { return fromAdopt(false); });   // copies from GitHub read in another browser (or after its data was cleared): their link from the folder's record (own.js)
    }
    // a file in the folder named as a site's map that this browser holds no change of and did not write (another
    // browser, a profile, site data cleared): read as that map edited when it differs from the site's own text; the
    // same text is no change. A change this browser holds is left as it is, and the file is never written by the scan
    function siteEdited(f, h, m) {
      var open = function () { return on && site && site.id === m.id; }, moved = function () { return open() && (undo.length || shared.dirty); };
      if (V.drafts[m.id] || f.files[m.id] || moved()) return;   // open with moves made here: those are left as they are, the file read at a later scan
      var url = graphmlOf(m), seen = f.files['seen:' + h.name], F = formatOfMap(m);
      if (!url) return;
      return h.getFile().then(function (fl) {
        if (seen && seen.mod === fl.lastModified && seen.size === fl.size) return;   // read before as no change: not fetched again
        var none = function () { return folderFile('seen:' + h.name, { name: h.name, mod: fl.lastModified, size: fl.size }); };
        return Promise.all([fl.text(), fetch(url, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw r.status; return r.text(); })]).then(function (r) {
          var t = r[0];
          if (t === r[1] || formatOfText(t) !== F) return none();   // the website's own text, or another format under its name
          if (V.drafts[m.id]) return;
          return drawText(t).then(function (d) {
            if (V.drafts[m.id] || moved()) return;   // edited here meanwhile: that is the newer
            return draftPut(m.id, { file: h.name, v: V.ver(m), text: t, svg: d.svg, width: d.width, height: d.height, at: fl.lastModified })
              .then(function () { return folderFile(m.id, { name: h.name, mod: fl.lastModified, size: fl.size }); })
              .then(function () {   // shown: drawn again from the folder's version, the editor opened again on it when editing
                var mm = V.byId[m.id] || m;
                if (open()) { editUnlock(); on = false; editMap(mm); } else if (V.current && V.current.id === m.id) V.put(V.current, true);
              });
          }, none);   // not a map this viewer can draw
        });
      }).catch(function (e) { failed("core.js siteEdited", e); });   // the site's text not read: tried again at the next scan
    }
    // a grouped picture drawn by the renderer as it is now (its stamp, data-drawn, put by the build and drawOwn): true or
    // false; null while the format's renderer is not loaded (unknown). A picture of other renderer code (an earlier
    // release, a drawing kept in this browser) is drawn again, never adopted: parts drawn after a change would differ
    // from the rest (arrowheads of another size beside the old ones)
    function ofRendererNow(F, svg) {
      var r = F && F.renderer && F.renderer();
      return r && r.drawnBy ? r.drawnBy(svg) === r.version() : null;
    }
    // the same for a text and its kept drawing, once the format's renderer is loaded: a promise of true when it is stale
    function drawnStale(t, svg) {
      var F = formatOfText(t);
      if (!F || !F.renderer) return Promise.resolve(false);
      return Promise.resolve(F.load()).then(function () { return ofRendererNow(F, svg) === false; }, function () { return false; });
    }
    // a reader's own map drawn for the list of own maps: as the build draws, with the role classes
    function drawText(t, g0, keep) {   // a reader's map, GraphML, CellDesigner or SBGN-ML, drawn its format's way (drawOwn); g0: a site SBGN-ML map's build GraphML; keep: 'adding' when the map is shown next
      var F = formatOfText(t), made = F && F.drawOwn(t, g0, keep);   // grouped: the editor's own drawing, taken as it is on entering edit (adopt)
      if (!made) return Promise.reject(new Error('not a GraphML, CellDesigner, SBGN-ML or SBML file'));
      return made.then(function (svg) {
        var w = svg.match(/ width="([\d.]+)" height="([\d.]+)"/);
        if (!w) throw new Error('not a map this viewer can draw');
        return { svg: svg, width: parseFloat(w[1]), height: parseFloat(w[2]) };
      });
    }
    function __run10() {   // run at start, in order (__start)
    msgSetup({ map: function () { return on ? name : ''; }, allow: allowFolder, editing: function () { return !!on; } });
    document.addEventListener('click', folderAsk, true);   // before the page's own handler starts editing
    if (canFolder && V.folderName()) folder().catch(function (e) { failed("core.js __run10", e); });   // the handle read ahead, for the press
    window.m2EditSave = function () { return keptHereOnly() && V.current === map ? function () { save(); } : null; };   // the map's right-click, first (atlas-app.html)
    }
    // the folder maps are saved to named in Settings; the folder to allow again (a map of the site edited with no token,
    // once a move is made, or the browser's question refused at the pencil): the Edit window's grey line until it is
    // allowed, its press asking the browser again (msgs.js); no window, a routine step. Kept in this browser only
    // is said by the bar at the map's top after about ten minutes of editing (atlas-app.html keepBar); nothing is asked at
    // the first change: where to keep the maps is asked when the person saves (save, m2EditSave)
    function localBox() {
      var show = !!(on && !(repo() && token()) && (folderRefused || (site && site.pending && (undo.length || site.fromDraft)))), fn = canFolder ? V.folderName() : '';
      sayFolder(fn && folderOk !== false ? fn : '');
      if (!fn || folderOk !== false || folderAsking) markOff('folder');   // the line lasts while the folder is not allowed, editing or not; none while the browser's question is open
      else if (show) markOn('folder', 'Press here to keep saving to ' + fn + '.', false);
    }
    // changes to the map being edited kept in this browser only (no token, no folder; a website map's draft or a map of
    // one's own): Cmd+S and the right-click's Save changes ask where to keep them (book/keeping.md, A quiet start)
    function keptHereOnly() { return !!(on && site && !token() && !(canFolder && V.folderName()) && (site.pending || (V.keepRisk && V.keepRisk(site)))); }
    function download() {   // the map's file as it is now, where the browser puts downloads
      var a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([src()], { type: 'application/xml' })); a.download = name; a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    }
    function conflict(s, body) {   // s: the map whose save GitHub refused as changed by someone else; body: the text that save sent
      if (site === s) stuck = true;   // a map opened since then saves as before
      var u = unsaved[s.id];
      if (u && u.site === s) body = u.text;   // left with moves after that save: those are the reader's version
      forget(s.id); learnt(s.path, 'changed'); delete unsaved[s.id];   // opened again, the map is read afresh from GitHub
      return joinOpen(s, body);
    }
    // the save clash: map s changed elsewhere since this page opened it (where: on GitHub, in another tab) is left as it
    // is there; the reader's version t is kept as a map of theirs right under it (own.js keepBeside), said, and editing
    // goes on in it. openSay: { id, t }, the same words said again while the copy (its list id) is open for editing,
    // until the reader's next change
    var openSay, rejoin;   // rejoin: a joined version being opened while the map stays editable (reopen)
    function __run45() {   // run at start, in order (__start)
    openSay = null; rejoin = null;
    }
    function sayOpen() { if (openSay && site && (site.id === openSay.id || (V.keyOf && site.id === V.keyOf(openSay.id)))) warn(openSay.t); }   // openSay.id: the copy's record id, listed under its key (its ID)
    function clashed(s, t, where) {   // t: the text last written, taken for the copy unless the map is still being edited (its moves since then too)
      if (s.clashed) return;
      s.clashed = true;
      var m0 = V.byId[s.id], n = m0 ? m0.topic || m0.title : name;
      return keepBeside(s.id, function () { return on && site === s ? src() : t; }, function (title, id, was) {
        openSay = { id: id, t: (n = was) + ' was changed ' + where + '. Yours is saved as ' + title + ', which you are now editing.' };
        warn(openSay.t);
        outboxDone(keyOf(s.id), null).then(waitShow);   // the reader's version is the copy now: the map's own record let go
      }).catch(function (e) {
        if (s.path && repo() && token()) { s.clashed = false; return joinOpen(s, t); }   // no copy made (a map of a kind that cannot be copied, GitHub refusing it): never a dead end, joined on GitHub
        warn('Not saved: ' + n + ' was changed ' + where + ' (' + String(e && e.message ? e.message : e).replace(/\.$/, '') + '). Download the map to keep your changes.');
      });
    }
    // A save of the map open refused as the file changed elsewhere (another tab, another device), or a clash with no copy
    // possible: the three versions joined by element (sendOne, merge.js), GitHub given the result, and editing goes on
    // from it: the map opened again on the joined version, moves made meanwhile joined in too (kept in the outbox, taken
    // up by the opening). Silent unless both changed the same item (a line until the next move). No connection: the
    // text waits in the outbox and is joined when it is sent
    function joinOpen(s, body) {
      var t = on && site === s ? src() : body, r = recOf(s, t), once = function () { return sendOne(r); };
      return outboxKeep(r).then(function () { return navigator.locks ? navigator.locks.request('atlas-outbox', once) : once(); }).then(function (x) {
        if (site === s) { s.clashed = false; stuck = false; }
        if (!x) return;   // a newer text kept meanwhile (another tab): sent by the next round
        sendOk();
        if (!(on && site === s)) { if (x.say) passSay(x.say, true); return; }
        s.sha = x.sha; s.saved = x.text;
        return settled().then(function () {
          if (!(on && site === s)) { if (x.say) passSay(x.say, true); return; }
          var now = src();
          if (x.text === t) { if (x.say) passSay(x.say, true); if (now === t) shared.dirty = false; else { clearTimeout(saveTimer); saveTimer = setTimeout(push, AUTOSAVE); } quiet(); return; }
          // the joined version holds changes made elsewhere: editing goes on from it, the map opened again (reopen)
          var m = V.current && V.current.id === s.id ? V.current : V.byId[s.id];
          if (x.say) passAfter = x.say;
          if (m) reopen(s, t, x, m);
          else {
            if (now !== t) keepJoined(s, t, x, now);
            clearTimeout(saveTimer); saveTimer = null; shared.dirty = false;
            if (x.say) { passAfter = null; passSay(x.say, true); }
          }
        });
      }, function (e) {
        if (site === s) { s.clashed = false; stuck = false; quiet(); }
        var why = sendWhy(e);
        if (why === 'other') warn('Not on GitHub, kept in this browser (' + e + ').'); else sendFailed(why);
      });
    }
    // moves made on t since the join (now) joined with GitHub's joined version x.text and kept in the outbox, taken up by
    // the opening; a join of those that fails keeps them on the version before, so their send joins again (and keeps the
    // other side as a copy) in place of writing over what was joined
    function keepJoined(s, t, x, now) {
      var j2 = joined(t, now, x.text);
      return outboxKeep(Object.assign(recOf(s, j2.text), j2.broken ? { sha: null, saved: t } : { sha: x.sha, saved: x.text }, { also: null })).catch(function (e) { failed("core.js joinOpen", e); });
    }
    // The joined version opened while the map stays editable (about 1.5 s, longer on a slow connection: GitHub read, the
    // file made into the editor's GraphML): moves made meanwhile are never lost (the outage test, 2 January 2027). Its
    // saves are held meanwhile (stuck: a save now would carry the text without the other side's change, and GitHub,
    // given x.sha, would take it); the moves made up to now go with the opening through the outbox; at the switch
    // (begin) a move made since, or one still under way, starts the opening again with it, and leaving the map keeps
    // them (stop)
    function reopen(s, t, x, m) {
      var now = src(), kept = now !== t ? keepJoined(s, t, x, now) : Promise.resolve();
      clearTimeout(saveTimer); saveTimer = null; shared.dirty = false; stuck = true;
      var r = rejoin = { site: s, snap: now,
        keep: function () { if (src() !== now) keepJoined(s, t, x, src()); },
        again: function () { (function w() { if (on && site === s && (drawing || drag || band || shared.typing)) return setTimeout(w, 100); if (on && site === s) reopen(s, t, x, m); })(); } };
      editUnlock(); forget(s.id);   // the map's GitHub version read afresh by the opening: the joined one
      kept.then(function () { if (rejoin === r && on && site === s) editMap(m); });
    }
    function settled() {   // a move still being drawn into the file, or a drag or an area still held: waited for, so src() holds it and no drag outlives the reopen (its node numbers are the old text's)
      return new Promise(function (res) { (function w() { if (drawing || drag || band) setTimeout(w, 100); else res(); })(); });
    }
    // the three versions of a map joined (merge.js): { text, real } where real is a clash to say (both changed the same
    // item, or the versions could not be joined: the reader's then, whole); a missing base (a file made by the first save) joins nothing
    function joined(base, ours, theirs) {
      var m = base == null ? { text: ours, broken: 'no version to start from' } : merge3(base, ours, theirs, shared.joinFits);   // joinFits: the formats' own steps after a join (sbgn.js)
      return { text: m.text, real: !!m.broken || m.clashes > 0, broken: m.broken };
    }
    // the other side of a clash kept, silently, as '<map> (other version)' under the map where it can be copied (own.js
    // keepOther), else left in the file's history; gives the line said
    function otherKept(id, n, j, other) {
      var line = function (title) {
        var kept = title ? 'saved as ' + title + '.' : 'in the map\u2019s history.';
        return j.broken ? n + ' also changed elsewhere and could not be joined. Yours is saved, the other is ' + kept
          : n + ' also changed elsewhere. Joined, yours kept where they differ. The other version is ' + kept;
      };
      return keepOther(id, other).then(line, function () { return line(null); });
    }
    // The error catcher: an error nobody caught while a map is edited (in a gesture, a key, a timer, a promise) is said in
    // one line with where it happened in the editor's sources (editor.js.map, fetched at the first error), and the map is
    // put back as it was after the last change that ended (good: its text, how many undo steps), drawn again, any drag
    // let go. Passed by: what the browser reports that is no fault of the page (a ResizeObserver loop, a fetch cut off by
    // leaving or a lost connection, another site's script). A second error within a second is said, not undone again
    var good, caughtAt, srcMap, PASSED, keptFrame;   // keptFrame: the text put back (here, or by undo and redo: the opening's text with negative places, taken as drawn, comes back as it was opened), drawn in its own frame (no shift) until it changes
    function __run46() {   // run at start, in order (__start)
    good = null, caughtAt = 0, srcMap = null, keptFrame = null;
    PASSED = /ResizeObserver loop|Failed to fetch|^no connection \(|Load failed|NetworkError|network connection was lost|appears to be offline|request timed out|access control checks|The operation was aborted|AbortError|^Script error\.?$/;
    addEventListener('error', function (e) { caught(e.error || e.message, e.filename); });
    addEventListener('unhandledrejection', function (e) { caught(e.reason, ''); });
    }
    // the file a map's GraphML was read from, kept with a point to go back to (the last good state, a map's history) and
    // put back with it, the format's own way (state.js F.base); none: nothing kept
    function baseKeep() { return shared.F.base ? shared.F.base.keep() : null; }
    function basePut(b) { if (b && shared.F.base) shared.F.base.put(b); }
    function goodNow() { good = { u: undoText(), n: undo.length, base: baseKeep(), at: map }; }
    function caught(err, file) {
      var msg = err && err.message ? err.message : String(err), stack = err && err.stack ? String(err.stack) : '';
      if (!on || PASSED.test(msg) || (err && err.name === 'AbortError')) return;
      if (!file) { var u = /([a-z][a-z0-9+.-]*:\/\/[^\s()]+?):\d+:\d+/.exec(stack); if (u) file = u[1]; }   // a rejection: where its stack starts
      if (file && file.indexOf(location.origin) !== 0) return;   // a browser extension's script, another site's
      var now = Date.now(), again = now - caughtAt < 1000;
      caughtAt = now;
      // put back only when something is under way or changed since the last change that ended: an error with the map as
      // it was (a background read, a redraw of that very state failing) leaves it alone, so a redraw that fails never loops
      var back = !again && good && good.at === map && (drag || band || shared.text !== (typeof good.u === 'string' ? good.u : good.u.g) || undo.length !== good.n);
      if (back) {
        drag = null; band = null; shared.tap = null; shared.loose = null; drawing = false;
        if (good.n < undo.length) { undo.length = good.n; if (undo.ts) undo.ts.length = Math.min(undo.ts.length, good.n); }
        var g = fromUndo(good.u);
        basePut(good.base);
        setText(g); shared.selN = []; shared.selP = []; shared.selE = []; shared.part = null;
        keptFrame = g;
        try { parse(); render(); paint(); } catch (e) { failed("core.js caught", e); }
      }
      // a fault inside the code (a reader's Python-like words, the script engine's own errors) is said in plain words, its
      // own words in the console only; a message written for the person (a refusal, a thrown text) is shown as it is
      var inner = /^[A-Z]\w*Error: |^Error constructing the DOM|^NamespaceError/.test(msg) || /^(TypeError|ReferenceError|RangeError|SyntaxError|InternalError)$/.test(err && err.name || '');
      var say = function (at) { console.warn('Editor error' + (at ? ' at ' + at : '') + ': ' + msg.split('\n')[0]); if (on) warn('Something went wrong' + (inner ? ': the editor could not make this change' : ' (' + msg.split('\n')[0] + ')') + (back ? '. The map is back to your last change.' : '.')); };
      where(stack).then(say, function () { say(''); });   // its place in the sources goes to the console, the person reads the message alone
    }
    function where(stack) {   // the first line of the stack in the editor's or a renderer's code, as file:line of its sources
      var m = /(https?:\/\/[^\s()]*\/editor\.js)(\?[^:\s()]*)?:(\d+):(\d+)/.exec(stack);
      if (!m) { var o = /\/([\w.-]+\.js)(\?[^:\s()]*)?:(\d+):\d+/.exec(stack); return Promise.resolve(o ? o[1] + ':' + o[3] : ''); }
      if (!srcMap) srcMap = fetch(m[1] + '.map' + (m[2] || '')).then(function (q) { if (!q.ok) throw new Error(q.status); return q.json(); });
      srcMap.catch(function () { srcMap = null; });
      return srcMap.then(function (sm) { return mapped(sm, +m[3], +m[4]) || 'editor.js:' + m[3]; }, function () { return 'editor.js:' + m[3]; });
    }
    function mapped(sm, line, col) {   // a source map's place for a line and column of the built file (both from 1), as file:line
      var B = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/', lines = sm.mappings.split(';'), f = 0, l = 0, best = null;
      for (var i = 0; i < line && i < lines.length; i++) {
        var c = 0;
        lines[i].split(',').forEach(function (seg) {
          if (!seg) return;
          var d = [], v = 0, sh = 0;
          for (var k = 0; k < seg.length; k++) { var x = B.indexOf(seg[k]); v += (x & 31) << sh; if (x & 32) sh += 5; else { d.push(v & 1 ? -(v >> 1) : v >> 1); v = 0; sh = 0; } }
          c += d[0];
          if (d.length > 3) { f += d[1]; l += d[2]; if (i === line - 1 && c <= col - 1) best = [f, l]; }
        });
      }
      return best ? String(sm.sources[best[0]]).split('/').pop() + ':' + (best[1] + 1) : '';
    }
    var ghWant;   // the token field wanted again (a refused token); set in __run24b
    function askedBefore() {   // a browser driven by a test counts as answered unless it sets atlas-where-test (tests/first-visit.js)
      try { return !!localStorage.getItem('atlas-where-asked') || (navigator.webdriver && !localStorage.getItem('atlas-where-test')); } catch (e) { return true; }
    }
    function markAsked() { try { localStorage.setItem('atlas-where-asked', '1'); } catch (e) { failed("core.js markAsked", e); } }
    // what the token field says: the token's kind, with GitHub's page that makes one, the repositories and the permissions
    // the editor uses (saving into the data, starting the site's build); a classic token (ghp_) is warned of, not refused,
    // as it reaches every repository of its owner
    function tokHow() {
      var r = [repo(), siteRepo()].filter(function (x, k, a) { return x && a.indexOf(x) === k; });
      return 'A <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">fine-grained token</a>' + (r.length ? ' for ' + r.map(function (x) { return escTok(x); }).join(' and ') : '') + ', with Contents and Actions read and write. It stays in this browser.';
    }
    function escTok(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }
    function tokWatch(input, note) {   // the warning under a field while a classic token is in it
      var f = function () { note.hidden = !/^ghp_/.test(input.value.trim()); };
      input.addEventListener('input', f); f();
    }
    function tokClassic() { return 'This is a classic token: it can reach every repository of your account. A fine-grained token for these repositories alone is safer.'; }
    function ghAgain() { ghWant = true; ghForm(true); }   // direct: the refused token may still be stored, so buttons() would not count this a visitor
    function ghForm(show) {   // the token field: shown while editing a map of this site with no token
      var f = box.querySelector('#m2-ed-gh');
      f.hidden = !show;
      if (show) f.querySelector('.m2-set-note').innerHTML = tokHow();
      box.querySelector('#m2-ed-gh-off').hidden = show || !repo();   // from every place (GitHub, a folder, this browser), but not beside the token field, the way to GitHub there
    }

    // only what went wrong is said: nothing while things work (no save messages, no save time or mark by the title: when
    // and how a map is saved is the system's concern). A trouble lasts until the next thing that works (quiet).
    function warn(t) { say(t); }   // said in its place (msgs.js): a window, the Edit window's line, a note by the pointer, or nothing
    function note() { if (buildRefused) { msgSettle(); return warn(buildNote()); } quiet(); }   // a step that worked: nothing said, a warning before it cleared; a build refused stays said
    function quiet() {   // while disconnected with the map's moves kept in this browser only, that stays said in place of nothing
      msgSettle();
      if (offSay && on && site && site.pending && !token()) warn(offSay);   // said nowhere (the person's own choice), kept as the state now
    }

    // the layout tools (renderers/layout/layout.js, its own master since it was unlinked from the layout skill it began
    // as), run on the map's text; only the numbers they change are written back (tidy), so the rest stays byte for byte.
    // One undo step. Checked by tests/layout-compare.js: layout.tidy(text, what, ids, keepPorts)
    var lay;
    function __run12() {   // run at start, in order (__start)
    lay = null;
    }
    function layout(quiet) {   // quiet: a load in the background, its failure said only to a caller that asked for it since
      if (lay) { if (!quiet) lay.asked = true; return lay; }
      var p = lay = new Promise(function (res, rej) {
        if (window.layout) return res(window.layout);
        var s = document.createElement('script');
        s.src = V.renderers + 'layout/layout.js' + (V.codeVer ? V.codeVer('layout/layout.js') : V.build); s.onload = function () { res(window.layout); window.dispatchEvent(new Event('m2-layout')); }; s.onerror = function () { rej('layout tools not found'); };
        document.head.appendChild(s);
      });
      p.asked = !quiet;
      p.catch(function (e) { if (lay === p) lay = null; if (p.asked) warn('Part of the editor did not load. Reload the page (layout tools).'); });
      return lay;
    }
    function layTool(what, ids, same) {   // not tool: create.js's palette sign in hand, of the same scope, replaced it (Snap map to grid and Pack would fail); a promise once it runs
      if (!on || V.current !== map || !shared.text) return;   // same: part of the change just made (its undo step)
      if (!same) quiet();
      var uAt = undo.length, uTop = undo[uAt - 1];   // the step it belongs to (render may write the same text in other numbers first)
      var m0 = map;
      return Promise.all([layout(), sbpy()]).then(function (q) {
        if (!on || map !== m0) return;   // the map left meanwhile
        if (same && (undo.length !== uAt || undo[uAt - 1] !== uTop)) return;   // undone or another change meanwhile
        // the layout tools grow a compartment round all it holds, which would take an edge member inside: what crosses a
        // compartment's border is taken out of it for the run and put back after, its compartment then grown only so far
        // that it crosses again (grown), so every member keeps its place
        var L = q[0], N = q[1], out = [], t1 = shared.text, before = boxesBefore(boxOf);
        nodes2.forEach(function (n, k) {
          var p = n.up;
          if (p != null && nodes2[p].comp && !placed(k) && overlap(boxOf(k), boxOf(p)) && !inBox(boxOf(k), boxOf(p))) out.push([n.id, nodes2[p].id]);
        });
        out.forEach(function (m) { t1 = N.moveInto(t1, [[m[0], null]]); });
        var R = what === 'grid' && railed.length && rings() || [], hold = { nodes: [], lines: [] };   // a circle's members and its own lines stay on it
        R.forEach(function (c) { if (c && c.m) hold.nodes = hold.nodes.concat(c.m); });
        var own2 = what === 'grid' ? (tidyFix || []).map(function (f) { return f(); }).filter(Boolean) : [];   // a part's own grid (circles.js: a circle's partners on its rings): kept out of the square grid, placed after
        own2.forEach(function (o) { hold.nodes = hold.nodes.concat(o.ids); });
        if (hold.nodes.length) hold.lines = edges2.filter(function (e) { return bendLocked(e.id); }).map(function (e) { return e.id; });
        var r = L.tidy(t1, what, ids || [], shared.F.engineCd, { grid: gridSet.step, route: lineStep(), hold: hold, joined: !!shared.F.snapJoined });   // Snap map to grid on Grid size, bend points on the line step
        var own = what === 'grid' && shared.F.snapOwn ? shared.F.snapOwn(gridSet.step) : null;   // the format's objects outside the network (CellDesigner: free texts, background images) put on the grid in the same step
        if (r[1] <= 0 && !own && !own2.some(function (o) { return o.moves(); })) return;   // nothing it applies to, or nothing to change: nothing said
        var t2 = r[1] > 0 ? r[0] : t1;
        out.slice().reverse().forEach(function (m) { t2 = N.moveInto(t2, [m]); });
        if (!same) remember(false);
        if (own) own();
        var keepSel = same ? shared.selN.map(function (i) { return nodes2[i].id; }) : [];
        setText(t2); parse(); shared.selN = []; shared.selP = []; shared.selE = []; shared.dirty = true;
        own2.forEach(function (o) { o.place(); });
        if (keepSel.length) nodes2.forEach(function (n, k) { if (keepSel.indexOf(n.id) >= 0) shared.selN.push(k); });
        if (out.length) {
          var at = {}; nodes2.forEach(function (n, k) { at[n.id] = k; });
          setBoxes(grown(out.map(function (m) { return at[m[0]]; }), boxOf, function (k) { return before[nodes2[k].id] || boxOf(k); }, function () { return false; }));
          refit(out.map(function (m) { return m[0]; }));
        }
        if (what === 'grid') onNeighbour(new Set(points.map(function (p, i) { return i; })), 0.5);   // two bend points snapped onto one place, or onto the line's end: one kept
        render(); paint(); changed();
      }).catch(function (e) { warn('Not done (' + (e && e.message ? e.message.split('\n').slice(-2).join(' ') : e) + ').'); });
    }
    function snapMap() { layTool('grid', []); }
    function pack(ids) {
      layTool('pack', ids);
    }
    function __run13() {   // run at start, in order (__start)
    box.querySelector('#m2-ed-tidy-grid').addEventListener('click', snapMap);
    }
    function outerComplex(i) {   // the outermost complex round node i (itself included), or null: the layout tools pack a complex inside another
      var c = null;   // with it, and one packed alone would land where the outer's packing puts it, over its neighbours
      for (var u = i; u != null; u = nodes2[u].up) if (nodes2[u].shape.kind === 'Complex') c = u;
      return c;
    }
    function __run14() {   // run at start, in order (__start)
    box.querySelector('#m2-ed-tidy-pack').addEventListener('click', function () { pack(shared.selN.map(function (i) { var c = outerComplex(i); return nodes2[c == null ? i : c].id; })); });
    }

    // the file read: every y:Geometry and y:Point in document order, which is also their order in the text
    function parse(back) {   // back: after an undo or redo
      if (shared.F.parsing) shared.F.parsing(back ? 'back' : 'follow');   // the format's own first (SBGN-ML: a change that turned the file, the GraphML made again from it)
      var pd = preDoc.filter(function (x) { return x.text === shared.text; })[0];   // read ahead, each used once
      preDoc = preDoc.filter(function (x) { return x !== pd; });
      var R = GE.read(shared.text, { doc: pd ? pd.doc : null, cd: shared.F.engineCd });
      doc = R.doc; docText = shared.text; geos = R.geos; points = R.points; nodes2 = R.nodes; edges2 = R.edges; shared.procs = R.procs;
      parseFix.forEach(function (f) { f(); });
    }
    function realizerOf(el) { return GE.realizerOf(el); }   // the node's own yEd realizer (of a group: the one shown)
    // after a move of nodes (a drag, the keys): each function given the nodes moved (their indices) puts what it keeps in
    // place (a terminal back onto its submap's border, create.js), in the same undo step
    var moveFix, parseFix, keyTake, paintFix, snapFix, gridFix, tidyFix, bendGuideFix, commitFix, madeFix, bendLocks, ownSels, railed, ownGroup, ownClips;
    function __run15() {   // run at start, in order (__start)
    moveFix = [], parseFix = [], paintFix = [], snapFix = [], gridFix = [], tidyFix = [], bendGuideFix = [], commitFix = [], madeFix = [], bendLocks = []; ownSels = []; railed = []; ownGroup = []; ownClips = [];   // railed: a node a part keeps on its own line (a circle's member, circles.js), offered neither Put on line nor Take off line
      // ownSels: a part's own element selected (a circle, circles.js), the map's block in the Edit window hidden (create.js palShow)
      // ownClips: a part's own element copied as itself while selected alone (a circle, circles.js), each { out(P), del(), put(c, dx, dy), why(c) }:
      // the copy (null when none; P a right click, over it), Cut's removal, the paste moved by dx, dy (one undo step), why it cannot go in
      // ownGroup: a format's own objects selected beside the network (CellDesigner's free texts, cdcreate.js), each
      // { any(), clear(), area(a, c), all(), press(P), unpick(), keep(), live(d), move(dx, dy) }: let go, taken by an area or
      // Select all, a press on one of them moving the whole selection, kept when Shift adds to it, drawn where a drag takes
      // the selection (d, null when none), moved with it in the same undo step
      // bendLocks: a part's lines whose bend points are its own (circles.js), neither drawn nor taken by a press   // parseFix: after the nodes are read, a format's part adds what moves with what (create.js terminals)
    keyTake = [];
    }   // an arrow key on the selection taken by a part of its own (create.js: a terminal round its submap): f(d, the key's event) true when taken
    function fixMoved(set, alone) {   // alone: moved with Shift. A fix may reorder the nodes (a tag joining a submap): the
      // moved set and the selection kept by id
      var ids = [], sel = shared.selN.map(function (i) { return nodes2[i].id; });
      set.forEach(function (i) { ids.push(nodes2[i].id); });
      moveFix.forEach(function (f) { f(set, alone); });
      set.clear(); shared.selN = [];
      nodes2.forEach(function (n, i) { if (ids.indexOf(n.id) >= 0) set.add(i); if (sel.indexOf(n.id) >= 0) shared.selN.push(i); });
    }
    function num(el, a) { return parseFloat(el.getAttribute(a)); }
    function boxOf(i) { var g = geos[nodes2[i].ag]; return [num(g, 'x'), num(g, 'y'), num(g, 'width'), num(g, 'height')]; }
    function fmt(v) { return GE.fmt(v); }

    // the move: new x and y for some y:Geometry and y:Point, written into the text in one pass, the rest untouched
    function write(g, p) {
      var same = docText === shared.text;   // the elements of doc got these numbers already (move)
      setText(GE.place(shared.text, g, p));
      if (same) docText = shared.text;
    }
    function moving(alone) {   // what a move of the selection moves: nodes (a group with what it holds) and bend points;
      // alone (Shift with a drag, to move a node without its content): the
      // nodes selected without what they hold
      var all = new Set();
      // a process glyph never moves by itself (as in CellDesigner, where a process
      // cannot be moved itself): it stays midway on its segment, which moves by its anchor (bend) points and its ends; it goes only with
      // a group that holds its whole reaction
      shared.selN.forEach(function (i) { if (shared.F.square(nodes2[i].id) == null) all.add(i); nodes2[i].inside.forEach(function (c) { if (!alone || nodes2[c].sub === i) all.add(c); }); });   // a submap's terminals go with it even alone
      var ps = new Set(twinsOf(shared.selP));
      shared.selE.forEach(function (k) { edges2[k].pts.forEach(function (p) { ps.add(p); }); });
      edges2.forEach(function (e) { if (all.has(e.s) && all.has(e.t)) e.pts.forEach(function (p) { ps.add(p); }); });
      return { n: all, p: ps, dx: 0, dy: 0 };
    }
    // a sharp corner on a curved line is kept as two points half a unit apart (sbgn_edit bendKinds, yEd's Quadratic
    // curve): the two move and go as one bend point
    function twinsOf(list, lineOf) {   // lineOf: a Map from a point to the first line holding it, when the caller asks for many (paint)
      var out = list.slice();
      list.forEach(function (pi) {
        var k = lineOf ? (lineOf.has(pi) ? lineOf.get(pi) : -1) : edges2.findIndex(function (e) { return e.pts.indexOf(pi) >= 0; }), e = edges2[k], pl = e && e.path && e.path.parentNode;
        if (!pl || pl.localName !== 'QuadCurveEdge') return;
        var j = e.pts.indexOf(pi), X = num(points[pi], 'x'), Y = num(points[pi], 'y');
        [e.pts[j - 1], e.pts[j + 1]].forEach(function (o) { if (o != null && out.indexOf(o) < 0 && Math.hypot(num(points[o], 'x') - X, num(points[o], 'y') - Y) <= 1.01) out.push(o); });
      });
      return out;
    }
    function movedIds(sets) { var a = []; sets.n.forEach(function (i) { a.push(nodes2[i].id); }); return a; }
    // what holds what, freely changed, on every format (the member's place and the compartment rules
    // as in the SBGN editor). A compartment's member is inside (its box fully in) or on the edge
    // (crossing the border, a membrane protein half out), read from geometry when a drag starts; a plain drag or the keys
    // (Layout and Full) keep that: an inside member pushed against the border grows the compartment, keeping PAD from its
    // inner line; an edge member moves freely along and across the edge, the compartment growing only to keep it crossing,
    // and dragged inward it goes fully inside freely; the state read at drag start holds until release, so in one drag it
    // may cross the whole compartment and still come out on the far edge; released fully inside it is an inside member
    // (back onto the edge only with Shift); a member
    // another tool left fully outside is left as it is. With Shift (to move a node without its content, breaking the connection) a node
    // moves by itself and changes its state: dropped crossing the border it is on the edge, fully inside it is inside, and
    // in Full only, fully outside, it leaves for the innermost compartment holding its whole box, or none; in Layout the
    // drag is held where it still overlaps (tether) and nothing grows. A compartment or complex moved with Shift (Full)
    // lets go of what no longer overlaps it (a complex: of what is no longer fully inside). A complex holds its members
    // fully: a drag grows it, only Shift in Full lets one leave. An edge member crossing into a neighbouring compartment
    // still belongs to its own. Layout editing never changes what holds what; in Full a free node
    // dragged fully into a compartment joins it (also one deeper inside its own), a compartment resized lets go of what no
    // longer overlaps it and leaves its own holder once resized past its edge, a compartment moved past its holder's edge
    // grows the holder, and a compartment whose box changed (drawn, moved, resized) takes in every compartment and glyph
    // whose whole box it newly holds, with what is inside, also one that held it once it has left it. regroup puts
    // nothing into a complex: a glyph dropped on one joins it after (joinPlan, create.js); processes and logic gates are
    // never taken in, only let go to a compartment already round them; a CellDesigner glyph or gate the same, cd_edit
    // placing it again.
    function full() { return V.level === 'full'; }
    function inBox(b, c) { return H.inBox(b, c); }   // holding.js
    function overlap(b, c) { return H.overlap(b, c); }
    function under(i, a) { return hm().under(i, a); }   // a holds i, at any depth
    function notIn(i) { return hm().notIn(i); }   // neither the node nor what it holds
    function placed(i) { return hm().placed(i); }   // a node the file's engine places itself, never taken in or out by a move (CellDesigner's process glyphs and gates, holding.js)
    function holder(b, not, B) { return hm().holder(b, not, B); }   // the innermost compartment whose box holds box b fully, none for which not() holds
    function tops(set, alone) { return hm().tops(set, alone); }   // the nodes a move grows round: those not moving with their holder; with Shift only compartments (rule 2)
    // an inside member's least space to its compartment's inner line (inside CellDesigner's double border, clear of a
    // compartment's name) when a drag grows the compartment round it (PAD in grown):
    // its value Settings' Compartments padding (the viewer writes the key), 12 by default, 0 to 64 in steps of 4; a
    // compartment inside another the same, from its outer line (its box) to the holder's inner line (CellDesigner: inside
    // the membrane, the inset its thickness gives); a value off the steps (an older 10) read as the default; a complex's room
    // its Complex padding: As Repack (layout.js room, what Pack leaves: the sides, top and bottom, or NAMED over a name
    // inside) or a number on every side, the name's own height added (cxRoom)
    var PAD_KEY;
    function __run16() {   // run at start, in order (__start)
    PAD_KEY = 'atlas-edit-padding';
    }
    function pads() {
      var p = {}; try { p = JSON.parse(localStorage.getItem(PAD_KEY) || '{}') || {}; } catch (e) { failed("core.js pads", e); }
      var ok = function (v, m) { return typeof v === 'number' && v >= 0 && v <= m && v % 4 === 0; };
      return { comp: ok(p.comp, 64) ? p.comp : 12, cx: ok(p.cx, 32) ? p.cx : 'repack' };
    }
    // what holds what (holding.js, the engine the rules live in), bound to the map as the editor reads it now: its nodes,
    // their boxes, what each draws round its box, the paddings of Settings
    // (made again only when the map's node list or format changes; the paddings read when used)
    var hmOf;
    function hm() {
      if (hmOf && hmOf.nodes === nodes2 && hmOf.cd === shared.F.engineCd) return hmOf.H;
      var M = { nodes: nodes2, box: boxOf, ext: extOf, cd: shared.F.engineCd, get pad() { return pads().comp; }, get cx() { return pads().cx; }, get room() { return window.layout && window.layout.room; } };
      hmOf = { nodes: nodes2, cd: M.cd, H: H.make(M) };
      return hmOf.H;
    }
    // the holders grown round a change of places (holding.js grown, its rules there)
    function grown(ks, B, B0, moving, away) { return hm().grown(ks, B, B0, moving, away); }
    function extOf(k, b) {   // what node k draws round box b (its labels, units of information, a multimer's second outline), as layout.js extent() measures it for the fit's room(): [x0, y0, x1, y1]
      var L = window.layout, g = boxOf(k);
      if (!L || !L.extent) return [b[0], b[1], b[0] + b[2], b[1] + b[3]];
      var e = L.extent(nodes2[k].el);
      return [b[0] + e[0] - g[0], b[1] + e[1] - g[1], b[0] + b[2] + e[2] - g[0] - g[2], b[1] + b[3] + e[3] - g[1] - g[3]];
    }
    // yEd draws a group round what it holds with its Insets and BorderInsets (yEd's auto bounds): on a GraphML map the
    // holders of ids (and those round them) get the BorderInsets that make that box the one saved, an Insets lowered
    // where an inside member now sits closer, as the fit's room() measures it (layout.js's tidy 'fit'); an edge
    // member is left out (yEd will draw its group round it). CellDesigner and SBGN-ML files
    // keep no insets
    // before (optional, every node's box before the change, by id): a group that moved whole, its members by the same
    // step and every size kept, keeps the insets its file gives (a file comes back whole)
    function refit(ids, before) {
      if (!shared.F.insets || !ids.length) return;   // F.insets: the GraphML edited keeps yEd's group insets
      var want = new Set(), at = {};
      nodes2.forEach(function (n, k) { at[n.id] = k; });
      ids.forEach(function (id) { for (var u = at[id]; u != null; u = nodes2[u].up) if (nodes2[u].kids.length && nodes2[u].el.getAttribute('yfiles.foldertype') === 'group') want.add(u); });
      var t0 = shared.text;
      want.forEach(function (u) {
        var n = nodes2[u], b = boxOf(u), x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        if (before && wholeMove(u, before)) return;
        n.kids.forEach(function (k) { if (!inBox(boxOf(k), b)) return; var e = extOf(k, boxOf(k)); x0 = Math.min(x0, e[0]); y0 = Math.min(y0, e[1]); x1 = Math.max(x1, e[2]); y1 = Math.max(y1, e[3]); });
        if (x0 === Infinity) return;
        var need = [x0 - b[0], y0 - b[1] - n.lab.t, b[0] + b[2] - x1, b[1] + b[3] - y1 - n.lab.b].map(function (v, j) { return v - n.ins[j]; });
        var ins = n.ins.map(function (v, j) { return need[j] < 0 ? Math.max(v + need[j], 0) : null; }), bins = need.map(function (v) { return Math.max(v, 0); });
        insetsOf(n.id, ins, bins);
      });
      if (shared.text !== t0) parse();
    }
    function wholeMove(u, before) {   // group u and each of its members moved by one step, no size changed
      var b0 = before[nodes2[u].id], b = boxOf(u);
      if (!b0) return false;
      var dx = b[0] - b0[0], dy = b[1] - b0[1], same = function (k) {
        var p = before[nodes2[k].id], q = boxOf(k), e = 1e-6;
        return !!p && Math.abs(q[0] - p[0] - dx) < e && Math.abs(q[1] - p[1] - dy) < e && Math.abs(q[2] - p[2]) < e && Math.abs(q[3] - p[3]) < e;
      };
      return same(u) && nodes2[u].kids.every(same);
    }
    function insetsOf(id, ins, bins) { setText(GE.insets(shared.text, id, ins, bins)); }   // the y:Insets (null: kept) and y:BorderInsets of node id's realizer shown, written into the text
    function setBoxes(nb) {   // boxes written into the text (node index -> [x, y, w, h]), the map read again
      var at = {};
      Object.keys(nb).forEach(function (k) { at[nodes2[+k].ag] = nb[k].map(fmt); });
      if (!Object.keys(at).length) return;
      setText(GE.boxes(shared.text, at));
      parse(); shared.dirty = true;
    }
    // the new holders after a change of places, Full editing only (holding.js regroup, its rules there)
    function regroup(how, set, B, B0) { return hm().regroup(how, set, B, B0); }
    // the new holders written into the GraphML (sbgn_edit.moveInto, the master of moving a GraphML node into another), the
    // map read again with the selection kept (by id: moveInto may reorder what a group's graph holds); then a glyph
    // dropped on a complex put into it (arg.join, the ids moved: joinPlan, create.js) and the holders grown round what
    // moved (arg.grow: the ids grown round, arg.before: every node's box before, by id, arg.moving: the ids that moved, arg.away: the drag's furthest moves, grown);
    // all in the undo step taken before. A CellDesigner file that cannot hold the change (cd_edit.nestCheck, a species
    // dropped on a complex) is not changed: refused(), nothing said. An undo while it waits stops it
    // a compartment whose holder changed (taken in, let go, made from the palette) is drawn behind a sibling it partly
    // overlaps when larger, in front when smaller (sbgn_edit.stack, the order in the file); a compartment moved or
    // resized within the same holder keeps its place in the order, changed then only by Bring forward and Send
    // backward; not on CellDesigner maps
    function stackComps(ids) {   // in Full editing (Layout keeps the file's order), GraphML and SBGN-ML maps (sbgn_edit loaded at the start, begin)
      var S = shared.F.stackComp;   // the format's writing of a compartment's order (F.stackComp); none on CellDesigner maps
      if (!S || !full()) return;
      var t2 = shared.text, at = {};
      nodes2.forEach(function (n, i) { at[n.id] = i; });
      ids.forEach(function (id) { var i = at[id]; if (i != null && nodes2[i].comp) t2 = S(t2, id); });
      if (t2 === shared.text) return;
      var keep = shared.selN.map(function (i) { return nodes2[i].id; }); setText(t2); parse(); shared.dirty = true;
      shared.selN = []; nodes2.forEach(function (n, i) { if (keep.indexOf(n.id) >= 0) shared.selN.push(i); });
    }
    function settle(out, arg, done, refused) {
      var moves = [], at = {};
      nodes2.forEach(function (n, i) { at[n.id] = i; });
      out.forEach(function (t, i) { moves.push([nodes2[i].id, t == null ? null : nodes2[t].id]); });
      var why = moves.length && shared.F.nestWhy ? shared.F.nestWhy(moves) : null;   // what the file cannot hold (F.nestWhy, CellDesigner)
      if (why) return refused(why);
      var jp = arg.join && arg.join.length ? joinPlan(arg.join, moves.map(function (m) { return m[0]; })) : { joins: [], why: '' };   // a glyph dropped on a complex: its member (create.js)
      if (jp.why) return refused(jp.why);
      // a member that left its complex written the format's own way (F.leave, CellDesigner), the map read again
      var leftComplex = function () {
        var sel = shared.selN.map(function (i) { return nodes2[i].id; });
        if (!shared.F.leave || !shared.F.leave(moves)) return;
        parse(); shared.dirty = true;
        var ix = {}; nodes2.forEach(function (n, i) { ix[n.id] = i; });
        shared.selN = sel.filter(function (id) { return ix[id] != null; }).map(function (id) { return ix[id]; });
      };
      var rest = function () {
        leftComplex();
        var cids = joinDo(jp.joins);
        if (arg.grow && arg.grow.length) {
          var idx = {}, mvd = {}; nodes2.forEach(function (n, i) { idx[n.id] = i; }); (arg.moving || []).forEach(function (id) { mvd[id] = 1; });
          var gb = grown(arg.grow.map(function (id) { return idx[id]; }).filter(function (i) { return i != null; }), boxOf,
            function (k) { return (arg.before && arg.before[nodes2[k].id]) || boxOf(k); }, function (k) { return !!mvd[nodes2[k].id]; }, arg.away);
          setBoxes(gb);
        }
        stackComps(moves.map(function (m) { return m[0]; }));   // compartments whose holder changed: the smaller in front where they partly overlap (sbgn_edit.stack)
        refit((arg.moving || []).concat(moves.map(function (m) { return m[0]; })), arg.before);   // yEd's box the one saved; a group moved whole keeps its insets
        done(); joinPack(cids);   // the complexes that took a member packed, in this undo step
      };
      if (!moves.length) return rest();
      var t0 = shared.text;
      sbpy().then(function (N) {
        if (shared.text !== t0) return;   // changed meanwhile (an undo): nothing written on top of it
        var t2 = shared.text, left = moves.slice();
        for (var r = 0; left.length && r <= moves.length; r++) left = left.filter(function (m) { try { t2 = N.moveInto(t2, [m]); return false; } catch (e) { return true; } });   // one put into another that leaves it later: after it
        if (left.length) { warn('Not moved into or out of the compartment: ' + left.map(function (m) { return m[0]; }).join(', ') + '.'); return rest(); }
        var ids = shared.selN.map(function (i) { return nodes2[i].id; }), es = shared.selE.map(function (k) { return edges2[k].id; });
        var ps = shared.selP.map(function (pi) { var k = edges2.findIndex(function (e) { return e.pts.indexOf(pi) >= 0; }); return k < 0 ? null : [edges2[k].id, edges2[k].pts.indexOf(pi)]; });
        setText(t2); parse(); shared.dirty = true; shared.part = null;
        var byN = {}, byE = {}; nodes2.forEach(function (n, i) { byN[n.id] = i; }); edges2.forEach(function (e, k) { byE[e.id] = k; });
        shared.selN = ids.filter(function (id) { return byN[id] != null; }).map(function (id) { return byN[id]; });
        shared.selE = es.filter(function (id) { return byE[id] != null; }).map(function (id) { return byE[id]; });
        shared.selP = ps.filter(function (x) { return x && byE[x[0]] != null && edges2[byE[x[0]]].pts[x[1]] != null; }).map(function (x) { return edges2[byE[x[0]]].pts[x[1]]; });
        rest();
      }).catch(function (e) { warn('Not moved into or out of the compartment (' + (e && e.message || e) + ').'); rest(); });
    }
    // an edge of a compartment under the pointer (5 px on screen), or a handle of one selected, or of a node that can be
    // resized selected in the full editor (sizable, create.js: the format's part says which): which sides it moves
    function handleAt(P, only) {   // a handle of a compartment or a sizable node selected (only: sizable nodes alone)
      var hs = Math.max(HANDLE / 2, 4 / V.z), best = null;
      shared.selN.forEach(function (i) {
        if (!(only ? sizable(i) : nodes2[i].comp || sizable(i)) || best) return;
        var b = bx(i), off = 3.3, L = b[0] - off, Tp = b[1] - off, R = b[0] + b[2] + off, B = b[1] + b[3] + off, u = beadDir(i), Q = u ? unturn(P, b, u) : P;
        [[L, Tp, 'lt'], [(L + R) / 2, Tp, 't'], [R, Tp, 'rt'], [L, (Tp + B) / 2, 'l'], [R, (Tp + B) / 2, 'r'], [L, B, 'lb'], [(L + R) / 2, B, 'b'], [R, B, 'rb']].forEach(function (q) {
          if (!best && Math.abs(Q[0] - q[0]) <= hs && Math.abs(Q[1] - q[1]) <= hs) best = { c: i, s: q[2], u: u };
        });
      });
      return best;
    }
    function handleSpot(P) {   // a handle of any node selected, sizable or not (handleAt: those a drag resizes)
      var hs = Math.max(HANDLE / 2, 4 / V.z);
      return shared.selN.some(function (i) {
        var b = bx(i), off = 3.3, L = b[0] - off, Tp = b[1] - off, R = b[0] + b[2] + off, B = b[1] + b[3] + off, u = beadDir(i), Q = u ? unturn(P, b, u) : P;
        return [[L, Tp], [(L + R) / 2, Tp], [R, Tp], [L, (Tp + B) / 2], [R, (Tp + B) / 2], [L, B], [(L + R) / 2, B], [R, B]].some(function (q) { return Math.abs(Q[0] - q[0]) <= hs && Math.abs(Q[1] - q[1]) <= hs; });
      });
    }
    function layoutOnly(t) { return 'Only the layout is edited here: ' + t; }   // the start of the edit panel's line (create.js lvlNote)
    function edgeAt(P, any) {   // any: a compartment not selected too (a click on its border selects it)
      var T = 5 / V.z, best = handleAt(P);
      if (best) return best;
      nodes2.forEach(function (n, i) {
        if (!n.comp || (!any && shared.selN.indexOf(i) < 0)) return;   // a compartment selected first: a drag that moves the map never resizes one
        var b = bx(i);
        if (P[0] < b[0] - T || P[0] > b[0] + b[2] + T || P[1] < b[1] - T || P[1] > b[1] + b[3] + T) return;
        var s = (Math.abs(P[0] - b[0]) <= T ? 'l' : Math.abs(P[0] - b[0] - b[2]) <= T ? 'r' : '') + (Math.abs(P[1] - b[1]) <= T ? 't' : Math.abs(P[1] - b[1] - b[3]) <= T ? 'b' : '');
        if (s && (!best || b[2] * b[3] < best.area)) best = { c: i, s: s, area: b[2] * b[3] };
      });
      return best;
    }
    function resizeCursor(s, u) {
      if (u) {   // a turned square's handle: the cursor of the way it points on screen
        var x = /l/.test(s) ? -1 : /r/.test(s) ? 1 : 0, y = /t/.test(s) ? -1 : /b/.test(s) ? 1 : 0, g = ((Math.atan2(x * u[1] + y * u[0], x * u[0] - y * u[1]) * 180 / Math.PI) % 180 + 180) % 180;
        return g < 22.5 || g >= 157.5 ? 'ew-resize' : g < 67.5 ? 'nwse-resize' : g < 112.5 ? 'ns-resize' : 'nesw-resize';
      }
      return s === 'l' || s === 'r' ? 'ew-resize' : s === 't' || s === 'b' ? 'ns-resize' : s === 'lt' || s === 'rb' ? 'nwse-resize' : 'nesw-resize'; }
    function resized(d, P, snapOn) {   // the box of the compartment resized, its sides moved by the drag
      var b = d.rs.b0, s = d.rs.s, x0 = b[0], y0 = b[1], x1 = b[0] + b[2], y1 = b[1] + b[3], dx = P[0] - d.x, dy = P[1] - d.y;
      var g = function (v) { return snapOn ? Math.round(v / gridSet.step) * gridSet.step : Math.round(v); };
      if (/l/.test(s)) x0 = g(x0 + dx); if (/r/.test(s)) x1 = g(x1 + dx);
      if (/t/.test(s)) y0 = g(y0 + dy); if (/b/.test(s)) y1 = g(y1 + dy);
      // smaller than what it holds too (all inside may end up outside: allowed): in Full what no longer overlaps it is let go on release (regroup); in Layout
      // (what holds what never changes there) held where every member it overlapped still overlaps it by one unit
      if (!full()) { var kp = hm().keepMembers(d.rs.c, b, [x0, y0, x1, y1]); x0 = kp[0]; y0 = kp[1]; x1 = kp[2]; y1 = kp[3]; }
      if (x1 - x0 < 30) { if (/l/.test(s)) x0 = x1 - 30; else x1 = x0 + 30; }   // 30 at least: room for a CellDesigner compartment's two lines (12 apart on each side)
      if (y1 - y0 < 30) { if (/t/.test(s)) y0 = y1 - 30; else y1 = y0 + 30; }
      return [x0, y0, x1 - x0, y1 - y0];
    }
    // a node of one measure, its width always its height: a process or a logic gate (SBGN draws them as a square or a
    // circle, never stretched), a CellDesigner ion (a circle in its box)
    function oneMeasure(i) { var n = nodes2[i]; return !!n && (!!n.hub || n.shape.props.circle === '1'); }
    function sized(d, P, free) {   // the box of a node resized by its handles (not a compartment): the sides dragged move, the
      // others stay; its width and height in multiples of Grid size (free: Alt or Ctrl held, any size), one step at least
      var b = d.rs.b0, s = d.rs.s, st = gridSet.step, dx = P[0] - d.x, dy = P[1] - d.y, u = d.rs.u;
      var size = function (v) { return free ? Math.max(4, Math.round(v * 100) / 100) : Math.max(st, Math.round(v / st) * st); };
      var one = oneMeasure(d.rs.c);
      if (u) {   // a process on its line: the drag read along its turned sides, the square grown round its centre, which its line holds
        var ax = dx * u[0] + dy * u[1], ay = -dx * u[1] + dy * u[0];
        var w2 = /[lr]/.test(s) ? size(b[2] + 2 * (/l/.test(s) ? -ax : ax)) : b[2], h2 = /[tb]/.test(s) ? size(b[3] + 2 * (/t/.test(s) ? -ay : ay)) : b[3];
        if (one) w2 = h2 = /[lr]/.test(s) && /[tb]/.test(s) ? Math.max(w2, h2) : /[lr]/.test(s) ? w2 : h2;   // one measure: the side dragged sets both
        return [b[0] + (b[2] - w2) / 2, b[1] + (b[3] - h2) / 2, w2, h2];
      }
      var w = /[lr]/.test(s) ? size(b[2] + (/l/.test(s) ? -dx : dx)) : b[2], h = /[tb]/.test(s) ? size(b[3] + (/t/.test(s) ? -dy : dy)) : b[3];
      // a node of one measure (oneMeasure: a process, a gate, a CellDesigner ion), kept square, the side dragged setting
      // both, a side handle growing it about the other axis's middle
      if (one) {
        var m = /[lr]/.test(s) && /[tb]/.test(s) ? Math.max(w, h) : /[lr]/.test(s) ? w : h;
        var nx = /l/.test(s) ? b[0] + b[2] - m : /r/.test(s) ? b[0] : b[0] + (b[2] - m) / 2, ny = /t/.test(s) ? b[1] + b[3] - m : /b/.test(s) ? b[1] : b[1] + (b[3] - m) / 2;
        return [nx, ny, m, m];
      }
      return [/l/.test(s) ? b[0] + b[2] - w : b[0], /t/.test(s) ? b[1] + b[3] - h : b[1], w, h];
    }
    // a node that holds others (a compartment; a complex with members, the only other holder a format part makes
    // resizable): resized as a holder, its parts drawn by liveDraw
    function holds(i) { return !!nodes2[i].comp || nodes2[i].kids.length > 0; }
    // a complex resized by its handles, held where its members still fit (holding.js roomy)
    function roomy(i, b, s, b0) { return hm().roomy(i, b, s, b0); }
    function pt(pi) { var p = points[pi], o = mv && mv.p.has(pi); return [num(p, 'x') + (o ? mv.dx : 0), num(p, 'y') + (o ? mv.dy : 0)]; }
    // the grey guides of a bend point moved by the keys (as in a drag, to see when a segment is level or
    // upright): one bend point selected alone, a segment drawn while it is exactly level or upright; no snapping, the
    // keys move by whole steps
    function bendGuides(bp) {
      if (bp == null) { if (shared.selP.length !== 1 || shared.selN.length || shared.selE.length) return null; bp = shared.selP[0]; }
      var k = -1, j = -1, out = [];
      edges2.forEach(function (e, i) { var at2 = e.pts.indexOf(bp); if (at2 >= 0) { k = i; j = at2 + 1; } });
      if (k < 0 || edges2[k].s == null || edges2[k].t == null) return null;
      var all = ports(k), B = all[j];
      [beyond(k, j - 1, all)[0], beyond(k, j + 1, all)[0]].forEach(function (q) { if (Math.abs(q[0] - B[0]) < 0.01 || Math.abs(q[1] - B[1]) < 0.01) out.push([B, q]); });
      out = out.concat(joinGuides(bp, B));
      bendGuideFix.forEach(function (f) { out = out.concat(f(bp, B) || []); });   // a part's own guides (circles.js: a radial line)
      return out.length ? out : null;
    }
    // a bend point moved by the keys stops where one of its segments turns level or upright, when the step would carry it
    // past (a neighbour at x.5 is never met by whole steps, so the guides would never show)
    function keyAlign(bp, d, ms) {
      var k = -1, j = -1;
      edges2.forEach(function (e, i) { var at2 = e.pts.indexOf(bp); if (at2 >= 0) { k = i; j = at2 + 1; } });
      if (k < 0 || edges2[k].s == null || edges2[k].t == null) return d;
      var all = ports(k), B = all[j], out = d.slice();
      [j - 1, j + 1].forEach(function (i) {
        var nb = beyond(k, i, all), pi = nb[1];
        if (pi != null && ms.has(pi)) return;   // a neighbouring bend moving with it is no guide
        [0, 1].forEach(function (a) {
          if (!d[a]) return;
          var q = nb[0][a], from = B[a], to = B[a] + d[a];
          if (Math.abs(q - from) > 0.01 && (q - from) * (q - to) <= 0 && Math.abs(q - from) < Math.abs(out[a])) out[a] = q - from;
        });
      });
      glyphArcs(bp).forEach(function (o) {   // a line meeting the glyph turning level or upright on the way
        [0, 1].forEach(function (a) {
          if (!d[a]) return;
          [0, 1].forEach(function (cm) {
            var J = joinAt(o, bp, B), B2 = B.slice(); B2[a] += d[a];
            var J2 = joinAt(o, bp, B2), r0 = J[0][cm] - J[1][cm], r1 = J2[0][cm] - J2[1][cm];
            if (Math.abs(r0) < 0.05 || r0 * r1 > 0) return;
            var c = joinSolve(o, bp, B, a, cm);
            if (c != null && c * d[a] > 0 && Math.abs(c) <= Math.abs(d[a]) + 1e-6 && Math.abs(c) < Math.abs(out[a])) out[a] = c;
          });
        });
      });
      return out;
    }
    function move(dx, dy, sets) {
      if (!dx && !dy) return;
      sets = sets || moving();
      var all = sets.n, ps = sets.p;
      var g = {}, p = {};
      all.forEach(function (i) {
        nodes2[i].geo.forEach(function (gi) {
          var el = geos[gi], v = [fmt(num(el, 'x') + dx), fmt(num(el, 'y') + dy)];
          g[gi] = v; el.setAttribute('x', v[0]); el.setAttribute('y', v[1]);
        });
      });
      ps.forEach(function (pi) {
        var el = points[pi], v = [fmt(num(el, 'x') + dx), fmt(num(el, 'y') + dy)];
        p[pi] = v; el.setAttribute('x', v[0]); el.setAttribute('y', v[1]);
      });
      write(g, p);
      shared.dirty = true;
    }
    // undo and redo keep only what changed (a whole copy of the text per step, up to 200, could reach
    // about 320 MB on the 1.6 MB mast cell GraphML). Each stack's top entry is whole, each entry below a change that
    // rebuilds it from the entry above, so nothing depends on the text now (a CellDesigner redraw, a late fit or a merged
    // nudge may change it between steps). A change: the part between the common start and end, and
    // inside it only the lines that differ when the line count is the same (a move changes numbers in place)
    function delta(from, to) {   // what rebuilds to from from
      var a = 0, n = Math.min(from.length, to.length);
      while (a < n && from.charCodeAt(a) === to.charCodeAt(a)) a++;
      var b = 0;
      while (b < n - a && from.charCodeAt(from.length - 1 - b) === to.charCodeAt(to.length - 1 - b)) b++;
      var fl = from.slice(a, from.length - b).split('\n'), tl = to.slice(a, to.length - b).split('\n'), d = { a: a, b: b, len: to.length };
      if (fl.length === tl.length) {
        var at = [], lines = [];
        for (var i = 0; i < tl.length; i++) if (fl[i] !== tl[i]) { at.push(i); lines.push(tl[i]); }
        d.at = at; d.lines = JSON.parse(JSON.stringify(lines));   // copies of their own: a slice would keep the whole text alive
      } else d.mid = JSON.parse(JSON.stringify(to.slice(a, to.length - b)));
      return d;
    }
    function rebuild(d, from) {
      if (typeof d === 'string' || d.g != null) return d;   // a top entry, whole
      if (d.pg) return { g: rebuild(d.pg, from.g), b: rebuild(d.pb, from.b) };   // a CellDesigner step: each part its own change
      var mid;
      if (d.at) { mid = from.slice(d.a, from.length - d.b).split('\n'); d.at.forEach(function (i, j) { mid[i] = d.lines[j]; }); mid = mid.join('\n'); }
      else mid = d.mid;
      var t = from.slice(0, d.a) + mid + from.slice(from.length - d.b);
      if (t.length !== d.len) throw 'undo history broken';
      return t;
    }
    function sizeOf(d) { if (d.g != null) return d.g.length + d.b.length; if (d.pg) return sizeOf(d.pg) + sizeOf(d.pb); return typeof d === 'string' ? d.length : d.at ? d.lines.reduce(function (k, l) { return k + l.length + 8; }, 0) : d.mid.length; }
    // the editor's places shifted as a whole (a map moved out of negative places, a CellDesigner file made again in its own
    // places): shiftSum the sum of those shifts; the frame (x0, y0) moves with them, so nothing moves on screen. Each undo step
    // keeps the sum it was taken at (stack.rb beside the stack), and taking a step back puts the frame where that step's
    // places are drawn where they were, so an undo or redo across a shift never moves the map
    var shiftSum, tookShift, frameTake, drawnShift;   // frameTake: the next drawing's frame taken as it is (begin, showDrawing)
    function __run17() {   // run at start, in order (__start)
    shiftSum = [0, 0], tookShift = null, frameTake = false, drawnShift = [0, 0];
    }
    function rebase(dx, dy) { shiftSum = [shiftSum[0] + dx, shiftSum[1] + dy]; x0 += dx; y0 += dy; }
    function shifted() { return shiftSum.slice(); }   // the sum now (create.js clipPaste: a copy's places follow a shift made since)
    // each step also keeps when it was taken (stack.ts, V.tick), so the keys undo a setting and a map's step in the order made
    function step(stack, t, fresh) {   // t whole on top; the old top a change from it; fresh: a new change (remember), not an undo or redo
      var top = stack.length - 1, rs = stack.rb || (stack.rb = []), ts = stack.ts || (stack.ts = []);
      if (rs.length !== stack.length) rs = stack.rb = stack.map(function () { return null; });   // never expected: steps without a frame are taken as they are
      if (ts.length !== stack.length) ts = stack.ts = stack.map(function () { return 0; });
      rs.push(shiftSum); ts.push(V.tick(fresh));
      if (fresh && stack === undo) mapKeys();
      if (top >= 0) { var o = stack[top]; stack[top] = typeof t === 'string' && typeof o === 'string' ? delta(t, o) : t.g != null && o.g != null ? { pg: delta(t.g, o.g), pb: t.b === o.b ? { a: o.b.length, b: 0, mid: '', len: o.b.length } : delta(t.b, o.b) } : o; }   // the file unchanged (most steps): no scan of it
      stack.push(t);
      for (var k = 0, i = stack.length - 1; i >= 0; i--) { k += sizeOf(stack[i]); if (k > 40e6 || stack.length - i > 200) { stack.splice(0, i + 1); rs.splice(0, i + 1); ts.splice(0, i + 1); break; } }   // 200 steps or 40 million characters
    }
    function take(stack) {   // the top, whole; the one below made whole in its place
      tookShift = stack.rb && stack.rb.length === stack.length ? stack.rb.pop() : null;
      if (stack.ts && stack.ts.length === stack.length) stack.ts.pop();
      var t = stack.pop(), top = stack.length - 1;
      if (top >= 0) stack[top] = rebuild(stack[top], t);
      return t;
    }
    // on a CellDesigner or SBGN-ML map a step also keeps the file the GraphML was made from (cd.base, sb.base): what the
    // palette makes or deletes (CellDesigner, cdcreate.js) or a paste (SBGN-ML, sbcreate.js) changes the file itself, not
    // only the places in the GraphML, so undo takes both back. The
    // two kept apart, { g, b }, each as its own change below the top (as one string a step on the 2 MB mast
    // cell map kept 1.7 MB)
    function undoText() { return shared.F.undoKeep ? shared.F.undoKeep() : shared.text; }   // F.undoKeep: the format's { g, b }
    function fromUndo(t) {   // the GraphML of a step, its file put back where the step kept one, its frame as it was
      if (tookShift) { x0 += tookShift[0] - shiftSum[0]; y0 += tookShift[1] - shiftSum[1]; shiftSum = tookShift; tookShift = null; }
      if (typeof t === 'string') return t;
      return shared.F.undoPut ? shared.F.undoPut(t) : t.g;   // the format's own part of the step put back (CellDesigner: its file)
    }
    function unpush() { return fromUndo(take(undo)); }   // the text before the step just taken, which is taken back
    // undo and redo kept per map for the page's life: a map left keeps its history (hist, by the list's map id), given
    // back when it is opened again with its file as it was left (src), else dropped, so a step never lands on a file
    // changed elsewhere (GitHub, the folder, Restore example maps). All kept histories together at most 40 million
    // characters, the oldest let go first; the map being edited keeps its own limit (step). The file the map is written
    // from (sb.base, cd.base) is kept and given back too
    var hist, histKey, openKey, histLast, edits;
    function __run18() {   // run at start, in order (__start)
    hist = {}, histKey = null, openKey = null, histLast = null, edits = 0;
    }   // edits: changes, undos and redos since this map was opened (its history may be older)
    function histKeep() {
      if (!histKey) return;
      var id = histKey; histKey = null; delete hist[id]; histLast = null;
      if (undo.length || shared.redo.length) {
        var h = hist[id] = { undo: undo, redo: shared.redo, u: undoText(), src: src(), shift: shiftSum, base: baseKeep(), size: 0 };
        h.size = sizeOf(h.u) + h.src.length + h.undo.concat(h.redo).reduce(function (k, d) { return k + sizeOf(d); }, 0);
        histLast = { id: id, h: h, site: site };
        var ids = Object.keys(hist), sum = ids.reduce(function (k, i) { return k + hist[i].size; }, 0);
        for (var i = 0; sum > 40e6 && i < ids.length; i++) { sum -= hist[ids[i]].size; delete hist[ids[i]]; }   // oldest first (insertion order)
      }
      undo = []; shared.redo = [];   // the kept stacks are no longer the editor's (a late layout step, Back to a file)
    }
    function histLate() {   // a redraw that ended after the map was left (a CellDesigner file follows a move once drawn): the kept history as drawn
      var L = histLast;
      if (!on && L && L.site === site && hist[L.id] === L.h) { L.h.src = src(); L.h.u = undoText(); L.h.shift = shiftSum; }
    }
    function histBack() {   // Back to a file with moves not saved: its history taken up again
      var L = histLast;
      if (!L || hist[L.id] !== L.h) return;
      delete hist[L.id]; histKey = L.id; histLast = null; undo = L.h.undo; shared.redo = L.h.redo;
    }
    function histTake(t, g0) {   // in begin: the history of the map opened, if its file is as it was left; t: the file opened, g0: its GraphML
      var id = openKey && openKey.tk === opening ? openKey.id : null, h = id && hist[id];
      openKey = null; histKey = id;
      if (!h || h.src !== t) { shiftSum = [0, 0]; return; }   // a file not as left: its history stays until this map is left again (a newer read may match); the sum starts again with this map's opening, not the last map's
      delete hist[id]; histLast = null;
      try {
        basePut(h.base);
        var g = fromUndo(h.u);   // the editor's own text and file as they were (a CellDesigner map's GraphML and base)
        if (g !== shared.text) { setText(g); parse(); }
        undo = h.undo; shared.redo = h.redo; shiftSum = h.shift;
      } catch (e) { undo = []; shared.redo = []; if (shared.text !== g0) { setText(g0); parse(); } }
    }
    // a whole action, the one change path: nothing when t2 is the text already; else one undo step (o.merge: nudges in a
    // row one step), the text set and read again, o.then (the rest of the same action: what it writes goes through
    // setText into the same step), the selection (o.sel node ids, o.selE line ids, the rest cleared; neither given: left
    // as it is), saved and drawn. It records what changed: shared.lastChange { name, ids } (o.name, o.ids or the ids
    // selected), read by the tests. o.write in place of t2 (null): the action writes itself (a CellDesigner file made again,
    // boxes set), the caller having checked that it changes something; o.parsed: that write read the map already;
    // o.reparse: read again after o.then, which wrote more
    function commit(t2, o) {
      o = o || {};
      if (!o.write && t2 === shared.text) return false;
      var vet = shared.vetoes || [], pre = vet.map(function (f) { return f(); }), redo0 = shared.redo;   // a check on every change (create.js: a limit the map keeps)
      remember(!!o.merge);
      if (o.write) o.write(); else setText(t2);
      if (!o.parsed) parse();
      if (o.then) o.then();
      if (o.reparse) parse();
      commitFix.forEach(function (f) { f(o); });   // a part's own follow-up in the same step (circles.js: a circle grown for a member made larger)
      var no = null; vet.some(function (f, i) { no = f(pre[i]); return !!no; });
      if (no) { back(undo, shared.redo); shared.redo = redo0; warn(no); return false; }   // refused, whatever way the change came in: the map as it was, the redo list too
      if (o.sel || o.selE) {
        var n = o.sel || [], e = o.selE || [];
        shared.selN = []; shared.selP = []; shared.selE = []; shared.part = null;
        nodes2.forEach(function (q, i) { if (n.indexOf(q.id) >= 0) shared.selN.push(i); });
        edges2.forEach(function (q, k) { if (e.indexOf(q.id) >= 0) shared.selE.push(k); });
      }
      shared.dirty = true; shared.lastChange = { name: o.name || 'change', ids: [].concat(o.ids || o.sel || [], o.ids ? [] : o.selE || []) };
      if (o.quiet) quiet();
      render(); paint(); changed();
      return true;
    }
    function remember(merge) {   // the text before a change, for undo; nudges in a row are one step
      var now = Date.now();
      if (!(merge && now - nudgeAt < 800)) { step(undo, undoText(), true); shared.redo = []; }
      else if (undo.ts && undo.ts.length === undo.length && undo.length) undo.ts[undo.ts.length - 1] = V.tick(true);   // merged: the step dated by its last nudge
      nudgeAt = merge ? now : 0;
    }
    // when the map last took the keys from the list (own.js listKeys): a change made on it, or Ctrl+A on it, after the
    // list's last press or step, so Cut, Copy and undo go to the map though no press landed on it (a map made from the
    // list and pasted into at once)
    var mapKeysAt;   // 0 until then (own.js listKeys)
    function mapKeys() { mapKeysAt = performance.now(); }
    function mapTop(back) { var s = back ? undo : shared.redo; return on && V.current === map && s.length && s.ts && s.ts.length === s.length ? s.ts[s.ts.length - 1] : 0; }   // when the map's next undo (or redo) was taken; 0: none
    function back(from, to) {
      if (!from.length) return;
      var t;
      try { t = take(from); } catch (e) { from.length = 0; from.rb = []; from.ts = []; tookShift = null; warn('Undo history lost: the map stays as it is, earlier changes can no longer be undone.'); return; }
      clearTimeout(timer); keyDue = null; keyRun = null;   // the keys' run undone: nothing settled on top of it
      var g0 = shared.text, was = undoText(), selN = shared.selN.map(function (i) { return nodes2[i] && nodes2[i].id; }), selE = shared.selE.map(function (k) { return edges2[k] && edges2[k].id; });
      step(to, was); setText(fromUndo(t)); scaledSteps.forEach(function (q) { if (q.b === g0 && q.a === shared.text) viewScale = { f: 1 / q.f }; else if (q.a === g0 && q.b === shared.text) viewScale = { f: q.f, after: true }; }); shared.lastChange = { name: from === undo ? 'undo' : 'redo', ids: [] }; nudgeAt = 0; shared.cdGate = null; parse(true); keptFrame = shared.text; shared.selP = []; shared.part = null; shared.svSel = null;   // an icon's place in its glyph's list may have changed (as Cmd+Z drops it, create.js)
      // the selection stays as it was, by id (places in the lists may change), so Properties stays on it; what the step
      // changed is not selected for it
      shared.selN = []; nodes2.forEach(function (q, i) { if (selN.indexOf(q.id) >= 0) shared.selN.push(i); });
      shared.selE = []; edges2.forEach(function (q, k) { if (selE.indexOf(q.id) >= 0) shared.selE.push(k); });
      shared.dirty = true; render(); paint(); changed();
    }

    // the drawing: the renderer in the browser; the map keeps its place on screen when the drawing's edges change
    function render() {
      var t = ++ticket;
      drawing = true;
      return shared.F.load().then(function (p) {   // the format's renderer (F.load)
        var r;
        if (shared.F.redraw) r = shared.F.redraw(drawMemo);   // the format's own drawing (CellDesigner: its file, drawn by cdrender)
        else {
          // shifted: the editor's places moved, so its frame moves with them and nothing moves on screen (taken for a new
          // frame of the drawing, the shift would make the map jump right and down, out of sight on some maps)
          // a step of its own, named 'shift' (the tests read it), inside the undo step of the change that caused it: undone
          // alone, the map would be back in negative places and shifted again by the next drawing
          // a process on its line (Process on its line, experimental): put back on it after every change, slid where it was dragged to, its
          // fraction kept when its line's ends moved (sbgn_edit.beadsFit, against the text drawn before); in the change's undo step
          if (!drag && beadIds().length) { var tb = shared.text; try { tb = window.sbgn_edit.beadsFit(shared.text, lastFor && lastFor[2] === (site && site.id) ? lastFor[0] : null, beadOpt()); } catch (e) { warn('Processes kept on their line not moved with it (' + (e && e.message || e) + ').'); } if (tb !== shared.text) { setText(tb); parse(); } }   // a fault there leaves the map drawn
          var sh = !drag && shared.text !== keptFrame && noNegative();
          if (sh) { parse(); rebase(sh[0], sh[1]); var lc = shared.lastChange; shared.lastChange = { name: 'shift', ids: lc ? lc.ids : [], shift: sh, after: lc ? lc.name : null }; }
          if (drawMemo && drawMemo.rk === undefined) drawMemo.rk = ringKey();   // the circles it was drawn with: those of the file opened
          r = drawMemo && drawMemo.r && drawMemo.text === shared.text && !shared.afSbgn && drawMemo.rk === ringKey() && imagesIn(drawMemo.r[0]) ? drawMemo.r : drawGraphml(shared.text);   // the read-ahead drawing is never in the SBGN AF view, nor after a change of the circles alone (an SBGN-ML map's are in its file)
        }
        if (t !== ticket) return;
        drawing = false;
        showDrawing(r);
      }).catch(function (e) { if (t === ticket) { drawing = false; warn('Not drawn (' + (e && e.message ? e.message.split('\n').slice(-2).join(' ') : e) + ').'); } });
    }
    // a drawing put in place of the picture on screen, the map kept where it is: r = [svg, warnings]. From render(),
    // or from adopt() when the picture on screen is already the editor's drawing of the file opened
    function showDrawing(r) {
        if (r[1].length) warn('Drawn with warnings: ' + r[1].join('; '));
        var svg = r[0]; lastSvg = svg; lastFor = [shared.text, shared.F.beside(), site && site.id, shared.afSbgn];   // [3]: drawn in the SBGN AF view, never kept, saved or downloaded (drawing.js)
        var lv = on && !shared.afSbgn && shared.F.live && shared.F.live();   // the format's live drawing of a move made ready now, at idle, for this drawing (a drawing made ahead or adopted drew nothing here: the first move of a drag waited for it)
        if (lv && lv.ahead) lv.ahead(shared.text);
        if (!on && site && V.kept && V.kept.id === site.id && V.kept.text != null) {   // left before this redraw ended: the kept file and drawing as drawn, and on screen
          V.kept.text = src(); V.kept.svg = viewSvg(svg, shared.text);
          V.kept.pic = document.importNode(new DOMParser().parseFromString(V.kept.svg, 'image/svg+xml').documentElement, true);
          if (V.chosen && V.chosen.id === site.id && !V.grid.classList.contains('m2-editing')) V.put(V.chosen, true);   // the picture of before this change replaced where it is
        }
        if (!on && site && unsaved[site.id] && unsaved[site.id].site === site) unsaved[site.id].text = src();   // the same for moves not saved
        histLate();
        var m = svg.match(/<g transform="translate\(([-\d.]+),([-\d.]+)\)">/);
        var w = svg.match(/ width="([\d.]+)" height="([\d.]+)"/);
        var nx = -parseFloat(m[1]), ny = -parseFloat(m[2]), first = !map.width;
        if (frameTake) { frameTake = false; x0 = nx; y0 = ny; }   // begin: the picture on screen already in this drawing's places
        if (!first && viewScale) {   // the map scaled by f (Standard sizes, its undo and redo): the zoom divided by f, so the view looks the same
          var vf = viewScale.f, z0 = V.z, cw = V.view.clientWidth / V.pz() / 2, ch = V.view.clientHeight / V.pz() / 2;   // the view's centre kept (all of it, unless the zoom meets its limits)
          // the shift this drawing brings (out of negative places, or a step's frame put back), made on the scaled places after
          // the step and its redo (after), before the scale is taken back by its undo
          var a = viewScale.after ? 1 : 0, dx = a * (shiftSum[0] - drawnShift[0]), dy = a * (shiftSum[1] - drawnShift[1]);
          var cx = (cw - V.tx) / z0 + x0 - dx, cy = (ch - V.ty) / z0 + y0 - dy;
          V.z = z0 / vf; V.tx = cw - (vf * cx + dx - x0) * V.z; V.ty = ch - (vf * cy + dy - y0) * V.z;
        }
        viewScale = null; drawnShift = shiftSum.slice();
        if (!first) { V.tx += (nx - x0) * V.z; V.ty += (ny - y0) * V.z; }
        x0 = nx; y0 = ny; map.width = parseFloat(w[1]); map.height = parseFloat(w[2]);
        (function () {
          if (V.current !== map) return;
          var rec = svg, dm = drawMemo && drawMemo.pic && drawMemo.rec === rec ? drawMemo : null;   // the page's elements made ahead, used once
          var pic = dm ? dm.pic : document.importNode(new DOMParser().parseFromString(rec, 'image/svg+xml').documentElement, true);
          if (dm) dm.pic = null;
          pic.style.visibility = '';   // a drawing kept on leaving edit was hidden by the viewer while the site's picture loaded (else an empty map on going back to edit)
          var old = V.img.src || '';
          V.img.removeAttribute('id'); pic.id = 'm2-img'; pic.setAttribute('aria-label', map.title); V.img.replaceWith(pic); V.img = pic;
          if (old.indexOf('blob:') === 0) URL.revokeObjectURL(old);
          gN = {}; gE = {}; resetDrawing();
          pic.querySelectorAll('[data-n]').forEach(function (g) { gN[g.getAttribute('data-n')] = g; });
          hidDrawn = nodes2;   // the element list this drawing shows (hidCheck waits for it)
          pic.querySelectorAll('[data-e]').forEach(function (g) { var k = g.getAttribute('data-e'); (gE[k] = gE[k] || []).push(g); });
          if (shared.F.drawn) shared.F.drawn();   // what the format readies once its drawing is in (CellDesigner: the live session)
          if (first) V.fit(); else V.draw();
          hidOpen();   // hidden elements said once at the opening
          // what opening changed in the file (the format's own, o.said): said once as a plain note, no fault; the shift
          // out of negative places is the design and is not said
          if (!r[1].length && !saveTimer && !saving && !shared.dirty) {
            if (takenIn) { noteSay(takenIn); takenIn = null; }
            quiet();
            sayOpen();
          }
        })();
    }
    // entering edit on the picture as it is: the site's build and a reader's own map draw it as the editor does (each node
    // and line in a group of its own, render.js groups, drawText), so it is taken as the editor's drawing, nothing drawn
    // again. Any later change is drawn by render() as before
    function adopt(svg) {
      ++ticket; drawing = false;   // a redraw under way is let go
      showDrawing([svg, []]);
      imagesAsk(svg);   // its format's images (drawing.js): asked for, drawn again where it lacks them
    }
    // an opening under way (the files read, a CellDesigner file converted) is dropped when the Edit window is left or
    // another map is opened before it is done (else leaving at once leaves edit mode on, autosave armed)
    var opening;
    function __run19() {   // run at start, in order (__start)
    opening = 0; viewScale = null; scaledSteps = [];
    }
    // a change that scales the whole map by f (Standard sizes): its next drawing divides the zoom by f, its undo
    // multiplies it back and its redo divides it again, so the map looks the same on screen just after each
    var viewScale, scaledSteps;   // viewScale { f }: taken by the next drawing (the change's own render); scaledSteps [{ a: GraphML before, b: after, f }], the last few
    function scaleView(a, b, f, was) {   // was: the step's GraphML after it before a part of the same step changed it (Standard sizes' repack): its record taken to b, the zoom left
      if (!(f > 0) || Math.abs(f - 1) < 1e-9) return;
      if (was != null) { scaledSteps.forEach(function (q) { if (q.a === a && q.b === was) q.b = b; }); return; }
      viewScale = { f: f, after: true };
      scaledSteps = scaledSteps.filter(function (q) { return q.a !== a || q.b !== b; }).concat([{ a: a, b: b, f: f }]).slice(-8);
    }
    function start(t, n, h, s, same, g0) {   // the file is first made into the GraphML the editor edits, its format's own way (F.open); g0: an SBGN-ML map's GraphML as the build made it
      if (shared.typing) shared.typing.done(true);
      if (localTimer) local(true);   // the last move of the map before kept first, before cd and text change
      var tk = opening, still = function () { return tk === opening; };
      // the new map's format is handed to begin, which writes it after resetMap: until then the map left stays whole
      var F = formatOfText(t) || formats.graphml, o = F.open(t, g0, still);   // a file of no kind known is tried as GraphML
      var go = function (o) {
        if (!o || !still()) return;
        // what the opening changed in the file, said once the map is drawn: the format's own (o.said) only; the shift out
        // of negative places (noNegative) is by design and not said
        takenIn = o.said || null;
        begin(o.g, o.t, n, h, s, o.redraw ? null : same, o.t0 || null, F, o.own);   // redraw: the opening changed what is drawn (lines at complex members), the picture on screen not taken
      };
      if (!o.then) return go(o);   // GraphML: edited as it is, at once
      quiet();
      // a reason that is a sentence of its own ("... Reload the page.") goes after a colon, any other in brackets
      return o.then(go).catch(function (e) { if (!still()) return; var r = String(e && e.message ? e.message : e); warn(n + ' cannot be edited' + (/\.$/.test(r) ? ': ' + r : ' (' + r + ').')); });
    }
    var takenIn;
    function __run20() {   // run at start, in order (__start)
    takenIn = null;
    }   // what the opening changed in the file (cd_make sbgn), said once the map is drawn
    function begin(g, t, n, h, s, same, t0, F, own) {   // same: { width, height, x0, y0, scale } of the picture on screen, drawn from this very file; t0: the file as read, where the opening changed it; F: the map's format object; own: its fields of the map's lifetime (CellDesigner { cd }, SBGN-ML { sb, sbLast })
      if (rejoin) {   // a joined version opened while its map stayed editable (reopen): a move made meanwhile goes with it
        var rj = rejoin; rejoin = null;
        if (on && site === rj.site) {
          keyFlush();   // the arrow keys' last run into the text
          if (drawing || drag || band || shared.typing || src() !== rj.snap) { ++opening; rj.again(); return; }
        }
      }
      var was = takeMap();   // the map before, put back if this one cannot be read
      resetMap();   // every field of the map, gesture, drawing and cache lifetimes as at the start (state.js), then the new map's own
      hidBase = null; hidFresh = true; hidMemo = null; hidInfo = null; hidDrawn = null;   // hidden elements: what the opening finds is said in its window, not as new
      shared.F = F;
      if (own) putMap(own);
      layout();   // its extent() measures what the holders grow round (extOf), at the first move
      sbpy();   // sbgn_edit quietly, on every map: its stacking (stackComps) and moveInto serve GraphML maps too
      try { setText(g); parse(); } catch (e) { putMap(was); try { parse(); } catch (e2) { failed("core.js begin", e2); } var r = String(e && e.message ? e.message : e); warn(n + ' cannot be edited' + (/\.$/.test(r) ? ': ' + r : ' (' + r + ').')); return; }   // its moves not saved still said and kept
      siteRef = null; name = n; handle = h; site = s || null;
      t0 = t0 || t;
      if (site) { site.base = site.pending && site.pub != null ? site.pub : t0; site.fromDraft = t0 !== site.base; }   // no token: the site's text, a draft on top of it
      if (site) { site.known = site.mine ? (mine[site.id] ? mine[site.id].text : null) : V.drafts[site.id] ? V.drafts[site.id].text : null; site.clashed = false; }   // what this browser kept of the map when it was opened (local: the save clash)
      if (site && site.pending && canFolder && V.folderName()) folderCheck();
      stuck = false; undo = []; frameTake = false; shared.recheckP = null;
      histTake(F.asRead ? t0 : t, g);   // SBGN-ML: the file as read, as it was left
      edits = 0;
      if (reSel && V.chosen && (reSel.map === V.chosen.id || reSel.map === RK.key(V.chosen.id))) {   // reloaded while editing this map: its selection back
        nodes2.forEach(function (n, i) { if (reSel.n.indexOf(n.id) >= 0) shared.selN.push(i); });
        edges2.forEach(function (a, i) { if (reSel.e.indexOf(a.id) >= 0) shared.selE.push(i); });
      }
      reSel = null; reGh = null;   // used by this start or not at all
      map = { id: 'edit', title: openTitle || n, width: 0, height: 0, scale: 1, downloads: [], colours: true,   // drawn with the role classes (drawing.js): Settings' Map colours offered while editing
        layoutOnly: !!(V.chosen && (V.chosen.site || V.chosen).layoutOnly) };   // the map's own limit kept while editing (V.level)
      if (same) {   // editing starts on the picture as it is: no redraw, the map stays where it is
        map.width = same.width; map.height = same.height; map.scale = same.scale; x0 = same.x0; y0 = same.y0;
      }
      V.current = map; on = true; goodNow(); editLock(site && site.id);
      if (shared.F.opened) shared.F.opened();   // what the format does once its map is open (CellDesigner: the canvas's white taken off)
      V.nodes = null; V.sel = null; V.renderInfo(); V.drawPin();
      document.getElementById('m2-title').textContent = n;
      V.grid.classList.add('m2-editing'); between(false);
      buttons();
      gN = gE = null; mv = null;
      if (same && same.text === (F.asRead ? t0 : t)) {
        // the editor's own drawing of this very file; for a format drawn in the file's own places (CellDesigner) only one with
        // no shift: a drawing kept from a session where the map was shifted out of negative places (a compartment dropped
        // past the left edge) holds that shift, while the file opened again is already in the shifted places, so adopting it
        // put every click and handle the shift's width off the picture (a compartment not selectable after a reload)
        var held = F.ownFrame && /<g transform="translate\(([-\d.]+),([-\d.]+)\)">/.exec(same.svg || ''), grouped = same.svg && same.svg.indexOf(' data-n="') >= 0 && same.svg.indexOf(' data-act="') < 0 && !(held && (+held[1] || +held[2]));
        if (grouped && ofRendererNow(F, same.svg) === false) grouped = false;   // drawn by other renderer code: drawn again
        var unsure = grouped && ofRendererNow(F, same.svg) === null;   // the renderer not loaded yet: adopted, then checked once it is
        // drawn again on a format drawn in the file's own places (CellDesigner): the picture on screen shows the file's places,
        // which the editor's drawing shows too, whatever shift it carries inside (a map moved out of negative places is edited
        // in its places of before, drawn with the shift), so its first drawing takes its frame from itself and nothing moves
        // (taking the picture's frame moved the map by the shift at every return to edit)
        frameTake = !!F.ownFrame && !grouped;
        shared.F.load().then(function () { if (on && V.current === map && !edits && !gN && (!grouped || (unsure && ofRendererNow(F, same.svg) === false))) render(); });   // the renderer loaded quietly for the first change
        quiet();   // before adopt, which says what the opening changed in the file (takenIn)
        if (grouped) adopt(same.svg);
        paint(); sayOpen(); shownWhole(); return;
      }
      // a picture of another text on screen (the list's picture of the file just saved, the kept drawing let go once the
      // save's answer came): on a format drawn in the file's own places (CellDesigner) every picture view mode shows is in
      // the file's places, so the first drawing takes its frame from itself too (else the map moved by the canvas fit's
      // shift the editor's drawing carries)
      frameTake = !!(F.ownFrame && same && !same.x0 && !same.y0);   // a picture with an offset of its own (another renderer) left as before
      quiet(); sayOpen();
      render();
      shownWhole();
    }
    function shownWhole() {   // a reload in edit mode: the page shown once editing has started, in one step
      if (window.m2EditShell) window.m2EditShell(on && V.current === map);   // the Edit window drawn from the reload's record gives way to this one in the same frame, its held presses carried out
      if (window.m2Shown) window.m2Shown();
    }
    function stop() {
      if (shared.typing) shared.typing.done(true);   // a name being typed kept on its own map first (create.js)
      if (!on) return;
      keyFlush();   // the arrow keys' last run settled on this map, not on the next one opened (its 150 ms timer)
      if (saveTimer) push();   // a move still waiting is saved now
      if (rejoin && rejoin.site === site) { rejoin.keep(); rejoin = null; }   // left while its joined version was opened (reopen): the moves since kept
      editUnlock();   // another tab may send this map's waiting save from now on
      leftMoves = { site: site, n: undo.length };   // before histKeep, which empties undo
      var moved = undo.length > 0 || edits > 0;   // every move undone counts too: the kept picture follows the text left
      histKeep();   // its undo and redo kept for when it is opened again
      var kpic = V.img;
      if (shared.afSbgn && shared.F.afView) {   // the SBGN AF view stays in the editor: the map left drawn plainly for what is kept
        shared.afSbgn = false;
        var pl = drawGraphml(shared.text); lastSvg = pl[0]; lastFor = [shared.text, null, site && site.id, false];
      }
      var vw = site && site.id && moved && !site.clashed ? viewGraphml(shared.text) : null;   // view mode's picture drawn as view mode draws the file (activities in SBGN's look)
      if (vw) kpic = new Promise(function (res) { var im = new Image(); im.onload = function () { res(im); }; im.onerror = function () { res(V.img); }; im.src = URL.createObjectURL(new Blob([vw], { type: 'image/svg+xml' })); });
      // v: the list's version of the map as it is on leaving (a save of an earlier editing may have updated it while this
      // one ran): the kept drawing gives way only to a newer one, never to the picture of a version before its own
      if (site && site.id && moved && !site.clashed)   // not atSite(): a CellDesigner map's text follows a move only once drawn; a clash's version is kept beside it
        // sha: GitHub's version once this save is in; while it is still waiting or under way none (else the site's build of
        // the version before it counts as caught up, and the edited drawing gives way to the site's older picture)
        V.kept = { id: site.id, v: V.byId[site.id] ? V.ver(V.byId[site.id]) : site.v, sha: saving || saveTimer || drawing ? null : site.sha, pic: kpic, width: map.width, height: map.height, x0: picX0(), y0: picY0(), text: src(), svg: viewSvg(nowSvg(), shared.text), file: name, ref: siteRef, cur: nowRef(), draft: !!site.pending && !site.mine, mine: !!site.mine };
      if (helpBox) help(false);
      on = false; drag = null; band = null; V.grid.classList.remove('m2-editing'); if (!shared.switching) between(false); paint(); buttons();
      if (site && site.mine && !localTimer) V.refreshMine();   // its last version saved already: the list takes it (else local() does)
      if (shared.dirty && !site) warn(name + ' has unsaved changes. Go back to it, or Save.'); else quiet();
      // a site map whose last save did not go through (no connection, a GitHub error): its file kept in this page, so
      // editing it again starts from it and saves it, and said until then (else going back read GitHub's older version)
      if (site && site.id && !site.pending && !stuck && shared.dirty && token()) { unsaved[site.id] = { id: site.id, name: name, site: site, text: src() }; leftLater(unsaved[site.id]); }
      else leftSay();
      drawMemo = null; preDoc = [];   // what was read ahead for this opening, let go
      if (!keepAhead()) forget(editPre && editPre.id);   // else read afresh (a conflict, a move not saved: the repository may differ)
      aheadSoon();
    }
    // a site map left with moves not saved: said once its last save has settled (a move still drawn, a save waiting or
    // under way), its text then as saved would be; let go if that save went through or met a conflict
    function leftLater(u) {
      if (unsaved[u.id] !== u) return leftSay();
      if (on) return;   // another map opened meanwhile: kept as it is, said when that one is left
      if (drawing || saveTimer || saving) { setTimeout(function () { leftLater(u); }, 300); return; }
      if (stuck || (site === u.site && !shared.dirty)) { delete unsaved[u.id]; return leftSay(); }
      if (site === u.site) u.text = src();
      leftSay();
    }
    function leftSay() { waitShow(); }   // out of editing: moves not sent are in the outbox, said by its line and cloud, never in red
    // going back to edit at once (without this, switching back and forth waited 0.5-1.5 s, the read-ahead thrown away
    // on leaving and read again over the network, the drawing made again): what the editor holds of the site's map it
    // edited is kept as that map's read-ahead: the site's files as read before, the repository's version as this page
    // last saved it (its sha from GitHub's answer, once a save under way is done), and the editor's own drawing of it.
    // Not when a move is not saved or saving stopped. The check of GitHub just after the switch (recheck) stays
    function ghKnown(s) {   // GitHub's version of a site map as last saved (sha and text), never moves not saved; null when not known
      return stuck || !s || !s.sha || (shared.dirty && site === s) ? null : { sha: s.sha, text: s.saved || s.base };
    }
    function keepAhead() {
      var s = site, m = s && s.id ? V.byId[s.id] : null, old = editPre;
      if (!m || !old || stuck || s.pending || old.key !== preKey(m)) return false;
      var p = { key: old.key, id: old.id, path: old.path, file: old.file, img: old.img, sitePub: old.sitePub, siteFrame: old.siteFrame, base: old.base, F: old.F, kept: s };
      // the version as saved once a save under way is done; a save that did not go through: GitHub read afresh
      p.gh = (saving || Promise.resolve()).then(function () {
        var k = ghKnown(s);
        if (!k) throw 'not saved';
        return k;
      }).catch(function () { return ghRead(p.path); });
      p.gh.catch(function () { if (bank[p.id] === p) forget(p.id); });
      p.sitePub.catch(function (e) { failed("core.js keepAhead", e); });
      bank[p.id] = p;
      // the drawing on screen kept with it, only when it is the drawing of the text the next editing starts from: every
      // move in the text drawn, none moving; made ahead now, or once the save under way has written that very text
      var S = src(), g = shared.text, d0 = doc, el = V.img, svg = lastSvg;
      if (!(svg && !drawing && !mv && !shared.keyed && !shared.liveC && docText === g && lastFor && !lastFor[3] && lastFor[0] === g && lastFor[1] === shared.F.beside())) return true;
      var kept = shared.F.ahead.keeper ? shared.F.ahead.keeper() : null, make = function () {   // the format's own part taken now, used once the text is saved
        var dm = kept && kept(S, g, svg) || { cd: false, text: g, r: [svg, []] };
        p.memo = dm; p.docs = [{ text: g, doc: d0 }]; p.drawn = Promise.resolve();
        if (el === V.img && el.tagName.toLowerCase() === 'svg' && el.querySelector('[data-e]')) {   // the page's drawing itself
          el.querySelectorAll('.m2-ed-copy, .m2-ed-under').forEach(function (x) { x.remove(); });
          el.querySelectorAll('[data-n],[data-e]').forEach(function (x) { x.removeAttribute('transform'); x.style.display = ''; x.classList.remove('m2-ed-blue'); });
          dm.rec = svg; dm.pic = el;
          return;
        }
        idle().then(function () {
          if (p.memo !== dm || on) return;
          dm.rec = svg;
          dm.pic = document.importNode(new DOMParser().parseFromString(dm.rec, 'image/svg+xml').documentElement, true);
        });
      };
      if (!shared.dirty && !saving && S === (s.saved || s.base)) make();
      else p.gh.then(function (r) { if (r && r.text === S && bank[p.id] === p && !on) make(); }, function (e) { failed("core.js keepAhead", e); });
      return true;
    }
    function buttons() {
      if (!on && V.grid.classList.contains('m2-ed-between')) return;   // another map being opened for editing: the buttons stay as they are until editing is on it (between)
      ['#m2-ed-save', '#m2-ed-undo', '#m2-ed-redo', '#m2-ed-grid', '#m2-ed-snap', '#m2-ed-tidy-grid', '#m2-ed-tidy-pack', '#m2-ed-help'].forEach(function (k) { box.querySelector(k).disabled = !on; });   // Grid and Snap too (else they would be on while the rest waits, two states in one row)   // the layout skill's tools on both formats (a CellDesigner map through cd_edit's GraphML, its ports kept)
      box.querySelector('#m2-ed-save').hidden = !!site;   // a map of the site saves by itself
      // a visitor editing a map of the site with no token: where maps are saved is asked at the first change, the first time
      // in this browser (localBox, askFirst); the token field only after a disconnect or a refused token, else Switch where maps are saved
      var visitor = !!(on && site && !site.mine && !token());
      var refused = !!token() && (listFail && (listFail.kind === 'token' || listFail.kind === 'access') || waitFail === 'token');   // the stored token refused by GitHub: a new one pasted here, with or without a map open
      ghForm(visitor && (offSay != null || ghWant) || refused);
      localBox();
      box.querySelector('#m2-ed-back').hidden = on || !shared.text;
      box.querySelector('#m2-ed-back').textContent = 'Back to ' + name;
      box.querySelector('#m2-ed-stop').hidden = !on;
      var cur = (V.workOf && V.workOf(V.current)) || V.current;   // a public version in Website: judged by its working map, which the tab opens
      var g = cur && cur.binned ? null : graphmlOf(cur);   // a map in Deleted is not edited
      box.querySelector('#m2-ed-this').hidden = on || !g;
      // the Edit tab only on a map that can be edited, or while a file is being edited (no edit icon
      // for maps that cannot be edited); its window gives way to the Maps list when the tab goes
      // no map shown yet (the editor's code in before the first map, from the cache): nothing to judge, so the tab keeps
      // its place unseen (m2-edit-wait) and the tabs after it do not move
      var none = !on && !(shared.dirty && !site) && !V.current;
      var off = !on && !(shared.dirty && !site) && !g && !none;
      V.grid.classList.toggle('m2-edit-off', off);
      V.grid.classList.toggle('m2-edit-wait', none);
      // no map yet (the page just loaded, reloaded in edit mode): nothing to judge; another map chosen while editing:
      // judged once it is shown (left); the Edit panel on the right stays open, hidden, until a map that can be edited
      if (off && V.win === 'edit' && V.current && !shared.switching && !V.editRight) { V.win = 'list'; V.railMark(); }
    }
    function graphmlOf(m) {   // a map drawn from its own file, GraphML, CellDesigner, or a file with an editBase (SBGN-ML, SBML): that file is first in its downloads
      var d = m && m.downloads && m.downloads[0];
      return d && formatOfMap(m) ? d.url : null;
    }

    function save() {
      if (!shared.text) return;
      if (site) {   // kept in this browser (and the folder), never GitHub
        if (site.pending) { if (localTimer) local(); } else if (token()) push();
        if (keptHereOnly() && !askedBefore() && !document.querySelector('.m2-ask-switch')) askSwitch(true);   // saved where nothing is kept but this browser: where to keep it, asked until a place is chosen; once chosen, a save only saves
        return;
      }
      var blob = new Blob([src()], { type: 'application/xml' });
      var done = function () { shared.dirty = false; quiet(); };
      var into = function (h) { return h.createWritable().then(function (w) { return w.write(blob).then(function () { return w.close(); }); }).then(done); };
      if (handle) return into(handle).catch(function (e) { warn('Not saved (' + e.message + ').'); });
      if (window.showSaveFilePicker) {
        return window.showSaveFilePicker({ suggestedName: name, types: [shared.F.fileType] })
          .then(function (h) { handle = h; name = h.name; return into(h); })
          .catch(function (e) { if (e.name !== 'AbortError') warn('Not saved (' + e.message + ').'); });
      }
      download(); done();   // other browsers: a download
    }
    // what editing a map needs, loaded ahead while the map is only shown (the switch to edit
    // immediate and immediately functional, not only looking so): the map's own file, the frame of its drawing, with a
    // token the repository's version and its sha, the renderer and, on a CellDesigner map, the GraphML the editor edits.
    // The switch then waits for nothing. Dropped after a save (unless kept on leaving: keepAhead), after a refused save
    // and when the site's version changes.
    // Only the map shown, once the reader has stayed on it 2 s without moving (or the pointer is on the Edit tab): other
    // maps' files are never read ahead and no other map is drawn, so a visit that never edits reads no map file and the
    // page's thread is left to what the reader does. A map opened that was not read ahead is read at the switch
    // (editMap, own.js). One entry per map in bank; the drawing kept for the map shown only.
    var bank, preTimer, openTitle, drawMemo, preDoc, editPre, aheadFor;
    function __run21() {   // run at start, in order (__start)
    bank = {}, preTimer = null, openTitle = null, drawMemo = null, preDoc = [], editPre = null, aheadFor = null;
    }   // drawMemo, preDoc: the drawing and documents of the map being opened
    function preKey(m) { return m.id + '|' + V.ver(m) + '|' + (repo() && token() ? 'gh' : ''); }
    function forget(id) { if (id && bank[id]) delete bank[id]; }
    // the repository's version of a map and its sha (two calls side by side); null: not a map of this repository
    function ghRead(path) {
      if (!(repo() && token())) return Promise.resolve(undefined);
      return Promise.all([
        api('/contents/' + path + '?ref=main'),
        api('/contents/' + path + '?ref=main', { headers: { Accept: 'application/vnd.github.raw' } })
      ]).then(function (r) {
        if (r[0].status === 404) return null;
        if (!r[0].ok) throw r[0].status;
        if (!r[1].ok) throw r[1].status;
        return Promise.all([answer(r[0]), r[1].text()]).then(function (d) { return { sha: d[0].sha, text: d[1] }; });
      });
    }
    // a file at the version the listing names, read by its sha: right after a save GitHub may answer the file's path with
    // the text before it for a while, so the editor opened the version before the last move and its next save wrote over
    // that move; a blob read by its sha is that version or nothing (read by the path then, as before)
    function ghBlob(path, sha) {
      return api('/git/blobs/' + sha).then(function (r) { if (!r.ok) throw r.status; return answer(r); }).then(function (d) {
        return { sha: sha, text: new TextDecoder().decode(Uint8Array.from(atob((d.content || '').replace(/\s/g, '')), function (x) { return x.charCodeAt(0); })) };
      }).catch(function () { return ghRead(path); });
    }
    // the versions of all maps in one call (the folder's listing: each file's git sha), in place of two calls per map:
    // a map whose site copy has the repository's sha is the repository's version, read from the site; only a map changed
    // since the site's build is read from GitHub. Kept 5 minutes; null: no listing (each map read on its own)
    // known: a newer sha this page learnt for a path after asking for the listing (its own save, the check after a
    // switch, a refused save), with when; it outranks a listing asked for before it, so a stale listing never hides a
    // version GitHub already said is newer (else the check after the switch reopens in a loop)
    var known;
    function __run22() {   // run at start, in order (__start)
    known = {};
    }
    // a folder of the data repository listed whole (d: its contents listing): GitHub's contents listing stops at 1,000
    // entries, so past that the folder's git tree (main:<path>), in the listing's form; null where the tree is refused
    function dirWhole(path, d) {
      if (!Array.isArray(d) || d.length < 1000) return Promise.resolve(d);
      return api('/git/trees/main:' + path).then(function (r) { return r.ok ? r.json() : null; }).then(function (t) {
        if (!t || !Array.isArray(t.tree) || t.truncated) return null;
        return t.tree.map(function (e) { return { name: e.path, path: path + '/' + e.path, sha: e.sha, size: e.size, type: e.type === 'tree' ? 'dir' : e.type === 'blob' ? 'file' : e.type }; });
      }).catch(function () { return null; });
    }
    function ghList() {
      if (shared.ghDir && Date.now() - shared.ghDir.at < 300000) return shared.ghDir;
      shared.ghDir = { at: Date.now() };
      shared.ghDir.p = api('/contents/maps?ref=main').then(function (r) { return r.ok ? r.json() : null; }).then(function (d) { return dirWhole('maps', d); }).then(function (d) {
        if (!Array.isArray(d)) return null;   // no listing: map by map
        var o = {};
        d.forEach(function (f) { o[f.path] = f.sha; });
        return o;
      }).catch(function () { return null; });
      return shared.ghDir;
    }
    function learnt(path, sha) { known[path] = { sha: sha, at: Date.now() }; }
    function blobSha(t) {   // git's sha of a text, as GitHub gives it
      var u = new TextEncoder().encode(t), h = new TextEncoder().encode('blob ' + u.length + '\0'), all = new Uint8Array(h.length + u.length);
      all.set(h); all.set(u, h.length);
      return crypto.subtle.digest('SHA-1', all).then(function (b) { return Array.from(new Uint8Array(b)).map(function (x) { return (x < 16 ? '0' : '') + x.toString(16); }).join(''); });
    }
    function ghFor(path, sitePub, listed) {   // listed: a map the listing settles (a public version: a file of that name in maps/ or none, never one added since)
      if (!(repo() && token())) return Promise.resolve(undefined);
      if (reGh && reGh.path === path) { var r0 = reGh; reGh = null; return Promise.resolve({ sha: r0.sha, text: r0.text }); }
      var L = ghList();
      return L.p.then(function (d) {
        if (!d || !window.crypto || !crypto.subtle) return ghRead(path);
        var k = known[path], sha = k && k.at >= L.at ? k.sha : d[path];
        if (!sha) return listed ? null : ghRead(path);   // not in the listing (a map added since): GitHub asked, its 404 says not a map of this repository
        return sitePub.then(blobSha).then(function (h) {
          return h === sha ? sitePub.then(function (t) { return { sha: sha, text: t }; }) : ghBlob(path, sha);
        }, function () { return ghBlob(path, sha); });
      });
    }
    function frameOf(p) {   // the frame of the site's drawing (its size and the offset of yEd's coordinates), read when wanted
      if (!p.siteFrame) p.siteFrame = fetch(p.img).then(function (r) { return r.text(); }).then(function (svg) {
        var t = svg.match(/<g transform="translate\(([-\d.]+),([-\d.]+)\)">/), w = svg.match(/ width="([\d.]+)" height="([\d.]+)"/);
        return w ? { width: parseFloat(w[1]), height: parseFloat(w[2]), x0: t ? -parseFloat(t[1]) : 0, y0: t ? -parseFloat(t[2]) : 0, scale: 1, svg: svg } : null;   // a CellDesigner drawing: no offset; svg: taken as the editor's drawing when grouped (begin, adopt)
      }).catch(function () { return null; });
      return p.siteFrame;
    }
    var idle, lastInput, mark;
    function __run23() {   // run at start, in order (__start)
    idle = function () { return new Promise(function (res) { (window.requestIdleCallback || function (f) { setTimeout(f, 0); })(res); }); };
    // lowest priority (it never competes with anything else): a step for a map other than the
    // one shown waits until the reader has not clicked, scrolled, dragged or typed for 1.5 s, then for an idle moment.
    // A step cannot be stopped once begun (the largest, a big CellDesigner map's conversion, 80-160 ms measured
    // headless), so it starts only while the reader is reading, not moving
    lastInput = 0, mark = function () { lastInput = Date.now(); };
    ['pointerdown', 'wheel', 'keydown', 'touchstart'].forEach(function (k) { document.addEventListener(k, mark, { capture: true, passive: true }); });
    document.addEventListener('pointermove', function (e) { if (e.buttons) mark(); }, { capture: true, passive: true });
    }
    function calm() {
      return new Promise(function (res) {
        (function w() { var q = Date.now() - lastInput; if (q >= 1500) idle().then(res); else setTimeout(w, 1500 - q); })();
      });
    }
    function waitFor(m) { return V.current && V.current.id === m.id ? idle() : calm(); }   // the map shown: an idle moment is enough
    // a map's entry: its files asked for now (the map shown at the browser's usual priority, the others low), then, in
    // idle moments, the renderer and a CellDesigner file's GraphML (p.ready, the text editing starts from)
    function ahead(m, low) {
      var url = graphmlOf(m), F = url && formatOfMap(m), A = F && F.ahead;
      if (!url) return null;
      var key = preKey(m), old = bank[m.id];
      if (old && old.key === key && (!old.bad || (low && Date.now() - old.bad < 300000))) return old;
      var file = url.split('?')[0].split('/').pop(), path = filePath('maps', file);
      var own = A.path && A.path(m);   // none on a public version (the owner's map is edited, not it): its file's own name
      if (own) { path = own; file = path.split('/').pop(); }   // a map edited as a copy of its own (SBGN-ML: maps/sbgn-ml/...), under the file's own name
      if (m.published && m.editPath) { path = m.editPath; file = path.split('/').pop(); }   // a map kept in published/: its file in the site repository (api)
      var p = { key: key, id: m.id, path: path, file: file, img: m.image + V.ver(m), F: F };
      if (A.base) { p.base = A.base(m, low); p.base.catch(function () { p.bad = p.bad || Date.now(); }); }
      p.sitePub = fetch(url, { cache: 'no-cache', priority: low ? 'low' : 'auto' }).then(function (r) { if (!r.ok) throw r.status; return r.text(); });
      // the repository's version (newer than the site while a build runs) and its sha, which makes GitHub refuse a save
      // over a version changed meanwhile; null: not a map of this repository (saved as a file)
      p.gh = m.mine ? Promise.resolve(null) : ghFor(path, p.sitePub, !!m.publicAt && !m.priv);   // a public version's file is the build's name, in maps/ only by chance: not asked for by its path at each showing (two reads answered 404)
      // a file or GitHub that failed: the sweep leaves the map for 5 minutes (a refused token, a rate limit, no
      // connection: else every map switch asked again for every map); opening the map asks afresh
      var drop = function () { p.bad = p.bad || Date.now(); };
      p.sitePub.catch(drop); p.gh.catch(drop);
      bank[m.id] = p;
      return p;
    }
    // the edited text this page holds for a map in the viewer's keeping (a draft shown, or a drawing still ahead of the
    // site's), read without V.keep (it would load a stored drawing and replace the viewer's kept one); null: none
    function heldText(m) { var k = V.kept; return k && k.id === m.id && (k.draft || V.behind(m, k)) && k.text ? k.text : null; }
    function readyOf(p, m) {   // made again when an earlier try stopped (editing began, a newer entry)
      if (p.ready) return p.ready;
      var A = p.F.ahead, still = function () { return bank[m.id] === p && !on; };
      var r = p.ready = A.load().then(function () {
        return Promise.all([heldText(m) || p.sitePub, p.gh]);
      }).then(function (x) {
        p.t = x[1] ? x[1].text : x[0];
        if (!A.graphml) return p;   // a GraphML map is ready as it is
        return Promise.resolve(p.base || null).then(function (b) { if (p.base) p.b = b; return waitFor(m); }).then(function () {   // the GraphML of a CellDesigner or SBGN-ML text: a step of its own
          if (!still()) throw 0;
          var keep = V.current && V.current.id === m.id ? m.id : false;   // a CellDesigner file's document kept for the map shown
          var here = function () { if (!still()) throw 0; return A.graphml(p.t, p.b, keep); };
          var off = A.graphmlOff ? A.graphmlOff(p.t, p.b) : null;   // made off the page's thread where the format can (SBGN-ML: sbgn.js sbOff), else here
          return (off ? off.then(null, here) : Promise.resolve().then(here)).then(function (g) { if (!still()) throw 0; p.g = g; return p; });
        });
      });
      r.catch(function () { if (p.ready === r) p.ready = null; });
      return r;
    }
    // the editor's own drawing of a map (each node and line in a group of its own, for live drags), made from the text
    // editing will start from, so the switch only puts it in (else 100-320 ms of
    // frozen page on entering edit on large maps). In steps, each in its own idle moment, so no step freezes the page
    // long enough to be felt while the map is only looked at (one step was 84-134 ms on large maps)
    function drawAhead(p, m) {
      if (p.drawn) return p.drawn;
      var F = p.F, mine = {};
      var still = function () { return bank[m.id] === p && !on && p.drawn === mine.p; };
      var rd = function (x) { return new DOMParser().parseFromString(x, 'application/xml'); };
      var g, d, g2, d2, dm;
      frameOf(p);
      mine.p = p.drawn = readyOf(p, m).then(function () {
        if (!still()) throw 0;
        g = p.g || p.t;   // a CellDesigner or SBGN-ML map: the GraphML made of it
        d = rd(g);
        g2 = F.ownFrame ? g : shiftedAhead(g, d);   // a map with negative places is shifted on entering edit (noNegative)
        d2 = g2 === g ? d : rd(g2);
        p.docs = g2 === g ? [{ text: g, doc: d }] : [{ text: g, doc: d }, { text: g2, doc: d2 }];   // the documents the editor reads its file into
        return waitFor(m);
      }).then(function () {
        return Promise.all([frameOf(p), p.sitePub]);
      }).then(function (x) {
        if (!still()) throw 0;
        // the site's picture already the editor's drawing of the text editing starts from (grouped, render.js): nothing
        // drawn again, editing takes it as it is (adopt); only its page elements made ahead, and only on a map small
        // enough for one idle moment (a larger one is put in when editing starts)
        var fr = x[0];
        if (fr && fr.svg && fr.svg.indexOf(' data-n="') >= 0 && fr.svg.indexOf(' data-act="') < 0 && p.t === x[1] && ofRendererNow(F, fr.svg) !== false) { dm = { cd: null, text: null, pic: null, own: fr.svg }; p.memo = dm; return waitFor(m); }
        if (F.ahead.draw) dm = F.ahead.draw(p.t, g);   // CellDesigner: its own renderer, { cd: true, base, text, q }
        else { var y = window.yrender.render(d2, { classes: true, groups: true, sbgn: !!F.ahead.sbgn, activities: false }); dm = { cd: false, text: g2, r: [window.yrender.stamp(y.svg), y.errors] }; }   // the renderer only reads the document
        p.memo = dm;
        return waitFor(m);
      }).then(function () {
        if (!still() || p.memo !== dm) throw 0;
        if (dm.own && dm.own.length >= 3e6) return;
        dm.rec = dm.own || (dm.q ? dm.q[0] : dm.r[0]);   // the drawing as the page's elements, ready to put in
        dm.pic = document.importNode(new DOMParser().parseFromString(dm.rec, 'image/svg+xml').documentElement, true);
      }).then(function () {   // the format's opening of this text (SBGN-ML: its fixes and the moves written once), used once by the switch
        if (!F.ahead.open) return;
        return waitFor(m).then(function () { if (still()) F.ahead.open(p.t, p.b || null); });
      });
      mine.p.catch(function () { if (p.drawn === mine.p) p.drawn = null; });
      return mine.p;
    }
    function dropDrawing(p) { p.drawn = null; p.memo = null; p.docs = null; }
    // the sweep: the map shown made ready to edit (its files, its GraphML, its drawing, each step in an idle moment)
    function sweep() {
      var cur = V.current, m = cur && V.byId[cur.id];   // by id: a map just edited is shown as a copy of its entry
      if (!m || !graphmlOf(m)) return;
      Object.keys(bank).forEach(function (id) { if (!V.byId[id]) delete bank[id]; else if (id !== m.id && !bank[id].kept) dropDrawing(bank[id]); });   // other maps' drawings let go, but the map just edited (keepAhead: back to it at once)
      var p = ahead(m, true);   // low: a map whose reading failed is left 5 minutes, not asked again at every sign
      if (p) drawAhead(p, m).catch(function (e) { failed("core.js sweep", e); });
    }
    // in the first idle moment once the map has shown, only where the Edit tab is (book/loading-order.md, The Edit panel
    // at once): its steps are each an idle moment's work on the page, the longest made off the page's thread
    // (an SBGN-ML map's reading and writing: sbgn.js sbOff), so a click meanwhile is not held up; a format whose longest
    // step is still made on the page (ahead.slow(m): a large CellDesigner file's conversion, SBML's) waits until the reader has stayed on the
    // map 2 s without moving, as before, and so does a map over 1 MB (its GraphML read into the page's document, 0.6 to
    // 0.9 s with the CPU four times slower on a 1.7 MB map). now: the pointer on the Edit tab, at once
    function aheadSoon(now) {
      clearTimeout(preTimer);
      aheadFor = V.current ? V.current.id : null;
      var cur = V.current && V.byId[V.current.id], F = cur && graphmlOf(cur) && formatOfMap(cur), soon = now || !!(F && F.ahead && !(cur.size > 1e6) && !(F.ahead.slow && F.ahead.slow(cur)));
      preTimer = setTimeout(function () {
        (soon ? idle() : calm()).then(function () {
          var eb = document.querySelector('#m2-rail .m2-ri[data-win="edit"]');
          if (on || !eb || !eb.offsetParent || !V.current || V.current.id !== aheadFor) return;
          sweep();
        });
      }, soon ? 0 : 2000);
    }
    function editShown() { return editMap(V.current); }   // the map on screen, if it is drawn from its own GraphML or CellDesigner file
    var workWait;   // set by editMap (undefined until the first opening: not waiting)
    function editMap(m, sure) {   // sure: the question below answered yes
      var url = graphmlOf(m);
      if (!url) return;
      // connected to GitHub, a public version is never edited itself (its save would write a new file under its public
      // name): the page shows its working map, which the Edit window then edits; until the owner's maps are read, it waits
      var wk = token() && repo() && V.workFor ? V.workFor(m) : m;
      workWait = wk !== m && wk !== 'switch';   // waiting for the owner's maps, or nothing to edit: tried again once they are read (main.js again)
      if (wk !== m) {
        if (workWait) { buttons(); between(false); }
        // no working map at all (deleted or renamed in GitHub, its page no longer naming this map): said, never an empty
        // window; Make a copy in Website works from the row itself (own.js webBare)
        if (wk === null) warn(m.title + ' has no working map in GitHub to edit (deleted or renamed there). Right-click it and choose Make a copy to edit a copy.');
        return;
      }
      clearTimeout(preTimer);   // the opening reads what it needs itself
      if (!V.draftsDone()) { V.draftsIn.then(function () { setTimeout(shown, 0); }); return; }   // a draft of this map read first
      if (shared.dirty && !site && !sure) {
        var was = name;
        ask({ title: 'Changes not saved', text: 'Drop the unsaved changes to ' + was + ' and edit this map?', yes: 'Edit this map' }).then(function (go) { if (go && name === was) editMap(m, true); });
        return;
      }
      if (saveTimer) push();
      var tk = ++opening;
      openKey = { tk: tk, id: m.id };
      var p = ahead(m), file = m.mine ? m.file : p.file, path = p.path;
      editPre = p;   // kept on leaving (keepAhead)
      // the picture on screen is the site's drawing of its published file: its frame (size and the offset of yEd's
      // coordinates) is read from that SVG, so editing starts on it without a redraw; the moved map is drawn again
      var k = V.keep(m), shownPic = V.img;
      var published = k && k.text ? Promise.resolve(k.text) : p.sitePub;
      var frame = k ? Promise.resolve({ width: k.width, height: k.height, x0: k.x0, y0: k.y0, scale: 1 }) : frameOf(p);   // a kept drawing is drawn again (its frame carries the canvas fit's shift)
      var go = function (t, s) {
        return Promise.all([published, frame, p.sitePub, frameOf(p)]).then(function (r) {
          if (tk !== opening) return;   // left, or another map opened, meanwhile
          // what was read ahead for this map handed to the editor, used once (made again by the sweep if wanted)
          drawMemo = p.memo || null; preDoc = p.docs || [];
          if (p.g && p.t === t && p.F.ahead.took) p.F.ahead.took(t, p.g);   // CellDesigner: the GraphML made ahead known to the opening
          dropDrawing(p);
          var same = r[1] && V.img === shownPic && V.current === m ? Object.assign({}, r[1], { text: r[0] }) : null;
          if (s) { s.id = m.id; s.v = V.ver(m); if (s.pending) s.pub = r[2]; }   // the site's own text: a draft back to it is let go
          openTitle = m.title;   // the map's own title in the first line said, not its file's name
          return Promise.resolve(p.base || null).then(function (b) { if (tk === opening) return start(t, file, null, s, same, b); }).then(function () {
            openTitle = null;
            if (tk !== opening) return;
            var Fs = formatOfText(r[2]);   // the site's text as the editor's GraphML, its format's way
            siteRef = r[3] ? baseOf(Fs && Fs.asGraphml ? Fs.asGraphml(r[2]) : r[2], r[3]) : null;
            map.title = m.title; document.getElementById('m2-title').textContent = m.title;
            if (passAfter) { var pa = passAfter; passAfter = null; setTimeout(function () { passSay(pa, true); }, 0); }   // a join's line, said once the opening's own change is made
          });
        });
      };
      // the map's own file not loaded (the site's copy missing, no connection): said, not left at Opening
      var notLoaded = function (e) {
        if (tk !== opening) return;
        if (V.offline ? V.offline() : !navigator.onLine) return warn(m.title + ' is not in this browser. Open it once online, or choose Keep for offline on its right-click.');   // the picture can be kept while the file is not: viewing works offline, editing needs the file
        warn(m.title + ' cannot be edited: its file did not load (' + e + ').');
      };
      var fromSite = function (s) { return published.then(function (t) { return go(t, s); }).catch(notLoaded); };
      quiet();
      var w = m.mine && mine[m.id];
      if (w && w.site && !w.path) { warn(m.title + ' is still being built. Try again in a few minutes.'); return; }   // sent by an older version: its file's sha not known
      if (w && w.site && repo() && token()) {   // on its way to the site: edited and saved there, the record kept beside (after a send of its changes under way)
        return Promise.resolve(upRun).then(function () {
          var w2 = mine[m.id];
          if (tk !== opening || !w2) return;
          return fromSite({ path: w2.path, sha: w2.sha, saved: w2.saved, mine: true }).then(function () {
            if (tk === opening && on && site && site.mine && site.id === m.id && src() !== site.saved) { shared.dirty = true; changed(); }   // moves not on GitHub yet: saved now
          });
        });
      }
      if (m.mine) return fromSite({ path: null, sha: null, pending: true, mine: true }).then(function () {   // a reader's own map: in this browser (and its folder with no token), its changes sent once connected
        if (tk === opening && on && site && site.mine && site.pending && repo() && token()) toGh(site);   // connected: sent to GitHub now
      });
      if (!repo()) return fromSite(null);
      if (!token()) return fromSite({ path: path, sha: null, pending: true });
      // the map just left, its save still on its way to GitHub: edited again at once from the text left (moves made since
      // that save included), not after GitHub's answer and a read of the file (a wait of 1 to 3 s with the panel greyed,
      // and the picture on screen replaced meanwhile, so the map jumped by the canvas fit's shift when the editor opened).
      // Its sha comes from that save's answer before this editing's first save goes (push, after)
      var from = putOpen && putOpen === site && site.id === m.id && sending[m.id] != null && !site.pending && !site.clashed && !stuck && !drawing && site.path === path ? site : null;   // not once its answer is in (a clash joined and reopened, joinOpen); not while the last move is still drawn (src() without it)
      if (from) {
        var tl = src(), sent = sending[m.id], was = function () { return from.saved != null ? from.saved : from.base; };
        var ss = { path: path, sha: from.sha, saved: was(), after: from }, sha0 = from.sha;
        // that save's whole run ended (a clash joined, a retry, a failure): this editing goes on from GitHub's version as
        // it left it; a text that differs from it is saved (moves made after that save, a save that failed)
        saving.then(function () {
          if (ss.after !== from) return;
          ss.after = null; ss.sha = from.sha; ss.saved = was(); delete unsaved[m.id];
          if (!(on && site === ss)) return;
          // GitHub's version is new (the save went, or a clash was joined there) and is neither text: changes made
          // elsewhere, opened again on it. A save that did not go leaves the sha as it was: the text is saved again
          if (from.sha !== sha0 && ss.saved !== sent && ss.saved !== tl && !edits && src() === tl) { on = false; editMap(m); return; }
          if (src() !== ss.saved) { shared.dirty = true; changed(); }
        });
        return go(tl, ss).then(function () {
          if (tk === opening && on && site === ss && !ss.after && src() !== ss.saved) { shared.dirty = true; changed(); }   // its answer came while this opening ran
        }, notLoaded);
      }
      // a save of this map still in the outbox (a send that failed, the last visit's): sent first, and GitHub read again
      // when it went, else the text waiting is taken up as moves not saved
      var obK = keyOf(m.id), had = null, gp = outboxLoad().then(function () { had = outboxGet(obK); return had ? sendWaiting() : null; })
        .then(function () { return had && !outboxGet(obK) ? ghRead(path) : p.gh; });
      gp.then(function (g) {
        // moves of this map not saved on GitHub when editing was left: taken up again and saved (saved: GitHub's text,
        // for the check of a refused save; an SBGN-ML map's edited copy not made yet: none on GitHub still); GitHub
        // changed elsewhere meanwhile: the versions joined (joined), the other side kept as a copy where both changed one item
        var u = unsaved[m.id], o = outboxGet(obK);
        if (!u && o) u = { text: o.text, site: { sha: o.sha, saved: o.saved }, also: o.also };
        var usha = u ? u.site.sha || null : undefined, j = null;
        delete unsaved[m.id];
        if (u && g && g.sha !== usha && g.text !== u.text) {   // changed there since: the three versions joined (merge.js)
          var ub = u.site.saved != null ? u.site.saved : u.site.base;
          if (g.text !== ub && g.text !== u.also) { j = joined(ub, u.text, g.text); u.text = j.text; }
        }
        if (u && g && g.text === u.text) { u = null; outboxDone(obK, o ? o.text : null).then(waitShow); }   // GitHub has it already (the record read let go, not a newer one)
        if (u) return go(u.text, g ? { path: path, sha: g.sha, saved: g.text } : { path: path, sha: null }).then(function () {
          if (tk !== opening) return;
          shared.dirty = true; changed(); note();
          if (j && j.real) otherKept(m.id, m.topic || m.title, j, g.text).then(function (l) { passSay(l, true); });   // said until the next change
        }, notLoaded);
        if (!g && p.F.ahead.path) return published.then(function (t) { return go(t, { path: path, sha: null }); }).catch(notLoaded);   // a map edited as a copy of its own (SBGN-ML) with no copy yet: the first save makes it
        if (!g) return fromSite(null);   // not a map of this repository: saved as a file
        return go(g.text, { path: path, sha: g.sha }).then(function () {
          if (tk !== opening) return;
          recheck(p, g, m);
        }, notLoaded);
      }, function (e) {
        if (tk !== opening) return;
        // only a token GitHub refuses stops editing (401, a 403 of its own: a spent allowance comes as a 429, gh)
        var refused = e === 401 || e === 403, o = outboxGet(obK);   // GitHub not reached: a save waiting for this map is edited further, sent later
        if (o && !refused) return go(o.text, { path: path, sha: o.sha, saved: o.saved }).then(function () { if (tk === opening) { shared.dirty = true; changed(); sendFailed('net'); } }, notLoaded);
        // GitHub not reached (no connection, its hourly allowance spent, not answering): edited from the copy kept in this
        // browser or the site's own file, on the version last known (index.json's src for the site's file); the first
        // save waits in the outbox and finds out on sending whether GitHub has changed since (a clash joined, push)
        if (!refused) {
          var ksha = known[path] ? known[path].sha : p.F.ahead.path ? null : m.src || null;
          return published.then(function (t) { return go(t, { path: path, sha: ksha, saved: t }); }).catch(notLoaded);
        }
        warn('Map not read from GitHub. Check the token (' + e + ').'); ghAgain();
      });
    }
    // the repository's version read ahead may have changed since (another tab, another person): checked once more right
    // after the switch, in the background; with no move made yet editing simply goes on from the newer version, with a
    // move made the save finds it and says so, as before
    function recheck(p, g, m) {
      var s0 = site;
      shared.recheckP = api('/contents/' + p.path + '?ref=main').then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
        if (!d || d.sha === g.sha || !on || site !== s0) return;
        if (passed[p.path] && passed[p.path][d.sha]) return;   // the file's path answered with a version this page's own save replaced (GitHub does for a while after a save): not newer
        learnt(p.path, d.sha);
        if (bank[p.id] === p) forget(p.id);
        if (!edits && !shared.dirty) { on = false; editMap(m); }   // the site's map, not the editor's own (V.current is that now)
      }).catch(function (e) { failed("core.js recheck", e); });
    }
    // the token: pasted once, checked against the repository, kept in this browser only (localStorage)
    function __run24() {   // run at start, in order (__start)
    var ghc = document.createElement('p'); ghc.className = 'm2-set-note m2-tok-classic'; ghc.textContent = tokClassic(); box.querySelector('#m2-ed-gh-go').before(ghc);
    tokWatch(box.querySelector('#m2-ed-gh-token'), ghc);
    box.querySelector('#m2-ed-gh-go').addEventListener('click', function () {
      var v = box.querySelector('#m2-ed-gh-token').value.trim();
      if (!v) return;   // a classic token is said under the field (tokWatch), and taken
      connect(v).catch(function (e) { warn(e === 'keep' ? 'This browser cannot store the token.' : /^The token/.test(e) ? e : tokNot(e)); ghAgain(); });
    });
    }
    // the token checked against the repository and kept; the maps kept elsewhere go to GitHub. Refused: the token
    // removed, the reason given to the caller (the Edit window's field, or the switch window)
    function tokNot(e) {   // a token not taken: GitHub's hourly allowance spent is no refusal of the token (gh's 429)
      var w = e === 429 && ghWait();
      return w ? 'GitHub\'s hourly allowance is spent; connect again after ' + new Date(w).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + '.' : 'The token was not accepted (' + e + ').';
    }
    function connect(v) {
      var was = token();   // a token pasted that GitHub refuses gives this one back: the kept maps stay listed, never let go for it
      try { localStorage.setItem(TOKEN_KEY, v); } catch (e) { return Promise.reject('keep'); }
      quiet();
      return api('').then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); }).then(function (d) {
        if (!d.permissions || !d.permissions.push) throw 'The token cannot write to ' + repo() + '.';   // said as it is (a refusal by GitHub is said with its status)
        box.querySelector('#m2-ed-gh-token').value = '';
        markAsked(); ghWant = false;
        offSay = null;
        upAll();   // the reader's maps kept in this browser go to GitHub
        privRead();   // the data repository's maps, on a site that draws only the published maps (own.js)
        waitFail = false; sendWaiting();   // saves kept while the token was refused, or before it was taken away, sent
        if (on && site && site.mine) { buttons(); quiet(); if (site.pending) toGh(site); return; }   // a reader's map edited: sent (or its save taken up), then saved there
        var moved = shared.dirty || !!(site && site.pending && src() !== site.pub);   // moves kept in the browser count too
        if (on && site) {   // connected while editing: go on from the repository's version, keeping the moves made
          var keep = shared.text;
          var s0 = site, copy = !!shared.F.ahead.path;   // (s0.base: the text editing started from)
          Promise.resolve(saving).catch(function (e) { failed("core.js connect", e); }).then(function () { return Promise.all([api('/contents/' + s0.path + '?ref=main').then(function (r) { return r.status === 404 && copy ? {} : answer(r); }),   // a map edited as a copy of its own (SBGN-ML) with no copy yet: the first save makes it
            api('/contents/' + s0.path + '?ref=main', { headers: { Accept: 'application/vnd.github.raw' } }).then(function (r) { return r.status === 404 && copy ? s0.base : r.text(); })])
            .then(function (f) {
              if (!on || site !== s0) return;   // another map opened meanwhile: this one stays as kept in the browser, taken up when it is opened again (its moves never written into the map open now)
              s0.pending = false; buttons();
              // compared with what this page last saved there, not with the text editing began from (else every save made
              // before a Disconnect read as a change by someone else)
              if (f[1] !== (s0.saved != null ? s0.saved : s0.base)) {
                if (moved) return conflict(s0, keep);   // changed elsewhere meanwhile: joined (joinOpen), on the version editing knew, so the join sees the change
                s0.sha = f[0].sha || null; stuck = true; warn('The map changed on GitHub since you opened it. Stop editing and open it again; nothing is lost.'); return;
              }
              s0.sha = f[0].sha || null;
              if (s0.id) Promise.resolve(unkeep(s0.id)).then(function () { s0.known = null; }, function (e) { failed("core.js connect", e); });   // GitHub holds the map from now on; nothing kept in this browser now (else a second Disconnect read the draft's going as another tab's change)
              if (moved) { setText(keep); shared.dirty = true; push(); } else quiet();
            }); });
        } else { buttons(); quiet(); }
      }).catch(function (e) {
        try { if (was && was !== v) localStorage.setItem(TOKEN_KEY, was); else localStorage.removeItem(TOKEN_KEY); } catch (x) { failed("core.js connect", x); }
        privOff(false);   // out of the list while no token is in; kept in this browser (only Disconnect lets them go)
        if (was && was !== v) privRead();
        throw e;
      });
    }
    function __run24b() {   // run at start, in order (__start), after __run24
    // Switch where maps are saved: a change of setup, not of the map, so never one click: a window offers the
    // places it is not now (all three at the first change in a browser) and Cancel is the default (Enter, Esc, a click beside it); from GitHub, once done, nothing more is said (Disconnected: is a choice, msgs.js)
    offSay = null; ghWant = false;
    box.querySelector('#m2-ed-gh-off').addEventListener('click', function () { askSwitch(false); });
    box.querySelector('#m2-ed-this').addEventListener('click', editShown);
    }
    var offSay;   // the state while disconnected, kept in Settings, Messages, shown nowhere (null: connected, or never disconnected on this page)
    function disconnect() {
      var s = site, w = saveTimer ? push() : (saving || Promise.resolve());   // a save waiting goes now, with the token still there
      try { localStorage.removeItem(TOKEN_KEY); } catch (e) { failed("core.js disconnect", e); }
      if (s && !s.pending) {   // further moves kept in this browser (else lost silently); pub: GitHub's text as this page last wrote it
        s.pending = true; s.pub = s.saved || s.base; s.fromDraft = false;
        Promise.resolve(w).catch(function (e) { failed("core.js disconnect", e); }).then(function () { if (s.pending && s.saved != null) s.pub = s.saved; });   // the save under way, once through
      }
      privOff(true);   // the data repository's maps out of the list, and their drawings out of this browser
      offSay = 'Disconnected: changes kept in this browser only. Paste a token below to save to GitHub again.';
      buttons(); quiet();
    }
    function askSwitch(first) {   // first: the first edit in this browser, all three places offered, ordered by what the browser can do
      var veil = document.createElement('div'), w = document.createElement('div'), back = document.activeElement;
      veil.className = 'm2-me-veil'; w.className = 'm2-ask m2-ask-switch m2-ipop-beside';
      w.setAttribute('role', 'alertdialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-labelledby', 'm2-ask-h');
      // first: all three places, ordered by what the browser can do; else two choices, the places they are not saved now, each a card with one
      // line and a circled i (its text in the shared info window, set beside this window by .m2-ipop-beside). From
      // GitHub: a folder (own.js moveOut copies the maps there, then the token goes) or this browser, GitHub left as it
      // is. From a folder: GitHub (the token step, then own.js upAll and moveBack) or this browser (the folder let go).
      // From this browser: a folder (chooseFolder) or GitHub. "(recommended)" on a place nothing is lost from, never on
      // this browser. Cancel stays the default
      var n = canFolder ? toMove().length : 0, esc = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); };
      var info = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" aria-hidden="true"><circle cx="8" cy="8" r="7.2" stroke-width="1.1"/><path d="M8 7.3v4.2" stroke-width="1.8" stroke-linecap="round"/><circle cx="8" cy="4.6" r="1.2" fill="currentColor" stroke="none"/></svg>';
      var card = function (cls, name, line, text, off) {
        return '<div class="m2-ask-opt m2-ipop-row"><button type="button" class="' + cls + '"' + (off ? ' disabled' : '') + '><b>' + name + '</b><span>' + line + '</span></button>' +
          '<button type="button" class="m2-ask-i m2-itip" aria-label="About ' + name + '" data-info="' + esc(text) + '" aria-expanded="false">' + info + '</button></div>';
      };
      var from = repo() && token() ? 'gh' : canFolder && V.folderName() ? 'folder' : 'browser';
      // one text per place, the same on its card and beside Now; the folder the one marked recommended (GitHub is for
      // those who work with it, its versions the advantage), this browser never
      var about = {
        gh: 'Every change is saved on GitHub, which keeps every version.',
        folder: 'Every change is saved to a folder on your computer. Chrome and Edge only.',
        browser: 'Every change is kept in this browser only, and lost if the browser\u2019s cookies and site data are cleared.'
      };
      var cFolder = card('m2-ask-copy', 'Work from a folder' + (canFolder ? ' (recommended)' : ''), !canFolder ? 'Chrome or Edge only.' : first ? 'Saved to a folder on your computer. Fastest setup.' : 'Saved to a folder on your computer', about.folder, !canFolder);
      var cGh = card('m2-ask-gh', 'Work on GitHub', first ? 'Every save kept as a version' : 'Saved to GitHub', about.gh);
      var cBrowser = card('m2-ask-yes', 'Work in this browser', first ? 'No setup: kept in this browser only' : 'Kept in this browser only', about.browser);
      var now = (from === 'gh' ? 'GitHub' + (repo() ? ' (' + esc(repo()) + ')' : '') : from === 'folder' ? 'Folder (' + esc(V.folderName()) + ')' : 'This browser') +
        '<button type="button" class="m2-ask-i m2-ask-nowi m2-itip" aria-label="About where maps are saved now" data-info="' + esc(about[from]) + '" aria-expanded="false">' + info + '</button>';
      var cards = first ? (canFolder ? cFolder + cGh + cBrowser : cBrowser + cGh + cFolder) : from === 'gh' ? (canFolder && !n ? '' : cFolder) + cBrowser : from === 'folder' ? cGh + cBrowser : cFolder + cGh;
      var head = first ? 'Where should your maps be saved?' : 'Switch where maps are saved', nowP = first ? '' : '<p class="m2-ask-now">Now: ' + now + '</p>';
      // GitHub from a folder or this browser: a second step asking for the token, with its kind, repositories and permissions
      w.innerHTML = '<div class="m2-ask-pick"><h3 id="m2-ask-h">' + head + '</h3>' + nowP + cards +
        '<p class="m2-ask-say" hidden></p><button type="button" class="m2-ask-no">Cancel</button></div>' +
        '<div class="m2-ask-tok" hidden><h3 id="m2-ask-th">Work on GitHub</h3><p class="m2-ask-how">' + tokHow() + '</p><input type="password" class="m2-ask-tin" placeholder="GitHub token" autocomplete="off" aria-label="GitHub token"><p class="m2-ask-how m2-tok-classic" hidden>' + tokClassic() + '</p><button type="button" class="m2-ui-ask m2-ask-go">Connect</button><p class="m2-ask-say" hidden></p><button type="button" class="m2-ask-no">Back</button></div>' +
        '<div class="m2-ask-busy" hidden><h3></h3><div class="m2-ask-bar"><i></i></div><p class="m2-ask-say"></p></div>' +
        '<div class="m2-ask-done" hidden><h3></h3><p>Every change is saved in this folder. GitHub is unchanged.</p><button type="button" class="m2-ui-ask m2-ask-ok">OK</button></div>';
      veil.appendChild(w); document.body.appendChild(veil);
      var busy = false, cardOpen = false;
      var close = function (then) {   // then: what follows the window, if anything
        if (busy) return;   // copying: the window stays until it is done or refused
        veil.remove(); window.removeEventListener('keydown', key, true); document.removeEventListener('pointerdown', seen, true);
        if (back && back.isConnected && back.focus) back.focus();
        if (then) then();
      };
      var pick = w.querySelector('.m2-ask-pick'), wait = w.querySelector('.m2-ask-busy'), done = w.querySelector('.m2-ask-done');
      var no = pick.querySelector('.m2-ask-no'), yes = w.querySelector('.m2-ask-yes'), gh = w.querySelector('.m2-ask-gh'), tok = w.querySelector('.m2-ask-tok'), cp = w.querySelector('.m2-ask-copy'), say = pick.querySelector('.m2-ask-say');
      var order = function () { return Array.prototype.filter.call(w.querySelectorAll('button, input'), function (b) { return b.offsetParent && !b.disabled; }); };
      var popped = function () { return !!document.querySelector('.m2-ipop'); };
      // a press while a circled i's window is open closes that window only (its own listener); registered before it, so
      // the window is still there when this reads it
      var seen = function () { cardOpen = popped(); };
      document.addEventListener('pointerdown', seen, true);
      var key = function (e) {   // the page behind takes no keys; Esc closes a circled i's window first, then this one
        if (e.key === 'Escape' && popped()) return;
        e.stopImmediatePropagation();
        if (e.key === 'Escape') { e.preventDefault(); close(false); }
        else if (e.key === 'Enter' && document.activeElement === tin) { e.preventDefault(); go(); }   // the field's Enter connects (keys stop here, so not by the field's own listener)
        else if (e.key === 'Tab') { e.preventDefault(); var o = order(); if (o.length) o[(o.indexOf(document.activeElement) + (e.shiftKey ? o.length - 1 : 1)) % o.length].focus(); }
      };
      no.addEventListener('click', function () { close(false); });
      if (yes) yes.addEventListener('click', function () {
        if (from === 'gh') return copyOut(null);   // the maps copied into this browser first, as into a folder (asked, once copied)
        markAsked();   // this browser chosen
        close(from === 'folder' ? function () { folderForget().then(function () { folderOk = null; buttons(); localBox(); V.refreshMine(); }); } : null);
      });
      var tsay = tok.querySelector('.m2-ask-say'), tin = tok.querySelector('.m2-ask-tin'), tgo = tok.querySelector('.m2-ask-go');
      tokWatch(tin, tok.querySelector('.m2-tok-classic'));
      if (gh) gh.addEventListener('click', function () { pick.hidden = true; tok.hidden = false; w.setAttribute('aria-labelledby', 'm2-ask-th'); tin.focus(); });
      tok.querySelector('.m2-ask-no').addEventListener('click', function () { tok.hidden = true; tsay.hidden = true; pick.hidden = false; w.setAttribute('aria-labelledby', 'm2-ask-h'); gh.focus(); });   // Back: to the choices
      var go = function () {   // the Edit window's own connect; refused, said here and the window stays
        var v = tin.value.trim(); if (!v || busy) return;
        busy = true; tgo.disabled = true; tsay.hidden = true;
        connect(v).then(function () { busy = false; offSay = null; buttons(); quiet(); localBox(); close(false); }, function (e) {
          busy = false; tgo.disabled = false; tsay.hidden = false; tsay.classList.add('m2-ask-bad');
          tsay.textContent = e === 'keep' ? 'This browser cannot store the token.' : /^The token/.test(e) ? e : tokNot(e);
        });
      };
      tgo.addEventListener('click', go);
      w.querySelector('.m2-ask-ok').addEventListener('click', function () { close(false); });
      if (cp && canFolder && from !== 'gh') cp.addEventListener('click', function () { close(false); chooseFolder().then(function () { if (V.folderName()) markAsked(); buttons(); localBox(); }, function (e) { failed("core.js askSwitch", e); }); });   // from this browser: the folder chosen, the maps written there
      // from GitHub: every map the list shows copied into a folder (dir) or this browser (null), then the token removed;
      // GitHub left as it is, and what changes sent back when connected again (moveBack)
      var copyOut = function (dir) {
        busy = true; say.hidden = true; say.classList.remove('m2-ask-bad');
        var where = dir ? '\u201c' + dir.name + '\u201d' : 'this browser';
        pick.hidden = true; wait.hidden = false; wait.querySelector('h3').textContent = 'Copying to ' + where;
        var bar = wait.querySelector('.m2-ask-bar i'), line = wait.querySelector('.m2-ask-say');
        bar.style.width = '0'; line.textContent = '';
        var tell = function (t) {
          var m = /^Copying (\d+) of (\d+)/.exec(t);
          if (m) { bar.style.width = (100 * (+m[1] - 1) / +m[2]) + '%'; line.textContent = m[1] + ' of ' + m[2] + ' maps'; }
          else { bar.style.width = '100%'; line.textContent = t.replace(/^Copying images: .*/, 'The images'); }
        };
        var cur = (on ? V.chosen : V.current || V.chosen) || null; cur = cur && cur.id;   // the map shown: while editing V.current is the editor's own map (id edit), the list's chosen one is the map
        if (on) { var st = box.querySelector('#m2-ed-stop'); if (st && !st.hidden) st.click(); }   // editing stopped first, a save waiting sent, so the copy has every move
        var res;
        return Promise.resolve(saveTimer ? push() : saving).catch(function (e) { failed("core.js copyOut", e); }).then(function () { return moveOut(dir, tell); }).then(function (r) {
          res = r; disconnect(); if (!dir) markAsked();   // this browser chosen, only now it holds the maps
          if (!dir && V.folderName()) return folderForget().then(function () { folderOk = null; });   // this browser chosen: a folder remembered let go too, as from a folder
        }).then(function () {
          offSay = null; buttons(); quiet(); localBox(); V.refreshMine();   // the list without the site's entries, their copies in their place
          noteSay('Disconnected. ' + res.n + (dir ? ' maps copied to ' + dir.name + ' and saved there from now on.' : ' maps copied to this browser and kept there from now on.'));
          if (cur && res.ids[cur]) setTimeout(function () { V.go(res.ids[cur]); }, 0);   // the map shown: its copy in its place
          wait.hidden = true; done.hidden = false; done.querySelector('h3').textContent = dir ? 'Working from ' + where : 'Working in this browser';
          done.querySelector('p').innerHTML = dir ? 'Every change is saved in this folder. GitHub is unchanged.' : 'Every change is kept in this browser only. GitHub is unchanged.';
          busy = false; done.querySelector('.m2-ask-ok').focus();
        }).catch(function (e) {
          busy = false; wait.hidden = true; pick.hidden = false;
          say.hidden = false; say.classList.add('m2-ask-bad');
          say.textContent = 'Not copied, still on GitHub (' + String(e && e.message ? e.message : e).replace(/\.$/, '') + ')' + (dir ? '. Copy again to go on where it stopped.' : '.');
        });
      };
      if (cp && canFolder && from === 'gh') cp.addEventListener('click', function () {
        window.showDirectoryPicker({ id: 'atlas-maps', mode: 'readwrite' }).then(copyOut, function (e) {
          if (e && e.name === 'AbortError') return;   // no folder chosen: the window as it was
          say.hidden = false; say.classList.add('m2-ask-bad'); say.textContent = 'Not copied, still connected to GitHub (' + String(e && e.message ? e.message : e).replace(/\.$/, '') + ').';
        });
      });
      veil.addEventListener('pointerdown', function (e) { if (e.target === veil && !cardOpen) close(false); });
      window.addEventListener('keydown', key, true);
      no.focus();
    }
    function gridPut(g) { Object.assign(gridSet, { shown: g.shown, snap: g.snap, step: g.step }); gridKeep(); gsOpts(); gridButtons(); paint(); }   // an undo or redo of Grid, Snap or Grid size
    function gridDid(was) { V.setDid(gridPut, was, { shown: gridSet.shown, snap: gridSet.snap, step: gridSet.step }); }
    function gridShow() { var was = Object.assign({}, gridSet); gridSet.shown = !gridSet.shown; gridKeep(); gridButtons(); paint(); gridDid(was); }
    function gridSnap() { var was = Object.assign({}, gridSet); gridSet.snap = !gridSet.snap; gridKeep(); gridButtons(); gridDid(was); }
    var inGrid;
    // Grid size, the browser's own list: the usual steps and the one kept from before when it is another
    function gsOpts() {
      var GS_STEPS = [4, 5, 8, 10, 16, 20, 32, 64], v = gridSet.step, l = GS_STEPS.indexOf(v) < 0 ? GS_STEPS.concat([v]).sort(function (a, b) { return a - b; }) : GS_STEPS;
      inGrid.innerHTML = l.map(function (x) { return '<option value="' + x + '">' + x + '</option>'; }).join('');
      inGrid.value = String(v);
    }
    function __run25() {   // run at start, in order (__start)
    box.querySelector('#m2-ed-grid').addEventListener('click', gridShow);
    box.querySelector('#m2-ed-snap').addEventListener('click', gridSnap);
    inGrid = box.querySelector('#m2-ed-gsize');
    gsOpts();
    inGrid.addEventListener('change', function () { var was = Object.assign({}, gridSet); gridSet.step = stepOk(parseFloat(inGrid.value)); gridKeep(); gsOpts(); paint(); gridDid(was); });
    inGrid.addEventListener('keydown', function (e) { e.stopPropagation(); });   // the list's own keys, never the editor's
    }
    var kwBox, kwBy;
    function __run26() {   // run at start, in order (__start)
    gridButtons();
    // Change identity's list, for any format's part: a submenu beside its menu item (r from the viewer's menu: the item's
    // box, the menu's sides mleft and mright, by the item, shut to call on closing), each kind by its name ({ name, own,
    // go }), the own kind greyed and not a choice. A click runs go() only while the editor is still on the same map
    // and its text is unchanged since it opened (every format's change passes through text). The menu stays until a kind
    // is chosen (done closes it); Escape or the left arrow close the list alone, back on its item; another key, a click
    // outside, a scroll or a resize close it
    kwBox = null, kwBy = null;
    }
    function kwClose(back) {
      if (!kwBox) return;
      var b = kwBox; kwBox = null; b.remove();
      if (kwBy && kwBy.shut) kwBy.shut();
      if (back && kwBy && kwBy.by && kwBy.by.isConnected) kwBy.by.focus();
      kwBy = null;
    }
    function kindWindow(r, items, done, label) {   // label: the list's name for a screen reader (Change identity when none)
      kwClose();
      var t0 = shared.text, m0 = map;
      kwBox = document.createElement('div'); kwBox.className = 'm2-cx m2-ci'; kwBox.setAttribute('role', 'menu'); kwBox.setAttribute('aria-label', label || 'Change identity'); kwBy = r;
      items.forEach(function (q) {
        var b = document.createElement('button'); b.type = 'button';
        b.setAttribute('role', 'menuitemradio'); b.setAttribute('aria-checked', String(!!q.own)); b.disabled = !!q.own;
        b.textContent = q.name;
        b.addEventListener('click', function (e) { e.stopPropagation(); kwClose(); if (done) done(); if (on && V.current === m0 && shared.text === t0) q.go(); });
        kwBox.appendChild(b);
      });
      document.body.appendChild(kwBox);
      // beside the menu, its first kind level with the item (the list's top padding and border above it), on the left
      // where the right has no room; inside the window. The page's own zoom: a fixed box is placed in its units
      var k = kwBox.getBoundingClientRect().width / kwBox.offsetWidth || 1, w = kwBox.offsetWidth * k, h = kwBox.offsetHeight * k;
      var first = kwBox.firstChild, lift = first ? first.getBoundingClientRect().top - kwBox.getBoundingClientRect().top : 0;
      var mr = r.mright != null ? r.mright : r.right, ml = r.mleft != null ? r.mleft : r.left;
      var x = mr - 2 * k + w <= V.winW() - 4 ? mr - 2 * k : ml + 2 * k - w >= 4 ? ml + 2 * k - w : V.winW() - 4 - w;
      kwBox.style.left = Math.max(4, x) / k + 'px'; kwBox.style.top = Math.max(4, Math.min(r.top - lift, V.winH() - 4 - h)) / k + 'px';
      var box = kwBox;
      kwBox.m2close = function () { if (kwBox === box) kwClose(); };
      kwBox.m2first = function () { var f = box.querySelector('button:not(:disabled)'); if (f) f.focus(); };
      return kwBox;
    }
    function subItem(f) { f.sub = true; return f; }   // a right-click item that opens its list beside the menu (the viewer keeps the menu)
    function __run27() {   // run at start, in order (__start)
    document.addEventListener('pointerdown', function (e) { if (kwBox && !kwBox.contains(e.target) && !(kwBy && kwBy.by && kwBy.by.contains(e.target))) kwClose(); }, true);
    // the list's keys, before the editor's own (arrows would also move the selection): up and down walk its kinds, Enter
    // or Space choose, Escape or the left arrow close it; another key closes it and goes on
    document.addEventListener('keydown', function (e) {
      if (!kwBox || e.key === 'Enter' || e.key === ' ' || /^(Shift|Control|Alt|Meta)$/.test(e.key)) return;
      if (!/^(ArrowDown|ArrowUp|ArrowLeft|ArrowRight|Escape)$/.test(e.key)) { kwClose(); return; }
      e.stopImmediatePropagation(); e.preventDefault();
      if (e.key === 'ArrowRight') return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        var list = Array.prototype.slice.call(kwBox.querySelectorAll('button:not(:disabled)')), i = list.indexOf(document.activeElement), d = e.key === 'ArrowDown' ? 1 : -1;
        if (list.length) list[i < 0 ? (d > 0 ? 0 : list.length - 1) : (i + d + list.length) % list.length].focus();
        return;
      }
      kwClose(true);
    }, true);
    window.addEventListener('resize', kwClose);
    document.addEventListener('scroll', function (e) { if (kwBox && !kwBox.contains(e.target)) kwClose(); }, true);
    }
    function lateItem(it) { var out = [it]; out.late = true; return out; }   // a rarely used right-click item: after the common ones, above Delete
    // the Edit tab starts editing the map shown at once; a map that
    // cannot be edited says why
    var picWait;
    function __run28() {   // run at start, in order (__start)
    picWait = false;   // the Edit window open before the map's picture is in (a reload in edit mode): started once it is
    }   // editing ends because another map was chosen (leaving): the Edit window stays
    function shown(any) {   // the Edit window open on a map: edit it, or say why not (also when another map is chosen); any: its picture failed
      if (!V.grid.classList.contains('m2-win-edit') || on) return between(false);
      if (!any && V.img && V.img.style.visibility === 'hidden') { picWait = true; return; }   // editing starts on the picture as it is shown
      picWait = false;
      if (shared.text && shared.dirty && !site) return resume();
      if (graphmlOf(V.current)) return editShown();
      buttons(); between(false);
      shownWhole();   // nothing to edit here: nothing more to wait for

    }
    function __run29() {   // run at start, in order (__start)
    document.querySelectorAll('#m2-rail .m2-ri[data-win="edit"]').forEach(function (b) {
      b.addEventListener('click', shown);
      b.addEventListener('pointerenter', function () { if (!on && !(bank[aheadFor] && bank[aheadFor].drawn)) aheadSoon(true); });   // a sign of editing: the map shown made ready now
    });
    box.querySelector('#m2-ed-save').addEventListener('click', save);
    box.querySelector('#m2-ed-undo').addEventListener('click', function () { if (on && !listGo(true)) back(undo, shared.redo); });   // as the keys: the list's or the map's by the last press, a newer setting first
    box.querySelector('#m2-ed-redo').addEventListener('click', function () { if (on && !listGo(false)) back(shared.redo, undo); });
    box.querySelector('#m2-ed-stop').addEventListener('click', function () { V.win = 'list'; V.railMark(); if (V.chosen) V.put(V.chosen); else stop(); });
    }
    function resume() {   // back to a file from the computer with moves not saved
      V.current = map; on = true; V.grid.classList.add('m2-editing'); between(false); buttons(); histBack(); editLock(site && site.id);
      document.getElementById('m2-title').textContent = map.title;
      x0 = y0 = 0; map.width = 0; render();
    }
    function __run30() {   // run at start, in order (__start)
    box.querySelector('#m2-ed-back').addEventListener('click', resume);
    }
    // silent editing (the Edit tab enters editing at once, switching to the list or elsewhere
    // leaves it): no Edit this map or Stop editing; leaving the Edit window, or closing the panel,
    // ends editing and shows the map of the site again (the edited drawing until the site catches up)
    function away() {
      if (!on) {   // an opening under way is dropped; a reopen under way (recheck) also gives the site's map back
        opening++;
        if (V.grid.classList.contains('m2-editing')) { V.grid.classList.remove('m2-editing'); buttons(); if (V.chosen) V.put(V.chosen, true); }
        return;
      }
      if (V.chosen) V.put(V.chosen, true); else stop();   // at the same place and zoom: nothing jumps
    }
    var HANDLE, BEND;
    function __run31() {   // run at start, in order (__start)
    window.addEventListener('beforeunload', function (e) {   // the browser's own question while changes are not on GitHub (kept in the outbox all the same)
      if (shared.dirty) { keepNow(); if (saveTimer) push(); }
      if (shared.dirty || (waitFail && here().length)) { e.preventDefault(); e.returnValue = ''; }
    });
    addEventListener('pagehide', function () {
      try {
        if (!(on && V.chosen)) return;
        var rec = { path: location.pathname, map: RK.key(V.chosen.id),   // under its ID (V.recKey)
          n: shared.selN.map(function (i) { return nodes2[i] && nodes2[i].id; }).filter(Boolean), e: shared.selE.map(function (i) { return edges2[i] && edges2[i].id; }).filter(Boolean) };
        var put = function (r) { sessionStorage.setItem('atlas-edit-sel', JSON.stringify(r)); };
        // a site map on GitHub: its version there as last saved; none while a save is waiting or under way (its sha not known yet)
        var k = site && site.path && !site.mine && !site.pending && !saving && !saveTimer ? ghKnown(site) : null;
        if (!k || typeof k.text !== 'string') return put(rec);
        try { put(Object.assign({ gh: { path: site.path, sha: k.sha, text: k.text } }, rec)); } catch (e) { put(rec); }   // too large for this tab's storage: the selection alone
      } catch (e) { failed("core.js __run31", e); }
    });

    // on screen: the selection as yEd shows it, over the drawing: a node
    // selected in a light grey with eight small black handles; an arc selected with black squares on its bend points and
    // its two ports; nothing else is drawn, so the map at rest with nothing selected looks as the original diagram
    HANDLE = 5, BEND = 5;
    }   // sizes of the handles and of the squares on an arc, in the map's units (the same)
    function sq() { return Math.max(2, BEND * V.z); }
    // line widths in the map's units too (zooming in or out keeps the relative size and thickness of
    // every mark, as the handles): as inline style, which wins over the stylesheet's width
    function sw(units) { return ' style="stroke-width:' + f1(units * V.z) + 'px"'; }
    // guides as yEd's: 1 map unit wide, as yEd's grow with the zoom, but never under 2 screen pixels,
    // so a guide zoomed out stays apart from the 1 px grid lines
    var gwNow;   // worked out once per paint (the page's zoom read for each of hundreds of guides before)
    function gw() { if (gwNow == null) { var k = (window.devicePixelRatio || 1) * V.pz(); gwNow = ' style="stroke-width:' + Math.max(V.z, 2 / k).toFixed(2) + 'px"'; } return gwNow; }
    function handleMarks(b, cls, u) {   // eight handles round box b in the map's units, so they grow and shrink with the zoom as
      // yEd's: 5 units wide, their centres 3.3 units outside the box (as measured on yEd)
      var hs = Math.max(2, HANDLE * V.z), off = 3.3 * V.z, o = '';
      var L = sx(b[0]) - off, T = sy(b[1]) - off, R = sx(b[0] + b[2]) + off, B = sy(b[1] + b[3]) + off;
      [[L, T], [(L + R) / 2, T], [R, T], [L, (T + B) / 2], [R, (T + B) / 2], [L, B], [(L + R) / 2, B], [R, B]].forEach(function (q) {
        o += '<rect class="' + cls + '" x="' + f1(q[0] - hs / 2) + '" y="' + f1(q[1] - hs / 2) + '" width="' + f1(hs) + '" height="' + f1(hs) + '"/>';
      });
      // u: a process on its line, the handles turned with its square round its centre
      return u ? '<g transform="rotate(' + f1(Math.atan2(u[1], u[0]) * 180 / Math.PI) + ' ' + f1((L + R) / 2) + ' ' + f1((T + B) / 2) + ')">' + o + '</g>' : o;
    }
    function landMarks(Ps, Q, cls) {   // where a line's end may land (points in the map's units), as CellDesigner shows them: each place
      // a small grey square (3 units), the one it would take (Q) blue at 4 (cls: another class), on every format
      var sqr = function (q, cls, u) { var h = Math.max(u, u * V.z); return '<rect class="' + cls + '" x="' + f1(sx(q[0]) - h / 2) + '" y="' + f1(sy(q[1]) - h / 2) + '" width="' + f1(h) + '" height="' + f1(h) + '"/>'; }, o = '';
      Ps.forEach(function (q) { if (!Q || Math.hypot(q[0] - Q[0], q[1] - Q[1]) > 1e-6) o += sqr(q, 'm2-ed-place', 3); });
      return Q ? o + sqr(Q, cls || 'm2-ed-port', cls ? HANDLE : 4) : o;
    }
    function sx(X) { return V.tx + (X - x0) * V.z; }
    function sy(Y2) { return V.ty + (Y2 - y0) * V.z; }
    function f1(v) { return Math.round(v * 100) / 100; }
    function rr(x, y, w, h, r, quad) {   // a round rectangle as the renderer draws it (yEd's quadratic corners, or arcs)
      r = Math.min(r, w / 2, h / 2);
      if (r <= 0) return 'M' + x + ' ' + y + 'h' + w + 'v' + h + 'h' + (-w) + 'Z';
      if (quad) return 'M' + x + ' ' + (y + r) + 'Q' + x + ' ' + y + ' ' + (x + r) + ' ' + y + 'L' + (x + w - r) + ' ' + y +
        'Q' + (x + w) + ' ' + y + ' ' + (x + w) + ' ' + (y + r) + 'L' + (x + w) + ' ' + (y + h - r) +
        'Q' + (x + w) + ' ' + (y + h) + ' ' + (x + w - r) + ' ' + (y + h) + 'L' + (x + r) + ' ' + (y + h) +
        'Q' + x + ' ' + (y + h) + ' ' + x + ' ' + (y + h - r) + 'Z';
      var A = 'A' + r + ' ' + r + ' 0 0 1 ';
      return 'M' + x + ' ' + (y + r) + A + (x + r) + ' ' + y + 'L' + (x + w - r) + ' ' + y + A + (x + w) + ' ' + (y + r) +
        'L' + (x + w) + ' ' + (y + h - r) + A + (x + w - r) + ' ' + (y + h) + 'L' + (x + r) + ' ' + (y + h) + A + x + ' ' + (y + h - r) + 'Z';
    }
    function poly(pts) { return 'M' + pts.map(function (q) { return q[0] + ' ' + q[1]; }).join('L') + 'Z'; }
    function outlineD(sh, x, y, w, h) {   // the node's outline, as the yEd renderer's outline()
      var f = parseFloat(sh.props.inset || 0);   // inset: the shape drawn inside its box by that share of it on each side (CellDesigner's degraded 0.125)
      if (f > 0) { x += w * f; y += h * f; w *= 1 - 2 * f; h *= 1 - 2 * f; }
      var k = sh.kind, pr = sh.props, i = h * parseFloat(pr.indent || 0.25);   // indent: a hexagon's points as a share of the height (CellDesigner's phenotype 0.5)
      if (pr.notch) { var nh = h * parseFloat(pr.notch); return poly([[x, y], [x + w / 2, y + nh], [x + w, y], [x + w, y + h - nh], [x + w / 2, y + h], [x, y + h - nh]]); }   // notch: CellDesigner's receptor, its top's dip and its sides' end as a share of the height
      if (pr.capsule) {   // capsule: CellDesigner's drug, its ends that share of the width deep
        var cw = w * parseFloat(pr.capsule), ca = 'A' + cw + ' ' + h / 2 + ' 0 0 1 ';
        return 'M' + (x + cw) + ' ' + y + 'L' + (x + w - cw) + ' ' + y + ca + (x + w - cw) + ' ' + (y + h) + 'L' + (x + cw) + ' ' + (y + h) + ca + (x + cw) + ' ' + y + 'Z';
      }
      if (k === 'Macromolecule') return rr(x, y, w, h, parseFloat(pr.radius || 12), true);
      if (k === 'SimpleChemical' || k === 'StateVariable') return rr(x, y, w, h, Math.min(w, h) / 2, false);
      if (k === 'Complex') {
        var rx = Math.min(parseFloat(pr.radiusX || 15), w / 2), ry = Math.min(parseFloat(pr.radiusY || 15), h / 2);
        return poly([[x + rx, y], [x + w - rx, y], [x + w, y + ry], [x + w, y + h - ry], [x + w - rx, y + h], [x + rx, y + h], [x, y + h - ry], [x, y + ry]]);
      }
      if (k === 'NucleicAcidFeature') {
        var r = Math.min(parseFloat(pr.radius || 12), w / 2, h);
        return 'M' + x + ' ' + y + 'L' + (x + w) + ' ' + y + 'L' + (x + w) + ' ' + (y + h - r) + 'Q' + (x + w) + ' ' + (y + h) + ' ' + (x + w - r) + ' ' + (y + h) +
          'L' + (x + r) + ' ' + (y + h) + 'Q' + x + ' ' + (y + h) + ' ' + x + ' ' + (y + h - r) + 'Z';
      }
      if (k === 'EmptySet' || k === 'Operator' || k === 'UnspecifiedEntity' || k === 'ellipse')
        return 'M' + x + ' ' + (y + h / 2) + 'A' + w / 2 + ' ' + h / 2 + ' 0 1 1 ' + (x + w) + ' ' + (y + h / 2) + 'A' + w / 2 + ' ' + h / 2 + ' 0 1 1 ' + x + ' ' + (y + h / 2) + 'Z';
      if (k === 'Phenotype') return poly([[x + i, y], [x + w - i, y], [x + w, y + h / 2], [x + w - i, y + h], [x + i, y + h], [x, y + h / 2]]);
      if (k === 'PerturbingAgent') return poly([[x, y], [x + w, y], [x + w - i, y + h / 2], [x + w, y + h], [x, y + h], [x + i, y + h / 2]]);
      if (k === 'roundrectangle') return rr(x, y, w, h, sh.group && shared.F.sbgnLook ? window.yrender.COMPARTMENT_R : 4, false);   // an SBGN-ML compartment's corner as yrender draws it
      if (k === 'com.yworks.flowchart.terminator') return rr(x, y, w, h, Math.min(w, h) / 2, false);   // yEd's flowchart terminator, as yrender draws it
      if (k === 'Tag') {   // yrender's tagShape: the point 3/8 as deep as the box across it, its way by inverse or orientation
        var o = pr.orientation, way = /^(left|right|up|down)$/.test(o || '') ? o : pr.inverse === 'true' ? 'left' : 'right', a = Math.min(h * 3 / 8, w), b2 = Math.min(w * 3 / 8, h);
        if (way === 'right') return poly([[x, y], [x + w - a, y], [x + w, y + h / 2], [x + w - a, y + h], [x, y + h]]);
        if (way === 'left') return poly([[x + a, y], [x + w, y], [x + w, y + h], [x + a, y + h], [x, y + h / 2]]);
        if (way === 'down') return poly([[x, y], [x + w, y], [x + w, y + h - b2], [x + w / 2, y + h], [x, y + h - b2]]);
        return poly([[x + w / 2, y], [x + w, y + b2], [x + w, y + h], [x, y + h], [x, y + b2]]);
      }
      return rr(x, y, w, h, 0);
    }
    function shapeD(i) {   // the outline of node i as it is drawn now, a multimer's second outline with it
      var b = shared.liveC && shared.liveC[i] ? shared.liveC[i] : bx(i), n = nodes2[i];
      // the SBGN AF view draws an activity as a sharp rectangle: its outline takes that shape
      var sh = drawnShape(i), d = outlineD(sh, b[0], b[1], b[2], b[3]);
      if (sh === n.shape && n.shape.props.mcount === '2') d = outlineD(n.shape, b[0] + 6, b[1] + 6, b[2], b[3]) + d;
      return d;
    }
    function drawnShape(i, still) {   // a node posed during a drag (live.js posed) with its way there, a tag's orientation (still: at rest)
      var p = !still && shared.poseNow && shared.poseNow[i];
      if (p && p.way) return { kind: nodes2[i].shape.kind, props: Object.assign({}, nodes2[i].shape.props, { orientation: p.way }) };
      return shared.afSbgn && AF_KINDS.test(nodes2[i].shape.kind) ? { kind: 'Macromolecule', props: { radius: '0' } } : nodes2[i].shape;
    }
    function cut(port, outer, b) {   // where the arc from outer to its port inside the box b meets the box's edge
      if (!(port[0] > b[0] && port[0] < b[0] + b[2] && port[1] > b[1] && port[1] < b[1] + b[3])) return port;
      var dx = port[0] - outer[0], dy = port[1] - outer[1], best = 1;
      [[b[0], 0], [b[0] + b[2], 0], [b[1], 1], [b[1] + b[3], 1]].forEach(function (e) {
        var den = e[1] ? dy : dx;
        if (!den) return;
        var t = (e[0] - (e[1] ? outer[1] : outer[0])) / den;
        if (t >= 0 && t < best) {
          var o = e[1] ? outer[0] + dx * t : outer[1] + dy * t, lo = e[1] ? b[0] : b[1], hi = e[1] ? b[0] + b[2] : b[1] + b[3];
          if (o >= lo - 0.01 && o <= hi + 0.01) best = t;
        }
      });
      return [outer[0] + dx * best, outer[1] + dy * best];
    }
    // a curved line (yEd's Quadratic curve) as the renderer draws it, short pieces along the curve, for a press on it
    function curveLine(k, pts) {   // a line drawn otherwise than its points: a yEd quadratic curve, a format's own (F.drawnLine)
      var own = pts && shared.F && shared.F.drawnLine && shared.F.drawnLine(edges2[k].id);
      if (own) return own;
      return pts && curved(k) || pts;
    }
    // a yEd quadratic curve as yrender draws it, from its ports (not its ends cut at the shapes: the curve's first and
    // last pieces are built from the ports); null for any other line. B, P, pp as line()'s, for the live drawing
    function curved(k, B, P, pp) {
      var pl = edges2[k].path && edges2[k].path.parentNode;
      if (!pl || pl.localName !== 'QuadCurveEdge' || !edges2[k].pts.length || !window.yrender || !window.yrender.quadLine) return null;
      var raw = line(k, B, P, pp, true), s = pl.getAttribute('straightness');
      var R = raw && window.yrender.ringLine && rings(), ring = R && R.length && window.yrender.ringLine(R, nodes2[edges2[k].s].id, nodes2[edges2[k].t].id, raw);   // a circle's own line: its arc, as yrender draws it (rings)
      return ring || raw && window.yrender.quadLine(raw, s === null ? 0.1 : parseFloat(s) || 0);
    }
    // the circles of Make a circle that line k runs between two members of (drawing.js rings), for its drawing along the circle while a drag runs (live.js followRing)
    function ringsOf(k) {
      var R = rings(), e = edges2[k];
      if (!R || !R.length || !e || e.s == null || e.t == null) return [];
      var a = nodes2[e.s].id, b = nodes2[e.t].id;
      return R.filter(function (c) { return c && c.r > 0 && c.m && c.m.indexOf(a) >= 0 && c.m.indexOf(b) >= 0; });
    }
    function line(k, B, P, pp, raw) {   // the arc's points in yEd units: its ends at the borders of its nodes, its bends between
      // (B, P: the boxes and bend points to take, the live ones by default; pp: a port being dragged to another place;
      // raw: its ends at the ports, not cut at the shapes)
      var e = edges2[k];
      if (e.s == null || e.t == null) return null;
      var plain = !B && drag && shared.loose && shared.loose.has(e.id);   // a line a part lets go of during a drag (circles.js: a member dragged off its circle), as it is now: straight, its ends at a node's centre
      B = B || bx; P = P || pt;
      var mine = pp && pp.to && pp.k === k, S = B(mine && !pp.end && pp.n2 != null ? pp.n2 : e.s), T = B(mine && pp.end && pp.n2 != null ? pp.n2 : e.t), pa = e.path, o = function (a) {
        if (mine && (pp.end ? 't' : 's') === a[0]) return pp.to[a[1] === 'x' ? 0 : 1];
        return pa ? parseFloat(pa.getAttribute(a)) || 0 : 0;
      };
      var so = [o('sx'), o('sy')], to = [o('tx'), o('ty')];
      if (plain) { if (!nodes2[e.s].hub) so = [0, 0]; if (!nodes2[e.t].hub) to = [0, 0]; }
      if (!mine) { to = antennaOff(k, true, to, null); so = antennaOff(k, false, so, to); }
      if (B === bx) { so = posePort(e.s, glyphPort(e.s, so, e.id), k); to = posePort(e.t, glyphPort(e.t, to, e.id), k); }
      if (plain) { var lz = shared.loose.get(e.id); if (lz && lz[0]) so = lz[0]; if (lz && lz[1]) to = lz[1]; }   // a neighbour process's tip as the drop will have it while the line is let go (circles.js looseEnds), last as in drawing.js yLines
      var pts = [[S[0] + S[2] / 2 + so[0], S[1] + S[3] / 2 + so[1]]];
      if (!plain) e.pts.forEach(function (pi) { pts.push(P(pi)); });
      pts.push([T[0] + T[2] / 2 + to[0], T[1] + T[3] / 2 + to[1]]);
      if (raw) return pts;
      pts[0] = cutShape(mine && !pp.end && pp.n2 != null ? pp.n2 : e.s, pts[0], pts[1], S, B !== bx);
      pts[pts.length - 1] = cutShape(mine && pp.end && pp.n2 != null ? pp.n2 : e.t, pts[pts.length - 1], pts[pts.length - 2], T, B !== bx);
      return pts;
    }
    // an end at a process's or gate's antenna: the antenna's tip the renderer draws it from (yrender's ports), as an offset
    // from the node's centre, whatever port the file gives (a line whose bend points were removed keeps its end on the
    // glyph's box, while the drawing starts it at the tip, so a click on the drawn line missed it); else off. to: the
    // target's offset, for a leaving line with no bend point (the renderer's nearer tip)
    function antennaOff(k, end, off, to) {
      var e = edges2[k], i = end ? e.t : e.s, role = hubEnd(k, end);
      if (!role || !window.yrender) return off;
      var P = hubPorts()[nodes2[i].id];
      if (!P) return off;
      var b = boxOf(i), c = [b[0] + b[2] / 2, b[1] + b[3] / 2], q = P[0];
      if (!end && role === 'out') {
        if (P[2]) q = P[1];
        else {
          var T = boxOf(e.t), nx = e.pts.length ? [num(points[e.pts[0]], 'x'), num(points[e.pts[0]], 'y')] : [T[0] + T[2] / 2 + to[0], T[1] + T[3] / 2 + to[1]];
          q = Math.hypot(P[1][0] - nx[0], P[1][1] - nx[1]) <= Math.hypot(P[0][0] - nx[0], P[0][1] - nx[1]) ? P[1] : P[0];
        }
      }
      return [q[0] - c[0], q[1] - c[1]];
    }
    // where the arc from outer to its port inside node n's shape (at box b) first meets the shape outline, as the
    // renderer's visual end (so a line followed live ends where the drawing after the drop ends it, not at the box's
    // edge off a round shape); a port on the outline (within half a unit, as the renderer) counts as inside, so one on the
    // far side is reached where the line first meets the shape, never across it; the port itself when outside
    function cutShape(n, port, outer, b, still) {   // still: at rest, a pose left aside
      var cx = b[0] + b[2] / 2, cy = b[1] + b[3] / 2, R = rimOf(n, b, still), q = [port[0] - cx, port[1] - cy];
      if (!inRim(R, q) && onRim(R, q).d >= 0.5) return port;
      var o = [outer[0] - cx, outer[1] - cy], best = null;
      R.forEach(function (A, i) {
        var B = R[(i + 1) % R.length], den = (q[0] - o[0]) * (B[1] - A[1]) - (q[1] - o[1]) * (B[0] - A[0]);
        if (Math.abs(den) < 1e-12) return;
        var t = ((A[0] - o[0]) * (B[1] - A[1]) - (A[1] - o[1]) * (B[0] - A[0])) / den, u = ((A[0] - o[0]) * (q[1] - o[1]) - (A[1] - o[1]) * (q[0] - o[0])) / den;
        if (t >= 0 && t <= 1 && u >= 0 && u <= 1 && (best === null || t < best)) best = t;
      });
      return best === null ? port : [outer[0] + (port[0] - outer[0]) * best, outer[1] + (port[1] - outer[1]) * best];
    }
    function livePath(pts, smooth) {   // the arc while dragged, its bends rounded as the renderer rounds them (10 units each side), so the line does not turn sharp during a drag
      return roundPath(pts, smooth, function (q) { return f1(sx(q[0])) + ' ' + f1(sy(q[1])); });
    }
    function roundPath(pts, smooth, P) {
      var d = 'M' + P(pts[0]);
      for (var i = 1; i < pts.length - 1; i++) {
        var a = pts[i - 1], b = pts[i], c = pts[i + 1], la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]);
        if (smooth && la > 0 && lc > 0) {
          var da = Math.min(10, la / 2), dc = Math.min(10, lc / 2);
          d += 'L' + P([b[0] + (a[0] - b[0]) * da / la, b[1] + (a[1] - b[1]) * da / la]) + 'Q' + P(b) + ' ' + P([b[0] + (c[0] - b[0]) * dc / lc, b[1] + (c[1] - b[1]) * dc / lc]);
        } else d += 'L' + P(b);
      }
      return d + 'L' + P(pts[pts.length - 1]);
    }
    // the lines lit by the selection (the arcs selected; on a CellDesigner map the whole reaction of a main line or glyph
    // selected, an added reactant or product alone, as CellDesigner selects them) and the glyphs lit with them
    function lit() {
      var hlE = new Set(shared.selE), glyphs = new Set();
      if (shared.F.lit) shared.F.lit(hlE, glyphs);   // what a format lights with the selection (CellDesigner: a reaction whole)
      return { e: hlE, g: glyphs };
    }
    // a line's end moved on its node (on the ports' grid, gridSpot; else snapped to the centre or the middle of a
    // side): an end square of a lit line dragged; it snaps to the nearest of the five, written as the port's offset
    // from the node's centre (yEd's sx, sy or tx, ty); on a CellDesigner map cd_edit makes it CellDesigner's port
    // (none for the centre, N, S, W, E). A process glyph's main lines are not moved this way; a modifier's end there goes round it (procSpots)
    function partSel() { return shared.part && !shared.selN.length && !shared.selP.length && shared.selE.indexOf(shared.part.k) >= 0 ? shared.part : null; }   // the part of a line selected alone that the keys move (marked)
    function markSize() { return Math.max(1.5, 4 * V.z); }   // the four marks round a selected bend point or end, in screen px
    function markReach() { return markSize() + Math.max(1, 2 * V.z) / 2; }   // from their centre to their outer edge
    function portAt(P) {
      // a line selected alone: its ends taken anywhere within the square their four marks cover (the end pressed before
      // first), so a press a little off an end never falls on the node and begins a new line from it; the line's own
      // bend point under the press keeps the press
      var R = 6 / V.z, L = lit(), best = null, dB = R, ps = partSel(), wide = !shared.selN.length && !shared.selP.length, hp = wide && L.e.size && hit(P);
      L.e.forEach(function (k) {
        var e = edges2[k];
        if (e.s == null || e.t == null || !e.path) return;
        var all = ports(k);
        [[0, e.s], [all.length - 1, e.t]].forEach(function (q, end) {
          if (shared.F.square(nodes2[q[1]].id) != null && !procSpots({ k: k, end: end, n: q[1] })) return;   // a glyph's main lines stay
          var d = Math.hypot(all[q[0]][0] - P[0], all[q[0]][1] - P[1]), hb = !!hubEnd(k, end), b = hb && bx(q[1]);   // an end at a process's or gate's port goes with the process, or to another node
          if (hb && P[0] >= b[0] && P[0] <= b[0] + b[2] && P[1] >= b[1] && P[1] <= b[1] + b[3]) return;   // a press on the process itself moves the process
          var sq = Math.max(Math.abs(all[q[0]][0] - P[0]), Math.abs(all[q[0]][1] - P[1])) * V.z;
          if (wide && shared.selE.indexOf(k) >= 0 && !(hp && hp.e === k && hp.p != null) && sq <= markReach() + 2)
            d = ps && ps.port && ps.k === k && ps.port.end === end ? 0 : sq / 1e4;   // within the marks' square: before any plain hit, the nearest end
          if (d <= dB) { dB = d; best = { k: k, end: end, n: q[1], to: null, hub: hb }; }
        });
      });
      return best;
    }
    // a modifier's end at a CellDesigner process glyph: CellDesigner's six places, its corners and the
    // middles of the two sides off the main line, turned with the line (no centre, nothing on the line itself; cd_edit
    // writes targetLineIndex from the place's number, spot on the path: 2 to 7 in this order, cdrender's SQUARE); null
    // for any other end
    function procSpots(pp) { return pp.end && shared.F.modLine && shared.F.modLine(edges2[pp.k].id) ? procPlaces(pp.n) : null; }   // a modifier's end at a square's six places (F.modLine, CellDesigner)
    function procPlaces(n) {   // the six places round process glyph n, from its centre (cdcreate.js's landing too); null for any other node
      var r = shared.F.square(nodes2[n].id);   // the reaction it is the square of (F.square)
      if (r == null) return null;
      var ka = edges2.findIndex(function (e) { return e.id === r + '|a'; });
      if (ka < 0) return null;
      var p = ports(ka), A = p[p.length - 2], C = p[p.length - 1], L = Math.hypot(C[0] - A[0], C[1] - A[1]), h = bx(n)[2] / 2;
      if (!L) return null;
      return sixPlaces([(C[0] - A[0]) / L, (C[1] - A[1]) / L], h, h);
    }
    // the six places round a glyph whose main line (or antennas) runs along unit f: the middles of the two sides off it,
    // then the four corners, in cdrender SQUARE's order (2 to 7); hw, hh half the box's width and height (so for f along an
    // axis, or hw equal to hh: a CellDesigner square turned with its line)
    function sixPlaces(f, hw, hh) {
      return [[0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]].map(function (s) { return [hw * (s[0] * f[0] - s[1] * f[1]), hh * (s[0] * f[1] + s[1] * f[0])]; });
    }
    // a process or logic gate as one object with its two ports (as in yEd, as if yEd's SBGN palette
    // had a process with antennas, turned to any of four directions): its consumptions (a gate's inputs) end on port one,
    // its products leave from port two, both drawn by the yEd renderer at the ends of its antennas; a modifier ends on one
    // of the two sides off the antennas. The ports move with the process; Turn process (the right-click menu over it)
    // turns it a quarter clockwise, every end at it with it. GraphML and SBGN-ML maps alike (CellDesigner has its own glyph)
    function hubEnd(k, end, at) {   // 'in', 'out' or null: how arc k meets a process or gate at that end (yrender's ends); at: that end put on node at
      var e = edges2[k], n = at != null ? at : end ? e.t : e.s;
      if (n == null || !nodes2[n].hub) return null;
      if (end) return e.arr[1] === 'none' ? 'in' : null;
      return !(e.t != null && nodes2[e.t].hub) && e.arr[0] === 'none' && e.arr[1] === 'none' && !nodes2[n].eq ? 'in' : 'out';
    }
    function hubPorts() {   // the ports as the renderer draws them, per node id: [port one, port two, anything coming in]
      if (!shared.hpMemo || shared.hpMemo[0] !== shared.text) {   // the editor's own drawing sets it (drawGraphml): this only before it, with the format's circles (a process turned on one)
        var cs; try { cs = shared.F && shared.F.circles ? shared.F.circles.read() : undefined; } catch (e) { cs = undefined; }
        shared.hpMemo = [shared.text, window.yrender.render(docText === shared.text ? doc : shared.text, { circles: cs }).ports];
      }
      return shared.hpMemo[1];
    }
    // the processes put on their line (Process on its line, experimental: Put on line, m2EditTurn), by id, for the map as it is now; none where
    // the format keeps none (F.beads: SBGN-ML and GraphML, not CellDesigner)
    function beadIds() {
      if (!shared.F.beads || !shared.F.beads() || !window.sbgn_edit || !window.sbgn_edit.beadIds) return [];
      if (!shared.bdMemo || shared.bdMemo[0] !== shared.text) shared.bdMemo = [shared.text, shared.text.indexOf('style.bead') < 0 ? [] : window.sbgn_edit.beadIds(shared.text)];   // the text looked through once (a whole scan of Recon 2's 33 MB at every move before)
      return shared.bdMemo[1];
    }
    // where a bead's two lines end in the file: on the level box's outline for a GraphML map (F.beads 'outline': yEd draws no
    // antennas), else at the turned antennas' tips
    // a process on its line: the unit vector its square is turned to (port one to port two, as yrender turns it), else null
    // or a process on a circle at any angle (the turn the renderer gave it)
    function beadDir(i) {
      var n = nodes2[i];
      if (!n || !n.hub || !window.yrender) return null;
      var P = hubPorts()[n.id];
      if (P && P.turn) return P.turn;
      if (beadIds().indexOf(n.id) < 0) return null;
      var L = P ? Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]) : 0;
      return L > 0.5 ? [(P[1][0] - P[0][0]) / L, (P[1][1] - P[0][1]) / L] : null;
    }
    // beadDir, during a drag turned further by the node's pose (live.js posed), so a selected process's handles turn with it;
    // a tag's pose is already its box as the drop turns it (create.js), so its handles stay level round that box, as after the drop
    function dirNow(i) {
      var u = beadDir(i), p = shared.poseNow && shared.poseNow[i];
      if (!p || !p.turn || nodes2[i].shape.kind === 'Tag') return u;
      var a = (u ? Math.atan2(u[1], u[0]) : 0) + p.turn * Math.PI / 180;
      return [Math.cos(a), Math.sin(a)];
    }
    // point P in the frame of node i's box turned by u, so a turned square's handles are found as a level one's
    function unturn(P, b, u) { var cx = b[0] + b[2] / 2, cy = b[1] + b[3] / 2, dx = P[0] - cx, dy = P[1] - cy; return [cx + dx * u[0] + dy * u[1], cy - dx * u[1] + dy * u[0]]; }
    function beadOpt() { return shared.F.beads && shared.F.beads() === 'outline' ? { beadEnds: 'outline' } : undefined; }
    function beadIoOpt() { var o = beadOpt(); return shared.F.ports ? Object.assign({ sbgn: shared.F.ports() }, o) : o; }   // a process not yet on its line: its sides by the file's own ports where the format keeps them, as Make reversible reads them
    // a process on its line dragged alone slides along it, its centre held where its line is seen on both sides of it,
    // the middle a soft stop (within 4 units); no guide or grid takes it. With anything else moved it moves as any node
    function beadSlide(d) {
      if (d.n == null || !mv || mv.n.size !== 1 || !mv.n.has(d.n) || mv.p.size) return;
      if (d.rail === undefined) d.rail = beadIds().indexOf(nodes2[d.n].id) >= 0 ? window.sbgn_edit.beadRail(shared.text, nodes2[d.n].id, beadOpt()) : null;
      var r = d.rail;
      if (!r) return;
      var b = boxOf(d.n), c0 = [b[0] + b[2] / 2, b[1] + b[3] / 2], c = [c0[0] + d.dx, c0[1] + d.dy], ab = [r.b[0] - r.a[0], r.b[1] - r.a[1]], L = Math.hypot(ab[0], ab[1]);
      var s = L ? Math.max(0, Math.min(1, ((c[0] - r.a[0]) * ab[0] + (c[1] - r.a[1]) * ab[1]) / (L * L))) : 0.5;
      if (L && Math.abs(s - 0.5) * L < 4) s = 0.5;
      d.dx = r.a[0] + ab[0] * s - c0[0]; d.dy = r.a[1] + ab[1] * s - c0[1];
      d.gx = d.gy = false; d.guides = []; d.lines = []; d.marks = []; d.ext = []; d.crosses = [];
    }
    // a process on its line whose line's end node is dragged (and it is not): shown as the drop puts it (beadsFit), at
    // its place along the line as it now runs, turned with it (live.js livePose)
    function beadPose(sets, alone, out, rs) {
      if (rs || !sets || !sets.n || !sets.n.size || (!sets.dx && !sets.dy) || !window.sbgn_edit || !window.sbgn_edit.beadLive) return;
      var ids = beadIds();
      if (!ids.length) return;
      if (!shared.bdLive || shared.bdLive[0] !== shared.text) shared.bdLive = [shared.text, {}];
      var memo = shared.bdLive[1], ix = {}, d = [sets.dx || 0, sets.dy || 0];
      nodes2.forEach(function (n, k) { ix[n.id] = k; });
      var boxNow = function (j) { var b = boxOf(j); return sets.n.has(j) ? [b[0] + d[0], b[1] + d[1], b[2], b[3]] : b; };
      var exit = function (b, P, Q) {   // where P to Q leaves box b, for P inside it (sbgn_edit boxExit)
        if (!(P[0] > b[0] + 0.01 && P[0] < b[0] + b[2] - 0.01 && P[1] > b[1] + 0.01 && P[1] < b[1] + b[3] - 0.01)) return P;
        var v = [Q[0] - P[0], Q[1] - P[1]], best = Infinity;
        [[0, b[0]], [0, b[0] + b[2]], [1, b[1]], [1, b[1] + b[3]]].forEach(function (q) { if (v[q[0]]) { var w = (q[1] - P[q[0]]) / v[q[0]]; if (w > 0 && w < best) best = w; } });
        return best <= 1 ? [P[0] + v[0] * best, P[1] + v[1] * best] : P;
      };
      ids.forEach(function (pid) {
        var i = ix[pid];
        if (i == null || sets.n.has(i) || out[i]) return;
        if (!(pid in memo)) memo[pid] = window.sbgn_edit.beadLive(shared.text, pid, beadOpt()) || null;
        var Lv = memo[pid];
        if (!Lv) return;
        var ja = Lv.A.id != null ? ix[Lv.A.id] : null, jb = Lv.B.id != null ? ix[Lv.B.id] : null;
        if (!(ja != null && sets.n.has(ja)) && !(jb != null && sets.n.has(jb))) return;
        var at = function (q, j) { return j != null && sets.n.has(j) ? [q.P[0] + d[0], q.P[1] + d[1]] : q.P; };
        var A = at(Lv.A, ja), B = at(Lv.B, jb);
        var S = ja != null ? exit(boxNow(ja), A, B) : A, E = jb != null ? exit(boxNow(jb), B, A) : B, L = Math.hypot(E[0] - S[0], E[1] - S[1]);
        if (L < 1) return;
        var u = [(E[0] - S[0]) / L, (E[1] - S[1]) / L], R = Lv.R != null ? Lv.R : window.sbgn_edit.outlineAt(Lv.w, Lv.h, u);
        var lo = R + Lv.seen, hi = L - R - Lv.seen - Lv.head, s = hi > lo ? lo + (hi - lo) * Lv.f : L / 2, c = [S[0] + u[0] * s, S[1] + u[1] * s];
        var t = (Math.atan2(u[1], u[0]) - Math.atan2(Lv.u[1], Lv.u[0])) * 180 / Math.PI;
        t = ((t + 180) % 360 + 360) % 360 - 180;
        out[i] = { box: [c[0] - Lv.w / 2, c[1] - Lv.h / 2, Lv.w, Lv.h], turn: Math.round(t * 1000) / 1000 };
      });
    }
    // a modifier's places at a process or gate: the centre (0, 0: the line aimed at the centre, cut where it meets the
    // outline, so it follows its source round the glyph), then six as on a CellDesigner reaction square (sixPlaces), the
    // axis from its antennas. CellDesigner's square has no centre (procSpots)
    function hubSides(pp) {
      var n = nodes2[pp.n];
      if (!n.hub || hubEnd(pp.k, pp.end) || !window.yrender) return null;
      var P = hubPorts()[n.id], b = bx(pp.n);
      if (!P) return null;
      // the antennas' direction to the nearer quarter (they run level or upright), port one to port two; the corners those
      // of the box, where lines end at every process (an association's or dissociation's circle is drawn over its square)
      var L = Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]);
      if (L > 0.5 && (P.turn || beadIds().indexOf(n.id) >= 0)) return [[0, 0]].concat(sixPlaces([(P[1][0] - P[0][0]) / L, (P[1][1] - P[0][1]) / L], b[2] / 2, b[3] / 2));   // on its line or on a circle at any angle: turned with it
      var hz = Math.abs(P[1][0] - P[0][0]) >= Math.abs(P[1][1] - P[0][1]);
      return [[0, 0]].concat(sixPlaces(hz ? [Math.sign(P[1][0] - P[0][0]) || 1, 0] : [0, Math.sign(P[1][1] - P[0][1]) || 1], b[2] / 2, b[3] / 2));
    }
    function turn(i) {   // a quarter clockwise: every end at the process turned round its centre, an end at a port first put there
      var P = hubPorts()[nodes2[i].id], b = boxOf(i), c = [b[0] + b[2] / 2, b[1] + b[3] / 2];
      if (!P) return;
      var rel = function (q) { return [q[0] - c[0], q[1] - c[1]]; }, list = [];
      edges2.forEach(function (e, k) {
        if (!e.path) return;
        [0, 1].forEach(function (end) {
          if ((end ? e.t : e.s) !== i) return;
          var a = end ? ['tx', 'ty'] : ['sx', 'sy'], o = [num(e.path, a[0]) || 0, num(e.path, a[1]) || 0], role = hubEnd(k, end);
          if (role && Math.abs(o[0]) <= b[2] / 2 + 0.5 && Math.abs(o[1]) <= b[3] / 2 + 0.5) {   // on the glyph, not a port the renderer takes as given: at the port it chose (a product of a process with nothing coming in: the nearer)
            if (role === 'in') o = rel(P[0]);
            else if (P[2]) o = rel(P[1]);
            else { var all = ports(k), nx = all[1]; o = rel(Math.hypot(P[1][0] - nx[0], P[1][1] - nx[1]) <= Math.hypot(P[0][0] - nx[0], P[0][1] - nx[1]) ? P[1] : P[0]); }
          }
          var L = Math.abs(o[0]) >= Math.abs(o[1]) ? Math.abs(o[0]) - b[2] / 2 : Math.abs(o[1]) - b[3] / 2, port = L > 0.5 && Math.min(Math.abs(o[0]), Math.abs(o[1])) <= 0.5;
          // turned round the centre and put on the side it turns to: a port at the same antenna, any other end scaled
          // to the box (a glyph not square keeps an end on its side on a side)
          list.push({ k: k, end: end, to: port ? (Math.abs(o[0]) >= Math.abs(o[1]) ? [0, Math.sign(o[0]) * (b[3] / 2 + L)] : [-Math.sign(o[1]) * (b[2] / 2 + L), 0]) : [-o[1] * b[2] / b[3], o[0] * b[3] / b[2]] });
        });
      });
      if (list.length) setPorts(list);
    }
    function placesOf(pp) {   // the places an end may take at node pp.n (portOn's choice), as offsets from its centre; null on the ports' grid (any point of it)
      if (hubEnd(pp.k, pp.end, pp.n) && window.yrender && hubPorts()[nodes2[pp.n].id]) return null;   // a process's or gate's own port: the one place
      var N = places(pp.n);
      return procSpots(pp) || hubSides(pp) || (N && [[0, 0]].concat(N)) || (shared.F.fixedEnds ? fivePlaces(pp.n) : null);
    }
    function fivePlaces(n) { var b = bx(n); return [[0, 0], [0, -b[3] / 2], [0, b[3] / 2], [-b[2] / 2, 0], [b[2] / 2, 0]]; }   // the centre and the sides' middles
    function places(n) { return shared.F.places ? shared.F.places(n) : null; }   // the places a line's end takes on node n where the format fixes them
    function spot(pp, P, free) {   // the end's place on its node as an offset from its centre: a glyph's six, the ports' grid (free: anywhere, gridSpot), else the nearest of the node's places (F.places) or five
      var b = bx(pp.n), c = [b[0] + b[2] / 2, b[1] + b[3] / 2], S = procSpots(pp) || hubSides(pp), N = S ? null : places(pp.n), F = null;
      if (!S && !shared.F.fixedEnds) return gridSpot(pp.n, [P[0] - c[0], P[1] - c[1]], free);
      if (N && nodeCentre(pp.n, P)) return [0, 0];
      // at a CellDesigner square a tie (a drop on its centre, which it has no place for) goes to the side facing the modifier: the point
      // before the end weighs in a little
      if (S) { var all = ports(pp.k); F = all[all.length - 2]; }
      var cost = function (o) { var q = [c[0] + o[0], c[1] + o[1]]; return Math.hypot(q[0] - P[0], q[1] - P[1]) + (F ? 1e-3 * Math.hypot(q[0] - F[0], q[1] - F[1]) : 0); };
      return (S || N || fivePlaces(pp.n)).reduce(function (m, o) { return cost(o) < cost(m) ? o : m; });
    }
    // ---- ports on the line grid (where the format keeps no fixed ends: F.fixedEnds), as offsets from the node's centre ----
    // Inside the shape a grid of the line step (lineStep) from the centre. On the outline the port stays on it, and the coordinate on the grid
    // is the axis the outline runs closer to there (x on a top or bottom side, y on a left or right side; on a curve
    // switching where it runs at 45 degrees); the other is read from the outline. A run of one axis ends at that switch or
    // at a corner. The outline is the drawn one (outlineD), flattened into a polygon with the 45 degree points kept.
    var rimMemo;
    function __run34() {   // run at start, in order (__start)
    rimMemo = new Map();
    }
    function rim(n) { return rimOf(n, bx(n)); }   // node n's outline round its centre, a closed polygon
    function rimOf(n, b, still) {   // the same at box b
      var sh = drawnShape(n, still), key = sh.kind + JSON.stringify(sh.props) + '|' + b[2] + '|' + b[3], R = rimMemo.get(key);
      if (!R) { R = flatten(outlineD(sh, -b[2] / 2, -b[3] / 2, b[2], b[3])); if (rimMemo.size > 200) rimMemo.clear(); rimMemo.set(key, R); }
      return R;
    }
    function flatten(d) {   // an outline path (M, L, h, v, Q, A, Z, absolute but h and v) as points; curves fine, with their 45 degree points
      var tk = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g) || [], i = 0, P = [], cur = [0, 0], st = [0, 0], c = '';
      var n = function () { return parseFloat(tk[i++]); }, same = function (a, q) { return Math.abs(a[0] - q[0]) < 1e-9 && Math.abs(a[1] - q[1]) < 1e-9; };
      var add = function (q) { if (!P.length || !same(P[P.length - 1], q)) P.push(q); cur = q; };
      var inside = function (ts) { return ts.filter(function (t) { return t > 0 && t <= 1; }).sort(function (x, y) { return x - y; }); };
      while (i < tk.length) {
        if (/[a-zA-Z]/.test(tk[i])) c = tk[i++];
        if (c === 'M') { st = [n(), n()]; add(st); }
        else if (c === 'L') add([n(), n()]);
        else if (c === 'h') add([cur[0] + n(), cur[1]]);
        else if (c === 'v') add([cur[0], cur[1] + n()]);
        else if (c === 'Q') {
          var q0 = cur, q1 = [n(), n()], q2 = [n(), n()], a = [q1[0] - q0[0], q1[1] - q0[1]], e = [q2[0] - q1[0], q2[1] - q1[1]], ts = [];
          [1, -1].forEach(function (sg) { var den = (e[0] - a[0]) - sg * (e[1] - a[1]); if (Math.abs(den) > 1e-12) ts.push(-(a[0] - sg * a[1]) / den); });
          for (var k = 1; k <= 24; k++) ts.push(k / 24);
          inside(ts).forEach(function (t) { var u = 1 - t; add([u * u * q0[0] + 2 * u * t * q1[0] + t * t * q2[0], u * u * q0[1] + 2 * u * t * q1[1] + t * t * q2[1]]); });
        } else if (c === 'A') {
          var rx = n(), ry = n(); n(); var fa = n(), fs = n(), p2 = [n(), n()], p1 = cur;
          var dx = (p1[0] - p2[0]) / 2, dy = (p1[1] - p2[1]) / 2, lam = dx * dx / (rx * rx) + dy * dy / (ry * ry);
          if (lam > 1) { rx *= Math.sqrt(lam); ry *= Math.sqrt(lam); }
          var co = (fa === fs ? -1 : 1) * Math.sqrt(Math.max(0, (rx * rx * ry * ry - rx * rx * dy * dy - ry * ry * dx * dx) / (rx * rx * dy * dy + ry * ry * dx * dx)));
          var cxp = co * rx * dy / ry, cyp = -co * ry * dx / rx, cx = cxp + (p1[0] + p2[0]) / 2, cy = cyp + (p1[1] + p2[1]) / 2;
          var t1 = Math.atan2((dy - cyp) / ry, (dx - cxp) / rx), dt = Math.atan2((-dy - cyp) / ry, (-dx - cxp) / rx) - t1;
          if (fs && dt < 0) dt += 2 * Math.PI; if (!fs && dt > 0) dt -= 2 * Math.PI;
          var m = Math.max(2, Math.ceil(Math.abs(dt) / (Math.PI / 180))), th = [], t0 = Math.atan(ry / rx);
          for (var k2 = 1; k2 <= m; k2++) th.push(k2 / m);
          for (var j = -4; j <= 4; j++) [t0, -t0].forEach(function (x) { th.push((x + j * Math.PI - t1) / dt); });
          inside(th).forEach(function (f) { var t = t1 + f * dt; add([cx + rx * Math.cos(t), cy + ry * Math.sin(t)]); });
          add(p2);
        } else if (c === 'Z' || c === 'z') add(st);
        else i++;
      }
      if (P.length > 1 && same(P[0], P[P.length - 1])) P.pop();
      return P;
    }
    function keyAx(v) { return Math.abs(v[0]) >= Math.abs(v[1]) ? 0 : 1; }   // the axis a piece of outline runs closer to
    function gridNext(v, s, g) { var e = 0.02 / g; return s > 0 ? (Math.floor(v / g + e) + 1) * g : (Math.ceil(v / g - e) - 1) * g; }   // within 0.02 of a grid value counts as on it (offsets kept to two decimals)
    function dec2(q) { return [Math.round(q[0] * 100) / 100, Math.round(q[1] * 100) / 100]; }
    function onRim(R, o) {   // the outline's point nearest o: its segment j (R[j] to R[j+1]), the point, the distance
      var best = { d: Infinity };
      R.forEach(function (p, j) {
        var q = R[(j + 1) % R.length], v = [q[0] - p[0], q[1] - p[1]], L = v[0] * v[0] + v[1] * v[1];
        var t = L ? Math.max(0, Math.min(1, ((o[0] - p[0]) * v[0] + (o[1] - p[1]) * v[1]) / L)) : 0, X = [p[0] + t * v[0], p[1] + t * v[1]], d = Math.hypot(X[0] - o[0], X[1] - o[1]);
        if (d < best.d) best = { d: d, j: j, pt: X };
      });
      return best;
    }
    function inRim(R, o) {
      var inn = false;
      for (var i = 0, j = R.length - 1; i < R.length; j = i++) {
        var a = R[i], b = R[j];
        if ((a[1] > o[1]) !== (b[1] > o[1]) && o[0] < (b[0] - a[0]) * (o[1] - a[1]) / (b[1] - a[1]) + a[0]) inn = !inn;
      }
      return inn;
    }
    // from loc along the outline one way (di 0: in the polygon's order, 1: against it) while it runs closer to one axis A
    // (given with its sign s, or null: the axis of the piece ahead): the point where A reaches its next grid value, else
    // the run's end; null when no run goes that way from here
    function walk(R, loc, di, A, s, g) {
      var N = R.length, p = loc.pt, moved = false;
      for (var m = 0; m < N; m++) {
        var q = di ? R[((loc.j - m) % N + N) % N] : R[(loc.j + 1 + m) % N], w = [q[0] - p[0], q[1] - p[1]];
        if (Math.hypot(w[0], w[1]) < 0.05) { p = q; continue; }   // a piece within rounding of the start (an offset kept to two decimals)
        if (A == null) { A = keyAx(w); s = Math.sign(w[A]); }
        if (keyAx(w) !== A || Math.sign(w[A]) !== s) break;
        var v = gridNext(loc.pt[A], s, g);
        if ((q[A] - v) * s >= -1e-9) { var t = (v - p[A]) / w[A], X = [p[0] + t * w[0], p[1] + t * w[1]]; X[A] = v; return X; }
        p = q; moved = true;
      }
      return moved && Math.hypot(p[0] - loc.pt[0], p[1] - loc.pt[1]) > 0.05 ? p : null;
    }
    function along(R, loc, A, s, g) {   // walk with coordinate A going toward s, whichever way round that is: { to, di } or null
      for (var di = 0; di < 2; di++) { var X = walk(R, loc, di, A, s, g); if (X) return { to: X, di: di }; }
      return null;
    }
    // an arrow key on a port at offset o (d: the arrow; g: the step): { to, di } or null. Inside, a grid step, stopping on
    // the outline where the line along the arrow meets it. On the outline, along it as the arrow points (along), else one
    // step inward, outward nothing; round (di given: the same key again), on round the outline that way past every run's end
    function portStep(n, o, d, g, round) {
      var R = rim(n), A = d[0] ? 0 : 1, s = Math.sign(d[A]), loc = onRim(R, o), t = o.slice();
      if (loc.d > 0.05 && !inRim(R, o)) return { to: dec2(loc.pt) };   // outside (a node resized smaller): onto the outline first
      if (loc.d > 0.05) {
        t[A] = gridNext(o[A], s, g);
        if (inRim(R, t) && onRim(R, t).d > 0.05) return { to: dec2(t) };
        var hit = null;   // where the line from o along the arrow leaves the shape
        R.forEach(function (p, j) {
          var q = R[(j + 1) % R.length], B = 1 - A;
          if ((p[B] - o[B]) * (q[B] - o[B]) > 0 || p[B] === q[B]) return;
          var X = p[A] + (q[A] - p[A]) * (o[B] - p[B]) / (q[B] - p[B]);
          if ((X - o[A]) * s > 1e-9 && (hit == null || (X - hit) * s < 0)) hit = X;
        });
        if (hit == null) return null;
        t[A] = hit; return { to: dec2(t) };
      }
      if (round != null) { var X = walk(R, loc, round, null, 0, g); return X ? { to: dec2(X), di: round } : null; }
      var r = along(R, loc, A, s, g);
      if (r) return { to: dec2(r.to), di: r.di };
      var probe = loc.pt.slice(); probe[A] += s * 0.5; t = loc.pt.slice(); t[A] = gridNext(t[A], s, g);
      return inRim(R, probe) && inRim(R, t) && onRim(R, t).d > 0.05 ? { to: dec2(t) } : null;
    }
    // a port dragged to offset q: onto the outline within 3 px of it or outside (its grid coordinate on the grid), else
    // the nearest grid point inside; free (Alt or Ctrl): where it is, inside or on the outline
    function gridSpot(n, q, free) {
      var R = rim(n), loc = onRim(R, q), inn = inRim(R, q);
      if (free) return dec2(inn ? q : loc.pt);
      if (inn && loc.d > 3 / V.z) {   // inside: the nearest grid point inside the shape (the rounded one may lie outside, near a curve)
        var PG = lineStep(), x0 = Math.floor(q[0] / PG) * PG, y0 = Math.floor(q[1] / PG) * PG, best = null, bd = Infinity;
        [0, PG].forEach(function (dx) { [0, PG].forEach(function (dy) {
          var g = [x0 + dx, y0 + dy], d = Math.hypot(g[0] - q[0], g[1] - q[1]);
          if (d < bd && inRim(R, g) && onRim(R, g).d > 0.05) { bd = d; best = g; }
        }); });
        if (best) return best;
      }
      var PG = lineStep(), p = loc.pt, j = loc.j, w = [R[(j + 1) % R.length][0] - R[j][0], R[(j + 1) % R.length][1] - R[j][1]], A = keyAx(w), v = Math.round(p[A] / PG) * PG;
      if (Math.abs(v - p[A]) < 1e-6) return dec2(p);
      var r = along(R, loc, A, Math.sign(v - p[A]), PG);
      return dec2(r ? r.to : p);
    }
    function spotNo(pp, to) {   // the number of the glyph's place at offset to (procSpots' order), null off a glyph
      var S = procSpots(pp), best = null, bd = Infinity;
      if (S) S.forEach(function (o, i) { var d = Math.hypot(o[0] - to[0], o[1] - to[1]); if (d < bd) { bd = d; best = i + 2; } });
      return best;
    }
    // an end moved to another node (to any node that can take it): an end square dragged off its node goes, on release, to the node under the pointer that can take it,
    // lit while the pointer is over it, else back where it was (on the ports' grid: on its own outline, aim). SBGN's rules: an arc goes from or
    // to a complex, never a member inside it (the complex takes the end); a logic gate takes only the one
    // arrowhead-less line, a consumption at a process and an input at a gate alike, and its modulations leave from it.
    // GraphML, SBGN-ML and CellDesigner maps: on a CellDesigner map
    // an end at a species goes to another species or complex, never the process glyph's end, and cd_edit rewrites the
    // reaction's participant in every place the file keeps it
    var EPN, MODS;
    function __run35() {   // run at start, in order (__start)
    EPN = /^(Macromolecule|SimpleChemical|Complex|NucleicAcidFeature|UnspecifiedEntity|EmptySet|PerturbingAgent)$/;
    MODS = /^(white_circle|white_delta|white_delta_bar|t_shape|crows_foot_one|white_diamond)$/;
    }
    function roleOf(i) {   // 'epn', 'proc', 'gate', 'pheno', 'tag' (a tag or a submap's terminal), or null (a compartment, a member inside a complex, a decoration)
      var n = nodes2[i];
      if (n.comp || (n.up != null && !nodes2[n.up].comp)) return null;
      if (n.hub) return n.shape.kind === 'Operator' ? 'gate' : 'proc';
      return EPN.test(n.shape.kind) ? 'epn' : n.shape.kind === 'Phenotype' ? 'pheno' : n.shape.kind === 'Tag' ? 'tag' : null;
    }
    function takes0(k, end, i) {   // whether node i can take that end of arc k (its own node aside)
      // moving an end to another node changes the network: full editing only (V.level: not an SBML map, not a page whose include says edit="layout")
      if (V.level !== 'full') return false;
      var e = edges2[k], a = e.arr, other = end ? e.s : e.t, r = roleOf(i), ro = roleOf(other);
      var hub = function (x) { return x === 'proc' || x === 'gate'; };
      if (shared.F.endTo) return shared.F.endTo(k, end, i);   // a format's own rule (CellDesigner: cd_edit rewire's)
      if (i === other || (!r && !(hybOn() && nodes2[i].shape.kind === 'Submap')) || a[0] !== 'none') return false;
      var tg = roleOf(e.s) === 'tag' ? e.s : roleOf(e.t) === 'tag' ? e.t : null;
      if (a[1] === 'none' && tg != null) return (end ? e.t : e.s) !== tg && r === 'epn';   // a tag's or terminal's equivalence arc: its entity end to another entity, the tag's end stays (SBGN only; the table's tagRoom)
      if (a[1] === 'none') {   // the arrowhead-less line: its hub end at a process or gate, its other end at an entity (or a gate into a gate)
        if (!hub(roleOf(e.s)) && !hub(roleOf(e.t))) return false;   // a plain line between other glyphs (an equivalence arc): not this line
        var h = hub(roleOf(e.t)) ? 1 : 0;
        return end === h ? hub(r) && !(r === 'proc' && ro === 'gate') : r === 'epn' || r === 'gate' || r === 'pheno';   // which of these the line may join: the rules table (create.js moveSays)
      }
      if (a[1] === 'delta') return hub(roleOf(end ? e.t : e.s)) ? r === 'proc' : r !== 'proc';   // a production: its process end stays on a process
      return MODS.test(a[1]);   // a modulation: either end, the rules table says onto what (create.js moveSays)
    }
    function takes(k, end, i) {   // takes0, and the rules table for the line as it would be (create.js moveSays)
      return takes0(k, end, i) && !moveSays(k, end, i);
    }
    // where a pointer counts as over node i, from its box b: the box, and for a process or gate on GraphML and SBGN-ML maps
    // the box stretched to its two antennas' tips, so the square, the antennas and the space between them are one target;
    // one rule for an end dragged (takerAt) and a line drawn (create.js linkEnd)
    function landBox(i, b) {
      var H = nodes2[i].hub && window.yrender && hubPorts()[nodes2[i].id];
      if (!H || !H[0] || !H[1]) return b;
      var x1 = Math.min(b[0], H[0][0], H[1][0]), y1 = Math.min(b[1], H[0][1], H[1][1]);
      return [x1, y1, Math.max(b[0] + b[2], H[0][0], H[1][0]) - x1, Math.max(b[1] + b[3], H[0][1], H[1][1]) - y1];
    }
    function takerAt(pp, P) {   // the innermost node under P that can take the end, or its own node; null over nothing that can
      var R = 4 / V.z, best = null, ba = Infinity;
      nodes2.forEach(function (n, i) {
        var b = landBox(i, bx(i));
        if (P[0] < b[0] - R || P[0] > b[0] + b[2] + R || P[1] < b[1] - R || P[1] > b[1] + b[3] + R) return;
        if (i !== pp.n && !takes(pp.k, pp.end, i)) return;
        if (b[2] * b[3] < ba) { ba = b[2] * b[3]; best = i; }
      });
      return best;
    }
    function portOn(pp, i, P, free) {   // the end's place at node i from its centre: at a process or gate the port its line takes, else spot's (a modifier: one of the two sides)
      var b = bx(i), e = edges2[pp.k], H = nodes2[i].hub && window.yrender && hubPorts()[nodes2[i].id];
      if (!H || !hubEnd(pp.k, pp.end, i)) return spot({ k: pp.k, end: pp.end, n: i }, P, free);
      var q = pp.end || (e.arr[1] === 'none' && !nodes2[e.t].hub) ? H[0] : H[1];   // into port one, or out of port two
      return [q[0] - b[0] - b[2] / 2, q[1] - b[1] - b[3] / 2];
    }
    function aim(pp, P, free) {   // the dragged end's next place: on its own node, on a node that takes it, or free at the pointer (Alt or Ctrl, a process's port, or off the ports' grid)
      var i = takerAt(pp, P), b;
      pp.n2 = null; pp.free = false; pp.home = null;
      if (i == null && !pp.hub && !free && !shared.F.fixedEnds) i = pp.n;   // on the ports' grid, over nothing that takes it: on its own outline, nearest the pointer
      if (i === pp.n) {   // an end at a port stays with its process: its port marked blue while the pointer is over the process, its antennas or between
        if (pp.hub) { var q = ports(pp.k); pp.to = null; pp.home = q[pp.end ? q.length - 1 : 0]; return; }
        pp.to = spot(pp, P, free); return;
      }
      if (i != null) { pp.n2 = i; pp.to = portOn(pp, i, P, free); return; }
      b = bx(pp.n); pp.free = true; pp.to = [P[0] - b[0] - b[2] / 2, P[1] - b[1] - b[3] / 2];
    }
    function reconnect(pp) {   // the end of arc pp.k put on node pp.n2 at offset pp.to, one undo step; the line's end square no longer pressed
      shared.part = null; shared.frozen = true;   // the copy stays until the map is drawn again (no flash of the old line)
      setPorts([pp], { k: pp.k, att: pp.end ? 'target' : 'source', id: nodes2[pp.n2].id.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;') });
    }
    function setPort(pp, merge) { setPorts([pp], null, merge); }
    function setPorts(list, re, merge) {   // ends of lines put at their offsets (pp: k, end, to), one undo step (merge: a key's steps in a row one step); re: { k, att, id }, that edge's source or target set too
      var all = Array.prototype.slice.call(doc.getElementsByTagNameNS(Y, 'Path')), by = new Map();
      if (re && (shared.text.match(/<edge\b[^>]*>/g) || []).length !== edges2.length) { shared.frozen = false; warn('Line not moved: this file cannot be edited line by line.'); unshift(); paint(); return; }
      list.forEach(function (pp) {
        var e = edges2[pp.k], a = pp.end ? ['tx', 'ty'] : ['sx', 'sy'], no = spotNo(pp, pp.to), vals = [fmt(pp.to[0]), fmt(pp.to[1])];
        if (no) { a = a.concat('spot'); vals.push(String(no)); }
        if (!re && Math.abs((num(e.path, a[0]) || 0) - pp.to[0]) < 0.01 && Math.abs((num(e.path, a[1]) || 0) - pp.to[1]) < 0.01) return;
        var nth = all.indexOf(e.path);
        by.set(nth, (by.get(nth) || []).concat(a.map(function (k, j) { return [k, vals[j]]; })));
      });
      if (!by.size) { unshift(); paint(); return; }
      remember(!!merge);
      setText(GE.ends(shared.text, by, re));
      parse(); shared.dirty = true; render(); paint(); changed();
    }
    // ---------- hidden elements (hidden.js): copies lying on one another, an element wholly under another ----------
    // Checked on the map as read and drawn, while editing only: at the opening a window once per map in this visit, after
    // a change a note once a new hidden place is let go (never while a paste or a drag is still selected), and marks on
    // the map all the while (paint: hidMarks), drawn over the map, never in the file or a downloaded picture
    var hidMemo, hidSaid, hidBase, hidLast, hidFresh, hidTip, hidDrawn;
    function __run48() {   // run at start, in order (__start)
    hidMemo = null; hidSaid = {}; hidBase = null; hidLast = {}; hidFresh = false; hidTip = null;
    V.view.addEventListener('pointermove', hidHover);
    V.view.addEventListener('pointerleave', function () { if (hidTip) hidTip.hidden = true; });
    // the right-click menu's item over a marked place (atlas-app.html, first in the editor's items): its hidden elements
    // selected, so the keys, a drag or Delete deal with them; nothing offered anywhere else
    window.m2EditHidden = function () {
      if (!on || V.current !== map || !rclick || !full()) return null;   // edited for its layout alone (SBML): nothing removed, nothing offered
      var q = hidAt(rclick);
      if (!q) return null;
      return [['Remove hidden elements', function () {   // what Delete does on them, the format's own deleting: one undo step
        if (q.stack) {   // of copies on one place the one with the most lines stays, the one seen if none has more: no line lost with a copy
          var at = {}, deg = {}, all = [nodes2[q.at].id].concat(q.hid), keep = all[0];
          nodes2.forEach(function (n, i) { at[n.id] = i; });
          var top = function (i) { while (i != null && all.indexOf(nodes2[i].id) < 0) i = nodes2[i].up; return i == null ? null : nodes2[i].id; };   // a line on a copy's state variable or member counts for the copy
          edges2.forEach(function (e) { [e.s, e.t].forEach(function (i) { var id = i == null ? null : top(i); if (id) deg[id] = (deg[id] || 0) + 1; }); });
          all.forEach(function (id) { if ((deg[id] || 0) > (deg[keep] || 0)) keep = id; });
          q = { hid: all.filter(function (id) { return id !== keep; }) };
        }
        hidSelect(q);
        document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Delete', bubbles: true, cancelable: true }));
      }]];
    };
    window.m2EditHiddenNow = function () {   // read by the tests (tests/hidden-live.js): the places marked now
      var r = hidNow();
      var sh = r ? hidShown(r) : [];
      return r ? r.places.map(function (q) { return { shown: sh.indexOf(q) >= 0, stack: q.stack, name: q.name, under: q.under || '', count: q.hid.length + (q.stack ? 1 : 0), ids: q.hid.slice() }; }) : [];
    };
    }
    function hidKey() { return (site && site.id) || name || (map && map.id); }   // a map from a file or a folder: its name (map.id is 'edit' for all)
    function hidNow() {
      try { return hidCheck(); } catch (e) { return null; }   // the check never stops editing
    }
    var hidInfo;   // by node id, for the drawing on screen (gN): its kind, words and name, and the drawing's order
    function hidCheck() {
      if (!on || !shared.text || !nodes2 || !map) return null;
      var last = hidMemo && hidMemo.nodes === nodes2 ? hidMemo.r : null;   // a check of another element list has indexes of its own: never reused
      if (last && hidMemo.text === shared.text && hidMemo.gN === gN && hidMemo.lv === V.level) return last;   // the level changes the words
      if (drag || keyRun) return last;   // during a drag or a run of keys the last check stands, the next once it settles
      if (!gN || hidDrawn !== nodes2) return last;   // the drawing of this change not in yet (render is async): checked when it is
      if (!hidInfo || hidInfo.gN !== gN) {
        var zs = {}, k = 0;
        if (V.img && V.img.querySelectorAll) V.img.querySelectorAll('[data-n]').forEach(function (g) { var id = g.getAttribute('data-n'); if (zs[id] == null) zs[id] = k++; });
        hidInfo = { gN: gN, z: zs, by: hidInfo ? hidInfo.by : {} };   // the words kept by id across drawings, taken again where an element's text changed
      }
      var z = hidInfo.z, by = hidInfo.by;
      var sq = function (n) { return shared.F.square(n.id) != null; };
      var drawn = nodes2.every(function (n) { return sq(n) || z[n.id] != null; });   // the drawing's order where every element is in it, else the file's
      var items = nodes2.map(function (n, i) {
        var g = gN[n.id], fp = n.el.textContent, o = by[n.id];   // its text in the file: what its words and drawing come from
        if (!o || o.fp !== fp) {
          // its words: the file's labels, and what its drawing writes (a CellDesigner name, a state, a unit); its name as read
          var r = realizerOf(n.el), labs = r ? Array.prototype.filter.call(r.getElementsByTagNameNS(Y, 'NodeLabel'), function (l) { return l.getAttribute('visible') !== 'false'; }).map(function (l) { return l.textContent.trim(); }) : [];
          var drawnText = g ? Array.prototype.map.call(g.querySelectorAll(':scope > text, :scope > g > text'), function (t) { return t.textContent.trim(); }).filter(Boolean) : [];
          var own = '';
          if (shared.F.ownName && !sq(n)) try { own = String(shared.F.ownName(n.id, true) || '').replace(/[\r\n]+/g, ' ').trim(); } catch (e) { own = ''; }   // a gate or another element the format names none
          o = by[n.id] = { kind: n.shape.kind + '|' + (r ? r.getAttribute('configuration') || r.localName : ''), sig: labs.concat(drawnText, [own]).join('\u0001'), name: own || labs.filter(Boolean)[0] || drawnText[0] || '', fp: fp };
        }
        var it = { kind: o.kind, sig: o.sig, name: o.name, box: boxOf(i), up: n.up, z: drawn ? z[n.id] : i, skip: sq(n) };
        Object.defineProperty(it, 'open', { get: function () { return hidOpenFrame(g); } });   // asked of a cover only: a frame with no fill hides nothing inside it
        return it;
      });
      var f = findHidden(items), places = [];
      f.stacks.forEach(function (g) { var front = g[g.length - 1]; places.push({ stack: true, at: front, hid: g.slice(0, -1).map(function (i) { return nodes2[i].id; }), name: items[front].name, key: 's' + g.map(function (i) { return nodes2[i].id; }).sort().join('|') }); });
      f.covered.forEach(function (p) { places.push({ stack: false, at: p[0], hid: [nodes2[p[0]].id], cov: nodes2[p[1]].id, name: items[p[0]].name, under: items[p[1]].name, key: 'c' + nodes2[p[0]].id + '|' + nodes2[p[1]].id }); });
      var words = hiddenWords(f, function (i) { return items[i].name; }, !full());
      var r = { places: places, words: words };
      hidMemo = { text: shared.text, gN: gN, nodes: nodes2, r: r, lv: V.level };
      hidLast[hidKey()] = words;
      // the places the opening found: marked while they last; a place made since by an edit is marked only when it is
      // stacked copies let go (nobody sees those, not even who made them); one covered by an edit waits for the next
      // opening and Move to website's question (the person saw the cover land)
      if (!hidBase) { hidBase = {}; places.forEach(function (q) { hidBase[q.key] = 1; }); }
      return r;
    }
    // an element drawn as an outline alone (a compartment with no fill, as the cytoplasm round the endoplasmic reticulum on
    // the vitamin K map): its shape's fill as shown, the colour scheme's style included, none or fully clear
    function hidOpenFrame(g) {
      var sh = g && g.querySelector && g.querySelector(':scope > path, :scope > rect, :scope > ellipse, :scope > polygon, :scope > circle');
      if (!sh) return false;
      var cs = getComputedStyle(sh), f = cs.fill || '';
      return f === 'none' || /^rgba\(.*,\s*0\)$/.test(f) || f === 'transparent' || parseFloat(cs.fillOpacity) === 0 || parseFloat(cs.opacity) === 0;
    }
    function hidBox(q) { var b = boxOf(q.at); return b; }
    function hidAt(P) {   // the marked place under a point of the map, the smallest first
      var r = hidNow(), best = null;
      if (!r) return null;
      hidShown(r).forEach(function (q) {
        var b = hidBox(q), pad = Math.max(3.3 + HANDLE / 2, 4 / V.z);   // the squares too (handleMarks)
        if (P[0] >= b[0] - pad && P[0] <= b[0] + b[2] + pad && P[1] >= b[1] - pad && P[1] <= b[1] + b[3] + pad && (!best || b[2] * b[3] < hidBox(best)[2] * hidBox(best)[3])) best = q;
      });
      return best;
    }
    function hidSelect(q) {
      var ids = {};
      q.hid.forEach(function (id) { ids[id] = 1; });
      shared.selN = []; nodes2.forEach(function (n, i) { if (ids[n.id]) shared.selN.push(i); });
      shared.selE = []; shared.selP = []; shared.part = null;
      paint();
    }
    function hidShow(q) {   // the first place brought to the middle of the map window, its hidden elements selected
      var b = hidBox(q), W = V.view.clientWidth, H = V.view.clientHeight;
      V.tx = W / 2 - (b[0] + b[2] / 2 - x0) * V.z; V.ty = H / 2 - (b[1] + b[3] / 2 - y0) * V.z; V.moved = true;
      V.draw(); hidSelect(q);
    }
    function hidOpen() {   // the opening's window, once per map in this visit
      if (!hidFresh) return;
      var r = hidNow(), key = hidKey();
      if (!r) return;   // not editing yet: said at the next drawing
      hidFresh = false;
      if (!r.words || hidSaid[key]) return;
      hidSaid[key] = 1;
      windowSay(r.words.text, [{ word: 'Show them', key: 'show' }], r.words.title, true).then(function (a) { if (a === 'show' && on && hidKey() === key) { var r2 = hidNow(); if (r2 && r2.places.length) hidShow(r2.places[0]); } });
    }
    function hidMarks(over) {   // the marks, and the note for new places let go
      try { hidMarksOn(over); } catch (e) { failed("core.js hidMarks", e); }
    }
    function hidMarksOn(over) {   // red selection squares round each place shown
      var r = hidNow();
      if (!r) return;
      hidShown(r).forEach(function (q) { over.push(handleMarks(hidBox(q), 'm2-hid-sq')); });
    }
    function hidInBase(q) {   // found at the opening, or what is left of a stack found then (copies taken off it)
      if (!hidBase) return false;
      if (hidBase[q.key]) return true;
      if (!q.stack) return false;
      var ids = q.key.slice(1).split('|');
      return Object.keys(hidBase).some(function (k) { if (k[0] !== 's') return false; var o = {}; k.slice(1).split('|').forEach(function (x) { o[x] = 1; }); return ids.every(function (x) { return o[x]; }); });
    }
    function hidShown(r) {
      var sel = {};   // the selection with everything inside it: a pasted complex holds its members
      var take = function (i) { if (nodes2[i] && !sel[nodes2[i].id]) { sel[nodes2[i].id] = 1; nodes2[i].kids.forEach(take); } };
      shared.selN.forEach(take);
      return r.places.filter(function (q) {
        if (hidInBase(q)) return true;
        var front = nodes2[q.at] && nodes2[q.at].id;
        return q.stack && !drag && !sel[front] && !q.hid.some(function (id) { return sel[id]; });
      });
    }
    function hidHover(e) {   // the tip over a marked place: what it is and where to act
      var q = on && V.current === map && !drag && editing(e) ? hidAt(at(e)) : null;
      if (!q) { if (hidTip) hidTip.hidden = true; return; }
      if (!hidTip || !hidTip.isConnected) { hidTip = document.createElement('div'); hidTip.className = 'm2-hid-tip'; hidTip.setAttribute('role', 'tooltip'); document.body.appendChild(hidTip); }
      hidTip.textContent = q.stack ? 'Copies of ' + (q.name || 'this element') + ' lie hidden under it.' + (full() ? ' Right-click to remove them.' : '')
        : (q.name || 'An element') + ' lies wholly under ' + (q.under || 'another element') + '.' + (full() ? ' Right-click to remove it.' : '');   // edited for its layout alone: no way to remove offered
      hidTip.hidden = false;
      var zz = parseFloat(getComputedStyle(document.documentElement).zoom) || 1;
      hidTip.style.left = (e.clientX + 14) / zz + 'px'; hidTip.style.top = (e.clientY + 16) / zz + 'px';
    }
    // a map moved to the website while it has hidden places: the words of its last check in this visit (own.js tabAsk)
    function hidPublish(id) { return hidLast[id] || null; }
    function paint() {
      gwNow = null;
      palShow();
      if (!on && V.current && V.current.id !== aheadFor) aheadSoon();   // another map shown: made ready after its own 2 s
      if (V.img && V.img.querySelectorAll) {
        V.img.querySelectorAll('.m2-ed-blue').forEach(function (x) { x.classList.remove('m2-ed-blue'); });
        V.img.querySelectorAll('.m2-ed-under').forEach(function (x) { x.remove(); });   // a part's marks under the drawing (circles.js putUnder), made again below
      }
      gridPaint();
      if (!on || V.current !== map) { overlay.innerHTML = ''; return; }
      var out = [], over = [];
      var pk0 = liveLines(out);   // the arcs following a move (live.js)
      // arcs selected, or holding a bend point selected: drawn blue, then their bends as squares on top
      // a bend point selected alone, the arc not highlighted (as yEd): four small black squares round
      // the point, the lines through it seen in the gap between them (measured on yEd: squares 4 units, gap 2 units)
      shared.selP.forEach(function (pi) {
        if (shared.selE.some(function (k) { return edges2[k].pts.indexOf(pi) >= 0; })) return;
        var tw = twinsOf([pi]).slice(1), q = pt(pi);   // a sharp pair on a curved line: one mark, at its middle
        if (tw.some(function (o) { return o < pi && shared.selP.indexOf(o) >= 0; })) return;
        if (tw.length) { var q2 = pt(tw[0]); q = [(q[0] + q2[0]) / 2, (q[1] + q2[1]) / 2]; }
        var a = markSize(), g = markReach() - a, X = sx(q[0]), Y3 = sy(q[1]);
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) {
          over.push('<rect class="m2-ed-bend"' + sw(0.5) + ' x="' + f1(c[0] < 0 ? X - g - a : X + g) + '" y="' + f1(c[1] < 0 ? Y3 - g - a : Y3 + g) + '" width="' + f1(a) + '" height="' + f1(a) + '"/>');
        });
      });
      // an arc selected (as yEd): black squares on its bend points and on its two ports, where it starts
      // and ends (often in the middle of a node); and drawn blue (below). On a CellDesigner map a
      // reaction is one item, as in CellDesigner: a click on its main line (reactant to glyph to
      // product) or its glyph lights it all up; an added reactant or product, or a modifier, stays on its own
      var L = lit(), hlE = L.e, glyphs = L.g;
      // a line selected is drawn blue itself, in CellDesigner's selection blue, on GraphML and CellDesigner maps alike
      // (no blue band under the line): its
      // own group (a CellDesigner line's, not its white halo's), or the copy following a move; a glyph lit the same.
      // Before the editor's drawing is in the page, a thin blue line over the map
      // the copies by their original, read once per paint (a select-all on Recon2 lights 5,535 reactions: a scan of
      // every copy per lit line froze the page)
      var copiesOf = null;
      // each point's first line, read once per paint (a select-all lights every bend: a search of every line per bend)
      var lineOfPt = null, ptLine = function () {
        if (!lineOfPt) { lineOfPt = new Map(); edges2.forEach(function (e, k) { e.pts.forEach(function (p) { if (!lineOfPt.has(p)) lineOfPt.set(p, k); }); }); }
        return lineOfPt;
      };
      var blueG = function (g) {
        if (!copiesOf) { copiesOf = new Map(); shared.copies.forEach(function (c) { var l = copiesOf.get(c[1]); if (l) l.push(c); else copiesOf.set(c[1], [c]); }); }
        var cs = copiesOf.get(g) || [];
        if (cs.length) cs.forEach(function (c) { if (c[0].classList) c[0].classList.add('m2-ed-blue'); }); else g.classList.add('m2-ed-blue');   // a line drawn in more pieces: the pieces after the first stand in as empty comments (drawing.js yLines)
      };
      hlE.forEach(function (k) {
        var gs = gE && gE[edges2[k].id];
        if (gs) return blueG(gs[gs.length - 1]);
        var pts = curved(k, null, null, pk0) || line(k, null, null, pk0);
        if (pts) out.push('<path class="m2-ed-sel" stroke-width="' + f1(V.z) + '" d="' + livePath(pts, edges2[k].smooth) + '"/>');
      });
      glyphs.forEach(function (i) {
        var g = gN && gN[nodes2[i].id];
        if (g) return blueG(g);
        var b = bx(i);
        out.push('<rect class="m2-ed-sel" stroke-width="' + f1(V.z) + '" x="' + f1(sx(b[0])) + '" y="' + f1(sy(b[1])) + '" width="' + f1(b[2] * V.z) + '" height="' + f1(b[3] * V.z) + '"/>');
      });
      hlE.forEach(function (k) {
        var e = edges2[k];
        if (e.s == null || e.t == null) return;
        var all = ports(k, pk0), grouped = !!shared.F.ownLine && shared.F.ownLine(e.id);   // a reaction's own lines (F.ownLine): no squares in its glyph
        var pj = !drag && shared.part && shared.part.k === k && !shared.selN.length && !shared.selP.length ? (shared.part.port ? (shared.part.port.end ? all.length - 1 : 0) : e.pts.indexOf(shared.part.p) + 1) : -1;
        all.forEach(function (q, j) {
          var sqAt = function (n) { return glyphs.has(n) || shared.F.square(nodes2[n].id) != null; };   // an end at the reaction's square stays (portAt): no square drawn there
          if (grouped && ((j === 0 && sqAt(e.s)) || (j === all.length - 1 && sqAt(e.t)))) return;
          if (j === pj) return;   // the part the keys move: its four squares alone (below)
          if (drag && drag.port && (drag.port.to || drag.port.home) && drag.port.k === k && j === (drag.port.end ? all.length - 1 : 0)) return;   // the end dragged: its landing marks alone (below)
          // a sharp corner on a curved line is two points (twinsOf), one bend point to the person: one square, at their middle
          var bi = j - 1, inner = bi >= 0 && bi < e.pts.length;
          if (inner && bendLocked(e.id)) return;   // a line held by a part (a circle's): its bend points not its own to drag
          if (inner && bi > 0 && twinsOf([e.pts[bi - 1]], ptLine()).indexOf(e.pts[bi]) >= 0) return;
          if (inner && bi + 1 < e.pts.length && twinsOf([e.pts[bi]], ptLine()).indexOf(e.pts[bi + 1]) >= 0) q = [(q[0] + all[j + 1][0]) / 2, (q[1] + all[j + 1][1]) / 2];
          over.push('<rect class="m2-ed-bend"' + sw(0.5) + ' x="' + f1(sx(q[0]) - sq() / 2) + '" y="' + f1(sy(q[1]) - sq() / 2) + '" width="' + f1(sq()) + '" height="' + f1(sq()) + '"/>');
        });
      });
      // the part of the line the keys move: four small squares round it, as a bend point selected alone
      var pt1 = !drag ? partSel() : null;
      if (pt1) {
        var qa = ports(pt1.k), Q = pt1.port ? qa[pt1.port.end ? qa.length - 1 : 0] : pt(pt1.p);
        var a1 = markSize(), g1 = markReach() - a1, X1 = sx(Q[0]), Y1 = sy(Q[1]);
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) {
          over.push('<rect class="m2-ed-bend"' + sw(0.5) + ' x="' + f1(c[0] < 0 ? X1 - g1 - a1 : X1 + g1) + '" y="' + f1(c[1] < 0 ? Y1 - g1 - a1 : Y1 + g1) + '" width="' + f1(a1) + '" height="' + f1(a1) + '"/>');
        });
      }
      if (drag && drag.port && drag.port.to) {   // the end's places on the node it would land on, the one it takes filled
        var pk = drag.port, n0 = pk.n2 != null ? pk.n2 : pk.n, b0 = bx(n0), c0 = [b0[0] + b0[2] / 2, b0[1] + b0[3] / 2];
        var at0 = function (o) { return [c0[0] + o[0], c0[1] + o[1]]; };
        // free at the pointer (no node takes it): the plain end square, with a modifier's places at its own glyph still shown
        over.push(pk.free ? landMarks((procSpots(pk) || hubSides(pk) || []).map(at0), null) + landMarks([], at0(pk.to), 'm2-ed-handle')
          : landMarks((placesOf({ k: pk.k, end: pk.end, n: n0 }) || []).map(at0), at0(pk.to)));
      }
      if (drag && drag.port && drag.port.home) over.push(landMarks([], drag.port.home));   // over its own process: the port it stays on, blue
      if (!drag && keyGuides) keyGuides.forEach(function (g) {
        out.push('<path class="m2-ed-guide"' + gw() + ' d="M' + f1(sx(g[0][0])) + ' ' + f1(sy(g[0][1])) + 'L' + f1(sx(g[1][0])) + ' ' + f1(sy(g[1][1])) + '"/>');
      });
      if (drag && drag.guides) drag.guides.forEach(function (g) {
        out.push('<path class="m2-ed-guide"' + gw() + ' d="M' + f1(sx(g[0][0])) + ' ' + f1(sy(g[0][1])) + 'L' + f1(sx(g[1][0])) + ' ' + f1(sy(g[1][1])) + '"/>');
      });
      var seg = function (g) { return 'M' + f1(sx(g[0][0])) + ' ' + f1(sy(g[0][1])) + 'L' + f1(sx(g[1][0])) + ' ' + f1(sy(g[1][1])); };
      if (drag && drag.lines) drag.lines.forEach(function (g) { out.push('<path class="m2-ed-snapline"' + gw() + ' d="' + seg(g) + '"/>'); });
      // yEd's crosses: a small x at each point a centre or side line refers to, the middle of each
      // node's side or centre on that line; about 7 units across, at least 8 px on screen
      if (drag && drag.crosses) drag.crosses.forEach(function (q) {
        var X = sx(q[0]), Y = sy(q[1]), r = Math.max(3.5 * V.z, 4);
        out.push('<path class="m2-ed-snapline"' + gw() + ' d="M' + f1(X - r) + ' ' + f1(Y - r) + 'L' + f1(X + r) + ' ' + f1(Y + r) + 'M' + f1(X - r) + ' ' + f1(Y + r) + 'L' + f1(X + r) + ' ' + f1(Y - r) + '"/>');
      });
      if (drag && drag.ext) drag.ext.forEach(function (g) { out.push('<path class="m2-ed-snapline"' + gw() + ' d="' + seg(g) + '"/>'); });
      if (drag && drag.marks) drag.marks.forEach(function (g) {   // an equal gap, as yEd's: a line with an open arrowhead at each end
        var X0 = sx(g[0][0]), Y0 = sy(g[0][1]), X1 = sx(g[1][0]), Y1 = sy(g[1][1]), t = Math.max(3 * V.z, 3);
        var u = X1 - X0, v = Y1 - Y0, L = Math.hypot(u, v) || 1; u *= t / L; v *= t / L;
        var head = function (X, Y, s) { return 'M' + f1(X + s * u - v) + ' ' + f1(Y + s * v + u) + 'L' + f1(X) + ' ' + f1(Y) + 'L' + f1(X + s * u + v) + ' ' + f1(Y + s * v - u); };
        out.push('<path class="m2-ed-mark"' + gw() + ' d="' + seg(g) + head(X0, Y0, 1) + head(X1, Y1, -1) + '"/>');
      });
      // nodes selected: the eight handles round the box, in the map's units, so they grow and shrink with the zoom as
      // yEd's: 5 units wide, their centres 3.3 units outside the box (as measured on yEd); no fill over the node
      shared.selN.forEach(function (i) { over.push(handleMarks(bx(i), 'm2-ed-handle', dirNow(i))); });
      // while a drag runs: a thin grey outline of where it goes (or the area being selected), gone on release
      if (drag && (drag.dx || drag.dy) && !gN) {   // no drawing to move yet: where it goes, as an outline
        var dx = drag.dx, dy = drag.dy, moving = new Set(), ps = new Set(shared.selP);
        shared.selN.forEach(function (i) { moving.add(i); nodes2[i].inside.forEach(function (c) { moving.add(c); }); });
        shared.selE.forEach(function (k) { edges2[k].pts.forEach(function (p) { ps.add(p); }); });
        moving.forEach(function (i) {
          var b = boxOf(i);
          over.push('<rect class="m2-ed-ghost" x="' + sx(b[0] + dx) + '" y="' + sy(b[1] + dy) + '" width="' + b[2] * V.z + '" height="' + b[3] * V.z + '"/>');
        });
        ps.forEach(function (i) {
          var p = points[i];
          over.push('<rect class="m2-ed-ghost" x="' + f1(sx(num(p, 'x') + dx) - 3.5) + '" y="' + f1(sy(num(p, 'y') + dy) - 3.5) + '" width="7" height="7"/>');
        });
      }
      if (band) {
        var a = [Math.min(band.x, band.x2), Math.min(band.y, band.y2)], c = [Math.max(band.x, band.x2), Math.max(band.y, band.y2)];
        over.push('<rect class="m2-ed-band" x="' + sx(a[0]) + '" y="' + sy(a[1]) + '" width="' + (c[0] - a[0]) * V.z + '" height="' + (c[1] - a[1]) * V.z + '"/>');
      }
      // the square marks magenta on a CellDesigner map, as in CellDesigner, so a CellDesigner map is
      // recognised while editing; black on a GraphML map, as in yEd
      overlay.classList.toggle('m2-ed-cd', !!shared.F.magenta);   // F.magenta: CellDesigner's square marks
      hidMarks(over);   // hidden elements marked (hidden.js)
      svMarks(over);   // a state variable selected (create.js)
      linkPaint(out);   // an arc being drawn (create.js)
      paintFix.forEach(function (f) { f(out, over); });   // a part's own marks (circles.js)
      overlay.innerHTML = out.concat(over).join('');
    }

    // the pointer: a press on a node, an arc or a bend point selects it and moves it (an arc: its bends), Shift adds to
    // the selection; a drag from anywhere but the selection moves the map, with Shift selects an area (added to the selection), as in the viewer
    function at(e) {
      var r = V.view.getBoundingClientRect(), vx = (e.clientX - r.left) / V.pz(), vy = (e.clientY - r.top) / V.pz();
      return [(vx - V.tx) / V.z + x0, (vy - V.ty) / V.z + y0];
    }
    function near(P, a, b) {   // the distance from P to the segment a-b
      var dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((P[0] - a[0]) * dx + (P[1] - a[1]) * dy) / L)) : 0;
      return Math.hypot(P[0] - a[0] - dx * t, P[1] - a[1] - dy * t);
    }
    function inComplex(i) { return hm().inComplex(i); }
    function bendLocked(id) { return bendLocks.some(function (f) { return f(id); }); }
    function lockedPts() { var s = new Set(); if (bendLocks.length) edges2.forEach(function (e) { if (bendLocked(e.id)) e.pts.forEach(function (q) { s.add(q); }); }); return s; }
    function hit(P) {   // a bend point first, then a node, then an arc, then a group (its contents and arcs come first)
      var R = 6 / V.z, best = null, group = null;
      // among bend points close together the one selected wins, then one of the arc selected (select
      // the arc, see its bends, then click the bend wanted: the arc is the hint), else the nearest (else a nearby bend is
      // taken and the wrong arc dragged)
      var dB = Infinity, ofArc = new Set(), held = lockedPts();
      shared.selE.forEach(function (k) { edges2[k].pts.forEach(function (q) { ofArc.add(q); }); });
      points.forEach(function (p, i) {
        if (held.has(i)) return;
        var dx = Math.abs(num(p, 'x') - P[0]), dy = Math.abs(num(p, 'y') - P[1]);
        if (dx > R || dy > R) return;
        var d = Math.hypot(dx, dy) - (shared.selP.indexOf(i) >= 0 ? 4 * R : ofArc.has(i) ? 2 * R : 0);
        if (d < dB) { dB = d; best = { p: i }; }
      });
      // a node under the pointer wins over a bend point near it but outside that node (the bend's reach is wider than a
      // small process at low zoom); a bend point selected, or of the line selected, still wins
      if (best && shared.selP.indexOf(best.p) < 0 && !ofArc.has(best.p)) {
        var bp = [num(points[best.p], 'x'), num(points[best.p], 'y')], inB = function (b, q) { return q[0] >= b[0] && q[0] <= b[0] + b[2] && q[1] >= b[1] && q[1] <= b[1] + b[3]; };
        if (nodes2.some(function (n, i) { var b = boxOf(i); return !n.kids.length && !n.comp && !(shared.afSbgn && inComplex(i)) && inB(b, P) && !inB(b, bp); })) best = null;
      }
      if (best) return best;
      nodes2.forEach(function (n, i) {
        var b = boxOf(i);
        if (!(P[0] >= b[0] && P[0] <= b[0] + b[2] && P[1] >= b[1] && P[1] <= b[1] + b[3])) return;
        var h = { n: i, area: b[2] * b[3] };
        // a process glyph is not an item of its own (in CellDesigner it is not selectable, part of
        // the link): a click on it is a click on its reaction's main line, no node handles; a drag on it moves the map
        var gm = shared.F.square(n.id);   // the reaction it is the square of (F.square)
        if (gm != null) { var ga = edges2.findIndex(function (q) { return q.id === gm + '|a'; }); if (ga >= 0 && !best) best = { e: ga, glyph: true, area: 0 }; return; }
        if (shared.afSbgn && inComplex(i)) return;   // the SBGN AF view: a complex's members not drawn, the complex taken whole
        // a holder (anything with contents, and a compartment always, empty or not) only where no node or line is hit
        if ((n.kids.length || n.comp) && !(shared.afSbgn && n.shape.kind === 'Complex')) { if (!group || h.area < group.area) group = h; }
        else if (!best || h.area < best.area) best = h;
      });
      if (best) return best;
      var E = 5 / V.z, d0 = E;
      edges2.forEach(function (e, k) {
        var pts = curveLine(k, line(k));
        if (!pts) return;
        for (var j = 1; j < pts.length; j++) { var d = near(P, pts[j - 1], pts[j]); if (d <= d0) { d0 = d; best = { e: k }; } }
      });
      return best || group;
    }
    // several things selected (a paste above all): a press on
    // a line, a bend point or a process glyph that moves with the selection is taken as a press on the selection itself,
    // never a new bend on that line or one bend point alone; the drag is led by a node of the selection (its guides and
    // grid), else by the line or point pressed; a line's end there is not taken out of the group (portAt only for a line
    // selected alone). One line selected alone keeps its own drag (a new bend, its points, its ends).
    // Returns the press to use in place of h, or null for the gestures as before (a node: as before already)
    function several() { return shared.selN.length + shared.selE.length + shared.selP.length > 1; }
    function ownDo(m, a, b) { ownGroup.forEach(function (o) { if (o[m]) o[m](a, b); }); }
    function ownAny() { return ownGroup.some(function (o) { return o.any(); }); }
    function groupAny() {   // a press on a format's own object selected with the network: the press taken as on the selection
      var m = moving(false), a = shared.selN.find(function (i) { return m.n.has(i); });
      if (a != null) return { n: a, grp: true, own: true };
      if (shared.selE.length) return { e: shared.selE[0], grp: true, own: true };
      return shared.selP.length ? { p: shared.selP[0], grp: true, own: true } : null;
    }
    function groupPress(h) {
      if (!h || (h.n != null && !h.glyph)) return null;
      if (!several()) return null;
      var m = moving(false), ed = h.e != null ? edges2[h.e] : null;
      var ins = h.p != null ? m.p.has(h.p) : !!ed && (shared.selE.indexOf(h.e) >= 0 || (m.n.has(ed.s) && m.n.has(ed.t)));
      if (!ins) return null;
      var a = shared.selN.find(function (i) { return m.n.has(i); });
      if (a != null) return { n: a, grp: true };
      if (h.p != null) {   // lines and bend points only: the point if selected, else its selected line
        if (shared.selP.indexOf(h.p) >= 0) return { p: h.p, grp: true };
        var k = shared.selE.find(function (q) { return edges2[q].pts.indexOf(h.p) >= 0; });
        return k != null ? { e: k, grp: true } : null;
      }
      return shared.selE.indexOf(h.e) >= 0 ? { e: h.e, grp: true } : null;
    }
    function editing(e) { return on && V.current === map && !e.target.closest('.m2-ctrl, .m2-info, .m2-ed-type, #m2-keepbar'); }   // a press in the name box is the box's; on the bar at the map's top, the bar's
    function __run36() {   // run at start, in order (__start)
    // edit mode is view mode plus the selection (the same gestures as in view mode):
    // two-finger scrolling moves the map, a pinch zooms (the viewer's wheel handler); a drag on empty
    // space or on an item not selected moves the map, as in the viewer; a click selects (on empty space: clears the
    // selection; Shift with a click adds or takes out); a drag on what is selected moves it (with Shift by itself, out
    // of its container: regroup); Shift with a drag from anywhere else, inside a compartment too, selects an area, added
    // to the selection; a right click opens the viewer's menu, as outside edit mode
    V.view.addEventListener('pointerdown', function (e) {
      keyGuides = null; keyFlush();
      shared.tap = null;
      if (!editing(e)) return;
      var P0 = at(e);
      if (e.button === 2 || (e.button === 0 && e.ctrlKey && /Mac/.test(navigator.platform))) {   // a right click: the viewer's menu
        rclick = P0;
        e.stopImmediatePropagation();   // (no right drag for the map, two fingers move it)
        return;
      }
      if (e.button !== 0) return;
      if (palDown(e)) return;   // something in hand from the palette: the click puts it there (create.js)
      var P = at(e), h = hit(P);
      var pp = !e.shiftKey && !cardPress(P) && !several() && portAt(P);   // the selected cardinality's box keeps the press over its line's end squares; several things selected: the press moves them all
      if (pp) {   // a lit line's end square: its port moved among the node's five places
        e.stopImmediatePropagation(); e.preventDefault();
        V.view.setPointerCapture(e.pointerId); V.view.focus({ preventScroll: true });
        drag = { port: pp, x: P[0], y: P[1], dx: 0, dy: 0, cx: e.clientX, cy: e.clientY }; mv = null;
        shared.part = { k: pp.k, port: pp }; paint(); return;
      }
      if (!(!e.shiftKey && handleAt(P, true)) && svDown(e, P, h)) return;   // a state variable before its node (create.js); a node's handle over it first
      if (!e.shiftKey && !full() && !handleAt(P) && handleSpot(P)) warn(layoutOnly('sizes stay as they are.'));   // a handle of a node that keeps its size when edited for its layout alone: said, the press goes on as a press on the node
      // an edge of a compartment, or a handle of one selected: a drag resizes it (compartments are
      // containers, resized by hand by dragging their edge); a bend point or a node there comes first
      var rz = !e.shiftKey && edgeAt(P);
      if (rz && h && h.p != null) rz = null;
      if (!rz && !e.shiftKey) {   // the border of a compartment not selected: a click there selects it, a drag moves the map
        var ez0 = edgeAt(P, true);
        if (ez0 && (!h || (h.p == null && h.e == null && h.n != null && nodes2[h.n].comp))) h = { n: ez0.c };
      }
      if (rz) {
        e.stopImmediatePropagation(); e.preventDefault();
        V.view.setPointerCapture(e.pointerId); V.view.focus({ preventScroll: true });
        shared.selN = [rz.c]; shared.selP = []; shared.selE = [];
        drag = { x: P[0], y: P[1], dx: 0, dy: 0, rs: { c: rz.c, s: rz.s, b0: boxOf(rz.c), u: rz.u || null, cx: e.clientX, cy: e.clientY } };
        mv = null; paint(); return;
      }
      // Shift on a node selected: a drag moves the selection by itself, out of what holds it and without what it holds
      // (regroup); a click with no move still takes it out of the selection, as Shift with a click does (release)
      // (in Layout only a member that holds nothing, not in a complex: what holds what never changes there; else a plain drag)
      var shiftOn = e.shiftKey && !!h && h.n != null && !h.glyph && shared.selN.indexOf(h.n) >= 0;
      var alone = shiftOn && (full() || shared.selN.every(function (i) { return !nodes2[i].kids.length && !inComplex(i); }));
      if (e.shiftKey && !shiftOn) {   // Shift with a drag from anywhere but the selection (inside a compartment or a complex too): an
        // area added to the selection; Shift with a click (no move) adds or takes out what is under it (release)
        e.stopImmediatePropagation(); e.preventDefault();
        V.view.setPointerCapture(e.pointerId); V.view.focus({ preventScroll: true });
        band = { x: P[0], y: P[1], x2: P[0], y2: P[1], h: h, add: true, cx: e.clientX, cy: e.clientY }; paint(); return;
      }
      // empty space or an item not selected: a drag moves the map (the viewer's, mouse, trackpad and finger alike), a
      // click is taken on release (selects, or on empty space clears)
      var tapped = function () {
        if (e.pointerType === 'mouse' && !V.grab) {   // Settings, Gestures, Drag selects an area ticked: a drag selects an area in place of the selection
          e.stopImmediatePropagation(); e.preventDefault();
          V.view.setPointerCapture(e.pointerId); V.view.focus({ preventScroll: true });
          band = { x: P[0], y: P[1], x2: P[0], y2: P[1], h: h, add: false, cx: e.clientX, cy: e.clientY }; paint(); return;
        }
        shared.tap = { h: h, shift: e.shiftKey, x: e.clientX, y: e.clientY }; V.view.focus({ preventScroll: true });
      };
      if (!alone && linkDown(e, P, h)) return;   // before nothing hit: a process's or gate's antennas start a line too
      if ((!h || (h.n != null && h.p == null && h.e == null && nodes2[h.n].comp)) && !e.shiftKey && ownGroup.some(function (o) { return o.press && o.press(P); })) h = groupAny() || h;   // over empty space or a compartment's inside   // a format's own object selected with the rest (a free text): the whole selection pressed
      if (!h) return tapped();   // an arc's sign picked: a drag from an entity or a process draws it (create.js; a press off a node only where the format's part says the line stands for its process)
      var gp = !e.shiftKey && groupPress(h);   // several things selected: a press on any part moves them all
      if (gp) h = gp;
      if (h.glyph) return tapped();   // a glyph is not dragged: a drag on it moves the map, a click selects its reaction
      var list = h.p != null ? shared.selP : h.e != null ? shared.selE : shared.selN, k = h.p != null ? h.p : h.e != null ? h.e : h.n, there = list.indexOf(k) >= 0;
      // a bend point of an arc selected is a part of that connector: dragged at once, as its ends, the arc staying
      // selected after (as yEd does for connectors: the whole connector selected, its
      // parts move with the next press); a molecule still needs its first click
      var keepE = null;
      if (!there && h.p != null && shared.selE.some(function (q) { return edges2[q].pts.indexOf(h.p) >= 0; })) {
        shared.part = { k: shared.selE.find(function (q) { return edges2[q].pts.indexOf(h.p) >= 0; }), p: h.p };
        keepE = shared.selE.slice(); shared.selN = []; shared.selE = []; shared.selP = [h.p]; list = shared.selP; there = true;
      }
      // a first click on a bend point of a line not selected selects the whole line, as a click anywhere on it (consistent:
      // a line selected first, its bend points then moved with the next press), with that point picked, so Delete takes
      // the point as the right-click there (Remove bend point) does; a bend point alone is selected only by an area or Shift with a click
      if (!there && h.p != null && !keepE) {
        var ak = edges2.findIndex(function (q) { return q.pts.indexOf(h.p) >= 0; });
        if (ak >= 0) { h = { e: ak, bp: h.p }; return tapped(); }   // taken on release as a click on the line; a drag moves the map
      }
      // the first click selects, a drag moves only what is selected already (as yEd: the first click
      // selects an item, the second drags it)
      if (!there) return tapped();
      if (h.e != null && !h.grp && bendLocked(edges2[h.e].id)) return tapped();   // a line held by a part (a circle's): no bend made or moved by a drag, a click only
      e.stopImmediatePropagation(); e.preventDefault();
      V.view.setPointerCapture(e.pointerId); V.view.focus({ preventScroll: true });
      drag = { x: P[0], y: P[1], dx: 0, dy: 0, p: h.p != null && shared.selP.indexOf(h.p) >= 0 ? h.p : null, guides: [],
               n: h.n != null && shared.selN.indexOf(h.n) >= 0 ? h.n : null, e: h.e != null && shared.selE.indexOf(h.e) >= 0 ? h.e : null, keepE: keepE,
               sx0: e.clientX, sy0: e.clientY, alone: alone, away: { x0: 0, x1: 0, y0: 0, y1: 0 }, own: !!h.own };
      // an arc grabbed anywhere and dragged makes a new bend point there (as yEd); a click selects it
      if (h.e != null && !e.shiftKey && !h.grp) drag.grab = { k: h.e, P: P, sx: e.clientX, sy: e.clientY };
      mv = moving(alone);
      paint();
    }, true);
    }
    // guides for a bend point (as yEd's for an L-shaped bend): the
    // bend pressed snaps when one of its two segments is nearly level or upright, and a segment so lined up is drawn
    // as a thick grey line while the drag runs (both for an L)
    function ports(k, pp) {   // the arc's points with its ends at the ports (node centre and offset), as yEd lines them up;
      // a node the drag poses (a terminal held on its border) at its posed box (bx) and ports, where the drop puts them
      var e = edges2[k], mine = pp && pp.to && pp.k === k, ns = mine && !pp.end && pp.n2 != null ? pp.n2 : e.s, nt = mine && pp.end && pp.n2 != null ? pp.n2 : e.t, pa = e.path, o = function (a) {
        if (mine && (pp.end ? 't' : 's') === a[0]) return pp.to[a[1] === 'x' ? 0 : 1];
        return pa ? parseFloat(pa.getAttribute(a)) || 0 : 0;
      };
      var S = bx(ns), T = bx(nt), so = posePort(ns, [o('sx'), o('sy')], k), to = posePort(nt, [o('tx'), o('ty')], k);
      return [[S[0] + S[2] / 2 + so[0], S[1] + S[3] / 2 + so[1]]].concat(e.pts.map(pt), [[T[0] + T[2] / 2 + to[0], T[1] + T[3] / 2 + to[1]]]);
    }
    function snap(d) {
      d.guides = [];
      var k = -1, j = -1;
      edges2.forEach(function (e, i) { var at2 = e.pts.indexOf(d.p); if (at2 >= 0) { k = i; j = at2 + 1; } });
      if (k < 0 || edges2[k].s == null || edges2[k].t == null) return;
      mv.dx = d.dx; mv.dy = d.dy;
      var all = ports(k), B = all[j], nb = [beyond(k, j - 1, all), beyond(k, j + 1, all)].filter(function (q) {
        return !(q[1] != null && mv.p.has(q[1]));   // a neighbouring bend moving with it is no guide
      }).map(function (q) { return q[0]; });
      var T = 6 / V.z, cx = null, cy = null;
      nb.forEach(function (q) {
        if (Math.abs(q[0] - B[0]) <= T && (cx == null || Math.abs(q[0] - B[0]) < Math.abs(cx))) cx = q[0] - B[0];
        if (Math.abs(q[1] - B[1]) <= T && (cy == null || Math.abs(q[1] - B[1]) < Math.abs(cy))) cy = q[1] - B[1];
      });
      // a line meeting a CellDesigner glyph on the segment that moves: the bend snaps where that line turns level or
      // upright too
      glyphArcs(d.p).forEach(function (o) {
        [0, 1].forEach(function (cm) { [0, 1].forEach(function (a) {
          var c = joinSolve(o, d.p, B, a, cm);
          if (c == null || Math.abs(c) > T) return;
          if (a === 0 && (cx == null || Math.abs(c) < Math.abs(cx))) cx = c;
          if (a === 1 && (cy == null || Math.abs(c) < Math.abs(cy))) cy = c;
        }); });
      });
      if (cx != null) d.dx += cx;
      if (cy != null) d.dy += cy;
      d.gx = cx != null; d.gy = cy != null;
      var C = [B[0] + (cx || 0), B[1] + (cy || 0)];
      nb.forEach(function (q) { if (Math.abs(q[0] - C[0]) < 0.01 || Math.abs(q[1] - C[1]) < 0.01) d.guides.push([C, q]); });
      d.guides = d.guides.concat(joinGuides(d.p, C));
    }
    // a new bend point (as yEd: a line grabbed at any point and dragged): put on the arc's
    // segment nearest the press, written into the text as yEd writes a y:Point (a y:Path closed in itself opened), the
    // rest byte for byte; undo takes it away. Returns { p (its index in points), at (where it is), k (the arc, + 1) }
    function bend(k, P) {
      var e = edges2[k], pts = line(k);
      if (!pts || !e.path) return null;
      var j = 1, dmin = Infinity;
      for (var i = 1; i < pts.length; i++) { var d0 = near(P, pts[i - 1], pts[i]); if (d0 < dmin) { dmin = d0; j = i; } }
      var a = pts[j - 1], b = pts[j], dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
      var t = L ? Math.max(0, Math.min(1, ((P[0] - a[0]) * dx + (P[1] - a[1]) * dy) / L)) : 0;
      var Q = [Math.round((a[0] + dx * t) * 1000) / 1000, Math.round((a[1] + dy * t) * 1000) / 1000];
      var at = j - 1, first = function () { return Array.prototype.indexOf.call(doc.getElementsByTagNameNS(Y, 'Path'), e.path); };   // the path's index, only for a line's first bend
      var t2 = GE.bend(shared.text, at < e.pts.length ? { before: e.pts[at] } : e.pts.length ? { after: e.pts[e.pts.length - 1] } : { path: first() }, Q[0], Q[1]);
      if (t2 == null) return null;
      remember(false); setText(t2);
      parse();
      return { p: edges2[k].pts[at], at: Q, k: k + 1 };
    }
    // a bend point taken away (CellDesigner's own model: bend points are put and removed by hand,
    // CellDesigner's right click Remove Anchor Point; yEd: Delete): its y:Point out of the text, one undo step.
    // On a CellDesigner map the glyph then sits midway on the segment it is on, as CellDesigner puts it
    function unbend(list, selE) {   // selE: the lines kept selected after (a bend point picked on a line selected alone)
      var t = GE.unbend(shared.text, twinsOf(list));
      if (t === shared.text) return false;
      keyGuides = null;
      return commit(t, { name: 'bend point removed', sel: [], selE: selE });
    }
    var rclick;
    function __run37() {   // run at start, in order (__start)
    rclick = null;
    }   // where the last right click was, for the menu's Remove bend point
    // the drawing of the file as it is now, when the renderer has drawn it (not before the first move: the picture is then still the one editing started on)
    // the drawing kept on leaving edit, when it is of this very text (the editor left before the save's answer): the list's
    // picture takes it, the picture on screen already, so view mode does not change pictures (a picture drawn again from
    // the file came in at the place of the drawing before, the map moved by the canvas fit's shift)
    function keptDrawn(id, text) { var k = V.kept, w = k && k.id === id && k.text === text && k.svg && k.svg.match(/ width="([\d.]+)" height="([\d.]+)"/); return w ? { svg: k.svg, width: parseFloat(w[1]), height: parseFloat(w[2]) } : null; }   // the size from the drawing itself (a redraw after leaving updates the svg alone)
    function drawnNow() {   // the editor's drawing of the map as it is now, as drawText gives one (the list's picture of a private map after a save), else null
      var s = viewSvg(nowSvg(), shared.text), w = s && s.match(/ width="([\d.]+)" height="([\d.]+)"/);
      return w ? { svg: s, width: parseFloat(w[1]), height: parseFloat(w[2]) } : null;
    }
    function viewSvg(svg, t) { return svg && viewGraphml(t) || svg; }   // a drawing of the editor's as view mode draws it (drawing.js viewGraphml)
    // the last drawing kept for view mode (a reload, the browser's copy) as view mode draws its text: an Activity Flow map's
    // activities in SBGN's look whichever palette tab drew it; the SBGN AF view's own drawing is never kept as it is
    function keptPic() { return lastFor[3] ? viewGraphml(lastFor[0]) : viewSvg(lastSvg, lastFor[0]); }
    function nowSvg() { return lastFor && !lastFor[3] && lastFor[0] === shared.text && lastFor[1] === shared.F.beside() ? lastSvg : null; }
    // while a redraw runs, the last drawing of this map (one move behind for a moment) in place of the site's picture
    function shownSvg() { return nowSvg() || (lastFor && !lastFor[3] && site && lastFor[2] === site.id ? lastSvg : null); }
    // the map being edited as it is now, for the viewer's menu (the download is what is on the screen;
    // else Download CellDesigner XML gives the site's file without the moves just made)
    function __run38() {   // run at start, in order (__start)
    window.m2EditNow = function () { return on && site && site.id && shared.text ? { id: site.id, text: src(), ed: srcEd(), svg: shownSvg(), file: name } : null; };   // ed: the file as the editor holds it (turned processes turned), for the tests
    window.m2EditSnapAt = function (id, dx, dy) {   // the guides a drag of node id by dx, dy (map units) snaps to, by kind, without moving it (tests/mirror-guides.js, tools/measure/guide-firing.js)
      var i = nodes2.findIndex(function (n) { return n.id === id; });
      if (!on || i < 0 || drag) return null;
      var s0 = shared.selN, m0 = mv, d = { n: i, dx: dx, dy: dy };
      shared.selN = [i]; mv = moving();
      try { snapNode(d); } finally { shared.selN = s0; mv = m0; snapMemo = null; }
      var kind = function (q) { return q.arc != null ? 'arc' : q.c ? 'centre' : q.s ? 'side' : q.mid || q.rep ? 'gap' : q.mir ? 'mirror' + q.mir.side : q.ofs ? 'next' : '?'; };
      return { dx: d.dx, dy: d.dy, marks: d.marks.length, x: (d.wx || []).map(kind), y: (d.wy || []).map(kind).concat(d.slant ? d.slant.map(function (q) { return q.axis ? 'axis-turned' : 'mirror-turned'; }) : []), turned: d.slant || null };
    };
    window.m2EditSel = function () { return shared.selN.map(function (i) { return nodes2[i] && nodes2[i].id; }).sort(); };   // the nodes selected, by id, read by the tests (tests/clip-select.js)
    window.m2EditSelE = function () { return shared.selE.map(function (k) { return edges2[k] && edges2[k].id; }).sort(); };   // the lines selected, by id (tests/limits-line.js)
    window.m2EditTurn = function () {   // the right-click menu's Turn process over a process or logic gate
      if (!on || V.current !== map || !rclick || !window.yrender || onOwnMenu()) return null;
      var h = hit(rclick);
      if (!h || h.n == null || !nodes2[h.n].hub || (shared.F.turns && !shared.F.turns())) return null;   // a format that cannot keep a turn (F.turns): neither Turn process nor Put on line
      var i = h.n, gate = nodes2[i].shape.kind === 'Operator', id = nodes2[i].id, SE = window.sbgn_edit;
      if (railed.some(function (f) { return f(id); })) return null;   // a circle's member: the circle sets its direction (a quarter turn took its lines off the circle until the next change laid them back)
      // a process on its line: Take off line in place of Turn process, offered with Process on its line unticked too, so it can be undone
      if (!gate && beadIds().indexOf(id) >= 0) return { label: 'Take off line', go: function () { commit(SE.beadOff(shared.text, id, beadOpt()), { name: 'take off line', sel: [id] }); } };
      var r = { label: gate ? 'Turn logic gate' : 'Turn process', go: function () { turn(i); } };
      // Put on line (experimental, unless the map's limits say no): a process with one line in and one out, else one of each among the lines selected
      if (!gate && !noteSays('bead').refuse && shared.F.beads && shared.F.beads() && SE && SE.beadPair) {   // not under Strict SBGN (the table of pairs)
        var es = shared.selE.map(function (k) { return edges2[k].id; }), io = beadIoOpt(), pr = SE.beadPair(shared.text, id, es, io);
        if (!pr && !SE.beadCan(shared.text, id, io)) return r;   // no line in and out to put it on: not offered (an association, a dissociation, a process with one side only)
        r.bead = { label: 'Put on line (experimental)', why: pr ? '' : 'Select one line in and one out', go: function () { if (pr) commit(SE.beadOn(shared.text, id, pr.kin, pr.kout, beadOpt()), { name: 'put on line', sel: [id], selE: es }); } };
      }
      return r;
    };
    // Make main (CellDesigner's main reactant or product is often an accident of the conversion): the
    // right-click menu on an added reactant's or product's line of a CellDesigner reaction (or a bend point of it) swaps
    // it with the main one, cd_edit.makeMain on the GraphML (the network stays: layout editing too); place() writes the
    // participants and CellDesigner's process square goes to the middle of the new main line. One undo step.
    window.m2EditMain = function () {
      if (!on || V.current !== map || !rclick || !shared.F.mainLines || !window.cd_edit || onOwnMenu()) return null;
      var h = hit(rclick), k = h && h.e != null && !h.glyph ? h.e : h && h.p != null ? edges2.findIndex(function (e) { return e.pts.indexOf(h.p) >= 0; }) : -1;
      if (k < 0 || !/\|[rp]\d+$/.test(edges2[k].id)) return null;
      var t2 = window.cd_edit.makeMain(shared.text, edges2[k].id);
      if (!t2) return null;
      return { label: /\|r\d+$/.test(edges2[k].id) ? 'Make main reactant' : 'Make main product', go: function () {
        keyGuides = null; commit(t2, { name: 'make main', ids: [edges2[k].id], sel: [] });
      } };
    };
    }
    // a part's own menu under the right click (a state variable or unit of information, a circle or its own line, a
    // CellDesigner background or free text): the line, bend point or process behind it offers nothing there
    function onOwnMenu() { return ownMenus.some(function (f) { return f(rclick); }); }
    function __run39() {   // run at start, in order (__start)
    window.m2EditBend = function () {
      if (!on || V.current !== map || !rclick || onOwnMenu()) return null;
      var h = hit(rclick);
      if (!h || h.p == null) return null;
      var pi = h.p;
      return function () { unbend([pi]); };
    };
    }
    function emptyClick() {   // the right click on empty map space (inside a compartment counts as empty, inside a complex not: the complex's own items there) of the map being edited
      if (!on || V.current !== map || !shared.text || !rclick) return false;
      if (ownMenus.some(function (f) { return f(rclick); })) return false;   // a state variable standing out of its node: its own menu, not the map's
      var h = hit(rclick);
      return !h || (h.n != null && asSpace(h.n));
    }
    function asSpace(i) { return nodes2[i].kids.length > 0 && nodes2[i].shape.kind !== 'Complex'; }   // a holder clicked inside that is not a complex (a compartment with contents): empty map space to the menus
    // every bend point of the map taken away at once (maps from another editor can be so messy that
    // removing them all and rerouting by hand is quicker than one by one): the right-click menu's Remove all bend points,
    // on empty map space while editing (a right click on a bend point means that bend point; inside a
    // compartment counts as empty); one undo step
    var ownMenus, ownCursors;
    function __run40() {   // run at start, in order (__start)
    window.m2EditOnObject = function () { return !!(on && V.current === map && shared.text && rclick) && !emptyClick(); };   // the right click on an item (a node, a line, inside a complex), so its menu holds that item's items only
    window.m2EditAllBends = function () {
      if (!points.length || !emptyClick()) return null;
      var held = lockedPts(), all = points.map(function (p, i) { return i; }).filter(function (i) { return !held.has(i); });   // a circle's own lines keep the circle's points
      if (!all.length) return null;
      return function () { unbend(all); };
    };
    // the whole map's tools of the Edit window in the right-click menu too, on empty map space:
    // Snap map to grid, Repack all complexes (every complex, whatever is selected), and the
    // Show grid and Snap to grid switches, a check beside a switch that is on; each the same code as its button
    // and Repack complex, in the object's menu of a complex (a right click inside it) or of a member, above Select all of
    // this kind: the outermost complex round it (outerComplex), alone; above it Name by members for the innermost
    // complex there (create.js)
    ownMenus = []; ownCursors = [];
    }   // a format's part: functions telling a point that has its own right-click menu (a state variable), where no complex item is offered
    function complexHere(member) {   // the innermost complex round the right click, or null; member: asked by the object's menu, so not on empty space
      if (!on || V.current !== map || !shared.text || !rclick || (member && (emptyClick() || ownMenus.some(function (f) { return f(rclick); })))) return null;
      var h = hit(rclick), c = h && h.n != null ? h.n : null;
      while (c != null && nodes2[c].shape.kind !== 'Complex') c = nodes2[c].up;
      return c;
    }
    var GAP_OUT, CLOSE;
    function __run41() {   // run at start, in order (__start)
    window.m2EditPackHere = function (member) {
      var c = complexHere(member);
      if (c != null) c = outerComplex(c);
      if (c == null) return null;
      var id = nodes2[c].id;
      return function () { pack([id]); };
    };
    window.m2EditMapItems = function () {
      if (!emptyClick()) return null;
      var tick = function (v) { return v ? '<span class="m2-cx-key" aria-hidden="true">\u2713</span>' : ''; };
      return [['Snap map to grid', snapMap], ['Repack all complexes', function () { pack([]); }],
        ['Show grid', gridShow, tick(gridSet.shown), gridSet.shown], ['Snap to grid', gridSnap, tick(gridSet.snap), gridSet.snap]].concat(shared.F.mapItems && shared.F.mapItems() || [], [annotateItem(propFmt(), null, warn)].filter(Boolean));   // and the format's own (CellDesigner: background pictures), then Annotate on the whole map
    };
    // a bend point put where the right click was on a line (as
    // CellDesigner's right click Add Anchor Point): the same new point a drag on the line makes, left
    // in place, the line selected so its points show and the new one is dragged with the next press; one undo step.
    // Not on the process glyph (no bend point there: it sits midway on its segment)
    window.m2EditAddBend = function () {
      if (!on || V.current !== map || !rclick || onOwnMenu()) return null;
      var h = hit(rclick), P = rclick;
      if (!h || h.e == null || h.glyph) return null;
      var k = h.e;
      if (bendLocked(edges2[k].id)) return null;   // a line held by a part (a circle's): its points are the part's, a bend point put there is laid back at once
      if (shared.F.bendOn && !shared.F.bendOn(k, P)) return null;   // the format's own rule (CellDesigner read with its holds)
      return function () {
        var nb = bend(k, P);
        if (!nb) return;
        shared.selN = []; shared.selP = []; shared.selE = [k]; keyGuides = null; shared.dirty = true;
        render(); paint(); changed();
      };
    };
    // guides for nodes, as yEd's snap lines: the node pressed (the
    // selection moving with it) snaps when (1) one of its own arcs' segments becomes level or upright, (2) its centre lines
    // up with another node's, (3) a side with the same side of another node (opposite sides only when the two are close),
    // (4) it sits midway between two nodes, or its gap to a neighbour repeats a gap between two nodes in sight, (5) it is
    // dragged nearly straight across or down (only x or only y changes).
    // Each axis on its own; 6 px on screen; the smallest correction wins, near ties (1 px) by that order; every reason
    // that holds is shown: thick grey for an arc, a thin line for centres and sides, marks for equal gaps. Ctrl or Alt held,
    // no snapping (yEd: Ctrl). Not handled: the set node to node and node to arc distances (no default in yEd's manual).
    GAP_OUT = 12;   // equal gap marks this far beside the nodes (map units)
    CLOSE = 40;
    }   // opposite sides snap only within this gap (map units), and lines reach this far past the nodes
    // ---- mirror guides (book/mirror-guides.md): a node joined to a process snaps to the mirrored place of another
    // partner of the same process, in the process's own frame (its main axis through its ports, the cross axis square to
    // it through its centre; on a circle the cross axis is the radial line, circles.js radial). Each direction on its own:
    // as far along the main axis on the other side (input opposite output), as far from the main axis on the other side
    // (two inputs above and below the line). The partners of the process only, never another process's axis.
    function isProcN(j) { var n = nodes2[j]; return !!n && ((!!n.hub && n.shape.kind !== 'Operator') || (!!shared.F.square && shared.F.square(n.id) != null)); }
    function centreN(j) { var b = boxOf(j); return [b[0] + b[2] / 2, b[1] + b[3] / 2]; }
    function partnersOf(j) {   // the nodes joined to process j by a line, neither processes, gates nor compartments
      var out = [];
      edges2.forEach(function (e) {
        var m = e.s === j ? e.t : e.t === j ? e.s : null;
        if (m != null && m !== j && out.indexOf(m) < 0 && !nodes2[m].hub && !isProcN(m) && !nodes2[m].comp) out.push(m);
      });
      return out;
    }
    var snapMemo;   // per move, set by snapNode: the circle members found and the part of the map in sight
    var snapSeen;   // per drag, set by snapNode: the boxes in sight of the nodes that stay
    function onCircleN(j) {   // a circle's member: circles.js gives its guides
      if (snapMemo && j in snapMemo.circ) return snapMemo.circ[j];
      var on = railed.some(function (f) { return f(nodes2[j].id); });
      if (snapMemo) snapMemo.circ[j] = on;
      return on;
    }
    function procsOf(i) {   // the processes node i is joined to by a line, staying where they are while it is dragged
      var out = [];
      edges2.forEach(function (e) {
        var j = e.s === i ? e.t : e.t === i ? e.s : null;
        if (j == null || j === i || out.indexOf(j) >= 0 || !isProcN(j) || mv.n.has(j) || (shared.poseNow && shared.poseNow[j])) return;   // posed on its line during the drag: its frame not settled
        var q = !nodes2[j].hub && shared.procs.find(function (r) { return r.g === j; });
        if (q && (edges2[q.a].s === i || edges2[q.b].t === i || mv.n.has(edges2[q.a].s) || mv.n.has(edges2[q.b].t))) return;   // a glyph midway on its reaction's main line (CellDesigner) moves with its main reactant and product
        out.push(j);
      });
      return out;
    }
    function procAxis(j) {   // the unit vector of process j's main axis, port one to port two (a glyph midway on its line: that line's way there), or null
      var u = null;
      if (nodes2[j].hub) { var P = window.yrender && hubPorts()[nodes2[j].id]; if (P) u = [P[1][0] - P[0][0], P[1][1] - P[0][1]]; }
      else {
        var q = shared.procs.find(function (r) { return r.g === j; });
        if (q && edges2[q.a].s != null && edges2[q.b].t != null) { var A = ports(q.a), Z = ports(q.b); u = [Z[1][0] - A[A.length - 2][0], Z[1][1] - A[A.length - 2][1]]; }
      }
      var L = u ? Math.hypot(u[0], u[1]) : 0;
      return L > 0.5 ? [u[0] / L, u[1] / L] : null;
    }
    function procFrame(j, u) { u = u || procAxis(j); return u ? { O: centreN(j), u: u, n: [-u[1], u[0]] } : null; }
    function levelFrame(F) { return Math.abs(F.u[0]) > 0.999 || Math.abs(F.u[1]) > 0.999; }
    // the lines through the mirrored places of process j's partners (node i dragged, frame F): { R the mirrored place, dir
    // the line's way, ax 'a' (a place along the main axis) or 'b' (a distance from it), side 1 mirrored across the cross
    // axis, 2 across the main axis, c and m the partner's centre and index }; all: also the partner's own place along and off the axis (in a
    // level or upright frame the centre lines give those already); skip: partners left out
    function mirrorLines(i, j, F, all, skip) {
      var out = [];
      partnersOf(j).forEach(function (m) {
        if (m === i || mv.n.has(m) || (skip && skip(m)) || !inSight(m)) return;
        var c = centreN(m), v = [c[0] - F.O[0], c[1] - F.O[1]], a = v[0] * F.u[0] + v[1] * F.u[1], b = v[0] * F.n[0] + v[1] * F.n[1];
        var at = function (a2, b2) { return [F.O[0] + a2 * F.u[0] + b2 * F.n[0], F.O[1] + a2 * F.u[1] + b2 * F.n[1]]; };
        if (Math.abs(a) >= 1) { var R1 = at(-a, b); out.push({ R: R1, dir: F.n, ax: 'a', side: 1, c: c, m: m }); if (all) out.push({ R: R1, dir: F.u, ax: 'b', side: 1, c: c, m: m }); }
        if (Math.abs(b) >= 1) { var R2 = at(a, -b); out.push({ R: R2, dir: F.u, ax: 'b', side: 2, c: c, m: m }); if (all) out.push({ R: R2, dir: F.n, ax: 'a', side: 2, c: c, m: m }); }
      });
      return out;
    }
    function inSight(j) {   // node j at least partly on screen
      var o = boxOf(j), v0, v1;
      if (snapMemo) { v0 = snapMemo.v0; v1 = snapMemo.v1; }
      else { var r = V.view.getBoundingClientRect(); v0 = [-V.tx / V.z + x0, -V.ty / V.z + y0]; v1 = [(r.width / V.pz() - V.tx) / V.z + x0, (r.height / V.pz() - V.ty) / V.z + y0]; }
      return !(o[0] > v1[0] || o[1] > v1[1] || o[0] + o[2] < v0[0] || o[1] + o[3] < v0[1]);
    }
    function lineOff(q, p) { return Math.abs((p[0] - q.R[0]) * q.dir[1] - (p[1] - q.R[1]) * q.dir[0]); }
    function onLine(q, p) { var t = (p[0] - q.R[0]) * q.dir[0] + (p[1] - q.R[1]) * q.dir[1]; return [q.R[0] + q.dir[0] * t, q.R[1] + q.dir[1] * t]; }
    function meet(q, r) {   // where lines q and r cross, null when nearly parallel
      var den = q.dir[0] * r.dir[1] - q.dir[1] * r.dir[0];
      if (Math.abs(den) < 0.05) return null;
      var t = ((r.R[0] - q.R[0]) * r.dir[1] - (r.R[1] - q.R[1]) * r.dir[0]) / den;
      return [q.R[0] + q.dir[0] * t, q.R[1] + q.dir[1] * t];
    }
    // the place on the mirror lines for a node whose centre the pointer has at raw: a line of each direction within T, their
    // crossing; else the nearest line, where it crosses one of more (a level or upright guide holding) within T, else the point on it nearest raw. { at, used: the mirror lines, w2: the line of more crossed } or null
    function mirrorPick(raw, lines, T, more) {
      var best = {};
      lines.forEach(function (q) {
        var o = lineOff(q, raw), b = best[q.ax];
        if (o <= T && (!b || o < b.o - 0.01 || (Math.abs(o - b.o) <= 0.01 && q.side < b.q.side))) best[q.ax] = { q: q, o: o };   // across the cross axis first
      });
      var A = best.a && best.a.q, Z = best.b && best.b.q;
      if (A && Z) { var X = meet(A, Z); if (X && Math.hypot(X[0] - raw[0], X[1] - raw[1]) <= 2 * T) return { at: X, used: [A, Z] }; }
      var L = A && Z ? (best.a.o <= best.b.o ? A : Z) : A || Z;
      if (!L) return null;
      var at = onLine(L, raw), w2 = null;
      (more || []).some(function (r) { var X2 = meet(L, r); if (X2 && Math.hypot(X2[0] - at[0], X2[1] - at[1]) <= T) { at = X2; w2 = r; return true; } return false; });
      return { at: at, used: [L], w2: w2 };
    }
    function mirrorShow(d, used, at) {   // each mirror line used drawn from before its mirrored place to past the node, a cross at the partner and at its mirrored place
      var E = CLOSE / 2;
      used.forEach(function (q) {
        var t = (at[0] - q.R[0]) * q.dir[0] + (at[1] - q.R[1]) * q.dir[1], s = t >= 0 ? 1 : -1;
        d.lines.push([[q.R[0] - s * E * q.dir[0], q.R[1] - s * E * q.dir[1]], [q.R[0] + (t + s * E) * q.dir[0], q.R[1] + (t + s * E) * q.dir[1]]]);
        d.crosses.push(q.c);
        if (!q.axis) d.crosses.push(q.R);   // the cross axis: one cross, at the process's centre
      });
    }
    // ---- the same place as in the next reaction (book/mirror-guides.md, C): processes joined through a shared molecule,
    // their main axes level or upright on one line (as glycolysis drawn top to bottom), are a line of reactions. A side
    // participant of one (off the line, joined to no other process of it) snaps to the place along the line that a side
    // participant of the nearest process on each side with one has from that process. Its distance from the line is
    // then the centre line with that participant, already a guide.
    function lineOfReactions(j, F) {   // the processes on process j's line: [{ j, a: its place along j's main axis, F: its frame }]
      var out = [{ j: j, a: 0, F: F }], todo = [j], seen = {};
      seen[j] = 1;
      while (todo.length) {
        partnersOf(todo.pop()).forEach(function (m) {
          edges2.forEach(function (e) {
            var k = e.s === m ? e.t : e.t === m ? e.s : null;
            if (k == null || seen[k]) return;
            seen[k] = 1;   // each process tried once
            if (!isProcN(k) || onCircleN(k)) return;
            var u = procAxis(k);
            if (!u || Math.abs(u[0] * F.u[0] + u[1] * F.u[1]) < 0.999) return;
            var v = [centreN(k)[0] - F.O[0], centreN(k)[1] - F.O[1]];
            if (Math.abs(v[0] * F.n[0] + v[1] * F.n[1]) > 2) return;   // its main axis on the same line, within 2 units
            out.push({ j: k, a: v[0] * F.u[0] + v[1] * F.u[1], F: procFrame(k, u) }); todo.push(k);
          });
        });
      }
      return out;
    }
    function nextPlaces(i) {   // C's places for node i: { ax, to: its centre on that axis, O: its process's centre, Q: the other process's, s and sb: that participant's centre and box }
      var out = [];
      procsOf(i).forEach(function (j) {
        var F = procFrame(j);
        if (!F || !levelFrame(F) || onCircleN(j)) return;
        var line = lineOfReactions(j, F);
        if (line.length < 2) return;
        var cnt = {};
        line.forEach(function (o) { partnersOf(o.j).forEach(function (m) { cnt[m] = (cnt[m] || 0) + 1; }); });
        if (cnt[i] > 1) return;   // the node is on the line itself
        var sides = function (o) {
          return partnersOf(o.j).filter(function (m) {
            if (m === i || cnt[m] > 1 || mv.n.has(m) || !inSight(m)) return false;
            var v = [centreN(m)[0] - o.F.O[0], centreN(m)[1] - o.F.O[1]];
            return Math.abs(v[0] * o.F.n[0] + v[1] * o.F.n[1]) >= 1;   // off the line
          });
        };
        var ax = Math.abs(F.u[0]) > 0.5 ? 'x' : 'y', h = ax === 'x' ? 0 : 1;
        [-1, 1].forEach(function (sd) {
          var near = line.filter(function (o) { return o.a * sd > 0 && sides(o).length; }).sort(function (p, q) { return Math.abs(p.a) - Math.abs(q.a); })[0];
          if (near) sides(near).forEach(function (m) {
            var c = centreN(m), a = c[h] - near.F.O[h];   // the plain offset: the two processes' port order may differ
            if (Math.abs(a) < 1) return;   // beside its process: the centre line with the process already
            out.push({ ax: ax, to: F.O[h] + a, O: F.O, Q: near.F.O, s: c, sb: boxOf(m) });
          });
        });
      });
      return out;
    }
    function offMark(d, O, c, b, ax) {   // an equal gap's mark from a process's centre O to a participant's centre c along ax, beside the participant (box b)
      var h = ax === 'x' ? 0 : 1, w = 1 - h, sd = c[w] >= O[w] ? 1 : -1, at = sd > 0 ? b[w] + b[w + 2] + GAP_OUT : b[w] - GAP_OUT;
      var pt2 = function (al, ac) { return h === 0 ? [al, ac] : [ac, al]; };
      if (Math.abs(c[h] - O[h]) < 1) return;
      d.marks.push([pt2(O[h], at), pt2(c[h], at)]);
      d.ext.push([pt2(O[h], O[w]), pt2(O[h], at + 4 * sd)], [pt2(c[h], sd > 0 ? b[w] + b[w + 2] : b[w]), pt2(c[h], at + 4 * sd)]);
    }
    function frameMark(d, O, al, ac, c, b) {   // offMark in a frame turned at any angle: from O to c along al, beside the participant (box b) along ac
      var v = [c[0] - O[0], c[1] - O[1]], t = v[0] * al[0] + v[1] * al[1], w = v[0] * ac[0] + v[1] * ac[1];
      if (Math.abs(t) < 1) return;
      var sd = w >= 0 ? 1 : -1, half = Math.abs(ac[0]) * b[2] / 2 + Math.abs(ac[1]) * b[3] / 2, at = w + sd * (half + GAP_OUT);
      var P = function (a1, a2) { return [O[0] + a1 * al[0] + a2 * ac[0], O[1] + a1 * al[1] + a2 * ac[1]]; };
      d.marks.push([P(0, at), P(t, at)]);
      d.ext.push([O, P(0, at + 4 * sd)], [P(t, w + sd * half), P(t, at + 4 * sd)]);
    }
    // a mirror held on a turned process or a process on a circle (q.F its frame): the two equal distances from the
    // process's centre, to the partner and to the node (its box nb at the place reached), along the axis the mirror line
    // crosses, marked as the equal gaps; the line's own place, inside the node at the full mirror, shows nothing there
    function mirrorMarks(d, used, at, nb) {
      d.marks = d.marks || []; d.ext = d.ext || [];
      used.forEach(function (q) {
        var F = q.F;
        if (!F || q.axis) return;
        var al = Math.abs(q.dir[0] * F.n[0] + q.dir[1] * F.n[1]) > 0.5 ? F.u : F.n, ac = al === F.u ? F.n : F.u;   // a line along one axis holds the place along the other
        frameMark(d, F.O, al, ac, q.c, boxOf(q.m));
        frameMark(d, F.O, al, ac, at, nb);
      });
    }
    function snapNode(d) {
      d.guides = []; d.lines = []; d.marks = []; d.ext = []; d.crosses = [];
      var T = 6 / V.z, b0 = boxOf(d.n), cand = { x: [], y: [] }, moved = mv.n;
      var r = V.view.getBoundingClientRect(), v0 = [-V.tx / V.z + x0, -V.ty / V.z + y0], v1 = [(r.width / V.pz() - V.tx) / V.z + x0, (r.height / V.pz() - V.ty) / V.z + y0];
      // the boxes in sight of the nodes that stay, read once for the drag: nothing is written before the drop, and the
      // same text, move, node and view give the same list (the whole map read at every move before)
      var S = snapSeen;
      if (!S || S.t !== shared.text || S.mv !== mv || S.size !== moved.size || S.n !== d.n || S.nodes !== nodes2 || S.v0[0] !== v0[0] || S.v0[1] !== v0[1] || S.v1[0] !== v1[0] || S.v1[1] !== v1[1]) {
        var up = new Set(), seenBoxes = [];
        nodes2.forEach(function (n, i) { if (n.inside.indexOf(d.n) >= 0) up.add(i); });   // its own compartments: no guide
        nodes2.forEach(function (n, i) {
          if (moved.has(i) || up.has(i)) return;
          var o = boxOf(i);
          if (o[0] > v1[0] || o[1] > v1[1] || o[0] + o[2] < v0[0] || o[1] + o[3] < v0[1]) return;   // only what is in sight
          seenBoxes.push(o);
        });
        S = snapSeen = { t: shared.text, mv: mv, size: moved.size, n: d.n, nodes: nodes2, v0: v0, v1: v1, boxes: seenBoxes };
      }
      snapMemo = { circ: {}, v0: v0, v1: v1 }; d.slant = null;
      var B = [b0[0] + d.dx, b0[1] + d.dy, b0[2], b0[3]];
      function add(ax, cur, to, rank, why) { var c = to - cur; if (Math.abs(c) <= T) cand[ax].push({ c: c, rank: rank, why: why }); }
      mv.dx = d.dx; mv.dy = d.dy;
      edges2.forEach(function (e, k) {   // (1) the node's own arcs: the segment at the moved end level or upright
        if (e.s == null || e.t == null || moved.has(e.s) === moved.has(e.t)) return;
        var P = ports(k), a = moved.has(e.s), i = a ? 0 : P.length - 1, j = a ? 1 : P.length - 2;
        var pi = a ? e.pts[0] : e.pts[e.pts.length - 1];
        if (pi != null && mv.p.has(pi)) return;
        add('x', P[i][0], P[j][0], 1, { arc: k, end: i, to: j }); add('y', P[i][1], P[j][1], 1, { arc: k, end: i, to: j });
      });
      var cx = B[0] + B[2] / 2, cy = B[1] + B[3] / 2;
      var others = [];
      S.boxes.forEach(function (o0) {
        var o = o0.slice();
        others.push(o);
        add('x', cx, o[0] + o[2] / 2, 2, { c: o, ax: 'x' }); add('y', cy, o[1] + o[3] / 2, 2, { c: o, ax: 'y' });
        add('x', B[0], o[0], 3, { s: o, at: 0 }); add('x', B[0] + B[2], o[0] + o[2], 3, { s: o, at: 1 });
        add('y', B[1], o[1], 3, { s: o, at: 0 }); add('y', B[1] + B[3], o[1] + o[3], 3, { s: o, at: 1 });
        var gx = Math.max(o[0] - B[0] - B[2], B[0] - o[0] - o[2]), gy = Math.max(o[1] - B[1] - B[3], B[1] - o[1] - o[3]);
        if (gx <= CLOSE) { add('y', B[1], o[1] + o[3], 3, { s: o, at: 1 }); add('y', B[1] + B[3], o[1], 3, { s: o, at: 0 }); }
        if (gy <= CLOSE) { add('x', B[0], o[0] + o[2], 3, { s: o, at: 1 }); add('x', B[0] + B[2], o[0], 3, { s: o, at: 0 }); }
      });
      // (4) equal gaps, as yEd's: midway between the nearest node on each side (a process glyph too,
      // as yEd), or the gap to a node on one side the same as that node's gap to one beyond it, as a chain. A node
      // counts on a side when it is wholly on that side and can be seen from the other past the nodes nearer it (some of
      // the width they share not covered), as yEd measures across a process glyph between two metabolites; for midway the
      // node moved sees within NEAR across, as yEd takes a node just beside its row or column. Only the chain, as in every
      // case of yEd's seen: gaps from any pair in sight matched nearly every place (42 to 100% of
      // places on the demo maps, the grid never reached; the chain 6 to 15%).
      var NEAR = CLOSE / 2;
      ['x', 'y'].forEach(function (ax) {
        var h = ax === 'x' ? 0 : 1, w = 1 - h;
        function seen(a, m, dir) {   // the nodes a sees on side dir (1 after, -1 before), nearest first
          var lo = a[w] - m, hi = a[w] + a[w + 2] + m, cov = [], out = [];   // cov: the nearer nodes' widths, by start
          var gap = function (o) { return dir > 0 ? o[h] - a[h] - a[h + 2] : a[h] - o[h] - o[h + 2]; };
          others.filter(function (o) { return o !== a && gap(o) >= 0; }).sort(function (p, q) { return gap(p) - gap(q); }).some(function (o) {
            var s0 = Math.max(o[w], lo), e0 = Math.min(o[w] + o[w + 2], hi);
            if (s0 >= e0) return false;
            var reach = function (x) { cov.forEach(function (c) { if (c[0] <= x && c[1] > x) x = c[1]; }); return x; };
            if (reach(s0) < e0) out.push([o, gap(o)]);   // some of [s0, e0] left open by the nearer nodes
            var k = 0; while (k < cov.length && cov[k][0] <= s0) k++;
            cov.splice(k, 0, [s0, e0]);
            return reach(lo) >= hi;   // all covered: nothing further is seen
          });
          return out;
        }
        var lo = seen(B, NEAR, -1)[0], hi = seen(B, NEAR, 1)[0], bef = seen(B, 0, -1), aft = seen(B, 0, 1);
        if (lo && hi) add(ax, B[h], (lo[0][h] + lo[0][h + 2] + hi[0][h] - B[h + 2]) / 2, 4, { mid: [lo[0], hi[0]] });
        if (!bef.length && !aft.length) return;
        [[bef, -1], [aft, 1]].forEach(function (sd) {
          sd[0].forEach(function (nq) {
            var nb = nq[0];
            seen(nb, 0, sd[1]).forEach(function (fq) {
              if (fq[1] <= 0) return;
              var p = sd[1] > 0 ? [nb, fq[0], fq[1]] : [fq[0], nb, fq[1]];
              if (sd[1] > 0) add(ax, B[h] + B[h + 2], nb[h] - fq[1], 4, { rep: p, nb: nb, side: 1 });
              else add(ax, B[h], nb[h] + nb[h + 2] + fq[1], 4, { rep: p, nb: nb, side: 0 });
            });
          });
        });
      });
      // (6) mirror guides (B): a level or upright process's two directions as x and y places; a turned one (on its line
      // at an angle, a slanted CellDesigner reaction) by its lines after the axes, as on a circle
      var slant = [];
      procsOf(d.n).forEach(function (j) {
        if (onCircleN(j)) return;   // a circle's process: circles.js radial, before the rail's equal gap
        var F = procFrame(j);
        if (!F) return;
        if (!levelFrame(F)) {   // its partners' mirrored and own places, and the cross axis itself (a level process's upright centre line, turned)
          slant = slant.concat(mirrorLines(d.n, j, F, true).map(function (q) { q.F = F; return q; }));
          slant.push({ R: F.O, dir: F.n, ax: 'a', side: 0, c: F.O, m: j, axis: true });
          return;
        }
        var hz = Math.abs(F.u[0]) > 0.5;
        mirrorLines(d.n, j, F, false).forEach(function (q) {
          var ax = (q.ax === 'a') === hz ? 'x' : 'y';
          q.O = F.O;   // the process's centre: the equal distances marked from it
          add(ax, ax === 'x' ? cx : cy, q.R[ax === 'x' ? 0 : 1], q.side === 1 ? 2 : 2.5, { mir: q });
        });
      });
      // (7) the same place as in the next reaction (C)
      nextPlaces(d.n).forEach(function (o) { add(o.ax, o.ax === 'x' ? cx : cy, o.to, 4, { ofs: o }); });
      add('x', d.dx, 0, 5, null); add('y', d.dy, 0, 5, null);   // (5) dragged straight: the start's x or y kept
      ['x', 'y'].forEach(function (ax) {
        var l = cand[ax];
        if (!l.length) { d['w' + ax] = []; return; }   // no guide left over from the move before
        var m = Math.min.apply(null, l.map(function (q) { return Math.abs(q.c); })), z1 = 1 / V.z;
        var pick = l.filter(function (q) { return Math.abs(q.c) <= m + z1; }).sort(function (a, b) { return a.rank - b.rank; })[0];
        if (ax === 'x') { d.dx += pick.c; d.gx = true; } else { d.dy += pick.c; d.gy = true; }
        d['w' + ax] = l.filter(function (q) { return Math.abs(q.c - pick.c) < 0.01 && q.why; }).map(function (q) { return q.why; });
      });
      var mp = slant.length ? mirrorPick([cx, cy], slant, T, d.gx !== d.gy ? [{ R: [b0[0] + b0[2] / 2 + d.dx, b0[1] + b0[3] / 2 + d.dy], dir: d.gx ? [0, 1] : [1, 0], ax: d.gx ? 'x' : 'y' }] : []) : null;
      if (mp) {   // a turned process's mirror: before the axes' own guides, a level or upright one holding kept where the two cross
        d.dx = Math.round((mp.at[0] - b0[0] - b0[2] / 2) * 100) / 100; d.dy = Math.round((mp.at[1] - b0[1] - b0[3] / 2) * 100) / 100;
        if (!mp.w2 || mp.w2.ax !== 'x') d.wx = [];
        if (!mp.w2 || mp.w2.ax !== 'y') d.wy = [];
        d.gx = d.gy = true; d.slant = mp.used.map(function (q) { return { R: q.R, dir: q.dir, c: q.c, m: nodes2[q.m].id, axis: !!q.axis }; });
      }
      // what is shown, at the place reached
      mv.dx = d.dx; mv.dy = d.dy;
      var F = [b0[0] + d.dx, b0[1] + d.dy, b0[2], b0[3]], E = CLOSE / 2;
      var dist = function (p) { return Math.abs(p[0][0] + p[1][0] + (p[0][2] + p[1][2]) / 2 - 2 * F[0] - F[2]) + Math.abs(p[0][1] + p[1][1] + (p[0][3] + p[1][3]) / 2 - 2 * F[1] - F[3]); };
      ['x', 'y'].forEach(function (ax) {
        var h = ax === 'x' ? 0 : 1, w = 1 - h;
        var gaps = [], rep = [], near = null;
        (d['w' + ax] || []).forEach(function (q) {
          if (q.arc != null) { var P = ports(q.arc); d.guides.push([P[q.end], P[q.to]]); return; }
          if (q.mir) {   // the mirror line; the partner nearest the node kept for the equal distances (below)
            var mc = [F[0] + F[2] / 2, F[1] + F[3] / 2], dm = Math.hypot(q.mir.c[0] - mc[0], q.mir.c[1] - mc[1]);
            mirrorShow(d, [q.mir], mc);
            if (!near || dm < near.d) near = { q: q.mir, d: dm, c: mc };
            return;
          }
          if (q.ofs) { offMark(d, q.ofs.Q, q.ofs.s, q.ofs.sb, ax); offMark(d, q.ofs.O, [F[0] + F[2] / 2, F[1] + F[3] / 2], F, ax); return; }
          var o = q.c || q.s;
          if (o) {
            var at = q.c ? o[h] + o[h + 2] / 2 : o[h] + o[h + 2] * q.at, a = Math.min(o[w], F[w]) - E, c = Math.max(o[w] + o[w + 2], F[w] + F[w + 2]) + E;
            d.lines.push(h === 0 ? [[at, a], [at, c]] : [[a, at], [c, at]]);
            var m1 = o[w] + o[w + 2] / 2, m2 = F[w] + F[w + 2] / 2;   // the crosses: each node's middle on the line
            d.crosses.push(h === 0 ? [at, m1] : [m1, at], h === 0 ? [at, m2] : [m2, at]);
            return;
          }
          if (q.mid) gaps.push([q.mid[0], F], [F, q.mid[1]]);
          if (q.rep && (!rep[q.side] || dist(q.rep) < dist(rep[q.side].rep))) rep[q.side] = q;   // one pair a side, the nearest
        });
        if (near) { offMark(d, near.q.O, near.q.c, boxOf(near.q.m), ax); offMark(d, near.q.O, near.c, F, ax); }   // a mirror holding: the equal distances from the process to the partner and to the node, marked as the equal gaps
        var has = function (a, b) { return gaps.some(function (g) { return g[0] === a && g[1] === b; }); };
        rep.forEach(function (q) {   // the node's gap and the one it repeats, each once
          [q.side ? [F, q.nb] : [q.nb, F], [q.rep[0], q.rep[1]]].forEach(function (g) { if (!has(g[0], g[1])) gaps.push(g); });
        });
        // as yEd draws them: each gap a line with an arrowhead at each end, on one line beside the nodes, on the side the
        // node moved sticks out to, with thin lines from the nodes' sides out to it
        var pt2 = function (along, acr) { return h === 0 ? [along, acr] : [acr, along]; };
        var mark = function (gs, far) {
          var boxes = [];
          gs.forEach(function (g) { g.forEach(function (o) { if (boxes.indexOf(o) < 0) boxes.push(o); }); });
          var at = far ? Math.max.apply(null, boxes.map(function (o) { return o[w] + o[w + 2]; })) + GAP_OUT
            : Math.min.apply(null, boxes.map(function (o) { return o[w]; })) - GAP_OUT, past = far ? 4 : -4;
          gs.forEach(function (g) {
            var a = g[0][h] + g[0][h + 2], b = g[1][h];
            d.marks.push([pt2(a, at), pt2(b, at)]);
            d.ext.push([pt2(a, at + past), pt2(a, far ? g[0][w] + g[0][w + 2] : g[0][w])], [pt2(b, at + past), pt2(b, far ? g[1][w] + g[1][w + 2] : g[1][w])]);
          });
        };
        var mid = function (o) { return o[w] + o[w + 2] / 2; }, mean = 0, k = 0;
        gaps.forEach(function (g) { g.forEach(function (o) { if (o !== F) { mean += mid(o); k++; } }); });
        if (gaps.length) mark(gaps, k > 0 && mid(F) > mean / k + 0.5);
      });
      if (mp) { mirrorShow(d, mp.used, [F[0] + F[2] / 2, F[1] + F[3] / 2]); mirrorMarks(d, mp.used, [F[0] + F[2] / 2, F[1] + F[3] / 2], F); }
    }
    function onGrid(d) {   // snap to the grid, an axis a guide has not taken: the node pressed by its centre on Grid size, a
      // bend point (alone, or the first of an arc dragged) on the line step where the format has a line grid (not F.fixedEnds; else
      // its guides alone); Alt or Ctrl held, no snapping
      var X, Y2, st;
      if (d.n != null) { var b = boxOf(d.n); X = b[0] + b[2] / 2; Y2 = b[1] + b[3] / 2; st = gridSet.step; }
      else {
        var pi = d.p != null ? d.p : d.e != null && edges2[d.e].pts.length ? edges2[d.e].pts[0] : null;
        if (pi == null || shared.F.fixedEnds) return;
        X = num(points[pi], 'x'); Y2 = num(points[pi], 'y'); st = lineStep();
      }
      if (!d.gx) d.dx += toGrid(X + d.dx, st);
      if (!d.gy) d.dy += toGrid(Y2 + d.dy, st);
    }
    // Shift with a drag in Layout editing: a compartment's member may go onto the edge, never fully out:
    // the drag held where each one moved still overlaps its compartment by one unit (one outside from the start: free)
    function tether(d) {
      mv.n.forEach(function (i) {
        var p = nodes2[i].up, s0 = boxOf(i);
        if (p == null || mv.n.has(p) || !nodes2[p].comp) return;
        var c = boxOf(p);
        if (!overlap(s0, c)) return;
        d.dx = Math.max(c[0] - s0[0] - s0[2] + 1, Math.min(c[0] + c[2] - s0[0] - 1, d.dx));
        d.dy = Math.max(c[1] - s0[1] - s0[3] + 1, Math.min(c[1] + c[3] - s0[1] - 1, d.dy));
      });
    }
    function __run42() {   // run at start, in order (__start)
    V.view.addEventListener('pointermove', function (e) {
      if (linkMove(e)) return;   // an arc being drawn (create.js)
      if (shared.tap && Math.hypot(e.clientX - shared.tap.x, e.clientY - shared.tap.y) >= 5) shared.tap = null;   // a drag of the map, no click even if it comes back
      if ((drag || band) && e.pointerType === 'mouse' && !e.buttons) return release(e);   // its release never came
      if (drag || band) {
        e.stopImmediatePropagation();
        var P = at(e);
        if (band) { band.x2 = P[0]; band.y2 = P[1]; }
        else if (drag.port) { if (drag.port.moved || Math.hypot(e.clientX - drag.cx, e.clientY - drag.cy) >= 4) { drag.port.moved = true; aim(drag.port, P, e.altKey || e.ctrlKey); } }
        else if (drag.rs && !drag.rs.go && Math.hypot(e.clientX - drag.rs.cx, e.clientY - drag.rs.cy) < 4) return;   // not a resize yet: a click with a jitter changes nothing
        else if (drag.rs) {
          var seed = {}, rc = drag.rs.c; drag.rs.go = true;
          seed[rc] = nodes2[rc].comp ? resized(drag, P, gridSet.snap && !e.altKey && !e.ctrlKey) : holds(rc) ? roomy(rc, sized(drag, P, e.altKey || e.ctrlKey), drag.rs.s, drag.rs.b0) : sized(drag, P, e.altKey || e.ctrlKey);
          liveFit(seed);
          if (!holds(rc)) sizeLive(rc, seed[rc]);
          poseSize(rc, shared.liveC && shared.liveC[rc] || seed[rc]);   // a submap's terminals on its new border
        }
        else if (drag.grab && Math.hypot(e.clientX - drag.grab.sx, e.clientY - drag.grab.sy) < 4) return;   // not a drag yet
        else {
          if (drag.grab) { var nb = bend(drag.grab.k, drag.grab.P); drag.grab = null;
            if (nb) { drag.x = nb.at[0]; drag.y = nb.at[1]; drag.p = nb.p; drag.e = null; drag.made = drag.made || nb.k; shared.selN = []; shared.selE = []; shared.selP = [nb.p]; mv = moving(); } }
          if (drag.sx0 != null && Math.hypot(e.clientX - drag.sx0, e.clientY - drag.sy0) >= 4) drag.went = true;   // a drag out and back is still a drag
          drag.dx = Math.round(P[0] - drag.x); drag.dy = Math.round(P[1] - drag.y);
          drag.gx = drag.gy = false;
          drag.guides = []; drag.lines = []; drag.marks = []; drag.ext = []; drag.crosses = [];
          if (drag.p != null) snap(drag);
          else if (drag.n != null && !e.altKey && !e.ctrlKey) snapNode(drag);
          if (gridSet.snap && !e.altKey && !e.ctrlKey) onGrid(drag);
          if (drag.n != null || drag.p != null) snapFix.forEach(function (f) { f(drag, e); });   // a part's own snapping, last (circles.js: onto a circle, a radial line)
          beadSlide(drag);
          if (drag.alone && !full()) tether(drag);
          easeMv(drag, P);
          var aw = drag.away; if (aw) aw.x0 = Math.min(aw.x0, drag.dx), aw.x1 = Math.max(aw.x1, drag.dx), aw.y0 = Math.min(aw.y0, drag.dy), aw.y1 = Math.max(aw.y1, drag.dy);
          if (mv.n.size) liveFit();   // the holders round it grow with it (grown)
          ownDo('live', drag.made == null && !drag.keepE ? [drag.dx, drag.dy] : null);   // a format's own objects selected follow the selection (not a bend point of a line)
        }
        paint();
        return;
      }
      if (tool && on && V.current === map && !e.buttons) { V.view.style.cursor = 'default'; return; }   // something in hand from the palette: the plain arrow (no cross)
      if (on && V.current === map && !e.buttons) {   // the move sign only over what a drag would move
        var PP = at(e);
        var hh = e.shiftKey ? null : hit(PP), ez = !e.shiftKey && edgeAt(PP);
        if (ez && hh && hh.p != null) ez = null;
        // a format's own object under the pointer (a background image selected, cdcreate.js cdBgCursor): its handle's resize
        // sign before anything, the move sign where nothing of the network is
        var oc = null; ownCursors.some(function (f) { return (oc = f(PP, !hh && !ez)); });
        if (oc) { V.view.style.cursor = oc; return; }
        if (ez) { V.view.style.cursor = resizeCursor(ez.s, ez.u); return; }
        var sel = hh && ((hh.p != null ? shared.selP.indexOf(hh.p) : hh.e != null ? shared.selE.indexOf(hh.e) : shared.selN.indexOf(hh.n)) >= 0 ||
          (hh.p != null && shared.selE.some(function (q) { return edges2[q].pts.indexOf(hh.p) >= 0; })) || !!groupPress(hh));
        V.view.style.cursor = !hh ? '' : sel ? 'move' : 'pointer';
      }
    }, true);
    }
    // the drag shown at its place (mv): a jump a part marks (d.easy: a member held on its circle, circles.js), where the
    // place moves more than the pointer did (pulled onto a stop, a process to a place), eased there over 90 ms
    // (cubic ease-out), a running ease following a new place; the drop writes the place itself (stops.md, rule 7)
    function easeMv(d, P) {
      var to = [d.dx, d.dy], sh = d.shown, pm = d.pAt ? Math.hypot(P[0] - d.pAt[0], P[1] - d.pAt[1]) : 0;
      d.pAt = P;
      if (d.anim) { d.anim.to = to; return; }
      if (d.easy && sh && (Math.hypot(to[0] - sh[0], to[1] - sh[1]) - pm) * V.z > 3) { d.anim = { from: sh, to: to, t0: performance.now() }; easeStep(); return; }
      d.shown = to; mv.dx = to[0]; mv.dy = to[1]; shift();
    }
    function easeStep() {
      var d = drag, a = d && d.anim;
      if (!a || !mv) return;
      var k = Math.min(1, (performance.now() - a.t0) / 90), f = 1 - Math.pow(1 - k, 3);
      mv.dx = a.from[0] + (a.to[0] - a.from[0]) * f; mv.dy = a.from[1] + (a.to[1] - a.from[1]) * f; d.shown = [mv.dx, mv.dy];
      shift();
      if (k < 1) { if (mv.n.size) liveFit(); paint(); window.requestAnimationFrame(easeStep); } else { d.anim = null; d.shown = a.to; if (mv.n.size) liveFit(); paint(); }
    }
    function release(e) {
      if (palUp(e)) return;
      if (linkUp(e)) return;   // an arc drawn (create.js); a click on its node goes on to select it
      var t = shared.tap; shared.tap = null;
      if (t && e.type === 'pointerup' && Math.hypot(e.clientX - t.x, e.clientY - t.y) < 5) {   // a click, not a drag of the map
        e.stopImmediatePropagation();   // the viewer's release would open the annotation (its own pointer ends with the capture)
        click(t); return;
      }
      if (!drag && !band) return;
      e.stopImmediatePropagation();
      if (band) {
        var bd = band; band = null;
        if (e.type === 'pointerup' && Math.hypot(e.clientX - bd.cx, e.clientY - bd.cy) < 5) { click({ h: bd.h, shift: bd.add }); return; }   // a click (with Shift: adds or takes out)
        if (!bd.add) { shared.selN = []; shared.selP = []; shared.selE = []; ownDo('clear'); }
        var a = [Math.min(bd.x, bd.x2), Math.min(bd.y, bd.y2)], c = [Math.max(bd.x, bd.x2), Math.max(bd.y, bd.y2)];
        nodes2.forEach(function (n, i) { var b = boxOf(i); if (shared.F.square(n.id) != null) return; if (b[0] >= a[0] && b[1] >= a[1] && b[0] + b[2] <= c[0] && b[1] + b[3] <= c[1] && shared.selN.indexOf(i) < 0) shared.selN.push(i); });
        var heldB = lockedPts();   // a line held by a part (a circle's): its bend points not taken, as by a click (hit)
        points.forEach(function (p, i) { var X = num(p, 'x'), Y2 = num(p, 'y'); if (!heldB.has(i) && X >= a[0] && Y2 >= a[1] && X <= c[0] && Y2 <= c[1] && shared.selP.indexOf(i) < 0) shared.selP.push(i); });
        ownDo('area', a, c);   // a format's own objects wholly inside (CellDesigner's free texts)
        shared.part = null; paint(); return;
      }
      dragEnd(e);
    }
    function click(t) {   // a click taken on release: selects, clears, or with Shift adds or takes out
      var hs = t.h;
      shared.part = null;
      if (!hs) { if (!t.shift) { shared.selN = []; shared.selP = []; shared.selE = []; ownDo('clear'); } paint(); return; }
      var li = hs.p != null ? shared.selP : hs.e != null ? shared.selE : shared.selN, ki = hs.p != null ? hs.p : hs.e != null ? hs.e : hs.n;
      if (t.shift) { if (li.indexOf(ki) >= 0) li.splice(li.indexOf(ki), 1); else li.push(ki); ownDo('keep'); }   // a format's own objects stay selected with it
      else { shared.selN = hs.n != null ? [ki] : []; shared.selP = hs.p != null ? [ki] : []; shared.selE = hs.e != null ? [ki] : []; ownDo('clear'); if (hs.bp != null) shared.part = { k: ki, p: hs.bp }; }   // a bend point clicked first: picked on its line (partSel)
      paint();
    }
    // a compartment or a complex given a new box (its handles dragged, or Width and Height typed): in Full what no longer
    // overlaps it let go, what it now covers taken in, past its holder's edge it leaves it (regroup); in Layout its holder
    // grows (grown); a complex keeps its members (roomy, applied before)
    function holderSize(rc, nb, b0r) {
      var rid = nodes2[rc].id, one = {}; remember(false);
      one[rc] = nb; setBoxes(one);
      var pf = propFmt(); if (pf && pf.ends) pf.ends(rid, b0r, nb);   // the format's part: its line ends at the box scaled with it (SBGN-ML)
      var before = boxesBefore(function (k) { return nodes2[k].id === rid ? b0r : boxOf(k); });
      var B0r = function (k) { return before[nodes2[k].id] || boxOf(k); }, doneR = function () { render(); paint(); changed(); }, ri = nodes2.findIndex(function (n) { return n.id === rid; });
      if (!full() || !nodes2[ri].comp) { setBoxes(grown([ri], boxOf, B0r, function () { return false; })); refit([rid]); doneR(); return; }   // a complex: its members kept (roomy), its holders grown
      settle(regroup('box', new Set([ri]), boxOf, B0r), { moving: [rid] }, doneR, function () { setText(unpush()); parse(); liveOff(); paint(); });   // refused: taken back, nothing said
    }
    function dragCancel() {   // Esc while a drag runs (a move, a resize, a line's end, a bend point, an area): nothing changed, the release after does nothing
      if (!drag && !band) return false;
      ownDo('live', null);
      var d = drag; drag = null; band = null; mv = null; shared.poseNow = null; snapMemo = null; snapSeen = null; shared.loose = null;
      if (d && d.made != null) { setText(unpush()); parse(); shared.selP = []; shared.selE = [d.made - 1]; }   // a bend point this drag made: gone again
      else if (d && d.keepE) { shared.selE = d.keepE; shared.selP = []; }
      unshift(); sizeOff(); if (d && d.made != null) render(); paint();   // the file unchanged otherwise: the drawing as it was is enough
      return true;
    }
    // a bend point dropped so close to its neighbour on the line (the next bend, or the line's end at its port) that
    // their squares overlap on screen: taken away in the same undo step, as it bends nothing and its square hides under
    // the other's (a bend snapped level with its end a fraction of a unit before it drew two squares one over the other,
    // a 1 px edge showing). Each point is weighed against the points kept before it and the one after
    // lim: a distance in the map's units in place of the squares' overlap, the selection then left as it is (Snap map to
    // grid: bend points on a grid either coincide or lie a step apart)
    function linesAt(ps) {   // the lines through these bend points, each with its points and ends as they are now (edge id -> ports)
      var m = new Map();
      if (ps && ps.size) edges2.forEach(function (e, k) { if (e.s != null && e.t != null && e.pts.some(function (pi) { return ps.has(pi); })) m.set(e.id, ports(k)); });
      return m;
    }
    // before: linesAt() taken before the move; a bend already that close to its neighbour then (a move of both together,
    // as a whole map stepped by the arrows, or two bends a file keeps close) stays: only a bend brought onto it goes
    function onNeighbour(ps, lim0, before) {
      if (!ps || !ps.size) return;
      var lim = lim0 || sq() / V.z, out = [], lines = [];
      edges2.forEach(function (e, k) {
        if (e.s == null || e.t == null || !e.pts.some(function (pi) { return ps.has(pi); })) return;
        var all = ports(k), kept = 0, B = before && before.get(e.id);
        if (B && B.length !== all.length) B = null;
        var by = function (P, Q) { return Math.max(Math.abs(Q[0] - P[0]), Math.abs(Q[1] - P[1])) < lim; };
        e.pts.forEach(function (pi, j) {
          var hit = function (q) { return by(all[j + 1], all[q]) && !(B && by(B[j + 1], B[q])); };
          if (ps.has(pi) && (hit(kept) || hit(j + 2))) { out.push(pi); if (lines.indexOf(k) < 0) lines.push(k); } else kept = j + 1;
        });
      });
      if (!out.length) return;
      var ids = lines.map(function (k) { return edges2[k].id; });
      setText(GE.unbend(shared.text, out)); parse();
      if (lim0) return;
      shared.selP = []; shared.selE = []; shared.part = null;
      edges2.forEach(function (q, k) { if (ids.indexOf(q.id) >= 0) shared.selE.push(k); });   // its line stays selected
    }
    function dragEnd(e) {   // the end of a drag of the selection, a port or a resize
      ownDo('live', null);
      var d = drag; drag = null; var sets = mv; mv = null; shared.poseNow = null; snapMemo = null; snapSeen = null;   // the file holds the pose from here (the drawing keeps it until drawn again)   // the moved groups and live arcs stay until the map is drawn again
      if (!d.port && !d.rs) shared.frozen = true;   // the copies too: the file now has the new places, the picture not yet
      if (d.port) {   // dragged: the port set; a click: that end selected, the line staying lit, for the arrow keys
        if (d.port.n2 != null) reconnect(d.port);
        else if (d.port.free || (d.port.moved && !d.port.to) || (d.port.hub && !d.port.to)) { unshift(); paint(); }   // over nothing that takes it, or on its own process: back where it was (a click there keeps the line)
        else if (d.port.to) setPort(d.port);
        else paint();
        return;
      }
      if (d.rs) {   // a compartment or a complex resized: its box set; in Full what no longer overlaps it let go, what it now covers taken in, past its holder's edge it leaves it (regroup); in Layout its holder grows (grown)
        var nb = shared.liveC && shared.liveC[d.rs.c];
        if (!nb || nb.every(function (v, j) { return Math.abs(v - d.rs.b0[j]) < 0.01; })) { liveOff(); sizeOff(); paint(); return; }
        if (!holds(d.rs.c)) { setSize(d.rs.c, nb); return; }   // a node resized by its handles (create.js, the format's part)
        holderSize(d.rs.c, nb, d.rs.b0);
        return;
      }
      shared.movedFrom = null;
      var movedNow = sets ? movedIds(sets) : [];   // by id: the map is read again below
      var fitAfter = function () {   // what holds what settled again (Full: regroup), a glyph dropped on a complex put into it (joinPlan, create.js), the holders round what moved grown (grown), in the same undo step
        var B0 = function (k) { var b = boxOf(k), f = shared.movedFrom && shared.movedFrom[nodes2[k].id]; return f || (sets.n.has(k) ? [b[0] - d.dx, b[1] - d.dy, b[2], b[3]] : b); };   // the boxes before the drag (a part that placed a node itself gives its own: movedFrom)
        settle(full() ? regroup(d.alone ? 'alone' : 'plain', sets.n, boxOf, B0) : new Map(), { join: full() ? movedNow : null, grow: tops(sets.n, d.alone).map(function (k) { return nodes2[k].id; }), before: boxesBefore(B0), moving: movedNow, away: d.away },
          function () { render(); changed(); }, function () { setText(unpush()); parse(); unshift(); paint(); });   // a CellDesigner file that cannot hold it: not moved, nothing said
      };
      if (d.made != null && Math.abs(d.dx) < 0.01 && Math.abs(d.dy) < 0.01) {   // a new bend dragged back to where it was made (a snap may leave a hair): none made
        setText(unpush()); parse(); shared.selP = []; shared.selE = [d.made - 1]; unshift(); paint(); return;
      }
      // a second click on what is selected, with no drag (the pointer never 4 px on screen from where it was pressed): it is
      // deselected; a bend point of an arc selected keeps its arc
      if (d.made == null && !d.keepE && d.sx0 != null && !d.went && e.type === 'pointerup' && Math.hypot(e.clientX - d.sx0, e.clientY - d.sy0) < 4) {
        unshift();
        if (d.own) { ownDo('unpick'); paint(); return; }   // pressed on a format's own object: that one let go
        var out1 = function (list, k) { var j = list.indexOf(k); if (k != null && j >= 0) list.splice(j, 1); };
        if (d.p != null) out1(shared.selP, d.p); else if (d.e != null) out1(shared.selE, d.e); else out1(shared.selN, d.n);
        paint(); return;
      }
      if (d.made != null) { move(d.dx, d.dy); onNeighbour(sets ? sets.p : new Set([d.p])); fitAfter(); }   // one step for undo: made and moved
      else if (d.dx || d.dy) { remember(false); var near0 = linesAt(sets.p); move(d.dx, d.dy, sets); if (!d.keepE) ownDo('move', d.dx, d.dy); fixMoved(sets.n, d.alone); onNeighbour(sets.p, 0, near0); if (d.keepE) { shared.selE = d.keepE; shared.selP = []; } fitAfter(); }   // what the drag showed moving (with Shift, the selection by itself)
      else { unshift(); if (d.keepE) { shared.selE = d.keepE; shared.selP = []; } }   // a click with a slight jitter: nothing moved, nothing stays hidden (else a smooth bend
      // turns sharp: the arcs drawn as plain lines while waiting for a redraw that a move of zero never asks for)
      paint();
    }
    function __run43() {   // run at start, in order (__start)
    V.view.addEventListener('pointerup', release, true);
    V.view.addEventListener('pointercancel', release, true);
    }

    // an end of a line moved by the keys, as a drag sets it: round a glyph or a node's fixed places (F.places) to the next
    // place; on the ports' grid (portStep) by 1, Shift 10; else among the node's five places, from the centre to the side the arrow points to, from a side the
    // opposite arrow back to the centre, another to its side
    function portKey(pp, d, fine) {
      if (pp.hub) return;   // at a process's or gate's port: it goes with the process
      var e = edges2[pp.k], a = pp.end ? ['tx', 'ty'] : ['sx', 'sy'], b = bx(pp.n), u = [Math.sign(d[0]), Math.sign(d[1])];
      var off = [num(e.path, a[0]) || 0, num(e.path, a[1]) || 0], G = procSpots(pp) || hubSides(pp), N = G ? null : places(pp.n), S = G || (N && [[0, 0]].concat(N));
      if (!S && !shared.F.fixedEnds) {   // plain arrows 1, Shift 10, as for nodes and bend points (the drag keeps the line step); the same key again goes on round the outline the same way
        var rn = pp.run, go = rn && rn.u + '' === u + '' && Math.abs(rn.to[0] - off[0]) < 0.01 && Math.abs(rn.to[1] - off[1]) < 0.01 ? rn.di : null;   // the run lives on the pressed end: a new press, undo or Esc ends it
        var g2 = portStep(pp.n, off, u, fine ? 10 : 1, go);
        pp.run = g2 && g2.di != null ? { u: u, di: g2.di, to: g2.to } : null;
        if (g2) setPort({ k: pp.k, end: pp.end, n: pp.n, to: g2.to }, true);
        return;
      }
      var c = [b[0] + b[2] / 2, b[1] + b[3] / 2], o = spot(pp, [c[0] + off[0], c[1] + off[1]]), s = [Math.sign(o[0]), Math.sign(o[1])];
      if (S) {   // round a glyph: the place the arrow points to most nearly; among a node's places (F.places) the nearest
        // within 60 degrees of the arrow, nearer and straighter first, so the arrows walk round its outline place by place
        var best = null, bs = G ? 0.3 : -Infinity;
        S.forEach(function (q) {
          var v = [q[0] - o[0], q[1] - o[1]], L = Math.hypot(v[0], v[1]), cs = L > 0.01 ? (v[0] * u[0] + v[1] * u[1]) / L : -1;
          var sc = G ? cs - L / 1000 : cs >= 0.5 ? -L / cs : -Infinity;
          if (sc > bs) { bs = sc; best = q; }
        });
        if (best) setPort({ k: pp.k, end: pp.end, n: pp.n, to: best }, true);
        return;
      }
      var to = (s[0] || s[1]) && s[0] === -u[0] && s[1] === -u[1] ? [0, 0] : [u[0] * b[2] / 2, u[1] * b[3] / 2];
      setPort({ k: pp.k, end: pp.end, n: pp.n, to: to }, true);
    }
    // the keys: arrows move the selection by 1 (Shift: 10), Ctrl or Cmd with Z undoes, with S saves; Esc clears
    function __run44() {   // run at start, in order (__start)
    window.addEventListener('keydown', function (e) {   // a bend point picked on a line selected alone: Delete removes that point and the line stays selected (before the formats' Delete, which takes the line)
      if ((e.key !== 'Delete' && e.key !== 'Backspace') || e.ctrlKey || e.metaKey || e.altKey || !shared.text || !on || V.current !== map || V.typing() || /input|textarea|select/i.test(document.activeElement.tagName)) return;
      var pt = partSel();
      if (!pt || pt.p == null || !edges2[pt.k]) return;
      e.preventDefault(); e.stopImmediatePropagation();
      unbend([pt.p], [edges2[pt.k].id]);
    }, true);
    document.addEventListener('keydown', function (e) {
      if (!shared.text) return;
      var mod = e.ctrlKey || e.metaKey, k = V.letter(e) || (e.key || '').toLowerCase();   // the letter typed, else its place on the keyboard, so Z, Y, S, A work in any layout
      if (mod && k === 's') { if (on && V.current === map) { e.preventDefault(); save(); } return; }   // while editing only: in view mode the key is the browser's, as before any editing
      if (!on || V.current !== map || V.typing()) return;
      if (/input|select/i.test(document.activeElement.tagName) && !(mod && (k === 'z' || k === 'y'))) return;   // a tick box or a list: only the undo keys pass (own.js chose the map's)
      if ((mod && k === 'a') || e.key === 'Escape') keyFlush();   // the selection changes: the keys' run ends
      if (mod && k === 'a') {   // select all, as yEd: every node and line; a CellDesigner glyph is no item of its own
        e.preventDefault(); mapKeys(); shared.part = null; keyGuides = null; shared.selP = [];
        shared.selN = nodes2.map(function (n, i) { return i; }).filter(function (i) { return shared.F.square(nodes2[i].id) == null; });
        shared.selE = edges2.map(function (x, k2) { return k2; });
        ownDo('all');   // a format's own objects too (CellDesigner's free texts)
        paint(); return;
      }
      if (mod && (k === 'z' || k === 'y')) { e.preventDefault(); if (k === 'z' && !e.shiftKey) back(undo, shared.redo); else back(shared.redo, undo); return; }   // a newer setting was taken by own.js first
      // Escape does one thing: a window, menu, list, help box, tool or line in hand closed first (their own listeners), the selection after
      if (e.key === 'Escape' && dragCancel()) { e.preventDefault(); return; }   // a drag under way put back first, as yEd
      if (e.key === 'Escape') { if (e.defaultPrevented || ddOpen || tool || link || (helpBox && !helpBox.hidden)) return; shared.selN = []; shared.selP = []; shared.selE = []; shared.part = null; keyGuides = null; ownDo('clear'); paint(); return; }
      if ((e.key === 'Delete' || e.key === 'Backspace') && shared.selP.length && !shared.selN.length) { e.preventDefault(); unbend(shared.selP); return; }
      if ((e.key === 'Delete' || e.key === 'Backspace') && !full() && (shared.selN.length || shared.selE.length)) { e.preventDefault(); warn(layoutOnly('nothing is deleted.')); return; }   // edited for its layout alone (V.level): said by the pointer, as the edit panel says it
      var step = e.shiftKey ? 10 : 1, d = { arrowleft: [-step, 0], arrowright: [step, 0], arrowup: [0, -step], arrowdown: [0, step] }[k];
      if (!d) return;
      var ownSel = !shared.selN.length && !shared.selP.length && !shared.selE.length && !shared.svSel && ownSels.some(function (f) { return f(); });   // a part's own element selected alone (a circle): the arrows are its
      if (!shared.selN.length && !shared.selP.length && !shared.selE.length && !shared.svSel && !ownSel && !tool && !link && !drag && !band && !e.shiftKey) return;   // nothing selected or in hand (an area being dragged is in hand): the list's arrows step to another map, as in view mode
      e.preventDefault(); e.stopPropagation();   // something selected: the arrows move it, never another map
      if (ownSel) { keyTake.some(function (f) { return f(d, e); }); return; }
      if (!shared.selN.length && !shared.selP.length && !shared.selE.length) return;
      // a line selected alone: only its part last pressed moves, as by hand (a bend point, or an end stepped among the
      // node's five places); none pressed, nothing moves
      var pt0 = partSel();
      if (!shared.selN.length && !shared.selP.length && !pt0) return;
      if (pt0 && pt0.port) { portKey(pt0.port, d, e.shiftKey); return; }
      if (!pt0 && keyTake.some(function (f) { return f(d, e); })) return;
      var ks = pt0 ? { n: new Set(), p: new Set(twinsOf([pt0.p])), dx: 0, dy: 0 } : moving();
      var bp = pt0 ? pt0.p : shared.selP.length === 1 && !shared.selN.length && !shared.selE.length ? shared.selP[0] : null;
      if (bp != null) d = keyAlign(bp, d, ks.p);
      var NW = shared.F.nestReady && shared.F.nestReady() ? shared.F.nestWhy : null;   // what the file cannot hold (CellDesigner), its check loaded
      if (ks.n.size && NW && full()) {   // a move the CellDesigner file cannot hold refused at once, not after the run (a jump back)
        var r0 = keyRun || [0, 0], dd = d, Bk = function (k) { var b = boxOf(k); return ks.n.has(k) ? [b[0] + dd[0], b[1] + dd[1], b[2], b[3]] : b; };
        var mvs = []; regroup('plain', ks.n, Bk, function (k) { var b = boxOf(k); return ks.n.has(k) ? [b[0] - r0[0], b[1] - r0[1], b[2], b[3]] : b; }).forEach(function (t2, i) { mvs.push([nodes2[i].id, t2 == null ? null : nodes2[t2].id]); });
        var whyK = mvs.length ? NW(mvs) : null;
        if (whyK) return;   // refused: nothing moves, nothing said
      }
      if (!keyRun) keyNear = linesAt(ks.p);   // the lines as the run of keys found them
      remember(true); move(d[0], d[1], ks); if (!pt0) ownDo('move', d[0], d[1]); keyShift(ks, d[0], d[1]); keyGuides = bp != null ? bendGuides(bp) : null; paint();
      var kids = movedIds(ks);
      keyRun = keyRun || [0, 0]; keyRun[0] += d[0]; keyRun[1] += d[1];   // the keys' move since the last settling
      keyDue = function () {   // what holds what settled as after a plain drag (regroup), the holders grown
        keyDue = null;
        var run = keyRun || [0, 0]; keyRun = null;
        var near0 = keyNear; keyNear = null;
        onNeighbour(ks.p, 0, near0);   // checked when the keys stop, not at each step: a bend passing close to its neighbour on its way stays
        var set = new Set(nodes2.map(function (n, i) { return kids.indexOf(n.id) >= 0 ? i : -1; }).filter(function (i) { return i >= 0; }));
        fixMoved(set);
        var B0 = function (k) { var b = boxOf(k); return set.has(k) ? [b[0] - run[0], b[1] - run[1], b[2], b[3]] : b; };
        settle(full() ? regroup('plain', set, boxOf, B0) : new Map(), { grow: tops(set, false).map(function (k) { return nodes2[k].id; }), before: boxesBefore(B0), moving: kids }, function () { render(); paint(); },
          function () { setText(unpush()); parse(); shared.keyed = null; render(); paint(); });   // refused (checked at each key already): taken back, nothing said
      };
      clearTimeout(timer); timer = setTimeout(function () { if (keyDue) keyDue(); }, 150); changed();
    }, true);
    }

    export function __start() { __run1(); __run2(); __run3(); __run4(); __run4b(); __run5(); __run6(); __run7(); __run8(); __run9(); __run10(); __run12(); __run13(); __run14(); __run15(); __run16(); __run17(); __run18(); __run19(); __run20(); __run21(); __run22(); __run23(); __run24(); __run24b(); __run25(); __run26(); __run27(); __run28(); __run29(); __run30(); __run31(); __run34(); __run35(); __run36(); __run37(); __run38(); __run39(); __run40(); __run41(); __run42(); __run43(); __run44(); __run45(); __run46(); __run47(); __run48(); }   // the part's statements, in their order
    function workWaiting() { return workWait; }
    export { nowSvg, listFailSet, listFailKind, listLine, workWaiting, dirWhole, between, mirrorLines, mirrorPick, mirrorShow, mirrorMarks, layout, ownGroup, ownClips, ownAny, ownDo, bendGuideFix, bendLocked, beadPose, srcEd, ringsOf, dirMake, folderQueue, subDir, paintFix, snapFix, gridFix, tidyFix, commitFix, madeFix, bendLocks, ownSels, railed, twinsOf, curved, hidPublish, drawnStale, emptyClick, joined, otherKept, ghRead, answer, mapKeysAt, moving, movedIds, siteApi, siteRepo, keptFlush, cloudOn, sendFailed, sendWaiting, waitText, whyFailed, asSpace, G, GE, HANDLE, MODS, Y, ahead, aheadSoon, api, at, away, b64, blobSha, ghTooBig, ghTooLarge, tooLargeErr, box, boxOf, buttons, changed, chooseFolder, commit, complexHere, cut, cutShape, doc, docText, drag, drawText, edgeAt, edges2, editing, f1, fmt, freeName, full, gE, gN, gh, graphmlOf, gridBlock, gridSet, grown, handleMarks, heldText, hit, holder, holderSize, holds, oneMeasure, hubEnd, hubPorts, inComplex, landBox, inRim, keyFlush, keyTake, kindWindow, landMarks, lastFor, lastSvg, lateItem, layTool, line, livePath, localBox, map, mapTop, moveFix, mv, name, near, nodes2, note, num, on, origFolderDrop, origFromFolder, origRead, origToFolder, origWrite, outlineD, overlap, ownCursors, ownMenus, paint, parse, parseFix, picWait, placed, points, ports, procPlaces, pt, quiet, scaleView, rclick, realizerOf, rebase, refit, regroup, remember, render, shifted, repo, rimOf, roleOf, roomy, setBoxes, setPort, setText, settle, shapeD, shown, site, spotNo, src, stop, subItem, sx, sy, syncFolder, takes, toFolder, toGrid, token, tops, under, undo, unkeep, unpush, warn, noteSay, x0, y0 };
