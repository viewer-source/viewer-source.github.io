// yrender, the yEd GraphML renderer: the viewer's build (through renderers/render.js) and the editor draw with it. The
// one master (a Python twin it once had is retired); its drawings on the test set are compared with the
// previous release's (tests/yrender-compare.js, the workflow Compare renderers). Other sites' Python copies are their own.
// Comments here are short: the rules and their reasons are in rules.md beside it, function by function, under the same
// names (snake_case there).
//   browser: yrender.render(text or XML document, { classes, roles, groups, sbgn, activities }) -> { svg, errors }
//            yrender.elements(text or document, opt).one(id), yrender.one(text, id, opt) -> the svg of one node or
//            arc drawn alone, as in the whole
//   node:    node renderers/yrender/yrender.js map.graphml map.svg [--roles] [--classes]   (needs @xmldom/xmldom)
(function yrenderCode(root) {
  'use strict';
  var G = 'http://graphml.graphdrawing.org/xmlns', Y = 'http://www.yworks.com/xml/graphml';
  var MARGIN = 15, SBGN = 'com.yworks.sbgn.', TERMINATOR = 'com.yworks.flowchart.terminator';   // yEd's flowchart terminator, a box with round ends
  var NODE_STYLES = new Set(['Macromolecule', 'SimpleChemical', 'Complex', 'Process', 'EmptySet', 'Operator', 'Phenotype', 'Submap',
    'NucleicAcidFeature', 'StateVariable', 'UnitOfInformation', 'UnspecifiedEntity', 'PerturbingAgent', 'Tag', TERMINATOR]);
  var SHAPES = new Set(['rectangle', 'roundrectangle', 'ellipse']);
  var COMPARTMENT_R = 16, SBGN_COMPARTMENT = 'sbgnCompartment';   // an SBGN-ML compartment's corner (a yEd group node read from SBGN-ML); a yEd file's own round rectangle keeps yEd's 4 (rules.md, outline)
  var PROCESS_SIGN = /^(\?|\\\\|\/\/)$/;   // the omitted process's \\ and the uncertain process's ? (drawn); any other text on a process is its name
  var HUBS = new Set(['Process', 'Operator']), ANTENNA = 10, BEAD_ANT = 10 /* the editor's antenna, sbgn_edit ANT */, EQUIV = '\u2261';   // ports: rules.md, Header
  var STYLE_PROPS = new Set(['radius', 'radiusX', 'radiusY', 'mcount', 'inverse', 'orientation', 'bead']);
  // an Activity Flow activity (node property SBGN class biological activity) on one of these: a rectangle, its entity the
  // shape of its unit of information (SBGN AF 1.3, Biological activity); the unit's entity (SBGN unit) -> that shape
  var ACT_KINDS = new Set(['Macromolecule', 'SimpleChemical', 'NucleicAcidFeature', 'UnspecifiedEntity', 'Complex', 'Phenotype']);
  var ACT_UNIT = { '': 'Macromolecule', macromolecule: 'Macromolecule', 'simple chemical': 'SimpleChemical', 'nucleic acid feature': 'NucleicAcidFeature',
    complex: 'Complex', 'unspecified entity': 'UnspecifiedEntity', perturbation: 'PerturbingAgent' };
  var ARROWS = new Set(['none', 'standard', 'delta', 'white_delta', 'white_circle', 'white_delta_bar', 't_shape', 'white_diamond', 'white_delta_double', 't_shape_double',
    'diamond', 'short', 'concave', 'convex', 'circle', 'transparent_circle', 'dash', 'skewed_dash', 'crows_foot_many']);   // the second row: yEd's other heads (yed_heads in rules.md)
  // yEd's edges: a Bezier edge's bend points are its curve's control points, a spline passes through them, an arc
  // through its one point; a generic edge drawn as its line (yed_edges in rules.md)
  var EDGE_KINDS = new Set(['PolyLineEdge', 'QuadCurveEdge', 'BezierEdge', 'SplineEdge', 'ArcEdge', 'GenericEdge']);
  var AIR = { white_circle: 2, t_shape: 3, t_shape_double: 3 }, AIR_MAX = 16;   // px of white each head keeps off the outline: rules.md, Header
  var FONTS = {
    Dialog: [0.9668, 1.1777, "'Dialog', Arial, Helvetica, sans-serif"],
    Arial: [0.905, 1.1172, 'Arial, Helvetica, sans-serif'],
    Monospaced: [0.9282, 1.1641, 'monospace']
  };
  function fontOf(lab) { var f = get(lab, 'fontFamily'); return FONTS[has(FONTS, f) ? f : 'Dialog']; }   // a font with no measures: Dialog's
  var FONT_STYLES = { plain: '', bold: ' font-weight="bold"', italic: ' font-style="italic"', bolditalic: ' font-weight="bold" font-style="italic"' };
  var has = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };

  var errors = [], ROLES = false, CLASSES = false, FROM_SBGN = false, PARENT_W = 1, PARENT_INK = '#000000', PARENT_TEXT = '#000000', ACTS = true;   // FROM_SBGN: the GraphML made from an SBGN-ML file (opt.sbgn, the build and the editor), rules.md, At the module level; ACTS: biological activities drawn as SBGN draws them (opt.activities, on unless false)

  // ---- numbers as Python writes them ----
  // '%.4f' % v: the exact value of the double rounded to 4 places, an exact half to even (toFixed rounds it up), then
  // the zeros and the point dropped, -0 as 0
  var buf = new DataView(new ArrayBuffer(8));
  function fixed4(v) {
    if (!isFinite(v)) return String(v);
    var neg = v < 0 || Object.is(v, -0), a = Math.abs(v);
    buf.setFloat64(0, a);
    var hi = buf.getUint32(0), lo = buf.getUint32(4), e = (hi >>> 20) & 0x7ff;
    var m = (BigInt(hi & 0xfffff) << 32n) | BigInt(lo), ex;
    if (e === 0) ex = -1074; else { m |= 1n << 52n; ex = e - 1075; }
    // a = m * 2^ex; q = a * 10^4 as n / d
    var n = m * 10000n, d = 1n;
    if (ex >= 0) n <<= BigInt(ex); else d <<= BigInt(-ex);
    var q = n / d, r = n - q * d;
    if (r * 2n > d || (r * 2n === d && (q & 1n))) q += 1n;
    var s = q.toString();
    while (s.length < 5) s = '0' + s;
    var out = s.slice(0, -4) + '.' + s.slice(-4);
    return (neg && q !== 0n ? '-' : neg ? '-' : '') + out;
  }
  // toFixed(4) is the exact value correctly rounded too, except an exact half (it goes up): only a value next to a half
  // takes the exact way
  function fixed(v) {
    var q = Math.abs(v) * 10000, f = q - Math.floor(q);
    return Math.abs(f - 0.5) < 1e-6 ? fixed4(v) : v.toFixed(4);
  }
  function num(v) {
    var s = fixed(v).replace(/0+$/, '').replace(/\.$/, '');
    return s === '-0' ? '0' : s;
  }
  // math.dist and math.hypot of CPython 3.12 (vector_norm): the squares exact (fma there, Dekker's split here: the same exact error
  // term), summed with their errors kept, one correction step; Math.hypot can differ in the last bit
  function dlMul(x, y) {
    var z = x * y, t1 = x * 134217729.0, xh = t1 - (t1 - x), xl = x - xh, t2 = y * 134217729.0, yh = t2 - (t2 - y), yl = y - yh;
    return [z, xh * yh - z + (xh * yl + xl * yh) + xl * yl];
  }
  function hypot(a, b) {
    a = Math.abs(a); b = Math.abs(b);
    var max = a > b ? a : b;
    if (max === Infinity) return max;
    if (a !== a || b !== b) return NaN;
    if (max === 0) return max;
    buf.setFloat64(0, max);
    var e = (buf.getUint32(0) >>> 20) & 0x7ff;
    if (e === 0) return 2.2250738585072014e-308 * hypot(a / 2.2250738585072014e-308, b / 2.2250738585072014e-308);   // subnormal
    var scale = Math.pow(2, -(e - 1022)), csum = 1.0, frac1 = 0.0, frac2 = 0.0, pr, s, x;
    [a, b].forEach(function (v) {
      x = v * scale; pr = dlMul(x, x);
      s = csum + pr[0]; frac2 += (csum - s) + pr[0]; csum = s; frac1 += pr[1];
    });
    var h = Math.sqrt(csum - 1.0 + (frac1 + frac2));
    pr = dlMul(-h, h);
    s = csum + pr[0]; frac2 += (csum - s) + pr[0]; csum = s; frac1 += pr[1];
    x = csum - 1.0 + (frac1 + frac2);
    h += x / (2.0 * h);
    return h / scale;
  }
  function dist(a, b) { return hypot(a[0] - b[0], a[1] - b[1]); }
  // yEd's Quadratic curve (QuadCurveEdge) through P0 (start port), P1 ... Pn-1 (bend points), Pn (end port), straightness
  // s: around each bend point a quadratic Bezier with that point as its control, from within half of the leg before to
  // within half of the leg after, each trimmed by s at both ends; straight between. A line end's leg is taken whole
  // only at straightness 0, else halved as the others (yEd's SVG export of notes/check-files/curved-bends-rule-v01:
  // at 0.1 the curve leaves each end leg at 0.45 of it from the bend point, at 0.5 at 0.25, at 0 at the line's end).
  // Gives [A, P, B] per bend point (the curve A -> B, control P)
  function quads(P, s) {
    var n = P.length - 1, out = [], f = 1 - (s > 0 && s < 1 ? s : s >= 1 ? 1 : 0), e = f === 1 ? 1 : 0.5;
    for (var i = 1; i < n; i++) {
      var fa = (i === 1 ? e : 0.5) * f, fb = (i === n - 1 ? e : 0.5) * f, Q = P[i];
      out.push([[Q[0] + (P[i - 1][0] - Q[0]) * fa, Q[1] + (P[i - 1][1] - Q[1]) * fa], Q, [Q[0] + (P[i + 1][0] - Q[0]) * fb, Q[1] + (P[i + 1][1] - Q[1]) * fb]]);
    }
    return out;
  }
  // that curve as a line of short straight pieces, about 3 units each (the ends kept), for the cuts at the shapes and
  // the heads
  function quadLine(P, s) {
    var out = [P[0]];
    quads(P, s).forEach(function (q) {
      var A = q[0], C = q[1], B = q[2], m = Math.max(2, Math.min(48, Math.ceil((dist(A, C) + dist(C, B)) / 3)));
      if (dist(out[out.length - 1], A) > 1e-9) out.push(A);
      for (var k = 1; k <= m; k++) { var u = k / m, v = 1 - u; out.push([v * v * A[0] + 2 * u * v * C[0] + u * u * B[0], v * v * A[1] + 2 * u * v * C[1] + u * u * B[1]]); }
    });
    if (dist(out[out.length - 1], P[P.length - 1]) > 1e-9) out.push(P[P.length - 1]);
    return out;
  }
  // yEd's other curves as short pieces (yed_edges in rules.md): a Bezier edge's points in pairs as the controls of
  // cubic pieces from its first point to its last (a piece's end between two pairs at their middle; an odd last point
  // a quadratic piece's control); a spline through every point (Catmull-Rom); an arc the circle through its three points
  function pieces(A, B, f) { var m = Math.max(2, Math.min(64, Math.ceil(dist(A, B) / 3))), out = []; for (var k = 1; k <= m; k++) out.push(f(k / m)); return out; }
  function bezierLine(P) {
    var out = [P[0]], C = P.slice(1, -1), cur = P[0], E = P[P.length - 1];
    for (var i = 0; i < C.length; i += 2) {
      var c1 = C[i], c2 = C[i + 1], last = i + 2 >= C.length, end = last ? E : [(c2[0] + C[i + 2][0]) / 2, (c2[1] + C[i + 2][1]) / 2], a = cur;
      if (!c2) out = out.concat(pieces(a, end, function (u) { var v = 1 - u; return [v * v * a[0] + 2 * u * v * c1[0] + u * u * end[0], v * v * a[1] + 2 * u * v * c1[1] + u * u * end[1]]; }));
      else out = out.concat(pieces(a, end, function (u) { var v = 1 - u; return [v * v * v * a[0] + 3 * v * v * u * c1[0] + 3 * v * u * u * c2[0] + u * u * u * end[0], v * v * v * a[1] + 3 * v * v * u * c1[1] + 3 * v * u * u * c2[1] + u * u * u * end[1]]; }));
      cur = end;
    }
    return out;
  }
  function splineLine(P) {
    var out = [P[0]];
    for (var i = 0; i + 1 < P.length; i++) {
      var p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
      out = out.concat(pieces(p1, p2, function (u) {
        var u2 = u * u, u3 = u2 * u, f = function (a, b, c, e) { return 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - e) * u2 + (3 * b - a - 3 * c + e) * u3); };
        return [f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])];
      }));
    }
    return out;
  }
  function arcLine(P) {
    var a = P[0], b = P[1], c = P[2], D = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1]));
    if (Math.abs(D) < 1e-9) return [a, c];
    var s = function (p) { return p[0] * p[0] + p[1] * p[1]; };
    var C = { x: (s(a) * (b[1] - c[1]) + s(b) * (c[1] - a[1]) + s(c) * (a[1] - b[1])) / D, y: (s(a) * (c[0] - b[0]) + s(b) * (a[0] - c[0]) + s(c) * (b[0] - a[0])) / D };
    C.r = dist(a, [C.x, C.y]);
    var ang = function (p) { var v = Math.atan2(p[1] - C.y, p[0] - C.x) - Math.atan2(a[1] - C.y, a[0] - C.x); while (v < 0) v += 2 * Math.PI; while (v >= 2 * Math.PI) v -= 2 * Math.PI; return v; };
    var pb = ang(b), pc = ang(c);
    return arcPts(C, a, c, pb < pc ? pc : pc - 2 * Math.PI);   // the way round from a to c that passes b
  }
  // the point d along a line of points from its last point (back: from its first), and the line with that much cut off there
  function along(pts, d, back) {
    var q = back ? pts : pts.slice().reverse(), left = d;
    for (var i = 1; i < q.length; i++) {
      var L = dist(q[i - 1], q[i]);
      if (L >= left && L > 0) { var r = left / L, p = [q[i - 1][0] + (q[i][0] - q[i - 1][0]) * r, q[i - 1][1] + (q[i][1] - q[i - 1][1]) * r], rest = [p].concat(q.slice(i)); return { at: p, rest: back ? rest : rest.reverse() }; }
      left -= L;
    }
    var e = q[q.length - 1]; return { at: e, rest: back ? [e] : [e] };
  }
  function pyFloat(s) {   // float(s) of Python for the numbers a GraphML holds
    if (s === null || s === undefined) throw new Error('TypeError: float() argument must be a string or a real number, not NoneType');
    var t = String(s).trim();
    if (!/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(t) && !/^[+-]?(inf|infinity|nan)$/i.test(t)) throw new Error('ValueError: could not convert string to float: ' + s);
    return /inf/i.test(t) ? (t[0] === '-' ? -Infinity : Infinity) : /nan/i.test(t) ? NaN : Number(t);
  }
  function esc(s) {   // html.escape(s), quote=True
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');
  }
  // str.strip() of Python: its whitespace (JavaScript's \s without \ufeff, with \x1c-\x1f and \x85)
  var STRIP = /^[\t\n\x0b\x0c\r\x1c-\x1f \x85\xa0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]+|[\t\n\x0b\x0c\r\x1c-\x1f \x85\xa0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]+$/g;
  function pyStrip(s) { return s.replace(STRIP, ''); }

  // ---- the XML, read as lxml read it in the Python twin (so the drawings stayed the same) ----
  function get(el, a) { return el.hasAttribute(a) ? el.getAttribute(a) : null; }
  function kids(el, ns, name) {   // el.findall(ns + name): element children
    var out = [];
    for (var c = el.firstChild; c; c = c.nextSibling) if (c.nodeType === 1 && c.namespaceURI === ns && c.localName === name) out.push(c);
    return out;
  }
  function kid(el, ns, name) { return kids(el, ns, name)[0] || null; }
  function elems(el) { var out = []; for (var c = el.firstChild; c; c = c.nextSibling) if (c.nodeType === 1) out.push(c); return out; }
  function iter(el, ns, names) {   // el.iter(...): itself and its descendants in document order
    var out = [], walk = function (e) {
      if (e.namespaceURI === ns && names.indexOf(e.localName) >= 0) out.push(e);
      for (var c = e.firstChild; c; c = c.nextSibling) if (c.nodeType === 1) walk(c);
    };
    walk(el); return out;
  }
  function itertext(el) {   // ''.join(el.itertext()): every text inside, comments and processing instructions left out
    var s = '';
    for (var c = el.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === 3 || c.nodeType === 4) s += c.nodeValue;
      else if (c.nodeType === 1) s += itertext(c);
    }
    return s;
  }
  function leadText(el) {   // el.text: the text before its first child element (or comment)
    var s = '';
    for (var c = el.firstChild; c; c = c.nextSibling) { if (c.nodeType === 3 || c.nodeType === 4) s += c.nodeValue; else break; }
    return s;
  }
  function tagOf(el) { return el.namespaceURI === Y ? el.localName : null; }

  function role(tag, kind, fill) {
    fill = (fill || '').toUpperCase();
    if (tag === 'GroupNode') return 'compartment';
    if (tag === 'ShapeNode') return 'white';
    if (tag === 'GenericGroupNode') return kind === 'Compartment' || fill.indexOf('#EDEBE4') === 0 ? 'compartment' : 'complex';
    if (kind === 'Complex') return 'complex';
    if (kind === 'Macromolecule') return fill === '#E2ACA3' ? 'hlProtein' : 'protein';
    return { SimpleChemical: 'metabolite', NucleicAcidFeature: 'gene' }[kind] || 'white';
  }
  function refuse(where, what) { errors.push(where + ': ' + what); }
  function color(c) {
    c = c.split('>')[0].replace(/^#+/, '');   // a gradient ('#C1>#C2'): its first colour
    return [esc('#' + c.slice(0, 6)), c.length === 8 ? parseInt(c.slice(6, 8), 16) / 255 : 1];   // escaped: six characters of a file's colour are enough for markup
  }
  function paint(attr, c) {
    var r = color(c);
    return ' ' + attr + '="' + r[0] + '"' + (r[1] < 1 ? ' ' + attr + '-opacity="' + num(r[1]) + '"' : '');
  }
  function ink(attr, c) { return ROLES ? '' : paint(attr, c); }
  function area(c, rl, opaque) {
    if (opaque === undefined) opaque = true;
    if (!ROLES) return paint('fill', c) + (CLASSES ? ' class="c-' + rl + '"' : '');
    var a = color(c)[1];
    return ' class="c-' + rl + '"' + (a < 1 && !opaque ? ' fill-opacity="' + num(a) + '"' : '');
  }
  function white() { return ROLES ? area('#FFFFFF', 'white') : ' fill="white"' + (CLASSES ? ' class="c-white"' : ''); }

  // ---- outlines ----
  var K = 0.5523;
  function rect(x, y, w, h) { return [['M', x, y], ['L', x + w, y], ['L', x + w, y + h], ['L', x, y + h], ['Z']]; }
  function roundRect(x, y, w, h, r, quad) {
    if (quad === undefined) quad = true;
    r = Math.min(r, w / 2, h / 2);
    var out = [['M', x, y + r]];
    [[x, y, x + r, y, x + w - r, y], [x + w, y, x + w, y + r, x + w, y + h - r],
     [x + w, y + h, x + w - r, y + h, x + r, y + h], [x, y + h, x, y + h - r, x, y + r]].forEach(function (q) {
      var cx = q[0], cy = q[1], ex = q[2], ey = q[3], last = out[out.length - 1], sx = last[last.length - 2], sy = last[last.length - 1];
      out.push(quad ? ['Q', cx, cy, ex, ey] : ['C', sx + (cx - sx) * K, sy + (cy - sy) * K, ex + (cx - ex) * K, ey + (cy - ey) * K, ex, ey]);
      out.push(['L', q[4], q[5]]);
    });
    return out.slice(0, -1).concat([['Z']]);
  }
  function ellipse(x, y, w, h) { return roundRect(x, y, w, h, Math.max(w, h), false); }
  function oval(x, y, w, h) {
    var a = w / 2, b = h / 2, cx = x + w / 2, cy = y + h / 2;
    return [['M', cx, y], ['C', cx + a * K, y, x + w, cy - b * K, x + w, cy], ['C', x + w, cy + b * K, cx + a * K, y + h, cx, y + h],
      ['C', cx - a * K, y + h, x, cy + b * K, x, cy], ['C', x, cy - b * K, cx - a * K, y, cx, y], ['Z']];
  }
  function pathOf(pts) { return [['M', pts[0][0], pts[0][1]]].concat(pts.slice(1).map(function (p) { return ['L', p[0], p[1]]; }), [['Z']]); }
  function octagon(x, y, w, h, rx, ry) {
    rx = Math.min(rx, w / 2); ry = Math.min(ry, h / 2);
    return pathOf([[x + rx, y], [x + w - rx, y], [x + w, y + ry], [x + w, y + h - ry], [x + w - rx, y + h], [x + rx, y + h], [x, y + h - ry], [x, y + ry]]);
  }
  function nucleic(x, y, w, h, r) {
    r = Math.min(r, w / 2, h);
    return [['M', x, y], ['L', x + w, y], ['L', x + w, y + h - r], ['Q', x + w, y + h, x + w - r, y + h], ['L', x + r, y + h], ['Q', x, y + h, x, y + h - r], ['Z']];
  }
  function hexagon(x, y, w, h, inward) {
    var i = h / 4;
    return pathOf(inward ? [[x, y], [x + w, y], [x + w - i, y + h / 2], [x + w, y + h], [x, y + h], [x + i, y + h / 2]]
      : [[x + i, y], [x + w - i, y], [x + w, y + h / 2], [x + w - i, y + h], [x + i, y + h], [x, y + h / 2]]);
  }
  // yEd's other shapes (ShapeNode Shape type, and the flowchart decision): their corners as parts of the box, as yEd 3.25
  // exports them (yed_shapes in rules.md)
  var O8 = 1 - Math.SQRT1_2, STAR5 = [[0.5, 1], [0.676335, 0.742706], [0.975528, 0.65451], [0.785316, 0.407294], [0.793893, 0.09549],
    [0.5, 0.2], [0.206107, 0.09549], [0.214684, 0.407294], [0.024472, 0.65451], [0.323665, 0.742706]];
  var YED_SHAPES = {
    diamond: [[0, 0.5], [0.5, 0], [1, 0.5], [0.5, 1]], triangle: [[0.5, 0], [1, 1], [0, 1]],
    hexagon: [[0, 0.5], [0.1, 0], [0.9, 0], [1, 0.5], [0.9, 1], [0.1, 1]],
    octagon: [[0, O8], [O8, 0], [1 - O8, 0], [1, O8], [1, 1 - O8], [1 - O8, 1], [O8, 1], [0, 1 - O8]],
    parallelogram: [[0.1, 0], [1, 0], [0.9, 1], [0, 1]], trapezoid: [[0, 1], [0.25, 0], [0.75, 0], [1, 1]],
    trapezoid2: [[0, 0], [1, 0], [0.75, 1], [0.25, 1]], star5: STAR5,
    fatarrow: [[0, 0], [0.9, 0], [1, 0.5], [0.9, 1], [0, 1], [0.1, 0.5]], fatarrow2: [[0.1, 0], [1, 0], [0.9, 0.5], [1, 1], [0.1, 1], [0, 0.5]]
  };
  YED_SHAPES['com.yworks.flowchart.decision'] = YED_SHAPES.diamond;
  function yedShape(k, x, y, w, h) { return pathOf(YED_SHAPES[k].map(function (p) { return [x + p[0] * w, y + p[1] * h]; })); }
  function d(cmds) { return cmds.map(function (c) { return c[0] + c.slice(1).map(num).join(' '); }).join(' '); }
  function polygon(cmds, steps) {
    steps = steps || 8;
    var pts = [], cur = null, i, t, ts = [];
    for (i = 1; i <= steps; i++) ts.push(i / steps);
    cmds.forEach(function (c) {
      if (c[0] === 'M' || c[0] === 'L') { cur = [c[1], c[2]]; pts.push(cur); }
      else if (c[0] === 'Q') {
        var x0 = cur[0], y0 = cur[1], cx = c[1], cy = c[2], x = c[3], y = c[4];
        ts.forEach(function (t) { pts.push([Math.pow(1 - t, 2) * x0 + 2 * (1 - t) * t * cx + t * t * x, Math.pow(1 - t, 2) * y0 + 2 * (1 - t) * t * cy + t * t * y]); });
        cur = [x, y];
      } else if (c[0] === 'C') {
        var X0 = cur[0], Y0 = cur[1], ax = c[1], ay = c[2], bx = c[3], by = c[4], X = c[5], Yy = c[6];
        ts.forEach(function (t) {
          pts.push([Math.pow(1 - t, 3) * X0 + 3 * Math.pow(1 - t, 2) * t * ax + 3 * (1 - t) * t * t * bx + Math.pow(t, 3) * X,
                    Math.pow(1 - t, 3) * Y0 + 3 * Math.pow(1 - t, 2) * t * ay + 3 * (1 - t) * t * t * by + Math.pow(t, 3) * Yy]);
        });
        cur = [X, Yy];
      }
    });
    void t;
    return pts;
  }
  function inside(p, poly) {
    var x = p[0], y = p[1], n = poly.length, c = false;
    for (var i = 0; i < n; i++) {
      var a = poly[i], b = poly[(i - 1 + n) % n];
      if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  }
  function clip(outer, port, polys, crossed) {   // crossed: any outline the segment crosses counts (clip in rules.md)
    var px = outer[0], py = outer[1], qx = port[0], qy = port[1], best = null;
    polys.forEach(function (poly) {
      if (!crossed && !inside(port, poly)) return;
      var n = poly.length;
      for (var i = 0; i < n; i++) {
        var A = poly[(i - 1 + n) % n], B = poly[i], ax = A[0], ay = A[1], bx = B[0], by = B[1];
        var den = (qx - px) * (by - ay) - (qy - py) * (bx - ax);
        if (Math.abs(den) < 1e-12) continue;
        var t = ((ax - px) * (by - ay) - (ay - py) * (bx - ax)) / den, u = ((ax - px) * (qy - py) - (ay - py) * (qx - px)) / den;
        if (t >= 0 && t <= 1 && u >= 0 && u <= 1 && (best === null || t < best)) best = t;
      }
    });
    return best === null ? port : [px + (qx - px) * best, py + (qy - py) * best];
  }
  function within(p, polys) { return polys.some(function (poly) { return inside(p, poly); }); }
  function behind(pts, n) {   // behind in rules.md: the leading points inside the node dropped; null when all are
    var k = 0;
    while (k < pts.length && within(pts[k], n.polys)) k++;
    if (k === pts.length) return null;
    if (k === 0) return [visualEnd(pts[1], pts[0], n)].concat(pts.slice(1));   // the end outside the shape: as visualEnd gives it
    return [visualEnd(pts[k], pts[k - 1], n)].concat(pts.slice(k));
  }

  // ---- reading the GraphML ----
  function styleProps(r) {   // insertion order as Python's dict
    var p = new Map();
    iter(r, Y, ['Property']).forEach(function (e) { p.set(get(e, 'name').replace(SBGN + 'style.', ''), get(e, 'value')); });
    return p;
  }
  function pget(p, k, dflt) { return p.has(k) ? p.get(k) : dflt; }
  function outline(kind, x, y, w, h, props) {
    if (kind === 'Macromolecule') return roundRect(x, y, w, h, pyFloat(pget(props, 'radius', 12)));
    if (kind === 'SimpleChemical' || kind === 'StateVariable') return roundRect(x, y, w, h, Math.min(w, h) / 2, false);
    if (kind === 'Complex') return octagon(x, y, w, h, pyFloat(pget(props, 'radiusX', 15)), pyFloat(pget(props, 'radiusY', 15)));
    if (kind === 'NucleicAcidFeature') return nucleic(x, y, w, h, pyFloat(pget(props, 'radius', 12)));
    if (kind === 'EmptySet' || kind === 'Operator') return ellipse(x, y, w, h);
    if (kind === 'UnspecifiedEntity') return oval(x, y, w, h);
    if (kind === 'Phenotype') return hexagon(x, y, w, h);
    if (kind === 'PerturbingAgent') return hexagon(x, y, w, h, true);
    if (kind === 'Tag') return tagShape(x, y, w, h, tagWay(props));
    if (kind === 'roundrectangle') return roundRect(x, y, w, h, 4, false);
    if (kind === SBGN_COMPARTMENT) return roundRect(x, y, w, h, COMPARTMENT_R, false);
    if (kind === 'ellipse') return oval(x, y, w, h);   // yEd's plain ellipse: the oval of its box, as the editor's outline has it
    if (kind === TERMINATOR) return roundRect(x, y, w, h, Math.min(w, h) / 2, false);
    if (has(YED_SHAPES, kind)) return yedShape(kind, x, y, w, h);
    return rect(x, y, w, h);
  }
  // a tag (SBGN's tag and a submap's terminal): a box with a point on one side, the point 3/8 as deep as the box across
  // it (Newt's square tag's point), so its angle stays when the box is resized (yEd's way); yEd's two ways, plain to the right and inverse to the left,
  // and orientation up or down beside them (SBGN-ML's four; tag_way in rules.md)
  function tagWay(props) {
    var o = pget(props, 'orientation', '');
    return o === 'up' || o === 'down' || o === 'left' || o === 'right' ? o : pget(props, 'inverse', 'false') === 'true' ? 'left' : 'right';
  }
  function tagShape(x, y, w, h, way) {
    if (way === 'left' || way === 'right') {
      var a = Math.min(h * 3 / 8, w), m = y + h / 2;
      return way === 'right' ? [['M', x, y], ['L', x + w - a, y], ['L', x + w, m], ['L', x + w - a, y + h], ['L', x, y + h], ['Z']]
        : [['M', x + a, y], ['L', x + w, y], ['L', x + w, y + h], ['L', x + a, y + h], ['L', x, m], ['Z']];
    }
    var b = Math.min(w * 3 / 8, h), c = x + w / 2;
    return way === 'down' ? [['M', x, y], ['L', x + w, y], ['L', x + w, y + h - b], ['L', c, y + h], ['L', x, y + h - b], ['Z']]
      : [['M', c, y], ['L', x + w, y + b], ['L', x + w, y + h], ['L', x, y + h], ['L', x, y + b], ['Z']];
  }
  function paintLayer(node) {   // paint_layer in rules.md
    var cx = kids(node, G, 'data').some(function (dd) { var all = [dd].concat(Array.prototype.slice.call(dd.getElementsByTagName('*'))); return all.some(function (c) { return get(c, 'configuration') === SBGN + 'Complex'; }); });
    return cx ? 1 : kid(node, G, 'graph') ? 0 : 2;
  }
  function realizer(node) {
    var data = [];
    kids(node, G, 'data').forEach(function (dd) { elems(dd).forEach(function (c) { if (c.namespaceURI === Y) data.push(c); }); });
    for (var i = 0; i < data.length; i++) {
      var r = data[i], tag = r.localName;
      if (tag === 'ProxyAutoBoundsNode') {
        var rs = kid(r, Y, 'Realizers');
        return elems(rs)[parseInt(get(rs, 'active'), 10)];
      }
      if (tag === 'GenericNode' || tag === 'ShapeNode' || tag === 'GroupNode' || tag === 'GenericGroupNode' || tag === 'SVGNode' || tag === 'ImageNode') return r;
      refuse('node ' + get(node, 'id'), 'unknown node type ' + tag);
    }
    return null;
  }
  function kindOf(r, where) {
    var tag = r.localName, k;
    if (tag === 'SVGNode' || tag === 'ImageNode') return tag;   // its picture in its box (yed_pictures in rules.md)
    if (tag === 'GenericNode' || tag === 'GenericGroupNode') {
      k = (get(r, 'configuration') || '').split(SBGN).join('');
      if (has(YED_SHAPES, k)) return k;
      if (!NODE_STYLES.has(k)) {   // another of yEd's palettes (BPMN, entity relationship, flowchart): drawn as a box, round for a BPMN activity
        if (!/^com\.yworks\.(bpmn|entityRelationship|flowchart)\./.test(k)) refuse(where, 'unknown node style ' + get(r, 'configuration'));
        return /^com\.yworks\.bpmn\.Activity/.test(k) ? 'roundrectangle' : 'rectangle';
      }
      return k;
    }
    k = get(kid(r, Y, 'Shape'), 'type');
    if (!SHAPES.has(k) && !has(YED_SHAPES, k)) refuse(where, 'unknown shape ' + k);
    return k;
  }
  function checkFillBorder(r, where) {
    var f = kid(r, Y, 'Fill'), b = kid(r, Y, 'BorderStyle');
    var bt = b ? get(b, 'type') || 'line' : 'line';
    if (bt !== 'line' && !has(DASHES, bt)) refuse(where, 'border type ' + bt);
    var fill = !f || get(f, 'transparent') === 'true' || !get(f, 'color') ? null : get(f, 'color') + (get(f, 'color2') ? '>' + get(f, 'color2') : '');   // yEd's gradient: color to color2
    var stroke = !b || get(b, 'hasColor') === 'false' ? null : [get(b, 'color'), pyFloat(get(b, 'width'))];
    if (stroke && has(DASHES, bt)) stroke.push(bt);   // the outline's dashes, drawn by shapeSvg
    return [fill, stroke];
  }
  // yEd's dashed, dotted and dash-dotted lines and borders, in units of the line's width (yEd 3.25's SVG export: 6,2;
  // 0,4 with round ends from 2 in; 4,3,0,3 with round ends)
  var DASHES = { dashed: [[6, 2], ''], dotted: [[0, 4], ' stroke-linecap="round" stroke-dashoffset="2"'], dashed_dotted: [[4, 3, 0, 3], ' stroke-linecap="round"'] };
  function dashAttr(type, width) {
    if (!has(DASHES, type)) return '';
    var q = DASHES[type], off = q[1].replace(/stroke-dashoffset="(\d+)"/, function (m, v) { return 'stroke-dashoffset="' + num(v * width) + '"'; });
    return ' stroke-dasharray="' + q[0].map(function (v) { return num(v * width); }).join(' ') + '"' + off;
  }
  // yEd's gradient fill, color at the shape's top left corner to color2 at its bottom right, in the page's units (as
  // yEd paints it, so the colours run across a wide shape, not along its diagonal's normal in a stretched box); one
  // definition per shape, beside it so a shape drawn alone keeps it, its id from its colours and place
  function gradFill(cmds, fill, rl) {
    var xs = [], ys = [];
    cmds.forEach(function (c) { for (var i = 1; i + 1 < c.length; i += 2) { xs.push(c[i]); ys.push(c[i + 1]); } });
    var b = [Math.min.apply(null, xs), Math.min.apply(null, ys), Math.max.apply(null, xs), Math.max.apply(null, ys)], c = fill.split('>').map(color);
    var id = 'yg' + c.map(function (q) { return q[0].replace(/[^0-9A-Fa-f]/g, '') + Math.round(q[1] * 255); }).join('_') + '_' + b.map(function (v) { return num(v).replace('-', 'm').replace('.', 'p'); }).join('_');
    return ['<defs><linearGradient id="' + id + '" gradientUnits="userSpaceOnUse" x1="' + num(b[0]) + '" y1="' + num(b[1]) + '" x2="' + num(b[2]) + '" y2="' + num(b[3]) + '">' +
      c.map(function (q, k) { return '<stop offset="' + k + '" stop-color="' + q[0] + '"' + (q[1] < 1 ? ' stop-opacity="' + num(q[1]) + '"' : '') + '/>'; }).join('') + '</linearGradient></defs>',
      ' fill="url(#' + id + ')"' + (CLASSES ? ' class="c-' + rl + '"' : '')];
  }
  function shapeSvg(cmds, fill, stroke, rl) {
    var s = '';
    var gf = fill && !ROLES && fill.indexOf('>') > 0 ? gradFill(cmds, fill, rl || 'white') : null;
    if (gf) s += gf[0];
    if (fill) s += '<path d="' + d(cmds) + '"' + (gf ? gf[1] : area(fill, rl || 'white')) + ' stroke="none"/>';
    if (stroke) s += '<path d="' + d(cmds) + '" fill="none"' + ink('stroke', stroke[0]) + (stroke[1] !== 1 ? ' stroke-width="' + num(stroke[1]) + '"' : '') + (stroke[2] ? dashAttr(stroke[2], stroke[1]) : '') + '/>';
    return s;
  }
  // a clone marker: the lower part of each outline (CLONE_PART of the box's height) filled in the map's clone colour, the
  // outline drawn again over it, a label in it; in a group of its own (sbgn-clone) the viewer can hide; a multimer's copy behind gets its own band
  var CLONE_COLOUR = '#BDBDBD', CLONE_PART = 0.3;
  function below0(poly, y0) {   // the part of a closed polygon at or below y0 (Sutherland-Hodgman against one line)
    var out = [];
    for (var i = 0; i < poly.length; i++) {
      var a = poly[i], b = poly[(i + 1) % poly.length], ia = a[1] >= y0, ib = b[1] >= y0;
      if (ia) out.push(a);
      if (ia !== ib) out.push([a[0] + (b[0] - a[0]) * (y0 - a[1]) / (b[1] - a[1]), y0]);
    }
    return out;
  }
  function cloneSvg(outlines, y0, cm, stroke) {
    var s = '';
    outlines.forEach(function (o, k) {
      var dy = k < outlines.length - 1 ? 6 : 0, p = below0(polygon(o, 16), y0 + dy);   // a multimer's copy behind: its own band
      if (p.length < 3) return;
      s += '<path d="M' + p.map(function (q) { return num(q[0]) + ' ' + num(q[1]); }).join(' L') + ' Z"' + paint('fill', cm.colour) + ' stroke="none"/>';
      if (!stroke) return;
      var sw = ink('stroke', stroke[0]) + (stroke[1] !== 1 ? ' stroke-width="' + num(stroke[1]) + '"' : '');
      if (!dy) { s += '<path d="' + d(o) + '" fill="none"' + sw + '/>'; return; }
      // the copy behind: only its outline under the band's top again (the rest lies under the front glyph), not the cut
      var cut = y0 + dy, segs = p.map(function (a, i) { return [a, p[(i + 1) % p.length]]; }).filter(function (e) { return !(Math.abs(e[0][1] - cut) < 1e-6 && Math.abs(e[1][1] - cut) < 1e-6); });
      s += '<path d="' + segs.map(function (e) { return 'M' + num(e[0][0]) + ' ' + num(e[0][1]) + ' L' + num(e[1][0]) + ' ' + num(e[1][1]); }).join(' ') + '" fill="none"' + sw + '/>';
    });
    if (cm.label) {
      var o = outlines[outlines.length - 1], xs = o.filter(function (c) { return c.length > 2; }).map(function (c) { return c[c.length - 2]; }), ys = o.filter(function (c) { return c.length > 2; }).map(function (c) { return c[c.length - 1]; });
      var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y1 = Math.max.apply(null, ys), fs = Math.max(6, Math.min(10, (y1 - y0) * 0.8));
      s += '<text x="' + num((x0 + x1) / 2) + '" y="' + num(y1 - (y1 - y0 - fs * 0.72) / 2) + '" font-family="Arial,Dialog,sans-serif" font-size="' + num(fs) + '" text-anchor="middle" fill="#000000">' + esc(cm.label) + '</text>';
    }
    return '<g class="sbgn-clone">' + s + '</g>';
  }
  // a node's label with a line of more than LONG_CHARS characters, wider than LONG times its glyph (at least LONG_MIN):
  // wrapped to that width (a short name wider than its glyph, a large font, a thin node, drawn as the file has it),
  // at a space, a hyphen, a comma or a slash where one falls (kept at the line's end), else between letters, so the map
  // is not as wide as one name; { lab: a copy with the lines, w, h: the text's box }, or null when every line fits
  var LONG = 3, LONG_MIN = 240, LONG_CHARS = 100;
  function wrapLong(lab, w) {
    var lead = leadText(lab);
    if (!lead || get(lab, 'rotationAngle') && pyFloat(get(lab, 'rotationAngle')) % 360) return null;
    var size = pyFloat(get(lab, 'fontSize')) || 12, lim = Math.max(LONG * w, LONG_MIN), tw = function (t) { return textWidth(t, size); };
    var lines = lead.split('\n');
    var long = function (l) { return l.length > LONG_CHARS && tw(l) > lim; };
    if (!lines.some(long)) return null;
    var out = [];
    lines.forEach(function (l) {
      var on = long(l);
      while (on && tw(l) > lim) {
        var cut = 0, brk = 0;
        for (var i = 1; i <= l.length && tw(l.slice(0, i)) <= lim; i++) { cut = i; if (/[\s\-,\/]/.test(l[i - 1])) brk = i; }
        var at = brk > 0 ? brk : Math.max(1, cut);
        out.push(l.slice(0, at).replace(/\s+$/, '')); l = l.slice(at).replace(/^\s+/, '');
      }
      out.push(l);
    });
    var c = lab.cloneNode(true), F = fontOf(lab), t = out.join('\n');
    for (var n = c.firstChild; n && (n.nodeType === 3 || n.nodeType === 4); ) { var nx = n.nextSibling; c.removeChild(n); n = nx; }
    c.insertBefore(c.ownerDocument.createTextNode(t), c.firstChild);
    var wide = out.reduce(function (m, l) { return Math.max(m, tw(l)); }, 0) + inset(lab, 'left') + inset(lab, 'right');
    return { lab: c, w: wide, h: out.length * F[1] * size + inset(lab, 'top') + inset(lab, 'bottom') };
  }
  function turnless(lab) { var c = lab.cloneNode(true); c.removeAttribute('rotationAngle'); return c; }
  function inset(lab, a) { var v = get(lab, a + 'Inset'); return pyFloat(v || 2); }
  function textLines(lab, x, y, w, h, where, rl, align, tcol) {   // tcol: a colour in place of the label's
    rl = rl || 'page';
    var size = pyFloat(get(lab, 'fontSize'));
    if (!has(FONT_STYLES, get(lab, 'fontStyle'))) { refuse(where, 'font style ' + get(lab, 'fontStyle')); return ''; }
    var turn = pyFloat(get(lab, 'rotationAngle') || 0) % 360, under = get(lab, 'underlinedText') === 'true' ? ' text-decoration="underline"' : '';
    if (turn) {   // a turned label (yed_labels in rules.md): its box at its place is the turned text's bounds, the text drawn level in a box of its own size around the same centre, then turned
      var tr = turn * Math.PI / 180, bw = Math.abs(w * Math.cos(tr)) + Math.abs(h * Math.sin(tr)), bh = Math.abs(w * Math.sin(tr)) + Math.abs(h * Math.cos(tr));
      var free = get(lab, 'modelName') !== 'internal' && !kid(lab, Y, 'ModelParameter'), tcx = free ? x + bw / 2 : x + w / 2, tcy = free ? y + bh / 2 : y + h / 2;
      var inner = textLines(turnless(lab), tcx - w / 2, tcy - h / 2, w, h, where, rl, align, tcol);
      return inner ? '<g transform="rotate(' + num(turn) + ' ' + num(tcx) + ' ' + num(tcy) + ')">' + inner + '</g>' : '';
    }
    align = align || get(lab, 'alignment') || 'center';
    if (align !== 'center' && align !== 'left' && align !== 'right') { refuse(where, 'label alignment ' + align); return ''; }
    var lines = leadText(lab) ? itertext(lab).split('\n') : [];
    while (lines.length && !pyStrip(lines[lines.length - 1]) && lines.length > 1) lines.pop();
    if (!lines.length || !lines.join('')) return '';
    var F = fontOf(lab), asc = F[0] * size, lh = F[1] * size, family = F[2];
    var top = inset(lab, 'top'), bottom = inset(lab, 'bottom'), left = inset(lab, 'left'), right = inset(lab, 'right');
    var y0 = y + top + (h - top - bottom - lines.length * lh) / 2;
    var at = { center: [x + w / 2, 'middle'], left: [x + left, 'start'], right: [x + w - right, 'end'] }[align];
    var c = color(tcol || get(lab, 'textColor') || '#000000');
    var paintText = ROLES ? ' class="t-' + rl + '"' : ' fill="' + c[0] + '"' + (c[1] < 1 ? ' fill-opacity="' + num(c[1]) + '"' : '') + (CLASSES ? ' class="t-' + rl + '"' : '');
    return lines.map(function (line, i) {
      return '<text x="' + num(at[0]) + '" y="' + num(y0 + asc + i * lh) + '" text-anchor="' + at[1] + '" font-family="' + family + '" font-size="' + num(size) + '"' +
        FONT_STYLES[get(lab, 'fontStyle')] + under + paintText + ' stroke="none" xml:space="preserve">' + esc(line) + '</text>';
    }).join('');
  }
  // A compartment's name (compName in rules.md): at its place, its text half its font size in from the border line's
  // inner edge on every side, measured to the text itself (its width by Helvetica's widths, Arial's too; its top at the
  // capitals, its bottom at the last line's baseline). NAME_W: Helvetica's advance widths of characters 32 to 126, in
  // thousandths of the font size; CAP: its capital height.
  var NAME_W = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556,
    556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778,
    722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278,
    278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556,
    556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
  var CAP = 0.716, NAME_PAD = 0.5;   // NAME_W: sbgnml_read's HELV (the master), copied as yrender loads alone (tests/py-copies.js)
  function textWidth(s, size) {
    var t = 0;
    for (var ch of s) { var c = ch.codePointAt(0); t += c >= 32 && c < 127 ? NAME_W[c - 32] : 556; }
    return t * size / 1000;
  }
  function isCompName(lab) {   // a compartment's own name as yEd places it: internal, no background or frame, text
    return get(lab, 'modelName') === 'internal' && !kid(lab, Y, 'ModelParameter') && !get(lab, 'iconData') && get(lab, 'hasText') !== 'false' &&
      !(get(lab, 'hasBackgroundColor') !== 'false' && get(lab, 'backgroundColor')) && !(get(lab, 'hasLineColor') !== 'false' && get(lab, 'lineColor')) && leadText(lab);
  }
  // the box textLines draws the name in (the text block centred in it), or null for a label with no text
  function compName(lab, x, y, w, h, bw) {
    var lines = itertext(lab).split('\n');
    while (lines.length > 1 && !pyStrip(lines[lines.length - 1])) lines.pop();
    if (!lines.join('')) return null;
    var size = pyFloat(get(lab, 'fontSize')), F = fontOf(lab), lh = F[1] * size, asc = F[0] * size, cap = CAP * size;
    var W = Math.max.apply(null, lines.map(function (l) { return textWidth(l, size); })), ink = cap + (lines.length - 1) * lh, e = bw / 2 + NAME_PAD * size;
    var pos = get(lab, 'modelPosition') || 't', hz = 'lr'.indexOf(pos[pos.length - 1]) >= 0 ? pos[pos.length - 1] : 'c', vt = 'tb'.indexOf(pos[0]) >= 0 ? pos[0] : 'c';
    if (W + 2 * e > w) hz = 'c';   // too wide for a side: centred across, too tall for a row: centred down
    if (ink + 2 * e > h) vt = 'c';
    var tx = { l: x + e, r: x + w - e - W, c: x + (w - W) / 2 }[hz], top = { t: y + e, b: y + h - e - ink, c: y + (h - ink) / 2 }[vt];
    var ti = inset(lab, 'top'), bi = inset(lab, 'bottom'), al = get(lab, 'alignment');   // textLines puts left or right text an inset in from the box
    if (al === 'left') tx -= inset(lab, 'left'); else if (al === 'right') tx += inset(lab, 'right');
    return [tx, top + cap - asc - ti, W, lines.length * lh + ti + bi];
  }
  function labelPlace(lab, x, y, w, h) {
    var mp = kid(lab, Y, 'ModelParameter'), p = mp ? kid(mp, Y, 'SmartNodeLabelModelParameter') : null;
    if (!p) {
      if (get(lab, 'x') === null) return null;
      var lw0 = pyFloat(get(lab, 'width')), lh0 = pyFloat(get(lab, 'height'));
      if (get(lab, 'modelName') !== 'internal') return [x + pyFloat(get(lab, 'x')), y + pyFloat(get(lab, 'y')), lw0, lh0];
      var pos = get(lab, 'modelPosition') || 'c', bd = pyFloat(get(lab, 'borderDistance') || 0);
      var hz = 'lr'.indexOf(pos[pos.length - 1]) >= 0 ? pos[pos.length - 1] : 'c', vt = 'tb'.indexOf(pos[0]) >= 0 ? pos[0] : 'c';
      return [x + { l: bd, r: w - lw0 - bd, c: (w - lw0) / 2 }[hz], y + { t: bd, b: h - lh0 - bd, c: (h - lh0) / 2 }[vt], lw0, lh0];
    }
    var f = function (a) { return pyFloat(get(p, a)); };
    var n = itertext(lab).replace(/\n+$/, '').split('\n').length;
    var top = inset(lab, 'top'), bottom = inset(lab, 'bottom');
    var lw = pyFloat(get(lab, 'width') || 0);
    var lh = get(lab, 'height') ? pyFloat(get(lab, 'height')) : n * fontOf(lab)[1] * pyFloat(get(lab, 'fontSize')) + top + bottom;
    if (!lw && f('labelRatioX')) return null;
    var cx = x + w / 2 + f('nodeRatioX') * w - f('labelRatioX') * lw + f('offsetX');
    var cy = y + h / 2 + f('nodeRatioY') * h - f('labelRatioY') * lh + f('offsetY');
    return [cx - lw / 2, cy - lh / 2, lw, lh];
  }
  function labelBox(lab, x, y, w, h) {
    var s = '';
    if (get(lab, 'hasBackgroundColor') !== 'false' && get(lab, 'backgroundColor'))
      s += '<rect x="' + num(x) + '" y="' + num(y) + '" width="' + num(w) + '" height="' + num(h) + '"' + area(get(lab, 'backgroundColor'), 'white', false) + ' stroke="none"/>';
    if (get(lab, 'hasLineColor') !== 'false' && get(lab, 'lineColor'))
      s += '<rect x="' + num(x) + '" y="' + num(y) + '" width="' + num(w) + '" height="' + num(h) + '" fill="none"' + ink('stroke', get(lab, 'lineColor')) + '/>';
    return s;
  }
  function onOutline(p, poly, eps) {   // on_outline in rules.md
    eps = eps == null ? 0.5 : eps;
    for (var i = 0; i < poly.length; i++) {
      var A = poly[(i - 1 + poly.length) % poly.length], B = poly[i], vx = B[0] - A[0], vy = B[1] - A[1], L = vx * vx + vy * vy;
      var t = L ? Math.max(0, Math.min(1, ((p[0] - A[0]) * vx + (p[1] - A[1]) * vy) / L)) : 0;
      if (Math.hypot(A[0] + t * vx - p[0], A[1] + t * vy - p[1]) < eps) return true;
    }
    return false;
  }
  function visualEnd(outer, port, n) {   // the visual end on the node's shape outline, state variables included (visual_end in rules.md); a port on the outline counts as inside, so a far-side port is reached where the line first meets the shape
    var on = n.polys.filter(function (poly) { return inside(port, poly) || onOutline(port, poly); });
    var q = on.length ? clip(outer, port, on, true) : cornerEnd(outer, port, n);
    return n.aux.length ? clip(outer, q, n.aux, true) : q;
  }
  function inBox(p, polys, eps) {   // p within the box round the node's outlines (a multimer's two together)
    var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    polys.forEach(function (poly) { poly.forEach(function (q) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }); });
    return p[0] >= x0 - eps && p[0] <= x1 + eps && p[1] >= y0 - eps && p[1] <= y1 + eps;
  }
  function cornerEnd(outer, port, n) {   // corner_end in rules.md: a port off the shape but inside its box carried on to the outline; outside the box, as given
    if (!n.polys.length || !inBox(port, n.polys, 0.5)) return port;
    var met = clip(outer, port, n.polys, true);   // the line crossing the shape on its way: where it first meets it, as a far-side port
    if (met !== port) return met;
    var dx = port[0] - outer[0], dy = port[1] - outer[1], L = Math.hypot(dx, dy), g = n.geo, reach = g[2] + g[3] + 12;
    if (L > 0) {   // on along the line's own way, so it stays straight
      var far = [port[0] + dx / L * reach, port[1] + dy / L * reach], q = clip(port, far, n.polys, true);
      if (q !== far && inBox(q, n.polys, 0.5)) return q;
    }
    return clip(port, [g[0] + g[2] / 2, g[1] + g[3] / 2], n.polys, true);   // else towards the centre
  }
  // the text of a state variable or unit, white inside: its glyph's name colour, or its glyph's border colour where
  // the name colour would not show on white (contrast below 3 to 1, as a white name on a dark fill); where neither
  // reaches 3 to 1, the one that still shows (1.5 to 1: an orange, not a pale yellow), else black
  function unitText(name, border) {
    var lum = function (c) {
      var h = color(c)[0].slice(1), v = [0, 2, 4].map(function (i) { var x = parseInt(h.slice(i, i + 2), 16) / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
      return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
    };
    var reads = function (c, k) { return 1.05 / (lum(c) + 0.05) >= k; };
    return reads(name, 3) ? name : reads(border, 3) ? border : reads(name, 1.5) ? name : reads(border, 1.5) ? border : '#000000';
  }
  function iconSvg(res, lab, x, y, w, h, where, aux, imgAt) {   // imgAt(kind): the image in place of its outline, or nothing (images in rules.md)
    var gn = res ? iter(res, Y, ['GenericNode', 'ShapeNode'])[0] || null : null;
    if (!gn) { refuse(where, 'label icon is not a node'); return ''; }
    var k = kindOf(gn, where);
    if (k !== 'StateVariable' && k !== 'UnitOfInformation' && !SHAPES.has(k)) { refuse(where, 'label icon ' + k); return ''; }
    var g = kid(gn, Y, 'Geometry'), iw = pyFloat(get(g, 'width')), ih = pyFloat(get(g, 'height'));
    var ix = x + (w - iw) / 2, iy = y + (h - ih) / 2, fs = checkFillBorder(gn, where);
    if (FROM_SBGN && fs[1] && fs[1][1] === 1) fs[1] = [fs[1][0], SV(PARENT_W)];   // from its glyph's border, unless the file gives its own width other than 1 (the converter keeps it on the icon), drawn as given
    if (FROM_SBGN && fs[1] && isBlack(fs[1][0])) fs[1] = [PARENT_INK, fs[1][1]];   // its glyph's border colour, the text its glyph's name colour (unitText), where it has none of its own (black: the SBGN-ML reader's none, its own style's colour otherwise)
    var labs = kids(gn, Y, 'NodeLabel').filter(function (il) { return get(il, 'visible') !== 'false' && get(il, 'hasText') !== 'false'; });
    var c = outline(k, ix, iy, iw, ih, new Map());
    if (aux && (k === 'StateVariable' || k === 'UnitOfInformation')) aux.push(polygon(c));
    var im = imgAt && (k === 'StateVariable' || k === 'UnitOfInformation') ? imgAt(k) : null;
    return (im ? iconImg(im, ix, iy, iw, ih) : shapeSvg(c, fs[0], fs[1])) + labs.map(function (il) { return textLines(il, ix, iy, iw, ih, where, 'white', 'center', FROM_SBGN && isBlack(get(il, 'textColor') || '#000000') ? PARENT_TEXT : null); }).join('');
  }
  function isBlack(c) { return color(c)[0].toUpperCase() === '#000000'; }
  // a state variable's or unit's image (im: [address, key]) stretched over its box; data-u its key, for the editor (drawing.js imagesAsk)
  function iconImg(im, x, y, w, h) { return '<image data-u="' + esc(im[1]) + '" href="' + esc(im[0]) + '" x="' + num(x) + '" y="' + num(y) + '" width="' + num(w) + '" height="' + num(h) + '" preserveAspectRatio="none"/>'; }

  // an activity's unit of information: its box as the editor gives it (sbgn_edit.js afUnitBox, the master: 0.3 of the
  // activity's height, twice as wide, a simple chemical's square, wider for its text on one line, at the top right),
  // centred at (cx, cy) where given; drawn in its entity's shape, in the activity's border, white, the text in it
  function actUnitBox(b, unit, txt) {
    if (!unit && !txt) return null;   // a protein's activity with no unit
    var h = b[3] * 0.3, w = (ACT_UNIT[unit.replace(/ multimer$/, '')] || 'Macromolecule') === 'SimpleChemical' ? h : 2 * h;
    if (txt) w = Math.max(w, pyStrip(String(txt)).replace(/\s*\n\s*/g, ' ').length * h * 0.72 * 0.56 + h * 0.6);
    return [b[0] + b[2] - w - Math.max(4, b[2] * 0.1), b[1] - h / 2, w, h];
  }
  // its own look (the node property SBGN unit look: fill, outline colour and width in that order, '-' for the default) -> { fill, line, width }, null none
  function actLook(v) {
    var p = String(v || '').trim().split(/\s+/), hex = /^#[0-9A-Fa-f]{6}([0-9A-Fa-f]{2})?$/, w = /^\d+(\.\d*)?$/.test(p[2] || '') ? Number(p[2]) : NaN;
    var o = { fill: hex.test(p[0] || '') ? p[0] : null, line: hex.test(p[1] || '') ? p[1] : null, width: isFinite(w) && w > 0 ? w : null };
    return o.fill || o.line || o.width ? o : null;
  }
  function actUnit(unit, cx, cy, txt, b, stroke, aux, boxes, size, look, ic, im) {   // im: its image ([address, key]) in place of its outline   // ic: its icon's text label, drawn in its own font size, colour and lines
    var B = actUnitBox(b, unit, txt);
    if (!B) return '';
    if (size) { B[2] = size[0]; B[3] = size[1]; }
    if (cx != null) { B[0] = cx - B[2] / 2; B[1] = cy - B[3] / 2; }
    var k = ACT_UNIT[unit.replace(/ multimer$/, '')] || 'Macromolecule', r = String(B[3] * 0.3);
    var c = outline(k, B[0], B[1], B[2], B[3], new Map([['radius', r], ['radiusX', r], ['radiusY', r]]));
    aux.push(polygon(c)); boxes.push(B.slice());
    var t = pyStrip(String(txt)).replace(/\s*\n\s*/g, ' '), size = B[3] * 0.72, F = FONTS.Arial;
    var paintText = ROLES ? ' class="t-white"' : ' fill="' + (FROM_SBGN ? color(PARENT_TEXT)[0] : '#000000') + '"' + (CLASSES ? ' class="t-white"' : '');
    var lk = actLook(look), sk = stroke ? [stroke[0], FROM_SBGN ? SV(stroke[1]) : stroke[1]] : ['#000000', 1];   // drawn as its own look gives, else white in the activity's outline
    if (lk && lk.line) sk = [lk.line, sk[1]];
    if (lk && lk.width) sk = [sk[0], lk.width];
    var body = im ? iconImg(im, B[0], B[1], B[2], B[3]) : shapeSvg(c, lk && lk.fill ? lk.fill : '#FFFFFF', sk, 'white');
    if (ic) return body + textLines(ic.lab, B[0], B[1], B[2], B[3], ic.where, 'white', 'center', isBlack(get(ic.lab, 'textColor') || '#000000') ? (FROM_SBGN ? PARENT_TEXT : '#000000') : null);
    return body + (t ? '<text x="' + num(B[0] + B[2] / 2) + '" y="' + num(B[1] + (B[3] - F[1] * size) / 2 + F[0] * size) +
      '" text-anchor="middle" font-family="' + F[2] + '" font-size="' + num(size) + '"' + paintText + ' stroke="none" xml:space="preserve">' + esc(t) + '</text>' : '');
  }

  function YMap(doc, opt) {
    this.groups = !!(opt && opt.groups);   // each node and arc in a group of its own (data-n, data-e), for the editor
    this.img = opt && typeof opt.images === 'function' ? opt.images : function () { return null; };   // a node's image address, or nothing (images in rules.md)
    var bgBox = opt && typeof opt.images === 'function' && opt.images.background, bgUrl = bgBox ? this.img('#background') : null;
    this.bg = bgUrl ? [bgUrl].concat(bgBox) : null;   // an image under the whole map: its address and box (images in rules.md)
    this.root = doc.documentElement;
    var self = this;
    this.res = {};
    iter(this.root, Y, ['Resource']).forEach(function (r) { self.res[get(r, 'id')] = r; });
    var keys = {};
    kids(this.root, G, 'key').forEach(function (k) { keys[get(k, 'id')] = [get(k, 'for'), get(k, 'attr.name')]; });
    this.url = new Set(Object.keys(keys).filter(function (k) { return keys[k][1] === 'url'; }));
    this.cls = new Set(Object.keys(keys).filter(function (k) { return keys[k][1] === 'SBGN class'; }));
    this.clone = {};   // the node properties of a clone marker (SBGN clone, its label and colour): key id -> name
    Object.keys(keys).forEach(function (k) { if (/^SBGN clone( label| colour)?$/.test(keys[k][1] || '')) self.clone[k] = keys[k][1]; });
    this.keys = keys;
    this.nodes = {}; this.order = []; this.boxes = []; this.els = {};   // els: each node's element and parent's role, for live (JavaScript only)
    this.inFolder = {};   // a node inside a closed yEd folder -> the folder, whose box its lines end on, as yEd draws them (yed_folders in rules.md)
    iter(this.root, G, ['node']).forEach(function (n) {
      if (get(n, 'yfiles.foldertype') !== 'folder' || !kid(n, G, 'graph')) return;
      iter(kid(n, G, 'graph'), G, ['node']).forEach(function (c) { if (!has(self.inFolder, get(c, 'id'))) self.inFolder[get(c, 'id')] = get(n, 'id'); });
    });
    this.readGraph(kid(this.root, G, 'graph'), 'page');
    this.rings(opt && opt.circles, keys);
    this.ports = {};
    this.hubPorts();
  }
  function polyline(e) {
    var pl = null;
    kids(e, G, 'data').forEach(function (dd) { elems(dd).forEach(function (c) { if (c.namespaceURI === Y && EDGE_KINDS.has(c.localName)) pl = c; }); });
    return pl;
  }
  // the picture of a yEd SVGNode or ImageNode as a data address, from the resource it names (yed_pictures in rules.md)
  YMap.prototype.picture = function (r) {
    var ref = r.localName === 'SVGNode' ? kid(kid(r, Y, 'SVGModel') || r, Y, 'SVGContent') : kid(r, Y, 'Image'), id = ref ? get(ref, 'refid') : null;
    if (id === null || !has(this.res, id)) return null;
    var text = itertext(this.res[id]);
    return r.localName === 'SVGNode' ? 'data:image/svg+xml,' + encodeURIComponent(text.trim()) : 'data:image/png;base64,' + text.replace(/\s+/g, '');
  };
  YMap.prototype.mid = function (nid) { var g = this.nodes[nid].geo; return [g[0] + g[2] / 2, g[1] + g[3] / 2]; };
  YMap.prototype.ends = function (e, ar) {   // 'in', 'out' or null at the source and the target (ends in rules.md)
    var hs = HUBS.has(this.nodes[get(e, 'source')].kind), ht = HUBS.has(this.nodes[get(e, 'target')].kind);
    var bare = get(ar, 'target') === 'none';
    return [hs ? (!ht && bare && get(ar, 'source') === 'none' && !this.nodes[get(e, 'source')].eq ? 'in' : 'out') : null, ht && bare ? 'in' : null];
  };
  // The circles of Make a circle (rings in rules.md): opt.circles ([{ id, x, y, r, m: [node ids] }], the editor's and
  // an SBGN-ML file's), else the graph's property Circles as a GraphML map keeps them. A circle's own lines are drawn as
  // exact arcs of it, whatever points the file holds, and its processes' antennas along it where their lines leave so
  var RING_TOL = 2, TURN_MIN = Math.PI / 720, RING_FOLLOW = Math.PI / 12;   // TURN_MIN: a quarter of a degree, under which a process on a circle is drawn level; RING_FOLLOW: 15 degrees, how far past the tangent a line still keeps its antenna bent
  YMap.prototype.rings = function (L, keys) {
    var self = this;
    if (!L) {
      var k = Object.keys(keys).filter(function (q) { return keys[q][0] === 'graph' && keys[q][1] === 'Circles'; })[0], g = kid(this.root, G, 'graph');
      var dd = k && g ? kids(g, G, 'data').filter(function (x) { return get(x, 'key') === k; })[0] : null;
      L = dd ? itertext(dd).split(';').map(function (s) {
        var w = s.trim().split(/\s+/);
        return w.length >= 4 ? { id: w[0], x: pyFloat(w[1]), y: pyFloat(w[2]), r: pyFloat(w[3]), m: w.slice(4) } : null;
      }) : [];
    }
    this.ringsOf = Object.create(null);
    L.forEach(function (c) {
      if (!c || !(c.r > 0) || !isFinite(c.x) || !isFinite(c.y)) return;
      (c.m || []).forEach(function (id) { if (has(self.nodes, id)) (self.ringsOf[id] = self.ringsOf[id] || []).push(c); });
    });
  };
  function onRing(C, p) { return Math.abs(dist(p, [C.x, C.y]) - C.r) <= RING_TOL; }
  var RING_AXIS = 2.5, RING_ON = 0.05;   // a straight antenna's tip on the axis of a process placed by its side middles lies about 2.1 off its circle at length 10 (more for a longer one: near, in hub_ports); a bent one's on it
  // a process's tip p on circle C taken back to its side's axis: on the circle (a bent antenna's) of a process placed by
  // its side middles (centre c, box w by h), moved back along the circle to its side middle, whatever its antenna's
  // length; else as it is
  function toSide(C, p, c, w, h) {
    var ac = Math.atan2(c[1] - C.y, c[0] - C.x), hs = (Math.abs(Math.sin(ac)) >= Math.abs(Math.cos(ac)) ? w : h) / 2;
    if (Math.abs(dist(p, [C.x, C.y]) - C.r) > RING_ON || Math.abs(dist(c, [C.x, C.y]) - Math.sqrt(Math.max(0, C.r * C.r - hs * hs))) > 0.5) return p;
    var a = Math.atan2(p[1] - C.y, p[0] - C.x), d = turnOf(ac - a), t = ac - (d < 0 ? -1 : 1) * Math.min(Math.abs(d), Math.asin(Math.min(1, hs / C.r)));
    return [C.x + C.r * Math.cos(t), C.y + C.r * Math.sin(t)];
  }
  function toRing(C, p) { var L = dist(p, [C.x, C.y]) || 1; return [C.x + (p[0] - C.x) * C.r / L, C.y + (p[1] - C.y) * C.r / L]; }
  function turnOf(a) { while (a <= -Math.PI) a += 2 * Math.PI; while (a > Math.PI) a -= 2 * Math.PI; return a; }
  // the points of circle C from p to q (both put on it) about every 2 units, turning by d
  function arcPts(C, p, q, d) {
    var a0 = Math.atan2(p[1] - C.y, p[0] - C.x);
    var n = Math.max(2, Math.ceil(Math.abs(d) * C.r / 2)), out = [toRing(C, p)];
    for (var i = 1; i < n; i++) out.push([C.x + C.r * Math.cos(a0 + d * i / n), C.y + C.r * Math.sin(a0 + d * i / n)]);
    out.push(toRing(C, q));
    return out;
  }
  // the circle a line between nodes a and b runs along: both its members, its ends on it, its bend points (where the
  // tangents cross, one per eighth or less) just outside it; else null
  // the arc a line between nodes a and b through pts (its ends at the ports) is drawn along, on one of the circles A:
  // two different nodes, its ends on the circle, its bend points where the tangents cross (just outside it) and every one
  // between the ends the way the middle one goes; else null
  function ringArc(A, a, b, pts) {
    if (a === b || pts.length < 3) return null;
    for (var i = 0; i < A.length; i++) {
      var C = A[i], p = pts[0], q = pts[pts.length - 1];
      if (!onRing(C, p) || !onRing(C, q)) continue;
      var a0 = Math.atan2(p[1] - C.y, p[0] - C.x), d = turnOf(Math.atan2(q[1] - C.y, q[0] - C.x) - a0), via = pts[Math.floor(pts.length / 2)];
      var dv = turnOf(Math.atan2(via[1] - C.y, via[0] - C.x) - a0);
      if (dv * d < 0 || Math.abs(dv) > Math.abs(d)) d += d > 0 ? -2 * Math.PI : 2 * Math.PI;
      if (!(Math.abs(d) > 1e-9)) continue;
      var fits = pts.slice(1, -1).every(function (w) {
        var L = dist(w, [C.x, C.y]), s = turnOf(Math.atan2(w[1] - C.y, w[0] - C.x) - a0);
        if (d * s < 0) s += d > 0 ? 2 * Math.PI : -2 * Math.PI;   // measured round the way the arc goes
        return L >= C.r - RING_TOL && L <= C.r / Math.cos(Math.PI / 8) + RING_TOL && s / d > 0 && s / d < 1;
      });
      if (fits) return arcPts(C, p, q, d);
    }
    return null;
  }
  YMap.prototype.ringOf = function (a, b, pts) {
    var B = this.ringsOf[b] || [];
    return ringArc((this.ringsOf[a] || []).filter(function (C) { return B.indexOf(C) >= 0; }), a, b, pts);
  };
  // for the editor: the points a line between nodes a and b through pts (its ends at the ports) is drawn along when
  // it is one of circles L's own lines, else null
  function ringLine(L, a, b, pts) {
    return pts ? ringArc((L || []).filter(function (c) { return c && c.r > 0 && c.m && c.m.indexOf(a) >= 0 && c.m.indexOf(b) >= 0; }), a, b, pts) : null;
  }
  // a process's antenna bent along its circle: from its tip along the circle to where the circle meets its shape,
  // the way toward the process (null: the circle misses the shape, the antenna stays straight)
  function bentStick(C, tip, centre, polys) {
    var a0 = Math.atan2(tip[1] - C.y, tip[0] - C.x), d = turnOf(Math.atan2(centre[1] - C.y, centre[0] - C.x) - a0);
    var at = function (s) { return [C.x + C.r * Math.cos(a0 + d * s), C.y + C.r * Math.sin(a0 + d * s)]; };
    var n = Math.max(8, Math.ceil(Math.abs(d) * C.r * 2)), hit = -1;
    for (var i = 1; i <= n; i++) if (within(at(i / n), polys)) { hit = i; break; }
    if (hit < 0) return null;
    var lo = (hit - 1) / n, hi = hit / n;
    for (var k = 0; k < 30; k++) { var m = (lo + hi) / 2; if (within(at(m), polys)) hi = m; else lo = m; }
    var m2 = Math.max(1, Math.ceil(Math.abs(d * lo) * C.r / 2)), out = [toRing(C, tip)];
    for (var j = 1; j <= m2; j++) out.push(at(lo * j / m2));
    return out;
  }
  // only (JavaScript only, live's draw): the processes and gates worked out again, with items, every arc at them as
  // this.order holds it; the others keep their ports and drawing as they are
  YMap.prototype.hubPorts = function (only, items) {
    var self = this, ins = Object.create(null), outs = Object.create(null), given = Object.create(null), near = Object.create(null), lead = Object.create(null);
    var add = function (m, k, p) { (m[k] = m[k] || []).push(p); };
    (only ? items : this.order).forEach(function (item) {
      if (item[0] !== 'e') return;
      var e = item[1][0], pl = polyline(e), s = get(e, 'source'), t = get(e, 'target');
      if (!pl || !has(self.nodes, s) || !has(self.nodes, t)) return;
      var path = kid(pl, Y, 'Path');
      var bends = kids(path, Y, 'Point').map(function (q) { return [pyFloat(get(q, 'x')), pyFloat(get(q, 'y'))]; });
      var at = self.ends(e, kid(pl, Y, 'Arrows'));
      if (at[1] === 'in') { add(ins, t, bends.length ? bends[bends.length - 1] : self.mid(s)); self.given(given, t, 'in', path, 'tx', 'ty'); add(near, t + '\u0000in', s); }
      if (at[0] === 'out') { var L0 = bends.concat([self.mid(t)]); add(lead, s, L0); }   // its points, for the stick it leaves from
      if (at[0]) { add(at[0] === 'in' ? ins : outs, s, bends.length ? bends[0] : self.mid(t)); self.given(given, s, at[0], path, 'sx', 'sy'); add(near, s + '\u0000' + at[0], t); }
    });
    var mean = function (q) {
      var sx = 0, sy = 0;
      q.forEach(function (p) { sx += p[0]; sy += p[1]; });
      return [sx / q.length, sy / q.length];
    };
    var spread = function (q, i) { return Math.max.apply(null, q.map(function (p) { return p[i]; })) - Math.min.apply(null, q.map(function (p) { return p[i]; })); };
    (only ? Array.from(only) : Object.keys(this.nodes)).forEach(function (nid) {
      var n = self.nodes[nid];
      if (!HUBS.has(n.kind)) return;
      if (n.bare == null) n.bare = n.svg; else n.svg = n.bare;   // its drawing before the antennas, so live() can work them out again (JavaScript only)
      var x = n.geo[0], y = n.geo[1], w = n.geo[2], h = n.geo[3], cx = x + w / 2, cy = y + h / 2;
      var I = ins[nid] || [], O = outs[nid] || [], vx, vy;
      if (n.kind === 'Operator' && O.length) { var go = mean(O); vx = go[0] - cx; vy = go[1] - cy; }   // a gate faces what it controls
      else if (I.length) { var a = mean(I), b = O.length ? mean(O) : [cx, cy]; vx = b[0] - a[0]; vy = b[1] - a[1]; }
      else if (O.length > 1) { vx = spread(O, 0); vy = spread(O, 1); }
      else if (O.length) { vx = O[0][0] - cx; vy = O[0][1] - cy; }
      else { vx = 1; vy = 0; }
      var gin = given[nid + '\u0000in'], gout = given[nid + '\u0000out'], one, two;
      if (gin && gout && dist(gin, gout) < 2) gin = gout = undefined;   // both in one place: computed instead
      if (n.bead && !FROM_SBGN && !(gin && gout)) {   // one end of a bead on its outline alone (a line reconnected in yEd): neither taken, its antennas level as any process's
        var onOut = function (q) { var L = dist(q, [cx, cy]); return L <= outlineAt(w, h, [(q[0] - cx) / L, (q[1] - cy) / L]) + 0.5; };   // given ends are more than 0.5 from the centre
        if (gin && onOut(gin)) gin = undefined;
        if (gout && onOut(gout)) gout = undefined;
      }
      if (gin || gout) {   // the file's own ports, a missing one mirrored
        one = gin || [2 * cx - gout[0], 2 * cy - gout[1]];
        two = gout || [2 * cx - gin[0], 2 * cy - gin[1]];
      } else {
        var hz = Math.abs(vx) >= Math.abs(vy);
        var k = (hz ? vx : vy) >= 0 ? 1 : -1, side = hz ? w : h;
        var r = side / 2 + ANTENNA;
        one = hz ? [cx - k * r, cy] : [cx, cy - k * r]; two = hz ? [cx + k * r, cy] : [cx, cy + k * r];
      }
      if (n.bead && !FROM_SBGN && gin && gout) {   // a process on its line whose file ends its lines on the level box's outline (a GraphML map's own file): its antennas' tips along the line
        var bl = dist(gin, gout), bu = [(gout[0] - gin[0]) / bl, (gout[1] - gin[1]) / bl], bo = outlineAt(w, h, bu) + 0.5, br = w / 2 + BEAD_ANT;
        if (dist(one, [cx, cy]) <= bo) one = [cx - br * bu[0], cy - br * bu[1]];
        if (dist(two, [cx, cy]) <= bo) two = [cx + br * bu[0], cy + br * bu[1]];
      }
      if (n.polys0) n.polys = n.polys0;   // level again before any turn (a node kept from the drawing before may have been turned)
      var near = function (C, p) {   // on the circle, or a straight tip on its axis: off the circle by as much as its length puts it
        var ac = Math.atan2(cy - C.y, cx - C.x), hs = (Math.abs(Math.sin(ac)) >= Math.abs(Math.cos(ac)) ? w : h) / 2, rr = Math.sqrt(Math.max(0, C.r * C.r - hs * hs));
        return Math.abs(dist(p, [C.x, C.y]) - C.r) <= Math.max(RING_AXIS, Math.hypot(rr, dist(p, [cx, cy])) - C.r + 0.5);
      };
      var ring = (self.ringsOf[nid] || []).filter(function (C) { return near(C, one) && near(C, two); })[0];   // a process on a circle: its antennas bent along it (rings in rules.md)
      var ax1 = ring ? toSide(ring, one, [cx, cy], w, h) : one, ax2 = ring ? toSide(ring, two, [cx, cy], w, h) : two;   // its tips on its axis
      if (!gin && !gout && !I.length && !O.length && n.kind === 'Process') {   // a process with no lines yet on a circle (its side middles on it): turned along the circle where it sits, as a member with lines is
        var bareRing = (self.ringsOf[nid] || []).filter(function (C) {
          var ac = Math.atan2(cy - C.y, cx - C.x), hs = (Math.abs(Math.sin(ac)) >= Math.abs(Math.cos(ac)) ? w : h) / 2;
          return Math.abs(dist([cx, cy], [C.x, C.y]) - Math.sqrt(Math.max(0, C.r * C.r - hs * hs))) <= RING_TOL;
        })[0];
        if (bareRing) {
          var ab = Math.atan2(cy - bareRing.y, cx - bareRing.x), T = [-Math.sin(ab), Math.cos(ab)], hb = (Math.abs(Math.sin(ab)) >= Math.abs(Math.cos(ab)) ? w : h) / 2 + ANTENNA;
          one = [cx - hb * T[0], cy - hb * T[1]]; two = [cx + hb * T[0], cy + hb * T[1]];
          n.turn = turn(n, one, two, cx, cy, true);
        }
      }
      if (n.bead && gin && gout) turn(n, one, two, cx, cy);   // a process on its line: turned with it (rules.md, Processes on their line)
      else if (ring && gin && gout && n.kind === 'Process') n.turn = turn(n, ax1, ax2, cx, cy, true);   // a process (not a logic gate) on a circle at any angle: turned with it, by less than an eighth
      self.ports[nid] = [one, two, nid in ins];
      if (n.turn) { self.ports[nid].turn = n.turn; n.turn = null; }
      if (!I.length && !O.length) return;   // no arcs: a bare glyph, its antennas grown by its first arc, in the direction it needs
      var st = n.stroke, col = st ? st[0] : '#000000', bw = st ? st[1] : 1;
      // a stick is part of its glyph: drawn in the glyph's border colour and width, whatever lines are attached (rules.md, hub_ports)
      var e1 = clip(one, [cx, cy], n.polys), e2 = clip(two, [cx, cy], n.polys);
      if (ring) {   // on a circle a bent antenna's tip lies a little inward of the square's axis: every stick starts at its side's middle
        var ul = dist(ax1, ax2) || 1, ux = (ax2[0] - ax1[0]) / ul, uy = (ax2[1] - ax1[1]) / ul, far = ul + w + h;
        e1 = clip([cx - far * ux, cy - far * uy], [cx, cy], n.polys); e2 = clip([cx + far * ux, cy + far * uy], [cx, cy], n.polys);
      }
      var nIn = near[nid + '\u0000in'] || [], nOut = near[nid + '\u0000out'] || [];
      // a stick only where an arc is attached (hub_ports in rules.md): nothing coming in, each leaving arc on the nearer port
      var use1 = I.length > 0, use2 = O.length > 0 && I.length > 0;
      if (!I.length) (lead[nid] || []).forEach(function (L) {
        var j = 0;
        while (j < L.length - 1 && self.onStick(nid, L[j])) j++;   // bends on a stick left out first, as the edge's drawing does
        var q = L[j];
        if (dist(two, q) <= dist(one, q)) use2 = true; else use1 = true;
      });
      var d = '', d1, d2, s1 = '', s2 = '';
      // bent along the circle only where a line leaves the tip along it: the next point of a line at this tip (its first
      // bend or control point, else the node at its other end) nearer the circle's tangent there than the square's axis,
      // and within RING_FOLLOW of the tangent; else straight, in line with its line (rings in rules.md)
      var follows = function (tip, qs) {
        var ax = [tip[0] - cx, tip[1] - cy], rr = [tip[0] - ring.x, tip[1] - ring.y], tg = [-rr[1], rr[0]];
        if (tg[0] * ax[0] + tg[1] * ax[1] < 0) tg = [-tg[0], -tg[1]];   // the tangent leaving away from the process
        var an = function (u, v) { return Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(u[0], u[1]) * Math.hypot(v[0], v[1]) || 1)))); };
        var best = null;
        qs.forEach(function (q) { var d = [q[0] - tip[0], q[1] - tip[1]]; if (Math.hypot(d[0], d[1]) < 1) return; var a = an(d, tg); if (!best || a < best.t) best = { t: a, x: an(d, ax) }; });
        return !!best && best.t < best.x && best.t <= RING_FOLLOW;
      };
      var bent = function (tip, dd, qs) { var q = ring && dist(dd, tip) < 1e-6 && Math.abs(dist(tip, [ring.x, ring.y]) - ring.r) <= RING_ON && follows(tip, qs) ? bentStick(ring, tip, [cx, cy], n.polys) : null; return q && q.map(function (p) { return num(p[0]) + ' ' + num(p[1]); }); };
      var side = function (tip, other, two0) { return O.filter(function (q) { return two0 ? dist(q, tip) <= dist(q, other) : dist(q, tip) < dist(q, other); }); };   // no line coming in: the leaving lines by the nearer tip, a tie to tip two (as use1 and use2)   // the next points of the lines at this tip
      var b1, b2;
      if (use1) { d1 = self.stickEnd(nid, e1, one, I.length ? nIn : nIn.concat(nOut)); b1 = bent(one, d1, I.length ? I : side(one, two, false)); s1 = b1 ? 'M' + b1.join(' L') : 'M' + num(d1[0]) + ' ' + num(d1[1]) + ' L' + num(e1[0]) + ' ' + num(e1[1]); }   // reversible: either
      if (use2) { d2 = self.stickEnd(nid, e2, two, nOut); b2 = bent(two, d2, I.length ? O : side(two, one, true)); s2 = b2 ? 'M' + b2.reverse().join(' L') : 'M' + num(e2[0]) + ' ' + num(e2[1]) + ' L' + num(d2[0]) + ' ' + num(d2[1]); }
      var ant = '<path d="' + s1 + (s1 && s2 ? ' ' : '') + s2 + '" fill="none"' + ink('stroke', col) + (bw !== 1 ? ' stroke-width="' + num(bw) + '"' : '') + '/>';
      n.svg = self.groups ? n.svg.replace(/^(<g data-n="[^"]*"[^>]*>)/, function (m) { return m + ant; }) : ant + n.svg;
      if (use1) self.boxes.push([one[0], one[1], 0, 0]);
      if (use2) self.boxes.push([two[0], two[1], 0, 0]);
    });
  };
  // a process on its line (its style property bead) with both ports given: its square turned along port one to port two
  // round its centre, its outline with it (where lines and antennas stop); a text in it (the uncertain process's
  // question mark) stays level, the omitted process's two strokes turn with the square (they are lines of the glyph)
  var OMIT_SIGN = />\\\\<\/text>$/;
  function outlineAt(w, h, u) { var ax = Math.abs(u[0]) > 1e-9 ? w / 2 / Math.abs(u[0]) : Infinity, ay = Math.abs(u[1]) > 1e-9 ? h / 2 / Math.abs(u[1]) : Infinity; return Math.min(ax, ay); }   // centre to where u leaves the box
  // quarter: a process on a circle, turned only by the part of its tips' angle past the nearest quarter (an eighth at most),
  // so the four level and upright places draw as a free process; the way it is turned, a unit vector, or null
  function turn(n, one, two, cx, cy, quarter) {
    var a = Math.atan2(two[1] - one[1], two[0] - one[0]);
    if (quarter) {   // the width along the tips' way when it lies within an eighth of level, the tie included (the editor's along), else the height
      a -= Math.round(a / Math.PI) * Math.PI;
      if (Math.abs(a) > Math.PI / 4 + 1e-9) a -= (a > 0 ? 1 : -1) * Math.PI / 2;
    }
    if (Math.abs(a) < (quarter ? TURN_MIN : 1e-6)) return null;
    var cs = Math.cos(a), sn = Math.sin(a), rot = function (q) { var dx = q[0] - cx, dy = q[1] - cy; return [cx + dx * cs - dy * sn, cy + dx * sn + dy * cs]; };
    n.polys0 = n.polys0 || n.polys;
    n.polys = n.polys0.map(function (poly) { return poly.map(rot); });
    var m = /^(<g data-n="[^"]*"[^>]*>)([\s\S]*)(<\/g>)$/.exec(n.svg), head = m ? m[1] : '', body = m ? m[2] : n.svg, tail = m ? m[3] : '', texts = [];
    body = body.replace(/<text[\s\S]*?<\/text>/g, function (x) { if (OMIT_SIGN.test(x)) return x; texts.push(x); return ''; });   // the omitted process's strokes are its glyph's lines, turned with it
    n.svg = head + '<g transform="rotate(' + num(a * 180 / Math.PI) + ' ' + num(cx) + ' ' + num(cy) + ')">' + body + '</g>' + texts.join('') + tail;
    return [cs, sn];
  }
  YMap.prototype.stickEnd = function (nid, base, tip, near) {   // stick_end in rules.md
    var c = this.mid(nid), end = tip, self = this;
    near.forEach(function (m) {
      var N = self.nodes[m], P = N.polys;
      if (m !== nid && within(tip, P) && !within(c, P)) {
        var q = visualEnd(base, tip, N);
        if (dist(base, q) < dist(base, end)) end = q;
      }
    });
    return end;
  };
  YMap.prototype.given = function (given, nid, side, path, ax, ay) {   // given in rules.md
    var g = this.nodes[nid].geo, ox = pyFloat(get(path, ax)), oy = pyFloat(get(path, ay)), bead = this.nodes[nid].bead && Math.hypot(ox, oy) > 0.5;   // a bead's end is given wherever it lies: a short antenna's tip on a slant stays inside the box's sides, and a GraphML map's own file puts it on the outline
    var p = [g[0] + g[2] / 2 + ox, g[1] + g[3] / 2 + oy];
    if (!bead && this.nodes[nid].kind === 'Process' && Math.abs(ox) > 0.5 && Math.abs(oy) > 0.5) bead = (this.ringsOf[nid] || []).some(function (C) { return onRing(C, p); });   // so is a process's tip on a slant on its circle (a process at any angle on it; a logic gate never)
    if (!(nid + '\u0000' + side in given) && (bead || Math.abs(ox) > g[2] / 2 + 0.5 || Math.abs(oy) > g[3] / 2 + 0.5)) given[nid + '\u0000' + side] = p;
  };
  YMap.prototype.onStick = function (nid, p) {   // on_stick in rules.md
    var c = this.mid(nid), P = this.ports[nid];
    for (var i = 0; i < 2; i++) {
      var dx = P[i][0] - c[0], dy = P[i][1] - c[1];
      if (dx === 0 && dy === 0) continue;
      var t = Math.min(1, Math.max(0, ((p[0] - c[0]) * dx + (p[1] - c[1]) * dy) / (dx * dx + dy * dy)));
      if (dist(p, [c[0] + t * dx, c[1] + t * dy]) <= 1.5) return true;
    }
    return false;
  };
  YMap.prototype.link = function (el) {
    var dds = kids(el, G, 'data');
    for (var i = 0; i < dds.length; i++) {
      var t = leadText(dds[i]), u = pyStrip(t), k = u.replace(/[\t\n\r]/g, '');   // a browser reads java\tscript: as javascript:
      if (this.url.has(get(dds[i], 'key')) && u && !(/^[a-z][a-z0-9+.-]*:/i.test(k) && !/^(https?|mailto|ftp):/i.test(k))) return u;   // a web address or a relative one, never a script
    }
    return null;
  };
  YMap.prototype.sbgnClass = function (el) {
    var dds = kids(el, G, 'data');
    for (var i = 0; i < dds.length; i++) if (this.cls.has(get(dds[i], 'key'))) return pyStrip(leadText(dds[i]));
    return '';
  };
  YMap.prototype.cloneOf = function (el) {   // a node's clone marker: { label, colour } or null
    var dds = kids(el, G, 'data'), o = {};
    for (var i = 0; i < dds.length; i++) if (has(this.clone, get(dds[i], 'key'))) o[this.clone[get(dds[i], 'key')]] = pyStrip(leadText(dds[i]));
    return o['SBGN clone'] ? { label: o['SBGN clone label'] || '', colour: /^#[0-9A-Fa-f]{6}([0-9A-Fa-f]{2})?$/.test(o['SBGN clone colour'] || '') ? o['SBGN clone colour'] : CLONE_COLOUR } : null;
  };
  YMap.prototype.prop = function (el, name) {   // a node property's text, '' for none
    var dds = kids(el, G, 'data'), K = this.keys;
    for (var i = 0; i < dds.length; i++) { var k = K[get(dds[i], 'key')]; if (k && k[0] === 'node' && k[1] === name) return pyStrip(leadText(dds[i])); }
    return '';
  };
  YMap.prototype.readGraph = function (graph, parent) {   // compartments, then complexes, then the rest (read_graph in rules.md)
    var self = this, nodes = elems(graph).filter(function (el) { return el.namespaceURI === G && el.localName === 'node'; });
    nodes = nodes.map(function (el, i) { return [paintLayer(el), i, el]; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).map(function (q) { return q[2]; });
    var k = 0;
    elems(graph).forEach(function (el) {
      if (el.namespaceURI !== G) return;
      if (el.localName === 'node') { el = nodes[k++]; self.readNode(el, parent); }
      else if (el.localName === 'edge') {
        var fs = self.inFolder[get(el, 'source')], ft = self.inFolder[get(el, 'target')];
        if (fs && fs === ft) return;   // inside one closed folder: not shown
        if (fs || ft) { el = el.cloneNode(true); if (fs) el.setAttribute('source', fs); if (ft) el.setAttribute('target', ft); }
        self.order.push(['e', [el, parent]]);
        iter(el, Y, ['Point']).forEach(function (q) { self.boxes.push([pyFloat(get(q, 'x')), pyFloat(get(q, 'y')), 0, 0]); });
      }
    });
  };
  YMap.prototype.readNode = function (node, parent, alone) {   // alone: not what it holds (live, JavaScript only)
    var nid = get(node, 'id'), where = 'node ' + nid, r = realizer(node), self = this;
    if (!r) return;
    var k = kindOf(r, where), g = kid(r, Y, 'Geometry');
    var x = pyFloat(get(g, 'x')), y = pyFloat(get(g, 'y')), w = pyFloat(get(g, 'width')), h = pyFloat(get(g, 'height'));
    var props = styleProps(r);
    props.forEach(function (v, p) { if (!STYLE_PROPS.has(p)) refuse(where, 'style option ' + p); });
    var mc = parseInt(pget(props, 'mcount', '1'), 10);
    if (!(mc >= 1)) refuse(where, 'multimer count ' + props.get('mcount'));
    var fs = checkFillBorder(r, where), fill = fs[0], stroke = fs[1];
    var rl = role(r.localName, k, fill);
    if (!fill && (ROLES || (FROM_SBGN && r.localName === 'GenericNode' && k !== 'Compartment'))) fill = '#FFFFFF';   // a glyph of an SBGN-ML file with no fill white, a compartment transparent; a yEd GraphML node as yEd draws it
    var sc = this.sbgnClass(node), act = ACTS && sc === 'biological activity' && ACT_KINDS.has(k) ? { unit: this.prop(node, 'SBGN unit'), at: this.prop(node, 'SBGN unit at'), look: this.prop(node, 'SBGN unit look') } : null;
    var ok = act ? 'rectangle' : FROM_SBGN && r.localName === 'GroupNode' && k === 'roundrectangle' ? SBGN_COMPARTMENT : k;   // the outline drawn: an SBGN-ML compartment's rounder corner
    var outlines = [outline(ok, x, y, w, h, props)];
    var im = k !== 'Process' && k !== 'Operator' ? this.img(nid) : null;   // an image in place of its outline (images in rules.md)
    // an activity: one rectangle, a multimer's too; a node drawn as an image: its box alone, its lines ending there
    for (var mk = 1; mk < Math.min(mc, 4) && !act && !im; mk++) { outlines.unshift(outline(ok, x + 6 * mk, y + 6 * mk, w, h, props)); this.boxes.push([x + 6 * mk, y + 6 * mk, w, h]); }   // a multimer: a copy behind for each count past one, as yEd draws 3 (at most three behind)
    var s = outlines.map(function (c) { return shapeSvg(c, fill, stroke, rl); }).join('');
    if (k === 'EmptySet' && stroke) s += '<path d="M' + num(x) + ' ' + num(y + h) + ' L' + num(x + w) + ' ' + num(y) + '" fill="none"' + ink('stroke', stroke[0]) + (stroke[1] !== 1 ? ' stroke-width="' + num(stroke[1]) + '"' : '') + '/>';   // the slash at the circle's width
    if (k === 'Process' && (sc === 'association' || sc === 'dissociation')) {   // SBGN's circles, the generic square kept hidden (rules.md, Header)
      var c = shapeSvg(ellipse(x, y, w, h), sc === 'dissociation' ? fill : null, stroke, rl);
      if (sc === 'association') c = '<path d="' + d(ellipse(x, y, w, h)) + '"' + ink('fill', stroke ? stroke[0] : '#000000') + ' stroke="none"/>' + c;
      else c += shapeSvg(ellipse(x + w * 0.2, y + h * 0.2, w * 0.6, h * 0.6), null, stroke, rl);
      // the generic square white as every process (Newt fills an association dark grey)
      s = '<g class="sbgn-' + sc + '">' + c + '</g><g class="sbgn-generic" display="none">' + outlines.map(function (o) { return shapeSvg(o, '#FFFFFF', stroke, rl); }).join('') + '</g>';
    }
    if (k === 'SVGNode' || k === 'ImageNode') { im = this.picture(r); if (!im) s = ''; }   // yEd's picture nodes: the picture its resources hold, nothing where none
    if (im) s = '<image href="' + esc(im) + '" x="' + num(x) + '" y="' + num(y) + '" width="' + num(w) + '" height="' + num(h) + '" preserveAspectRatio="none"/>';
    var cm = k !== 'Process' && k !== 'Operator' && k !== 'Compartment' ? this.cloneOf(node) : null;
    if (cm) s += cloneSvg(outlines, y + h * (1 - CLONE_PART), cm, stroke);   // a clone marker (rules.md, Clone markers)
    var aux = [];   // the outlines of its state variables and units of information (visualEnd)
    PARENT_W = stroke ? stroke[1] : 1;
    PARENT_INK = stroke ? stroke[0] : '#000000';   // its state variables and units take its border colour, and its name colour for their text (iconSvg, unitText)
    var main = kids(r, Y, 'NodeLabel').filter(function (lab) { return !get(lab, 'iconData') && get(lab, 'hasText') !== 'false' && get(lab, 'visible') !== 'false' && pyStrip(itertext(lab)); })[0];
    PARENT_TEXT = unitText((main && get(main, 'textColor')) || '#000000', PARENT_INK);
    // a complex's name on its bottom edge goes up above a state variable or unit on that edge, so neither hides the other
    var under = k === 'Complex' ? kids(r, Y, 'NodeLabel').filter(function (lab) { return get(lab, 'visible') !== 'false' && get(lab, 'iconData'); })
      .map(function (lab) { return labelPlace(lab, x, y, w, h); }).filter(function (b) { return b && b[1] < y + h && b[1] + b[3] > y + h; }) : [];
    // its state variables' and units' images, each by its place among the icons of its kind in label order, as the
    // SBGN-ML file has them (sbgn_edit imagesOf: '<node>#s<j>', '<node>#u<j>'; an activity's unit '<node>#u0')
    var icKey = new Map(), icN = { s: 0, u: 0 };
    kids(r, Y, 'NodeLabel').forEach(function (lab) {
      var rs = get(lab, 'iconData') && has(self.res, get(lab, 'iconData')) ? iter(self.res[get(lab, 'iconData')], Y, ['GenericNode', 'ShapeNode'])[0] : null;
      var c = rs && rs.localName === 'GenericNode' ? (get(rs, 'configuration') || '').split(SBGN).join('') : '';
      var q = c === 'StateVariable' ? 's' : c === 'UnitOfInformation' ? 'u' : null;
      if (q) icKey.set(lab, nid + '#' + q + icN[q]++);
    });
    var icImg = function (key) { var u = key ? self.img(key) : null; return u ? [u, key] : null; };
    kids(r, Y, 'NodeLabel').forEach(function (lab) {
      if (get(lab, 'visible') === 'false') return;
      var box = rl === 'compartment' && isCompName(lab) ? compName(lab, x, y, w, h, stroke ? stroke[1] : 0) : labelPlace(lab, x, y, w, h);
      if (!box) { if (get(lab, 'iconData') || pyStrip(itertext(lab))) refuse(where, 'label without a position'); return; }
      if (under.length && !get(lab, 'iconData') && (get(lab, 'modelPosition') || '')[0] === 'b')
        under.forEach(function (b) { if (b[0] < box[0] + box[2] && b[0] + b[2] > box[0] && b[1] < box[1] + box[3]) box = [box[0], b[1] - box[3], box[2], box[3]]; });
      var wl = rl === 'compartment' || get(lab, 'iconData') ? null : wrapLong(lab, w);
      if (wl) { lab = wl.lab; box = [box[0] + box[2] / 2 - wl.w / 2, box[1] + box[3] / 2 - wl.h / 2, wl.w, wl.h]; }   // its box the wrapped text's, round the same centre
      var ax = box[0], ay = box[1], lw = box[2], lh = box[3];
      self.boxes.push([ax, ay, lw, lh]);
      var pn = k === 'Process' && !get(lab, 'iconData') && get(lab, 'hasText') !== 'false' && !PROCESS_SIGN.test(pyStrip(itertext(lab)) || '?');   // a process's name (not its sign): not drawn (rules.md, Process names)
      var s0 = s.length;
      s += labelBox(lab, ax, ay, lw, lh);
      var res = act && !act.done && get(lab, 'iconData') && has(self.res, get(lab, 'iconData')) ? self.res[get(lab, 'iconData')] : null, rg = res && iter(res, Y, ['GenericNode'])[0];
      if (rg && kindOf(rg, where) === 'UnitOfInformation') {   // the activity's unit, with its text, where the icon is: drawn as its icon, as a unit of Process Description
        act.done = true;
        var ils = kids(rg, Y, 'NodeLabel').filter(function (il) { return get(il, 'visible') !== 'false' && get(il, 'hasText') !== 'false'; });
        var ig = kid(rg, Y, 'Geometry'), iw = pyFloat(get(ig, 'width')), ih = pyFloat(get(ig, 'height')), ifs = checkFillBorder(rg, where);
        var ilk = (ifs[0] && ifs[0].indexOf('>') < 0 ? color(ifs[0])[0] : '-') + ' ' + (ifs[1] && !isBlack(ifs[1][0]) ? color(ifs[1][0])[0] : '-') + ' ' + (ifs[1] && ifs[1][1] > 0 && ifs[1][1] !== 1 ? ifs[1][1] : '-');   // its own look: black and a width of 1 none (the activity's)
        s += actUnit(act.unit, ax + lw / 2, ay + lh / 2, ils.map(itertext).join(''), [x, y, w, h], stroke, aux, self.boxes, iw > 0 && ih > 0 ? [iw, ih] : null, ilk, ils[0] ? { lab: ils[0], where: where } : null, icImg(nid + '#u0'));
        return;
      }
      if (get(lab, 'iconData')) s += iconSvg(has(self.res, get(lab, 'iconData')) ? self.res[get(lab, 'iconData')] : null, lab, ax, ay, lw, lh, where, aux, function () { return icImg(icKey.get(lab)); });
      if (get(lab, 'hasText') !== 'false') {
        var on = get(lab, 'hasBackgroundColor') !== 'false' && get(lab, 'backgroundColor') ? 'white'
          : fill && x <= ax + 2 && ax + 2 <= x + w && y <= ay + lh / 2 && ay + lh / 2 <= y + h ? rl : parent;
        s += textLines(lab, ax, ay, lw, lh, where, on);
      }
      if (pn) s = s.slice(0, s0);   // a process's name not drawn (rules.md, Process names)
    });
    if (act && !act.done) {   // a unit with no text: where the file had it (SBGN unit at, its centre on the box), else the editor's place
      var at = act.at.split(/\s+/).map(Number), c0 = (at.length === 2 || at.length === 4) && at.every(isFinite) ? [x + w / 2 + at[0] * w, y + h / 2 + at[1] * h] : null;
      if (c0 && at.length === 4 && at[2] > 0 && at[3] > 0) c0.push(at[2] * w, at[3] * h);   // the file's size, where kept
      s += actUnit(act.unit, c0 ? c0[0] : null, c0 ? c0[1] : null, '', [x, y, w, h], stroke, aux, this.boxes, c0 && c0.length === 4 ? c0.slice(2) : null, act.look, null, icImg(nid + '#u0'));
    }
    var url = this.link(node);
    if (url) s = '<a xlink:href="' + esc(url) + '" target="_blank">' + s + '</a>';
    if (this.groups) s = '<g data-n="' + esc(nid) + '"' + (act ? ' data-act=""' : '') + '>' + s + '</g>';   // data-act: drawn in SBGN's look, so the editor's plain look does not take the picture as its own
    var eq = k === 'Operator' && kids(r, Y, 'NodeLabel').some(function (lb) { return pyStrip(itertext(lb)) === EQUIV; });
    this.els[nid] = [node, parent];
    this.nodes[nid] = { name: main ? (pyStrip(itertext(main)) || '').replace(/\s+/g, ' ') : '', geo: [x, y, w, h], polys: outlines.map(function (c) { return polygon(c); }), aux: aux, svg: s, kind: k, stroke: stroke, eq: eq, bead: k === 'Process' && !!pget(props, 'bead', '') };
    this.boxes.push([x, y, w, h]);
    this.order.push(['n', nid]);
    var sub = !alone && kid(node, G, 'graph');
    if (sub) {
      if (get(node, 'yfiles.foldertype') !== 'folder') this.readGraph(sub, fill ? rl : parent);   // a closed folder shows its box alone; a group whose realizer says closed is drawn open, as yEd does
    }
  };
  YMap.prototype.edgeSvg = function (e, parent) {
    // a warning names the line by its ends as a reader sees them (their names, else their kinds), the id only when neither has one
    var ends = [get(e, 'source'), get(e, 'target')].map(function (n) { var d = this.nodes[n]; return d ? (d.name ? '"' + d.name + '"' : '') || (d.kind ? 'a ' + String(d.kind).replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase() : '') : ''; }, this);
    var where = ends[0] || ends[1] ? 'the line from ' + (ends[0] || 'a node') + ' to ' + (ends[1] || 'a node') : 'edge ' + get(e, 'id'), pl = null, self = this;
    kids(e, G, 'data').forEach(function (dd) {
      elems(dd).forEach(function (c) {
        if (c.namespaceURI !== Y) return;
        if (EDGE_KINDS.has(c.localName)) pl = c;
        else refuse(where, 'unknown edge type ' + c.localName);
      });
    });
    if (!pl) return '';
    var S = this.nodes[get(e, 'source')], T = this.nodes[get(e, 'target')];
    if (!S || !T) throw new Error('KeyError: ' + (S ? get(e, 'target') : get(e, 'source')));
    var p = kid(pl, Y, 'Path');
    var centre = function (n, dx, dy) { var g = n.geo; return [g[0] + g[2] / 2 + pyFloat(get(p, dx)), g[1] + g[3] / 2 + pyFloat(get(p, dy))]; };
    var pts = [centre(S, 'sx', 'sy')].concat(kids(p, Y, 'Point').map(function (q) { return [pyFloat(get(q, 'x')), pyFloat(get(q, 'y'))]; }), [centre(T, 'tx', 'ty')]);
    var sId = get(e, 'source'), tId = get(e, 'target');
    var ar = kid(pl, Y, 'Arrows'), at = this.ends(e, ar);
    var labelAt = clip(pts[1], pts[0], S.polys);   // the arc's labels keep the point yEd placed them from
    if (at[1] === 'in') {   // a consumption or a gate's input: ends on port one
      while (pts.length > 2 && this.onStick(tId, pts[pts.length - 2])) pts.splice(pts.length - 2, 1);
      pts[pts.length - 1] = this.ports[tId][0];
    }
    if (at[0]) {   // a consumption drawn from the process: port one; leaving: port two (nothing coming in: the nearer)
      while (pts.length > 2 && this.onStick(sId, pts[1])) pts.splice(1, 1);
      var P = this.ports[sId];
      pts[0] = at[0] === 'in' ? P[0] : P[2] || dist(P[1], pts[1]) <= dist(P[0], pts[1]) ? P[1] : P[0];
    }
    var ek = pl.localName, curved = (ek === 'QuadCurveEdge' || ek === 'BezierEdge' || ek === 'SplineEdge') && pts.length > 2 || ek === 'ArcEdge' && pts.length === 3;   // drawn as yEd draws a Quadratic curve (or its other curves), as short pieces from here on
    var ring = curved && this.ringOf(sId, tId, pts);   // a circle's own line: the exact arc (rings in rules.md)
    if (ring) pts = ring;
    else if (curved) pts = ek === 'BezierEdge' ? bezierLine(pts) : ek === 'SplineEdge' ? splineLine(pts) : ek === 'ArcEdge' ? arcLine(pts) : quadLine(pts, get(pl, 'straightness') === null ? 0.1 : pyFloat(get(pl, 'straightness')));
    if (curved) {   // a curve's short pieces: those inside the end's node or its state variables and units dropped, so the cut below finds where the curve first meets them
      var inN = function (p, N) { return N.polys.concat(N.aux).some(function (poly) { return inside(p, poly); }); };
      if (ring) {   // an arc: its pieces inside the node dropped up to the last one, so the cut is on the piece crossing the outline, not on a chord to the centre
        if (!at[0]) while (pts.length > 2 && inN(pts[1], S)) pts.shift();
        if (at[1] !== 'in') while (pts.length > 2 && inN(pts[pts.length - 2], T)) pts.pop();
      } else {
        if (!at[0]) while (pts.length > 2 && inN(pts[1], S)) pts.splice(1, 1);
        if (at[1] !== 'in') while (pts.length > 2 && inN(pts[pts.length - 2], T)) pts.splice(pts.length - 2, 1);
      }
    }
    var b, g;   // behind its own nodes, or along the stick from a port inside the other node (rules.md, Header: an arc goes behind its own nodes)
    if (!at[0]) {
      b = behind(pts, S);
      if (b !== null) pts = b;
      else if (at[1] === 'in' && !within(this.mid(tId), S.polys)) { g = visualEnd(pts[pts.length - 1], this.mid(tId), T); pts = [visualEnd(g, pts[pts.length - 1], S), g]; }
      else pts[0] = visualEnd(pts[1], pts[0], S);
    }
    if (at[1] !== 'in') {
      b = behind(pts.slice().reverse(), T);
      if (b !== null) pts = b.reverse();
      else if (at[0] && !within(this.mid(sId), T.polys)) { g = visualEnd(pts[0], this.mid(sId), S); pts = [g, visualEnd(g, pts[0], T)]; }
      else pts[pts.length - 1] = visualEnd(pts[pts.length - 2], pts[pts.length - 1], T);
    }
    var ls = kid(pl, Y, 'LineStyle');
    if (get(ls, 'type') !== 'line' && !has(DASHES, get(ls, 'type'))) refuse(where, 'line type ' + get(ls, 'type'));
    var col = get(ls, 'color'), width = pyFloat(get(ls, 'width'));
    var dash = get(ls, 'type') === 'dashed' ? ' stroke-dasharray="' + num(6 * width) + ' ' + num(2 * width) + '"' : dashAttr(get(ls, 'type'), width);
    var heads = '', line = pts.slice(), orig = pts.slice();
    [['target', get(ar, 'target')], ['source', get(ar, 'source')]].forEach(function (q) {
      var end = q[0], kind = q[1];
      if (!ARROWS.has(kind)) { refuse(where, 'unknown arrow ' + kind); return; }
      if (kind === 'none') return;
      var i = end === 'target' ? pts.length - 1 : 0, j = end === 'target' ? pts.length - 2 : 1;
      if (curved) { var tip0 = pts[i], dir = along(pts, 12 * GROW(width), end !== 'target').at; }   // a head on a curve points along its chord over the head's length
      if (curved && has(AIR, kind) && !(end === 'target' ? at[1] === 'in' : at[0])) {
        var N0 = end === 'target' ? T : S, raw0 = end === 'target' ? centre(T, 'tx', 'ty') : centre(S, 'sx', 'sy');
        if (dist(pts[i], raw0) > 0 || clearance(null, raw0, null, N0.polys.concat(N0.aux), 0) < 1) pts[i] = air(kind, pts[i], dir, N0, width, false);
      }
      if (curved) {
        var a0 = arrow(kind === 'standard' ? 'delta' : kind, pts[i], dir, col, width);
        heads += a0[0];
        var cut = along(line, dist(tip0, pts[i]) + a0[1], end !== 'target').rest;
        line = cut.length > 1 ? cut : line;
        return;
      }
      if (has(AIR, kind) && !(end === 'target' ? at[1] === 'in' : at[0])) {   // cut at the outline, or a port on it: moved off
        var N = end === 'target' ? T : S, raw = end === 'target' ? centre(T, 'tx', 'ty') : centre(S, 'sx', 'sy');
        var both = pts.length === 2 && get(ar, end === 'target' ? 'source' : 'target') !== 'none';   // the other head keeps its half
        if (dist(pts[i], raw) > 0 || clearance(null, raw, null, N.polys.concat(N.aux), 0) < 1) pts[i] = air(kind, pts[i], orig[j], N, width, both);
      }
      var a = arrow(kind === 'standard' ? 'delta' : kind, pts[i], pts[j], col, width);   // yEd's plain arrow drawn as the filled head
      heads += a[0];
      var tx = pts[i][0], ty = pts[i][1], px = pts[j][0], py = pts[j][1], L = dist(pts[i], pts[j]);
      if (L > 0) line[i] = [tx + (px - tx) * Math.min(a[1], L) / L, ty + (py - ty) * Math.min(a[1], L) / L];   // never past the other end
    });
    var bs = kid(pl, Y, 'BendStyle');
    var smooth = bs !== null && get(bs, 'smoothed') === 'true';
    var dd = 'M' + num(line[0][0]) + ' ' + num(line[0][1]);
    if (curved) { dd += line.slice(1).map(function (q) { return ' L' + num(q[0]) + ' ' + num(q[1]); }).join(''); line = [line[line.length - 1]]; pts = [pts[0]]; }
    for (var i = 1; i < pts.length - 1; i++) {
      var b = pts[i];
      if (smooth) {
        var a = pts[i - 1], c = pts[i + 1], la = dist(a, b), lc = dist(b, c);
        if (la > 0 && lc > 0) {
          var da = Math.min(10, la / 2), dc = Math.min(10, lc / 2);
          var p1 = [b[0] + (a[0] - b[0]) * da / la, b[1] + (a[1] - b[1]) * da / la], p2 = [b[0] + (c[0] - b[0]) * dc / lc, b[1] + (c[1] - b[1]) * dc / lc];
          dd += ' L' + num(p1[0]) + ' ' + num(p1[1]) + ' Q' + num(b[0]) + ' ' + num(b[1]) + ' ' + num(p2[0]) + ' ' + num(p2[1]);
          continue;
        }
      }
      dd += ' L' + num(b[0]) + ' ' + num(b[1]);
    }
    if (!curved) dd += ' L' + num(line[line.length - 1][0]) + ' ' + num(line[line.length - 1][1]);
    var wa = width !== 1 ? ' stroke-width="' + num(width) + '"' : '';
    var s = '<path d="' + dd + '" fill="none"' + ink('stroke', col) + wa + dash + '/>' + heads;
    kids(pl, Y, 'EdgeLabel').forEach(function (lab) {
      if (get(lab, 'visible') === 'false' || !pyStrip(leadText(lab))) return;
      s += self.edgeLabel(lab, labelAt, where, parent);
    });
    var url = this.link(e);
    s = url ? '<a xlink:href="' + esc(url) + '" target="_blank">' + s + '</a>' : s;
    return s && this.groups ? '<g data-e="' + esc(get(e, 'id') || '') + '">' + s + '</g>' : s;
  };
  YMap.prototype.edgeLabel = function (lab, start, where, parent) {
    var w = pyFloat(get(lab, 'width')), h = pyFloat(get(lab, 'height')), m;
    var on = get(lab, 'hasBackgroundColor') !== 'false' && get(lab, 'backgroundColor') ? 'white' : parent;
    var inner = labelBox(lab, 0, 0, w, h) + textLines(lab, 0, 0, w, h, where, on);
    if (get(lab, 'anchorX') !== null) {
      var ux = pyFloat(get(lab, 'upX')), uy = pyFloat(get(lab, 'upY'));
      var ax = start[0] + pyFloat(get(lab, 'anchorX')), ay = start[1] + pyFloat(get(lab, 'anchorY'));
      if (get(lab, 'configuration') === 'AutoFlippingLabel' && uy > 0) {
        var nax = ax - w * uy + h * ux, nay = ay + w * ux + h * uy; ax = nax; ay = nay; ux = -ux; uy = -uy;
      }
      var tlx = ax + h * ux, tly = ay + h * uy;
      m = 'matrix(' + num(-uy) + ',' + num(ux) + ',' + num(-ux) + ',' + num(-uy) + ',' + num(tlx) + ',' + num(tly) + ')';
    } else m = 'translate(' + num(start[0] + pyFloat(get(lab, 'x'))) + ',' + num(start[1] + pyFloat(get(lab, 'y'))) + ')';
    return '<g transform="' + m + '">' + inner + '</g>';
  };
  YMap.prototype.svg = function () {
    var xs = this.boxes.length ? this.boxes : [[0, 0, 0, 0]], self = this, bg = this.bg;   // an empty map (a new one): an empty picture of its margins
    if (bg) xs = this.boxes.concat([bg.slice(1)]);   // the background inside the picture
    var mn = function (f) { return xs.reduce(function (a, g) { return Math.min(a, f(g)); }, Infinity); };
    var mx = function (f) { return xs.reduce(function (a, g) { return Math.max(a, f(g)); }, -Infinity); };
    var x0 = Math.floor(mn(function (g) { return g[0]; })) - MARGIN, y0 = Math.floor(mn(function (g) { return g[1]; })) - MARGIN;
    var x1 = Math.ceil(mx(function (g) { return g[0] + g[2]; })) + MARGIN, y1 = Math.ceil(mx(function (g) { return g[1] + g[3]; })) + MARGIN;
    var W = x1 - x0, H = y1 - y0, body = [], edges = [];
    var back = [], subs = [];   // every compartment of the map first, holders before what they hold, then every submap, then every other node (svg in rules.md)
    this.order.forEach(function (item) {   // every node, then every edge over them (SBGN PD 4.2.2: an edge crossing a node is drawn on top)
      if (item[0] === 'n') (paintLayer(self.els[item[1]][0]) === 0 ? back : self.nodes[item[1]].kind === 'Submap' ? subs : body).push(self.nodes[item[1]].svg);
      else if (item[0] === 'e') edges.push(item[1]);
    });
    body = back.concat(subs, body);
    if (bg) body.unshift('<g data-bg="1"><image href="' + esc(bg[0]) + '" x="' + num(bg[1]) + '" y="' + num(bg[2]) + '" width="' + num(bg[3]) + '" height="' + num(bg[4]) + '" preserveAspectRatio="none" pointer-events="none"/></g>');
    edges.forEach(function (e) { body.push(self.edgeSvg(e[0], e[1])); });
    var int = function (v) { return String(v === 0 ? 0 : v); };
    return '<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="' + int(W) + '" height="' + int(H) +
      '" viewBox="0 0 ' + int(W) + ' ' + int(H) + '" stroke-linecap="butt" stroke-miterlimit="10">\n<g transform="translate(' + int(-x0) + ',' + int(-y0) + ')">\n' +
      body.filter(function (b) { return b; }).join('\n') + '\n</g>\n</svg>\n';
  };
  function segDist(p, a, b) {   // from a point to a segment
    var dx = b[0] - a[0], dy = b[1] - a[1], q = dx * dx + dy * dy, t = q > 0 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / q : 0;
    t = Math.max(0, Math.min(1, t));
    return dist(p, [a[0] + t * dx, a[1] + t * dy]);
  }
  function crosses(a, b, c, d) {   // two segments meet
    var o = function (p, q, r) { return (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); };
    return o(a, b, c) * o(a, b, d) <= 0 && o(c, d, a) * o(c, d, b) <= 0;
  }
  // the least distance from a head at tip (kind null: the point tip itself) to the outline's line; a bar across it 0
  function clearance(kind, tip, prev, polys, ink, width) {
    var best = Infinity, c, b1, b2;
    if (kind) {
      var L = dist(tip, prev), ux = (tip[0] - prev[0]) / L, uy = (tip[1] - prev[1]) / L;
      var K = GROW(width || 1), R = CIRCLE_R() * K;
      c = [tip[0] - ux * R, tip[1] - uy * R]; b1 = [tip[0] - uy * 5 * K, tip[1] + ux * 5 * K]; b2 = [tip[0] + uy * 5 * K, tip[1] - ux * 5 * K];
    }
    polys.forEach(function (poly) {
      for (var i = 0; i < poly.length; i++) {
        var A = poly[(i - 1 + poly.length) % poly.length], B = poly[i], d;
        if (!kind) d = segDist(tip, A, B);
        else if (kind === 'white_circle') d = segDist(c, A, B) - R;
        else d = crosses(b1, b2, A, B) ? 0 : Math.min(segDist(b1, A, B), segDist(b2, A, B), segDist(A, b1, b2), segDist(B, b1, b2));
        best = Math.min(best, d - ink);
      }
    });
    return best;
  }
  // the head moved back along its line until AIR[kind] px of white part its ink from the outline's (the node's line width, the
  // circle's 1 px, the bar's the arc's), at most AIR_MAX and never into the line's other point (or the other head's half)
  function air(kind, tip, prev, n, width, both) {
    var L = dist(tip, prev), room = both ? L / 2 - 8 : L - 8;
    if (!(L > 0) || room <= 0) return tip;
    var ink = (n.stroke ? n.stroke[1] : 1) / 2 + (kind === 'white_circle' ? 0 : (FROM_SBGN ? PART(width) : width) / 2);
    var at = function (d) { return [tip[0] + (prev[0] - tip[0]) * d / L, tip[1] + (prev[1] - tip[1]) * d / L]; };
    for (var d = 1; d < room && d <= AIR_MAX; d += 0.5) if (clearance(kind, at(d), prev, n.polys.concat(n.aux), ink, width) >= AIR[kind]) return at(d);
    return at(Math.min(room, AIR_MAX));
  }
  // a triangle moved in by d on every side (scaled toward its incentre): a white head's outline laid inside its outer size,
  // so every white head is the size of its shape, as the filled head is
  function INSET(P, d) {
    var a = dist(P[1], P[2]), b = dist(P[0], P[2]), c = dist(P[0], P[1]), s = a + b + c;
    var I = [(a * P[0][0] + b * P[1][0] + c * P[2][0]) / s, (a * P[0][1] + b * P[1][1] + c * P[2][1]) / s];
    var r = Math.abs((P[1][0] - P[0][0]) * (P[2][1] - P[0][1]) - (P[2][0] - P[0][0]) * (P[1][1] - P[0][1])) / s;
    return TOWARD(P, I, (r - d) / r);
  }
  function TOWARD(P, I, f) { return P.map(function (q) { return [I[0] + (q[0] - I[0]) * f, I[1] + (q[1] - I[1]) * f]; }); }
  // an SBGN map's small parts follow its line or border width along one soft curve, rising from a width of 1 and flat
  // from 4 (half the rise at 2): heads from their
  // size to 1.5 times it, the catalysis circle 10 across at 1; a yEd map keeps yEd's fixed heads
  function EASE(w) { var t = Math.min(1, Math.max(0, (w - 1) / 3)); return 1 - Math.pow(1 - t, Math.log(0.5) / Math.log(2 / 3)); }
  // open heads' outlines and bars as wide as their line up to 2, then the curve of state variables and units (SV)
  function PART(w) { return FROM_SBGN ? SV(w) : 1; }
  // state variables and units on their glyph's border: as wide as the border up to 2, then easing to 2.5 from 4,
  // leaving 2 at the border's own rate (no corner) and never wider than the border
  function SV(w) { if (!FROM_SBGN) return 1; if (w <= 2) return w; var s = Math.min(1, (w - 2) / 2); return 2 + 0.5 * (1 - Math.pow(1 - s, 4)); }
  function GROW(w) { return FROM_SBGN ? 1 + 0.5 * EASE(w) : 1; }
  function CIRCLE_R() { return FROM_SBGN ? 5 : 4; }
  function arrow(kind, tip, prev, col, width) {
    var L = dist(tip, prev) || 1, ux = (tip[0] - prev[0]) / L, uy = (tip[1] - prev[1]) / L, nx = -uy, ny = ux;
    var K = GROW(width), HO = PART(width), BW = FROM_SBGN ? HO : width, R = CIRCLE_R(), SW = HO !== 1 ? ' stroke-width="' + num(HO) + '"' : '';   // the head's size, its outline's and its bar's width
    var at = function (back, side) { back = back * K; side *= K; return [tip[0] - ux * back + nx * side, tip[1] - uy * back + ny * side]; };
    var stop = function (back) { return back * K; };   // where the line stops
    var poly = function (pts, fill) {
      var dd = 'M' + pts.map(function (q) { return num(q[0]) + ' ' + num(q[1]); }).join(' L') + ' Z';
      return fill === 'line' ? '<path d="' + dd + '"' + ink('fill', col) + ' stroke="none"/>' : '<path d="' + dd + '"' + white() + ink('stroke', col) + SW + '/>';
    };
    var bar = function (back, half) {
      var a = at(back, -half), b = at(back, half);
      return '<path d="M' + num(a[0]) + ' ' + num(a[1]) + ' L' + num(b[0]) + ' ' + num(b[1]) + '" fill="none"' + ink('stroke', col) +
        (BW !== 1 ? ' stroke-width="' + num(BW) + '"' : '') + ' stroke-linecap="square"/>';
    };
    if (kind === 'delta') return [poly([tip, at(12, 6), at(12, -6)], 'line'), 11 * K];   // one triangle for the filled and the white heads, 12 long and 12 wide
    if (kind === 'white_delta') return [poly(INSET([at(0, 0), at(12, 6), at(12, -6)], HO / 2), 'white'), stop(11)];   // its outline inside: the filled head's outer size at every width
    if (kind === 'white_circle') { var c = at(R, 0); return ['<circle cx="' + num(c[0]) + '" cy="' + num(c[1]) + '" r="' + num(R * K - HO / 2) + '"' + white() + ink('stroke', col) + SW + '/>', 2 * R * K]; }
    if (kind === 'white_diamond') { var q = 6 * K * 8 / 10; return [poly(TOWARD([at(0, 0), at(8, 6), at(16, 0), at(8, -6)], at(8, 0), (q - HO / 2) / q), 'white'), stop(15)]; }   // its inradius 4.8 K: the outline inside
    if (kind === 'white_delta_bar') return [poly(INSET([at(0, 0), at(12, 6), at(12, -6)], HO / 2), 'white') + bar(17, 8), stop(11)];   // the line runs through the bar to the head's base, as SBGN draws it
    if (kind === 'white_delta_double') return [[0, 12].map(function (b) { return poly(INSET([at(b, 0), at(b + 12, 6), at(b + 12, -6)], HO / 2), 'white'); }).join(''), stop(23)];   // ER's absolute stimulation: the white head twice, the second's tip on the first's base
    if (kind === 't_shape_double') return [bar(0, 5) + bar((3 * K + BW) / K, 5), 0];   // ER's absolute inhibition: the inhibition bar twice, 3 px of white between them at every width
    // yEd's other heads, as yEd 3.25 exports them (yed_heads in rules.md)
    var P = function (q) { return num(q[0]) + ' ' + num(q[1]); }, open = function (dd) { return '<path d="' + dd + '" fill="none"' + ink('stroke', col) + (BW !== 1 ? ' stroke-width="' + num(BW) + '"' : '') + '/>'; };
    var dot = function (filled) { var c = at(4, 0); return '<circle cx="' + num(c[0]) + '" cy="' + num(c[1]) + '" r="' + num(4 * K) + '"' + (filled ? ink('fill', col) : white()) + ink('stroke', col) + SW + '/>'; };
    if (kind === 'diamond') return [poly([tip, at(7, 5), at(14, 0), at(7, -5)], 'line'), stop(7)];
    if (kind === 'short') return [poly([tip, at(8, 6), at(5, 0), at(8, -6)], 'line'), stop(4)];
    if (kind === 'concave') return [open('M' + P(tip) + ' Q' + P(at(6, 0)) + ' ' + P(at(10, 6)) + ' M' + P(tip) + ' Q' + P(at(6, 0)) + ' ' + P(at(10, -6))), stop(6.5)];
    if (kind === 'convex') return [open('M' + P(at(11, 5)) + ' Q' + P(at(4, 5)) + ' ' + P(at(1, -0.25)) + ' M' + P(at(11, -5)) + ' Q' + P(at(4, -5)) + ' ' + P(at(1, 0.25))), stop(3)];
    if (kind === 'circle' || kind === 'transparent_circle') return [dot(kind === 'circle'), stop(4)];
    if (kind === 'dash') return [bar(8, 4), 0];
    if (kind === 'skewed_dash') return [open('M' + P(at(12, -4)) + ' L' + P(at(4, 4))), 0];
    if (kind === 'crows_foot_many') return [open([8, 0, -8].map(function (sd) { return 'M' + P(at(10, 0)) + ' L' + P(at(-2, sd)); }).join(' ')), stop(9)];
    return [bar(0, 5), 0];
  }

  // the drawing of a GraphML (its text, or a parsed document): { svg, errors, ports }; nothing thrown for what it cannot draw
  function render(src, opt) {
    opt = opt || {};
    errors = []; ROLES = !!opt.roles; CLASSES = !!opt.classes; FROM_SBGN = !!opt.sbgn; ACTS = opt.activities !== false;
    var doc = typeof src === 'string' ? new (root.DOMParser || opt.DOMParser)().parseFromString(src, 'application/xml') : src;
    var m = new YMap(doc, opt), svg = m.svg();
    return { svg: svg, errors: errors.slice(), ports: m.ports };   // ports: each process's and gate's two, for the editor (JavaScript only)
  }
  // the drawing of a move as it goes (JavaScript only, for the editor): the map read once (src: a text or a document,
  // copied); draw(boxes, paths, ask) puts nodes at other boxes ({ id: [x, y, w, h] }) and arcs through other points
  // ({ id: { pts: bend points, port: [sx, sy, tx, ty] } }) and tags turned another way ({ id: 'up' }, the editor's drag
  // holding a submap's terminal on another side), the rest as read, and gives the arcs asked and the
  // processes and gates whose drawing changes, with every arc at them, as render() draws them there: { e: { id: svg },
  // n: { id: svg } }, each in its group; null when the map cannot be drawn. A process moved rigidly with all its arcs
  // (its nodes and bend points by the same step) is left out: its group, shifted as a whole, is already right
  function live(src, opt) {
    opt = opt || {};
    var setG = function () { errors = []; ROLES = !!opt.roles; CLASSES = !!opt.classes; FROM_SBGN = !!opt.sbgn; ACTS = opt.activities !== false; };
    setG();
    var doc = typeof src === 'string' ? new (root.DOMParser || opt.DOMParser)().parseFromString(src, 'application/xml') : src.cloneNode(true);
    var m = new YMap(doc, { groups: true, circles: opt.circles, images: opt.images });
    if (errors.length) return null;
    var no = m.order.length, nb = m.boxes.length, byE = {}, at = {}, svg0 = {}, ports0 = {}, geo0 = {}, pts0 = {};
    m.order.forEach(function (item) {
      if (item[0] !== 'e') return;
      var e = item[1][0], id = get(e, 'id');
      byE[id] = item[1];
      [get(e, 'source'), get(e, 'target')].forEach(function (n) { (at[n] = at[n] || []).push(id); });
    });
    var hubs = Object.keys(m.nodes).filter(function (n) { return HUBS.has(m.nodes[n].kind); });
    hubs.forEach(function (n) { svg0[n] = m.nodes[n].svg; ports0[n] = JSON.stringify(m.ports[n] || null); });
    var base = {};   // each node as read: one only moved (no process or gate, its size kept) is this shifted, not read again
    Object.keys(m.nodes).forEach(function (n) { geo0[n] = m.nodes[n].geo.slice(); base[n] = m.nodes[n]; });
    var geoOf = function (n) { var r = realizer(m.els[n][0]); return r && kid(r, Y, 'Geometry'); };
    var pathOf = function (id) { var pl = polyline(byE[id][0]); return pl && kid(pl, Y, 'Path'); };
    Object.keys(byE).forEach(function (id) { var p = pathOf(id); pts0[id] = p ? kids(p, Y, 'Point').map(function (q) { return [pyFloat(get(q, 'x')), pyFloat(get(q, 'y'))]; }) : []; });
    var keptN = {}, keptE = {}, keptW = {};   // what draw() changed: the attributes as read, to put back
    var GA = ['x', 'y', 'width', 'height'], PA = ['sx', 'sy', 'tx', 'ty'];
    function setAll(el, names, vals) { names.forEach(function (a, i) { el.setAttribute(a, String(vals[i])); }); }
    function setPath(p, port, pts) {
      setAll(p, PA, port);
      kids(p, Y, 'Point').forEach(function (q) { p.removeChild(q); });
      pts.forEach(function (q) { var e = doc.createElementNS(Y, 'y:Point'); e.setAttribute('x', String(q[0])); e.setAttribute('y', String(q[1])); p.appendChild(e); });
    }
    var rings0 = m.ringsOf, ringsK = null;   // the circles as read; a drag may draw them where it shows them (circles)
    function draw(boxes, paths, ask, ways, circles) {
      setG();
      var rk = circles ? JSON.stringify(circles) : null, ringsNew = rk !== ringsK;
      if (ringsNew) { if (circles) m.rings(circles); else m.ringsOf = rings0; ringsK = rk; }
      var reread = new Set(), OR = SBGN + 'style.orientation';
      ways = ways || {};
      Object.keys(keptW).forEach(function (n) {   // a way set before and not now: put back as read
        var k = keptW[n];
        if (ways[n] === k.w) return;
        if (k.sp) k.sp.parentNode.removeChild(k.sp); else if (k.was == null) k.el.parentNode.removeChild(k.el); else k.el.setAttribute('value', k.was);
        delete keptW[n]; reread.add(n);
      });
      Object.keys(ways).forEach(function (n) {
        if (keptW[n] || !m.els[n]) return;
        var r = realizer(m.els[n][0]);
        if (!r) return;
        var el = iter(r, Y, ['Property']).filter(function (e) { return get(e, 'name') === OR; })[0], was = el ? get(el, 'value') : null, sp = null;
        if (!el) {
          var at = kid(r, Y, 'StyleProperties');
          if (!at) { at = sp = doc.createElementNS(Y, 'y:StyleProperties'); r.appendChild(sp); }
          el = doc.createElementNS(Y, 'y:Property'); el.setAttribute('name', OR); at.appendChild(el);
        }
        el.setAttribute('value', ways[n]); keptW[n] = { w: ways[n], el: el, was: was, sp: sp }; reread.add(n);
      });
      Object.keys(keptN).forEach(function (n) { if (!boxes[n]) { setAll(geoOf(n), GA, keptN[n]); delete keptN[n]; reread.add(n); } });
      Object.keys(boxes).forEach(function (n) {
        var g = m.els[n] && geoOf(n);
        if (!g) return;
        if (!keptN[n]) keptN[n] = GA.map(function (a) { return get(g, a); });
        setAll(g, GA, boxes[n]); reread.add(n);
      });
      var touched = new Set();   // the arcs whose path changes now, put back or set
      Object.keys(keptE).forEach(function (id) { if (!paths[id]) { setPath(pathOf(id), keptE[id][0], keptE[id][1]); delete keptE[id]; touched.add(id); } });
      Object.keys(paths).forEach(function (id) {
        var p = byE[id] && pathOf(id);
        if (!p) return;
        if (!keptE[id]) keptE[id] = [PA.map(function (a) { return get(p, a) || '0'; }), kids(p, Y, 'Point').map(function (q) { return [get(q, 'x'), get(q, 'y')]; })];
        setPath(p, paths[id].port, paths[id].pts); touched.add(id);
      });
      var shiftBy = function (P, dx, dy) { return P.map(function (poly) { return poly.map(function (q) { return [q[0] + dx, q[1] + dy]; }); }); };
      reread.forEach(function (n) {
        var el = m.els[n], b = boxes[n], N = base[n], g0 = geo0[n];
        if (!el) return;
        if (!b && !HUBS.has(N.kind) && !keptW[n]) { m.nodes[n] = N; return; }
        if (b && !HUBS.has(N.kind) && !keptW[n] && b[2] === g0[2] && b[3] === g0[3]) {
          var dx = b[0] - g0[0], dy = b[1] - g0[1];
          m.nodes[n] = Object.assign({}, N, { geo: b.slice(), polys: shiftBy(N.polys, dx, dy), aux: shiftBy(N.aux, dx, dy) });
          return;
        }
        m.readNode(el[0], el[1], true);   // alone: what a group holds is given its own box
      });
      m.order.length = no;
      // the processes and gates whose ports or drawing can change: at a node read again or at an arc whose path
      // changed, and those with an arc to such a node (its middle, outline and the arc's points are what they are
      // worked out from); all of them when the circles changed. The rest are as the last draw left them, which is as read
      var H = null;
      if (rk === null && !ringsNew && !opt.allHubs) {   // with circles given, every one (a hub bent by a circle may lie at no node moved); allHubs: every one, as before (tests/live-hubs.js compares the two)
        var N = new Set(reread), hub = function (n) { return m.nodes[n] && HUBS.has(m.nodes[n].kind); };
        touched.forEach(function (id) { var e = byE[id][0]; N.add(get(e, 'source')); N.add(get(e, 'target')); });
        H = new Set();
        N.forEach(function (n) {
          if (hub(n)) H.add(n);
          (at[n] || []).forEach(function (id) { var e = byE[id][0]; [get(e, 'source'), get(e, 'target')].forEach(function (o) { if (hub(o)) H.add(o); }); });
        });
        var items = new Set();
        H.forEach(function (n) { (at[n] || []).forEach(function (id) { items.add(byE[id]); }); });
        m.hubPorts(H, Array.from(items, function (x) { return ['e', x]; }));
      } else { m.ports = {}; m.hubPorts(); }
      m.boxes.length = nb;
      if (errors.length) return null;
      var step = function (n) { var g = m.nodes[n].geo, g0 = geo0[n]; return g[2] === g0[2] && g[3] === g0[3] ? [g[0] - g0[0], g[1] - g0[1]] : null; };
      var same = function (a, b) { return a && b && Math.abs(a[0] - b[0]) < 1e-9 && Math.abs(a[1] - b[1]) < 1e-9; };
      var rigid = function (n) {   // moved with all its arcs, every node and bend point at them by the same step
        var d = step(n);
        return d && (d[0] || d[1]) && (at[n] || []).every(function (id) {
          var e = byE[id][0], q = paths[id] ? paths[id].pts : pts0[id];
          return same(step(get(e, 'source')), d) && same(step(get(e, 'target')), d) && q.length === pts0[id].length &&
            q.every(function (p, i) { return same([p[0] - pts0[id][i][0], p[1] - pts0[id][i][1]], d); });
        });
      };
      var out = { e: {}, n: {} }, E = new Set(ask);
      (H ? Array.from(H) : hubs).forEach(function (n) {
        if (m.nodes[n].svg === svg0[n] && JSON.stringify(m.ports[n] || null) === ports0[n] || rigid(n)) return;
        out.n[n] = m.nodes[n].svg;
        (at[n] || []).forEach(function (id) { E.add(id); });
      });
      E.forEach(function (id) { if (byE[id]) out.e[id] = m.edgeSvg(byE[id][0], byE[id][1]); });
      return errors.length ? null : out;
    }
    return { draw: draw };
  }
  // one node or one arc drawn alone (JavaScript only): the map read once with each in its group, as render(src, {
  // groups: true }) draws it; elements(src, opt).one(id) gives that element's group's text, exactly as it stands in the
  // whole drawing (tests/one-element.js), or null when the map has no such node or arc; elements(...) is null when the
  // map cannot be drawn. one(src, id, opt): the same for a single element
  function elements(src, opt) {
    opt = Object.assign({}, opt || {}, { groups: true });
    errors = []; ROLES = !!opt.roles; CLASSES = !!opt.classes; FROM_SBGN = !!opt.sbgn; ACTS = opt.activities !== false;
    var doc = typeof src === 'string' ? new (root.DOMParser || opt.DOMParser)().parseFromString(src, 'application/xml') : src;
    var m = new YMap(doc, opt), byE = {};
    if (errors.length) return null;
    m.order.forEach(function (item) { if (item[0] === 'e') byE[get(item[1][0], 'id')] = item[1]; });
    return { one: function (id) {
      ROLES = !!opt.roles; CLASSES = !!opt.classes; FROM_SBGN = !!opt.sbgn; ACTS = opt.activities !== false;
      if (has(m.nodes, id)) return m.nodes[id].svg || null;
      return has(byE, id) ? m.edgeSvg(byE[id][0], byE[id][1]) || null : null;
    } };
  }
  function one(src, id, opt) { var E = elements(src, opt); return E && E.one(id); }
  // the code that draws, named by a hash of its own text: a picture made by other code (an earlier release, a drawing
  // kept in the browser) is told apart by its stamp (data-drawn on the svg, put by stamp) and drawn again, never
  // shown beside parts drawn by this code
  var VERSION = null;
  function version() {
    if (VERSION === null) { var t = yrenderCode.toString(), h = 0x811c9dc5, g = 0x01000193; for (var i = 0; i < t.length; i++) { h = Math.imul(h ^ t.charCodeAt(i), 0x01000193) >>> 0; g = Math.imul(g ^ t.charCodeAt(t.length - 1 - i), 0x811c9dc5) >>> 0; } VERSION = ('0000000' + h.toString(16)).slice(-8) + ('0000000' + g.toString(16)).slice(-8); }
    return VERSION;
  }
  function stamp(svg) { return svg.indexOf('<svg data-drawn="') >= 0 ? svg : svg.replace('<svg ', '<svg data-drawn="' + version() + '" '); }
  function drawnBy(svg) { var m = / data-drawn="([^"]*)"/.exec(String(svg || '').slice(0, 400)); return m ? m[1] : null; }
  var api = { NAME_W: NAME_W, textWidth: textWidth, COMPARTMENT_R: COMPARTMENT_R, quads: quads, quadLine: quadLine, ringLine: ringLine, version: version, stamp: stamp, drawnBy: drawnBy, render: render, live: live, elements: elements, one: one, num: num, dist: dist, actUnitBox: actUnitBox,
    actUnit: function (unit, b, txt) { return actUnit(unit, null, null, txt || '', b, null, [], []); } };   // the editor's SBGN view of an AF map
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.yrender = api;

  if (typeof require !== 'undefined' && typeof module !== 'undefined' && require.main === module) {   // node yrender.js map.graphml map.svg [--roles] [--classes] [--sbgn]
    var fs = require('fs'), args = process.argv.slice(2).filter(function (a) { return a.slice(0, 2) !== '--'; });
    var DP = require('@xmldom/xmldom').DOMParser;
    var r = render(fs.readFileSync(args[0], 'utf8'), { roles: process.argv.indexOf('--roles') >= 0, classes: process.argv.indexOf('--classes') >= 0, sbgn: process.argv.indexOf('--sbgn') >= 0, DOMParser: DP });
    if (r.errors.length) { console.error(args[0] + ': cannot draw, nothing written\n  ' + r.errors.join('\n  ')); process.exit(1); }
    fs.writeFileSync(args[1], r.svg);
  }
})(typeof window !== 'undefined' ? window : globalThis);
