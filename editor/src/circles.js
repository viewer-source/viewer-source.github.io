import { shared, V } from './state.js';
import { gridFix, tidyFix, ownClips, mirrorLines, mirrorPick, mirrorShow, mirrorMarks, madeFix, bendGuideFix, ports, GE, HANDLE, Y, asSpace, gridSet, bendLocks, keyTake, full, regroup, render, tops, settle as holdSettle, ownSels, railed, at, boxOf, commit, commitFix, doc, edgeAt, edges2, editing, emptyClick, f1, fmt, hit, hubEnd, map, moveFix, mv, drag as nDrag, name, nodes2, num, on, ownCursors, ownMenus, paint, paintFix, parse, parseFix, points, rclick, setBoxes, setText, site, snapFix, sx, sy } from './core.js';
import { sbJs } from './engines.js';
import { link, noteSays, tool } from './create.js';
import { livePose, poseNodes, unshift } from './live.js';

// a failure handled here noted where tests read it (self.__failures; release/empty-handlers.js)
function failed(where, e) { var l = self.__failures || (self.__failures = []); if (l.length < 500) l.push({ where: where, at: Date.now(), what: String(e && e.message ? (e.name || 'Error') + ': ' + e.message : e).slice(0, 300) }); }
    // ---------- circles (book/make-a-circle-2.html; notes/make-a-circle/design.md) ----------
    // A circle is a centre, a radius and its members (node ids). On an SBGN-ML map it is kept in the file, in the map's
    // drawing extension (the format's circles: sbgn_edit circlesOf, setCircles; book/make-a-circle-3.html, rule 2), on a
    // GraphML map as the graph's property Circles (graphmlCircles, setGraphmlCircles), so undo and redo carry it with the
    // file and a circle that no longer fits is dropped on opening (circlesCheck, graphmlCirclesCheck, rule 4). What it makes (places, ports,
    // Curve points) is in the editor's text as any move; the file saved holds its processes level or upright and its lines
    // straight, turned back on opening (sbgn_edit flatForm, roundForm; book/file-form.md). GraphML and SBGN-ML maps (lines that can be curved). A member's place: a molecule's centre on the circle; a process at any angle on it, the middles of its two sides along the circle on it, its antennas of 10 running along the
    // circle from them, their tips (its consumption and production ports) on it, so its lines run along the circle from
    // the tips (notes/make-a-circle/sides.md, replacing rail.md rule 2's tips on the circle with the square inside). Lines between
    // neighbouring members laid along the circle (sbgn_edit circle) and kept there: the circle's own lines, their bend
    // points neither drawn nor taken (core.js bendLocks), laid back after any change (keep, rule 1). Drawn while editing
    // only: a thin solid light grey ring where no line of its own or member covers it, a faint band with the pointer inside, selected a pale grey band with four handles (rule 4).
    // A process at any angle (notes/make-a-circle/angle.md): a process keeps its own angle on its circle, its tips along
    // the tangent there (the renderer turns its square with it); level or upright where the tangent is.
    var THETA, TOL, ADD_R, ANT, ARROW, RING_FOLLOW;   // set in __run1
    var PLACES, OFF;   // top, right, bottom, left: the circle level or upright there (a process let go is set level or upright, levelEnds); OFF: how far from one a process counts as turned
    var cpose;   // a circle being dragged: its members and riders, and its dependents', as its drop puts them (circPose)
    var carry, jslide, depMemo;   // carry: joined circles to move with a shared member a settle moved (point 13), taken in save; jslide: { id, k, b0 } a shared member sliding on its main k, b0 its box at rest; depMemo: its dependents' members, riders and joints, once a drag
    var lit;   // the loop Make a circle would take, by node id, while the pointer is on the menu item (B5)
    var escFor, sel, selKey, tap, drag, snapAt, busy, loose, slid, railed1, hov;   // hov: the circle the pointer is inside, over free space (a faint band)   // busy: a circle's own writing under way, its readings not followed; loose: { id, ids, cid } a member dragged off its circle, its circle lines, its circle; slid: the members a mixed selection's drag slides on their circles, as last shown (slide)
    function active() { return on && V.current === map && !!shared.text && !!sbJs && !!shared.F && !!shared.F.bends && shared.F.bends() && !!shared.F.circles; }
    function mapKey() { return (site && site.id) || name || (map && map.id); }   // as core.js hidKey: map.id is 'edit' for every map
    function list() { return shared.F.circles.read(); }
    function save(L) { carryOn(L); L.forEach(function (c) { if (!c.id) c.id = freeId(L); }); shared.F.circles.write(L, setText); }
    // the dependents joined through a member a settle moved, carried in the same step (point 13; main-circle.md N2, N3, N6),
    // each once: joined at one member, moved by its shift; at two, fitted again through both (refit), the one not moved
    // where it is. Only circles after the one moved in the list (its dependents): a main never moves from its dependent (N5)
    function carryOn(L) {
      var done = {}, ix = idx();
      while (carry.length) {
        var q = carry.shift(), kq = L.findIndex(function (c) { return c.id === q.from; }); done[q.from] = 1;
        L.forEach(function (c2, k2) {
          if (done[c2.id] || kq < 0 || k2 <= kq) return;
          var J = jointsOf(k2, L), X = J.m === kq ? crossOf(k2, L) : [], C2 = circleOf(c2);
          if (!X.some(function (x) { return q.mv[x.id]; })) return;
          done[c2.id] = 1;
          var P = {}, N = {};   // each crossing point before the main's step and now (a port read from its lines' ends)
          X.forEach(function (x) { var m = q.mv[x.id], o = crossAt(x); N[x.key] = o; P[x.key] = !m ? o : !x.role ? m[0] : (m[2] && m[2][x.role]) || o; });
          if (X.length === 2) {
            var F = refit(c2, P, N, floorOf(c2));
            if (F) settle(c2, F.C, C2, F.At);
            return;
          }
          if (X.length !== 1) return;
          var a0 = P[X[0].key], a1 = N[X[0].key];
          settle(c2, [C2[0] + a1[0] - a0[0], C2[1] + a1[1] - a0[1], C2[2]], C2);
        });
      }
    }
    function freeId(L) { for (var n = 1; ; n++) if (!L.some(function (c) { return c.id === 'circle' + n; })) return 'circle' + n; }
    // a change of the circles alone (added, deleted, moved with no member): a step of the file's own
    function change(L, name, merge) { commit(null, { name: name, parsed: true, merge: !!merge, write: function () { save(L); } }); }
    function centre(i) { var b = boxOf(i); return [b[0] + b[2] / 2, b[1] + b[3] / 2]; }
    function idx() { var o = {}; nodes2.forEach(function (n, i) { o[n.id] = i; }); return o; }
    function isProc(i) { var n = nodes2[i]; return !!n.hub && n.shape.kind !== 'Operator'; }
    function placeable(i) { var n = nodes2[i]; return !n.comp && !(n.up != null && !nodes2[n.up].comp) && n.shape.kind !== 'Tag'; }
    function angleOf(C, p) { return Math.atan2(p[1] - C[1], p[0] - C[0]); }
    function nearPlace(phi) {   // the level or upright place nearest phi
      var best = -1, bd = Infinity;
      PLACES.forEach(function (q, k) { var d = Math.abs(wrapPi(phi - q)); if (d < bd) { bd = d; best = k; } });
      return best;
    }
    function along(i, phi) { var b = boxOf(i); return Math.abs(Math.sin(phi)) >= Math.abs(Math.cos(phi)) ? b[2] : b[3]; }   // a process's side along the circle at phi (its square turned the nearer way)
    function offPlace(a) { return a - Math.round(a / (Math.PI / 2)) * Math.PI / 2; }   // how far angle a is from the nearest place
    // a tip of process i (offset o from its centre) taken back to its side's axis on circle C: a tip on the circle of a
    // process placed by its side middles (a bent antenna's) moved back along the circle to its side middle, whatever its
    // antenna's length; any other (a straight antenna's on the axis, the older form's) as it is (notes/make-a-circle/sides.md, rule 6)
    function toSide(i, o, C) { if (!C) return o; var tp = sbJs.tipOf(boxOf(i), o, C); return tp && tp.bent ? tp.at(0) : o; }
    // the way process i's antennas run, from its own ends in the file (a consumption's and a production's offset from its
    // centre, each taken back to its side's axis on circle C): from one to the other when it has both, else the one's
    // own way; as an angle, null when it has none there
    function tipAng(i, C) {
      var t = {};
      edges2.forEach(function (e, k) {
        [0, 1].forEach(function (end) {
          if ((end ? e.t : e.s) !== i || !e.path) return;
          var r = hubEnd(k, end), x = parseFloat(e.path.getAttribute(end ? 'tx' : 'sx')) || 0, y = parseFloat(e.path.getAttribute(end ? 'ty' : 'sy')) || 0;
          if ((r !== 'in' && r !== 'out') || t[r] || Math.hypot(x, y) < 0.5) return;
          t[r] = toSide(i, [x, y], C);
        });
      });
      var v = t['in'] && t.out ? [t.out[0] - t['in'][0], t.out[1] - t['in'][1]] : t['in'] || t.out;
      return v && Math.hypot(v[0], v[1]) >= 0.5 ? Math.atan2(v[1], v[0]) : null;
    }
    function tilted(i, C) { var a = tipAng(i, C); return a != null && Math.abs(offPlace(a)) > OFF; }   // turned: its antennas neither level nor upright
    // process i's own antenna: the longest of its consumptions' and productions' tips (sbgn_edit tipOf: level, turned or
    // bent along its circle), else the standard; once per text. A reading in the middle of a move (its box moved, its
    // ends not yet: not exact) gives the one last read with its tips in place (antKeep, noted after every parse: keepAnts)
    var antMemo, antKeep, antKeepOf;   // set in __run1
    function keepAnts() { if (!active()) return; var ix = idx(); list().forEach(function (c) { c.m.forEach(function (id) { var i = ix[id]; if (i != null && isProc(i)) antOf(i); }); }); }
    function antOf(i) {
      if (antKeepOf !== map) { antKeep = new Map(); antKeepOf = map; }   // the notes of the map open
      if (antMemo[0] !== shared.text) antMemo = [shared.text, new Map()];
      if (antMemo[1].has(i)) return antMemo[1].get(i);
      var id = nodes2[i].id, c = list().filter(function (q) { return q.m.indexOf(id) >= 0; })[0], C = c ? circleOf(c) : null, b = boxOf(i), best = null, exact = true;
      edges2.forEach(function (e, k) {
        [0, 1].forEach(function (end) {
          if ((end ? e.t : e.s) !== i || !e.path) return;
          var r = hubEnd(k, end);
          if (r !== 'in' && r !== 'out') return;
          var tp = sbJs.tipOf(b, [num(e.path, end ? 'tx' : 'sx') || 0, num(e.path, end ? 'ty' : 'sy') || 0], C);
          if (tp && !(best >= tp.L)) best = tp.L;
          if (tp && !tp.exact) exact = false;
        });
      });
      var L = best == null ? ANT : Math.round(best * 100) / 100;
      if (best != null && exact) antKeep.set(id, L); else if (best != null && antKeep.has(id)) L = antKeep.get(id);
      antMemo[1].set(i, L);
      return L;
    }
    function chord(i, phi) { return along(i, phi) / 2 + antOf(i); }   // a process's half extent along its circle, centre to antenna tip (spacing, the smallest radius)
    // where node i's centre goes on circle C at angle phi (a process: the middles of its sides along the circle on it)
    function spot(C, i, phi) { var d = railR(C, i, phi); return [C[0] + d * Math.cos(phi), C[1] + d * Math.sin(phi)]; }
    // the points of node i that lie on its circle: a molecule's centre, a process's side middles (a = 0, the form written:
    // sides.md) or its antenna tips along its axis (a = ANT, the form before); tan: along the tangent at its centre (a
    // process at any angle), else level or upright by where it sits
    function onPts(C, i, a, tan) {
      var c = centre(i);
      if (!isProc(i)) return [c];
      if (tan) { var phi = angleOf(C, c), T = [-Math.sin(phi), Math.cos(phi)], h = along(i, phi) / 2 + a; return [[c[0] - h * T[0], c[1] - h * T[1]], [c[0] + h * T[0], c[1] + h * T[1]]]; }
      var b = boxOf(i), lev = Math.abs(c[1] - C[1]) >= Math.abs(c[0] - C[0]);
      return lev ? [[c[0] - b[2] / 2 - a, c[1]], [c[0] + b[2] / 2 + a, c[1]]] : [[c[0], c[1] - b[3] / 2 - a], [c[0], c[1] + b[3] / 2 + a]];
    }
    function off(C, p) { return Math.abs(Math.hypot(p[0] - C[0], p[1] - C[1]) - C[2]); }
    function onIt(C, i) { var ok = function (a, tan) { return onPts(C, i, a, tan).every(function (p) { return off(C, p) <= TOL; }); }; return ok(0) || ok(ANT) || ((ok(0, true) || ok(ANT, true)) && tilted(i, C)); }   // along the tangent only for a process whose own ends are turned
    // on its circle by where it sits, whatever its ends say, its antennas following it: a member process whose side middles lie on the circle along its tangent, on
    // a circle whose processes sit at any angle, though its ends were set level or upright by an edit (a line just drawn
    // from it gets upright ports); kept a member, its ends laid on the circle again in the same step (keep)
    function onRail(C, i) { if (onIt(C, i)) return true; if (!isProc(i)) return false; var ok = function (a) { return onPts(C, i, a, true).every(function (p) { return off(C, p) <= TOL; }); }; return ok(0) || ok(ANT); }
    function fit(P) {   // a circle through the points (least squares, Kasa), or null
      var n = P.length;
      if (n < 3) return null;
      var mx = 0, my = 0; P.forEach(function (p) { mx += p[0] / n; my += p[1] / n; });
      var suu = 0, svv = 0, suv = 0, suuu = 0, svvv = 0, suvv = 0, svuu = 0;
      P.forEach(function (p) { var u = p[0] - mx, v = p[1] - my; suu += u * u; svv += v * v; suv += u * v; suuu += u * u * u; svvv += v * v * v; suvv += u * v * v; svuu += v * u * u; });
      var det = suu * svv - suv * suv;
      if (Math.abs(det) < 1e-9) return null;
      var a = (suuu + suvv) / 2, b = (svvv + svuu) / 2, uc = (a * svv - b * suv) / det, vc = (b * suu - a * suv) / det;
      var R = Math.sqrt(uc * uc + vc * vc + (suu + svv) / n);
      return isFinite(R) && R > 0 ? [uc + mx, vc + my, R] : null;
    }
    // the smallest radius for members ms (node indices) at angles A: each member's half extent along the radius plus 10
    // (two members facing each other stay 20 apart), half its extent along the circle over 2 sin 12 degrees for each
    // process (48 for side 20; sides.md, rule 4), and the members' extents along the circle with 21 between each (an arrowhead and 10 of line)
    function rmin(ms, A, own) {   // own: the members' own terms alone, not the 21 between each (a circle made in place: forgiving.md, point 5)
      var r = 0, round = 0;
      ms.forEach(function (i, j) {
        var b = boxOf(i), c = Math.abs(Math.cos(A[j])), s = Math.abs(Math.sin(A[j]));
        r = Math.max(r, b[2] / 2 * c + b[3] / 2 * s + 10);
        if (isProc(i)) r = Math.max(r, chord(i, A[j]) / (2 * Math.sin(THETA)));   // half the entry rule of rail.md rule 2 (sides.md, rule 4): 48 for a process of side 20
        round += b[2] * s + b[3] * c + 21;
      });
      return Math.ceil(own ? r : Math.max(r, round / (2 * Math.PI)));
    }
    // how close two members may come along their circle (notes/make-a-circle/stops.md, rule 9): the line between them
    // keeps room for its arrowhead (ARROW) where it has one, none where it has none, measured on the circle between where
    // each shape leaves it (a molecule's box border, a process's antenna tip); and the two shapes never overlap off it
    function ext(C, i, phi, sg) {   // the arc from member i's angle phi to where its shape leaves circle C, on side sg (+1: the angle growing)
      var R = C[2];
      if (isProc(i)) return R * Math.asin(Math.min(1, along(i, phi) / 2 / R)) + antOf(i);
      var b = boxOf(i), c = spot(C, i, phi), inBox = function (t) { var x = C[0] + R * Math.cos(phi + sg * t), y = C[1] + R * Math.sin(phi + sg * t); return Math.abs(x - c[0]) <= b[2] / 2 && Math.abs(y - c[1]) <= b[3] / 2; };
      var lo = 0, hi = Math.PI / 2;
      if (inBox(hi)) return R * hi;
      for (var n = 0; n < 30; n++) { var mid = (lo + hi) / 2; if (inBox(mid)) lo = mid; else hi = mid; }
      return R * hi;
    }
    function poly(C, i, phi) {   // member i's shape at phi: a molecule's box, a process's square turned with the tangent
      var b = boxOf(i), c = spot(C, i, phi);
      if (!isProc(i)) return [[c[0] - b[2] / 2, c[1] - b[3] / 2], [c[0] + b[2] / 2, c[1] - b[3] / 2], [c[0] + b[2] / 2, c[1] + b[3] / 2], [c[0] - b[2] / 2, c[1] + b[3] / 2]];
      var t = along(i, phi) / 2, n = (along(i, phi) === b[2] ? b[3] : b[2]) / 2, T = [-Math.sin(phi), Math.cos(phi)], N = [Math.cos(phi), Math.sin(phi)];
      return [[-t, -n], [t, -n], [t, n], [-t, n]].map(function (q) { return [c[0] + q[0] * T[0] + q[1] * N[0], c[1] + q[0] * T[1] + q[1] * N[1]]; });
    }
    function overlap(P, Q) {   // two convex shapes overlapping by more than 0.05 (touching allowed)
      return [P, Q].every(function (S) {
        return S.every(function (p, k) {
          var q = S[(k + 1) % S.length], ax = [q[1] - p[1], p[0] - q[0]], l = Math.hypot(ax[0], ax[1]) || 1;
          var pr = function (Z) { var v = Z.map(function (z) { return (z[0] * ax[0] + z[1] * ax[1]) / l; }); return [Math.min.apply(null, v), Math.max.apply(null, v)]; };
          var a = pr(P), b = pr(Q);
          return Math.min(a[1], b[1]) - Math.max(a[0], b[0]) > 0.05;
        });
      });
    }
    function need(i, j) { return edges2.some(function (e) { return ((e.s === i && e.t === j) || (e.s === j && e.t === i)) && (e.arr[0] !== 'none' || e.arr[1] !== 'none'); }) ? ARROW : 0; }   // the room the line between them asks
    // the clearance two members joined by a line keep off the circle too, shape to shape: each process's antenna on that
    // line, and its arrowhead (stops.md, rule 10); 0 when no line joins them
    function clear(i, j) {
      var w = -1;
      edges2.forEach(function (e, k) {
        if (!((e.s === i && e.t === j) || (e.s === j && e.t === i))) return;
        var v = (e.arr[0] !== 'none' || e.arr[1] !== 'none') ? ARROW : 0;
        [0, 1].forEach(function (end) { var n = end ? e.t : e.s, r = isProc(n) ? hubEnd(k, end) : null; if (r === 'in' || r === 'out') v += antOf(n); });
        w = Math.max(w, v);
      });
      return Math.max(0, w);
    }
    function gapOf(P, Q) {   // the distance between two convex shapes that do not overlap: the nearest corner to side, both ways
      var d = Infinity, seg = function (p, a, b) { var ab = [b[0] - a[0], b[1] - a[1]], l = ab[0] * ab[0] + ab[1] * ab[1], t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1]) / l)) : 0; return Math.hypot(p[0] - a[0] - t * ab[0], p[1] - a[1] - t * ab[1]); };
      [[P, Q], [Q, P]].forEach(function (z) { z[0].forEach(function (p) { z[1].forEach(function (a, k) { d = Math.min(d, seg(p, a, z[1][(k + 1) % z[1].length])); }); }); });
      return d;
    }
    // member i at angle ai, member j at angle aj, j lying g radians on from i on side sg: room enough between them (n: need(i, j))
    function roomy(C, i, ai, j, aj, sg, g, n) {
      if (g <= 0) return false;
      if (g * C[2] - ext(C, i, ai, sg) - ext(C, j, aj, -sg) < (n == null ? need(i, j) : n) - 0.05) return false;
      var P = poly(C, i, ai), Q = poly(C, j, aj), w = clear(i, j);
      return !overlap(P, Q) && (!w || gapOf(P, Q) >= w - 0.05);
    }
    // the slide w (radians from ref) member i may take on circle C between pv behind it and nx ahead ({ j, a }; rp and rn
    // their angles from ref, rp - 2 pi < 0 < rn): { lo, hi }, lo > hi when there is no room
    function room(C, i, ref, pv, rp, nx, rn) {
      var edge = function (ok, good, bad) {   // the last w that is ok, from good toward bad
        if (!ok(good)) return null;
        for (var n = 0; n < 40; n++) { var m = (good + bad) / 2; if (ok(m)) good = m; else bad = m; }
        return good;
      };
      var nn = need(i, nx.j), np = pv.j === nx.j ? nn : need(i, pv.j);   // each search starts where i is farthest from the neighbour it tests (with one other member, opposite it)
      var hi = edge(function (w) { return roomy(C, i, ref + w, nx.j, nx.a, 1, rn - w, nn); }, Math.max(rp, rn - Math.PI), rn);
      var lo = edge(function (w) { return roomy(C, i, ref + w, pv.j, pv.a, -1, w - rp, np); }, Math.min(rn, rp + Math.PI), rp);
      return hi == null || lo == null ? { lo: 1, hi: 0 } : { lo: lo, hi: hi };
    }
    // the smallest radius each pair of neighbours (in angle order) allows, by roomy (centre at 0: the measure needs none),
    // the search started from half's estimate; 0 for fewer than two members. half: a member's extent along the circle by
    // its box (the spread Make a circle gives)
    function half(i, phi) { if (isProc(i)) return chord(i, phi); var b = boxOf(i); return b[2] / 2 * Math.abs(Math.sin(phi)) + b[3] / 2 * Math.abs(Math.cos(phi)); }
    function pairMin(ms, A) {
      if (ms.length < 2) return 0;
      var TAU = 2 * Math.PI, o = ms.map(function (i, j) { return { i: i, a: (A[j] % TAU + TAU) % TAU }; }).sort(function (p, q) { return p.a - q.a; }), r = 0;
      o.forEach(function (p, j) {
        var q = o[(j + 1) % o.length], g = j + 1 < o.length ? q.a - p.a : q.a + TAU - p.a;
        if (g <= 1e-6) return;
        var n = need(p.i, q.i), ok = function (R) { return roomy([0, 0, R], p.i, p.a, q.i, q.a, 1, g, n); }, lo = 1, hi = Math.max(2, (half(p.i, p.a) + half(q.i, q.a) + 21) / g);
        for (var t = 0; t < 60 && !ok(hi); t++) hi *= 2;
        if (ok(lo)) return;
        for (var m = 0; m < 40; m++) { var mid = (lo + hi) / 2; if (ok(mid)) hi = mid; else lo = mid; }
        r = Math.max(r, hi);
      });
      return Math.ceil(r);
    }
    // the floor of a resize (by the handles or typed): rmin, and the pairs' floor up to the present radius, so a
    // circle is never made smaller than its closest neighbours allow and never grows by itself
    function floorOf(c) {
      var ms = memberIdx(c);
      if (!ms.length) return 1;
      var A = ms.map(function (i) { return angleOf(circleOf(c), centre(i)); });
      return Math.max(rmin(ms, A), Math.min(pairMin(ms, A), c.r));   // a radius fitted again or typed odd may have decimals
    }
    function circleOf(c) { return [c.x, c.y, c.r]; }
    // the nodes riding with the members ms (notes/make-a-circle/forgiving.md, point 7): a branch of nodes on no circle,
    // placeable, holding nothing, at most 8, joined to nothing but each other and one member of ms, each within one
    // diameter of the old circle (O) from that member's centre, gets the member's move; a molecule joined to two members of
    // ms and to nothing else gets the mean of their moves. nb: the members' new boxes by node index, the riders' added;
    // returns their lines' bend points moved, by index. R: the riders found once (riderList), so a drag's outlines do not
    // look for them at every move; noPts: the outlines need no bend points; turn: member index -> its change of angle round
    // the circle, the rider turned round its member with it (an even spread made from another start)
    function riderList(ms, O) {
      var mem = {}, onAny = {}, ix = idx(), adj = {}, seen = {}, out = [];
      ms.forEach(function (i) { mem[i] = 1; });
      list().forEach(function (o) { o.m.forEach(function (id) { if (ix[id] != null) onAny[ix[id]] = 1; }); });
      edges2.forEach(function (e) {
        [[e.s, e.t], [e.t, e.s]].forEach(function (q) { var n = q[0]; if (n != null && !mem[n] && !onAny[n]) (adj[n] || (adj[n] = [])).push(q[1]); });
      });
      Object.keys(adj).forEach(function (k) {
        var s = +k;
        if (seen[s]) return;
        var part = [], to = {}, bad = false, st = [s];
        seen[s] = 1;
        while (st.length) {
          var n = st.pop(); part.push(n);
          adj[n].forEach(function (o) {
            if (o === n) return;
            if (o == null || (onAny[o] && !mem[o])) bad = true;
            else if (mem[o]) to[o] = 1;
            else if (!seen[o]) { seen[o] = 1; st.push(o); }
          });
        }
        var M = Object.keys(to).map(Number);
        if (bad || part.length > 8 || !M.length || M.length > 2 || !part.every(function (n) { return placeable(n) && !nodes2[n].kids.length; })) return;
        if (M.length === 2 && (part.length > 1 || isProc(part[0]))) return;
        var near = part.every(function (n) { var q = centre(n); return M.every(function (m) { var p0 = centre(m); return Math.hypot(q[0] - p0[0], q[1] - p0[1]) <= 2 * O[2]; }); });
        if (near) part.forEach(function (n) { out.push({ n: n, m: M }); });
      });
      return out;
    }
    function riders(ms, nb, O, R, noPts, turn, C) {
      var pts = {};
      var go = function (m, p) {   // where point p goes with member m
        if (!nb[m]) return p;
        var p0 = centre(m), c1 = [nb[m][0] + nb[m][2] / 2, nb[m][1] + nb[m][3] / 2];
        if (C && !(turn && turn[m])) {
          if (Math.abs(c1[0] - p0[0]) + Math.abs(c1[1] - p0[1]) < 1e-6) return p;   // a member left where it is (a crossing item, its main's): its riders too   // one picture with the circle: its angle along the ring turned as its member's, its distance from the ring kept
          var a = angleOf(O, p) + angleOf(C, c1) - angleOf(O, p0), d = Math.hypot(p[0] - O[0], p[1] - O[1]) - O[2] + C[2];
          return [C[0] + d * Math.cos(a), C[1] + d * Math.sin(a)];
        }
        var t = (turn && turn[m]) || 0, x = p[0] - p0[0], y = p[1] - p0[1], co = Math.cos(t), si = Math.sin(t);
        return [c1[0] + x * co - y * si, c1[1] + x * si + y * co];
      };
      var with1 = function (M, p) { var s = [0, 0]; M.forEach(function (m) { var q = go(m, p); s[0] += q[0] / M.length; s[1] += q[1] / M.length; }); return s; };
      (R || riderList(ms, O)).forEach(function (r) {
        var n = r.n, M = [].concat(r.m), q = centre(n), q1 = with1(M, q);
        if (Math.abs(q1[0] - q[0]) + Math.abs(q1[1] - q[1]) < 1e-6 && !M.some(function (m) { return turn && turn[m]; })) return;
        var b = boxOf(n);
        nb[n] = [q1[0] - b[2] / 2, q1[1] - b[3] / 2, b[2], b[3]].map(function (v) { return +fmt(v); });
        if (!noPts) edges2.forEach(function (e) { if (e.s === n || e.t === n) e.pts.forEach(function (p) { var z = with1(M, [num(points[p], 'x'), num(points[p], 'y')]); pts[p] = [fmt(z[0]), fmt(z[1])]; }); });
      });
      return pts;
    }

    // ---- writing: every member put on circle C (at its angle from the old centre O), the processes' ports set, the lines between neighbouring members laid along it; into the step under way
    function settle(c, C, O, At, how) { busy++; try { settle1(c, C, O, At, how); } finally { busy--; } }
    // At: member id -> its angle, in place of its angle from O (Distribute nodes evenly, Make a circle); how (Make a
    // circle): { stay: member id -> 1, left where it is (already on C at its angle), turn: member id -> its change of
    // angle, its riders turned with it }
    function settle1(c, C, O, At, how) {
      var ix = idx(), ms = c.m.map(function (id) { return ix[id]; }).filter(function (i) { return i != null; });
      if (!ms.length) return;
      var A = ms.map(function (i) { return angleOf(O || C, centre(i)); }), sh = sharedIn(c);
      if (At) ms.forEach(function (i, j) { var a = At[nodes2[i].id]; if (a != null) A[j] = a; });
      var nb = {}, stay = Object.assign({}, (how && how.stay) || {}, sh), turn = null;   // a member of an earlier circle (a crossing item) stays: it is its main's
      ms.forEach(function (i, j) { var b = boxOf(i), p = spot(C, i, A[j]); nb[i] = (stay[nodes2[i].id] ? b : [p[0] - b[2] / 2, p[1] - b[3] / 2, b[2], b[3]]).map(function (v) { return +fmt(v); }); });
      if (how && how.turn) { turn = {}; ms.forEach(function (i) { var t = how.turn[nodes2[i].id]; if (t) turn[i] = t; }); }
      var mv = {}, any = false;   // members moved: the dependents joined through them carried (carryOn)
      ms.forEach(function (i) { var id = nodes2[i].id, p0 = centre(i), p1 = [nb[i][0] + nb[i][2] / 2, nb[i][1] + nb[i][3] / 2]; if (Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) > 0.01) { mv[id] = [p0, p1, isProc(i) ? portsNow(i) : null]; any = true; } });
      if (any) carry.push({ from: c.id, mv: mv });
      var pts = riders(ms, nb, O || C, null, false, turn, how ? null : C);   // a circle moved, turned or fitted again: its riders as one picture with it (circles-spaces.md, rule 9); one being made: each with its member's shift   // an enzyme beside its process moves with it, its lines' bend points too (measured from where the members were)
      if (Object.keys(pts).length) setText(GE.place(shared.text, [], pts));
      setBoxes(nb);
      if (shared.text.indexOf('style.bead') >= 0 && sbJs.beadIds) {   // a member also on its line (an older file): the circle wins, the line's record dropped
        var bd = sbJs.beadIds(shared.text);
        c.m.forEach(function (id) { if (bd.indexOf(id) >= 0) { setText(sbJs.beadOff(shared.text, id)); parse(); } });
      }
      ix = idx(); ms = c.m.map(function (id) { return ix[id]; }).filter(function (i) { return i != null; });
      var list2 = [], ids = lines(ms, C, c);
      sh = sharedIn(c);
      ms.forEach(function (i, j) { if (isProc(i) && !sh[nodes2[i].id]) list2 = list2.concat(procEnds(i, A[j], C, ids)); });   // a shared process's ends are its main's: the second circle passes through them
      list2 = list2.concat(molEnds(ms, C, ids));
      if (list2.length) { setText(endsText(list2)); parse(); }
      if (ids.length) { var t2 = sbJs.circle(shared.text, ids, { C: C }); if (t2 && t2 !== shared.text) { setText(t2); parse(); } }
      c.x = C[0]; c.y = C[1]; c.r = C[2];
    }
    // the ends at process i placed at phi: consumption and production at its antenna tips, the consumption on the side
    // its line comes from; a modifier's place turned with it (else on the side facing it). On circle C a side whose antenna is bent has its tip on
    // the circle, its antenna's length of arc past the side middle; any other tip lies on the axis, as far past the side (a straight antenna;
    // set free, both). Bent by the first segment, as the renderer (yrender hubPorts, follows): a side holding one of the
    // circle's own lines (ids), or a line whose next point (its first bend point, else the node at its other end) lies
    // nearer the circle's tangent at the tip than the square's axis, and within 15 degrees of it
    function procEnds(i, phi, C, ids) {
      var b = boxOf(i), p = centre(i), T = [-Math.sin(phi), Math.cos(phi)], N = [Math.cos(phi), Math.sin(phi)];
      var a = chord(i, phi), be = C ? Math.asin(Math.min(1, along(i, phi) / 2 / C[2])) + antOf(i) / C[2] : 0, o = Math.abs(T[0]) > 0.5 ? b[3] : b[2], sIn = 0, out = [];
      var other = function (e, end) { var q = centre(end ? e.s : e.t); return [q[0] - p[0], q[1] - p[1]]; };
      edges2.forEach(function (e, k) {
        [0, 1].forEach(function (end) {
          if ((end ? e.t : e.s) !== i || (end ? e.s : e.t) == null || sIn) return;
          var role = hubEnd(k, end), q = other(e, end), d = q[0] * T[0] + q[1] * T[1];
          if (role === 'in') sIn = d >= 0 ? 1 : -1; else if (role === 'out') sIn = d >= 0 ? -1 : 1;
        });
      });
      sIn = sIn || -1;
      var arcSide = {};   // the sides (+1, -1 along T) whose antenna is bent
      var an = function (u, v) { return Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(u[0], u[1]) * Math.hypot(v[0], v[1]) || 1)))); };
      var follows = function (e, end, sg) {
        var t = phi + sg * be, tip = [C[0] + C[2] * Math.cos(t), C[1] + C[2] * Math.sin(t)], q;
        if (e.pts.length) { var pid = end ? e.pts[e.pts.length - 1] : e.pts[0]; q = [num(points[pid], 'x'), num(points[pid], 'y')]; }
        else { var o = end ? e.s : e.t; if (o == null) return false; q = centre(o); }
        var d = [q[0] - tip[0], q[1] - tip[1]], ax = [sg * T[0], sg * T[1]], tg = [-(tip[1] - C[1]), tip[0] - C[0]];
        if (tg[0] * ax[0] + tg[1] * ax[1] < 0) tg = [-tg[0], -tg[1]];
        return Math.hypot(d[0], d[1]) >= 1 && an(d, tg) < an(d, ax) && an(d, tg) <= RING_FOLLOW;
      };
      if (C) edges2.forEach(function (e, k) {
        [0, 1].forEach(function (end) {
          if ((end ? e.t : e.s) !== i) return;
          var r = hubEnd(k, end), sg = r === 'in' ? sIn : r === 'out' ? -sIn : 0;
          if (sg && !arcSide[sg] && ((ids && ids.indexOf(e.id) >= 0) || follows(e, end, sg))) arcSide[sg] = 1;
        });
      });
      var was = {}, now = {}, mods = [], offOf = function (e, end) { return e.path ? [num(e.path, end ? 'tx' : 'sx') || 0, num(e.path, end ? 'ty' : 'sy') || 0] : null; };
      edges2.forEach(function (e, k) {
        [0, 1].forEach(function (end) {
          if ((end ? e.t : e.s) !== i) return;
          var role = hubEnd(k, end), to;
          if (role === 'in' || role === 'out') {
            var sg = role === 'in' ? sIn : -sIn;
            if (arcSide[sg]) { var t = phi + sg * be; to = [C[0] + C[2] * Math.cos(t) - p[0], C[1] + C[2] * Math.sin(t) - p[1]]; }
            else to = [sg * a * T[0], sg * a * T[1]];
            if (!was[role]) was[role] = offOf(e, end);
            if (!now[role]) now[role] = to;
          } else { mods.push([e, k, end]); return; }
          out.push({ k: k, end: end, to: to });
        });
      });
      // a modifier's place turned with the process, from its axis before (in to out) to the one just set; with no axis
      // known, on the side facing its source
      var axis = function (io) { return io['in'] && io.out ? [io.out[0] - io['in'][0], io.out[1] - io['in'][1]] : io.out ? io.out : io['in'] ? [-io['in'][0], -io['in'][1]] : null; };
      var v0 = axis(was), v1 = axis(now), ok = v0 && v1 && Math.hypot(v0[0], v0[1]) >= 0.5 && Math.hypot(v1[0], v1[1]) >= 0.5;
      var dth = ok ? Math.atan2(v1[1], v1[0]) - Math.atan2(v0[1], v0[0]) : 0, cs = Math.cos(dth), sn = Math.sin(dth);
      mods.forEach(function (m3) {
        var e = m3[0], end = m3[2], f = offOf(e, end), to;
        if (ok && f) to = [f[0] * cs - f[1] * sn, f[0] * sn + f[1] * cs];
        else { var q = (end ? e.s : e.t) == null ? [N[0], N[1]] : other(e, end), m = (q[0] * N[0] + q[1] * N[1]) >= 0 ? 1 : -1; to = [m * o / 2 * N[0], m * o / 2 * N[1]]; }
        out.push({ k: m3[1], end: end, to: to });
      });
      return out;
    }
    // processes ms (indices) set free level or upright, the nearer to their antennas' way: their ends at the level
    // tips, in the step under way (the circle deleted, or the process dragged off it)
    function levelEnds(ms, C) {
      var e = [];
      ms.forEach(function (i) { var a = tipAng(i, C); e = e.concat(procEnds(i, PLACES[nearPlace((a == null ? 0 : a) - Math.PI / 2)])); });   // the place whose tangent runs that way
      if (e.length) { setText(endsText(e)); parse(); }
    }
    // the ends at molecules of the lines laid (ids): where the circle leaves the molecule's box toward the line's other
    // end (the shorter way round), so the line starts on the circle at the box's border
    function molEnds(ms, C, ids) {
      var out = [], on = {};
      ms.forEach(function (i) { on[i] = 1; });
      edges2.forEach(function (e, k) {
        if (ids.indexOf(e.id) < 0) return;
        [0, 1].forEach(function (end) {
          var i = end ? e.t : e.s, o = end ? e.s : e.t;
          if (!on[i] || isProc(i)) return;
          var a = angleOf(C, centre(i)), sg = sideOf(C, i, o, end);
          var q = leaveAt(C, boxOf(i), a, sg), c = centre(i);
          if (q) out.push({ k: k, end: end, to: [q[0] - c[0], q[1] - c[1]] });
        });
      });
      return out;
    }
    function sideOf(C, i, o, end) {   // the side (+1: the angle growing) a line of member i leaves it for o, its other end (end: the line comes in)
      var TAU = 2 * Math.PI, d = ((angleOf(C, centre(o)) - angleOf(C, centre(i))) % TAU + TAU) % TAU;
      return end ? (d >= Math.PI - 0.01 ? -1 : 1) : (d <= Math.PI + 0.01 ? 1 : -1);   // a line coming in: from the side its source is on (half way round: the forward way, as sbgn_edit circle)
    }
    function leaveAt(C, b, a, sg) {   // where circle C, from angle a on side sg, leaves box b; null when it stays in it a quarter turn
      var inBox = function (t) { var x = C[0] + C[2] * Math.cos(a + sg * t), y = C[1] + C[2] * Math.sin(a + sg * t); return x >= b[0] && x <= b[0] + b[2] && y >= b[1] && y <= b[1] + b[3]; };
      var lo = 0, hi = Math.PI / 2;
      if (inBox(hi)) return null;
      for (var n = 0; n < 30; n++) { var mid = (lo + hi) / 2; if (inBox(mid)) lo = mid; else hi = mid; }
      return [C[0] + C[2] * Math.cos(a + sg * hi), C[1] + C[2] * Math.sin(a + sg * hi)];
    }
    function endsText(list2) {   // the ends written (as core.js setPorts, without its undo step)
      var all = Array.prototype.slice.call(doc.getElementsByTagNameNS(Y, 'Path')), by = new Map();
      list2.forEach(function (pp) {
        var e = edges2[pp.k], a = pp.end ? ['tx', 'ty'] : ['sx', 'sy'], nth = all.indexOf(e.path);
        if (nth < 0) return;
        by.set(nth, (by.get(nth) || []).concat([[a[0], fmt(pp.to[0])], [a[1], fmt(pp.to[1])]]));
      });
      return by.size ? GE.ends(shared.text, by) : shared.text;
    }
    // the lines between neighbouring members (no other member on the shorter way between them), by id: a process's
    // consumption and production, a line between two molecules; never a modifier. c: the circle they are for; a line an
    // earlier circle of the list owns (between two members both share) is that one's alone (forgiving.md, point 11); a
    // circle not yet in the list (Make a circle) comes after every one there
    function lines(ms, C, c) {
      var prior = priorLines(c);
      return ringIds(ms, C).filter(function (id) { return !prior[id]; });
    }
    function priorLines(c) {
      var L = list(), ix = idx(), out = {};
      if (!c) return out;
      for (var k = 0; k < L.length; k++) {
        if (c && c.id && L[k].id === c.id) break;
        var ms = L[k].m.map(function (id) { return ix[id]; }).filter(function (i) { return i != null; });
        ringIds(ms, circleOf(L[k])).forEach(function (id) { out[id] = 1; });
      }
      return out;
    }
    function ringIds(ms, C) {
      var A = {}, out = [], TAU = 2 * Math.PI;
      ms.forEach(function (i) { A[i] = angleOf(C, centre(i)); });
      var flow = function (k, end, i) { if (!isProc(i)) return true; var r = hubEnd(k, end); return r === 'in' || r === 'out'; };   // at a process, only its consumption and production
      edges2.forEach(function (e, k) {
        if (e.s == null || e.t == null || A[e.s] == null || A[e.t] == null || e.s === e.t) return;
        if (!flow(k, 0, e.s) || !flow(k, 1, e.t)) return;   // a modifier keeps its own way to the process's side
        var a = A[e.s], d = ((A[e.t] - a) % TAU + TAU) % TAU, cw = d <= Math.PI, span = cw ? d : TAU - d;
        var between = ms.some(function (j) { if (j === e.s || j === e.t) return false; var q = ((A[j] - a) % TAU + TAU) % TAU; return cw ? q > 1e-6 && q < span - 1e-6 : q > TAU - span + 1e-6 && q < TAU - 1e-6; });
        if (!between) out.push(e.id);
      });
      return out;
    }

    // ---- Make a circle finds the loop (notes/make-a-circle/forgiving.md, B): looked for in the flow lines among the
    // selected nodes alone; one Make a circle makes one circle. Flow lines only (point 2): a process's
    // consumption and production, a line between two molecules; never a modifier, never a logic arc, so a logic gate is
    // never taken. A node inside a complex counts as its complex, its lines as the complex's (point 17).
    function repOf(i) { for (var g = 0; g < 50 && nodes2[i].up != null && nodes2[nodes2[i].up] && !nodes2[nodes2[i].up].comp; g++) i = nodes2[i].up; return i; }
    function isGate(i) { return !!nodes2[i].hub && nodes2[i].shape.kind === 'Operator'; }
    // the flow graph, once per text: E [{ a, b, k, ab, ba }] (ab: the flow may run a to b), adj: node -> indexes into E,
    // sorted, so the search runs the same way every time (point 18)
    var fgMemo;   // set in __run1
    function flowGraph() {
      if (fgMemo && fgMemo[0] === shared.text && fgMemo[1] === nodes2) return fgMemo[2];
      var E = [], adj = {}, ins = {};
      edges2.forEach(function (e, k) {
        if (e.s == null || e.t == null) return;
        var a = repOf(e.s), b = repOf(e.t);
        if (a === b || !placeable(a) || !placeable(b) || isGate(a) || isGate(b)) return;
        var ra = isProc(e.s) ? hubEnd(k, 0) : 'm', rb = isProc(e.t) ? hubEnd(k, 1) : 'm', ab, ba;
        if ((ra !== 'm' && ra !== 'in' && ra !== 'out') || (rb !== 'm' && rb !== 'in')) return;   // a modifier: no flow
        if (ra === 'out') { ab = true; ba = false; }   // a production
        else if (ra === 'in') { ab = false; ba = true; }   // a consumption drawn from the process
        else if (rb === 'in') { ab = true; ba = false; if (isProc(e.t)) ins[e.t] = 1; }   // a consumption
        else { var h0 = e.arr && e.arr[0] !== 'none', h1 = e.arr && e.arr[1] !== 'none'; ab = h1 || !h0; ba = h0 || !h1; }   // two molecules: by the arrowheads, both ways with none or two
        if (ra === 'in') ins[e.s] = 1;
        E.push({ a: a, b: b, k: k, ab: ab, ba: ba, pa: isProc(e.s) ? e.s : -1, pb: isProc(e.t) ? e.t : -1 });
      });
      E.forEach(function (x) { if ((x.pa >= 0 && !ins[x.pa]) || (x.pb >= 0 && !ins[x.pb])) { x.ab = x.ba = true; } });   // a reversible step (productions only): either way
      E.forEach(function (x, j) { (adj[x.a] = adj[x.a] || []).push(j); (adj[x.b] = adj[x.b] || []).push(j); });
      var G = { E: E, adj: adj };
      fgMemo = [shared.text, nodes2, G];
      return G;
    }
    // the loops among the selected nodes S (node indexes, reps) alone, in the flow graph G; each loop's nodes in order,
    // found once; bounded by counts (B6), never by time
    function loopsIn(G, S) {
      var inS = {}, rank = {}, nbs = function (i) { var o = []; (G.adj[i] || []).forEach(function (j) { var x = G.E[j]; o.push([x.a === i ? x.b : x.a, j]); }); return o; };
      S.forEach(function (i, r) { inS[i] = 1; rank[i] = r; });
      var found = [], seen = {}, steps = 0;
      S.forEach(function (v) {
        if (found.length >= 2000 || steps > 200000) return;
        var path = [v], via = [], on = {};
        on[v] = 1;
        (function walk(i) {
          if (found.length >= 2000 || ++steps > 200000) return;
          var ns = nbs(i);
          for (var t = 0; t < ns.length; t++) {
            var u = ns[t][0], w = ns[t][1];
            if (!inS[u]) continue;
            if (u === v) {   // closed
              if (path.length < 2 || (path.length === 2 && via[0] === w)) continue;
              if (path.length >= 3 && rank[path[1]] > rank[path[path.length - 1]]) continue;   // each loop once: the other way round skipped
              var key = path.length === 2 ? path.slice().sort().join(',') : path.join(',');
              if (!seen[key]) { seen[key] = 1; found.push({ order: path.slice(), via: via.concat([w]) }); }
              continue;
            }
            if (on[u] || rank[u] < rank[v]) continue;
            path.push(u); via.push(w); on[u] = 1;
            walk(u);
            path.pop(); via.pop(); delete on[u];
          }
        })(v);
      });
      return found;
    }
    // the loop Make a circle takes (B, narrowed): among the selected nodes only, the one with the most of them; a tie:
    // none; selected nodes off it left out.
    function loopFor(sel0) {
      var G = flowGraph(), S = [];
      sel0.forEach(function (i) { var r = repOf(i); if (placeable(r) && !isGate(r) && S.indexOf(r) < 0) S.push(r); });
      if (S.length < 2) return null;
      S.sort(function (x, y) { return x - y; });
      var dirOk = function (a, b, w) { var x = G.E[w]; return x.a === a ? x.ab : x.ba; };   // the flow may run a to b on line w
      var L = loopsIn(G, S);
      L.sort(function (p, q) { return q.order.length - p.order.length; });
      if (!L.length || (L.length > 1 && L[0].order.length === L[1].order.length)) return null;
      var best = L[0];
      var order = best.order.slice(), fw = order.every(function (i, j) { return dirOk(i, order[(j + 1) % order.length], best.via[j]); }), bw = order.every(function (i, j) { return dirOk(order[(j + 1) % order.length], i, best.via[j]); });
      if (!fw && bw) order.reverse();   // the flow's way round
      else if (!fw && !bw) {   // mixed: the way most of its lines run
        var f = 0; order.forEach(function (i, j) { var n2 = order[(j + 1) % order.length]; G.E.forEach(function (x) { if (x.a === i && x.b === n2) f += (x.ab ? 1 : 0) - (x.ba ? 1 : 0); else if (x.a === n2 && x.b === i) f += (x.ba ? 1 : 0) - (x.ab ? 1 : 0); }); });
        if (f < 0) order.reverse();
      }
      return order;
    }
    // every member at its own angle in the loop's order, each with its share of the circle by its
    // extent along it and 21 between neighbours (the spacing Make a circle gives, an arrowhead and 10 of line), the first process at the top
    function spread(order) {
      var n = order.length, s = Math.max(0, order.findIndex(isProc)), a0 = order.some(isProc) ? -Math.PI / 2 : Math.PI, A = order.map(function (i, j) { return a0 + ((j - s + n) % n) * 2 * Math.PI / n; });
      for (var it = 0; it < 4; it++) {   // the extents along the circle depend on the angles: a few rounds settle them
        var w = order.map(function (i, j) { var k = (j + 1) % n; return half(i, A[j]) + half(order[k], A[k]) + 21; }), tot = w.reduce(function (p, q) { return p + q; }, 0), a = a0;
        for (var t = 0; t < n; t++) { var j = (s + t) % n; A[j] = a; a += 2 * Math.PI * w[j] / tot; }
      }
      return A;
    }
    // ---- Make a circle in place (notes/make-a-circle/forgiving.md, A): the circle fitted through where the loop lies, the
    // molecules kept at their angles and taken along their radii onto it, the processes in the middle of their gaps,
    // neighbours too close pushed apart by the least that gives room; null where that does not hold (a tangled drawing,
    // no room within 4 rounds, all at one spot): the even spread then (placeEven). TAU-wrapped angle helpers:
    function wrapPi(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }   // into (-pi, pi]
    function wrapUp(a) { var T = 2 * Math.PI; return ((a % T) + T) % T; }   // into [0, 2 pi)
    // the way the loop runs as drawn round centre C: +1 clockwise (y down), -1 anticlockwise, 0 neither (tangled); ms in
    // the loop's order
    function wayOf(ms, C) {
      if (ms.length < 3) return 0;
      var A = ms.map(function (i) { return angleOf(C, centre(i)); }), d = A.map(function (a, j) { return wrapPi(A[(j + 1) % A.length] - a); });
      if (d.every(function (x) { return x > 1e-6; })) return 1;
      if (d.every(function (x) { return x < -1e-6; })) return -1;
      return 0;
    }
    function spreadOf(P) {   // the points' centroid and their largest and mean distance from it
      var cx = 0, cy = 0; P.forEach(function (p) { cx += p[0] / P.length; cy += p[1] / P.length; });
      var mx = 0, mean = 0; P.forEach(function (p) { var d = Math.hypot(p[0] - cx, p[1] - cy); mx = Math.max(mx, d); mean += d / P.length; });
      return { c: [cx, cy], max: mx, mean: mean };
    }
    // neighbours (order, at angles A, running the way sg) pushed apart along circle C by the least that gives each pair
    // room (stops.md, rules 9 and 10), a fixed one (fix) never moved, at most 4 rounds; the new angles, or null (no room,
    // or the order crossed)
    function push(order, A0, fix, C, sg, pin) {   // pin: j -> true, crossing items next to each other, spaced by their own circle already
      var n = order.length, A = A0.slice();
      for (var r = 0; r < 5; r++) {
        var ok = true;
        for (var j = 0; j < n; j++) {
          var j2 = (j + 1) % n, gg = wrapUp(sg * (A[j2] - A[j])), i1 = order[j], i2 = order[j2];
          if (gg > 0 && (roomy(C, i1, A[j], i2, A[j2], sg, gg) || (pin && pin[j] && pin[j2]))) continue;
          ok = false;
          if (r === 4) return null;
          if (fix[j] && fix[j2]) return null;
          var lo = gg, hi = Math.max(gg, 1e-3);
          while (hi < 2 * Math.PI && !roomy(C, i1, A[j], i2, A[j2] + sg * (hi - gg), sg, hi)) hi *= 1.5;
          if (hi >= 2 * Math.PI) return null;
          for (var b = 0; b < 30; b++) { var mid = (lo + hi) / 2; if (roomy(C, i1, A[j], i2, A[j2] + sg * (mid - gg), sg, mid)) hi = mid; else lo = mid; }
          var d = hi - gg + 1e-4;
          if (fix[j]) A[j2] += sg * d; else if (fix[j2]) A[j] -= sg * d; else { A[j] -= sg * d / 2; A[j2] += sg * d / 2; }
        }
        var tot = 0; for (var k = 0; k < n; k++) { var g = wrapUp(sg * (A[(k + 1) % n] - A[k])); if (g <= 0) return null; tot += g; }
        if (Math.abs(tot - 2 * Math.PI) > 1e-6) return null;   // the order crossed
        if (ok) return A;
      }
      return null;
    }
    // the processes in the middle of their gaps between molecules, several in one gap spread evenly in it (A3), a fixed
    // one (fix: a crossing item) an anchor as a molecule. The angles, or null (no anchor)
    function gapsIn(order, A, sg, fix, round) {
      var n = order.length, M = [];
      A = A.slice();
      order.forEach(function (i, j) { if (!isProc(i) || fix[j]) M.push(j); });   // the anchors: the molecules, a process fixed already (a crossing item)
      if (!M.length) return null;
      for (var q = 0; q < M.length; q++) {
        var j0 = M[q], j1 = M[(q + 1) % M.length], g = M.length === 1 ? 2 * Math.PI : wrapUp(sg * (A[j1] - A[j0])), run = [];
        for (var k = (j0 + 1) % n; k !== j1; k = (k + 1) % n) run.push(k);
        if (!run.length) continue;
        if (round) continue;   // already round: the processes stay too
        run.forEach(function (k, t) { A[k] = A[j0] + sg * g * (t + 1) / (run.length + 1); });
      }
      return A;
    }
    function placeIn(order) {
      var n = order.length, mols = order.filter(function (i) { return !isProc(i); }), all = order.map(centre), sp = spreadOf(all);
      if (sp.max < 1) return null;   // all at one spot (pasted): the even spread
      // the circle through the molecules (molecules first), else through every member (a process by its side middles)
      var P = mols.length >= 3 ? mols.map(centre) : [], F, sp2;
      if (!P.length) { var F0 = fit(all); order.forEach(function (i) { P = P.concat(isProc(i) && F0 ? onPts(F0, i, 0, true) : [centre(i)]); }); }
      F = fit(P); sp2 = spreadOf(P);
      if (!F || F[2] > 2 * sp2.max) F = [sp2.c[0], sp2.c[1], sp2.mean];   // a degenerate fit (nearly a row): centroid and mean distance (point 4)
      if (!(F[2] > 0)) return null;
      var round = order.every(function (i) { return onIt(F, i); });   // already round: left where it is (A7)
      var C = round || !gridSet.snap ? F.slice() : [Math.round(F[0] / gridSet.step) * gridSet.step, Math.round(F[1] / gridSet.step) * gridSet.step, F[2]];   // its diameter put in ring steps once its size is known (below)
      var sg = wayOf(order, C) || (mols.length >= 3 ? wayOf(mols, C) : 0);
      if (!sg) return null;   // tangled: the even spread
      var A = order.map(function (i) { return angleOf(C, centre(i)); }), fix = order.map(function () { return false; });
      A = gapsIn(order, A, sg, fix, round);
      if (!A) return null;
      C[2] = Math.max(C[2], rmin(order, A, true));   // never under the members' own floor (along their radii)
      var A1 = push(order, A, fix, C, sg);
      if (!A1) {   // no room by pushing at this size (drawn small): grown to the size the neighbours ask at their angles, not past twice the even spread's
        var R2 = Math.max(C[2], pairMin(order, A));
        if (R2 > 2 * Math.max(C[2], rmin(order, A))) return null;
        C[2] = R2; A1 = push(order, A, fix, C, sg);
        if (!A1) return null;
      }
      A = A1;
      if (!round && gridSet.snap) C[2] = onGridC(C, C[2])[2];   // the diameter in whole ring steps, never under the size found
      var at = {}, stay = {};
      order.forEach(function (i, j) {
        var id = nodes2[i].id; at[id] = A[j];
        var q = spot(C, i, A[j]), o = centre(i);
        if (Math.hypot(q[0] - o[0], q[1] - o[1]) < 0.01) stay[id] = 1;   // where it would go: left as it is, its numbers untouched
      });
      return { C: C.map(function (v) { return +fmt(v); }), at: at, stay: stay };
    }
    // the even spread (A4): today's angles from a fixed start, run the way the loop is drawn and turned to the start that
    // moves the members least; riders turned with their member
    function placeEven(order) {
      var cs = order.map(centre), sp = spreadOf(cs), one = sp.max < 1;
      var A = spread(order), sg = one ? 1 : (wayOf(order, sp.c) || 0);
      if (!sg) {   // tangled: the way most of the steps run
        var w = 0; order.forEach(function (i, j) { w += wrapPi(angleOf(sp.c, centre(order[(j + 1) % order.length])) - angleOf(sp.c, centre(i))); });
        sg = w < 0 ? -1 : 1;
      }
      if (sg < 0) A = A.map(function (a) { return Math.PI - a; });   // mirrored: the places stay places, the extents the same
      var r0 = Math.max(rmin(order, A), pairMin(order, A)), C = onGridC([Math.round(sp.c[0]), Math.round(sp.c[1]), Math.max(r0, Math.round(sp.mean))], r0);
      var cost = function (dl) { var s = 0; order.forEach(function (i, j) { var p = spot(C, i, A[j] + dl), q = cs[j]; s += Math.hypot(p[0] - q[0], p[1] - q[1]); }); return s; };
      var dl = 0;
      if (!one) {
        var steps = Array.apply(null, Array(360)).map(function (x, k) { return k * Math.PI / 180; });
        var bc = Infinity; steps.forEach(function (s) { var v = cost(s); if (v < bc - 1e-9) { bc = v; dl = s; } });
        for (var f = -10; f <= 10; f++) { var s2 = dl + f * Math.PI / 1800, v2 = cost(s2); if (v2 < bc - 1e-9) { bc = v2; dl = s2; } }
      }
      A = A.map(function (a) { return a + dl; });
      var r1 = Math.max(rmin(order, A), pairMin(order, A));   // no two neighbours closer than stops.md rules 9 and 10
      if (r1 > C[2]) C = onGridC([C[0], C[1], r1], r1);
      var at = {}, turn = {};
      order.forEach(function (i, j) { var id = nodes2[i].id; at[id] = A[j]; if (!one) turn[id] = wrapPi(A[j] - angleOf(C, cs[j])); });
      return { C: C, at: at, turn: turn };
    }
    // ---- circles sharing nodes (forgiving.md, C; circles-spaces.md, rules 6 to 8): Make a circle never takes a node off
    // another circle. The loop's items on one circle so far make one run; its two ends are members of both (a molecule
    // crossing at its centre, a process at its port), the items between stay that circle's only, and the new circle passes
    // through the two crossing points. At least three members on no circle; the loop lying on one circle already: not
    // offered (C4).
    // joinOf(order) -> { ms: the members in the loop's order, fix: the crossing items, on: their circle, pts: the crossing
    // points } or null
    function joinOf(order) {
      var L = list(), on = order.map(function (i) { var id = nodes2[i].id, o = []; L.forEach(function (c, k) { if (c.m.indexOf(id) >= 0) o.push(k); }); return o; });
      if (!on.some(function (o) { return o.length; })) return { ms: order, fix: [], on: [] };
      if (L.some(function (c) { var n = 0; order.forEach(function (i) { if (c.m.indexOf(nodes2[i].id) >= 0) n++; }); return n === order.length; })) return null;   // the loop on a circle already
      // the items on circles make one run along the loop (circles-spaces.md, rules 6 and 7): its two ends are the
      // crossing items, members of both (a molecule crossing at its centre, a process at the port its outside neighbour's
      // line meets; one process alone at both its ports); the items between them stay the first circle's alone
      var n = order.length, onM = order.map(function (i, j) { return on[j].length > 0; }), starts = [];
      onM.forEach(function (o, j) { if (o && !onM[(j - 1 + n) % n]) starts.push(j); });
      if (starts.length !== 1) return null;
      var s0 = starts[0], e0 = s0;
      while (onM[(e0 + 1) % n]) e0 = (e0 + 1) % n;
      // joined to a main only (main-circle.md N1): the run on one circle that is no joined circle; any item of it, its ends
      // included, may be a crossing item of another joined circle of the same main (malate, the glyoxylate circle's, on the
      // methylcitrate cycle's stretch; succinate, an end of both the methylcitrate and the GABA circles)
      var run = []; for (var j0 = s0; ; j0 = (j0 + 1) % n) { run.push(j0); if (j0 === e0) break; }
      var mk = on[s0].filter(function (k) { return mainOf(k, L) < 0 && run.every(function (j) { return on[j].indexOf(k) >= 0; }); });
      if (mk.length !== 1) return null;
      mk = mk[0];
      if (run.some(function (j) { return on[j].some(function (k) { return k !== mk && mainOf(k, L) !== mk; }); })) return null;
      var first = order[s0], last = order[e0], prev = order[(s0 - 1 + n) % n], next = order[(e0 + 1) % n];
      var fix = first === last ? [first] : [first, last], pts = [];
      var portTo = function (i, o) { var t = {}; t[o] = 1; var r = rolesTo(i, t); return r['in'] ? 'in' : r.out ? 'out' : null; };
      fix.forEach(function (i) {
        if (!isProc(i)) { pts.push(centre(i)); return; }
        var P = portsNow(i);
        (first === last ? [prev, next] : [i === first ? prev : next]).forEach(function (o) { var r = portTo(i, o); if (r && P[r]) pts.push(P[r]); });
      });
      var ms = order.filter(function (i, j) { return !onM[j] || fix.indexOf(i) >= 0; });
      if (pts.length < 1 || pts.length > 2 || ms.length - fix.length < 3) return null;
      return { ms: ms, fix: fix, on: [mk], pts: pts };
    }
    // the second crossing of two circles through point P, one centred at O, the other at C: P mirrored across their centres' line
    function crossing(O, Cc, P) {
      var d = [Cc[0] - O[0], Cc[1] - O[1]], l = d[0] * d[0] + d[1] * d[1] || 1, t = ((P[0] - O[0]) * d[0] + (P[1] - O[1]) * d[1]) / l, f = [O[0] + t * d[0], O[1] + t * d[1]];
      return [2 * f[0] - P[0], 2 * f[1] - P[1]];
    }
    // the loop's own members (rest) drawn inside the main circle, most of them: the joined circle is placed inside it
    function innerOf(J, rest) {
      var O = circleOf(list()[J.on[0]]), n = 0;
      rest.forEach(function (i) { var p = centre(i); n += Math.hypot(p[0] - O[0], p[1] - O[1]) < O[2] ? 1 : -1; });
      return n > 0;
    }
    function inBox(b, p) { return p[0] >= b[0] - 1e-6 && p[0] <= b[0] + b[2] + 1e-6 && p[1] >= b[1] - 1e-6 && p[1] <= b[1] + b[3] + 1e-6; }
    // the circle through the shared molecules best fitting the other members' places Q, on the side of the main they are
    // drawn on (inner: inside it): one at P, its circle O: the centre at P + r v, v outward from O's circle (inward when
    // inner, r under O's), turned off O's radius through P only as far as the second crossing stays in P's box; two at
    // P1, P2: the centre on their bisector, never past O's centre on the members' side, so the members' arc stays the
    // one outside O (inner: inside it), the longer arc tried first
    function joinCircle(J, Q, inner) {
      var P = J.pts, O = circleOf(list()[J.on[0]]);
      var cost = function (Cc) { var s = 0; Q.forEach(function (q) { var e = Math.hypot(q[0] - Cc[0], q[1] - Cc[1]) - Cc[2]; s += e * e; }); return s; };
      var best1 = function (f, lo, hi) {   // the parameter in [lo, hi] giving the least cost of circle f(x)
        var bx = lo, bc = Infinity;
        for (var k = 0; k <= 60; k++) { var x = lo + (hi - lo) * k / 60, v = cost(f(x)); if (v < bc) { bc = v; bx = x; } }
        var w = (hi - lo) / 60;
        for (var g = 0; g < 40; g++) { var x1 = Math.max(lo, bx - w), x2 = Math.min(hi, bx + w), m1 = x1 + (x2 - x1) / 3, m2 = x2 - (x2 - x1) / 3; if (cost(f(m1)) < cost(f(m2))) x2 = m2; else x1 = m1; bx = (x1 + x2) / 2; w = (x2 - x1) / 2; }
        return bx;
      };
      var sp = spreadOf(Q.concat(P)), big = Math.max(50, 4 * sp.max + 4 * O[2]);
      if (P.length === 2) {
        var m = [(P[0][0] + P[1][0]) / 2, (P[0][1] + P[1][1]) / 2], h = Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]) / 2;
        if (h < 1e-6) return null;
        var nrm = [-(P[1][1] - P[0][1]) / (2 * h), (P[1][0] - P[0][0]) / (2 * h)];
        if (((m[0] - O[0]) * nrm[0] + (m[1] - O[1]) * nrm[1] < 0) !== !!inner) nrm = [-nrm[0], -nrm[1]];   // towards the members' side: away from the first circle, or into it
        var f2 = function (t) { return [m[0] + t * nrm[0], m[1] + t * nrm[1], Math.hypot(h, t)]; };
        // t: the centre's place on the bisector, the members' arc the longer the greater t. Its bound D: the centre at O's
        // projection on the bisector (past it the arc outside O and the arc inside swap): outer t > -D, inner t < D
        var D = Math.abs((O[0] - m[0]) * nrm[0] + (O[1] - m[1]) * nrm[1]) * 0.98, lo = inner ? -big : -D, hi = inner ? D : big;
        var x2 = best1(f2, 0, hi), xn = best1(f2, lo, 0);   // t >= 0: the members on the longer arc; t < 0 (the centre across the chord): the shorter one, kept only where it fits better
        if (cost(f2(xn)) < cost(f2(x2)) - 1e-9) x2 = xn;
        var ok2 = function (Cc) { var d = (Cc[0] - m[0]) * nrm[0] + (Cc[1] - m[1]) * nrm[1]; return d > lo - 1e-6 && d < hi + 1e-6; };
        // grown for room: the members' arc made longer, a centre across the chord taken to the members' side
        return { f: f2, x: x2, ok: ok2, grow: function (x, R) { if (R <= Math.hypot(h, x) + 1e-6) return x; var s = Math.sqrt(R * R - h * h); return x >= s || s > hi ? x : s; } };
      }
      var P0 = P[0], u = Math.atan2(P0[1] - O[1], P0[0] - O[0]) + (inner ? Math.PI : 0), b = boxOf(J.fix[0]);
      var at = function (th, r) { return [P0[0] + r * Math.cos(th), P0[1] + r * Math.sin(th), r]; };
      var rOf = function (th) { return best1(function (r) { return at(th, r); }, 1, inner ? 0.98 * O[2] : big); };   // inner: under O's radius, else it holds O
      var okTh = function (th, r) { return Math.abs(wrapPi(th - u)) < Math.PI / 2 && (!inner || r < O[2]) && inBox(b, crossing(O, at(th, r), P0)); };
      var tb = u, cb = Infinity;
      for (var k = -45; k <= 45; k++) { var th = u + k * Math.PI / 180, r = rOf(th); if (!okTh(th, r)) continue; var v = cost(at(th, r)); if (v < cb - 1e-9) { cb = v; tb = th; } }
      var f1 = function (r) { return at(tb, r); };
      return { f: f1, x: rOf(tb), th: tb, ok: function (Cc) { return okTh(tb, Cc[2]); }, grow: function (x, R) { return Math.max(x, R); } };
    }
    // a joined circle in place (A2, A3 with the crossing items fixed): one shared process goes to placeCross; else its
    // members at their angles round it, the processes in their gaps, pushed apart for room, grown (up to twice) where
    // pushing finds none; two crossing points whose members' angles do not run one way round it: placeCross; one shared
    // molecule: the even spread turned so it sits where it is; null: not offered
    function placeJoin(J) {
      var order = J.ms, fixed = J.fix, rest = order.filter(function (i) { return fixed.indexOf(i) < 0; }), inner = innerOf(J, rest);
      if (J.fix.length === 1 && isProc(J.fix[0])) return placeCross(J, inner);
      var mols = rest.filter(function (i) { return !isProc(i); }), Q = (mols.length + fixed.length >= 3 ? mols : rest).map(centre);
      var K = joinCircle(J, Q, inner);
      if (!K) return null;
      var posAt = function (i) { var k = fixed.indexOf(i); return k >= 0 && isProc(i) && J.pts.length === fixed.length ? J.pts[k] : centre(i); };   // a crossing process by its crossing point, on the new circle
      // the way the members run round C (js: the indexes read, in the loop's order); the step from one crossing item to the
      // other, the open stretch, may be the long way round (members on a shorter arc: an inner circle's centre across the chord)
      var wayAt = function (A, js) {
        if (js.length < 3) return 0;
        var d = [];
        js.forEach(function (j, q) { var k = js[(q + 1) % js.length]; if (fixed.length === 2 && fixed.indexOf(order[j]) >= 0 && fixed.indexOf(order[k]) >= 0) return; d.push(wrapPi(A[k] - A[j])); });
        var tot = d.reduce(function (p, v) { return p + Math.abs(v); }, 0);
        return tot > 2 * Math.PI + 1e-6 ? 0 : d.every(function (v) { return v > 1e-6; }) ? 1 : d.every(function (v) { return v < -1e-6; }) ? -1 : 0;
      };
      var tryAt = function (x) {
        var C = K.f(x), A = order.map(function (i) { return angleOf(C, posAt(i)); }), fix = order.map(function (i) { return fixed.indexOf(i) >= 0; });
        var js = order.map(function (i, j) { return j; }), sg = wayAt(A, js) || wayAt(A, js.filter(function (j) { return !isProc(order[j]) || fix[j]; }));   // else by the molecules and the crossing points
        if (!sg) return null;
        var A2 = gapsIn(order, A, sg, fix);
        if (!A2) return null;
        var A3 = push(order, A2, fix, C, sg, order.map(function (i) { return fixed.indexOf(i) >= 0; }));
        if (!A3) return null;
        if (fixed.length === 2 && J.pts.length === 2) {   // the open stretch between them on the main's other side from the members: no member there (one process: the process itself)
          var O = circleOf(list()[J.on[0]]), j1 = order.indexOf(fixed[0]), j2 = order.indexOf(fixed[1]), a1 = A3[j1], a2 = A3[j2];
          var mid = function (x, y) { return x + wrapUp(sg * (y - x)) / 2 * sg; }, inO = function (x, y) { var q = mid(x, y); return Math.hypot(C[0] + C[2] * Math.cos(q) - O[0], C[1] + C[2] * Math.sin(q) - O[1]) < O[2]; };
          var open = (j2 === (j1 + 1) % order.length) ? [a1, a2] : (j1 === (j2 + 1) % order.length) ? [a2, a1] : null;
          if (!open || inO(open[0], open[1]) === inner) return null;
        }
        return { C: C, A: A3 };
      };
      var need = rmin(order, order.map(function (i) { return angleOf(K.f(K.x), centre(i)); }), true), x0 = K.grow(K.x, need), res = null;
      [1, 1.25, 1.5, 2].some(function (g) { var x = K.grow(x0, K.f(x0)[2] * g); if (!K.ok(K.f(x))) return false; res = tryAt(x); return !!res; });
      if (res) {
        var at = {}, stay = {};
        order.forEach(function (i, j) { var id = nodes2[i].id; at[id] = res.A[j]; var q = spot(res.C, i, res.A[j]), o = centre(i); if (fixed.indexOf(i) >= 0 || Math.hypot(q[0] - o[0], q[1] - o[1]) < 0.01) stay[id] = 1; });
        return { C: res.C.map(function (v) { return +fmt(v); }), at: at, stay: stay };
      }
      if (J.pts.length === 2) return placeCross(J, inner);   // two crossing points: the rest round the members' side
      if (fixed.length !== 1 || J.pts.length !== 1) return null;
      // the even spread: today's angles, run the way the loop is drawn, turned so the shared molecule stays where it is
      // (its circle's centre on the far side of it), the second crossing kept in its box
      var cs = order.map(centre), sp = spreadOf(cs), A = spread(order), sg = wayOf(order, sp.c) || 1, P0 = centre(fixed[0]), jf = order.indexOf(fixed[0]);
      if (sg < 0) A = A.map(function (a) { return Math.PI - a; });
      var O = circleOf(list()[J.on[0]]), u = Math.atan2(P0[1] - O[1], P0[0] - O[0]) + (inner ? Math.PI : 0), b = boxOf(fixed[0]), best = null;
      var steps = [wrapPi(u + Math.PI - A[jf])];
      steps.forEach(function (dl) {
        var A1 = A.map(function (a) { return a + dl; }), r = Math.max(rmin(order, A1), pairMin(order, A1)), th = A1[jf] + Math.PI, C = [P0[0] + r * Math.cos(th), P0[1] + r * Math.sin(th), r];
        if (Math.abs(wrapPi(th - u)) >= Math.PI / 2 || (inner && r >= O[2]) || !inBox(b, crossing(O, C, P0))) return;
        var cost = Math.abs(wrapPi(th - u));
        if (!best || cost < best.cost - 1e-9) best = { cost: cost, A: A1, C: C };
      });
      if (!best) return null;
      var at2 = {}, turn = {}, stay2 = {};
      order.forEach(function (i, j) { var id = nodes2[i].id; at2[id] = best.A[j]; turn[id] = wrapPi(best.A[j] - angleOf(best.C, cs[j])); });
      stay2[nodes2[fixed[0]].id] = 1;
      return { C: best.C.map(function (v) { return +fmt(v); }), at: at2, turn: turn, stay: stay2 };
    }
    // a joined circle through its two crossing points on its main (circles-spaces.md, rules 6 and 7): one shared process's
    // two ports, or the points of two crossing items neighbours in the loop (a molecule's centre, a process's port). Its
    // centre on the points' bisector (the main's radius through their middle when both are on it), outside the main; the crossing items where they are, the other
    // members round the rest of the circle in the loop's order at their even angles; the radius about the other members' spread, grown (up to twice) for room.
    // inner: the members drawn inside the main, the centre on that radius inside it
    function placeCross(J, inner) {
      var order = J.ms, n = order.length, f1 = order.indexOf(J.fix[0]), f2 = order.indexOf(J.fix[J.fix.length - 1]), two = f1 !== f2, P1 = J.pts[0], P2 = J.pts[1];
      if (J.pts.length !== 2 || f1 < 0 || f2 < 0 || (two && f2 !== (f1 + 1) % n)) return null;
      var O = circleOf(list()[J.on[0]]), mid = [(P1[0] + P2[0]) / 2, (P1[1] + P2[1]) / 2], h = Math.hypot(P2[0] - P1[0], P2[1] - P1[1]) / 2;
      if (h < 1e-6) return null;
      // the centre on the points' bisector, away from O's centre (inner: towards it): the main's radius through their
      // middle when both lie on the main, the bisector still when a crossing port is off it (a shared process held on
      // its main by its other port)
      var u = [-(P2[1] - P1[1]) / (2 * h), (P2[0] - P1[0]) / (2 * h)], lu = (mid[0] - O[0]) * u[0] + (mid[1] - O[1]) * u[1];
      if (lu < 0) { u = [-u[0], -u[1]]; lu = -lu; }
      if (lu < 1e-6) return null;
      if (inner) u = [-u[0], -u[1]];
      var isF = function (j) { return j === f1 || j === f2; }, m = two ? n - 1 : n;   // m: the gaps round the rest of the circle
      var rest = order.filter(function (i, j) { return !isF(j); }), r0 = Math.max(spreadOf(rest.map(centre)).mean, 2 * h, 40), res = null;
      var tryAt = function (r) {
        var t = Math.sqrt(Math.max(0, r * r - h * h)), C = [mid[0] + t * u[0], mid[1] + t * u[1], r], a0 = angleOf(C, mid), b = Math.asin(Math.min(1, h / r));
        if (inner && t >= lu) return null;   // past the main's centre the arc inside it is the other one
        var sg = wrapPi(angleOf(C, P2) - a0) >= 0 ? 1 : -1, A = new Array(n), fix = order.map(function (i, j) { return isF(j); });   // P2: the point the loop leaves by
        A[f1] = two ? a0 - sg * b : a0; A[f2] = two ? a0 + sg * b : a0;
        for (var k = 1; k <= n - (two ? 2 : 1); k++) A[(f2 + k) % n] = a0 + sg * (b + (2 * Math.PI - 2 * b) * k / m);
        if (rmin(order, A, true) > r + 0.01) return null;
        var A3 = push(order, A, fix, C, sg);
        return A3 ? { C: C, A: A3 } : null;
      };
      [1, 1.25, 1.5, 2].some(function (g) { res = tryAt(r0 * g); return !!res; });
      if (!res) return null;
      var at = {}, stay = {};
      order.forEach(function (i, j) { at[nodes2[i].id] = res.A[j]; });
      J.fix.forEach(function (i) { stay[nodes2[i].id] = 1; });
      return { C: res.C.map(function (v) { return +fmt(v); }), at: at, stay: stay };
    }
    // the plan Make a circle follows for a loop: the members and how they are placed, or null where none is made (C4)
    function planFor(order) {
      var J = joinOf(order);
      if (!J) return null;
      if (!J.fix.length) { var ms = J.ms; return { ms: ms, how: placeIn(ms) || placeEven(ms) }; }
      var how = placeJoin(J);
      return how ? { ms: J.ms, how: how } : null;
    }
    function make(kept) {   // kept: the loop found at the right-click (point 18), so the menu's preview and the circle agree
      var order = kept ? kept.slice() : loopFor(shared.selN.slice());
      lit = null;
      if (!order) return;
      var pl = planFor(order);
      if (!pl) return;
      var how = pl.how, C = how.C;
      var c = { id: '', x: C[0], y: C[1], r: C[2], m: pl.ms.map(function (i) { return nodes2[i].id; }) }, ids = c.m.slice();
      commit(null, { name: 'made a circle', sel: ids, parsed: true, write: function () {
        settle(c, C, null, how.at, how);   // the riders measured from where the members are before they move
        var L = list(); L.push(c); save(L);   // kept before the step's follow-ups read it (grow); no member taken off another circle (C1)
      } });
      sel = -1; paint();
    }

    // ---- following the file: after every reading (an undo, a redo, a change), each circle found again: as the file has it
    // when every member is on it; else fitted again through its members (three points or more); else the members still on
    // it kept, the others let go; a circle whose members are all elsewhere dropped (the file's undo brings it back)
    function follow() {
      if (busy || !active()) return;
      var L = list(), ix = idx(), ch = false;
      var gone = [];
      L.forEach(function (c) {
        var ms = c.m.filter(function (id) { return ix[id] != null; }), sh = sharedIn(c, L), onC = function (C, id, c) { return onAs(c, C, ix[id], true, sh); };
        if (!ms.length && c.m.length) { gone.push(c); ch = true; return; }   // its last members deleted or cut: the circle goes with them (an empty one of Add circle stays)
        if (ms.length !== c.m.length) { c.m = ms; ch = true; }
        if (ms.every(function (id) { return onC(circleOf(c), id, c); })) return;
        var own = {}; ms.forEach(function (id) { if (!sh[id]) own[ix[id]] = 1; });
        var P = [], Px = []; ms.forEach(function (id) {   // Px: the points a member sits on exactly, a molecule's centre and a shared process's crossing ports (the ports its own members' lines meet); P: those and the other processes' side middles, the form written
          var i = ix[id], q = sh[id] && isProc(i) ? portsNow(i, own) : null, rs = q ? crossRoles(ms, id, ms.filter(function (o) { return sh[o]; }), own) : null, o = q ? Object.keys(q).filter(function (r) { return rs[r]; }).map(function (r) { return q[r]; }) : onPts(circleOf(c), i, 0, true);
          P = P.concat(o); if (q || !isProc(i)) Px = Px.concat(o);
        });
        var okF = function (F) { return F && ms.every(function (id) { return onAs(c, F, ix[id], false, sh); }); }, F = Px.length >= 3 ? fit(Px) : null;
        if (!okF(F)) F = fit(P);
        if (okF(F)) {
          c.x = +F[0].toFixed(2); c.y = +F[1].toFixed(2); c.r = +F[2].toFixed(2); ch = true;
          return;
        }
        var keep = ms.filter(function (id) { return onC(circleOf(c), id, c); });
        if (keep.length) { if (keep.length !== ms.length) { c.m = keep; ch = true; } }
        else { gone.push(c); ch = true; }   // dropped (the file's undo brings it back)
      });
      L = L.filter(function (c) { return gone.indexOf(c) < 0; });
      if (ch) save(L);
    }
    // a member made larger: its circle grown to the new smallest radius, in the same step (commit); a main grown carries its
    // dependent before the dependent is looked at (list order), a dependent grows round its joint (keepJoint)
    function grow() {
      if (!active()) return;
      var L = list(), ch = false;
      L.forEach(function (c, k) {
        var ms = memberIdx(c);
        if (!ms.length) return;
        var A = ms.map(function (i) { return angleOf(circleOf(c), centre(i)); }), need = rmin(ms, A);
        if (need <= c.r + 0.01) return;
        var J = keepJoint(k, L, [c.x, c.y, need], false);
        settle(c, J.C, circleOf(c), J.At); ch = true;
        carryOn(L);
      });
      if (ch) save(L);
    }

    // ---- the circle's own lines (rail.md, rule 1): those between neighbouring members while every member sits on it; their
    // bend points neither drawn nor taken (core.js bendLocks), and after any change laid back along the circle, in its step
    var ownKey, ownSet;   // set in __run1; ownSet: line id -> the index of the circle it is laid along
    function owned() {
      if (!active()) return ownSet = new Map();
      if (ownKey === shared.text) return ownSet;
      ownKey = shared.text; ownSet = new Map();
      var ix = idx();
      list().forEach(function (c, k) {
        var C = circleOf(c), ms = c.m.map(function (id) { return ix[id]; }).filter(function (i) { return i != null; });
        var sh = sharedIn(c);
        if (!ms.length || !ms.every(function (i) { return onAs(c, C, i, false, sh); })) return;
        lines(ms, C, c).forEach(function (id) { ownSet.set(id, k); });
      });
      return ownSet;
    }
    function keep() {
      if (!active() || busy) return;
      var L = list(), ix = idx(), ch = false;
      L.forEach(function (c) {
        var C = circleOf(c), ms = c.m.map(function (id) { return ix[id]; }).filter(function (i) { return i != null; });
        var sh = sharedIn(c, L);
        if (!ms.length || !ms.every(function (i) { return onAs(c, C, i, true, sh); })) return;
        if (!ms.every(function (i) { return onAs(c, C, i, false, sh); })) { settle(c, C, C); ch = true; ix = idx(); return; }   // a process's ends set level or upright by the edit: laid on the circle again, its lines with them
        var ids = lines(ms, C, c);
        if (!ids.length) return;
        var t2 = sbJs.circle(shared.text, ids, { C: C });
        if (t2 && t2 !== shared.text) { settle(c, C, C); ch = true; ix = idx(); }
      });
      if (ch) save(L);
    }

    // ---- drawing (core.js paint)
    // the stretches of circle c (k, at C) the ring is drawn on, as [from, to] angles running clockwise: between
    // neighbouring members not joined by a line of its own, each end taken back to where the circle leaves the member's
    // box; the whole ring for an empty circle or while the circle itself is dragged (its members not yet where it is)
    function ringGaps(c, k, C, whole) {
      var TAU = 2 * Math.PI, ix = idx(), ms = c.m.map(function (id) { return ix[id]; }).filter(function (i) { return i != null; });
      if (whole || !ms.length) return [[0, TAU]];
      var own = owned(), joined = {}, nd = nDrag && nDrag.n != null && mv && mv.n && mv.n.size === 1 ? nDrag : null;
      if (nd && k === snapAt && ms.indexOf(nd.n) < 0) ms = ms.concat([nd.n]);   // a node caught on this circle: its gap made already, where it is shown
      var pz = shared.poseNow, liveBox = function (i) { var b = boxOf(i); return pz && pz[i] ? pz[i].box : nd && i === nd.n ? [b[0] + (nd.dx || 0), b[1] + (nd.dy || 0), b[2], b[3]] : b; };   // a node dragged or posed: where it is shown, not where the file has it, so the gap goes with it   // a node dragged: where it is shown, not where the file has it, so the gap goes with it
      edges2.forEach(function (e) { if (own.get(e.id) === k && e.s != null && e.t != null) { joined[e.s + ',' + e.t] = joined[e.t + ',' + e.s] = 1; } });
      var A = ms.map(function (i) { var b = liveBox(i); return { i: i, a: angleOf(C, [b[0] + b[2] / 2, b[1] + b[3] / 2]) }; }).sort(function (p, q) { return p.a - q.a; });
      var leave = function (i, a, dir) {   // how far round from angle a the circle stays inside member i's box (2 past it)
        var b = liveBox(i), m = 2, inBox = function (t) { var x = C[0] + C[2] * Math.cos(a + dir * t), y = C[1] + C[2] * Math.sin(a + dir * t); return x >= b[0] - m && x <= b[0] + b[2] + m && y >= b[1] - m && y <= b[1] + b[3] + m; };
        if (!inBox(0)) return 0;
        var lo = 0, hi = Math.PI / 2;
        for (var n = 0; n < 24; n++) { var t = (lo + hi) / 2; if (inBox(t)) lo = t; else hi = t; }
        return hi;
      };
      var out = [];
      A.forEach(function (p, j) {
        var q = A[(j + 1) % A.length];
        var span = q.a + (j + 1 >= A.length ? TAU : 0) - p.a;
        if (A.length > 1 && joined[p.i + ',' + q.i] && span <= Math.PI + 1e-9) return;   // covered by its line, which lies on the shorter way round (ringIds): of two members, the other stretch stays drawn
        var from = p.a + leave(p.i, p.a, 1), to = q.a + (j + 1 >= A.length ? TAU : 0) - leave(q.i, q.a, -1);
        if (to - from > 1e-3) out.push([from, to]);
      });
      return out;
    }
    function marks(out, over) {
      if (!active()) { if (sel >= 0) sel = -1; propsMark([]); return; }
      if (selKey !== mapKey()) { sel = -1; selKey = mapKey(); }   // another map: nothing of the last one selected
      if (sel >= 0 && (shared.selN.length || shared.selE.length || shared.selP.length || shared.svSel)) sel = -1;   // something else selected: let go
      var L = list(), under = [];
      if (sel >= L.length) sel = -1;
      L.forEach(function (c, k) {
        var sh = (drag && drag.as && drag.as[c.id]) || (nDrag && mv && shared.ringAs && shared.ringAs[c.id]);   // a dependent shown carried or fitted again (depGhosts, depPose)
        var C = drag && drag.k === k ? drag.C : sh || circleOf(c), X = sx(C[0]), Yc = sy(C[1]), R = C[2] * V.z;
        var caught = k === snapAt && !!nDrag && !(railed1 && railed1.k === k);   // a node coming onto it, not a member sliding on it; only while the drag runs (Esc ends it with no drop)
        if (k === sel || caught || k === hov) under.push('<circle class="' + (k === sel || caught ? 'm2-ed-ringsel' : 'm2-ed-ringhov') + '" cx="' + f1(C[0]) + '" cy="' + f1(C[1]) + '" r="' + f1(C[2]) + '" stroke-width="8"/>');   // the band behind the members and lines, 8 map units wide: it grows and shrinks with the zoom, as the map's lines do
        over.push('<circle class="m2-ed-ring" cx="' + f1(X) + '" cy="' + f1(Yc) + '" r="' + f1(R) + '"/>');   // the whole circle, not drawn (its place, read by the tests)
        var pz = shared.poseNow, shown = !!pz && c.m.some(function (id) { var i = idx()[id]; return i != null && !!pz[i]; });   // its members posed where the circle is shown: its gaps between them there
        var gw = ' fill="none" stroke-width="' + f1(1.5 / V.z) + '" stroke-dasharray="' + f1(5 / V.z) + ' ' + f1(4 / V.z) + '"/>';   // 1.5 px dashed 5 4 on the screen, given in map units
        ringGaps(c, k, C, ((drag && drag.k === k) || !!sh) && !shown).forEach(function (g) {   // drawn only where no line of its own and no member covers it; in the drawing, under every node and line, so nothing on the map is crossed by it (putUnder)
          if (g[1] - g[0] >= 2 * Math.PI - 1e-6) { under.push('<circle class="m2-ed-ringgap" cx="' + f1(C[0]) + '" cy="' + f1(C[1]) + '" r="' + f1(C[2]) + '"' + gw); return; }
          var p0 = [C[0] + C[2] * Math.cos(g[0]), C[1] + C[2] * Math.sin(g[0])], p1 = [C[0] + C[2] * Math.cos(g[1]), C[1] + C[2] * Math.sin(g[1])];
          under.push('<path class="m2-ed-ringgap" d="M' + f1(p0[0]) + ' ' + f1(p0[1]) + 'A' + f1(C[2]) + ' ' + f1(C[2]) + ' 0 ' + (g[1] - g[0] > Math.PI ? 1 : 0) + ' 1 ' + f1(p1[0]) + ' ' + f1(p1[1]) + '"' + gw);
        });
        if (k === sel) {   // the four corner handles of its square (the side ones would lie on members where the circle runs level or upright)
          var hs = Math.max(2, HANDLE * V.z), o = 3.3 * V.z, L0 = sx(C[0] - C[2]) - o, T0 = sy(C[1] - C[2]) - o, R0 = sx(C[0] + C[2]) + o, B0 = sy(C[1] + C[2]) + o;
          [[L0, T0], [R0, T0], [L0, B0], [R0, B0]].forEach(function (q) { over.push('<rect class="m2-ed-handle" x="' + f1(q[0] - hs / 2) + '" y="' + f1(q[1] - hs / 2) + '" width="' + f1(hs) + '" height="' + f1(hs) + '"/>'); });
        }
        if (drag && drag.k === k && drag.ghosts && !cpose) drag.ghosts.forEach(function (b) { over.push('<rect class="m2-ed-ghost" x="' + f1(sx(b[0])) + '" y="' + f1(sy(b[1])) + '" width="' + f1(b[2] * V.z) + '" height="' + f1(b[3] * V.z) + '"/>'); });
        if (drag && drag.k === k && drag.hd && drag.Q) over.push('<text class="m2-ed-cdiam" x="' + f1(sx(drag.Q[0]) + 14) + '" y="' + f1(sy(drag.Q[1]) + 22) + '">' + Math.round(2 * C[2]) + '</text>');   // the diameter by the pointer
      });
      if (lit && !document.querySelector('.m2-cx')) lit = null;   // the menu gone: nothing lit
      if (lit) { var ix0 = idx(); lit.forEach(function (id) { var i = ix0[id]; if (i == null) return; var bb = boxOf(i), o = 3; over.push('<rect class="m2-ed-ringlit" data-n="' + id + '" x="' + f1(sx(bb[0]) - o) + '" y="' + f1(sy(bb[1]) - o) + '" width="' + f1(bb[2] * V.z + 2 * o) + '" height="' + f1(bb[3] * V.z + 2 * o) + '" rx="3" stroke-width="' + f1(Math.max(2, 3 * V.z)) + '"/>'); }); }
      putUnder(under);
      propsMark(L);
    }
    // the bands and the ring's dashed stretches of marks() put into the drawing itself, in map units: above the compartments
    // and the picture behind the map, under every node and line, so the members sit on the band as on a rail and no ring
    // crosses a node, a label or a line; taken out at every paint (core.js paint)
    function putUnder(under) {
      var pic = V.img, g = under.length && pic && pic.querySelector && pic.querySelector('g[transform]');
      if (!g) return;
      var bg = {};
      nodes2.forEach(function (n) { if ((n.comp || n.kids.length) && n.shape.kind !== 'Complex') bg[n.id] = 1; });   // a compartment, or a holder that is not a complex
      var at = null;
      for (var e = g.firstElementChild; e; e = e.nextElementSibling) {
        var n = e.getAttribute('data-n'), ed = e.getAttribute('data-e');
        if (ed != null || (n != null && !bg[n.split('|')[0]])) { at = e; break; }
      }
      var u = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      u.setAttribute('class', 'm2-ed-under'); u.setAttribute('aria-hidden', 'true');
      u.innerHTML = under.join('');
      g.insertBefore(u, at);
    }
    // Properties of the selected circle (point 2): its own block after the editor's Properties, in its markup, so the
    // Edit window's style holds; Diameter typed (Enter or leaving the field, Esc puts it back), Smallest shown
    var blk, note;   // set in __run1
    function propsBlock() {
      if (blk && blk.isConnected) return blk;
      var p = document.querySelector('#m2-editwin .m2-ed-props:not(.m2-ed-pcircle)');   // the editor's Properties
      if (!p) return null;
      blk = document.createElement('div'); blk.className = 'm2-ed-props m2-ed-pcircle'; blk.hidden = true;
      blk.innerHTML = '<p>Properties</p><table class="m2-ed-ptab"><tbody>' +
        '<tr data-k="cdiam"><th><label for="m2-ed-cdiam">Diameter</label></th><td><input type="number" id="m2-ed-cdiam" step="1" min="1" max="20000"></td></tr>' +
        '<tr class="m2-ed-cheld" hidden><td colspan="2"></td></tr>' +   // held at the smallest: said under the field
        '<tr data-k="cstep"><th><label for="m2-ed-cstep">Ring step</label></th><td><input type="number" id="m2-ed-cstep" step="1" min="1" max="2000"></td></tr>' +   // the circle grid's step: its own once typed, emptied it follows Settings' Ring step again
        '<tr data-k="cmin"><th><label for="m2-ed-cmin">Smallest</label></th><td><input type="number" id="m2-ed-cmin" disabled></td></tr></tbody></table>';
      p.insertAdjacentElement('afterend', blk);
      var f = blk.querySelector('#m2-ed-cdiam');
      f.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); typed(); }
        else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); note = ''; propsMark(list(), true); f.blur(); }
      });
      f.addEventListener('change', typed);   // the field left
      var g = blk.querySelector('#m2-ed-cstep');
      g.addEventListener('keydown', function (e) {
        e.stopPropagation();
        if (e.key === 'Enter') { e.preventDefault(); stepTyped(); }
        else if (e.key === 'Escape') { e.preventDefault(); propsMark(list(), true); g.blur(); }
      });
      g.addEventListener('change', stepTyped);
      return blk;
    }
    function propsMark(L, all) {
      var B = propsBlock();
      if (!B) return;
      var c = sel >= 0 && L[sel];
      if (!c || !active()) { B.hidden = true; note = ''; return; }
      B.hidden = false;
      var f = B.querySelector('#m2-ed-cdiam'), d = String(Math.round(2 * c.r)), m = B.querySelector('.m2-ed-cheld');
      if ((all || document.activeElement !== f) && f.value !== d) f.value = d;
      B.querySelector('#m2-ed-cmin').value = String(Math.round(2 * floorOf(c) * 100) / 100);
      var g = B.querySelector('#m2-ed-cstep'), sv = String(+stepOf(c).toFixed(2));
      g.closest('tr').hidden = !ringsOn();   // the Ring step row with the circle grid, which follows the square grid
      if ((all || document.activeElement !== g) && g.value !== sv) g.value = sv;
      m.firstChild.textContent = note; m.hidden = !note;
    }
    function typed() {
      var L = list(), c = sel >= 0 && L[sel], f = blk && blk.querySelector('#m2-ed-cdiam');
      if (!c || !f) return;
      var d = Math.round(parseFloat(f.value)), fl = floorOf(c);
      if (!isFinite(d) || d <= 0) { propsMark(L, true); return; }
      if (d === Math.round(2 * c.r)) return;   // the same size (Enter, then the field left): nothing
      note = d / 2 < fl ? 'Held at the smallest.' : '';
      resizeTo(sel, [c.x, c.y, Math.max(fl, d / 2)], 'circle resized');
      propsMark(list(), true);
    }
    function stepTyped() {   // Ring step typed: kept with the circle, one undo step; emptied, it follows Grid size again
      var L = list(), c = sel >= 0 && L[sel], g = blk && blk.querySelector('#m2-ed-cstep');
      if (!c || !g) return;
      var v = g.value.trim() === '' ? 0 : Math.round(parseFloat(g.value) * 100) / 100;
      if (!isFinite(v) || v < 0) { propsMark(L, true); return; }
      v = v > 0 ? Math.min(2000, Math.max(1, v)) : 0;   // a step under 1 taken as 1: rings no denser than a map unit
      if (v === (c.step || 0)) { propsMark(L, true); return; }   // the same step: nothing (a typed step, even the one followed, is the circle's own from then on)
      if (v > 0) c.step = v; else delete c.step;
      change(L, 'ring step'); paint(); propsMark(list(), true);
    }
    // circle k to C ([x, y, r]): its members put on it, the nodes riding with them, one undo step
    function resizeTo(k, C, what, merge) {   // merge: a key's steps in a row one undo step
      var L = list(), c = L[k];
      if (!c) return;
      var J = keepJoint(k, L, C, what === 'circle moved'); C = J.C;
      if (Math.abs(C[0] - c.x) + Math.abs(C[1] - c.y) + Math.abs(C[2] - c.r) < 0.25) { paint(); return; }
      if (!memberIdx(c).length) { c.x = C[0]; c.y = C[1]; c.r = C[2]; change(L, what, merge); sel = k; paint(); return; }
      var O = circleOf(c);
      commit(null, { name: what, parsed: true, merge: !!merge, write: function () { settle(c, C, O, J.At); save(L); } });   // kept before the step's follow-ups read it (grow)
      sel = k; paint();
    }
    // ---- one main circle and its joined circles (notes/make-a-circle/main-circle.md, N1 to N7). Of two circles sharing a
    // member, the one earlier in the list is the main, the other its dependent. A dependent changed by a gesture of its own
    // (moved, resized, Diameter, grown) keeps its joint where it is (N5): moved, its centre follows and its size is the
    // distance to the joint; resized, its centre on the line from the joint through its centre. Never under its floor.
    // jointsOf(k, L) -> { m: k's main as an index (-1: none), ids: its joints }: the first circle before k holding a member
    // of k (a molecule or a process, a member of both: book/circles-spaces.md, rules 6 to 8). A process of another circle
    // beside k, joined to it by lines alone, joins nothing: those lines are free lines (rule 4)
    function jointsOf(k, L) {
      if (k == null || k < 0 || !L[k]) return { m: -1, ids: [] };
      for (var j = 0; j < k; j++) {
        var ids = L[j].m.filter(function (id) { return L[k].m.indexOf(id) >= 0; });
        if (ids.length) return { m: j, ids: ids };
      }
      return { m: -1, ids: [] };
    }
    function mainOf(k, L) { return jointsOf(k, L).m; }
    // the members of c held by an earlier circle of the list (all of the list for a circle not in it yet, Make a circle):
    // id -> 1. They are the earlier circle's: c passes through them and never moves them
    function sharedIn(c, L) {
      L = L || list();
      var o = {}, k = c.id ? L.findIndex(function (q) { return q.id === c.id; }) : -1, end = k < 0 ? L.length : k;
      for (var j = 0; j < end; j++) L[j].m.forEach(function (id) { if (c.m.indexOf(id) >= 0) o[id] = 1; });
      return o;
    }
    // crossOf(k, L) -> [{ key, id, role }]: the crossing points of circle k with its main (circles-spaces.md, rule 6): a shared
    // molecule's centre (role null), a shared process's port where a line of one of k's own members meets it (role 'in' or
    // 'out'): one shared process with lines in and out gives both
    function crossOf(k, L) {
      var J = jointsOf(k, L), ix = idx(), own = {}, out = [];
      if (J.m < 0) return out;
      L[k].m.forEach(function (id) { if (J.ids.indexOf(id) < 0 && ix[id] != null) own[ix[id]] = 1; });
      J.ids.forEach(function (id) {
        var i = ix[id];
        if (i == null) return;
        if (!isProc(i)) { out.push({ key: id, id: id, role: null }); return; }
        var rs = crossRoles(L[k].m, id, J.ids, own);
        ['in', 'out'].forEach(function (r) { if (rs[r]) out.push({ key: id + ':' + r, id: id, role: r }); });
      });
      return out;
    }
    // the roles of shared process id's crossing ports on the circle with members ms (held: its members held by its main,
    // own: its own members, index -> 1): its lines to its own members; a process at one end of a run of shared members, the
    // one port joinOf took, its line to its neighbour along the circle (a line in first)
    function crossRoles(ms, id, held, own) {
      var ix = idx(), i = ix[id], rs = rolesTo(i, own);
      if (held.length > 1) {
        var t = ms.indexOf(id), nb = {};
        [ms[(t + ms.length - 1) % ms.length], ms[(t + 1) % ms.length]].forEach(function (o) { if (held.indexOf(o) < 0 && ix[o] != null) nb[ix[o]] = 1; });
        var rn = rolesTo(i, nb);
        if (rn['in'] || rn.out) rs = rn['in'] ? { 'in': 1 } : { out: 1 };
      }
      return rs;
    }
    function rolesTo(i, to) {   // the roles ('in', 'out') of process i's lines to the nodes in to (index -> 1)
      var rs = {};
      edges2.forEach(function (e, q) { [0, 1].forEach(function (end) { if ((end ? e.t : e.s) !== i) return; var o = end ? e.s : e.t, r = hubEnd(q, end); if (o != null && to[o] && (r === 'in' || r === 'out')) rs[r] = 1; }); });
      return rs;
    }
    // process i's ports as its lines' ends have them: { in, out } (a role with no line: none); to (index -> 1): read on a
    // line to one of those nodes first (a crossing port is where the second circle's own line meets it, a port with two
    // lines may have two ends)
    function portsNow(i, to) {
      var p = centre(i), o = {}, by = {};
      edges2.forEach(function (e, q) { [0, 1].forEach(function (end) {
        if ((end ? e.t : e.s) !== i || !e.path) return;
        var r = hubEnd(q, end), mine = !!(to && to[end ? e.s : e.t]);
        if ((r === 'in' || r === 'out') && (!o[r] || (mine && !by[r]))) { o[r] = [p[0] + (num(e.path, end ? 'tx' : 'sx') || 0), p[1] + (num(e.path, end ? 'ty' : 'sy') || 0)]; by[r] = mine; }
      }); });
      return o;
    }
    // member i of circle c on C: a shared process (its main's) by its crossing ports on C, any other member on its rail
    // (rail) or on C (onIt); sh: sharedIn(c)
    function onAs(c, C, i, rail, sh) {
      if (!sh[nodes2[i].id] || !isProc(i)) return rail ? onRail(C, i) : onIt(C, i);
      var own = {}, P;
      memberIdx(c).forEach(function (j) { if (!sh[nodes2[j].id]) own[j] = 1; });
      P = portsNow(i, own);
      var rs = crossRoles(c.m, nodes2[i].id, c.m.filter(function (id) { return sh[id]; }), own);
      return ['in', 'out'].every(function (r) { return !rs[r] || (P[r] && off(C, P[r]) <= Math.max(TOL, 1)); });
    }
    // process i's ports were it placed at angle a on circle M (its main, whose own lines are ids): { in, out }
    function portsOn(i, M, a, ids) {
      var o = {}, p0 = centre(i), p = spot(M, i, a);
      procEnds(i, a, M, ids).forEach(function (q) { var r = hubEnd(q.k, q.end); if ((r === 'in' || r === 'out') && !o[r]) { var w = [p0[0] + q.to[0], p0[1] + q.to[1]]; o[r] = off(M, w) < 0.01 ? w : [p[0] + q.to[0], p[1] + q.to[1]]; } });   // a bent antenna's tip on M, a straight one's from the new centre
      return o;
    }
    // crossing point x now, or (M, a) with its member at angle a on its main's circle M (a slide, the main dragged)
    function crossAt(x, M, a, mainK) {
      var i = idx()[x.id];
      if (i == null) return null;
      if (!M) return x.role ? portsNow(i)[x.role] || centre(i) : centre(i);
      if (!x.role) return spot(M, i, a);
      var L = list(), c = L[mainK], ids = c ? lines(memberIdx(c), circleOf(c), c) : [];
      return portsOn(i, M, a, ids)[x.role] || spot(M, i, a);
    }
    // keepJoint(k, L, C, moved) -> { C, At }: circle k asked to become C, as its crossing points allow (rules 6 to 8). Two
    // (N3, N5): its centre on their bisector, on its side; moved, the point of it nearest the centre asked, the radius the
    // distance to them; resized, the radius asked; one: turned round it; never under its floor. At: none (the shared stay)
    function keepJoint(k, L, C, moved) {
      var m = mainOf(k, L), c = L[k], X = m < 0 ? [] : crossOf(k, L);
      if (!X.length || X.length > 2) return { C: C, At: null };
      var Q = X.map(function (x) { return crossAt(x); }), fl = floorOf(c), Cn;
      if (Q.some(function (q) { return !q; })) return { C: C, At: null };
      if (Q.length === 2) {
        var P1 = Q[0], P2 = Q[1], mid = [(P1[0] + P2[0]) / 2, (P1[1] + P2[1]) / 2], h = Math.hypot(P2[0] - P1[0], P2[1] - P1[1]) / 2;
        if (h < 1e-6) return { C: C, At: null };
        var n = [-(P2[1] - P1[1]) / (2 * h), (P2[0] - P1[0]) / (2 * h)];
        if ((c.x - mid[0]) * n[0] + (c.y - mid[1]) * n[1] < 0) n = [-n[0], -n[1]];   // its own side of the chord
        var t0 = Math.sqrt(Math.max(0, fl * fl - h * h)), t = moved ? (C[0] - mid[0]) * n[0] + (C[1] - mid[1]) * n[1] : Math.sqrt(Math.max(0, C[2] * C[2] - h * h));
        t = Math.max(t0, t);
        Cn = [mid[0] + t * n[0], mid[1] + t * n[1], Math.hypot(h, t)];
      } else {
        var P = Q[0], u = moved ? [C[0] - P[0], C[1] - P[1]] : [c.x - P[0], c.y - P[1]], d = Math.hypot(u[0], u[1]);
        if (d < 1e-6) { u = [c.x - P[0], c.y - P[1]]; d = Math.hypot(u[0], u[1]) || 1; }
        var r = Math.max(fl, moved ? d : C[2]);
        Cn = [P[0] + u[0] / d * r, P[1] + u[1] / d * r, r];
      }
      return { C: Cn.map(function (v) { return +fmt(v); }), At: null };
    }
    // a dependent c fitted again through its two crossing points (main-circle.md N3; circles-spaces.md rule 8, changed on
    // the owner's recording of citrulline on the urea and citrulline-NO circles), moved from P to N
    // (crossing key -> point): of the circles through both, the one its own members sit closest to where they are (the
    // centre on the chord's bisector, on its side, the radius at most three times the old), so the far side stays put;
    // turned and scaled with the chord (the old rule) when it has no own member, both points are one process's ports, or both moved (the main moved or resized). Under its floor fl the circle of radius
    // fl through both (held: the end that moved stops there, floorHold). -> { C, At: its own members' angles from the new
    // centre, held, sc: the radius's scale } or null. Its shared members stay (sharedIn)
    function refit(c, P, N, fl) {
      var ks = Object.keys(P), a0 = P[ks[0]], b0 = P[ks[1]], a1 = N[ks[0]], b1 = N[ks[1]];
      var v0 = [b0[0] - a0[0], b0[1] - a0[1]], v1 = [b1[0] - a1[0], b1[1] - a1[1]], l0 = Math.hypot(v0[0], v0[1]), l1 = Math.hypot(v1[0], v1[1]);
      if (l0 < 1e-6 || l1 < 1e-6) return null;
      var sc = l1 / l0, t = Math.atan2(v1[1], v1[0]) - Math.atan2(v0[1], v0[0]), co = Math.cos(t) * sc, si = Math.sin(t) * sc, w = [c.x - a0[0], c.y - a0[1]];
      var C = [a1[0] + w[0] * co - w[1] * si, a1[1] + w[0] * si + w[1] * co, c.r * sc];
      var ix0 = idx(), sh0 = sharedIn(c), Q = c.m.filter(function (id) { return ix0[id] != null && !sh0[id]; }).map(function (id) { return centre(ix0[id]); });
      var still = function (k) { return Math.hypot(N[k][0] - P[k][0], N[k][1] - P[k][1]) < 0.01; };
      if (ks[0].split(':')[0] === ks[1].split(':')[0] || still(ks[0]) === still(ks[1])) Q = [];   // one shared process's two ports (their distance kept, the circle goes round with it), or both points moved (the main moved or resized: carried as one picture): rule 8's turn and scale
      if (Q.length) C = steady(C, a1, b1, v1, l1, Q, c.r);
      var held = C[2] < fl - 0.01;
      if (held) {
        var m = [(a1[0] + b1[0]) / 2, (a1[1] + b1[1]) / 2], h = l1 / 2, n = [-v1[1] / l1, v1[0] / l1];
        if ((C[0] - m[0]) * n[0] + (C[1] - m[1]) * n[1] < 0) n = [-n[0], -n[1]];
        var r = Math.max(fl, h), e = Math.sqrt(Math.max(0, r * r - h * h));
        C = [m[0] + e * n[0], m[1] + e * n[1], r];
      }
      C = C.map(function (v) { return +fmt(v); });
      var ix = idx(), O = circleOf(c), At = {}, sh = sharedIn(c), own = Q.length > 0;
      c.m.forEach(function (id) {
        var i = ix[id];
        if (i == null || sh[id]) return;
        At[id] = own ? angleOf(C, centre(i)) : angleOf(O, centre(i)) + t;
      });
      return { C: C, At: At, held: held, sc: C[2] / c.r };
    }
    // the circle through a and b (chord v, length l) its own members' points Q lie closest to (least squares of their
    // distance off it), its centre on the bisector on the side of S (the chord's own fit), its radius at most 3 r0
    function steady(S, a, b, v, l, Q, r0) {
      var m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], h = l / 2, n = [-v[1] / l, v[0] / l];
      var eS = (S[0] - m[0]) * n[0] + (S[1] - m[1]) * n[1], sg = eS < 0 ? -1 : 1, top = Math.sqrt(Math.max(0, 9 * r0 * r0 - h * h));
      var cost = function (e) { var x = m[0] + e * n[0], y = m[1] + e * n[1], r = Math.hypot(h, e), s = 0; Q.forEach(function (q) { var d = Math.hypot(q[0] - x, q[1] - y) - r; s += d * d; }); return s; };
      var lo = sg > 0 ? 0 : -top, hi = sg > 0 ? top : 0, N = 240, best = eS, bc = Infinity;
      if (hi - lo < 1e-6) return S;
      for (var k = 0; k <= N; k++) { var e = lo + (hi - lo) * k / N, f = cost(e); if (f < bc) { bc = f; best = e; } }
      var st = (hi - lo) / N, x0 = Math.max(lo, best - st), x1 = Math.min(hi, best + st);
      for (var g = 0; g < 40; g++) { var p1 = x0 + (x1 - x0) / 3, p2 = x1 - (x1 - x0) / 3; if (cost(p1) <= cost(p2)) x1 = p2; else x0 = p1; }
      best = (x0 + x1) / 2;
      return [m[0] + best * n[0], m[1] + best * n[1], Math.hypot(h, best)];
    }
    // circle c's refit (its crossing points X) with member id at angle a on its main k's circle M, the other crossing
    // points where they are; null when c has not two. fl: c's floor when known (floorOf, fixed while a drag runs)
    function refitAt(c, X, id, M, a, k, fl) {
      if (X.length !== 2 || !X.some(function (x) { return x.id === id; })) return null;
      var P = {}, N = {};
      X.forEach(function (x) { P[x.key] = crossAt(x); N[x.key] = x.id === id ? crossAt(x, M, a, k) : P[x.key]; });
      if (X.some(function (x) { return !P[x.key] || !N[x.key]; })) return null;
      return refit(c, P, N, fl != null ? fl : floorOf(c));
    }
    // member i, a joint of main k, slid on it from angle a0 towards a1: held where a dependent with two crossing points would
    // go under its floor (main-circle.md N3: the end stops, as a member before a neighbour); one under it already (a file) may only grow.
    // turn: the signed turn from a0 the slide took (a drag's path unwrapped move by move, so a slide of more than half a
    // turn within the member's stretch is followed the way it went); without it the short way. The first place on that
    // path under the floor is found by steps of at most 3 degrees, then halved. fls: the dependents' floors by list index,
    // kept for the drag (they do not change while it runs); each found once a call without it
    function floorHold(k, i, a0, a1, turn, fls) {
      var L = list(), C = circleOf(L[k]), id = nodes2[i].id, Js = depsAt(id, k, L).map(function (j) { return { j: j, c: L[j], X: crossOf(j, L) }; }).filter(function (q) { return q.X.length === 2; });
      if (!Js.length) return a1;
      Js.forEach(function (q) { q.fl = fls && fls[q.j] != null ? fls[q.j] : floorOf(q.c); if (fls) fls[q.j] = q.fl; });
      var ok = function (a) { return Js.every(function (q) { var F = refitAt(q.c, q.X, id, C, a, k, q.fl); return !F || !F.held || F.sc >= 1 - 1e-9; }); };
      var d = turn == null ? wrapPi(a1 - a0) : turn, n = Math.max(1, Math.ceil(Math.abs(d) / (Math.PI / 60))), lo = 0, hi = 1;
      for (var s = 1; s <= n; s++) if (!ok(a0 + d * s / n)) { lo = (s - 1) / n; hi = s / n; break; }
      if (hi === 1 && lo === 0 && ok(a1)) return a1;
      for (var g = 0; g < 30; g++) { var md = (lo + hi) / 2; if (ok(a0 + md * d)) lo = md; else hi = md; }
      return a0 + lo * d;
    }
    // a shared member moved on its main c from p0 (a slide, a key; ports0: a process's ports there): its dependents carried
    // (save's carryOn), as the one entry from c
    function carryJoint(c, id, p0, ports0) {
      var j = idx()[id];
      carry = carry.filter(function (q) { return q.from !== c.id; });
      if (j == null) return;
      var p1 = centre(j), mv = {};
      if (Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) < 0.01) return;
      mv[id] = [p0, p1, ports0 || null]; carry.push({ from: c.id, mv: mv });
    }
    // the dependents of a shared member on its main k (after k in the list, holding it): indexes
    function depsAt(id, k, L) { var o = []; L.forEach(function (c, j) { if (j > k) { var J = jointsOf(j, L); if (J.m === k && J.ids.indexOf(id) >= 0) o.push(j); } }); return o; }
    // circle c taken away as Remove circle does: its own lines straight, its processes level or upright (with busy, before
    // the list without it is saved, so its lines are still read as its own)
    function unmake(c) {
      var C = circleOf(c), all = memberIdx(c), ms = all.filter(isProc), ids = all.length ? lines(all, C, c) : [];
      var sh = sharedIn(c);
      if (ids.length) { setText(sbJs.rebend(shared.text, ids, false)); parse(); plainLines(ids); }
      ms = ms.filter(function (i) { return !sh[nodes2[i].id]; });   // a shared process stays its main's
      if (ms.length) levelEnds(ms, C);
    }

    // ---- the drag of a node: onto a circle (6 px on screen); a member held on its circle however far the pointer goes, within
    // its stretch between its neighbours; off it only with Shift (as out of a complex); Alt or Ctrl: no stops, the rail kept
    function snap(d, e) {
      snapAt = -1; shared.loose = loose = null; d.easy = false; railed1 = null;
      if (!active() || !mv || !mv.n || mv.n.size !== 1 || !mv.n.has(d.n) || !placeable(d.n)) return;
      var i = d.n, id = nodes2[i].id, b = boxOf(i), P = at(e), L = list(), best = -1, bd = Infinity;
      if (!d.ring || d.ring.n !== i) { var own0 = owned(); d.ring = { n: i, own: own0, mine: edges2.filter(function (q) { return (q.s === i || q.t === i) && own0.has(q.id); }).map(function (q) { return q.id; }), st: {} }; }   // once a drag: the file does not change while it runs
      var own = d.ring.own, mine = d.ring.mine;
      var letGo = function () { if (mine.length) { loose = { id: id, ids: mine, cid: L[own.get(mine[0])].id }; shared.loose = looseEnds(i, mine, own, L, p); } };   // dragged off its circle: its circle lines drawn plain to it (core.js line), written so at the drop
      var p = [b[0] + b[2] / 2 + P[0] - d.x, b[1] + b[3] / 2 + P[1] - d.y];   // where the pointer has it, before the guides and the grid
      if (d.ring.shift0 == null) d.ring.shift0 = e.shiftKey;   // Shift at the drag's first move (d.alone is not set for every node)
      if (d.ring.home == null) { d.ring.home = L.findIndex(function (c) { return c.m.indexOf(id) >= 0 && onRail(circleOf(c), i); }); jslide = null; depMemo = null; }   // its circle, once a drag (a shared member's: its main, the first in the list); a slide left by a drag that ended with no drop (Esc, no move) is not this one's
      var free = e.shiftKey || !!d.alone || d.ring.shift0, nostop = e.altKey || e.ctrlKey;   // Shift: off the rail, as out of a complex; Alt or Ctrl: no stops, the rail kept
      jslide = !free && d.ring.home >= 0 && depsAt(id, d.ring.home, L).length ? { id: id, k: d.ring.home, b0: b, q0: isProc(i) ? portsNow(i) : null } : null;   // a shared member: it slides on its main as any member, its dependents carried (main-circle.md N2); with Shift off the main, its dependents removed (N4)
      var home = free ? -1 : d.ring.home;   // a member stays on its circle however far the pointer goes
      if (home >= 0) best = home;
      else if (!nostop) L.forEach(function (c, k) {   // a free node (or a member with Shift) caught by a circle within 6 px on screen, on the circle its centre runs on
        var C0 = circleOf(c), dd = Math.abs(Math.hypot(p[0] - c.x, p[1] - c.y) - railR(C0, i, angleOf(C0, p)));
        if (dd <= 6 / V.z && dd < bd) { bd = dd; best = k; }
      });
      if (best < 0 || L[best].m.indexOf(id) < 0) letGo();
      if (best < 0) return;
      var c = L[best], C = circleOf(c), phi = angleOf(C, p), mem = c.m.indexOf(id) >= 0, st = null;
      if (!mem && lineOn(c, best, i, phi)) return;   // a stretch holding a line of the circle's own: no node joins there
      phi = held(c, i, phi, mem, mem ? d : null); if (phi == null) return;   // within its own stretch: held before each neighbour (room); a node joining where it does not fit is not caught
      var pre = phi;   // where the pointer has it on its rail, before any stop (ringRadial measures from here)
      if (mem && !nostop) {   // a member sliding on its rail: pulled onto its nearest stop within 8 px on screen
        var rr = railR(C, i, phi);
        (d.ring.st[best] || (d.ring.st[best] = stops(c, i))).forEach(function (q) { var g = Math.abs(wrapPi(q.a - phi)) * rr; if (g <= 8 / V.z && (!st || (st.sp && !q.sp) || (!!st.sp === !!q.sp && g < st.g))) st = { a: q.a, j: q.j, g: g, sp: q.sp }; });   // the equal room and the lined-up stops before the circle grid's spokes
        if (st) phi = st.a;
      }
      if (jslide && mem) {   // a joint of a circle joined at two: held at that circle's floor (N3), along the path the drag took
        var a0 = angleOf(C, centre(i)), u = d.ring.turn && d.ring.turn.k === best ? d.ring.turn : (d.ring.turn = { k: best, t: 0, at: a0 });
        u.t += wrapPi(phi - u.at); u.at = phi;
        phi = floorHold(best, i, a0, phi, u.t, d.ring.fl || (d.ring.fl = {}));
      }
      var q = spot(C, i, phi);
      d.dx = Math.round((q[0] - b[0] - b[2] / 2) * 100) / 100; d.dy = Math.round((q[1] - b[1] - b[3] / 2) * 100) / 100;
      d.guides = []; d.lines = []; d.marks = []; d.ext = []; d.crosses = [];
      if (st && st.j != null) { var q0 = centre(st.j); d.lines.push([q0, q]); d.crosses.push(q0, q); }   // lined up with the node joined to it: a grey line from that node, as the editor's guides
      snapAt = best; d.easy = true;   // held on a circle: its jumps eased (core.js easeMv)
      if (mem) railed1 = { i: i, k: best, pre: pre, stG: st ? st.g : null };   // a member sliding on its rail: posed turned round the circle's centre with it (slidePose)
    }
    // ---- radial guides (book/radial-guides.html): a node, or a bend point next to a line's end, joined to a member of a
    // circle snaps onto the radial line (through the circle's centre) through that line's end on the member, so the line
    // meets the rail square: at a process its centre for a modifier, its antenna tip for a consumption or production; at a
    // molecule its centre. Only the half from the centre through the member, outside or inside the rail. Two nodes joined
    // to one process on a circle (ATP in, ADP out) snap to each other's mirror across the process's radial line (core.js
    // mirrorLines, the radial line its cross axis): a line, as far round the rail on the other side; on it, as far from the
    // circle's centre as the other, the full mirror. The mirror before the rail's equal gap. 6 px on screen; a level or upright guide holding as well takes the crossing;
    // Alt or Ctrl, none. Nothing is written but the place.
    function memberC(j, L) {   // the circle node j sits on as a member, or null
      var id = nodes2[j].id;
      for (var k = 0; k < L.length; k++) if (L[k].m.indexOf(id) >= 0 && onRail(circleOf(L[k]), j)) return circleOf(L[k]);
      return null;
    }
    function endOn(k, end, L) {   // { C, E, j }: line k's end at a circle's member, the point its radial line runs through
      var e = edges2[k], j = end ? e.t : e.s;
      if (j == null || (mv && mv.n.has(j)) || (shared.poseNow && shared.poseNow[j])) return null;   // a process posed on its line during the drag: its place not settled
      var C = memberC(j, L);
      if (!C) return null;
      var r = isProc(j) ? hubEnd(k, end) : null, P = r === 'in' || r === 'out' ? ports(k) : null;
      return { C: C, E: P ? P[end ? P.length - 1 : 0] : centre(j), j: j };
    }
    function radialPick(raw, cands, T) {   // the nearest radial line within T of raw: { q, u, o }
      var best = null;
      cands.forEach(function (o) {
        var u = [o.E[0] - o.C[0], o.E[1] - o.C[1]], l = Math.hypot(u[0], u[1]);
        if (l < 1e-6) return;
        u = [u[0] / l, u[1] / l];
        var v = [raw[0] - o.C[0], raw[1] - o.C[1]], al = v[0] * u[0] + v[1] * u[1], off = Math.abs(v[0] * u[1] - v[1] * u[0]);
        if (al <= 0 || off > T || (best && off >= best.off)) return;
        best = { q: [o.C[0] + u[0] * al, o.C[1] + u[1] * al], u: u, o: o, off: off };
      });
      return best;
    }
    function crossAxis(b, cur, d, T) {   // the radial line's crossing with a level or upright guide already holding, near its own snap
      var C = b.o.C, u = b.u, out = null;
      if (d.gx && d.gy) return null;   // both axes held: a crossing with one would move the node off the other's guide
      if (d.gx && Math.abs(u[0]) > 0.05) { var t = (cur[0] - C[0]) / u[0], Q = [cur[0], C[1] + u[1] * t]; if (t > 0 && Math.hypot(Q[0] - b.q[0], Q[1] - b.q[1]) <= T) out = { Q: Q, ax: 'x' }; }
      if (!out && d.gy && Math.abs(u[1]) > 0.05) { var t2 = (cur[1] - C[1]) / u[1], Q2 = [C[0] + u[0] * t2, cur[1]]; if (t2 > 0 && Math.hypot(Q2[0] - b.q[0], Q2[1] - b.q[1]) <= T) out = { Q: Q2, ax: 'y' }; }
      return out;
    }
    // the radial line drawn past each end of the stretch between the member's end E and the point, counted from the edge
    // of what sits there (half: the moved node's half size along u; E and a bend point are points): 50 px on screen past
    // the inner end, toward the centre, 20 px past the outer end, so the longer side shows the direction and a wide node
    // never hides an end; never past the centre, so a large circle shows no line across its inside. The first end on E's
    // side, the second on the point's.
    function spoke(C, u, E, at, half) {
      var e = (E[0] - C[0]) * u[0] + (E[1] - C[1]) * u[1], s = (at[0] - C[0]) * u[0] + (at[1] - C[1]) * u[1], k = 1 / (V.z * V.pz()), h = half || 0;
      var lo = Math.max(Math.min(e, s) - 50 * k - (s < e ? h : 0), 0), hi = Math.max(e, s) + 20 * k + (s > e ? h : 0);
      var A = [C[0] + u[0] * lo, C[1] + u[1] * lo], B = [C[0] + u[0] * hi, C[1] + u[1] * hi];
      return s >= e ? [A, B] : [B, A];
    }
    // a node held on its circle (snap) and joined to a member of another circle: slid along its own rail to where that
    // member's radial line crosses the rail, within 6 px on screen along it, the radial line drawn; held before its
    // neighbours as any slide (held), else left where snap put it
    function halfAlong(i, u) {   // node i's half size along the unit direction u, from its box
      var b = boxOf(i);
      return Math.abs(u[0]) * b[2] / 2 + Math.abs(u[1]) * b[3] / 2;
    }
    function ringRadial(d) {
      if (d.n == null || !railed1 || railed1.i !== d.n || railed1.k !== snapAt) return;
      var L = list(), i = d.n, c = L[snapAt], C = circleOf(c), T = 6 / V.z, b = boxOf(i);
      var a0 = railed1.pre, best = null;   // from where the pointer has it, not from a stop snap pulled it onto
      var diff = function (p, q) { return Math.abs(wrapPi(p - q)); };
      edges2.forEach(function (q, k) {
        if (q.s === q.t || q.pts.length) return;   // a line with bend points takes its radial line at the bend point
        [0, 1].forEach(function (end) {
          if ((end ? q.s : q.t) !== i) return;
          var o = endOn(k, end, L);
          if (!o || o.j === i || (o.C[0] === C[0] && o.C[1] === C[1] && o.C[2] === C[2])) return;   // its own circle's members: the slide's stops
          var u = [o.E[0] - o.C[0], o.E[1] - o.C[1]], l = Math.hypot(u[0], u[1]);
          if (l < 1e-6) return;
          u = [u[0] / l, u[1] / l];
          var w = [o.C[0] - C[0], o.C[1] - C[1]], bq = w[0] * u[0] + w[1] * u[1];
          [1, -1].forEach(function (sg) {   // the half line from o.C through E crossing the rail: each crossing found again with the radius at its own angle
            var a = a0, rr = railR(C, i, a), t = null;
            for (var n = 0; n < 2; n++) {
              var dq = bq * bq - (w[0] * w[0] + w[1] * w[1] - rr * rr);
              if (dq < 0) { t = null; break; }
              t = -bq + sg * Math.sqrt(dq);
              a = angleOf(C, [o.C[0] + u[0] * t, o.C[1] + u[1] * t]); rr = railR(C, i, a);
            }
            if (t == null || t <= 0) return;
            var g = diff(a, a0) * rr;
            if (g <= T && (!best || g < best.g)) best = { a: a, g: g, o: o, u: u };
          });
        });
      });
      if (!best || (railed1.stG != null && railed1.stG < best.g)) return;   // a nearer stop keeps it
      var h = held(c, i, best.a, true, null);
      if (h == null || diff(h, best.a) > 1e-6) return;   // no room there: the slide as it was
      var to = spot(C, i, best.a);
      d.dx = Math.round((to[0] - b[0] - b[2] / 2) * 100) / 100; d.dy = Math.round((to[1] - b[1] - b[3] / 2) * 100) / 100;
      d.guides = [[best.o.E, to]]; d.lines = [spoke(best.o.C, best.u, best.o.E, to, halfAlong(i, best.u))]; d.marks = []; d.ext = []; d.crosses = [];
    }
    function radial(d, e) {
      if (!active() || e.altKey || e.ctrlKey || !mv) return;
      if (snapAt >= 0) { ringRadial(d); return; }
      var L = list(), P = at(e), T = 6 / V.z, raw, cur, base, cands = [], mir = [], seenP = [];
      if (d.n != null) {
        if (!mv.n || mv.n.size !== 1 || !mv.n.has(d.n)) return;
        var i = d.n, b = boxOf(i);
        base = [b[0] + b[2] / 2, b[1] + b[3] / 2];
        edges2.forEach(function (q, k) {
          if (q.s === q.t) return;
          [0, 1].forEach(function (end) {
            if ((end ? q.s : q.t) !== i) return;
            var o = endOn(k, end, L);
            if (!o || o.j === i) return;
            if (!q.pts.length) cands.push(o);   // the radial line for a straight line only: one with bend points takes it at the bend point
            if (!isProc(o.j) || seenP.indexOf(o.j) >= 0) return;
            seenP.push(o.j);
            // the mirror guides in the process's own frame (core.js mirrorLines): the radial line its cross axis, the
            // tangent its main axis; its partners off the circle only
            var Pc = centre(o.j), u = [Pc[0] - o.C[0], Pc[1] - o.C[1]], l = Math.hypot(u[0], u[1]);
            if (l < 1e-6) return;
            u = [u[0] / l, u[1] / l];
            // the place along the rail only: on a circle the main axis is the rail, and the distance from it the rail's
            // equal gap (ringGap), offered when no mirror line is within reach
            var Fr = { O: Pc, u: [-u[1], u[0]], n: u };
            mirrorLines(i, o.j, Fr, false, function (m) { return !!memberC(m, L); }).forEach(function (q) { if (q.ax === 'a') { q.C = o.C; q.F = Fr; mir.push(q); } });
          });
        });
      } else if (d.p != null) {
        var k0 = -1, j0 = -1;
        edges2.forEach(function (q, k) { var a = q.pts.indexOf(d.p); if (a >= 0) { k0 = k; j0 = a; } });
        if (k0 < 0 || mv.n.size) return;
        var q0 = edges2[k0];
        if (q0.s == null || q0.t == null) return;   // a line with an open end: no ports to read (as core.js snap)
        if (j0 === 0) { var o0 = endOn(k0, 0, L); if (o0) cands.push(o0); }
        if (j0 === q0.pts.length - 1) { var o1 = endOn(k0, 1, L); if (o1) cands.push(o1); }
        base = [num(points[d.p], 'x'), num(points[d.p], 'y')];
      } else return;
      if (!cands.length && !mir.length) return;
      raw = [base[0] + P[0] - d.x, base[1] + P[1] - d.y]; cur = [base[0] + d.dx, base[1] + d.dy];
      var to = null, guides = [], lines = [], keepAx = null, mp = null, bst = radialPick(raw, cands, T);
      if (mir.length) {   // the mirror first: the full mirror on its line, else where a level or upright guide holding crosses it, else on the line
        mp = mirrorPick(raw, mir, T, []);
        if (mp) {   // the full mirror: on the line, as far from the circle's centre as the partner, within T
          var q1 = mp.used[0], C1 = q1.C, r1 = Math.hypot(q1.c[0] - C1[0], q1.c[1] - C1[1]), w = [q1.R[0] - C1[0], q1.R[1] - C1[1]];
          var bq = w[0] * q1.dir[0] + w[1] * q1.dir[1], dq = bq * bq - (w[0] * w[0] + w[1] * w[1] - r1 * r1);
          if (dq >= 0) {
            var t0 = (mp.at[0] - q1.R[0]) * q1.dir[0] + (mp.at[1] - q1.R[1]) * q1.dir[1], ts = [-bq - Math.sqrt(dq), -bq + Math.sqrt(dq)], tt = Math.abs(ts[0] - t0) < Math.abs(ts[1] - t0) ? ts[0] : ts[1];
            if (Math.abs(tt - t0) <= T) { mp.at = [q1.R[0] + q1.dir[0] * tt, q1.R[1] + q1.dir[1] * tt]; mp.full = true; }
          }
          if (!mp.full && d.gx !== d.gy) { var hq = { R: cur, dir: d.gx ? [0, 1] : [1, 0], ax: d.gx ? 'x' : 'y' }, X = mirrorPick(raw, [q1], T, [hq]); if (X && X.w2) mp = X; }   // a level or upright guide holding: their crossing
        }
      }
      if (mp) {
        to = mp.at; keepAx = mp.w2 && mp.w2.ax || null;
      } else {
        var gp = d.n != null ? ringGap(d.n, bst ? bst.q : raw, cands, L, T) : null;
        var cx = bst && !gp ? crossAxis(bst, cur, d, T) : null;   // an equal gap on the circle goes before a level or upright guide
        if (!bst && !gp) return;
        to = cx ? cx.Q : gp ? gp.at : bst.q; keepAx = cx && cx.ax;
        if (bst) { lines.push(spoke(bst.o.C, bst.u, bst.o.E, to, d.n != null ? halfAlong(d.n, bst.u) : 0)); guides.push([bst.o.E, to]); }
      }
      d.dx = Math.round((to[0] - base[0]) * 100) / 100; d.dy = Math.round((to[1] - base[1]) * 100) / 100;
      d.ringHold = mp ? 'mirror' : gp ? 'gap' : 'radial';   // what held it, for the circle grid (ringSnap), with the mirror line used and the radial line within reach (its circle centre, member end and the pointer's place on it), also under a mirror or a gap: the ring's crossing falls back to it
      if (bst) { d.ringC = bst.o.C; d.ringE = bst.o.E; d.ringQ = bst.q; }
      if (mp) { d.ringMir = mp.used[0]; d.ringFull = !!mp.full; }
      if (!keepAx) { d.guides = []; d.lines = []; d.marks = []; d.ext = []; d.crosses = []; d.gx = d.gy = false; }
      d.lines = (d.lines || []).concat(lines); d.guides = (d.guides || []).concat(guides);
      if (mp) { d.crosses = d.crosses || []; mirrorShow(d, mp.used, to); mirrorMarks(d, mp.used, to, [to[0] - b[2] / 2, to[1] - b[3] / 2, b[2], b[3]]); }   // the equal distances from the process: the line lies inside the node at the full mirror
      if (gp) { d.marks = (d.marks || []).concat(gp.marks); d.ext = (d.ext || []).concat(gp.ext); }
    }
    // ---- the circle grid (book/circle-grid-looks.html): rings round a circle at its ring
    // step from it, out to REACH on each side (inside only while a ring's radius is a step or more), drawn behind the drawing in
    // the square grid's greys, which is left out of the circle out to its outermost ring (every second ring stronger, as the grid's lines; the rail itself stronger still) whenever the grid is shown; Grid off hides
    // them with it. The step is the circle's own (Ring step in its Properties, kept with the circle in the file), else twice
    // Grid size (the square grid's stronger lines' spacing, so where a ring meets their points it meets them exactly). A node whose every line goes to a member of one circle (an enzyme, a side molecule), not a member
    // itself, follows that circle's rings: dragged with Snap on, its centre at the nearest ring (never the rail itself),
    // where the radial guide holds at their crossing, where a level or upright guide holds at theirs; Snap map to grid puts it
    // on the nearest ring along its own radial line. A node with any line off the circle, or past the outermost ring, follows
    // the square grid. Decided by the lines at each drag; nothing is stored but the place and the step. The grid drawn is
    // the one the dragged node follows: while a node that follows the square grid is dragged (any node but a circle's
    // member or a node that follows the rings, or either held off them with Shift, Alt or Ctrl), the square grid comes
    // back over every band and the rings fade (book/circle-grid-plan.html, the proposal). A light dot every 30 degrees
    // on each circle's outermost ring marks the band's edge. The rings run down to the centre (inside, every ring of a
    // step or more), and so do the spokes, thinned toward it as step 2's Fig. 47 (book/circle-grid-build1-centre.html):
    // each spoke from the outer ring in to the ring where the spokes of its own spacing come within half a ring step of
    // each other (spokeEnd: every Angle step, then every 10, 30 degrees where they are multiples of it), the axes to the
    // centre; a node or a member snaps only where a spoke is drawn at that ring (at any zoom, as drawn when not thinned).
    // The spokes keep the cells near square at every radius (spokeGap: 0.7 to 1.4 ring steps along a ring): thinned
    // inward, and outward the Angle step halved where its spokes would be more than twice that apart. Where circles'
    // bands overlap, the circle worked on is drawn whole and the others only outside its band (frontOf).
    var REACH;   // set in __run1: how far the rings go on each side, in map units
    function stepOf(c) { return c && c.step > 0 ? Math.max(1, c.step) : gridSet.step; }   // the circle's own Ring step, else Grid size (was twice it, book/circle-grid-finer.html)
    function angStep() { return 5; }   // the spokes every 5 degrees from the top, set by no one: the circle grid's density follows Grid size (notes/circle-grid-guides.md, The angle grid)
    function spokeA(a) { var s = angStep() * Math.PI / 180; return -Math.PI / 2 + Math.round(wrapUp(a + Math.PI / 2) / s) * s; }   // the spoke nearest angle a: 0 at the top of the circle, every Angle step clockwise
    function spokeGap(c) { return stepOf(c) * Math.SQRT1_2; }   // the spokes never closer than this along a ring, nor more than twice it apart: cells near square, 0.7 to 1.4 ring steps wide
    function spokeSteps(c, g) {   // the spokes' spacings, finest first: halves of the Angle step while they stay g apart on circle c's outermost ring, the Angle step, then 10 and 30 degrees toward the centre
      var st = angStep(), o = [st].concat([10, 30].filter(function (x) { return x > st && x % st === 0; }));
      if (c) { var s = stepOf(c), Ro = Math.max(c.r, c.r + ringsN(s) * s); for (var f = st / 2; f >= st / 64 && Ro * f * Math.PI / 180 >= g - 1e-9; f /= 2) o.unshift(f); }
      return o;
    }
    function spokeEnd(c, d, g) {   // where the spoke d degrees from the top (a multiple of the finest spacing) ends inside: the ring at or past where the spokes of its spacing are g apart along it; the axes at the centre
      if (d % 90 === 0) return 0;
      var S = spokeSteps(c, g), i = S.length - 1, s = stepOf(c);
      while (i > 0 && d % S[i]) i--;   // its spacing: the coarsest that holds it
      var r = g / (S[i] * Math.PI / 180);
      return Math.max(s, c.r + Math.ceil((r - c.r) / s - 1e-9) * s);
    }
    function spokeX(c, R, a) {   // the crossing of the ring of radius R with the nearest spoke that reaches it, else null
      var w = wrapUp(a + Math.PI / 2) * 180 / Math.PI, G = spokeGap(c), S = spokeSteps(c, G).concat([90]), best = null, bd = Infinity;
      S.forEach(function (x) { var d = (Math.round(w / x) * x) % 360, g = Math.abs(((w - d) % 360 + 540) % 360 - 180); if (g < bd - 1e-9 && spokeEnd(c, d, G) <= R + 1e-6) { bd = g; best = d; } });
      if (best == null) return null;
      var b = (best - 90) * Math.PI / 180;
      return [c.x + R * Math.cos(b), c.y + R * Math.sin(b)];
    }
    function gridAt(c, q) {   // where a node that follows circle c's rings goes on ring q (onRing): the ring's crossing with the nearest spoke that reaches it
      var a = angleOf([c.x, c.y], q.at);
      return spokeX(c, q.R, a) || q.at;
    }
    function ringsN(s) { return Math.min(200, Math.max(1, Math.round(REACH / s))); }   // rings on each side: as many as reach REACH
    function ringsOn() { return true; }   // the circle grid follows the square grid: drawn with Grid shown, snapped to with Snap on
    function ringsOfC(c) { var s = stepOf(c), n = ringsN(s), o = []; for (var k = -Math.floor(c.r / s); k <= n; k++) if (k && c.r + k * s >= s) o.push([c.r + k * s, k]); return o; }   // out to REACH, and inside all the way in
    function ringPaint(cx, scr, z) {   // in the square grid's own greys, which is not drawn within the band (look B of book/circle-grid-looks.html); the rail a step stronger, behind the drawing
      if (!active() || !ringsOn()) return;
      var dk = /^(cast-iron|dark-flat)$/.test(document.documentElement.getAttribute('data-theme')), rgb = dk ? '255,255,255' : '0,0,0', A = dk ? [0.09, 0.16, 0.26, 0.36] : [0.07, 0.13, 0.22, 0.32];   // the grid's finer and stronger lines, the rail, the dragged node's ring
      var L = list(), nd = nDrag && nDrag.n != null && !nDrag.ringFree && mv && mv.n && mv.n.size === 1 && gridSet.snap && snapAt < 0 ? nDrag : null, kd = nd ? ringOwner(nd.n, L) : -1;   // a node that follows a circle's rings, being dragged (not with Shift, Alt or Ctrl, nor coming onto a circle)
      if (!L.length) return;   // no circle: nothing to draw (frontOf answers 0 for an empty list)
      var sq = squareDrag(L), fa = sq ? 0.35 : 1;   // a node that follows the square grid being dragged: the square grid over the bands, the rings faded
      var shown = L.map(function (c0, k) {
        var sh = (drag && drag.as && drag.as[c0.id]) || (nDrag && mv && shared.ringAs && shared.ringAs[c0.id]), L0 = drag && drag.k === k ? drag.C : sh;   // a circle dragged or carried: its rings where it is shown (as marks)
        var c = L0 ? { x: L0[0], y: L0[1], r: L0[2], step: c0.step } : c0;
        return { c: c, C: scr(c.x, c.y), Q: ringsOfC(c), s: stepOf(c) };
      });
      shown.forEach(function (F) {   // the square grid taken out of each circle's whole disc out to its outermost ring (cut on the ring, none inside the circle however large), at rest and while a node that follows a circle is dragged, before any ring is drawn
        if (!F.Q.length || sq) return;
        cx.save(); cx.globalCompositeOperation = 'destination-out'; cx.fillStyle = '#000'; cx.beginPath();
        cx.arc(F.C[0], F.C[1], Math.max(F.c.r, F.Q[F.Q.length - 1][0]) * z, 0, 2 * Math.PI); cx.fill(); cx.restore();
      });
      var fr = frontOf(L, kd), order = [fr].concat(L.map(function (_, k) { return k; }).filter(function (k) { return k !== fr; }));   // the circle worked on in front, the others behind it in the list's order
      shown.forEach(function (S) { S.Ro = Math.max(S.c.r, S.Q.length ? S.Q[S.Q.length - 1][0] : 0) * z; });
      order.slice().reverse().forEach(function (k, i) {   // drawn back to front, each cut out of the discs of the circles before it, out to their outermost rings
        var S = shown[k];
        cx.save();
        order.slice(0, order.length - 1 - i).forEach(function (k2) { var F = shown[k2]; if (!F.Q.length) return; cx.beginPath(); cx.rect(-1e6, -1e6, 2e6, 2e6); cx.arc(F.C[0], F.C[1], F.Ro, 0, 2 * Math.PI, true); cx.clip('evenodd'); });
        paintOne(S, k);
        cx.restore();
      });
      function paintOne(S, k) {
        var c = S.c, s = S.s, m = 1, C = S.C, Q = S.Q, on1 = k === kd;
        while (s * m * V.z < 6) m *= 2;   // never denser than the square grid (6 px on screen)
        [0, 1].forEach(function (strong) {
          cx.strokeStyle = 'rgba(' + rgb + ',' + A[strong] * fa + ')'; cx.beginPath();
          Q.forEach(function (q) { if (q[1] % m || (((q[1] / m) % 2) + 2) % 2 !== (strong ? 0 : 1)) return; cx.moveTo(C[0] + q[0] * z, C[1]); cx.arc(C[0], C[1], q[0] * z, 0, 2 * Math.PI); });
          cx.stroke();
        });
        if (Q.length) {   // the spokes: every Angle step from the top, from the outer ring in, thinned toward the centre and halved outward (spokeEnd, spokeSteps) to stay 0.7 to 1.4 ring steps apart along a ring, never closer than 6 px on screen, every 15 degrees stronger, the axes to the centre
          var b1 = Math.max(c.r, Q[Q.length - 1][0]), g = Math.max(spokeGap(c), 6 / V.z), st = spokeSteps(c, g)[0], K = Math.ceil(360 / st - 1e-9);
          [0, 1].forEach(function (strong) {
            cx.strokeStyle = 'rgba(' + rgb + ',' + A[strong] * fa + ')'; cx.beginPath();
            for (var j = 0; j < K; j++) {
              if (((j * st) % 15 === 0) !== !!strong) continue;
              var b0 = spokeEnd(c, j * st, g);
              if (b0 >= b1) continue;
              var a = (j * st - 90) * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
              cx.moveTo(C[0] + b0 * z * ca, C[1] + b0 * z * sa); cx.lineTo(C[0] + b1 * z * ca, C[1] + b1 * z * sa);
            }
            cx.stroke();
          });
        }
        if (Q.length && Q[Q.length - 1][1] > 0) {   // a light dot every 30 degrees on the outermost ring, from the top: the band's edge
          var Ro = Q[Q.length - 1][0] * z, dr = 1.8 * z;   // 1.8 map units, so a dot zooms with the map as every element on it (1.8 px on screen at 100%, as Fig. 47 of the plan)
          cx.fillStyle = 'rgba(' + rgb + ',' + (dk ? 0.32 : 0.28) * fa + ')'; cx.beginPath();
          for (var t = 0; t < 12; t++) { var a2 = (t * 30 - 90) * Math.PI / 180, x2 = C[0] + Ro * Math.cos(a2), y2 = C[1] + Ro * Math.sin(a2); cx.moveTo(x2 + dr, y2); cx.arc(x2, y2, dr, 0, 2 * Math.PI); }
          cx.fill();
        }
        cx.save(); cx.lineWidth = 1.5; cx.strokeStyle = 'rgba(' + rgb + ',' + A[2] * fa + ')'; cx.beginPath(); cx.arc(C[0], C[1], c.r * z, 0, 2 * Math.PI); cx.stroke();   // the rail
        if (on1) {
          var b = boxOf(nd.n), q = onRing(c, [b[0] + b[2] / 2 + (nd.dx || 0), b[1] + b[3] / 2 + (nd.dy || 0)]);
          if (q) { cx.lineWidth = 1.5; cx.strokeStyle = 'rgba(' + rgb + ',' + A[3] + ')'; cx.beginPath(); cx.arc(C[0], C[1], q.R * z, 0, 2 * Math.PI); cx.stroke(); }
          // the meeting points are not drawn; the node still stops at them (ringDot)
        }
        cx.restore();
      }
    }
    function frontOf(L, kd) {   // the circle whose grid is drawn in front: the one dragged, the one whose rings the dragged node follows, the one of a member dragged, the circle selected, the one of a member selected or of a node selected that follows its rings; else the first
      if (drag && drag.k != null && L[drag.k]) return drag.k;
      if (kd >= 0) return kd;
      if (sel >= 0 && selKey === mapKey() && L[sel]) return sel;
      var ns = (nDrag && nDrag.n != null ? [nDrag.n] : []).concat(shared.selN || []);
      for (var i = 0; i < ns.length; i++) {
        var n = nodes2[ns[i]]; if (!n) continue;
        for (var k = 0; k < L.length; k++) if (L[k].m.indexOf(n.id) >= 0) return k;
        var o = ringOwner(ns[i], L); if (o >= 0) return o;
      }
      return 0;
    }
    function squareDrag(L) {   // a node dragged that follows the square grid: moved, and not one member of a circle or one node that follows a circle's rings, unless held off them
      var d = nDrag;
      if (!d || d.n == null || !mv || !mv.n || !(d.dx || d.dy) || drag) return false;
      if (d.ringFree || mv.n.size !== 1) return true;
      var id = nodes2[d.n] && nodes2[d.n].id;
      return !L.some(function (c) { return c.m.indexOf(id) >= 0; }) && ringOwner(d.n, L) < 0;
    }
    function ringOwner(i, L, nb, all) {   // the circle (its index in L) whose rings node i follows, or -1; nb: the lines' other ends by node (ringNbs), else read here; all: only a node whose every line goes to the circle (ringTidy), else also one with lines outside too (a partner of a circle's process and of a process off it, as carbamoyl phosphate of OTC and CPS1)
      var n = nodes2[i], o = [], open = false;
      if (!n || n.hub || n.comp || n.kids.length || !placeable(i) || L.some(function (c) { return c.m.indexOf(n.id) >= 0; })) return -1;
      if (nb) { o = nb[i] || []; open = o.indexOf(null) >= 0; }
      else edges2.forEach(function (e) { if (e.s === i || e.t === i) { var j = e.s === i ? e.t : e.s; if (j == null) open = true; else if (j !== i) o.push(nodes2[j].id); } });
      if (open || !o.length) return -1;
      for (var k = 0; k < L.length; k++) if (o.every(function (id) { return L[k].m.indexOf(id) >= 0; })) return k;   // a member shared by two circles: the main's, earlier in the list
      if (!all) for (k = 0; k < L.length; k++) if (o.some(function (id) { return L[k].m.indexOf(id) >= 0; })) return k;   // lines outside too: the first circle it is joined to; dragged, it slides on the rings and stops where a line turns level or upright (ringSnap)
      return -1;
    }
    function ringNbs() { var nb = {}; edges2.forEach(function (e) { [[e.s, e.t], [e.t, e.s]].forEach(function (q) { if (q[0] == null || q[1] === q[0]) return; (nb[q[0]] = nb[q[0]] || []).push(q[1] == null ? null : nodes2[q[1]].id); }); }); return nb; }
    function onRing(c, p) {   // p at the nearest ring of circle c, along the line from its centre; null past the outermost ring or at the centre
      var s = stepOf(c), l = Math.hypot(p[0] - c.x, p[1] - c.y), k = Math.round((l - c.r) / s);
      if (l < 1e-6) return null;
      if (!k) k = l >= c.r ? 1 : -1;
      if (k > ringsN(s) || c.r + k * s < s) return null;
      var R = c.r + k * s;
      return { R: R, at: [c.x + (p[0] - c.x) / l * R, c.y + (p[1] - c.y) / l * R] };
    }
    // ---- the meeting point on the ring (book/circle-grid-meeting-point.html): a node that follows a circle's rings and has a
    // line to an element off that circle stops, while it slides on its ring, where the ring meets the level or the upright
    // line through that element's centre (the ring first, the outside element second); within 16 px on screen along the
    // ring, before a mirror, an equal gap and the spokes. Not drawn.
    function outside(i, c) {   // the centres of the elements node i has a line to that are not members of circle c
      var ix = idx(), out = [], seen = {};
      (ringNbs()[i] || []).forEach(function (id) { if (id == null || seen[id] || c.m.indexOf(id) >= 0) return; seen[id] = 1; var j = ix[id]; if (j == null || j === i) return; out.push(centre(j)); });
      return out;
    }
    function dotsOn(c, R, Ps) {   // the meeting points on the ring of radius R: [{ at, P, ax }] (ax 1: level with P, 0: upright under or over it)
      var o = [];
      Ps.forEach(function (P) {
        [0, 1].forEach(function (ax) {
          var w = P[ax] - (ax ? c.y : c.x), h2 = R * R - w * w;
          if (h2 < 0) return;
          var r = Math.sqrt(h2);
          [r, -r].forEach(function (u) { o.push({ at: ax ? [c.x + u, P[1]] : [P[0], c.y + u], P: P, ax: ax }); });
        });
      });
      return o;
    }
    function ringDot(c, i, q) {   // the meeting point on q's ring nearest q.at along the ring, within 16 px on screen, else null
      if (!q) return null;
      var a = angleOf([c.x, c.y], q.at), lim = 16 / (V.z * V.pz()), best = null;
      dotsOn(c, q.R, outside(i, c)).forEach(function (t) { var g = q.R * Math.abs(wrapPi(angleOf([c.x, c.y], t.at) - a)); if (g <= lim && (!best || g < best.g)) { best = t; best.g = g; } });
      return best;
    }
    function ringPre(d) { d.ringDot = null; d.ringHold = null; d.ringC = null; d.ringE = null; d.ringQ = null; d.ringMir = null; d.ringFull = false; }
    function clearGuides(d) { d.gx = d.gy = false; d.guides = []; d.lines = []; d.marks = []; d.ext = []; d.crosses = []; }
    function ringSnap(d, e) {
      d.ringFree = e.altKey || e.ctrlKey || e.shiftKey;   // read by ringPaint: no ring to mark
      if (!active() || !ringsOn() || !gridSet.snap || d.ringFree || d.n == null || !mv || !mv.n || mv.n.size !== 1 || !mv.n.has(d.n) || snapAt >= 0) return;   // Shift: off the rings, the square grid, as a member off its rail
      var L = list(), k = ringOwner(d.n, L);
      if (k < 0) return;
      var c = L[k], b = boxOf(d.n), base = [b[0] + b[2] / 2, b[1] + b[3] / 2], P = at(e), rad = d.ringHold === 'radial', p = null;
      var ownC = !!d.ringC && Math.abs(d.ringC[0] - c.x) <= 0.01 && Math.abs(d.ringC[1] - c.y) <= 0.01;
      if (!(d.ringHold === 'mirror' && d.ringFull) && !(rad && d.ringC && !ownC)) {   // the meeting point first, the full mirror (off the ring) and another circle's radial line apart
        var pr = [base[0] + P[0] - d.x, base[1] + P[1] - d.y], dot = ringDot(c, d.n, onRing(c, pr));
        if (dot) { clearGuides(d); d.ringDot = dot.at; d.guides = [[dot.P, dot.at]]; d.dx = Math.round((dot.at[0] - base[0]) * 100) / 100; d.dy = Math.round((dot.at[1] - base[1]) * 100) / 100; return; }
      }
      if (d.ringHold === 'mirror' || d.ringHold === 'gap') {   // a mirror or an equal gap holding: kept where it falls on a ring, the full mirror anywhere; else a mirror on its line's crossing with the nearest ring, else the radial line's crossing, else the ring
        var ph = [base[0] + d.dx, base[1] + d.dy], qh = onRing(c, ph);
        if (!qh || Math.abs(Math.hypot(ph[0] - c.x, ph[1] - c.y) - qh.R) <= 0.5) return;
        if (d.ringFull) return;   // the full mirror (within 6 px, radial): as far from the process as the partner, before the ring
        clearGuides(d);
        var mq = d.ringHold === 'mirror' && d.ringMir;
        if (mq) {   // the mirrored angle on its own ring: the mirror line's crossing with the ring nearer the mirror's place, within a ring step of it
          var w = [mq.R[0] - c.x, mq.R[1] - c.y], bq = w[0] * mq.dir[0] + w[1] * mq.dir[1], dq = bq * bq - (w[0] * w[0] + w[1] * w[1] - qh.R * qh.R);
          if (dq >= 0) {
            var t0 = (ph[0] - mq.R[0]) * mq.dir[0] + (ph[1] - mq.R[1]) * mq.dir[1], ts = [-bq - Math.sqrt(dq), -bq + Math.sqrt(dq)], tt = Math.abs(ts[0] - t0) < Math.abs(ts[1] - t0) ? ts[0] : ts[1];
            if (Math.abs(tt - t0) <= stepOf(c)) {
              var tm = [mq.R[0] + mq.dir[0] * tt, mq.R[1] + mq.dir[1] * tt];
              mirrorShow(d, [mq], tm); mirrorMarks(d, [mq], tm, [tm[0] - b[2] / 2, tm[1] - b[3] / 2, b[2], b[3]]);
              d.dx = Math.round((tm[0] - base[0]) * 100) / 100; d.dy = Math.round((tm[1] - base[1]) * 100) / 100;
              return;
            }
          }
        }
        if (ownC && d.ringQ) { rad = true; p = d.ringQ; }   // the radial line within reach: its crossing with the ring
      } else if (rad && d.ringC && !ownC) return;   // held on another circle's radial line (a shared member's other circle): that guide keeps it
      if (!p) p = rad ? [base[0] + d.dx, base[1] + d.dy] : [base[0] + P[0] - d.x, base[1] + P[1] - d.y];
      var q = onRing(c, p);
      if (!q) return;   // past the rings: the square grid, as the drag had it
      var to = q.at;
      if (rad) {   // along the radial line to the ring: an axis guide it crossed let go, the radial guide drawn to the new place
        var u = [to[0] - c.x, to[1] - c.y], lu = Math.hypot(u[0], u[1]), E = d.ringE;
        d.gx = d.gy = false; d.marks = []; d.ext = []; d.crosses = [];
        if (E && lu > 1e-6) { u = [u[0] / lu, u[1] / lu]; d.guides = [[E, to]]; d.lines = [spoke([c.x, c.y], u, E, to, halfAlong(d.n, u))]; }
      } else if (d.gx || d.gy) {   // a level or upright guide holding: the ring's crossing with it, the nearer one; both holding, only a guide through a node joined to it (carbamoyl phosphate level with CPS1's process: book/circle-grid-ring-80), the nearer crossing, the other let go; else the grid's place
        var hit = null, both = d.gx && d.gy, nb = both ? (ringNbs()[d.n] || []) : [], ix = both ? idx() : null;
        [0, 1].forEach(function (ax) {
          if (!(ax ? d.gy : d.gx)) return;
          var v = base[ax] + (ax ? d.dy : d.dx), w = v - (ax ? c.y : c.x), h2 = q.R * q.R - w * w;
          if (h2 < 0 || (both && !nb.some(function (id) { var j = id != null ? ix[id] : null; if (j == null) return false; var bj = boxOf(j); return Math.abs(bj[ax] + bj[ax + 2] / 2 - v) <= 0.5; }))) return;
          var o2 = Math.sqrt(h2), m = ax ? c.x : c.y, u = p[1 - ax] >= m ? o2 : -o2, t = ax ? [m + u, v] : [v, m + u], g = Math.hypot(t[0] - q.at[0], t[1] - q.at[1]);
          if (!hit || g < hit.g) hit = { to: t, g: g, ax: ax };
        });
        if (hit && hit.g > stepOf(c) / 2) hit = null;   // a crossing more than half a ring step from the pointer's place on the ring let go: the node never runs back or sticks while the pointer moves on
        if (hit) { to = hit.to; if (d.gx && d.gy) { if (hit.ax) d.gx = false; else d.gy = false; } }
        else { clearGuides(d); to = gridAt(c, q); }
      } else { clearGuides(d); to = gridAt(c, q); }   // no guide holding: the grid's place on the ring (gridAt)
      d.dx = Math.round((to[0] - base[0]) * 100) / 100; d.dy = Math.round((to[1] - base[1]) * 100) / 100;
    }
    function ringTidy() {   // Snap map to grid: every partner of a circle kept off the square grid and put on its nearest crossing of a ring and a spoke; members stay (their spacing, chosen by Distribute nodes evenly or Make a circle, wins over the spokes)
      if (!active() || !ringsOn()) return null;
      var L = list(), got = [], nb = ringNbs(), off = 0;
      if (!L.length) return null;
      nodes2.forEach(function (n, i) { var k = ringOwner(i, L, nb, true); if (k < 0) return; var b = boxOf(i), c = L[k], q = onRing(c, [b[0] + b[2] / 2, b[1] + b[3] / 2]); if (!q) return; got.push({ id: n.id, k: k }); var to = gridAt(c, q); if (Math.hypot(to[0] - b[0] - b[2] / 2, to[1] - b[1] - b[3] / 2) > 0.01) off++; });   // every partner within the rings held off the square grid, those already on a crossing too
      return { ids: got.map(function (g) { return g.id; }), moves: function () { return off > 0; }, place: function () {
        var ix = idx(), L2 = list(), nb = {};
        got.forEach(function (g) { var i = ix[g.id], c = L2[g.k]; if (i == null || !c) return; var b = boxOf(i), q = onRing(c, [b[0] + b[2] / 2, b[1] + b[3] / 2]); if (!q) return; var to = gridAt(c, q); nb[i] = [to[0] - b[2] / 2, to[1] - b[3] / 2, b[2], b[3]].map(function (v) { return +fmt(v); }); });
        setBoxes(nb);
      } };
    }
    // ---- equal distance from a circle (book/circle-distance.html): a node joined to a member of a circle, dragged within
    // 6 px on screen of the gap another node joined to that circle keeps to the rail, moves along the line from the
    // circle's centre to that gap exactly. The gap runs from the rail to the node's nearest edge (outside) or farthest
    // edge (inside); a gap inside matches one outside. Both gaps marked as the equal gap marks (core.js snapNode).
    function reach(j, P, C) {   // { g, s, u }: node j's gap to circle C with its centre at P; s 1 outside, -1 inside; null across the rail
      var b = boxOf(j), w = b[2], h = b[3], sh = nodes2[j].shape, k = sh.kind, pr = sh.props || {}, m = Math.min(w, h) / 2;
      var dmin, dmax, umin, umax;
      if (/^(EmptySet|Operator|UnspecifiedEntity|ellipse)$/.test(k)) {   // an ellipse: its outline sampled
        dmin = Infinity; dmax = -1;
        for (var a = 0; a < 96; a++) {
          var t = a * Math.PI / 48, q = [P[0] + w / 2 * Math.cos(t) - C[0], P[1] + h / 2 * Math.sin(t) - C[1]], l = Math.hypot(q[0], q[1]);
          if (l < dmin) { dmin = l; umin = q; }
          if (l > dmax) { dmax = l; umax = q; }
        }
      } else {   // a box with rounded corners of radius r: the inner box's nearest point and farthest corner, r further
        var r = k === 'SimpleChemical' || k === 'StateVariable' || k === 'com.yworks.flowchart.terminator' ? m : k === 'Macromolecule' ? Math.min(parseFloat(pr.radius || 12), m) : 0;
        var ax = w / 2 - r, ay = h / 2 - r, q0 = [Math.max(P[0] - ax, Math.min(C[0], P[0] + ax)), Math.max(P[1] - ay, Math.min(C[1], P[1] + ay))];
        var f0 = [P[0] + (C[0] < P[0] ? ax : -ax), P[1] + (C[1] < P[1] ? ay : -ay)];
        umin = [q0[0] - C[0], q0[1] - C[1]]; dmin = Math.hypot(umin[0], umin[1]) - r;
        umax = [f0[0] - C[0], f0[1] - C[1]]; dmax = Math.hypot(umax[0], umax[1]) + r;
      }
      var unit = function (v) { var l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
      if (dmin >= C[2]) return { g: dmin - C[2], s: 1, u: unit(umin) };
      if (dmax <= C[2]) return { g: C[2] - dmax, s: -1, u: unit(umax) };
      return null;
    }
    function ringGap(i, p, cands, L, T) {
      var same = function (A, B) { return A[0] === B[0] && A[1] === B[1] && A[2] === B[2]; }, best = null;
      cands.filter(function (o, n) { return !cands.slice(0, n).some(function (o2) { return same(o2.C, o.C); }); }).forEach(function (o) {   // each circle once
        var C = o.C, mine = reach(i, p, C);
        if (!mine) return;
        var others = [];
        edges2.forEach(function (q, k) {
          [0, 1].forEach(function (end) {
            var j = end ? q.s : q.t, e2 = endOn(k, end, L);
            if (j == null || j === i || !e2 || !same(e2.C, C) || mv.n.has(j) || memberC(j, L) || nodes2[j].comp) return;
            var g = reach(j, centre(j), C);
            if (g) others.push({ j: j, P: centre(j), E: e2.E, r: g });
          });
        });
        others.forEach(function (x) {
          var dg = Math.abs(x.r.g - mine.g);
          if (dg > T || (best && dg >= best.dg)) return;
          best = { dg: dg, C: C, g: x.r.g, s: mine.s, o: o, others: others };
        });
      });
      if (!best) return null;
      var C = best.C, v = [p[0] - C[0], p[1] - C[1]], l = Math.hypot(v[0], v[1]);
      if (l < 1e-6) return null;
      v = [v[0] / l, v[1] / l];
      var lo = best.s > 0 ? C[2] : 0, hi = best.s > 0 ? C[2] + best.g + Math.hypot(boxOf(i)[2], boxOf(i)[3]) + 10 : C[2], at = p;
      for (var n = 0; n < 40; n++) {   // along the line from the centre: the gap grows outward outside the rail, inward inside it
        var mid = (lo + hi) / 2, Q = [C[0] + v[0] * mid, C[1] + v[1] * mid], r = reach(i, Q, C);
        var past = best.s > 0 ? r && r.s > 0 && r.g > best.g : !(r && r.s < 0 && r.g > best.g);
        if (past) hi = mid; else lo = mid;
        at = Q;
      }
      var marks = [], ext = [], mark = function (j, P, E, r) {   // beside the node, on the side away from its own line, 12 past it
        if (r.g < 1) return;
        var sd = [-r.u[1], r.u[0]];
        if ((E[0] - P[0]) * sd[0] + (E[1] - P[1]) * sd[1] > 0) sd = [-sd[0], -sd[1]];
        var b = boxOf(j), off = Math.abs(sd[0]) * b[2] / 2 + Math.abs(sd[1]) * b[3] / 2 + 12;   // 12: core.js GAP_OUT
        var r0 = [C[0] + r.u[0] * C[2], C[1] + r.u[1] * C[2]], r1 = [C[0] + r.u[0] * (C[2] + r.s * r.g), C[1] + r.u[1] * (C[2] + r.s * r.g)];
        var put = function (q, k) { return [q[0] + sd[0] * k, q[1] + sd[1] * k]; };
        marks.push([put(r0, off), put(r1, off)]);
        ext.push([r0, put(r0, off + 4)], [r1, put(r1, off + 4)]);
      };
      var mr = reach(i, at, C);
      if (mr) mark(i, at, best.o.E, mr);
      best.others.forEach(function (x) { if (Math.abs(x.r.g - best.g) < 0.5) mark(x.j, x.P, x.E, x.r); });
      return { at: at, marks: marks, ext: ext };
    }
    // the radial line of a bend point moved by the keys (core.js bendGuides): shown while it lies on it, no snapping
    function radialKeys(bp, B) {
      if (!active()) return null;
      var L = list(), k0 = -1, j0 = -1, out = [];
      edges2.forEach(function (q, k) { var a = q.pts.indexOf(bp); if (a >= 0) { k0 = k; j0 = a; } });
      if (k0 < 0) return null;
      [[0, 0], [edges2[k0].pts.length - 1, 1]].forEach(function (pe) {
        if (j0 !== pe[0]) return;
        var o = endOn(k0, pe[1], L);
        if (!o) return;
        var u = [o.E[0] - o.C[0], o.E[1] - o.C[1]], l = Math.hypot(u[0], u[1]);
        if (l < 1e-6) return;
        u = [u[0] / l, u[1] / l];
        var v = [B[0] - o.C[0], B[1] - o.C[1]];
        if (v[0] * u[0] + v[1] * u[1] > 0 && Math.abs(v[0] * u[1] - v[1] * u[0]) < 0.01) out.push(spoke(o.C, u, o.E, B), [o.E, B]);
      });
      return out;
    }
    // ---- stops on the rail (notes/make-a-circle/stops.md): where a member dragged along its circle is pulled (the keys
    // take none). The middle between its two neighbours (equal room on both sides, the one-member form of the even
    // spread) and the crossings of the circle its centre runs on with the level and upright lines through the centre of
    // each node joined to it off the circle (it then lines up with that node: its line comes in level or upright when
    // the node holds that row or column); only those within the free arc its neighbours leave. { a, j }: angle, the node lined up with
    function railR(C, i, phi) { return isProc(i) ? Math.sqrt(Math.max(0, C[2] * C[2] - Math.pow(along(i, phi == null ? angleOf(C, centre(i)) : phi) / 2, 2))) : C[2]; }   // the circle the member's centre runs on at angle phi (a process: its side middles on C)
    function stops(c, i) {
      var C = circleOf(c), ix = idx(), TAU = 2 * Math.PI, a = angleOf(C, centre(i)), o = [], out = [], mem = {};
      c.m.forEach(function (id) { var j = ix[id]; if (j != null) mem[j] = 1; if (j != null && j !== i) o.push({ j: j, a: angleOf(C, centre(j)) }); });
      if (o.length) {
        var rel = function (x) { var w = ((x - a) % TAU + TAU) % TAU; return w < 1e-9 ? TAU : w; };
        o.sort(function (p, q) { return rel(p.a) - rel(q.a); });
        var nx = o[0], pv = o[o.length - 1];
        out.push({ a: a + (rel(pv.a) - TAU + rel(nx.a)) / 2 + (ext(C, pv.j, pv.a, 1) - ext(C, nx.j, nx.a, -1)) / (2 * c.r) });
      }
      var seen = {};
      edges2.forEach(function (e) {
        var j = e.s === i ? e.t : e.t === i ? e.s : null;
        if (j == null || j === i || mem[j] || seen[j] || nodes2[j].comp) return;
        seen[j] = 1;
        var q = centre(j);
        [[q[1] - C[1], 1], [q[0] - C[0], 0]].forEach(function (w) {   // the level line through it (y fixed), the upright one (x fixed)
          [1, -1].forEach(function (sg) {   // each crossing found again with the radius at its own angle (a process not square runs on two radii)
            var a2 = null, rr = railR(C, i, a);
            for (var t = 0; t < 2; t++) {
              if (Math.abs(w[0]) > rr) { a2 = null; break; }
              var u = sg * Math.sqrt(rr * rr - w[0] * w[0]);
              a2 = w[1] ? Math.atan2(w[0], u) : Math.atan2(u, w[0]); rr = railR(C, i, a2);
            }
            if (a2 != null) out.push({ a: a2, j: j });
          });
        });
      });
      if (ringsOn() && gridSet.snap) {   // the circle grid's spokes, with Snap on, after the other stops
        for (var G = spokeGap(c), s = spokeSteps(c, G)[0], j = 0; j * s < 360 - 1e-9; j++) if (spokeEnd(c, j * s, G) <= c.r + 1e-6) out.push({ a: (j * s - 90) * Math.PI / 180, sp: true });   // the spokes that reach the rail
      }
      return out.filter(function (q) { var h = held(c, i, q.a, true, null); return h != null && Math.abs(wrapPi(h - q.a)) < 1e-6; });
    }
    // whether the stretch of circle c (k) round phi, between the two members it lies between, holds a line of the
    // circle's own (as drawn: ringGaps leaves it out); i, the node coming in, not counted
    function lineOn(c, k, i, phi) {
      var C = circleOf(c), ix = idx(), TAU = 2 * Math.PI, o = [];
      c.m.forEach(function (id) { var j = ix[id]; if (j != null && j !== i) o.push({ j: j, a: angleOf(C, centre(j)) }); });
      if (o.length < 2) return false;
      var rel = function (a) { return ((a - phi) % TAU + TAU) % TAU; };
      o.sort(function (p, q) { return rel(p.a) - rel(q.a); });
      var nx = o[0].j, pv = o[o.length - 1].j, own = owned();
      if (rel(o[0].a) + TAU - rel(o[o.length - 1].a) > Math.PI + 1e-9) return false;   // a line between two neighbours lies on the shorter way round (ringIds): a stretch over a half turn holds none, the free side of a circle of two
      return edges2.some(function (e) { return own.get(e.id) === k && ((e.s === nx && e.t === pv) || (e.s === pv && e.t === nx)); });
    }
    // a process at any angle on circle c at phi, held before its neighbours as close as room allows: a
    // member between the two it lies between (its slide stops before them), a process joining between those round phi;
    // null when there is no room. d: the drag, which keeps where the slide was last held, so a pointer gone on round past
    // the half turn stays at the end it reached
    function held(c, i, phi, member, d) {
      var C = circleOf(c), ix = idx(), TAU = 2 * Math.PI, ref = member ? angleOf(C, centre(i)) : phi, o = [];
      c.m.forEach(function (id) { var j = ix[id]; if (j != null && j !== i) o.push({ j: j, a: angleOf(C, centre(j)) }); });
      if (!o.length) return phi;
      var rel = function (a) { var d = ((a - ref) % TAU + TAU) % TAU; return d < 1e-9 ? TAU : d; };
      o.sort(function (p, q) { return rel(p.a) - rel(q.a); });
      var nx = o[0], pv = o[o.length - 1];
      var rm = room(C, i, ref, pv, rel(pv.a) - TAU, nx, rel(nx.a)), lo = rm.lo, hi = rm.hi;
      if (lo > hi) return member ? ref : null;
      var x = wrapPi(phi - ref), w = [x, x - TAU, x + TAU].filter(function (v) { return v >= lo && v <= hi; })[0];   // the free arc may reach past a half turn
      if (w == null) { var last = d && d.ringW != null ? d.ringW : x; w = Math.abs(last - lo) <= Math.abs(last - hi) ? lo : hi; }   // outside it: the end it was last nearer
      if (d) d.ringW = w;
      return ref + w;
    }
    // ---- the arrow keys on a member selected alone (notes/make-a-circle/keys.md): it slides along its circle, never off it.
    // The arrow read against the tangent there (along it: that way; across it: clockwise inward, anticlockwise outward),
    // a held key keeping its first way; 1 of arc a press, Shift 10; held before its neighbours (room). Written as a drop (settle), presses in a row one undo step
    var kKey, kRun;   // set in __run1: kKey { id, key, dir } of the key held; kRun { id, b0, t }: the run of presses since what holds the member was settled
    function ringDir(a, u) {   // +1 clockwise (the angle growing, y down), -1 anticlockwise
      var t = u[0] * -Math.sin(a) + u[1] * Math.cos(a), r = u[0] * Math.cos(a) + u[1] * Math.sin(a), n = Math.hypot(u[0], u[1]) || 1;
      if (Math.abs(t) / n > Math.sin(15 * Math.PI / 180)) return t > 0 ? 1 : -1;
      return r > 0 ? -1 : 1;
    }
    // the arrow keys on the selected circle: moved as a drag of it moves it (its members and what rides with them), 1 a
    // press (Shift: 10), the presses in a row one undo step
    function ringKey(d) {
      if (sel < 0 || !active() || shared.selN.length || shared.selE.length || shared.selP.length) return false;   // asked first on any arrow (keyTake): a map with no circles (CellDesigner) has no list
      var L = list(), c = L[sel];
      if (!c) return false;
      resizeTo(sel, [c.x + d[0], c.y + d[1], c.r], 'circle moved', true);
      return true;
    }
    function keyed(d, e) {
      if (!active() || shared.selN.length !== 1 || shared.selP.length || shared.svSel) return false;
      var i = shared.selN[0], n = nodes2[i];
      if (!n || !placeable(i) || shared.selE.some(function (k) { return !edges2[k] || (edges2[k].s !== i && edges2[k].t !== i); })) return false;   // alone, or with its own lines
      var L = list(), k = -1;
      L.forEach(function (c, j) { if (k < 0 && c.m.indexOf(n.id) >= 0 && onRail(circleOf(c), i)) k = j; });
      if (k < 0) return false;
      var c = L[k], C = circleOf(c), a = angleOf(C, centre(i)), step = Math.max(Math.abs(d[0]), Math.abs(d[1]));
      if (!kKey || kKey.id !== n.id || kKey.key !== e.key || !e.repeat) kKey = { id: n.id, key: e.key, dir: ringDir(a, [Math.sign(d[0]), Math.sign(d[1])]) };
      var dir = kKey.dir, to = held(c, i, a + dir * step / c.r, true, null);
      if (to != null && depsAt(n.id, k, L).length) to = floorHold(k, i, a, to);   // a joint of a circle joined at two: held at its floor (N3)
      if (to == null || dir * wrapPi(to - a) < 1e-9) return true;   // no room that way (or held back the other way, a member left nearer than the floor by a drag): nothing moves
      var b = boxOf(i), p = spot(C, i, to), nb = {}, id = n.id, eids = shared.selE.map(function (k2) { return edges2[k2].id; });
      if (!kRun || kRun.id !== id) { if (kRun) { clearTimeout(kRun.t); holders(kRun); } kRun = { id: id, b0: b, t: 0 }; }   // where the run of presses started, for what holds it once the keys stop
      nb[i] = [p[0] - b[2] / 2, p[1] - b[3] / 2, b[2], b[3]].map(function (v) { return +fmt(v); });
      commit(null, { name: 'moved along its circle', ids: [id], merge: true, parsed: true, sel: [id], selE: eids, write: function () {
        busy++; try { var i0 = idx()[id], p0 = centre(i0), q0 = isProc(i0) ? portsNow(i0) : null; setBoxes(nb); settle(c, C, C); if (depsAt(id, k, L).length) carryJoint(c, id, p0, q0); } finally { busy--; }   // a shared member: slid on its main, its dependents carried (main-circle.md N2)
        save(L);
      } });
      var run = kRun; clearTimeout(run.t); run.t = setTimeout(function () { holders(run); }, 150);
      return true;
    }
    // once the keys stop: what holds the member settled as after a plain drag (a compartment left or joined, the holders
    // grown), in the run's undo step; Full editing only, as core.js's own arrow keys
    function holders(run) {
      if (kRun === run) kRun = null;
      var id = run.id, b0 = run.b0; run.b0 = null;
      if (!b0 || !full() || !active()) return;
      var j = idx()[id];
      if (j == null) return;
      var set = new Set([j]), B0 = function (k) { return k === j ? b0 : boxOf(k); }, before = {};
      nodes2.forEach(function (q, k) { before[q.id] = B0(k); });
      holdSettle(regroup('plain', set, boxOf, B0), { grow: tops(set, false).map(function (k) { return nodes2[k].id; }), before: before, moving: [id] },
        function () { render(); paint(); }, function () { render(); paint(); });
    }
    // after the drop (core.js fixMoved, in the move's step): a node on a circle joins it (or stays), its lines laid along
    // it and a process's ports set; a member dropped off it leaves, its lines kept as they are
    function dropped(set, alone) {
      var heldOn = snapAt, JS = jslide; snapAt = -1; jslide = null; depMemo = null; shared.ringAs = null;   // the circle the drag held it on (snap): on it whatever its ends, which settle turns
      if (set.size > 1) { slideDrop(set, alone); return; }
      slid = null;
      if (!active() || set.size !== 1) return;
      var i = set.values().next().value, id = nodes2[i].id, L = list(), ch = false, lev = null;
      if (JS && JS.id !== id) JS = null;
      var main0 = L.findIndex(function (c) { return c.m.indexOf(id) >= 0; }), deps0 = main0 >= 0 ? depsAt(id, main0, L).map(function (k) { return L[k]; }) : [];   // its main before the drop, and the dependents joined through it
      var lg = loose, from = lg && lg.id === id && L.filter(function (c) { return c.id === lg.cid && c.m.indexOf(id) >= 0; })[0];   // the circle its let-go lines were laid along, while it is still a member
      loose = null; shared.loose = null;
      L.forEach(function (c, k) {
        var was = c.m.indexOf(id) >= 0, on2 = k === heldOn || (onRail(circleOf(c), i) && (was || !lineOn(c, k, i, angleOf(circleOf(c), centre(i)))));   // a node let go on a stretch holding a line of the circle's own (Alt, no catch) does not join
        if (was && JS && k > JS.k) return;   // a dependent of the main it slid on: carried below
        if (on2 && placeable(i)) {
          if (!was) c.m.push(id);
          var ix = idx(), ms = c.m.map(function (o) { return ix[o]; }).filter(function (j) { return j != null; });
          var need = rmin(ms, ms.map(function (j) { return angleOf(circleOf(c), centre(j)); }));
          settle(c, [c.x, c.y, Math.max(c.r, need)], circleOf(c));
          if (JS && k === JS.k) carryJoint(c, id, [JS.b0[0] + JS.b0[2] / 2, JS.b0[1] + JS.b0[3] / 2], JS.q0);   // slid on its main: its dependents carried by its shift (N2)
          shared.dirty = true; ch = true;
        } else if (was) {
          c.m.splice(c.m.indexOf(id), 1); ch = true;
          if (isProc(i)) lev = circleOf(c);   // level or upright again, its tips back on its axis
        }
      });
      var gone = deps0.length && L[main0].m.indexOf(id) < 0 ? deps0 : [];   // off its main (Shift): its dependents removed (N4)
      if (gone.length) {
        busy++;
        try { gone.forEach(function (c) { var q = c.m.indexOf(id); if (q >= 0) c.m.splice(q, 1); unmake(c); }); } finally { busy--; }
        L = L.filter(function (c) { return gone.indexOf(c) < 0; }); ch = true;
      }
      if (lev && !L.some(function (c) { return c.m.indexOf(id) >= 0; })) { busy++; try { levelEnds([i], lev); } finally { busy--; } }
      if (from && from.m.indexOf(id) < 0) {   // it left that circle (into another one too): its lines plain, the neighbours' tips at them on their axes
        busy++;
        try { plainLines(lg.ids); if (from.m.length && L.indexOf(from) >= 0) settle(from, circleOf(from), circleOf(from)); } finally { busy--; }
      }
      if (ch) save(L);
    }

    // ---- a node dropped from the palette onto a circle: its centre within 12 px on screen of the circle it would run on, it
    // joins the circle there as a drag would hold it (held before its neighbours), turned with the circle, in the step that makes it (create.js makeEntity)
    function taken(id) {
      if (!active()) return;
      var ix = idx(), i = ix[id];
      if (i == null || !placeable(i)) return;
      var p = centre(i), L = list(), best = -1, bd = Infinity;
      L.forEach(function (c, k) { var C0 = circleOf(c), dd = Math.abs(Math.hypot(p[0] - c.x, p[1] - c.y) - railR(C0, i, angleOf(C0, p))); if (dd <= 12 / V.z && dd < bd) { bd = dd; best = k; } });
      if (best < 0) return;
      var c = L[best], C = circleOf(c), phi = angleOf(C, p);
      if (lineOn(c, best, i, phi)) return;   // a stretch holding a line of the circle's own: not joined (as a drag)
      phi = held(c, i, phi, false, null); if (phi == null) return;
      var b = boxOf(i), q = spot(C, i, phi), nb = {};
      nb[i] = [q[0] - b[2] / 2, q[1] - b[3] / 2, b[2], b[3]].map(function (v) { return +fmt(v); });
      busy++;
      try {
        setBoxes(nb);
        c.m.push(id);
        ix = idx();
        var ms = c.m.map(function (o) { return ix[o]; }).filter(function (j) { return j != null; });
        var need = rmin(ms, ms.map(function (j) { return angleOf(C, centre(j)); }));
        settle(c, [c.x, c.y, Math.max(c.r, need)], C);
      } finally { busy--; }
      save(L);
    }

    // ---- a selection of several nodes dragged (stops.md, rule 8): the members of a circle not wholly selected slide on it
    // together, turned round its centre by the selection's own turn there (the mean of each member's), held before the
    // members left behind (room). The rest moves with
    // the pointer; a circle wholly selected moves with it (follow). Shift at the start (the selection by itself): all as one
    // slide(sets, alone): per circle { k, C, ms: [index], box, turn (degrees), rest (the box before), id: each by index }, or null
    function slide(sets, alone) {
      if (!active() || alone || !sets || !sets.n || sets.n.size < 2 || (!sets.dx && !sets.dy)) return null;
      var L = list(), ix = idx(), TAU = 2 * Math.PI, out = [];
      var whole = function (c) { return c.m.every(function (id) { return ix[id] == null || sets.n.has(ix[id]); }); };
      var hold = function (i) { var cs = L.filter(function (c) { return c.m.indexOf(nodes2[i].id) >= 0; }); return cs.length > 1 && !cs.every(whole); };   // a shared member selected stays, a member left behind on both (point 10), unless all its circles move whole
      L.forEach(function (c, k) {
        var ms = c.m.map(function (id) { return ix[id]; }).filter(function (i) { return i != null; }), H = ms.filter(function (i) { return sets.n.has(i) && hold(i); }), S = ms.filter(function (i) { return sets.n.has(i) && H.indexOf(i) < 0; });
        if ((!S.length && !H.length) || S.length === ms.length) return;
        var C = circleOf(c), sh = sharedIn(c, L);
        if (!ms.every(function (i) { return onAs(c, C, i, true, sh); })) return;   // a shared process on a second circle by its crossing ports
        var A = {}, sx0 = 0, sy0 = 0;
        S.forEach(function (i) { var p = centre(i), t; A[i] = angleOf(C, p); t = angleOf(C, [p[0] + sets.dx, p[1] + sets.dy]) - A[i]; sx0 += Math.cos(t); sy0 += Math.sin(t); });
        var w = Math.atan2(sy0, sx0), lo = -Infinity, hi = Infinity, O = ms.filter(function (i) { return S.indexOf(i) < 0; }).map(function (j) { return { j: j, a: angleOf(C, centre(j)) }; });
        S.forEach(function (i) {   // held's rule for each, against the members left behind
          var rel = function (a) { var d = ((a - A[i]) % TAU + TAU) % TAU; return d < 1e-9 ? TAU : d; };
          var o = O.slice().sort(function (p, q) { return rel(p.a) - rel(q.a); }), nx = o[0], pv = o[o.length - 1];
          var rm = room(C, i, A[i], pv, rel(pv.a) - TAU, nx, rel(nx.a));
          lo = Math.max(lo, rm.lo); hi = Math.min(hi, rm.hi);
        });
        w = lo > hi ? 0 : Math.max(lo, Math.min(hi, w));
        var r = { k: k, C: C, ms: S, box: {}, turn: {}, rest: {}, id: {} };
        S.forEach(function (i) {
          var phi = A[i] + w, b = boxOf(i), turn = isProc(i) ? w : 0;
          r.rest[i] = b; r.id[i] = nodes2[i].id;
          var p = spot(C, i, phi);
          r.box[i] = [p[0] - b[2] / 2, p[1] - b[3] / 2, b[2], b[3]];
          r.turn[i] = wrapPi(turn) * 180 / Math.PI;
        });
        H.forEach(function (i) { r.ms.push(i); r.rest[i] = r.box[i] = boxOf(i); r.turn[i] = 0; r.id[i] = nodes2[i].id; });
        out.push(r);
      });
      return out.length ? out : null;
    }
    // the drag (live.js livePose): each sliding member shown where the drop puts it, a process turned with it; kept for the drop
    function slidePose(sets, alone, out, rs) {
      shared.ringAs = null;
      if (rs) return;
      var S = slide(sets, alone);
      slid = S && { S: S, d: [sets.dx, sets.dy], n: sets.n };   // n: the drag's own moved set, so only its drop takes it (not a later key run)
      if (S) S.forEach(function (r) { r.ms.forEach(function (i) { out[i] = { box: r.box[i], turn: r.turn[i] }; }); });
      else if (railed1 && sets && sets.n && sets.n.size === 1 && sets.n.has(railed1.i)) { railPose(railed1, sets, out); depPose(railed1, sets, out); }
    }
    // a shared member sliding on its main (snap, jslide): its dependents shown as the drop leaves them, their members and
    // riders posed, their rings and own lines drawn on the circles as shown (shared.ringAs: circle id -> [x, y, r];
    // live.js ringWay), so two circles move and none is drawn as an oval (main-circle.md N2, N3): joined at it alone,
    // moved by its shift; joined at two, fitted again through both (refit)
    function depPose(R, sets, out) {
      if (!jslide || idx()[jslide.id] !== R.i) return;
      var s = [sets.dx || 0, sets.dy || 0], L = list(), ks = depsAt(jslide.id, jslide.k, L);
      if (!ks.length || Math.abs(s[0]) + Math.abs(s[1]) < 1e-9) return;
      if (!depMemo || depMemo.id !== jslide.id) {
        depMemo = { id: jslide.id, ds: ks.map(function (k) {
          var all = memberIdx(L[k]), sh = sharedIn(L[k], L);
          return { k: k, X: crossOf(k, L), fl: floorOf(L[k]), ms: all.filter(function (j) { return j !== R.i && !sh[nodes2[j].id]; }), rd: riderList(all, circleOf(L[k])) };
        }) };
      }
      var p0 = centre(R.i), p1 = [p0[0] + s[0], p0[1] + s[1]];
      shared.ringAs = {};
      depMemo.ds.forEach(function (D) {
        var c = L[D.k], M = circleOf(L[jslide.k]), F = refitAt(c, D.X, jslide.id, M, angleOf(M, p1), jslide.k, D.fl), nb = {}, ix = idx();
        if (F) {
          D.ms.forEach(function (j) { var b = boxOf(j), q = spot(F.C, j, F.At[nodes2[j].id]); nb[j] = [q[0] - b[2] / 2, q[1] - b[3] / 2, b[2], b[3]]; });
          riders(D.ms, nb, circleOf(c), D.rd, true, null, F.C);
          Object.keys(nb).forEach(function (j) { j = +j; if (out[j] || sets.n.has(j)) return; var t = isProc(j) && D.ms.indexOf(j) >= 0 ? wrapPi(F.At[nodes2[j].id] - angleOf(circleOf(c), centre(j))) * 180 / Math.PI : 0; out[j] = { box: nb[j], turn: t }; });
          D.ms.forEach(function (j) { if (!isProc(j) && out[j] && !sets.n.has(j)) { var P = molPorts(j, D.k, out[j].box, F.C, circleOf(c)); if (P) out[j].ports = P; } });   // its circle lines' ends where the fitted circle leaves its box, as the drop's (molEnds), so they are drawn as arcs of it
          D.X.forEach(function (x) {   // a crossing molecule (the one dragged, the other at rest): its lines of this circle end where the fitted circle leaves its box, as the drop's, so they are drawn as arcs of it, not bent
            var j = ix[x.id];
            if (j == null || isProc(j)) return;
            var o = out[j] || (j === R.i ? { box: (function (b) { return [b[0] + s[0], b[1] + s[1], b[2], b[3]]; })(boxOf(j)), turn: 0 } : { box: boxOf(j), turn: 0 });
            var P = molPorts(j, D.k, o.box, F.C, circleOf(c));
            if (!P) return;
            o.ports = Object.assign({}, o.ports || {}, P); out[j] = o;
          });
          shared.ringAs[c.id] = F.C;
          return;
        }
        D.ms.concat(D.rd.map(function (r) { return r.n; })).forEach(function (j) { if (out[j] || sets.n.has(j)) return; var b = boxOf(j); out[j] = { box: [b[0] + s[0], b[1] + s[1], b[2], b[3]], turn: 0 }; });
        shared.ringAs[c.id] = [c.x + s[0], c.y + s[1], c.r];
      });
    }
    // the ends of molecule j's own lines of circle k (circle O at rest) with its box at b1 on circle C: where C leaves the
    // box on each line's side (molEnds), as offsets from its centre by line index; null when it has none
    function molPorts(j, k, b1, C, O) {
      var own = owned(), p1 = [b1[0] + b1[2] / 2, b1[1] + b1[3] / 2], a1 = angleOf(C, p1), ports = {}, any = false;
      edges2.forEach(function (e, q) {
        if ((e.s !== j && e.t !== j) || own.get(e.id) !== k) return;
        var o2 = e.s === j ? e.t : e.s, w = o2 != null && o2 !== j ? leaveAt(C, b1, a1, sideOf(O, j, o2, e.t === j)) : null;
        if (w) { ports[q] = [w[0] - p1[0], w[1] - p1[1]]; any = true; }
      });
      return any ? ports : null;
    }
    // a member dragged alone along its circle (snap): shown as the drop puts it, its centre on the circle where the drag
    // has it and everything at it turned round the circle's centre by its turn along the circle, so its circle lines end
    // on the circle and are drawn along it (yrender rings): a process's square turned with it (its ports with it,
    // live.js posePort), a molecule's or a gate's circle lines' ends turned, the node itself drawn upright
    function railPose(R, sets, out) {
      var i = R.i, c = list()[R.k];
      if (!c || !active() || c.m.indexOf(nodes2[i].id) < 0) return;
      var C = circleOf(c), b = boxOf(i), p0 = centre(i), p1 = [p0[0] + (sets.dx || 0), p0[1] + (sets.dy || 0)];
      var t = angleOf(C, p1) - angleOf(C, p0);
      t = wrapPi(t);
      if (Math.abs(t) < 1e-9) return;
      var o = { box: [b[0] + (sets.dx || 0), b[1] + (sets.dy || 0), b[2], b[3]], turn: 0 };
      if (isProc(i)) o.turn = t * 180 / Math.PI;
      else {
        var own = owned(), co = Math.cos(t), si = Math.sin(t), ports = {}, any = false, b1 = o.box, a1 = angleOf(C, p1);
        edges2.forEach(function (e, k) {
          if ((e.s !== i && e.t !== i) || own.get(e.id) !== R.k || !e.path) return;
          var a = e.s === i ? ['sx', 'sy'] : ['tx', 'ty'], q = a.map(function (x) { return parseFloat(e.path.getAttribute(x)) || 0; });
          var o2 = e.s === i ? e.t : e.s, w = o2 != null && o2 !== i ? leaveAt(C, b1, a1, sideOf(C, i, o2, e.t === i)) : null;   // where the circle leaves the box where the drag has it, as the drop's ends (molEnds): a turned end lies off it where the box meets the circle at another slant
          ports[k] = w ? [w[0] - p1[0], w[1] - p1[1]] : [q[0] * co - q[1] * si, q[0] * si + q[1] * co]; any = true;
        });
        if (!any) return;
        o.ports = ports;
      }
      out[i] = o;
    }
    // the drop of such a selection (moveFix, after the move): the members put where the drag showed them (the last pose,
    // taken only when the boxes are where its move left them), their circles settled (places, ends, lines along them)
    function slideDrop(set, alone) {
      var Z = slid; slid = null;
      if (!Z || Z.n !== set || alone || !active()) return;
      var L = list(), ix = idx();   // by id: an earlier fix may have read the map again
      var ok = Z.S.every(function (r) { return L[r.k] && r.ms.every(function (i) { var j = ix[r.id[i]], b = j != null && boxOf(j), b0 = r.rest[i]; return b && Math.abs(b[0] - b0[0] - Z.d[0]) < 0.01 && Math.abs(b[1] - b0[1] - Z.d[1]) < 0.01; }); });
      if (!ok) return;
      var nb = {};
      shared.movedFrom = {};
      Z.S.forEach(function (r) { r.ms.forEach(function (i) { nb[ix[r.id[i]]] = r.box[i].map(function (v) { return +fmt(v); }); shared.movedFrom[r.id[i]] = r.rest[i]; }); });
      busy++;
      try { setBoxes(nb); Z.S.forEach(function (r) { settle(L[r.k], r.C, r.C); }); } finally { busy--; }
      save(L);
    }
    // the lines member i lets go of (ids, owned by circles L through own), by id, each with its ends' ports while the drag
    // runs: [source, target] offsets, null where the end keeps its own (a molecule's goes to its centre, core.js line); at
    // a neighbour process a bent antenna's tip (on the circle) put on its axis, its antenna past its side middle, unless the line
    // to the member (at: its centre where the pointer has it) leaves along the circle, as the drop settles it (procEnds:
    // the first-segment rule), so its antenna is drawn as the drop will have it (stops.md, rule 5)
    function looseEnds(i, ids, own, L, at) {
      var out = new Map();
      ids.forEach(function (eid) {
        var e = edges2.filter(function (q) { return q.id === eid; })[0], c = L[own.get(eid)], C = c && circleOf(c);
        out.set(eid, [0, 1].map(function (end) {
          var n = e && (end ? e.t : e.s);
          if (n == null || n === i || !C || !isProc(n) || !e.path) return null;
          var o = [num(e.path, end ? 'tx' : 'sx') || 0, num(e.path, end ? 'ty' : 'sy') || 0], m = toSide(n, o, C), Lm = Math.hypot(m[0], m[1]);
          if (m === o || Lm < 1e-6) return null;
          var q = centre(n), t = [q[0] + o[0], q[1] + o[1]], d = [at[0] - t[0], at[1] - t[1]], tg = [-(t[1] - C[1]), t[0] - C[0]];   // the first-segment rule, as procEnds at the drop: the line to the member where the pointer has it
          if (tg[0] * m[0] + tg[1] * m[1] < 0) tg = [-tg[0], -tg[1]];
          var an = function (u, v) { return Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(u[0], u[1]) * Math.hypot(v[0], v[1]) || 1)))); };
          if (Math.hypot(d[0], d[1]) >= 1 && an(d, tg) < an(d, m) && an(d, tg) <= RING_FOLLOW) return null;   // it leaves along the circle: the antenna stays bent
          var An = antOf(n);
          return [m[0] * (Lm + An) / Lm, m[1] * (Lm + An) / Lm];
        }));
      });
      return out;
    }
    // the lines that were a member's circle lines, the member dragged off: straight, no bend points, their ends at a
    // molecule's centre (a process keeps its antenna tips), as drawn during the drag; in the step under way
    function plainLines(ids) {
      var pts = [], ends = [];
      edges2.forEach(function (e, k) {
        if (ids.indexOf(e.id) < 0) return;
        pts = pts.concat(e.pts);
        [0, 1].forEach(function (end) { var n = end ? e.t : e.s; if (n != null && !nodes2[n].hub) ends.push({ k: k, end: end, to: [0, 0] }); });
      });
      if (pts.length) { setText(GE.unbend(shared.text, pts)); parse(); }
      if (ends.length) { setText(endsText(ends)); parse(); }
    }
    // with Snap to grid on (Alt or Ctrl not held): a circle made, added, moved or resized by its handles keeps its centre on
    // the grid, and made, added or resized its diameter a whole number of ring steps (s: the circle's own), else its radius a whole number of grid steps (the default
    // ring step became Grid size; the radius kept on the grid), never under floor (stops.md, rule C; book/circle-grid-plan.html: a node at its top, bottom or sides then
    // stands in a row or column of the square grid)
    function onGridC(C, floor, free, s) {
      if (!gridSet.snap || free) return C;
      var g = gridSet.step, rs = s > 0 ? s : 2 * g, k = Math.round(2 * C[2] / rs);
      if (k * rs / 2 < (floor || 0) - 1e-9) k = Math.ceil(2 * floor / rs - 1e-9);
      return [Math.round(C[0] / g) * g, Math.round(C[1] / g) * g, Math.max(1, k) * rs / 2];
    }

    // ---- the circle itself: selected by a click on free space inside it, moved by a drag inside it, resized by its handles
    function free(P) { var h = hit(P); return (!h || (h.n != null && h.p == null && asSpace(h.n))) && !edgeAt(P); }
    function inside(c, P, pad) { return Math.hypot(P[0] - c.x, P[1] - c.y) <= c.r + (pad || 0); }
    function circleAt(P) {   // the smallest circle round P, as an index, or -1
      var L = list(), best = -1;
      L.forEach(function (c, k) { if (inside(c, P, 6 / V.z) && (best < 0 || c.r < L[best].r)) best = k; });
      return best;
    }
    function handleAt(c, P) {   // which handle of the selected circle's box is under P: [hx, hy] (0, 1, 2), or null
      var b = [c.x - c.r, c.y - c.r, 2 * c.r, 2 * c.r], tol = Math.max(5, 8 / V.z), o = 3.3, hx = -1, hy = -1;
      [b[0] - o, b[0] + b[2] / 2, b[0] + b[2] + o].forEach(function (x, k) { if (Math.abs(P[0] - x) <= tol) hx = k; });
      [b[1] - o, b[1] + b[3] / 2, b[1] + b[3] + o].forEach(function (y, k) { if (Math.abs(P[1] - y) <= tol) hy = k; });
      return hx >= 0 && hy >= 0 && hx !== 1 && hy !== 1 ? [hx, hy] : null;   // the corners only
    }
    function memberIdx(c) { var ix = idx(); return c.m.map(function (id) { return ix[id]; }).filter(function (i) { return i != null; }); }
    // circle k (c, at rest O) shown on C as settle will place it (At: angles kept, keepJoint, refit): each member at its
    // angle turned with it, a molecule's
    // circle lines ending where C leaves its box, its riders as one picture with it (rule 9); into out by node index
    function poseCircle(k, c, O, C, At, ms, R, out) {
      var nb = {}, T = {};
      ms.forEach(function (i) {
        var phi = At && At[nodes2[i].id] != null ? At[nodes2[i].id] : angleOf(O, centre(i));
        var b = boxOf(i), p = spot(C, i, phi);
        nb[i] = [p[0] - b[2] / 2, p[1] - b[3] / 2, b[2], b[3]]; T[i] = phi;
      });
      riders(ms, nb, O, R, true, null, C);
      Object.keys(nb).forEach(function (j) {
        j = +j;
        if (out[j]) return;
        out[j] = { box: nb[j], turn: isProc(j) && T[j] != null ? wrapPi(T[j] - angleOf(O, centre(j))) * 180 / Math.PI : 0 };
        if (!isProc(j) && T[j] != null) { var P = molPorts(j, k, nb[j], C, O); if (P) out[j].ports = P; }
      });
    }
    // a molecule shared with an earlier circle stays where it is while a circle it joins is shown elsewhere (ring: circle id
    // -> [x, y, r], the circles as shown), but that circle's own lines at it end where the circle shown leaves its box, as
    // settle puts them at the drop: those ports posed, with its box as posed or at rest
    function poseShared(L, ring, out) {
      L.forEach(function (c2, k2) {
        var C = ring[c2.id], sh = C && sharedIn(c2, L), ix = idx();
        if (!C) return;
        Object.keys(sh).forEach(function (id) {
          var j = ix[id];
          if (j == null || isProc(j)) return;
          var b = out[j] ? out[j].box : boxOf(j), P = molPorts(j, k2, b, C, circleOf(c2));
          if (!P) return;
          if (!out[j]) out[j] = { box: b, turn: 0 };
          out[j].ports = Object.assign(out[j].ports || {}, P);
        });
      });
    }
    function circPose(sets, alone, out) { if (cpose) Object.keys(cpose).forEach(function (j) { if (!out[j]) out[j] = cpose[j]; }); }
    function ghosts(c, C, ms, R, At) {   // where the members and the nodes riding with them go, as outlines, while the circle is dragged (At: a joint's angle, keepJoint)
      var A = ms.map(function (i) { return angleOf(circleOf(c), centre(i)); }), nb = {};
      ms.forEach(function (i, j) {
        var phi = At && At[nodes2[i].id] != null ? At[nodes2[i].id] : A[j];
        var b = boxOf(i), q = spot(C, i, phi);
        nb[i] = [q[0] - b[2] / 2, q[1] - b[3] / 2, b[2], b[3]];
      });
      riders(ms, nb, circleOf(c), R, true, null, C);
      return Object.keys(nb).map(function (k) { return nb[k]; });
    }
    // a main dragged or resized: each dependent shown as it follows (main-circle.md N6): joined at one member, carried by
    // that member's shift; at two, fitted again through both (refit); its members as outlines and its ring where it goes
    // (drag.as: circle id -> [x, y, r], marks)
    function depGhosts(k, L, dr) {
      dr.as = null;
      var c = L[k], ix = idx();
      L.forEach(function (c2, k2) {
        var X = k2 > k && mainOf(k2, L) === k ? crossOf(k2, L) : [];
        if (!X.length || X.length > 2) return;
        var P = {}, N = {}, sh = sharedIn(c2, L);
        X.forEach(function (x) { var i = ix[x.id]; P[x.key] = crossAt(x); N[x.key] = crossAt(x, dr.C, angleOf(circleOf(c), centre(i)), k); });
        if (X.some(function (x) { return !P[x.key] || !N[x.key]; })) return;
        var ms = memberIdx(c2).filter(function (i) { return !sh[nodes2[i].id]; }), G = dr.ghosts || (dr.ghosts = []);
        if (X.length === 2) {
          var F = refit(c2, P, N, floorOf(c2));
          if (!F) return;
          (dr.as || (dr.as = {}))[c2.id] = F.C;
          ms.forEach(function (i) { var b = boxOf(i), q = spot(F.C, i, F.At[nodes2[i].id]); G.push([q[0] - b[2] / 2, q[1] - b[3] / 2, b[2], b[3]]); });
          if (dr.pose) poseCircle(k2, c2, circleOf(c2), F.C, F.At, ms, dr.rd[k2] || (dr.rd[k2] = riderList(memberIdx(c2), circleOf(c2))), dr.pose);
          return;
        }
        var p0 = P[X[0].key], s = [N[X[0].key][0] - p0[0], N[X[0].key][1] - p0[1]];
        (dr.as || (dr.as = {}))[c2.id] = [c2.x + s[0], c2.y + s[1], c2.r];
        ms.forEach(function (i) { var b = boxOf(i); G.push([b[0] + s[0], b[1] + s[1], b[2], b[3]]); });
        if (dr.pose) poseCircle(k2, c2, circleOf(c2), dr.as[c2.id], null, ms, dr.rd[k2] || (dr.rd[k2] = riderList(memberIdx(c2), circleOf(c2))), dr.pose);
      });
    }
    // the circle whose own line is under P (point 1): the first click on such a line takes the circle; -1 when none, or
    // when a line of that circle is selected already (the circle's part chosen: the click takes the line)
    function lineCircle(P) {
      var h = hit(P);
      if (!h || h.e == null || h.p != null || h.grp || h.glyph) return -1;
      var own = owned(), k = own.get(edges2[h.e].id);
      if (k == null || shared.selE.some(function (q) { return own.get(edges2[q].id) === k; })) return -1;
      return k;
    }
    function down(e) {
      tap = null;
      if (e.button !== 0 || !active() || !V.view.contains(e.target) || !editing(e) || tool || link) return;   // a palette tool or a line in hand: the press is theirs
      var f0 = blk && blk.querySelector('#m2-ed-cdiam');
      if (f0 && document.activeElement === f0) f0.blur();   // a diameter typed, the field left by a press on the map: applied before the press lets the circle go
      var P = at(e), L = list(), lk = function () { return e.shiftKey ? -1 : lineCircle(P); };   // asked only where a press may be on a line
      if (sel >= 0 && L[sel]) {
        var c = L[sel], hd = handleAt(c, P);
        if (!hd && !(inside(c, P) && free(P))) {   // a press elsewhere: let go, the press goes on as usual (on a line of this circle: that line, the second click)
          var was = sel, k1 = lk(); sel = -1; paint();
          if (k1 >= 0 && k1 !== was) tap = { x: e.clientX, y: e.clientY, P: P, k: k1 };
          return;
        }
        e.preventDefault(); e.stopImmediatePropagation();
        var el = V.view, k = sel, d0 = Math.hypot(P[0] - c.x, P[1] - c.y), ms = memberIdx(c), floor = floorOf(c), rs = null;
        drag = { k: k, C: circleOf(c), ghosts: null, hd: !!hd, Q: null, rd: {} };
        try { el.setPointerCapture(e.pointerId); } catch (er) { failed("circles.js down", er); }
        var move = function (ev) {
          var Q = at(ev);
          drag.Q = Q;
          var fr = ev.altKey || ev.ctrlKey;
          if (hd) drag.C = onGridC([c.x, c.y, Math.max(floor, Math.round(c.r + Math.hypot(Q[0] - c.x, Q[1] - c.y) - d0))], floor, fr, c.step);
          else { var G0 = onGridC([Math.round(c.x + Q[0] - P[0]), Math.round(c.y + Q[1] - P[1]), c.r], floor, fr); drag.C = [G0[0], G0[1], c.r]; }   // moved: its diameter as it is (a typed one stays)
          var J = keepJoint(k, L, drag.C, !hd); drag.C = J.C;   // a dependent: its joint kept (main-circle.md N5)
          drag.ghosts = ms.length ? ghosts(c, drag.C, ms, rs || (rs = riderList(ms, circleOf(c))), J.At) : null;
          drag.pose = {};
          depGhosts(k, L, drag);
          var sh0 = sharedIn(c, L);   // its own members shown where the drop puts them, their lines drawn as arcs of the circle there (rule 5)
          poseCircle(k, c, circleOf(c), drag.C, J.At, ms.filter(function (i) { return !sh0[nodes2[i].id]; }), rs, drag.pose);
          var shown = Object.assign({}, drag.as || {}); shown[c.id] = drag.C;
          poseShared(L, shown, drag.pose);   // its lines at a molecule it shares with its main end on it as shown
          cpose = drag.pose;
          if (poseNodes()) shared.ringAs = shown;   // after the poses (slidePose clears it)
          else cpose = null;
          paint();
        };
        var up = function () {
          el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
          var C = drag.C; drag = null; note = '';
          if (cpose) { cpose = null; shared.ringAs = null; unshift(); }
          resizeTo(k, C, hd ? 'circle resized' : 'circle moved');
        };
        el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
        return;
      }
      var k2 = lk();
      if (k2 >= 0) tap = { x: e.clientX, y: e.clientY, P: P, k: k2 };   // taken on release: the editor selects the line, then the circle takes its place
      else if (!e.shiftKey && circleAt(P) >= 0 && free(P)) tap = { x: e.clientX, y: e.clientY, P: P };   // taken on release, so a drag still moves the map or draws an area
    }
    // a click (no move) on free space inside a circle: that circle selected, after the editor's own click cleared the
    // selection; on a line of a circle: the line the editor selected let go, its circle selected
    function up(e) {
      var t = tap; tap = null;
      if (!t || e.button !== 0 || Math.hypot(e.clientX - t.x, e.clientY - t.y) >= 5 || !active()) return;
      var k = t.k != null ? t.k : circleAt(t.P);
      if (k >= 0) setTimeout(function () {
        if (!active()) return;
        if (t.k != null) { shared.selN = []; shared.selE = []; shared.selP = []; }
        else if (shared.selN.length || shared.selE.length || shared.selP.length) return;
        sel = k; note = ''; paint();
      }, 0);
    }
    // its lines between neighbouring members straight (no bend points, sharp, a molecule's end at its centre) and its
    // processes set free level or upright, their tips back on their axes, in the same step
    function remove() {
      var L = list();
      if (sel < 0 || !L[sel]) return;
      var c = L[sel], all = memberIdx(c), ids = all.length ? lines(all, circleOf(c), c) : [];   // its own lines alone made plain (a line a joined circle owns stays)
      L.splice(sel, 1);
      if (!all.some(isProc) && !ids.length) { letGo(c, L); change(L, 'circle deleted'); }
      else commit(null, { name: 'circle deleted', parsed: true, write: function () {
        busy++;
        try { unmake(c); letGo(c, L); save(L); } finally { busy--; }
      } });
      sel = -1; paint();
    }
    // a circle joined to the removed c keeps a member it shared only while that member stays on it: a shared process,
    // set level by unmake, is on it by its ports no more and is let go (as on opening: a member off its rail); a circle
    // left with fewer than two members by it goes
    function letGo(c, L) {
      var ix = idx();
      for (var k = L.length - 1; k >= 0; k--) {
        var d = L[k], C = circleOf(d), sh = sharedIn(d, L), n0 = d.m.length;
        d.m = d.m.filter(function (id) { return c.m.indexOf(id) < 0 || sh[id] || ix[id] == null || onRail(C, ix[id]); });
        if (d.m.length < 2 && d.m.length < n0) L.splice(k, 1);   // only a circle that lost members here; an empty or one-member circle of its own stays
      }
    }
    // ---- Distribute nodes evenly (book/distribute-evenly.html): equal room between neighbours, measured along the circle
    // from where one member's shape leaves it to where the next one's meets it, the order round the circle kept. Anchors keep
    // their place and the others are spread in each stretch between two anchors: a member lined up with a node off the circle joined to it (its centre in that node's row or column); with
    // members selected (only), every member not selected. With no anchor the member nearest the top stays.
    function anchored(c, i, only) {
      if (list().some(function (o) { return o.id !== c.id && o.m.indexOf(nodes2[i].id) >= 0; })) return true;   // a shared member: kept (its other circle)
      if (only) return only.indexOf(i) < 0;
      var ci = centre(i), ix = idx(), mem = {};
      c.m.forEach(function (id) { if (ix[id] != null) mem[ix[id]] = 1; });
      return edges2.some(function (e) {
        var j = e.s === i ? e.t : e.t === i ? e.s : null;
        if (j == null || j === i || mem[j] || nodes2[j].comp) return false;
        var q = centre(j);
        return Math.abs(q[0] - ci[0]) < 0.5 || Math.abs(q[1] - ci[1]) < 0.5;
      });
    }
    // the angles on circle C (same centre as c's): member id -> angle for those that move; null when none can move;
    // tight: true when some neighbours would lack room (the circle then grown by the caller)
    function evenAngles(c, C, only) {
      var TAU = 2 * Math.PI, ms = memberIdx(c);
      if (ms.length < 2) return null;
      var o = ms.map(function (i) { return { i: i, a: angleOf(C, centre(i)), fix: anchored(c, i, only) }; }).sort(function (p, q) { return p.a - q.a; });
      if (!o.some(function (p) { return p.fix; })) {
        var top = o.reduce(function (b, p) { var d = function (x) { return Math.abs(wrapPi(x.a + Math.PI / 2)); }; return d(p) < d(b) ? p : b; });
        top.fix = true;
      }
      if (o.every(function (p) { return p.fix; })) return null;
      o.forEach(function (p) { p.w = p.a; });
      var n = o.length, R = C[2];
      o.forEach(function (P, k) {
        if (!P.fix) return;
        var mv = [], q = (k + 1) % n;
        while (!o[q].fix) { mv.push(o[q]); q = (q + 1) % n; }
        if (!mv.length) return;
        var Q = o[q], span = ((Q.a - P.a) % TAU + TAU) % TAU;
        if (span < 1e-9) span = TAU;   // one anchor: the stretch runs round to it
        for (var it = 0; it < 6; it++) {   // the extents along the circle depend on the angles: a few rounds settle them
          var e0 = ext(C, P.i, P.a, 1), tot = e0 + ext(C, Q.i, Q.a, -1);
          mv.forEach(function (m) { tot += ext(C, m.i, m.w, -1) + ext(C, m.i, m.w, 1); });
          var gap = (span * R - tot) / (mv.length + 1), pos = P.a * R + e0;
          mv.forEach(function (m) { pos += gap + ext(C, m.i, m.w, -1); m.w = pos / R; pos += ext(C, m.i, m.w, 1); });
        }
      });
      var out = {}, moved = false, tight = false;
      o.forEach(function (p, k) {
        var q = o[(k + 1) % n], g = ((q.w - p.w) % TAU + TAU) % TAU;
        if ((!p.fix || !q.fix) && !roomy(C, p.i, p.w, q.i, q.w, 1, g)) tight = true;   // two anchors side by side are left as they are
        if (!p.fix) { out[nodes2[p.i].id] = p.w; if (Math.abs(wrapPi(p.w - p.a)) * R > 0.5) moved = true; }
      });
      return { at: out, moved: moved, tight: tight };
    }
    // k: the circle's index; only: the members to move (indices), else every member not an anchor. One undo step; nothing
    // when nothing moves
    function distribute(k, only) {
      var L = list(), c = L[k];
      if (!c) return;
      var C0 = circleOf(c), R = C0[2], res = null;
      for (var g = 0; g < 40; g++) { res = evenAngles(c, [C0[0], C0[1], R], only); if (!res || !res.tight) break; R *= 1.05; }
      if (!res || (!res.moved && R === C0[2])) return;
      var C = [C0[0], C0[1], Math.round(R * 100) / 100];
      commit(null, { name: 'distributed evenly', parsed: true, write: function () { settle(c, C, C0, res.at); save(L); } });
      paint();
    }
    // the members selected with the one right-clicked (i), all on one circle: that circle's index and the members, else null
    function evenSel(i) {   // a member shared by two circles: the one holding every member selected
      var L = list(), id = nodes2[i].id;
      if (shared.selN.indexOf(i) < 0) return null;
      for (var k = 0; k < L.length; k++) {
        if (L[k].m.indexOf(id) < 0) continue;
        var on = shared.selN.filter(function (j) { return L[k].m.indexOf(nodes2[j].id) >= 0; });
        if (on.length >= 2 && on.length === shared.selN.length) return { k: k, ms: on };
      }
      return null;
    }
    // Take off the circle, a member's right-click: as a Shift drag off it that does not move it (dropped), one undo step:
    // it leaves the circle, its circle lines plain and straight, a process level or upright again, the circle kept; a
    // member shared by two circles leaves its main and its dependent is removed (main-circle.md N4)
    function takeOff(i) {
      var L = list(), id = nodes2[i].id, ks = [];
      L.forEach(function (c, k) { if (c.m.indexOf(id) >= 0) ks.push(k); });
      if (!ks.length) return;
      var own = owned(), ids = edges2.filter(function (e) { return (e.s === i || e.t === i) && ks.indexOf(own.get(e.id)) >= 0; }).map(function (e) { return e.id; });
      var c0 = L[ks[0]], gone = depsAt(id, ks[0], L).map(function (k) { return L[k]; });   // a joint: it leaves its main, its dependents removed (main-circle.md N4)
      ks.forEach(function (k) { L[k].m.splice(L[k].m.indexOf(id), 1); });
      commit(null, { name: 'taken off the circle', parsed: true, write: function () {
        busy++;
        try {
          if (isProc(i)) levelEnds([i], circleOf(c0));
          if (ids.length) plainLines(ids);
          gone.forEach(unmake);
          var L2 = L.filter(function (c) { return gone.indexOf(c) < 0; });
          if (c0.m.length) settle(c0, circleOf(c0), circleOf(c0));
          save(L2);
        } finally { busy--; }
      } });
      paint();
    }
    function add(P) {
      var L = list();
      var C = onGridC([Math.round(P[0]), Math.round(P[1]), ADD_R], ADD_R);
      L.push({ id: '', x: C[0], y: C[1], r: C[2], m: [] }); change(L, 'circle added');
      shared.selN = []; shared.selE = []; shared.selP = []; sel = L.length - 1; paint();
    }
    function cursor(P, nothing) {
      var h = -1;
      if (active() && !drag && nothing) list().some(function (c, k) { if (inside(c, P)) { h = k; return true; } return false; });
      if (h !== hov) { hov = h; paint(); }
      if (!active() || sel < 0 || drag) return null;
      var c = list()[sel];
      if (!c) return null;
      var hd = handleAt(c, P);
      if (hd) return hd[0] === hd[1] ? 'nwse-resize' : 'nesw-resize';
      return nothing && inside(c, P) ? 'move' : null;
    }
    // a right click on the selected circle, or on a circle's own line not itself selected (a click there selects the circle,
    // the second click the line): the circle's own menu
    function ownAt(P) { var c = sel >= 0 && list()[sel]; return !!(active() && P && ((c && inside(c, P) && free(P)) || lineCircle(P) >= 0)); }

    // copy and paste of the circle selected alone (create.js clipCopy, clipCut, clipPaste): the circle itself, its centre
    // and radius, no members (they come only when selected, a copy of all of them pasting as a circle: sbgn_edit
    // clipCircles); pasted as an empty circle moved by dx, dy, one undo step, selected. P: a right click, over it
    function clipOwn(P) {
      var c = sel >= 0 && active() && selKey === mapKey() && !shared.selN.length && !shared.selE.length && !shared.selP.length && list()[sel];
      if (!c || (P && !ownAt(P))) return null;
      return { own: 'circle', x: c.x, y: c.y, r: c.r, box: [c.x - c.r, c.y - c.r, 2 * c.r, 2 * c.r], glyphs: [], all: [] };
    }
    function pasteOwn(c, dx, dy) {
      var L = list();
      var pc = { id: '', x: +(c.x + dx).toFixed(2), y: +(c.y + dy).toFixed(2), r: c.r, m: [] }; if (c.step > 0) pc.step = c.step; L.push(pc); change(L, 'pasted');
      shared.selN = []; shared.selE = []; shared.selP = []; sel = L.length - 1; selKey = mapKey(); note = ''; paint();
      return true;
    }

    function __run1() {
    THETA = 12 * Math.PI / 180; TOL = 2; ADD_R = 50; ANT = 10; ARROW = 11; RING_FOLLOW = Math.PI / 12;   // RING_FOLLOW: yrender's, how far from the tangent a line still keeps its antenna bent   // ANT: sbgn_edit's ANT, the antenna of a new process (rail.md, rule 2)
    REACH = 120; PLACES = [-Math.PI / 2, 0, Math.PI / 2, Math.PI]; OFF = Math.PI / 720;   // OFF: a quarter of a degree, as yrender's TURN_MIN
    escFor = false; lit = null; fgMemo = null; sel = -1; hov = -1; tap = null; drag = null; snapAt = -1; railed1 = null; busy = 0; loose = null; slid = null; carry = []; jslide = null; depMemo = null; cpose = null; kKey = null; kRun = null; antMemo = [null, null]; antKeep = new Map(); antKeepOf = null; ownKey = null; ownSet = new Map(); blk = null; note = '';
    paintFix.push(marks); snapFix.push(snap); snapFix.push(ringPre); snapFix.push(radial); snapFix.push(ringSnap); gridFix.push(ringPaint); tidyFix.push(ringTidy); bendGuideFix.push(radialKeys); moveFix.push(dropped); livePose.push(slidePose); livePose.push(circPose); parseFix.push(follow); parseFix.push(keepAnts); commitFix.push(grow); commitFix.push(keep); madeFix.push(taken);
    bendLocks.push(function (id) { return owned().has(id); });
    keyTake.push(ringKey); keyTake.push(keyed);
    railed.push(function (id) { return active() && list().some(function (c) { return c.m.indexOf(id) >= 0; }); });   // a circle's member: no Put on line or Take off line
    ownSels.push(function () { return sel >= 0 && active(); });   // the map's own block hidden while a circle is selected (create.js palShow)
    ownMenus.push(ownAt); ownCursors.push(cursor);
    ownClips.push({ out: clipOwn, del: remove, put: pasteOwn, why: function () { return noteSays('ring').refuse ? 'Not pasted (this map takes no circle).' : null; } });
    window.addEventListener('m2-circle-grid', function () { if (active()) { propsMark(list(), true); paint(); } });   // Settings' Angle step changed: the spokes and the marks again
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('pointerup', up, true);
    window.addEventListener('keydown', function (e) {   // Delete or Backspace removes the selected circle, Esc lets it go
      if (e.key === 'Escape') { var hb = document.getElementById('m2-ed-help-box'); escFor = !!document.querySelector('.m2-cx') || !!(hb && !hb.hidden) || !!tool || !!link; }   // a menu, the help box or a tool in hand takes this Esc
      if (sel < 0 || selKey !== mapKey() || !active() || shared.selN.length || shared.selE.length || shared.selP.length || shared.typing || /input|textarea|select/i.test(document.activeElement.tagName) || document.querySelector('.m2-cx')) return;
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); e.stopImmediatePropagation(); remove(); }
    }, true);
    document.addEventListener('keydown', function (e) {   // Esc lets the circle go, once a window or list open has taken its own
      if (sel >= 0 && e.key === 'Escape' && !e.defaultPrevented && !escFor) { sel = -1; paint(); }
      escFor = false;
    });
    // the right-click menu (atlas-app.html): on the selected circle its own menu, Delete alone (as a background image's);
    // Circles (experimental), unless the map's limits say no: Make a circle over a node of a selection where a loop among the selected nodes is found (loopFor), last of the node's changing items; Add circle on empty map space,
    // beside Paste (both put something where the click was)
    window.m2EditRing = function () {
      if (!active() || !rclick) return null;
      var lc = lineCircle(rclick);
      if (lc >= 0 && lc !== sel) { shared.selN = []; shared.selE = []; shared.selP = []; sel = lc; note = ''; paint(); }   // shown selected, as a click there selects it, so its menu's Remove circle names what it takes
      if (ownAt(rclick)) { var k0 = sel, ev = list()[k0] && memberIdx(list()[k0]).length >= 2 ? function () { distribute(k0); } : null; return { del: remove, delName: 'Remove circle', even: ev }; }
      var h = hit(rclick), q = {};
      if (h && h.n != null && h.p == null && list().some(function (c) { return c.m.indexOf(nodes2[h.n].id) >= 0; })) { var n0 = h.n; q.off = function () { takeOff(n0); }; }   // a member: Take off the circle (as Delete)
      var es = q.off && evenSel(h.n);
      if (es) q.even = function () { distribute(es.k, es.ms); };   // several members of one circle selected: only they are spread
      if (noteSays('ring').refuse) return q.off ? q : null;   // Make a circle and Add circle (experimental), not under Strict SBGN (the table of pairs); a circle on the map stays selectable and deletable
      var lp = h && h.n != null && h.p == null && shared.selN.indexOf(h.n) >= 0 ? loopFor(shared.selN.slice()) : null;
      var pl = lp && planFor(lp);
      if (!pl) lp = null;   // a loop sharing nodes with circles where none can be made (C4)
      if (lp) {   // offered only where it makes a circle; the loop kept, lit on the map while the pointer is on the item (B5)
        q.make = function () { make(lp); };
        q.lit = function (show) {
          lit = show ? pl.ms.map(function (i) { return nodes2[i].id; }) : null; paint();   // the members to be made
          if (show) { var off = function () { document.removeEventListener('keydown', off, true); window.removeEventListener('pointerdown', off, true); if (lit) setTimeout(function () { if (!document.querySelector('.m2-cx')) { lit = null; paint(); } }, 0); }; document.addEventListener('keydown', off, true); window.addEventListener('pointerdown', off, true); }   // the menu closed by a key or a click elsewhere: nothing lit
        };
        window.m2EditLoop = lp.map(function (i) { return nodes2[i].id; });   // the tests read the loop found
      }
      if (!q.off && !q.make && emptyClick() && !edgeAt(rclick)) { var P = rclick.slice(); return { add: function () { add(P); } }; }
      return q.off || q.make || q.even ? q : null;
    };
    window.m2EditCircles = function () { return active() ? list() : []; };   // the tests read the circles kept
    window.m2EditOwnLines = function () { var o = {}; owned().forEach(function (k, id) { o[id] = k; }); return o; };   // and each circle's own lines (line id -> circle index)
    }
    export function __start() { __run1(); }
