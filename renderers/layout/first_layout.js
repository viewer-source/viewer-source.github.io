// first_layout: a first drawing for a model that comes with none (an SBML file without a layout), from the model alone.
// Plain data in, places out: no page, no file format (the SBML part, renderers/converter/sbml_first.js, reads the file
// and writes the places back as a layout). The same file serves both editors.
//   place(model, opt) -> { glyphs, processes, sinks, lines, compartments, width, height }
//     model.species:   [{ id, name, compartment, ids: ['CHEBI:15422', 'M_atp_c', ...] (what the species is), w, h }]
//     model.reactions: [{ id, reactants: [{ species, ref }], products: [...], modifiers: [...] }]   (Process Description)
//     model.influences: [{ id, source, target, sign }]   (Activity Flow: a line from species to species, no process)
//     model.compartments: [{ id, outside }]
//     opt.layout, opt.DOMParser: layout.js and a DOMParser, for the aligning pass (left out when not given)
//     opt.stage: 1 a layered drawing from the arrows, 2 with its main line straight, 3 with the small things beside their
//     process, 4 by kind (metabolic, signalling, logical; small) with each kind's settings (book/first-layout-stages.md),
//     the drawing a file opens with when no stage is given; 0 the free drawing (stress majorisation, below) opened before
//     opt.settings: stage 4 only, one setting in place of the kind's tries (the tests' measures)
//   stages 1 to 4 also give feedbacks (lines drawn back up), from stage 2 mainLine: the main line's species glyphs, top
//   first, from stage 3 pools: the species drawn once per use as a common molecule is, and beside: the glyphs beside a
//   process; stage 4 kind, settings (the one kept) and enzymes: the species drawn once per action beside each process
//   glyphs: [{ id, species, x, y, w, h, copy }]  boxes by their top left corner; a common molecule has one copy per use
//   processes: [{ reaction, x, y, w, h }]
//   sinks: [{ id, reaction, role, x, y, w, h }]  a source (role 'substrate') or sink ('product') of a reaction with no
//                                                reactant or no product
//   lines: [{ reaction, glyph, role, ref }]      role: substrate, product, modifier; for an influence, reaction is its id
//   compartments: [{ id, x, y, w, h }]           only where two compartments or more hold species and every species
//                                                lies in its own compartment's box (else none, compartmentsLeftOut: how many)
// Steps: common molecules apart; stress majorisation (Gansner, Koren and North 2004) from a classical scaling start
// (pivot MDS, Brandes and Pich 2006), each part of the network apart, packed in rows; turned to lie wide; overlaps
// pushed apart; the aligning pass of layout.js at a wide reach, overlaps again, then layout.js's grid as Snap map to grid.
// Deterministic: the same model gives the same places.
(function (root) {
  'use strict';

  // ---- the common molecules: drawn once per reaction where two reactions or more use them ----
  // Built from Reactome's trivial molecules (graph-importer trivialMolecules.txt), Escher's cofactors (Builder.jsx) and
  // a MetExplore side-compound list; ChEBI identifiers with their charge forms. Keys are matched against a species'
  // ChEBI identifiers, then its id and name made plain (plainName).
  var COMMON = [
    ['H2O', '15377', ['h2o', 'water']],
    ['H+', '15378 24636', ['h', 'h+', 'proton', 'hydron', 'hydrogenion']],
    ['ATP', '15422 30616', ['atp', 'adenosinetriphosphate', 'adenosine5triphosphate']],
    ['ADP', '16761 456216', ['adp', 'adenosinediphosphate', 'adenosine5diphosphate']],
    ['AMP', '16027 456215', ['amp', 'adenosinemonophosphate', 'adenosine5monophosphate']],
    ['NAD+', '15846 57540', ['nad', 'nad+', 'nicotinamideadeninedinucleotide']],
    ['NADH', '16908 57945', ['nadh']],
    ['NADP+', '18009 58349', ['nadp', 'nadp+']],
    ['NADPH', '16474 57783 13392', ['nadph']],
    ['Phosphate', '18367 43474 26078 35780', ['pi', 'phosphate', 'orthophosphate', 'hpo4', 'hydrogenphosphate']],
    ['Diphosphate', '29888 18361 33019', ['ppi', 'diphosphate', 'pyrophosphate']],
    ['CoA', '15346 57287', ['coa', 'coenzymea', 'coash']],
    ['O2', '15379', ['o2', 'oxygen', 'dioxygen']],
    ['CO2', '16526', ['co2', 'carbondioxide']],
    ['GTP', '15996 37565', ['gtp']],
    ['GDP', '17552 58189', ['gdp']],
    ['UDP', '17659 58223', ['udp']],
    ['FAD', '16238 57692', ['fad']],
    ['NH4+', '28938 16134', ['nh4', 'nh4+', 'nh3', 'ammonium', 'ammonia']],
    ['FADH2', '17877 58307', ['fadh2']],
    ['UTP', '15713 46398', ['utp']],
    ['UMP', '16695', ['ump']],
    ['GMP', '17345', ['gmp']],
    ['H2O2', '16240', ['h2o2', 'hydrogenperoxide']],
    ['HCO3-', '17544', ['hco3', 'hco3-', 'bicarbonate', 'hydrogencarbonate']],
    ['OH-', '16234', ['oh', 'oh-', 'oh1', 'hydroxide']],
    ['PAP', '17985', ['pap', 'adenosine35bisphosphate']],
    ['Superoxide', '18421', ['o2-', 'o2s', 'superoxide']],
    ['dATP', '16284', ['datp']],
    ['dADP', '16174', ['dadp']]
  ];
  var BY_CHEBI = {}, BY_NAME = {};
  COMMON.forEach(function (c) {
    c[1].split(' ').forEach(function (n) { BY_CHEBI['CHEBI:' + n] = c[0]; });
    c[2].forEach(function (n) { BY_NAME[n] = c[0]; });
  });
  // a name or id made plain: a compartment in brackets or a compartment ending taken off, case, spaces and signs aside
  function plainName(s) {
    s = String(s || '').toLowerCase().trim();
    s = s.replace(/\s*[[(][^\])]*[\])]\s*$/, '');   // 'ATP [cytosol]', 'NADH (mito)'
    s = s.replace(/^[ms]_/, '').replace(/_(c|m|e|p|x|r|n|g|l|v|h|i|s|cyt|cyto|mit|mito|ext|nuc)\d*$/, '');   // M_atp_c, atp_c
    return s.replace(/[\s_,'’-]/g, '');
  }
  function commonOf(sp) {
    var ids = sp.ids || [];
    for (var i = 0; i < ids.length; i++) if (BY_CHEBI[String(ids[i]).toUpperCase()]) return BY_CHEBI[String(ids[i]).toUpperCase()];
    var a = plainName(sp.id), b = plainName(sp.name);
    return BY_NAME[a] || BY_NAME[b] || (b.slice(-1) === '+' ? BY_NAME[b.slice(0, -1)] : null) || null;
  }

  // ---- the network laid out: nodes (species glyphs, processes, sources and sinks) and the lines between them ----
  var PROC = 16, SINK = 20, UNIT = 80;   // a process's side; a source or sink's; the length of one line

  function network(model, pools) {
    var species = model.species || [], reactions = model.reactions || [], uses = {};
    var byId = {}; species.forEach(function (s) { byId[s.id] = s; uses[s.id] = 0; });
    reactions.forEach(function (r) {
      var seen = {};
      ['reactants', 'products', 'modifiers'].forEach(function (k) { (r[k] || []).forEach(function (e) { if (byId[e.species] && !seen[e.species]) { seen[e.species] = 1; uses[e.species]++; } }); });
    });
    var common = {}, enzyme = {}, converted = {};   // enzyme (stage 4): a copy per action, its own box kept for what it is converted in
    species.forEach(function (s) { var c = commonOf(s) || (pools && pools[s.id]); if (c === 'enzyme') enzyme[s.id] = 1; else if (c && uses[s.id] > 1) common[s.id] = c; });
    reactions.forEach(function (r) { (r.reactants || []).concat(r.products || []).forEach(function (e) { converted[e.species] = 1; }); });
    var nodes = [], lines = [], taken = {}, first = {};
    function nid(base) { var k = base, n = 1; while (taken[k]) k = base + '_' + (++n); taken[k] = 1; return k; }
    function add(n) { n.i = nodes.length; nodes.push(n); return n; }
    species.forEach(function (s) {   // every species once, a common one as its first copy
      first[s.id] = add({ id: nid('fl_' + s.id), kind: 'species', species: s.id, w: s.w || 80, h: s.h || 30, compartment: s.compartment, copy: false, used: false, common: !!common[s.id] });
    });
    var edges = [], arcs = [], conv = [];   // arcs: [from, to] in the direction the model reads (stage 1); conv: whether a conversion's (stage 2)
    function edge(a, b, len) { edges.push([a.i, b.i, len]); }
    reactions.forEach(function (r) {
      var p = add({ id: 'r:' + r.id, kind: 'process', reaction: r.id, w: PROC, h: PROC, ins: [], outs: [] });
      var comps = {};
      [['reactants', 'substrate'], ['products', 'product'], ['modifiers', 'modifier']].forEach(function (q) {
        (r[q[0]] || []).forEach(function (e) {
          var s = byId[e.species]; if (!s) return;
          var g = first[s.id];
          if (common[s.id]) {   // one copy per use; its first use takes the species' own glyph
            if (g.used) g = add({ id: nid('fl_' + s.id), kind: 'species', species: s.id, w: g.w, h: g.h, compartment: s.compartment, copy: true, common: true });
            g.used = true;
          } else if (enzyme[s.id] && q[1] === 'modifier') {   // one copy per action; the first takes the own glyph if nothing converts the species
            if (g.used || converted[s.id]) g = add({ id: nid('fl_' + s.id), kind: 'species', species: s.id, w: g.w, h: g.h, compartment: s.compartment, copy: true, common: false });
            g.used = true;
          }
          comps[s.compartment] = 1;
          lines.push({ reaction: r.id, glyph: g.id, role: q[1], ref: e.ref || null });
          g.links = (g.links || 0) + 1; g.proc = p.i; g.role = q[1];   // stage 3: a glyph with one line, beside its process
          edge(g, p, common[s.id] ? 0.7 : 1);
          arcs.push(q[1] === 'product' ? [p.i, g.i] : [g.i, p.i]); conv.push(q[1] !== 'modifier' && !common[s.id]);
          if (q[1] === 'substrate') p.ins.push(g.i); else if (q[1] === 'product') p.outs.push(g.i);
        });
      });
      var cs = Object.keys(comps); p.compartment = cs.length === 1 ? cs[0] : null;
      [['substrate', p.ins], ['product', p.outs]].forEach(function (q) {   // nothing consumed or nothing produced: a source or sink
        if (q[1].length) return;
        var k = add({ id: nid('fl_sink_' + r.id), kind: 'sink', reaction: r.id, role: q[0], w: SINK, h: SINK, compartment: p.compartment, proc: p.i, links: 1 });
        edge(k, p, 0.7);
        arcs.push(q[0] === 'substrate' ? [k.i, p.i] : [p.i, k.i]); conv.push(true);
        (q[0] === 'substrate' ? p.ins : p.outs).push(k.i);
      });
    });
    (model.influences || []).forEach(function (f) {
      var a = first[f.source], b = first[f.target];
      if (!a || !b || a === b) return;
      edge(a, b, 1.5); a.links = (a.links || 0) + 1; b.links = (b.links || 0) + 1;
      arcs.push([a.i, b.i]); conv.push(true);
      lines.push({ reaction: f.id, glyph: b.id, from: a.id, role: f.sign || 'influence' });
    });
    return { nodes: nodes, edges: edges, arcs: arcs, conv: conv, lines: lines };
  }

  // ---- stress majorisation, one part of the network at a time ----
  function distances(n, adj, src) {   // shortest paths by line lengths (Dijkstra on a small binary heap)
    var d = new Float64Array(n).fill(Infinity), heap = [[0, src]];
    d[src] = 0;
    while (heap.length) {
      var top = heap[0], last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        for (var i = 0; ;) { var l = 2 * i + 1, r = l + 1, m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; var t = heap[i]; heap[i] = heap[m]; heap[m] = t; i = m; }
      }
      var du = top[0], u = top[1];
      if (du > d[u]) continue;
      for (var k = 0; k < adj[u].length; k++) {
        var v = adj[u][k][0], nd = du + adj[u][k][1];
        if (nd < d[v]) {
          d[v] = nd; heap.push([nd, v]);
          for (var j = heap.length - 1; j > 0;) { var p = (j - 1) >> 1; if (heap[p][0] <= heap[j][0]) break; var t2 = heap[p]; heap[p] = heap[j]; heap[j] = t2; j = p; }
        }
      }
    }
    return d;
  }
  function stress(part, adj, compOf) {   // part: node indices; returns [x, y] in units of one line
    var n = part.length, at = new Map();
    part.forEach(function (v, i) { at.set(v, i); });
    var ladj = part.map(function (v) { return adj[v].filter(function (e) { return at.has(e[0]); }).map(function (e) { return [at.get(e[0]), e[1]]; }); });
    var D = new Float64Array(n * n);
    for (var i = 0; i < n; i++) { var di = distances(n, ladj, i); for (var j = 0; j < n; j++) D[i * n + j] = di[j]; }
    var comp = part.map(compOf);   // nodes of two compartments held a little further apart, so each compartment keeps together
    for (i = 0; i < n; i++) for (j = 0; j < n; j++) if (comp[i] && comp[j] && comp[i] !== comp[j]) D[i * n + j] *= 1.3;
    var x = new Float64Array(n), y = new Float64Array(n);
    if (n === 1) return [x, y];
    if (n === 2) { x[1] = D[1]; return [x, y]; }
    // pivot MDS: k pivots chosen far apart, the double-centred distances to them, two leading directions
    var k = Math.min(50, n), piv = [0], near = new Float64Array(n).fill(Infinity);
    while (piv.length < k) {
      var p = piv[piv.length - 1], best = -1, far = -1;
      for (var a = 0; a < n; a++) { near[a] = Math.min(near[a], D[p * n + a]); if (near[a] > far) { far = near[a]; best = a; } }
      if (far <= 0) break;
      piv.push(best);
    }
    k = piv.length;
    var C = new Float64Array(n * k), colMean = new Float64Array(k), rowMean = new Float64Array(n), all = 0;
    for (var r = 0; r < n; r++) for (var c = 0; c < k; c++) { var v2 = D[piv[c] * n + r]; v2 *= v2; C[r * k + c] = v2; colMean[c] += v2 / n; rowMean[r] += v2 / k; all += v2 / (n * k); }
    for (r = 0; r < n; r++) for (c = 0; c < k; c++) C[r * k + c] = -0.5 * (C[r * k + c] - colMean[c] - rowMean[r] + all);
    function power(out, other) {   // a leading direction of C C^T by power iteration, kept apart from other
      var b = new Float64Array(n);
      for (var i3 = 0; i3 < n; i3++) b[i3] = ((i3 * 7919) % 101) / 101 - 0.5;   // a fixed start
      for (var it = 0; it < 100; it++) {
        var t = new Float64Array(k), nb = new Float64Array(n);
        for (var i4 = 0; i4 < n; i4++) for (var c2 = 0; c2 < k; c2++) t[c2] += C[i4 * k + c2] * b[i4];
        for (i4 = 0; i4 < n; i4++) { var s = 0; for (c2 = 0; c2 < k; c2++) s += C[i4 * k + c2] * t[c2]; nb[i4] = s; }
        if (other) { var dot = 0; for (i4 = 0; i4 < n; i4++) dot += nb[i4] * other[i4]; for (i4 = 0; i4 < n; i4++) nb[i4] -= dot * other[i4]; }
        var len = 0; for (i4 = 0; i4 < n; i4++) len += nb[i4] * nb[i4]; len = Math.sqrt(len) || 1;
        for (i4 = 0; i4 < n; i4++) b[i4] = nb[i4] / len;
      }
      for (var i5 = 0; i5 < n; i5++) out[i5] = b[i5];
      return b;
    }
    var e1 = power(new Float64Array(n), null), e2 = power(new Float64Array(n), e1);
    for (i = 0; i < n; i++) { x[i] = e1[i]; y[i] = e2[i]; }
    // scaled so the mean line has its length, then majorised: each node moved to the weighted mean its distances ask for
    var sd = 0, sg = 0;
    for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) { var dd = D[i * n + j]; if (!isFinite(dd)) continue; sd += Math.hypot(x[i] - x[j], y[i] - y[j]) / dd; sg += 1; }
    var sc = sd ? sg / sd : 1;
    for (i = 0; i < n; i++) { x[i] *= sc; y[i] *= sc; }
    var rounds = Math.max(30, Math.min(300, Math.floor(3e7 / (n * n))));   // a large network stops sooner: its start is close already
    for (var round = 0; round < rounds; round++) {
      var moved = 0;
      for (i = 0; i < n; i++) {
        var nx = 0, ny = 0, ws = 0, xi = x[i], yi = y[i], row = i * n;
        for (j = 0; j < n; j++) {
          if (j === i) continue;
          var dij = D[row + j], w = 1 / (dij * dij), dx = xi - x[j], dy = yi - y[j], dist = Math.sqrt(dx * dx + dy * dy) || 1e-9;
          nx += w * (x[j] + dij * dx / dist); ny += w * (y[j] + dij * dy / dist); ws += w;
        }
        nx /= ws; ny /= ws;
        moved += Math.abs(nx - xi) + Math.abs(ny - yi);
        x[i] = nx; y[i] = ny;
      }
      if (moved / n < 0.002) break;
    }
    return [x, y];
  }
  function lieWide(x, y) {   // turned so the longest spread lies across, the first node to the left
    var n = x.length, mx = 0, my = 0;
    for (var i = 0; i < n; i++) { mx += x[i] / n; my += y[i] / n; }
    var a = 0, b = 0, c = 0;
    for (i = 0; i < n; i++) { var dx = x[i] - mx, dy = y[i] - my; a += dx * dx; b += dx * dy; c += dy * dy; }
    var t = 0.5 * Math.atan2(2 * b, a - c), co = Math.cos(t), si = Math.sin(t);
    for (i = 0; i < n; i++) { var u = x[i] - mx, v = y[i] - my; x[i] = u * co + v * si; y[i] = -u * si + v * co; }
    if (n > 1 && x[0] > 0) for (i = 0; i < n; i++) x[i] = -x[i];
  }

  // ---- boxes kept apart ----
  function apart(nodes, gap, rounds) {   // each overlapping pair pushed apart along the axis it overlaps less on
    for (var r = 0; r < rounds; r++) {
      var cell = 160, grid = new Map(), any = false;
      nodes.forEach(function (n, i) {
        var x0 = Math.floor((n.x - n.w / 2) / cell), x1 = Math.floor((n.x + n.w / 2) / cell), y0 = Math.floor((n.y - n.h / 2) / cell), y1 = Math.floor((n.y + n.h / 2) / cell);
        for (var a = x0; a <= x1; a++) for (var b = y0; b <= y1; b++) { var k = a + ',' + b; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); }
      });
      var done = new Set();
      grid.forEach(function (list) {
        for (var p = 0; p < list.length; p++) for (var q = p + 1; q < list.length; q++) {
          var i = Math.min(list[p], list[q]), j = Math.max(list[p], list[q]), key = i * 1e6 + j;
          if (done.has(key)) continue;
          done.add(key);
          var A = nodes[i], B = nodes[j];
          var ox = (A.w + B.w) / 2 + gap - Math.abs(A.x - B.x), oy = (A.h + B.h) / 2 + gap - Math.abs(A.y - B.y);
          if (ox <= 0 || oy <= 0) continue;
          any = true;
          var wa = A.kind === 'process' ? 0.3 : B.kind === 'process' ? 0.7 : 0.5;   // a process stays nearer its place
          if (ox < oy) { var sx = A.x < B.x || (A.x === B.x && i < j) ? -1 : 1; A.x += sx * ox * (1 - wa); B.x -= sx * ox * wa; }
          else { var sy = A.y < B.y || (A.y === B.y && i < j) ? -1 : 1; A.y += sy * oy * (1 - wa); B.y -= sy * oy * wa; }
        }
      });
      if (!any) return r;
    }
    return rounds;
  }

  // ---- the aligning pass: layout.js's tidy on a GraphML of the places ----
  function align(net, opt, tol, link) {
    var o = ['<?xml version="1.0" encoding="UTF-8"?><graphml xmlns="http://graphml.graphdrawing.org/xmlns" xmlns:y="http://www.yworks.com/xml/graphml"><key id="d0" for="node" yfiles.type="nodegraphics"/><key id="d1" for="edge" yfiles.type="edgegraphics"/><graph id="G" edgedefault="directed">'];
    net.nodes.forEach(function (n, i) { o.push('<node id="n' + i + '"><data key="d0"><y:ShapeNode><y:Geometry x="' + (n.x - n.w / 2) + '" y="' + (n.y - n.h / 2) + '" width="' + n.w + '" height="' + n.h + '"/></y:ShapeNode></data></node>'); });
    net.edges.forEach(function (e, i) { o.push('<edge id="e' + i + '" source="n' + e[0] + '" target="n' + e[1] + '"><data key="d1"><y:PolyLineEdge><y:Path sx="0" sy="0" tx="0" ty="0"/></y:PolyLineEdge></data></edge>'); });
    o.push('</graph></graphml>');
    var out = opt.layout.tidy(o.join(''), 'grid', [], false, { DOMParser: opt.DOMParser, tol: tol, link: link })[0];
    var re = /<node id="n(\d+)"><data key="d0"><y:ShapeNode><y:Geometry x="([^"]+)" y="([^"]+)" width="([^"]+)" height="([^"]+)"/g, m;
    while ((m = re.exec(out))) { var n = net.nodes[+m[1]]; n.x = +m[2] + +m[4] / 2; n.y = +m[3] + +m[5] / 2; }
  }

  // ---- stage 1, direction: a layered drawing (Sugiyama, Tagawa and Toda 1981), the pathway's start at the top ----
  // Steps, one part of the network at a time: the lines that go back up (feedbacks) found by a depth-first walk from
  // where the pathway starts (nodes nothing points to, a species only consumed or acting before a modifier only, the
  // model's order among them) and turned for the layering alone; layers by the longest path, then each start pulled down
  // to just above what it points to; a line across several layers given a point on each; the order in each layer by
  // barycentres, down and up, the order with the fewest crossings kept; across, each node moved towards the mean of its
  // neighbours with its order and gaps kept (the least squares under order constraints, by merging blocks).
  // Stage 2 adds the main line: the chain of conversions (a substrate or product line of a species not common, an
  // influence) through the most species, held in one column; each row ordered again round it while that crosses fewer
  // drawn lines.
  // stage 4: the layers tightened, each node moved to the layer its lines ask for (the median of its neighbours' layers,
  // one apart), between the last layer above it and the first below; fewer and shorter long lines (Gansner, Koutsofios,
  // North and Vo 1993 make the total length least by network simplex; this is its cheap local form)
  function tighten(n, din, dout, topo, layer) {
    for (var round = 0; round < 8; round++) {
      var moved = 0;
      topo.forEach(function (u) {
        if (!din[u].length && !dout[u].length) return;
        var lo = 0, hi = Infinity, want = [];
        din[u].forEach(function (w) { lo = Math.max(lo, layer[w] + 1); want.push(layer[w] + 1); });
        dout[u].forEach(function (w) { hi = Math.min(hi, layer[w] - 1); want.push(layer[w] - 1); });
        want.sort(function (a, b) { return a - b; });
        var m = want[(want.length - 1) >> 1], t = Math.max(lo, Math.min(hi === Infinity ? m : hi, m));
        if (t !== layer[u]) { layer[u] = t; moved++; }
      });
      if (!moved) break;
    }
    var low = Infinity; for (var i = 0; i < n; i++) low = Math.min(low, layer[i]);
    if (low) for (i = 0; i < n; i++) layer[i] -= low;
  }
  var LAYER_GAP = 40, ACROSS_GAP = 24, THROUGH = 8;   // between layers; between boxes in a layer; a line's point's width
  function layered(part, nodes, arcs, chainArcs, straight, size, cfg) {
    cfg = cfg || {};
    var LG = cfg.layerGap || LAYER_GAP, AG = cfg.acrossGap || ACROSS_GAP;
    var at = new Map(); part.forEach(function (v, i) { at.set(v, i); });
    var n = part.length, out = [], inn = [];
    for (var i = 0; i < n; i++) { out.push([]); inn.push([]); }
    var conv = new Set();   // the lines of a conversion (stage 2): substrate and product of a species not common, an influence
    arcs.forEach(function (a, ai) { var u = at.get(a[0]), w = at.get(a[1]); if (u === undefined || w === undefined || u === w) return; out[u].push(w); inn[w].push(u); if (chainArcs && chainArcs[ai]) conv.add(u + ',' + w); });
    // where the pathway starts: nothing points to it; consumed or influencing before acting only (a modifier), a common
    // molecule last (a walk from NAD+ would enter glycolysis halfway and take its first steps for a feedback)
    var actsOnly = function (u) { var nd = nodes[part[u]]; return nd.kind === 'species' && out[u].every(function (w) { return nodes[part[w]].kind === 'process' && !nodes[part[w]].ins.some(function (g) { return g === part[u]; }); }); };
    var starts = [];
    for (i = 0; i < n; i++) if (!inn[i].length) starts.push(i);
    var after = function (u) { return nodes[part[u]].common ? 2 : actsOnly(u) ? 1 : 0; };
    starts.sort(function (a, b) { return after(a) - after(b) || a - b; });
    // feedbacks: a depth-first walk; a line to a node still on the walk's path goes back up
    var state = new Int8Array(n), order = [], back = new Set();
    function walk(s) {
      var stack = [[s, 0]]; state[s] = 1; order.push(s);
      while (stack.length) {
        var top = stack[stack.length - 1], u = top[0];
        if (top[1] < out[u].length) {
          var w = out[u][top[1]++];
          if (state[w] === 1) back.add(u + ',' + w);
          else if (!state[w]) { state[w] = 1; order.push(w); stack.push([w, 0]); }
        } else { state[u] = 2; stack.pop(); }
      }
    }
    starts.forEach(function (s) { if (!state[s]) walk(s); });
    for (;;) {   // a part that is all loops: from the node that gives out most against what it takes, the model's order after
      var best = -1, bs = -Infinity;
      for (i = 0; i < n; i++) if (!state[i]) { var sc = out[i].length - inn[i].length - (nodes[part[i]].common ? 1e6 : 0); if (sc > bs) { bs = sc; best = i; } }
      if (best < 0) break;
      walk(best);
    }
    var dout = [], din = [];   // the lines with the feedbacks turned
    for (i = 0; i < n; i++) { dout.push([]); din.push([]); }
    for (i = 0; i < n; i++) out[i].forEach(function (w) { if (back.has(i + ',' + w)) { dout[w].push(i); din[i].push(w); } else { dout[i].push(w); din[w].push(i); } });
    // layers: the longest path from the top, then each start pulled down to just above what it points to
    var layer = new Int32Array(n), indeg = din.map(function (l) { return l.length; }), q = [], topo = [];
    for (i = 0; i < n; i++) if (!indeg[i]) q.push(i);
    while (q.length) { var u = q.shift(); topo.push(u); dout[u].forEach(function (w) { layer[w] = Math.max(layer[w], layer[u] + 1); if (!--indeg[w]) q.push(w); }); }
    for (i = topo.length - 1; i >= 0; i--) {
      u = topo[i];
      if (din[u].length || !dout[u].length) continue;
      var m = Infinity; dout[u].forEach(function (w) { m = Math.min(m, layer[w]); });
      layer[u] = Math.max(layer[u], m - 1);
    }
    if (cfg.tighten) tighten(n, din, dout, topo, layer);
    var L = 0; for (i = 0; i < n; i++) L = Math.max(L, layer[i] + 1);
    // the nodes of the drawing: the part's own and a point per layer crossed by a longer line
    var V = [], E = [], through = new Map();   // through: the points of the lines between two nodes, by 'from,to' in the turned direction
    for (i = 0; i < n; i++) { var sz = (size && size[part[i]]) || nodes[part[i]]; V.push({ v: i, layer: layer[i], w: sz.w, h: sz.h }); }
    for (i = 0; i < n; i++) dout[i].forEach(function (w) {
      var prev = i, pts = [];
      for (var k = layer[i] + 1; k < layer[w]; k++) { V.push({ v: -1, layer: k, w: THROUGH, h: 0 }); E.push([prev, V.length - 1]); prev = V.length - 1; pts.push(prev); }
      E.push([prev, w]);
      var key = i + ',' + w; if (pts.length) through.set(key, (through.get(key) || []).concat(pts));
    });
    var up = V.map(function () { return []; }), down = V.map(function () { return []; });
    E.forEach(function (e) { down[e[0]].push(e[1]); up[e[1]].push(e[0]); });
    var rank = new Map(); order.forEach(function (v, k) { rank.set(v, k); });
    var rows = []; for (i = 0; i < L; i++) rows.push([]);
    V.forEach(function (x, k) { x.key = x.v >= 0 ? rank.get(x.v) : Infinity; rows[x.layer].push(k); });
    // a point's first place: after the node its line comes from, so the walk's order holds
    V.forEach(function (x, k) { if (x.v < 0) { var src = k; while (V[src].v < 0) src = up[src][0]; x.key = V[src].key + 0.5; } });
    rows.forEach(function (r) { r.sort(function (a, b) { return V[a].key - V[b].key || a - b; }); });
    var pos = new Float64Array(V.length);
    function number() { rows.forEach(function (r) { r.forEach(function (k, j) { pos[k] = j; }); }); }
    function crossings() {   // between each two layers: the lines sorted by their upper end, inversions of their lower ends
      var c = 0;
      for (var l = 0; l + 1 < L; l++) {
        var es = [];
        rows[l].forEach(function (k) { down[k].forEach(function (w) { es.push([pos[k], pos[w]]); }); });
        es.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
        var m2 = rows[l + 1].length, tree = new Int32Array(m2 + 1);
        for (var j = es.length - 1; j >= 0; j--) {
          for (var t = es[j][1]; t > 0; t -= t & -t) c += tree[t];   // lower ends to the left already counted
          for (t = es[j][1] + 1; t <= m2; t += t & -t) tree[t]++;
        }
      }
      return c;
    }
    number();
    var bestC = crossings(), bestRows = rows.map(function (r) { return r.slice(); });
    var rounds = cfg.order ? 24 * cfg.order : 24;
    for (var round = 0; round < rounds && bestC; round++) {
      var downward = round % 2 === 0, median = cfg.order && (round >> 1) % 2 === 1;   // stage 4, logical: medians every other pair of sweeps (Eades and Wormald 1994)
      for (var s2 = 0; s2 < L; s2++) {
        var l2 = downward ? s2 : L - 1 - s2, nb = downward ? up : down;
        var bc = new Map();
        rows[l2].forEach(function (k) {
          var a = nb[k];
          if (!a.length) { bc.set(k, pos[k]); return; }
          if (median) { var ps = a.map(function (w) { return pos[w]; }).sort(function (x, y) { return x - y; }), h = ps.length >> 1; bc.set(k, ps.length % 2 ? ps[h] : (ps[h - 1] + ps[h]) / 2); return; }
          bc.set(k, a.reduce(function (x, w) { return x + pos[w]; }, 0) / a.length);
        });
        rows[l2].sort(function (a, b) { return bc.get(a) - bc.get(b) || pos[a] - pos[b]; });
        rows[l2].forEach(function (k, j) { pos[k] = j; });
      }
      var c2 = crossings();
      if (c2 < bestC) { bestC = c2; bestRows = rows.map(function (r) { return r.slice(); }); }
    }
    rows = bestRows; number();
    // then neighbours in a layer swapped while that crosses fewer lines (Gansner, Koutsofios, North and Vo 1993, transpose)
    function pair(a, b) {   // the crossings of a's lines with b's when a is left of b, both sides
      var c = 0;
      [up, down].forEach(function (nb) { nb[a].forEach(function (x) { nb[b].forEach(function (y) { if (pos[x] > pos[y]) c++; }); }); });
      return c;
    }
    for (var sweep = 0, better = true; better && sweep < 20; sweep++) {
      better = false;
      rows.forEach(function (r) {
        for (var j = 0; j + 1 < r.length; j++) {
          var a = r[j], b = r[j + 1];
          if (pair(a, b) > pair(b, a)) { r[j] = b; r[j + 1] = a; pos[a] = j + 1; pos[b] = j; better = true; }
        }
      });
    }
    bestC = crossings();
    // stage 2, the main line: the chain of conversions through the most species, down the layers (feedbacks left out),
    // held in one column at 0 with its lines' points; the rest fitted round it, order and gaps kept, so branches go aside
    var pin = new Float64Array(V.length), mainLine = [];
    var rows0 = rows.map(function (r) { return r.slice(); });
    if (straight) {
      var gain = function (u) { return nodes[part[u]].kind === 'species' ? 1 : 0; };
      var len = new Float64Array(n), nxt = new Int32Array(n).fill(-1);
      for (i = topo.length - 1; i >= 0; i--) {
        u = topo[i]; len[u] = gain(u);
        out[u].forEach(function (w) {
          if (back.has(u + ',' + w) || !conv.has(u + ',' + w)) return;
          if (len[w] + gain(u) > len[u] || (len[w] + gain(u) === len[u] && nxt[u] >= 0 && w < nxt[u])) { len[u] = len[w] + gain(u); nxt[u] = w; }
        });
      }
      var head = -1;
      topo.forEach(function (v) { if (nxt[v] >= 0 && (head < 0 || len[v] > len[head])) head = v; });
      if (head >= 0 && len[head] >= 2) {
        for (u = head; u >= 0; u = nxt[u]) {
          mainLine.push(u); pin[u] = 1;
          if (nxt[u] >= 0) (through.get(u + ',' + nxt[u]) || []).forEach(function (k) { pin[k] = 1; });
        }
      }
    }
    // down: each layer as high as its tallest box
    var Y = [], y = 0;
    for (i = 0; i < L; i++) { var hh = 0; rows[i].forEach(function (k) { hh = Math.max(hh, V[k].h); }); Y.push(y + hh / 2); y += hh + LG; }
    // across: packed in order, then each node towards the mean of its neighbours, order and gaps kept
    var X = new Float64Array(V.length), HOLD = 1e4;
    rows.forEach(function (r) { var x = 0; r.forEach(function (k, j) { if (j) x += (V[r[j - 1]].w + V[k].w) / 2 + AG; X[k] = x; }); var mid = x / 2; r.forEach(function (k) { X[k] -= mid; }); });
    function fit(r, want) {   // least squares of X to want, in r's order with each gap kept: blocks merged while they overlap
      var blocks = [];
      r.forEach(function (k, j) {
        var wt = pin[k] ? HOLD : 1, off = 0, b = { ks: [k], offs: [0], sum: (pin[k] ? 0 : want[j]) * wt, cnt: wt };
        b.x = b.sum / b.cnt;
        blocks.push(b);
        while (blocks.length > 1) {
          var a = blocks[blocks.length - 2], c = blocks[blocks.length - 1];
          var lastA = a.ks[a.ks.length - 1], gap = (V[lastA].w + V[c.ks[0]].w) / 2 + AG;
          if (a.x + a.offs[a.offs.length - 1] + gap <= c.x) break;
          off = a.offs[a.offs.length - 1] + gap;   // c joined to a, its nodes after a's at their gaps
          c.ks.forEach(function (kk, t) { a.ks.push(kk); a.offs.push(off + c.offs[t]); });
          a.sum += c.sum - off * c.cnt; a.cnt += c.cnt; a.x = a.sum / a.cnt;
          blocks.pop();
        }
      });
      blocks.forEach(function (b) { b.ks.forEach(function (kk, t) { X[kk] = b.x + b.offs[t]; }); });
    }
    function across() {   // each node towards the mean of its neighbours, down, up and both, the column held
      for (var it = 0; it < 12; it++) {
        var dir = it % 3 === 2 ? 'both' : it % 3 === 0 ? 'down' : 'up';
        for (var s3 = 0; s3 < L; s3++) {
          var l3 = dir === 'up' ? L - 1 - s3 : s3, r3 = rows[l3];
          var want = r3.map(function (k) {
            var a = dir === 'down' ? up[k] : dir === 'up' ? down[k] : up[k].concat(down[k]);
            return a.length ? a.reduce(function (x, w) { return x + X[w]; }, 0) / a.length : X[k];
          });
          fit(r3, want);
        }
      }
      rows.forEach(function (r) {   // the column exact, off by no fraction the grid would round apart: its row moved whole, gaps kept
        var d = 0; r.forEach(function (k) { if (pin[k]) d = X[k]; });
        if (d) r.forEach(function (k) { X[k] -= d; });
      });
    }
    across();
    // the drawn lines' crossings, each line straight from centre to centre (as stage 1 draws them)
    function drawnCrossings() {
      var segs = [];
      for (var a = 0; a < n; a++) dout[a].forEach(function (b) { segs.push([a, b, X[a], Y[layer[a]], X[b], Y[layer[b]]]); });
      var c = 0, side = function (ax, ay, bx, by, px, py) { var d = (bx - ax) * (py - ay) - (by - ay) * (px - ax); return d > 1e-9 ? 1 : d < -1e-9 ? -1 : 0; };
      for (var p1 = 0; p1 < segs.length; p1++) for (var p2 = p1 + 1; p2 < segs.length; p2++) {
        var s1 = segs[p1], t = segs[p2];
        if (s1[0] === t[0] || s1[0] === t[1] || s1[1] === t[0] || s1[1] === t[1]) continue;
        if (Math.max(s1[3], s1[5]) <= Math.min(t[3], t[5]) || Math.max(t[3], t[5]) <= Math.min(s1[3], s1[5])) continue;
        if (side(s1[2], s1[3], s1[4], s1[5], t[2], t[3]) * side(s1[2], s1[3], s1[4], s1[5], t[4], t[5]) < 0 &&
            side(t[2], t[3], t[4], t[5], s1[2], s1[3]) * side(t[2], t[3], t[4], t[5], s1[4], s1[5]) < 0) c++;
      }
      return c;
    }
    var arcsN = 0; dout.forEach(function (l) { arcsN += l.length; });
    var redo = mainLine.length && arcsN <= 1500, keptC = redo ? drawnCrossings() : 0, keptX = X.slice();   // a part with more lines: one fit, as counting them all would be slow
    for (var rr = 0; redo && rr < 3; rr++) {   // the order again round the column: each row by the mean place of its neighbours
      rows.forEach(function (r) {
        var m = new Map(); r.forEach(function (k) { var a = up[k].concat(down[k]); m.set(k, pin[k] ? 0 : a.length ? a.reduce(function (x, w) { return x + X[w]; }, 0) / a.length : X[k]); });
        r.sort(function (a, b) { return m.get(a) - m.get(b) || X[a] - X[b]; });
      });
      number(); across();
      var cc = drawnCrossings(); if (cc < keptC) { keptC = cc; keptX = X.slice(); }
    }
    X = keptX;
    if (cfg.mainIfBetter && mainLine.length && arcsN <= 1500) {   // stage 4, signalling: the column kept only where it crosses no more lines than without it
      var withC = keptC, withX = X, withRows = rows;
      rows = rows0.map(function (r) { return r.slice(); }); number();
      pin = new Float64Array(V.length); X = new Float64Array(V.length);
      rows.forEach(function (r) { var x = 0; r.forEach(function (k, j) { if (j) x += (V[r[j - 1]].w + V[k].w) / 2 + AG; X[k] = x; }); var mid = x / 2; r.forEach(function (k) { X[k] -= mid; }); });
      across();
      var freeC = drawnCrossings(), freeX = X.slice();
      for (var r4 = 0; r4 < 3; r4++) {
        rows.forEach(function (r) {
          var m = new Map(); r.forEach(function (k) { var a = up[k].concat(down[k]); m.set(k, a.length ? a.reduce(function (x, w) { return x + X[w]; }, 0) / a.length : X[k]); });
          r.sort(function (a, b) { return m.get(a) - m.get(b) || X[a] - X[b]; });
        });
        number(); across();
        var c4 = drawnCrossings(); if (c4 < freeC) { freeC = c4; freeX = X.slice(); }
      }
      if (freeC < withC) { X = freeX; mainLine = []; } else { X = withX; rows = withRows; }
    }
    var xs = new Float64Array(n), ys = new Float64Array(n);
    V.forEach(function (x, k) { if (x.v >= 0) { xs[x.v] = X[k]; ys[x.v] = Y[x.layer]; } });
    return { x: xs, y: ys, layer: layer, feedbacks: back.size, crossings: bestC, layers: L, mainLine: mainLine.filter(function (u) { return nodes[part[u]].kind === 'species'; }).map(function (u) { return nodes[part[u]].id; }) };
  }

  // ---- stage 3, small things beside: off the layers, next to their process ----
  // A glyph with one line, a common molecule's copy or a modifier's, goes beside its process: substrates above products
  // in a column on the left, modifiers on the right (the longer column giving its last ones to the shorter), each column
  // centred on the process across. The process stands in its layer as a box wide and tall enough for both columns, so
  // the layering keeps the room. Before that, pools: a species not common that acts like one, used by four reactions or
  // more, in at least half of them beside another species not common on the same side, not on the main line, its
  // reactions four layers apart or more in the drawing of stage 2 (a long line that runs across the map): drawn once
  // per use, as a common molecule is.
  var SIDE_GAP = 24, STACK_GAP = 12;   // between a process and its columns; between boxes of a column
  function partsOf(net) {
    var n = net.nodes.length, adj = net.nodes.map(function () { return []; });
    net.edges.forEach(function (e) { if (e[0] === e[1]) return; adj[e[0]].push([e[1], e[2]]); adj[e[1]].push([e[0], e[2]]); });
    var seen = new Int32Array(n).fill(-1), parts = [];
    for (var s = 0; s < n; s++) {
      if (seen[s] >= 0) continue;
      var q = [s]; seen[s] = parts.length;
      for (var h = 0; h < q.length; h++) adj[q[h]].forEach(function (e) { if (seen[e[0]] < 0) { seen[e[0]] = parts.length; q.push(e[0]); } });
      parts.push(q.sort(function (a, b) { return a - b; }));
    }
    return { adj: adj, parts: parts };
  }
  function poolsOf(model, enzymes) {   // enzymes (stage 4): a species that acts on two reactions or more, its reactions enzymes layers apart or more
    var cand = {}, common = {}, uses = {}, with_ = {};
    (model.species || []).forEach(function (s) { common[s.id] = !!commonOf(s); uses[s.id] = 0; with_[s.id] = 0; });
    var influenced = {}; (model.influences || []).forEach(function (f) { influenced[f.source] = influenced[f.target] = 1; });
    (model.reactions || []).forEach(function (r) {
      var seen = {};
      ['reactants', 'products', 'modifiers'].forEach(function (k) {
        var L = r[k] || [];
        L.forEach(function (e) {
          if (!(e.species in uses) || seen[e.species]) return;
          seen[e.species] = 1; uses[e.species]++;
          if (k !== 'modifiers' && L.some(function (o) { return o.species !== e.species && (o.species in uses) && !common[o.species]; })) with_[e.species]++;
        });
      });
    });
    var acts = {};
    (model.reactions || []).forEach(function (r) { var seen = {}; (r.modifiers || []).forEach(function (e) { if (!seen[e.species]) { seen[e.species] = 1; acts[e.species] = (acts[e.species] || 0) + 1; } }); });
    Object.keys(uses).forEach(function (id) {
      if (common[id] || influenced[id]) return;
      if (uses[id] >= 4 && 2 * with_[id] >= uses[id]) cand[id] = { span: 4, as: 'pool' };
      else if (enzymes && acts[id] >= 2) cand[id] = { span: enzymes, as: 'enzyme' };
    });
    if (!Object.keys(cand).length) return null;
    var net = network(model), nodes = net.nodes, pp = partsOf(net), at = new Int32Array(nodes.length), main = {};
    pp.parts.forEach(function (P) {
      var Ld = layered(P, nodes, net.arcs, net.conv, true);
      P.forEach(function (v, i) { at[v] = Ld.layer[i]; });
      Ld.mainLine.forEach(function (id) { main[id] = 1; });
    });
    var pools = null;
    nodes.forEach(function (m) {
      if (m.kind !== 'species' || !cand[m.species] || main[m.id]) return;
      var lo = Infinity, hi = -Infinity;
      pp.adj[m.i].forEach(function (e) { lo = Math.min(lo, at[e[0]]); hi = Math.max(hi, at[e[0]]); });
      if (hi - lo >= cand[m.species].span) (pools = pools || {})[m.species] = cand[m.species].as;
    });
    return pools;
  }
  function besides(nodes, adj, sinks) {   // the columns of each process that has small things beside it, by the process's index; with sinks, its sources and sinks too (stage 4, small models)
    var by = {};
    nodes.forEach(function (m) {
      var small = m.kind === 'species' ? m.common || m.role === 'modifier' : sinks && m.kind === 'sink';
      if (m.links !== 1 || m.proc === undefined || !small) return;
      (by[m.proc] = by[m.proc] || []).push(m);
    });
    var cols = {};
    Object.keys(by).forEach(function (p) {
      var sides = by[p], set = new Set(sides.map(function (m) { return m.i; }));
      if (adj[p].every(function (e) { return set.has(e[0]); })) return;   // nothing else on the process: it stays in the layers
      var L = sides.filter(function (m) { return m.role === 'substrate'; }).concat(sides.filter(function (m) { return m.role === 'product'; }));
      var R = sides.filter(function (m) { return m.role === 'modifier'; });
      while (L.length - R.length >= 2) R.push(L.pop());
      while (R.length - L.length >= 2) L.push(R.shift());
      var high = function (c) { return c.reduce(function (a, m, k) { return a + m.h + (k ? STACK_GAP : 0); }, 0); };
      var wide = function (c) { return c.reduce(function (a, m) { return Math.max(a, m.w); }, 0); };
      var reach = Math.max(wide(L), wide(R));
      cols[p] = { L: L, R: R, w: PROC + 2 * (reach ? SIDE_GAP + reach : 0), h: Math.max(PROC, high(L), high(R)), high: high };
    });
    return cols;
  }
  function putBeside(nodes, cols, part) {   // each column centred on its process across, its boxes' inner edges at one place
    part.forEach(function (p) {
      var c = cols[p], pr = nodes[p];
      if (!c) return;
      [[c.L, -1], [c.R, 1]].forEach(function (q) {
        var y = pr.y - c.high(q[0]) / 2;
        q[0].forEach(function (m) { m.x = pr.x + q[1] * (PROC / 2 + SIDE_GAP + m.w / 2); m.y = y + m.h / 2; y += m.h + STACK_GAP; });
      });
    });
  }

  // ---- stage 4, by kind: told from the counts, each kind with its settings ----
  // metabolic: half the species or more with a ChEBI identifier, or, with none, a third of the reactions or more
  // converting with a common molecule (ATP, NAD+, water); logical: influences alone, no process; signalling: the rest;
  // small: up to 10 species, whatever the kind. Each kind has a few settings to try; the drawing kept is the one with
  // the fewest crossings, then the fewest long lines (over 400 px), then the least area. A model with more than 1,500
  // lines takes its kind's first setting alone, as counting would be slow.
  //   enzymes: a species that acts (a modifier) on two reactions or more, its reactions that many layers apart or more:
  //            a copy beside each process it acts on, its own box kept in the layers where it is consumed or produced
  //   sinks: a reaction's source or sink beside its process, off the layers
  //   tighten: the layers tightened; mainIfBetter: the main line held straight only where that crosses no more lines
  var KINDS = {
    metabolic: { base: { mainIfBetter: true }, tries: [{ enzymes: 2 }, { enzymes: 2, sinks: true }, {}, { sinks: true }] },
    signalling: { base: { mainIfBetter: true }, tries: [{ enzymes: 2, sinks: true }, { enzymes: 2 }, { sinks: true }, {}, { enzymes: 2, sinks: true, tighten: true }, { enzymes: 2, tighten: true }, { sinks: true, tighten: true }, { tighten: true }] },
    logical: { base: { mainIfBetter: true, order: 2 }, tries: [{}, { tighten: true }] }
  };
  var SMALL = { sinks: true, layerGap: 32, acrossGap: 16 };
  function kindOf(model) {
    var rs = model.reactions || [], sp = model.species || [], byId = {}, withCommon = 0, chebi = 0, named = 0;
    sp.forEach(function (s) {
      byId[s.id] = s;
      if ((s.ids || []).length) named++;
      if ((s.ids || []).some(function (i) { return /^CHEBI:/i.test(i); })) chebi++;
    });
    rs.forEach(function (r) { if ((r.reactants || []).concat(r.products || []).some(function (e) { return byId[e.species] && commonOf(byId[e.species]); })) withCommon++; });
    var k = !rs.length ? 'logical' : named ? (2 * chebi >= sp.length ? 'metabolic' : 'signalling') : 3 * withCommon >= rs.length ? 'metabolic' : 'signalling';
    return { kind: k, small: sp.length <= 10 };
  }
  function scoreOf(out) {   // crossings of the lines drawn straight from centre to centre, long lines, area
    var at = {}, pr = {}, segs = [], long = 0;
    out.glyphs.concat(out.sinks).forEach(function (g) { at[g.id] = g; });
    out.processes.forEach(function (p) { pr[p.reaction] = p; });
    var c = function (b) { return [b.x + b.w / 2, b.y + b.h / 2]; };
    out.lines.forEach(function (l) { var a = at[l.glyph], b = l.from ? at[l.from] : pr[l.reaction]; if (a && b) segs.push([c(a), c(b), a, b]); });
    out.sinks.forEach(function (k) { if (pr[k.reaction]) segs.push([c(k), c(pr[k.reaction]), k, pr[k.reaction]]); });
    var o = function (p, q, r) { return Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])); }, n = 0;
    for (var i = 0; i < segs.length; i++) {
      var s = segs[i];
      if (Math.hypot(s[0][0] - s[1][0], s[0][1] - s[1][1]) > 400 && !out.sinks.some(function (k) { return k === s[2]; })) long++;
      for (var j = i + 1; j < segs.length; j++) {
        var t = segs[j];
        if (s[2] === t[2] || s[2] === t[3] || s[3] === t[2] || s[3] === t[3]) continue;
        if (o(s[0], s[1], t[0]) * o(s[0], s[1], t[1]) < 0 && o(t[0], t[1], s[0]) * o(t[0], t[1], s[1]) < 0) n++;
      }
    }
    return [n, long, out.width * out.height];
  }
  function byKind(model, opt) {
    var kind = kindOf(model), K = KINDS[kind.kind], lines = 0;
    (model.reactions || []).forEach(function (r) { lines += (r.reactants || []).length + (r.products || []).length + (r.modifiers || []).length; });
    lines += (model.influences || []).length;
    var tries = opt.settings ? [opt.settings] : lines > 1500 ? K.tries.slice(0, 1) : K.tries, best = null, bestS = null;
    tries.forEach(function (t) {
      var cfg = Object.assign({}, K.base, t, kind.small ? SMALL : {}, opt.settings || {});
      var out = laidOut(model, opt, 4, cfg), sc = scoreOf(out);
      if (!best || sc[0] < bestS[0] || (sc[0] === bestS[0] && (sc[1] < bestS[1] || (sc[1] === bestS[1] && sc[2] < bestS[2])))) { best = out; bestS = sc; best.settings = cfg; }
    });
    best.kind = kind.kind + (kind.small ? ', small' : '');
    return best;
  }

  function place(model, opt) {
    opt = opt || {};
    var stage = opt.stage == null ? 4 : opt.stage;   // no stage given: stage 4 opens the file
    if (stage === 4) return byKind(model, opt);
    return laidOut(model, opt, stage === 1 || stage === 2 || stage === 3 ? stage : 0, {});
  }
  function laidOut(model, opt, stage, cfg) {
    var feedbacks = 0, mainLine = [];
    var pools = stage >= 3 ? poolsOf(model, cfg.enzymes) : null;
    var net = network(model, pools), nodes = net.nodes, n = nodes.length;
    var pp = partsOf(net), adj = pp.adj, parts = pp.parts;
    var cols = stage >= 3 ? besides(nodes, adj, cfg.sinks) : {}, beside = new Set();
    Object.keys(cols).forEach(function (p) { cols[p].L.concat(cols[p].R).forEach(function (m) { beside.add(m.i); }); });
    var laid = parts.map(function (P) {
      var part = P.map(function (v) { return nodes[v]; });
      if (stage) {   // a layered drawing: already apart, in rows; from stage 2 its main line straight, from 3 small things beside
        var Q = beside.size ? P.filter(function (v) { return !beside.has(v); }) : P;
        var Ld = layered(Q, nodes, net.arcs, net.conv, stage >= 2, cols, cfg);
        feedbacks += Ld.feedbacks; if (Ld.mainLine.length > mainLine.length) mainLine = Ld.mainLine;
        Q.forEach(function (v, i) { nodes[v].x = Ld.x[i]; nodes[v].y = Ld.y[i]; });
        if (beside.size) putBeside(nodes, cols, Q);
      } else {
        var xy = stress(P, adj, function (v) { return nodes[v].compartment || null; }), x = xy[0], y = xy[1];
        if (P.length > 2) lieWide(x, y);
        P.forEach(function (v, i) { nodes[v].x = x[i] * UNIT; nodes[v].y = y[i] * UNIT; });
      }
      for (var grow = 0; stage === 0 && grow < 8 && apart(part, 12, 60) === 60; grow++) {   // still overlapping: the part spread wider, apart again
        var gx = 0, gy = 0; part.forEach(function (m) { gx += m.x / part.length; gy += m.y / part.length; });
        part.forEach(function (m) { m.x = gx + (m.x - gx) * 1.25; m.y = gy + (m.y - gy) * 1.25; });
      }
      var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      part.forEach(function (m) { x0 = Math.min(x0, m.x - m.w / 2); y0 = Math.min(y0, m.y - m.h / 2); x1 = Math.max(x1, m.x + m.w / 2); y1 = Math.max(y1, m.y + m.h / 2); });
      return { nodes: part, x0: x0, y0: y0, w: x1 - x0, h: y1 - y0 };
    });
    // the parts packed in rows, the largest first; single species together at the end
    laid.sort(function (a, b) { return b.nodes.length - a.nodes.length || a.nodes[0].i - b.nodes[0].i; });
    var GAP = 48, rowW = Math.max(900, laid.length ? laid[0].w : 0), cx = 0, cy = 0, rowH = 0;
    laid.forEach(function (c) {
      if (cx && cx + c.w > rowW) { cx = 0; cy += rowH + GAP; rowH = 0; }
      c.nodes.forEach(function (m) { m.x += cx - c.x0; m.y += cy - c.y0; });
      cx += c.w + GAP; rowH = Math.max(rowH, c.h);
    });
    if (stage && opt.layout) {   // centres on the grid, as Snap puts them; the gaps are wider than a grid step
      nodes.forEach(function (m) { m.x = Math.round(m.x / 8) * 8; m.y = Math.round(m.y / 8) * 8; });
    } else if (opt.layout && opt.DOMParser) {
      align(net, opt, 10, 24);
      apart(nodes, 12, 200);
      align(net, opt, 4, 12);
      var before = nodes.map(function (m) { return [m.x, m.y]; });   // the grid's straightening can move a node by 12 px: apart once more,
      apart(nodes, 8, 200);   // the gap wide enough that putting a moved box back on the grid cannot make it overlap
      nodes.forEach(function (m, i) {
        if (m.x !== before[i][0]) m.x = Math.round(m.x / 8) * 8;   // centres on the grid, as Snap puts them
        if (m.y !== before[i][1]) m.y = Math.round(m.y / 8) * 8;
      });
    }
    // the drawing from 40, 40
    var mx = Infinity, my = Infinity;
    nodes.forEach(function (m) { mx = Math.min(mx, m.x - m.w / 2); my = Math.min(my, m.y - m.h / 2); });
    var dx = 40 - mx, dy = 40 - my;
    if (opt.layout) { dx = Math.round(dx / 8) * 8; dy = Math.round(dy / 8) * 8; }   // whole grid steps, so the grid holds
    nodes.forEach(function (m) { m.x += dx; m.y += dy; });
    var r2 = function (v) { return Math.round(v * 100) / 100; };
    var box = function (m) { return { x: r2(m.x - m.w / 2), y: r2(m.y - m.h / 2), w: m.w, h: m.h }; };
    var out = { glyphs: [], processes: [], sinks: [], lines: net.lines, compartments: [], stage: stage };
    if (stage) out.feedbacks = feedbacks;
    if (stage >= 2) out.mainLine = mainLine;
    if (stage >= 4) out.enzymes = Object.keys(pools || {}).filter(function (id) { return pools[id] === 'enzyme'; });
    if (stage >= 3) { out.pools = Object.keys(pools || {}).filter(function (id) { return pools[id] === 'pool'; }); out.beside = []; beside.forEach(function (i) { out.beside.push(nodes[i].id); }); }
    nodes.forEach(function (m) {
      var b = box(m);
      if (m.kind === 'species') out.glyphs.push(Object.assign({ id: m.id, species: m.species, copy: m.copy }, b));
      else if (m.kind === 'sink') out.sinks.push(Object.assign({ id: m.id, reaction: m.reaction, role: m.role }, b));
      else {
        out.processes.push(Object.assign({ reaction: m.reaction }, b));
      }
    });
    // compartments: boxes round what they hold, the inner ones first, where two or more hold species
    var comps = model.compartments || [], held = {};
    nodes.forEach(function (m) { if (m.kind === 'species' && m.compartment) held[m.compartment] = 1; });
    if (Object.keys(held).length > 1) {
      var inside = {}, depth = function (c) { var d = 0, seen2 = {}; while (c && inside[c] && !seen2[c]) { seen2[c] = 1; c = inside[c]; d++; } return d; };
      comps.forEach(function (c) { if (c.outside) inside[c.id] = c.outside; });
      var boxes = {};
      nodes.forEach(function (m) {
        if (m.kind === 'process' || !m.compartment) return;
        var b = boxes[m.compartment] || (boxes[m.compartment] = [Infinity, Infinity, -Infinity, -Infinity]);
        b[0] = Math.min(b[0], m.x - m.w / 2); b[1] = Math.min(b[1], m.y - m.h / 2); b[2] = Math.max(b[2], m.x + m.w / 2); b[3] = Math.max(b[3], m.y + m.h / 2);
      });
      comps.slice().sort(function (a, b) { return depth(b.id) - depth(a.id); }).forEach(function (c) {
        var b = boxes[c.id]; if (!b) return;
        var pad = 24; b = [b[0] - pad, b[1] - pad, b[2] + pad, b[3] + pad]; boxes[c.id] = b;
        var o = inside[c.id];
        if (o) { var ob = boxes[o] || (boxes[o] = [Infinity, Infinity, -Infinity, -Infinity]); ob[0] = Math.min(ob[0], b[0]); ob[1] = Math.min(ob[1], b[1]); ob[2] = Math.max(ob[2], b[2]); ob[3] = Math.max(ob[3], b[3]); }
        out.compartments.push({ id: c.id, x: r2(b[0]), y: r2(b[1]), w: r2(b[2] - b[0]), h: r2(b[3] - b[1]) });
      });
      // kept only where every species lies in its own compartment's box (the smallest box round its centre), as a
      // reader takes the box round a glyph for its compartment; else no compartment drawn rather than a wrong one
      var byId = {}; nodes.forEach(function (m) { byId[m.id] = m; });
      var wrong = out.glyphs.filter(function (g) {
        var sp = byId[g.id], cx = g.x + g.w / 2, cy = g.y + g.h / 2, best = null;
        out.compartments.forEach(function (c) { if (c.x <= cx && cx <= c.x + c.w && c.y <= cy && cy <= c.y + c.h && (!best || c.w * c.h < best.w * best.h)) best = c; });
        return !sp.compartment || !best || best.id !== sp.compartment;
      }).length;
      if (wrong) { out.compartmentsLeftOut = out.compartments.length; out.compartments = []; }
    }
    var X = 0, Y = 0;
    out.glyphs.concat(out.processes, out.sinks, out.compartments).forEach(function (b) { X = Math.max(X, b.x + b.w); Y = Math.max(Y, b.y + b.h); });
    out.width = Math.ceil(X + 40); out.height = Math.ceil(Y + 40);
    return out;
  }

  var api = { place: place, commonOf: commonOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.first_layout = api;
})(typeof window !== 'undefined' ? window : globalThis);
