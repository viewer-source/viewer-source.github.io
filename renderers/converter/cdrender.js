// cdrender, the CellDesigner renderer: the editor in the browser and the viewer's build (renderers/render.js) draw with
// it. The one master (a Python twin it once had is retired); its drawings on the test set are compared with
// the previous release's (tests/cd-compare.js). With it the four helpers it takes from the converter (cd_layout's ANCHOR, ANGLE,
// SQUARE, anchor_point, from_frame, to_frame and celldesigner's plain_name), and Python's number writing (py below, so
// its numbers read as the converter's), shared with cd_edit.js. The rules and their reasons are in cdrender-rules.md
// beside it under the same names (snake_case there); comments here are short.
//   browser: cdrender.render(text, { classes, groups }) -> svg;  cdrender.renderHits(text, opt) -> [svg, hits]
//            cdrender.elements(text, opt).one(id), cdrender.one(text, id, opt) -> { out, halo, lines }: one
//            species, compartment or reaction drawn alone
//   node:    node renderers/converter/cdrender.js map.xml out.svg   (needs @xmldom/xmldom)
(function cdrenderCode(root) {
  'use strict';
  // ---- Python's numbers where JavaScript's differ ----
  var buf = new DataView(new ArrayBuffer(8));
  function exactRound(v, nd) {   // the exact value of the double rounded to nd places, an exact half to even, as text
    var a = Math.abs(v);
    buf.setFloat64(0, a);
    var hi = buf.getUint32(0), lo = buf.getUint32(4), e = (hi >>> 20) & 0x7ff;
    var m = (BigInt(hi & 0xfffff) << 32n) | BigInt(lo), ex;
    if (e === 0) ex = -1074; else { m |= 1n << 52n; ex = e - 1075; }
    var n = m * 10n ** BigInt(nd), d = 1n;
    if (ex >= 0) n <<= BigInt(ex); else d <<= BigInt(-ex);
    var q = n / d, r = n - q * d;
    if (r * 2n > d || (r * 2n === d && (q & 1n))) q += 1n;
    var s = q.toString();
    while (s.length < nd + 1) s = '0' + s;
    s = nd ? s.slice(0, s.length - nd) + '.' + s.slice(s.length - nd) : s;
    return (v < 0 || Object.is(v, -0) ? '-' : '') + s;
  }
  function fixed(v, nd) {   // '%.<nd>f' % v: toFixed is the same except at an exact half
    var q = Math.abs(v) * Math.pow(10, nd), f = q - Math.floor(q);
    if (Math.abs(f - 0.5) < 1e-6 || !isFinite(q)) return exactRound(v, nd);
    var s = v.toFixed(nd);
    return Object.is(v, -0) || (v < 0 && s[0] !== '-') ? '-' + s : s;
  }
  function round(v, nd) {   // round(v, nd) of Python, a float
    var r = Number(fixed(v, nd || 0));
    return r === 0 && (v < 0 || Object.is(v, -0)) ? -0 : r;
  }
  function repr(v) {   // repr(float) of Python: the shortest digits, fixed between 1e-4 and 1e16, else with an exponent; written its own way, held to sbgnml_read's (the master) by tests/py-copies.js, as cdrender loads alone on the sites
    if (v === Infinity) return 'inf';
    if (v === -Infinity) return '-inf';
    if (v !== v) return 'nan';
    if (v === 0) return Object.is(v, -0) ? '-0.0' : '0.0';
    var m = /^(-?)(\d)(?:\.(\d+))?e([+-]\d+)$/.exec(v.toExponential()), sign = m[1], dg = m[2] + (m[3] || ''), ex = +m[4];
    if (ex < -4 || ex >= 16) return sign + dg[0] + (dg.length > 1 ? '.' + dg.slice(1) : '') + 'e' + (ex < 0 ? '-' : '+') + (Math.abs(ex) < 10 ? '0' : '') + Math.abs(ex);
    if (ex >= 0) return sign + (dg.length <= ex + 1 ? dg + '0'.repeat(ex + 1 - dg.length) + '.0' : dg.slice(0, ex + 1) + '.' + dg.slice(ex + 1));
    return sign + '0.' + '0'.repeat(-ex - 1) + dg;
  }
  // math.hypot of CPython 3.12 (vector_norm): the squares exact (fma there, Dekker's split here: the same exact error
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
  function pmod(a, b) { var m = a % b; if (m && ((b < 0) !== (m < 0))) m += b; return m; }   // a % b of Python
  function F(s) {   // float(s)
    if (s === null || s === undefined) throw new Error('TypeError: float() argument must be a string or a real number, not NoneType');
    if (typeof s === 'number') return s;
    var t = String(s).trim();
    if (!/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(t)) {
      if (/^[+-]?(inf|infinity)$/i.test(t)) return t[0] === '-' ? -Infinity : Infinity;
      if (/^[+-]?nan$/i.test(t)) return NaN;
      throw new Error('ValueError: could not convert string to float: ' + s);
    }
    return Number(t);
  }
  function I(s) {   // int(s)
    var t = String(s === null || s === undefined ? '' : s).trim();
    if (!/^[+-]?\d+$/.test(t)) throw new Error('ValueError: invalid literal for int(): ' + s);
    return parseInt(t, 10);
  }
  function escape(s) { return String(s).replace(/&/g, '&amp;').replace(/>/g, '&gt;').replace(/</g, '&lt;'); }
  function attr(s) { return escape(s).replace(/"/g, '&quot;'); }   // a value between double quotes
  var py = { fixed: fixed, round: round, repr: repr, pmod: pmod, F: F, I: I, escape: escape, hypot: hypot };

  // ---- the XML, as the lxml calls of the Python read it ----
  var NS = { cd: 'http://www.sbml.org/2001/ns/celldesigner', s: 'http://www.sbml.org/sbml/level2/version4' };
  function steps(path) { return path.split('/').map(function (p) { var q = p.split(':'); return [NS[q[0]], q[1]]; }); }
  // SBML Level 2 in any of its versions: CellDesigner 4.0 wrote Version 1 (http://www.sbml.org/sbml/level2), later
  // versions Version 4; the elements read here are the same in both
  var SBML2 = /^http:\/\/www\.sbml\.org\/sbml\/level2(\/version\d)?$/;
  function nsIs(u, ns) { return u === ns || (ns === NS.s && SBML2.test(u || '')); }
  function kids(el, ns, name) { var o = []; if (!el) return o; for (var c = el.firstChild; c; c = c.nextSibling) if (c.nodeType === 1 && nsIs(c.namespaceURI, ns) && c.localName === name) o.push(c); return o; }
  // CellDesigner 4.0's layout puts its elements straight in an annotation, with no <celldesigner:extension> around
  // them: such an annotation stands for the extension
  function bare(el) { if (!el || el.localName !== 'annotation') return false; for (var c = el.firstChild; c; c = c.nextSibling) if (c.nodeType === 1 && c.namespaceURI === NS.cd && c.localName !== 'extension') return true; return false; }
  function findall(el, path) {   // el.findall(path) / iterfind
    if (!el) throw new Error("AttributeError: 'NoneType' object has no attribute 'find'");
    var cur = [el];
    steps(path).forEach(function (s) {
      var nx = [];
      cur.forEach(function (c) { var k = kids(c, s[0], s[1]); if (!k.length && s[0] === NS.cd && s[1] === 'extension' && bare(c)) k = [c]; k.forEach(function (x) { nx.push(x); }); });
      cur = nx;
    });
    return cur;
  }
  function find(el, path) { return findall(el, path)[0] || null; }
  function text(el) {   // el.text: the text before its first child element, None when there is none
    if (!el) throw new Error("AttributeError: 'NoneType' object has no attribute 'text'");
    var s = null;
    for (var c = el.firstChild; c; c = c.nextSibling) { if (c.nodeType === 3 || c.nodeType === 4) s = (s || '') + c.nodeValue; else if (c.nodeType === 1) break; }
    return s;
  }
  function findtext(el, path, dflt) { var e = find(el, path); return e ? (text(e) || '') : dflt; }
  function get(el, a, dflt) {
    if (!el) throw new Error("AttributeError: 'NoneType' object has no attribute 'get'");
    return el.hasAttribute(a) ? el.getAttribute(a) : (dflt === undefined ? null : dflt);
  }
  var xml = { NS: NS, find: find, findall: findall, text: text, findtext: findtext, get: get, kids: kids };
  // a reaction's key in the drawing and the editor: its id (its metaid where it has none); where an earlier reaction of the
  // file carries the same, '~2', '~3' ... after it, by the file's order (a file may give two reactions one id, which
  // SBML forbids: VMH's nucleus map). '~' is in no SBML id or XML ID, so a key never meets an id; cd_edit (rxOpen,
  // Text.at) and cd_make (rspan) find the n-th reaction of that id by it, so each is written back to its own element
  var RXKEY = typeof WeakMap === 'function' ? new WeakMap() : null;
  function rxKey(rx) {
    var base = get(rx, 'id') || get(rx, 'metaid'), up = rx.parentNode, m = up && RXKEY ? RXKEY.get(up) : null;
    if (!up || !RXKEY) return base;
    if (!m || !m.has(rx)) {   // every reaction of the list keyed once, in one pass
      m = new Map(); RXKEY.set(up, m);
      var n = {};
      for (var c = up.firstChild; c; c = c.nextSibling) {
        if (c.nodeType !== 1 || c.localName !== 'reaction') continue;
        var b = get(c, 'id') || get(c, 'metaid'), k = Object.prototype.hasOwnProperty.call(n, b) ? ++n[b] : (n[b] = 1);
        m.set(c, k > 1 ? b + '~' + k : b);
      }
    }
    return m.has(rx) ? m.get(rx) : base;
  }

  // ---- the converter's helpers (cd_layout, celldesigner) ----
  var SQUARE = { 2: [0, -1], 3: [0, 1], 4: [-1, -1], 5: [1, -1], 6: [-1, 1], 7: [1, 1] };
  var ANCHOR = { NNE: [.75, 0], ENE: [1, .25], ESE: [1, .75], SSE: [.75, 1], SSW: [.25, 1], WSW: [0, .75], WNW: [0, .25], NNW: [.25, 0],
    N: [.5, 0], NE: [1, 0], E: [1, .5], SE: [1, 1], S: [.5, 1], SW: [0, 1], W: [0, .5], NW: [0, 0] };
  var ANGLE = {};
  ['E', 'ENE', 'NE', 'NNE', 'N', 'NNW', 'NW', 'WNW', 'W', 'WSW', 'SW', 'SSW', 'S', 'SSE', 'SE', 'ESE'].forEach(function (k, i) { ANGLE[k] = 22.5 * i; });
  var DEG = Math.PI / 180.0;   // math.radians: x times pi/180 computed once, as CPython does
  function radians(d) { return d * DEG; }
  function anchorPoint(box, side, circle, hexagon) {
    var x = box[0], y = box[1], w = box[2], h = box[3];
    if (!side) return [x + w / 2, y + h / 2];
    if (circle) { var a = radians(ANGLE[side]); return [x + w / 2 * (1 + Math.cos(a)), y + h / 2 * (1 - Math.sin(a))]; }
    var f = ANCHOR[side];
    if (hexagon) {
      var i = Math.min(h / 2, w / 2), fx = f[0], fy = f[1];
      if (fy === 0 || fy === 1) {
        var u = fx === 0 ? i : fx === .25 ? (w / 2 + i) / 2 : fx === .5 ? w / 2 : fx === .75 ? (w * 1.5 - i) / 2 : w - i;
        return [x + u, y + fy * h];
      }
      var dd = i * (1 - 2 * Math.min(fy, 1 - fy));
      return [x + fx * w + (fx === 0 ? dd : -dd), y + fy * h];
    }
    return [x + f[0] * w, y + f[1] * h];
  }
  function toFrame(a, b, p) {
    var ex = [b[0] - a[0], b[1] - a[1]], ey = [-ex[1], ex[0]], det = ex[0] * ey[1] - ex[1] * ey[0], q = [p[0] - a[0], p[1] - a[1]];
    if (det === 0) throw new Error('ZeroDivisionError: float division by zero');
    return [(q[0] * ey[1] - q[1] * ey[0]) / det, (ex[0] * q[1] - ex[1] * q[0]) / det];
  }
  function fromFrame(a, b, p) {
    var ex = [b[0] - a[0], b[1] - a[1]], ey = [-ex[1], ex[0]];
    return [a[0] + p[0] * ex[0] + p[1] * ey[0], a[1] + p[0] * ex[1] + p[1] * ey[1]];
  }
  var NAME = [[' ', '_space_'], ['-', '_minus_'], ['/', '_slash_'], ['+', '_plus_'], ['α', '_alpha_'], ['β', '_beta_'], ['γ', '_gamma_'],
    ['δ', '_delta_'], ['ε', '_epsilon_'], ['ζ', '_zeta_'], ['η', '_eta_'], ['θ', '_theta_'], ['ι', '_iota_'], ['κ', '_kappa_'], ['λ', '_lambda_'],
    ['μ', '_mu_'], ['ν', '_nu_'], ['ξ', '_xi_'], ['π', '_pi_'], ['ρ', '_rho_'], ['σ', '_sigma_'], ['τ', '_tau_'], ['φ', '_phi_'],
    ['χ', '_chi_'], ['ψ', '_psi_'], ['ω', '_omega_']];
  // CellDesigner's _sub_..._endsub_ and _super_..._endsuper_ as Unicode sub- and superscripts; a run with a character
  // that has none is shown as plain text (cd_make.cdName writes the runs back as the markup)
  var SUB = { chars: '0123456789+-=()aehklmnopstx', marks: '₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₐₑₕₖₗₘₙₒₚₛₜₓ' },
    SUP = { chars: '0123456789+-=()ni', marks: '⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿⁱ' };
  function scripted(t, k) { var o = ''; for (var c of t) { var i = k.chars.indexOf(c); if (i < 0) return t; o += Array.from(k.marks)[i]; } return o; }
  function named(s) { NAME.forEach(function (q) { s = s.split(q[1]).join(q[0]); }); return s; }
  function inner(t) { var w = named('_' + t + '_'); return w.length === 1 ? w : named(t); }   // _sub_beta_endsub_: the code's own underscores are the markup's
  // raw: a run with no sub- or superscript form kept as its markup (a name field, so a name saved again is the file's)
  function plainName(s, raw) {
    var run = function (k) { return function (m, t) { var v = scripted(inner(t), k); return raw && v === inner(t) && t ? m : v; }; };
    s = String(s).replace(/_sub_(.*?)_endsub_/g, run(SUB)).replace(/_super_(.*?)_endsuper_/g, run(SUP));
    return raw ? s.split(/(_(?:sub|super|endsub|endsuper)_)/).map(function (p, i) { return i % 2 ? p : named(p); }).join('') : named(s);
  }

  // ---- cdrender ----
  var FONT = "'Dialog', 'Liberation Sans', Arial, sans-serif";
  var SYMBOL = { phosphorylated: 'P', acetylated: 'Ac', ubiquitinated: 'Ub', methylated: 'Me', hydroxylated: 'OH', glycosylated: 'G',
    myristoylated: 'My', palmytoylated: 'Pa', prenylated: 'Pr', sulfated: 'S', protonated: 'H', "don't care": '*', unknown: '?', empty: '' };
  var GATE = { AND: '&amp;', OR: '|', NOT: '!', UNKNOWN: '?' };
  var ROUND = ['SIMPLE_MOLECULE', 'ION', 'DRUG', 'UNKNOWN', 'DEGRADED'];
  // the kind drawn: the file's own, a protein's type where CellDesigner 4 keeps a receptor, an ion channel or a
  // truncated protein (class PROTEIN with that type), so the drawing and CellDesigner's never differ
  var PROTEIN_TYPES = ['RECEPTOR', 'ION_CHANNEL', 'TRUNCATED'];
  function kindOf(cls, type) { return cls === 'PROTEIN' && PROTEIN_TYPES.indexOf(type) >= 0 ? type : cls; }
  // an ion: a circle of its box's smaller side, in its middle (CellDesigner keeps the box, draws the circle and puts the
  // 16 places on it)
  function ionBox(b) { var s = Math.min(b[2], b[3]); return [b[0] + (b[2] - s) / 2, b[1] + (b[3] - s) / 2, s, s]; }
  // a drug: a capsule, its ends a fifth of the width deep and the box's height, a second outline 4 inside
  function capsule(x, y, w, h, n) {
    n = n || 24; var c = w / 5, o = [];
    for (var i = 0; i <= n; i++) { var a = Math.PI / 2 + Math.PI * i / n; o.push([x + c + c * Math.cos(a), y + h / 2 - h / 2 * Math.sin(a)]); }
    for (var j = 0; j <= n; j++) { var b = -Math.PI / 2 + Math.PI * j / n; o.push([x + w - c + c * Math.cos(b), y + h / 2 - h / 2 * Math.sin(b)]); }
    return o;
  }
  var ROLE = { PROTEIN: 'protein', RECEPTOR: 'protein', ION_CHANNEL: 'protein', TRUNCATED: 'protein', COMPLEX: 'complex', SIMPLE_MOLECULE: 'metabolite',
    ION: 'metabolite', DRUG: 'metabolite', GENE: 'gene', RNA: 'gene', ANTISENSE_RNA: 'gene' };
  var has = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };
  var WIDTHS = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556,
    556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778,
    722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278,
    278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556,
    556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
  function width(s, size) {
    var t = 0;
    for (var ch of s) { var c = ch.codePointAt(0); t += c >= 32 && c < 127 ? WIDTHS[c - 32] : 556; }
    return t * size / 1000;
  }
  function ink(c) { return !c || /^#0{3}(0{3})?$/.test(c) ? '#000' : c; }   // a line's colour for its head, square and gate; black as '#000'
  function colour(c, dflt) { return c && /^[0-9a-fA-F]{8}$/.test(c) ? ['#' + c.slice(2), parseInt(c.slice(0, 2), 16) / 255] : [dflt || '#000000', 1.0]; }   // anything but eight hex digits as none: a file's text never reaches an attribute
  function fmt(v) { return fixed(v, 2).replace(/0+$/, '').replace(/\.$/, ''); }
  function pts(p) { return p.map(function (q) { return fmt(q[0]) + ',' + fmt(q[1]); }).join(' '); }
  function editPoints(s) { return (s || '').split(/\s+/).filter(function (q) { return q; }).map(function (q) { return q.split(',').map(F); }); }
  function unit(dx, dy) { var L = hypot(dx, dy) || 1; return [dx / L, dy / L]; }
  function counts(rx) {   // a reactant's or product's stoichiometry other than 1 (SBGN's cardinality), by r: or p: and its alias (counts in cdrender-rules.md)
    var out = {};
    [['s:listOfReactants', 'r'], ['s:listOfProducts', 'p']].forEach(function (lk) {
      findall(rx, lk[0] + '/s:speciesReference').forEach(function (sr) {
        var v = get(sr, 'stoichiometry'), a = findtext(sr, 's:annotation/cd:extension/cd:alias', null), n = v === null ? NaN : Number(v);
        if (v === null || String(v).trim() === '' || !isFinite(n) || a === null || !(n > 0) || n === 1) return;
        out[lk[1] + ':' + a] = String(n);   // as the converter's count_text writes it (2.50: 2.5)
      });
    });
    return out;
  }
  function ellipse(x, y, w, h, n) {
    n = n || Math.max(48, Math.ceil(Math.PI * Math.max(w, h) / 6)); var o = [];   // steps of 3 at most along a large one: its chords within 0.1 of the curve
    for (var i = 0; i < n; i++) o.push([x + w / 2 * (1 + Math.cos(2 * Math.PI * i / n)), y + h / 2 * (1 + Math.sin(2 * Math.PI * i / n))]);
    return o;
  }
  function octagon(x, y, w, h, c) { return [[x + c, y], [x + w - c, y], [x + w, y + c], [x + w, y + h - c], [x + w - c, y + h], [x + c, y + h], [x, y + h - c], [x, y + c]]; }
  function hexagon(x, y, w, h) { var c = h / 2; return [[x + c, y], [x + w - c, y], [x + w, y + h / 2], [x + w - c, y + h], [x + c, y + h], [x, y + h / 2]]; }
  function parallelogram(x, y, w, h, s) { return [[x + s, y], [x + w, y], [x + w - s, y + h], [x, y + h]]; }
  function rounded(x, y, w, h, r) {   // a box with corners of radius r as drawn, each corner in 12 steps
    r = Math.min(r, w / 2, h / 2); var o = [], k = 12;
    [[x + w - r, y + r, -Math.PI / 2], [x + w - r, y + h - r, 0], [x + r, y + h - r, Math.PI / 2], [x + r, y + r, Math.PI]].forEach(function (c) {
      for (var i = 0; i <= k; i++) { var a = c[2] + Math.PI / 2 * i / k; o.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]); }
    });
    return o;
  }
  function truncated(x, y, w, h) {   // TRUNCATED as drawn (shape): the left corners rounded 5, the right end cut with its notch
    var left = rounded(x, y, w, h, 5).filter(function (q) { return q[0] < x + w / 2; });   // the bottom-left corner, then the top-left
    return [[x + w, y], [x + w, y + h * 0.6], [x + w - 8, y + h * 0.4], [x + w - 8, y + h]].concat(left);
  }
  // the outline lines are cut at; drawn: the corners as drawn (a protein's radius 5), for the visual end; without it the
  // plain box, which the reaction's square is placed from (CellDesigner's own ends, unchanged)
  function outline(cls, b, drawn) {
    var x = b[0], y = b[1], w = b[2], h = b[3];
    if (drawn && (cls === 'PROTEIN' || cls === 'ION_CHANNEL')) return rounded(x, y, w, h, 5);
    if (drawn && cls === 'TRUNCATED') return truncated(x, y, w, h);
    if (cls === 'DEGRADED') return ellipse(x + w / 8, y + h / 8, w * 3 / 4, h * 3 / 4);
    if (cls === 'ION') { var q = ionBox(b); return ellipse(q[0], q[1], q[2], q[3]); }
    if (cls === 'DRUG') return capsule(x, y, w, h);
    if (ROUND.indexOf(cls) >= 0) return ellipse(x, y, w, h);
    if (cls === 'COMPLEX') return octagon(x, y, w, h, 5);
    if (cls === 'PHENOTYPE') return hexagon(x, y, w, h);
    if (cls === 'RNA') return parallelogram(x, y, w, h, h);
    if (cls === 'ANTISENSE_RNA') return [[x, y], [x + w - h, y], [x + w, y + h], [x + h, y + h]];   // RNA's mirror: the top from the left corner, the slant h
    if (cls === 'RECEPTOR') return [[x, y], [x + w / 2, y + h / 5], [x + w, y], [x + w, y + h * 4 / 5], [x + w / 2, y + h], [x, y + h * 4 / 5]];
    return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  }
  function enter(shapes, Q, P) {   // enter in cdrender-rules.md: the first state variable or unit of information on the way in
    var dx = P[0] - Q[0], dy = P[1] - Q[1], best = null;
    shapes.forEach(function (s) {
      var t;
      if (s[0] === 'e') {
        var ux = (Q[0] - s[1]) / s[3], uy = (Q[1] - s[2]) / s[4], vx = dx / s[3], vy = dy / s[4];
        var a = vx * vx + vy * vy, b = ux * vx + uy * vy, c = ux * ux + uy * uy - 1;
        if (a === 0 || c <= 0 || b * b - a * c < 0) return;
        t = (-b - Math.sqrt(b * b - a * c)) / a;
      } else {
        var lo = 0.0, hi = 1.0;
        [[Q[0], dx, s[1], s[1] + s[3]], [Q[1], dy, s[2], s[2] + s[4]]].forEach(function (z) {
          var q = z[0], d = z[1], mn = z[2], mx = z[3];
          if (d === 0) { if (q < mn || q > mx) { lo = 1.0; hi = 0.0; } return; }
          var t1 = (mn - q) / d, t2 = (mx - q) / d;
          lo = Math.max(lo, Math.min(t1, t2)); hi = Math.min(hi, Math.max(t1, t2));
        });
        if (lo > hi || lo <= 0) return;
        t = lo;
      }
      if (t > 0 && t <= 1 && (best === null || t < best)) best = t;
    });
    return best === null ? P : [Q[0] + best * dx, Q[1] + best * dy];
  }
  function leave(poly, P, Q) {
    var best = null;
    for (var i = 0; i < poly.length; i++) {
      var A = poly[i], B = poly[(i + 1) % poly.length], dx = Q[0] - P[0], dy = Q[1] - P[1], ex = B[0] - A[0], ey = B[1] - A[1], d = dx * ey - dy * ex;
      if (Math.abs(d) < 1e-9) continue;
      var t = ((A[0] - P[0]) * ey - (A[1] - P[1]) * ex) / d, u = ((A[0] - P[0]) * dy - (A[1] - P[1]) * dx) / d;
      if (t >= 0 && t <= 1 && u >= 0 && u <= 1 && (best === null || t > best)) best = t;
    }
    return best === null ? P : [P[0] + best * (Q[0] - P[0]), P[1] + best * (Q[1] - P[1])];
  }
  function rrect(x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    var v = [x + r, y, x + w - r, r, r, x + w, y + r, y + h - r, r, r, x + w - r, y + h, x + r, r, r, x, y + h - r, y + r, r, r, x + r, y].map(fmt);
    return 'M' + v[0] + ' ' + v[1] + ' H' + v[2] + ' A' + v[3] + ' ' + v[4] + ' 0 0 1 ' + v[5] + ' ' + v[6] + ' V' + v[7] + ' A' + v[8] + ' ' + v[9] + ' 0 0 1 ' + v[10] + ' ' + v[11] +
      ' H' + v[12] + ' A' + v[13] + ' ' + v[14] + ' 0 0 1 ' + v[15] + ' ' + v[16] + ' V' + v[17] + ' A' + v[18] + ' ' + v[19] + ' 0 0 1 ' + v[20] + ' ' + v[21] + ' Z';
  }
  function onBorder(b, a) {
    var x = b[0], y = b[1], w = b[2], h = b[3], q = Math.PI / 4, fx, fy;
    a = pmod(a + q, 2 * Math.PI) - q;
    if (a < q) { fx = 0.5; fy = -0.5 * a / q; }
    else if (a < 3 * q) { fx = 0.5 * (Math.PI / 2 - a) / q; fy = -0.5; }
    else if (a < 5 * q) { fx = -0.5; fy = -0.5 * (Math.PI - a) / q; }
    else { fx = 0.5 * (a - 3 * Math.PI / 2) / q; fy = 0.5; }
    return [x + w / 2 + fx * w, y + h / 2 + fy * h];
  }
  function isdigit(s) { return /^[0-9]+$/.test(s); }

  // a CellDesigner text parsed: its notes' XHTML <title> elements renamed first, the text's length kept (<_itle>).
  // Chromium updates the document's title at every XHTML title it inserts, a walk of the document each time, so a map
  // with a note on every species took a minute a parse (Recon2: 9,363 notes, 71 s, 1.7 s renamed). No reader reads a
  // note's title, and the document is only read (the writers write the text, never the document)
  function parse(src, DP) {
    var t = src.indexOf('http://www.w3.org/1999/xhtml') >= 0 ? src.replace(/<(\/?)((?:x?html:)?)title(?=[\s\/>])/g, '<$1$2_itle') : src;
    return new (DP || root.DOMParser)().parseFromString(t, 'application/xml');
  }

  function Drawing(src, opt) {
    opt = opt || {};
    this.CLASSES = !!opt.classes; this.GROUPS = !!opt.groups; this.log = opt.log || function () {};
    var doc = typeof src === 'string' ? parse(src, opt.DOMParser) : src;
    var r = doc.documentElement, self = this;
    var model = find(r, 's:model'), ext = find(model, 's:annotation/cd:extension'), md = find(ext, 'cd:modelDisplay');
    this.W = F(get(md, 'sizeX')); this.H = F(get(md, 'sizeY'));
    this.out = []; this.halo = []; this.lines = [];
    var species = new Map();
    findall(model, 's:listOfSpecies/s:species').forEach(function (s) { species.set(get(s, 'id'), [get(s, 'name'), find(s, 's:annotation/cd:extension/cd:speciesIdentity'), s]); });
    findall(ext, 'cd:listOfIncludedSpecies/cd:species').forEach(function (s) { species.set(get(s, 'id'), [get(s, 'name'), find(s, 'cd:annotation/cd:speciesIdentity'), s]); });
    this.extra = new Map();   // extras(): per alias, what does not depend on its box
    this.residues = new Map();
    var ptype = {};   // a protein's own type (CellDesigner keeps a receptor as class PROTEIN with type RECEPTOR here)
    findall(ext, 'cd:listOfProteins/cd:protein').forEach(function (p) {
      ptype[get(p, 'id')] = get(p, 'type');
      findall(p, 'cd:listOfModificationResidues/cd:modificationResidue').forEach(function (m) {
        self.residues.set(get(p, 'id') + '\u0001' + get(m, 'id'), [F(get(m, 'angle', 0)), get(m, 'name'), get(p, 'id'), get(m, 'id')]);
      });
    });
    this.cnames = {};
    findall(model, 's:listOfCompartments/s:compartment').forEach(function (c) { self.cnames[get(c, 'id')] = get(c, 'name') || get(c, 'id'); });
    // compartments and species drawn as pictures (MINERVA's glyphs: 'Glyph: glyphs/x.png' in their notes): opt.glyph
    // gives the picture's address for that path, or nothing; with no opt.glyph everything is drawn as lines
    this.pic = opt.glyph ? function (s) { var m = /Glyph:[ \t]*([^\r\n<]+?\.(?:png|svg))[ \t\r]*(?:\n|<|$)/i.exec(s || ''); return m ? opt.glyph(m[1]) || null : null; } : function () { return null; };
    this.glyph = {}; this.spGlyph = {};
    this.zIdx = {};   // a compartment's 'Z-Index:' in its notes, as MINERVA orders compartments by it
    findall(model, 's:listOfCompartments/s:compartment').forEach(function (c) {
      var n = find(c, 's:notes'), href = n && self.pic(n.textContent), z = n && /Z-Index:[ \t]*(-?\d+)/i.exec(n.textContent);
      if (href) self.glyph[get(c, 'id')] = href;
      if (z) self.zIdx[get(c, 'id')] = +z[1];
    });
    findall(model, 's:listOfSpecies/s:species').forEach(function (s) { var n = find(s, 's:notes'), href = n && self.pic(n.textContent); if (href) self.spGlyph[get(s, 'id')] = href; });
    this.alias = new Map();
    findall(ext, 'cd:listOfComplexSpeciesAliases/cd:complexSpeciesAlias').concat(findall(ext, 'cd:listOfSpeciesAliases/cd:speciesAlias')).forEach(function (a) {
      if (!species.has(get(a, 'species'))) throw new Error('KeyError: ' + get(a, 'species'));
      var sp = species.get(get(a, 'species')), b = find(a, 'cd:bounds');
      var cls = text(find(sp[1], 'cd:class')), pr = cls === 'PROTEIN' ? find(sp[1], 'cd:proteinReference') : null, as = kindOf(cls, pr ? ptype[text(pr)] : null);
      // [0] the kind drawn (kindOf), [5] the file's class, [6] the kind whose 16 places a line's end takes (the same)
      self.alias.set(get(a, 'id'), [as, ['x', 'y', 'w', 'h'].map(function (k) { return F(get(b, k)); }), a, sp[0], sp[1], cls, as]);
    });
    this.ext = ext; this.model = model; this.under = []; this.over = [];
    this.hitReactions = new Map(); this.cur = null;
  }
  var D = Drawing.prototype;
  D.al = function (i) { if (!this.alias.has(i)) throw new Error('KeyError: ' + i); return this.alias.get(i); };
  // a compartment's two lines and the band between them, its colour at a quarter (a light colour's lines in black): the
  // map's drawing and the editor's sign dragged from the palette, so a compartment keeps its look on the drop
  function compartmentShape(x, y, w, h, t, ow, iw, fill, oval) {
    var rgb = [1, 3, 5].map(function (k) { return parseInt(fill.slice(k, k + 2), 16); }), ink = Math.min.apply(null, rgb) > 230 ? '#000' : fill;
    if (oval) return ['<ellipse cx="' + fmt(x + w / 2) + '" cy="' + fmt(y + h / 2) + '" rx="' + fmt(w / 2 - t / 2) + '" ry="' + fmt(h / 2 - t / 2) + '" fill="none" stroke="' + fill + '" stroke-opacity="0.25" stroke-width="' + fmt(t) + '"/>',
      '<ellipse cx="' + fmt(x + w / 2) + '" cy="' + fmt(y + h / 2) + '" rx="' + fmt(w / 2) + '" ry="' + fmt(h / 2) + '" fill="none" stroke="' + ink + '" stroke-width="' + fmt(ow) + '"/>',
      '<ellipse cx="' + fmt(x + w / 2) + '" cy="' + fmt(y + h / 2) + '" rx="' + fmt(w / 2 - t) + '" ry="' + fmt(h / 2 - t) + '" fill="none" stroke="' + ink + '" stroke-width="' + fmt(iw) + '"/>'].join('\n');
    var ri = Math.max(20 - t, 0);   // inner corners concentric with the outer ones
    return ['<path d="' + rrect(x, y, w, h, 20) + ' ' + rrect(x + t, y + t, w - 2 * t, h - 2 * t, ri) + '" fill="' + fill + '" fill-opacity="0.25" fill-rule="evenodd"/>',
      '<rect x="' + fmt(x) + '" y="' + fmt(y) + '" width="' + fmt(w) + '" height="' + fmt(h) + '" rx="20" fill="none" stroke="' + ink + '" stroke-width="' + fmt(ow) + '"/>',
      '<rect x="' + fmt(x + t) + '" y="' + fmt(y + t) + '" width="' + fmt(w - 2 * t) + '" height="' + fmt(h - 2 * t) + '" rx="' + fmt(ri) + '" fill="none" stroke="' + ink + '" stroke-width="' + fmt(iw) + '"/>'].join('\n');
  }
  D.compartments = function () {
    var self = this, cs = findall(this.ext, 'cd:listOfCompartmentAliases/cd:compartmentAlias');
    var key = function (a) { var b = find(a, 'cd:bounds'); return b ? -F(get(b, 'w')) * F(get(b, 'h')) : 0; };   // a close-up compartment (SQUARE_CLOSEUP_*) has a point, no bounds
    cs = cs.map(function (a) { return [a, key(a)]; }).sort(function (p, q) { return p[1] - q[1]; }).map(function (p) { return p[0]; });
    // the larger under the smaller, except among those with a Z-Index: they keep the places the area gave them, taken in
    // the order of their Z-Index (the lower under), so a compartment with none stays where it was
    var zOf = function (a) { return self.zIdx[get(a, 'compartment')]; }, withZ = cs.filter(function (a) { return zOf(a) != null; });
    if (withZ.length > 1) {
      var byZ = withZ.slice().sort(function (p, q) { return zOf(p) - zOf(q) || withZ.indexOf(p) - withZ.indexOf(q); }), k = 0;
      cs = cs.map(function (a) { return zOf(a) != null ? byZ[k++] : a; });
    }
    cs.forEach(function (a) {
      if (!find(a, 'cd:bounds')) return;
      if (self.GROUPS) self.out.push('<g data-n="' + attr(get(a, 'id')) + '">');
      self.compartment(a);
      if (self.GROUPS) self.out.push('</g>');
    });
  };
  // one compartment, at its bounds or at box (the editor's live drawing of one growing during a drag: its name moved
  // with its corner, as cd_edit's place() moves the namePoint)
  D.compartment = function (a, box) {
    var self = this, b = find(a, 'cd:bounds'), x0 = F(get(b, 'x')), y0 = F(get(b, 'y'));
    var x = box ? box[0] : x0, y = box ? box[1] : y0, w = box ? box[2] : F(get(b, 'w')), h = box ? box[3] : F(get(b, 'h'));
    var dl = find(a, 'cd:doubleLine');
    var t = dl ? F(get(dl, 'thickness', 12)) : 12, ow = dl ? F(get(dl, 'outerWidth', 2)) : 2, iw = dl ? F(get(dl, 'innerWidth', 1)) : 1;
    var pic = has(self.glyph, get(a, 'compartment')) ? self.glyph[get(a, 'compartment')] : null;
    self.out.push(pic ? image(pic, x, y, w, h)
      : compartmentShape(x, y, w, h, t, ow, iw, colour(get(find(a, 'cd:paint'), 'color'))[0], text(find(a, 'cd:class')) === 'OVAL'));
    var np = find(a, 'cd:namePoint'), nm = has(self.cnames, get(a, 'compartment')) ? self.cnames[get(a, 'compartment')] : '';
    // a name at the top middle of its bounds stays at the top middle of a live box (cd_edit's place() keeps it so)
    // a name at one of the nine places stays there in a live box; one at the top middle by an older rule stays centred
    var b0 = [x0, y0, F(get(b, 'w')), F(get(b, 'h'))], oval = text(find(a, 'cd:class')) === 'OVAL', pl = np && box && namePlaceOf(b0, nm, t, [F(get(np, 'x')), F(get(np, 'y'))], oval, true), at = pl && namePoint(box, nm, t, pl, oval);
    var nx = at ? at[0] : np && box && Math.abs(F(get(np, 'x')) - nameLeft(b0, nm)) < 1 ? nameLeft(box, nm) : np && F(get(np, 'x')) + (x - x0);
    var ny = at ? at[1] : np && F(get(np, 'y')) + (y - y0);
    if (np) self.nameLines(nm).forEach(function (line, k) {
      self.text(line, nx, ny + 15.5 + 14 * k, 12, 'start');
    });
  };
  function image(href, x, y, w, h, extra) {
    return '<image href="' + escape(href).replace(/"/g, '&quot;') + '" x="' + fmt(x) + '" y="' + fmt(y) + '" width="' + fmt(w) + '" height="' + fmt(h) + '" preserveAspectRatio="none"' + (extra || '') + '/>';
  }
  D.text = function (s, x, y, size, anchor, family, extra) {
    if (size === undefined) size = 12;
    this.out.push('<text x="' + fmt(x) + '" y="' + fmt(y) + '" font-family="' + (family || FONT) + '" font-size="' + fmt(size) + '" text-anchor="' + (anchor || 'middle') + '"' + (extra || '') + '>' + escape(s) + '</text>');
  };
  // the left of a compartment's name (its namePoint x, where the text starts) that puts it at the top middle of box: its
  // widest line centred (the name drawn at 12, as D.compartment draws it)
  function nameLeft(box, name) {
    var w = Math.max.apply(null, plainName(name || '').split('_br_').join('\n').split('\n').map(function (l) { return width(l, 12); }));
    return box[0] + box[2] / 2 - w / 2;
  }
  // a compartment's name at one of nine places in box (NAME_PLACES: top left, top, top right, left, centre, right,
  // bottom left, bottom, bottom right), as CellDesigner 4.4 leaves a name dragged to an edge: its box (the widest line,
  // 23 high and 14 more a line) the membrane's thickness + 5 from a side and + 0.5 from the top and bottom (17 and 12.5
  // at its default 12), centred otherwise; on an oval a corner's box has its outer corner on the inner ellipse, at 45
  // degrees from the centre. The namePoint is the box's top left, to 0.1 (CellDesigner writes halves)
  var NAME_PLACES = ['tl', 't', 'tr', 'l', 'c', 'r', 'bl', 'b', 'br'];
  function namePoint(box, name, th, p, oval) {
    var ls = plainName(name || '').split('_br_').join('\n').split('\n'), w = Math.max.apply(null, ls.map(function (l) { return width(l, 12); })), h = 23 + 14 * (ls.length - 1);
    var c = p.slice(-1), r = p.charAt(0), x, y;
    if (oval && p.length === 2) {
      var cx = box[0] + box[2] / 2, cy = box[1] + box[3] / 2, a = Math.max(box[2] / 2 - th, 0) / Math.SQRT2, e = Math.max(box[3] / 2 - th, 0) / Math.SQRT2;
      x = c === 'l' ? cx - a : cx + a - w; y = r === 't' ? cy - e : cy + e - h;
    } else {
      x = c === 'l' ? box[0] + th + 5 : c === 'r' ? box[0] + box[2] - th - 5 - w : box[0] + box[2] / 2 - w / 2;
      y = r === 't' ? box[1] + th + 0.5 : r === 'b' ? box[1] + box[3] - th - 0.5 - h : box[1] + box[3] / 2 - h / 2;
    }
    return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
  }
  // which of the nine places a namePoint is at (within 1 on each axis), else null; one: null also where two or more
  // places meet there (a box too short or narrow to tell them apart), so a move or resize keeps the name as it is
  function namePlaceOf(box, name, th, np, oval, one) {
    var hit = NAME_PLACES.filter(function (p) { var q = namePoint(box, name, th, p, oval); return Math.abs(q[0] - np[0]) < 1 && Math.abs(q[1] - np[1]) < 1; });
    return hit.length && !(one && hit.length > 1) ? hit[0] : null;
  }
  D.nameLines = function (name) { return plainName(name || '').split('_br_').join('\n').split('\n'); };
  // complexes before species, each complex followed at once by its members (complexes among them first), all in file
  // order: an element added later (a paste, appended to its list) is drawn over what was there, members of other
  // complexes included; no overlapping pair of the maps on file changes place against the order by depth
  D.species = function () {
    var self = this, kids = new Map(), top = [], order = [];
    Array.from(this.alias.keys()).forEach(function (i) {
      var p = get(self.alias.get(i)[2], 'complexSpeciesAlias');
      if (p && self.alias.has(p)) { if (!kids.has(p)) kids.set(p, []); kids.get(p).push(i); } else top.push(i);
    });
    var cxFirst = function (l) { return l.filter(function (i) { return self.alias.get(i)[0] === 'COMPLEX'; }).concat(l.filter(function (i) { return self.alias.get(i)[0] !== 'COMPLEX'; })); };
    var put = function (i) { order.push(i); if (kids.has(i)) cxFirst(kids.get(i)).forEach(put); };
    cxFirst(top).forEach(put);
    order.forEach(function (i) {
      if (self.GROUPS) self.out.push('<g data-n="' + attr(i) + '"' + self.kindMark(i) + '>');
      self.node(i);
      if (self.GROUPS) self.out.push('</g>');
    });
  };
  // CellDesigner's own kind, one SBGN draws as another (a receptor, an ion, an RNA), on the editor's group of the
  // species as its code (data-k), read by the list's click data (own.js clickOf) for the heading
  var OWN_KIND = ['RECEPTOR', 'ION_CHANNEL', 'TRUNCATED', 'ION', 'DRUG', 'RNA', 'ANTISENSE_RNA'];
  D.kindMark = function (i) { var A = this.alias.get(i); return A && OWN_KIND.indexOf(A[0]) >= 0 ? ' data-k="' + A[0] + '"' : ''; };
  D.node = function (i) {
    var A = this.alias.get(i), cls = A[0], x = A[1][0], y = A[1][1], w = A[1][2], h = A[1][3], a = A[2], name = A[3], si = A[4], self = this;
    this.role_ = ROLE[A[5]] ? A[5] : cls;   // a fill's role by the file's class (a drug drawn as unknown stays a metabolite)
    var pic = has(this.spGlyph, get(a, 'species')) ? this.spGlyph[get(a, 'species')] : null;
    if (pic) { this.out.push(image(pic, x, y, w, h)); return; }   // a species drawn as its picture: no shape, marks or name (MINERVA's way)
    var hd = find(si, 'cd:state/cd:homodimer'), n = hd ? I(text(hd)) : 1;
    var paint = find(a, 'cd:usualView/cd:paint'), c = colour(paint ? get(paint, 'color') : 'ffffffff', '#ffffff'), fill = c[0], alpha = c[1];   // a paint that is no colour: white, as none
    var hyp = find(si, 'cd:hypothetical');
    var dash = hyp && text(hyp) === 'true' ? ' stroke-dasharray="5,3"' : '';
    var sl = find(a, 'cd:usualView/cd:singleLine');
    if (sl && get(sl, 'width') && F(get(sl, 'width')) !== 1) dash += ' stroke-width="' + fmt(F(get(sl, 'width'))) + '"';
    var act = find(a, 'cd:activity');
    this.open_ = cls === 'ION_CHANNEL' && !!act && text(act) === 'active';
    if (act && text(act) === 'active' && !this.open_) this.shape(cls, [x - 4, y - 4, w + 8, h + 8], 'none', 1.0, ' stroke-dasharray="4,2"');
    var s = 6 * (n - 1), fw = w - s, fh = h - s;
    for (var k = n - 1; k >= 0; k--) {
      this.shape(cls, [x + 6 * k, y + 6 * k, fw, fh], fill, alpha, dash);
      this.states(cls, [x + 6 * k, y + 6 * k, fw, fh], a, si, k === 0);
    }
    var fe = find(a, 'cd:font'), z = fe && get(fe, 'size') ? F(get(fe, 'size')) : 12.0;
    if (cls !== 'COMPLEX') {
      var lines = cls !== 'DEGRADED' ? this.nameLines(name) : [];
      var cy = y + fh / 2 - z * 7 / 12 * (lines.length - 1), mid = cls === 'ION_CHANNEL' ? x + (fw - 20) / 2 : x + fw / 2;
      lines.forEach(function (line, k2) { self.text(line, mid, cy + z / 3 + z * 7 / 6 * k2, z, 'middle', null, self.CLASSES ? ' class="t-' + (ROLE[self.role_ || cls] || 'white') + '"' : ''); });
    } else this.text(this.nameLines(name).join(' '), x + fw / 2, y + fh - 7, z, 'middle', null, this.CLASSES ? ' class="t-complex"' : '');
  };
  D.shape = function (cls, b, fill, alpha, dash) {
    var x = b[0], y = b[1], w = b[2], h = b[3], self = this;
    var style = 'fill="' + fill + '"' + (alpha < 1 ? ' fill-opacity="' + fmt(alpha) + '"' : '') + ' stroke="' + (cls === 'UNKNOWN' ? 'none' : '#000') + '"' + dash;
    if (this.CLASSES && fill !== 'none') style += ' class="c-' + (ROLE[this.role_ || cls] || 'white') + '"';
    if (cls === 'ION_CHANNEL' && fill !== 'none') {
      var gap = this.open_ ? 6 : 0;
      [[x, w - 20 - gap], [x + w - 20, 20]].forEach(function (q) { self.out.push('<rect x="' + fmt(q[0]) + '" y="' + fmt(y) + '" width="' + fmt(q[1]) + '" height="' + fmt(h) + '" rx="5" ' + style + '/>'); });
    } else if (cls === 'PROTEIN' || cls === 'ION_CHANNEL') this.out.push('<rect x="' + fmt(x) + '" y="' + fmt(y) + '" width="' + fmt(w) + '" height="' + fmt(h) + '" rx="' + (fill === 'none' ? '9' : '5') + '" ' + style + '/>');
    else if (cls === 'TRUNCATED') {
      var v = [x + 5, y, x + w, y + h * 0.6, x + w - 8, y + h * 0.4, y + h, x + 5, x, y + h - 5, y + 5, x + 5, y].map(fmt);
      this.out.push('<path d="M' + v[0] + ' ' + v[1] + ' H' + v[2] + ' V' + v[3] + ' L' + v[4] + ' ' + v[5] + ' V' + v[6] + ' H' + v[7] + ' A5 5 0 0 1 ' + v[8] + ' ' + v[9] + ' V' + v[10] + ' A5 5 0 0 1 ' + v[11] + ' ' + v[12] + ' Z" ' + style + '/>');
    } else if (cls === 'GENE') this.out.push('<rect x="' + fmt(x) + '" y="' + fmt(y) + '" width="' + fmt(w) + '" height="' + fmt(h) + '" ' + style + '/>');
    else if (cls === 'DEGRADED') {
      var cx = x + w / 2, cy = y + h / 2;
      this.out.push('<circle cx="' + fmt(cx) + '" cy="' + fmt(cy) + '" r="' + fmt(w * 3 / 8) + '" ' + style + '/>');
      this.out.push('<line x1="' + fmt(cx + w / 5) + '" y1="' + fmt(cy - h / 2) + '" x2="' + fmt(cx - w / 5) + '" y2="' + fmt(cy + h / 2) + '" stroke="#000"' + ((dash.match(/ stroke-width="[^"]*"/) || [''])[0]) + '/>');   // the slash at the circle's width
    } else if (cls === 'ION') { var q = ionBox(b); this.out.push('<circle cx="' + fmt(q[0] + q[2] / 2) + '" cy="' + fmt(q[1] + q[3] / 2) + '" r="' + fmt(q[2] / 2) + '" ' + style + '/>'); }
    else if (cls === 'DRUG') {   // its outer capsule, then the inner one 4 inside, unfilled
      var cw = w / 5, ci = Math.max(cw - 4, 0), A2 = function (rx, ry) { return 'A' + fmt(rx) + ' ' + fmt(ry) + ' 0 0 1 '; };
      this.out.push('<path d="M' + fmt(x + cw) + ' ' + fmt(y) + ' H' + fmt(x + w - cw) + ' ' + A2(cw, h / 2) + fmt(x + w - cw) + ' ' + fmt(y + h) + ' H' + fmt(x + cw) + ' ' + A2(cw, h / 2) + fmt(x + cw) + ' ' + fmt(y) + ' Z" ' + style + '/>');
      if (fill !== 'none' && h > 8 && w > 8) this.out.push('<path d="M' + fmt(x + cw) + ' ' + fmt(y + 4) + ' H' + fmt(x + w - cw) + ' ' + A2(ci, h / 2 - 4) + fmt(x + w - cw) + ' ' + fmt(y + h - 4) + ' H' + fmt(x + cw) + ' ' + A2(ci, h / 2 - 4) + fmt(x + cw) + ' ' + fmt(y + 4) + ' Z" fill="none" stroke="#000"' + dash + '/>');
    } else if (ROUND.indexOf(cls) >= 0) this.out.push('<ellipse cx="' + fmt(x + w / 2) + '" cy="' + fmt(y + h / 2) + '" rx="' + fmt(w / 2) + '" ry="' + fmt(h / 2) + '" ' + style + '/>');
    else this.out.push('<polygon points="' + pts(outline(cls, b)) + '" ' + style + '/>');
  };
  D.states = function (cls, b, a, si, front) {
    if (front === undefined) front = true;
    var x = b[0], y = b[1], w = b[2], h = b[3], self = this;
    var pref = find(si, 'cd:proteinReference'), mods = new Map();
    findall(si, 'cd:state/cd:listOfModifications/cd:modification').forEach(function (m) { mods.set(get(m, 'residue'), m); });
    var pid = pref ? text(pref) : null;
    // a residue's name inside the shape, as CellDesigner 4.4 draws it (its PDF of residues all round four proteins): at
    // the same angle on the outline 9 in, 2 more in from a side the circle sits on, its middle level with that point;
    // left-aligned left of the middle, right-aligned right of it, centred in the middle
    var siteName = function (site, ang) {
      if (!site || !front) return;
      var e = 1e-6, o = onBorder(b, ang), fx = w ? (o[0] - x) / w - 0.5 : 0, fy = h ? (o[1] - y) / h - 0.5 : 0;
      var p = onBorder([x + 9, y + 9, Math.max(w - 18, 0), Math.max(h - 18, 0)], ang);
      var tx = p[0] + (fx <= -0.5 + e ? 2 : fx >= 0.5 - e ? -2 : 0), ty = p[1] + (fy <= -0.5 + e ? 2 : fy >= 0.5 - e ? -2 : 0);
      self.text(site, tx, ty + 3.5, 10, fx < -e ? 'start' : fx > e ? 'end' : 'middle', undefined, ' class="residue-name"');   // the class: a residue's name told apart from the species' name by a reader of the drawing (tools/truth/minerva_truth.js E5)
    };
    this.residues.forEach(function (r) {
      if (r[2] === pid && !mods.has(r[3])) {
        var p = onBorder(b, r[0]);
        self.out.push('<circle cx="' + fmt(p[0]) + '" cy="' + fmt(p[1]) + '" r="8" fill="#fff" stroke="#000"/>');
        siteName(r[1], r[0]);
      }
    });
    mods.forEach(function (m) {
      var r = self.residues.get(pid + '\u0001' + get(m, 'residue')) || [0.0, null], p = onBorder(b, r[0]);
      siteName(r[1], r[0]);
      self.out.push('<circle cx="' + fmt(p[0]) + '" cy="' + fmt(p[1]) + '" r="8" fill="#fff" stroke="#000"/>');
      var sym = has(SYMBOL, get(m, 'state')) ? SYMBOL[get(m, 'state')] : get(m, 'state');
      if (sym) self.text(sym, p[0], p[1] + 3.5, 9, 'middle', 'sans-serif');
    });
    findall(si, 'cd:state/cd:listOfStructuralStates/cd:structuralState').forEach(function (st) {
      var sa = find(a, 'cd:structuralState'), ang = sa ? F(get(sa, 'angle')) : -Math.PI / 2, p = onBorder(b, ang), label = get(st, 'structuralState');
      self.out.push('<ellipse cx="' + fmt(p[0]) + '" cy="' + fmt(p[1]) + '" rx="' + Math.trunc(width(label, 10) / 2 + 12) + '" ry="8" fill="#fff" stroke="#000"/>');
      self.text(label, p[0], p[1] + 3, 9);  // drawn at 9 (CellDesigner 4.4 PDF); the ellipse is sized from the text width at 10
    });
    var info = find(a, 'cd:info');
    if (front && info && get(info, 'state') === 'open') {
      var label = get(info, 'prefix') !== 'free input' ? ' ' + get(info, 'prefix') + ':' + get(info, 'label') + ' ' : ' ' + get(info, 'label') + ' ';
      if (Array.from(label).length > 11) label = Array.from(label).slice(0, 8).join('') + '... ';
      var ux = x + w / 2 - 35, uy = y - 8;
      this.out.push('<rect x="' + fmt(ux) + '" y="' + fmt(uy) + '" width="70" height="16" fill="#fff" stroke="#000"/>');
      this.text(label.trim(), x + w / 2, uy + 12, 12);  // centred in its box, as CellDesigner (AsthmaMap mast cell PDF)
    }
  };
  D.centre = function (i) { var b = this.box(i); return [b[0] + b[2] / 2, b[1] + b[3] / 2]; };
  D.box = function (i) { return this.al(i)[1]; };
  D.front = function (i) {
    var A = this.al(i), b = A[1], si = A[4], hd = si ? find(si, 'cd:state/cd:homodimer') : null, t = hd ? text(hd) : null;
    return frontBox(b, t && isdigit(t) ? I(t) : 1);
  };
  function frontBox(b, n) { var s = 6 * (n - 1); return [b[0], b[1], b[2] - s, b[3] - s]; }   // a multimer of n drawn as its copies: the front one
  D.end = function (e, i) {
    var b = e ? find(e, 'cd:linkAnchor') : null, bx = this.box(i), x = bx[0], y = bx[1], w = bx[2], h = bx[3];
    var side = b ? get(b, 'position') : null;
    if (!side || !has(ANCHOR, side)) return [[x + w / 2, y + h / 2], false];
    return [this.at(i, side), true];
  };
  D.at = function (i, side) { return anchorAt(this.al(i)[6], this.front(i), side); };   // anchor side's point on alias i (at in cdrender-rules.md)
  // the kind whose 16 places a species' lines take: the kind drawn (kindOf; a receptor's on its own outline, where
  // CellDesigner and MINERVA put them, so the edit points, kept in the frame of the two ports, land where the file means)
  function portClass(cls, type) { return kindOf(cls, type); }
  function anchorAt(cls, f, side) {   // anchor side's point on a species of class cls drawn in box f (the editor's landing places too)
    var x = f[0], y = f[1], w = f[2], h = f[3];
    if (cls === 'RNA') {
      var fx = ANCHOR[side][0], fy = ANCHOR[side][1];
      if (fy === 0 || fy === 1) return [x + (fy === 0 ? h : 0) + fx * (w - h), y + fy * h];
      return [fx === 0 ? x + h * (1 - fy) : x + w - h * fy, y + fy * h];
    }
    if (cls === 'ANTISENSE_RNA') {   // RNA's places mirrored: the top edge from x to x+w-h, the bottom from x+h to x+w
      var ax = ANCHOR[side][0], ay = ANCHOR[side][1];
      if (ay === 0 || ay === 1) return [x + (ay === 1 ? h : 0) + ax * (w - h), y + ay * h];
      return [ax === 0 ? x + h * ay : x + w - h + h * ay, y + ay * h];
    }
    if (cls === 'COMPLEX' && /^(NE|SE|SW|NW)$/.test(side)) {   // a corner on the middle of its cut (the cut 5)
      var cx = ANCHOR[side][0], cy = ANCHOR[side][1];
      return [x + cx * w + (cx === 0 ? 2.5 : -2.5), y + cy * h + (cy === 0 ? 2.5 : -2.5)];
    }
    if (cls === 'RECEPTOR') {   // on its outline (outline above): the top dips to h/5 at the middle, the sides end at 4h/5, the bottom's point at h
      var rx = ANCHOR[side][0], ry = ANCHOR[side][1], dip = h / 5 * (1 - Math.abs(2 * rx - 1));
      return [x + rx * w, y + (ry === 0 ? dip : ry === 1 ? h * 4 / 5 + dip : ry * h * 4 / 5)];
    }
    if (cls === 'DEGRADED') { x += w / 8; y += h / 8; w *= 3 / 4; h *= 3 / 4; }  // on its drawn circle, 3/4 of the box (AsthmaMap mast cell PDF: no gap)
    if (cls === 'ION') { var q = ionBox(f); x = q[0]; y = q[1]; w = q[2]; h = q[3]; }   // on its circle (an ion of 50 by 25 saved in CellDesigner)
    return anchorPoint([x, y, w, h], side, ROUND.indexOf(cls) >= 0, cls === 'PHENOTYPE');
  }
  D.clip = function (i, P, anchored, Q, shapeOnly) {   // the visual end (clip in cdrender-rules.md)
    if (!anchored) P = leave(outline(this.al(i)[0], this.box(i), !shapeOnly), P, Q);
    return shapeOnly ? P : enter(this.extras(i), Q, this.whole(i, P, Q, anchored));
  };
  function onEdge(p, poly) {
    for (var i = 0; i < poly.length; i++) {
      var A = poly[i], B = poly[(i + 1) % poly.length], ex = B[0] - A[0], ey = B[1] - A[1], L = ex * ex + ey * ey;
      var t = L ? Math.max(0, Math.min(1, ((p[0] - A[0]) * ex + (p[1] - A[1]) * ey) / L)) : 0;
      if (Math.hypot(A[0] + t * ex - p[0], A[1] + t * ey - p[1]) < 1e-6) return true;
    }
    return false;
  }
  function within(p, poly) {
    var c = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var a = poly[i], b = poly[j];
      if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  }
  // corner_end in cdrender-rules.md: an end off the drawn shape but in its box (a box corner by a rounded corner, an
  // anchor at one) carried on along the line's own way to where it meets the outline; elsewhere as it is
  function cornerEnd(poly, P, Q, b) {
    if (P[0] < b[0] - 0.5 || P[1] < b[1] - 0.5 || P[0] > b[0] + b[2] + 0.5 || P[1] > b[1] + b[3] + 0.5) return P;
    if (onEdge(P, poly) || within(P, poly)) return P;
    var dx = P[0] - Q[0], dy = P[1] - Q[1], L = Math.hypot(dx, dy);
    if (!L) return P;
    var reach = b[2] + b[3] + 12, far = [P[0] + dx / L * reach, P[1] + dy / L * reach], q = leave(poly, far, P);
    return q !== far && Math.hypot(q[0] - P[0], q[1] - P[1]) <= Math.min(b[2], b[3]) / 2 ? q : P;
  }
  D.whole = function (i, P, Q, anchored) {   // a multimer's visual end on the outline of all its copies (whole in cdrender-rules.md)
    var A = this.al(i), b = A[1], f = this.front(i), s = b[2] - f[2], n = Math.round(s / 6) + 1;
    if (anchored || n < 2) P = cornerEnd(outline(A[0], f, true), P, Q, f);
    if (n < 2) return P;
    var C = anchored ? P : this.centre(i), best = P, d = Infinity;
    for (var k = 0; k < n; k++) {
      var c = leave(outline(A[0], [f[0] + 6 * k, f[1] + 6 * k, f[2], f[3]], true), C, Q), e = Math.hypot(c[0] - Q[0], c[1] - Q[1]);
      if (c !== C && e < d) { best = c; d = e; }
    }
    return best;
  };
  D.ends = function (line, ra, pa, ancA, ancB) {   // ends in cdrender-rules.md
    var L = line.length, A = line[0], B = line[L - 1], A1 = line[1], B1 = line[L - 2];
    line[0] = enter(this.extras(ra), A1, this.whole(ra, A, A1, ancA));
    line[L - 1] = enter(this.extras(pa), B1, this.whole(pa, B, B1, ancB));
  };
  D.extras = function (i) {   // extras in cdrender-rules.md
    var A = this.al(i), x = A[1][0], y = A[1][1], w = A[1][2], h = A[1][3], self = this;
    if (!this.extra.has(i)) {
      var a = A[2], si = A[4], hd = find(si, 'cd:state/cd:homodimer'), pref = find(si, 'cd:proteinReference'), pid = pref ? text(pref) : null;
      var mods = findall(si, 'cd:state/cd:listOfModifications/cd:modification').map(function (m) { return get(m, 'residue'); });
      var angs = [];
      this.residues.forEach(function (r) { if (r[2] === pid && mods.indexOf(r[3]) < 0) angs.push(r[0]); });
      mods.forEach(function (r) { var q = self.residues.get(pid + '\u0001' + r); angs.push(q ? q[0] : 0.0); });
      var rxs = findall(si, 'cd:state/cd:listOfStructuralStates/cd:structuralState').map(function (st) { return Math.trunc(width(get(st, 'structuralState'), 10) / 2 + 12); });
      var sa = find(a, 'cd:structuralState'), info = find(a, 'cd:info');
      this.extra.set(i, [hd ? I(text(hd)) : 1, angs, rxs, sa ? F(get(sa, 'angle')) : -Math.PI / 2, !!info && get(info, 'state') === 'open']);
    }
    var E = this.extra.get(i), n = E[0], s6 = 6 * (n - 1), out = [];
    for (var k = n - 1; k >= 0; k--) {
      var b = [x + 6 * k, y + 6 * k, w - s6, h - s6];
      E[1].forEach(function (ang) { var p = onBorder(b, ang); out.push(['e', p[0], p[1], 8, 8]); });
      E[2].forEach(function (rx) { var p = onBorder(b, E[3]); out.push(['e', p[0], p[1], rx, 8]); });
      if (k === 0 && E[4]) out.push(['r', b[0] + b[2] / 2 - 35, b[1] - 8, 70, 16]);
    }
    return out;
  };
  D.open = function (e) { if (this.GROUPS) { this.lines.push('<g data-e="' + attr(e) + '">'); this.halo.push('<g data-e="' + attr(e) + '">'); } };
  D.close = function () { if (this.GROUPS) { this.lines.push('</g>'); this.halo.push('</g>'); } };
  D.path = function (p, col, wd, dash) {
    col = col || '#000'; if (wd === undefined) wd = 1.0;
    if (this.cur) this.hit(this.cur).lines.push(p.map(function (q) { return [round(q[0], 1), round(q[1], 1)]; }));
    this.lines.push('<polyline points="' + pts(p) + '" fill="none" stroke="' + col + '" stroke-width="' + fmt(wd) + '"' + (dash ? ' stroke-dasharray="' + (typeof dash === 'string' ? dash : '6,4') + '"' : '') + '/>');
  };
  D.hit = function (id) { if (!this.hitReactions.has(id)) this.hitReactions.set(id, { lines: [], at: null }); return this.hitReactions.get(id); };
  D.head = function (kind, T, u, col) {   // in its line's colour, as CellDesigner's PDF export draws it
    col = ink(col);
    var n = [-u[1], u[0]], at = function (a, c) { return [T[0] - a * u[0] + c * n[0], T[1] - a * u[1] + c * n[1]]; }, L = this.lines;
    var line = function (p, q) { return '<line x1="' + fmt(p[0]) + '" y1="' + fmt(p[1]) + '" x2="' + fmt(q[0]) + '" y2="' + fmt(q[1]) + '" stroke="' + col + '"/>'; };
    if (kind === 'production') { L.push('<polygon points="' + pts([T, at(15, 5), at(15, -5)]) + '" fill="' + col + '"/>'); return at(14, 0); }
    if (kind === 'stimulation') { L.push('<polygon points="' + pts([T, at(8, 4), at(8, -4)]) + '" fill="#fff" stroke="' + col + '"/>'); return at(8, 0); }
    if (kind === 'stimulation-reduced') {   // SBGN's open triangle, as yrender's white_delta
      L.push('<polygon points="' + pts([T, at(16, 6), at(16, -6)]) + '" fill="#fff" stroke="' + col + '"/>');
      return at(16, 0);
    }
    if (kind === 'trigger') {
      L.push('<polygon points="' + pts([T, at(15, 5), at(15, -5)]) + '" fill="#fff" stroke="' + col + '"/>');
      L.push(line(at(20, 4.5), at(20, -4.5)));
      return at(15, 0);
    }
    if (kind === 'catalysis') { var c = at(6, 0); L.push('<circle cx="' + fmt(c[0]) + '" cy="' + fmt(c[1]) + '" r="3" fill="#fff" stroke="' + col + '"/>'); return at(9, 0); }   // 2 px of white before the outline (CellDesigner's 4.5 leaves 0.5 px, 1 px is not enough), as yrender
    if (kind === 'inhibition') { L.push(line(at(4, 6), at(4, -6))); return at(4, 0); }   // 3 px of white before the outline, as yrender (2 px merged with the outline zoomed out)
    if (kind === 'modulation') { L.push('<polygon points="' + pts([T, at(5, 4), at(10, 0), at(5, -4)]) + '" fill="#fff" stroke="' + col + '"/>'); return at(10, 0); }
    return T;
  };
  D.reactions = function () {
    var self = this;
    findall(this.model, 's:listOfReactions/s:reaction').forEach(function (rx) {
      self.cur = rxKey(rx);
      try { self.reaction(rx); }
      catch (e) { self.log(self.cur + ': ' + e.message); }
    });
  };
  var REDUCED_HEAD = { PHYSICAL_STIMULATION: 'stimulation-reduced', REDUCED_PHYSICAL_STIMULATION: 'stimulation-reduced', NEGATIVE_INFLUENCE: 'inhibition',
    REDUCED_MODULATION: 'modulation', REDUCED_TRIGGER: 'trigger', POSITIVE_INFLUENCE: 'stimulation-reduced', CATALYSIS: 'catalysis', INHIBITION: 'inhibition' };
  D.count = function (t, line) {   // a cardinality (the converter's layout.count_box): a box beside the middle of the participant's line, light grey (count in cdrender-rules.md)
    var lens = [], tot = 0, k = 0, i;
    for (i = 0; i + 1 < line.length; i++) { var ax = line[i + 1][0] - line[i][0], ay = line[i + 1][1] - line[i][1]; lens.push(Math.sqrt(ax * ax + ay * ay)); }
    for (i = 0; i < lens.length; i++) tot += lens[i];
    var half = tot / 2;
    while (k < lens.length - 1 && half > lens[k]) { half -= lens[k]; k++; }
    var L = lens[k] || 1, ux = lens[k] ? (line[k + 1][0] - line[k][0]) / L : 1, uy = lens[k] ? (line[k + 1][1] - line[k][1]) / L : 0, nx = -uy, ny = ux;
    if (Math.abs(ny) < 0.2 ? nx < 0 : ny > 0) { nx = -nx; ny = -ny; }
    var w = 5 * t.length + 6, h = 11, b = 1 + Math.abs(nx) * w / 2 + Math.abs(ny) * h / 2;
    var cx = line[k][0] + ux * half + nx * b, cy = line[k][1] + uy * half + ny * b;
    this.lines.push('<rect x="' + fmt(cx - w / 2) + '" y="' + fmt(cy - h / 2) + '" width="' + fmt(w) + '" height="' + fmt(h) + '" fill="#fff" stroke="#9aa0a6" stroke-width="0.8"/>' +
      '<text x="' + fmt(cx) + '" y="' + fmt(cy + 3.2) + '" font-family="' + FONT + '" font-size="9" fill="#9aa0a6" text-anchor="middle">' + escape(t) + '</text>');
  };
  D.reaction = function (rx) {
    var x = find(rx, 's:annotation/cd:extension'), typ = text(find(x, 'cd:reactionType'));
    var br = findall(x, 'cd:baseReactants/cd:baseReactant'), bp = findall(x, 'cd:baseProducts/cd:baseProduct');
    var ln = find(x, 'cd:line'), col = colour(ln ? get(ln, 'color') : null)[0], wd = ln ? F(get(ln, 'width', 1)) : 1.0;
    var ep = find(x, 'cd:editPoints'), q = editPoints(ep ? text(ep) || '' : '');
    if (typ === 'BOOLEAN_LOGIC_GATE' && bp.length === 1) return this.gateReaction(x, bp[0], col, wd);
    var sz = [br.length, bp.length].sort();
    var branched = ['HETERODIMER_ASSOCIATION', 'DISSOCIATION', 'TRUNCATION'].indexOf(typ) >= 0 && sz[0] === 1 && sz[1] === 2;
    if (!branched && (br.length !== 1 || bp.length !== 1)) throw new Error(br.length + ' base reactants and ' + bp.length + ' base products, not drawn');
    if (branched) return this.branched(rx, x, typ, br, bp, ep, q, col, wd);
    var ra = get(br[0], 'alias'), pa = get(bp[0], 'alias');
    var EA = this.end(br[0], ra), A = EA[0], ancA = EA[1], EB = this.end(bp[0], pa), B = EB[0], ancB = EB[1];
    if (typ === 'BOOLEAN_LOGIC_GATE') throw new Error('a logic gate between entities, not drawn');
    var line = [A].concat(q.map(function (p) { return fromFrame(A, B, p); }), [B]), L = line.length;
    line[0] = this.clip(ra, A, ancA, line[1], true);   // the shape alone: the square's place (ends below)
    line[L - 1] = this.clip(pa, B, ancB, line[L - 2], true);
    var reduced = ['STATE_TRANSITION', 'KNOWN_TRANSITION_OMITTED', 'UNKNOWN_TRANSITION', 'TRANSPORT', 'TRANSCRIPTION', 'TRANSLATION',
      'HETERODIMER_ASSOCIATION', 'DISSOCIATION', 'TRUNCATION'].indexOf(typ) < 0;
    var dash = reduced && typ.indexOf('UNKNOWN') === 0;
    dash = { TRANSCRIPTION: '10,4,2,4,2,4', TRANSLATION: '10,3,2,3' }[typ] || dash;
    var u;
    if (reduced) {
      this.ends(line, ra, pa, ancA, ancB);
      var kind = REDUCED_HEAD[typ.split('UNKNOWN_').join('')] || 'production';
      u = unit(line[L - 1][0] - line[L - 2][0], line[L - 1][1] - line[L - 2][1]);
      this.open(this.cur + '|a');
      var stop = this.head(kind, line[L - 1], u, col);
      this.path(line.slice(0, -1).concat([stop]), col, wd, dash);
      this.close();
      return;
    }
    var cs = find(x, 'cd:connectScheme'), k = cs ? I(get(cs, 'rectangleIndex', 0)) : 0;
    k = Math.min(k, L - 2);
    var P = line[k], Q = line[k + 1], sq = [(P[0] + Q[0]) / 2, (P[1] + Q[1]) / 2], fl = unit(Q[0] - P[0], Q[1] - P[1]);
    this.ends(line, ra, pa, ancA, ancB);
    var reversible = get(rx, 'reversible') !== 'false', nums = counts(rx);
    u = unit(line[L - 1][0] - line[L - 2][0], line[L - 1][1] - line[L - 2][1]);
    if (this.GROUPS) {
      this.open(this.cur + '|a');
      var half = line.slice(0, k + 1).concat([sq]);
      if (reversible) half[0] = this.head('production', line[0], unit(line[0][0] - line[1][0], line[0][1] - line[1][1]), col);
      this.path(half, col, wd, dash);
      if (nums.hasOwnProperty('r:' + ra)) this.count(nums['r:' + ra], line.slice(0, k + 1).concat([sq]));
      this.close();
      this.open(this.cur + '|b');
      half = [sq].concat(line.slice(k + 1));
      half[half.length - 1] = this.head('production', line[L - 1], u, col);
      this.path(half, col, wd, dash);
      if (nums.hasOwnProperty('p:' + pa)) this.count(nums['p:' + pa], line.slice(k + 1).reverse().concat([sq]));
      this.close();
      this.linksAndModifiers(x, P, Q, sq, fl, col, wd, dash, typ, nums);
      return;
    }
    var main = line.slice();
    main[L - 1] = this.head('production', line[L - 1], u, col);
    if (reversible) main[0] = this.head('production', line[0], unit(line[0][0] - line[1][0], line[0][1] - line[1][1]), col);
    this.path(main, col, wd, dash);
    if (nums.hasOwnProperty('r:' + ra)) this.count(nums['r:' + ra], line.slice(0, k + 1).concat([sq]));
    if (nums.hasOwnProperty('p:' + pa)) this.count(nums['p:' + pa], line.slice(k + 1).reverse().concat([sq]));
    this.linksAndModifiers(x, P, Q, sq, fl, col, wd, dash, typ, nums);
  };
  D.branched = function (rx, x, typ, br, bp, ep, q, col, wd) {
    var self = this, ends = br.concat(bp);
    var C = ends.map(function (e) { return self.centre(get(e, 'alias')); });
    var ab = q.length ? q[q.length - 1] : [0.5, 0.5], a = ab[0], b = ab[1];
    var J = [C[0][0] + a * (C[1][0] - C[0][0]) + b * (C[2][0] - C[0][0]), C[0][1] + a * (C[1][1] - C[0][1]) + b * (C[2][1] - C[0][1])];
    var n = [0, 1, 2].map(function (k) { return ep ? I(get(ep, 'num' + k, 0)) : 0; });
    var armPts = [q.slice(0, n[0]), q.slice(n[0], n[0] + n[1]), q.slice(n[0] + n[1], n[0] + n[1] + n[2])];
    var assoc = typ === 'HETERODIMER_ASSOCIATION', reversible = get(rx, 'reversible') !== 'false', arms = [];
    ends.forEach(function (e, k) {
      var Ea = self.end(e, get(e, 'alias')), E = Ea[0], anc = Ea[1], inward = assoc ? k < 2 : k === 0;
      var out = [J].concat(armPts[k].map(function (p) { return fromFrame(J, E, p); }), [E]);
      var seq = inward ? out.slice().reverse() : out;
      if (inward) seq[0] = self.clip(get(e, 'alias'), E, anc, seq[1], true);   // the shape alone: the square's place, the visual end below
      else seq[seq.length - 1] = self.clip(get(e, 'alias'), E, anc, seq[seq.length - 2], true);
      arms.push([seq, inward, get(e, 'alias'), anc]);
    });
    // the square midway on segment tShapeIndex of the single arm, its segments counted from the point the three arms
    // meet (as CellDesigner's PDF and MINERVA place it), so a dissociation's from the far end of its run
    var seq = assoc ? arms[2][0] : arms[0][0];
    var k = Math.min(ep ? I(get(ep, 'tShapeIndex', 0)) : 0, seq.length - 2);
    if (!assoc) k = seq.length - 2 - k;
    var P = seq[k], Q = seq[k + 1], sq = [(P[0] + Q[0]) / 2, (P[1] + Q[1]) / 2], fl = unit(Q[0] - P[0], Q[1] - P[1]);
    arms.forEach(function (arm) {   // the visual ends, once the square is placed
      var s = arm[0], L = s.length;
      if (arm[1]) s[0] = enter(self.extras(arm[2]), s[1], self.whole(arm[2], s[0], s[1], arm[3]));
      else s[L - 1] = enter(self.extras(arm[2]), s[L - 2], self.whole(arm[2], s[L - 1], s[L - 2], arm[3]));
    });
    arms.forEach(function (arm) {
      var p = arm[0].slice(), inward = arm[1], headHere = !inward || reversible;
      if (inward && headHere) p[0] = self.head('production', p[0], unit(p[0][0] - p[1][0], p[0][1] - p[1][1]), col);
      if (!inward) { var L = p.length; p[L - 1] = self.head('production', p[L - 1], unit(p[L - 1][0] - p[L - 2][0], p[L - 1][1] - p[L - 2][1]), col); }
      self.path(p, col, wd, false);
    });
    if (assoc) this.lines.push('<circle cx="' + fmt(J[0]) + '" cy="' + fmt(J[1]) + '" r="3.5" fill="' + ink(col) + '"/>');
    else [5.5, 3].forEach(function (r) { self.lines.push('<circle cx="' + fmt(J[0]) + '" cy="' + fmt(J[1]) + '" r="' + fmt(r) + '" fill="#fff" stroke="' + ink(col) + '"/>'); });
    this.branchedNow = true;   // its added links drawn straight, Curve or not, as the converter reads them (no main piece of the curve's rule)
    try { this.linksAndModifiers(x, P, Q, sq, fl, col, wd, false, typ); } finally { this.branchedNow = false; }
  };
  var GATE_HEAD = { CATALYSIS: 'catalysis', INHIBITION: 'inhibition', TRIGGER: 'trigger', MODULATION: 'modulation', PHYSICAL_STIMULATION: 'stimulation' };
  D.gateReaction = function (x, prod, col, wd) {
    var self = this, gm = findall(x, 'cd:listOfGateMember/cd:GateMember');
    var top = gm.filter(function (g) { return (get(g, 'type') || '').indexOf('BOOLEAN_LOGIC_GATE') === 0; });
    if (!top.length) throw new Error('a logic gate without its gate, not drawn');
    var gp = editPoints(get(top[0], 'editPoints')), G = gp[gp.length - 1], gbend = gp.slice(0, -1);
    if (!G) throw new Error('IndexError: list index out of range');
    gm.forEach(function (g, j) {
      if (top.indexOf(g) >= 0 || !self.alias.has(get(g, 'aliases'))) return;
      var i = get(g, 'aliases'), Mm = self.end(find(g, 'cd:linkTarget'), i), M = Mm[0];
      var seq = [M].concat(editPoints(get(g, 'editPoints')).map(function (p) { return fromFrame(M, G, p); }), [G]);
      seq[0] = self.clip(i, M, Mm[1], seq[1]);
      var L = seq.length, u = unit(seq[L - 1][0] - seq[L - 2][0], seq[L - 1][1] - seq[L - 2][1]);
      seq[L - 1] = [G[0] - 6.5 * u[0], G[1] - 6.5 * u[1]];
      self.open(self.cur + '|i' + j);
      self.path(seq, col, wd, false, true, false);
      self.close();
    });
    var pa = get(prod, 'alias'), Bb = this.end(prod, pa), B = Bb[0];
    var seq = [G].concat(gbend.map(function (p) { return fromFrame(G, B, p); }), [B]), L = seq.length;
    seq[L - 1] = B = this.clip(pa, B, Bb[1], seq[L - 2]);
    var u = unit(B[0] - seq[L - 2][0], B[1] - seq[L - 2][1]);
    this.open(this.cur + '|a');   // before the head, so the head is in its line's group (greyed and selected with it)
    var ot = get(top[0], 'modificationType'), o0 = String(ot).replace(/^UNKNOWN_/, ''), stop = this.head(GATE_HEAD[ot] || REDUCED_HEAD[o0] || 'stimulation', B, u, col);   // a dashed output's head as its plain type's
    var u0 = unit(seq[1][0] - G[0], seq[1][1] - G[1]);
    this.path([[G[0] + 6 * u0[0], G[1] + 6 * u0[1]]].concat(seq.slice(1, -1), [stop]), col, wd, false, false, true);
    this.close();
    this.hit(this.cur).at = [round(G[0], 1), round(G[1], 1)];
    this.lines.push(this.gate(G, get(top[0], 'type'), this.cur + '|g', col));
  };
  // a gate: a circle with its sign; in the editor's drawing (GROUPS) a group of its own, its node's id ('<reaction>|g'
  // between entities, '<reaction>|g<n>' for the reaction's modification n), as cd_edit's GraphML has it
  D.gate = function (G, t, id, col) {
    col = ink(col);
    var g = '<circle cx="' + fmt(G[0]) + '" cy="' + fmt(G[1]) + '" r="6" fill="#fff" stroke="' + col + '"/>' + (this.GROUPS ? '' : '\n') +
      '<text x="' + fmt(G[0]) + '" y="' + fmt(G[1] + 4) + '" font-family="sans-serif" font-size="11" text-anchor="middle"' + (col !== '#000' ? ' fill="' + col + '"' : '') + '>' + (GATE[t.slice(t.lastIndexOf('_') + 1)] || '?') + '</text>';
    return this.GROUPS ? '<g data-n="' + attr(id) + '">' + g + '</g>' : g;
  };
  var HEADS = { CATALYSIS: 'catalysis', UNKNOWN_CATALYSIS: 'catalysis', INHIBITION: 'inhibition', UNKNOWN_INHIBITION: 'inhibition',
    PHYSICAL_STIMULATION: 'stimulation', TRIGGER: 'trigger', MODULATION: 'modulation', TRANSCRIPTIONAL_ACTIVATION: 'stimulation',
    TRANSCRIPTIONAL_INHIBITION: 'inhibition', TRANSLATIONAL_ACTIVATION: 'stimulation', TRANSLATIONAL_INHIBITION: 'inhibition',
    POSITIVE_INFLUENCE: 'stimulation', UNKNOWN_POSITIVE_INFLUENCE: 'stimulation', NEGATIVE_INFLUENCE: 'inhibition', UNKNOWN_NEGATIVE_INFLUENCE: 'inhibition' };   // influences as modifiers (CellDesigner 4.4's transcriptional and translational ones) in SBGN's signs, as reduced notation
  function target(m, sq, fl) {
    var tli = (get(m, 'targetLineIndex') || '-1,2').split(',')[1], k = I(tli), spot = has(SQUARE, k) ? SQUARE[k] : SQUARE[3];
    return [sq[0] + 5 * (spot[0] * fl[0] - spot[1] * fl[1]), sq[1] + 5 * (spot[0] * fl[1] + spot[1] * fl[0])];
  }
  // an added reactant's or product's line of type Curve with no bend points of its own, as CellDesigner draws it (its
  // PDF export): straight from the entity to M, the middle of its centre and C, then a cubic Bezier from M to the join J
  // with control points M and C, C the start of the main line's piece that holds the process (for a product, its end,
  // the line then read from the product, so its controls C and J). Returned from M to J, flattened.
  function curveIn(X, C, J, out) {
    var M = [(X[0] + C[0]) / 2, (X[1] + C[1]) / 2], n = Math.max(4, Math.min(32, Math.round((Math.hypot(C[0] - M[0], C[1] - M[1]) + Math.hypot(J[0] - C[0], J[1] - C[1])) / 4))), pts = [];
    for (var j = 0; j <= n; j++) {
      var t = j / n, b0 = (1 - t) * (1 - t) * (1 - t), b1 = 3 * (1 - t) * (1 - t) * t, b2 = 3 * (1 - t) * t * t, b3 = t * t * t;
      var a = out ? b0 : b0 + b1, c = out ? b1 : b2, d = out ? b2 + b3 : b3;
      pts.push([a * M[0] + c * C[0] + d * J[0], a * M[1] + c * C[1] + d * J[1]]);
    }
    return pts;
  }
  D.linksAndModifiers = function (x, P, Q, sq, fl, col, wd, dash, typ, nums) {
    var self = this;
    var joins = [0.375, 0.625].map(function (t) { return [P[0] + t * (Q[0] - P[0]), P[1] + t * (Q[1] - P[1])]; });
    [['cd:listOfReactantLinks/cd:reactantLink', true], ['cd:listOfProductLinks/cd:productLink', false]].forEach(function (tg) {
      var into = tg[1];
      findall(x, tg[0]).forEach(function (l, n) {
        var i = get(l, 'alias');
        if (!self.alias.has(i)) return;
        self.open(self.cur + '|' + (into ? 'r' : 'p') + n);
        var Oo = self.end(l, i), O = Oo[0], J = joins[into ? 0 : 1];
        var bends = editPoints(get(l, 'editPoints') || findtext(l, 'cd:editPoints', '')).map(function (p) { return into ? fromFrame(O, J, p) : fromFrame(J, O, p); });
        var lc = find(l, 'cd:line'), seq = [O].concat(into ? bends : bends.slice().reverse(), [J]);
        if (!bends.length && !self.branchedNow && lc && get(lc, 'type') === 'Curve') seq = [O].concat(curveIn(self.centre(i), into ? P : Q, J, !into));
        seq[0] = self.clip(i, O, Oo[1], seq[1]);
        var lcol = lc ? colour(get(lc, 'color'))[0] : col, lwd = lc ? F(get(lc, 'width', wd)) : wd;   // an added reactant or product in its own colour and width, as CellDesigner keeps one for each
        var nk = (into ? 'r:' : 'p:') + i;
        if (into) {
          self.path(seq, lcol, lwd, dash, true, false);
          if (nums && nums.hasOwnProperty(nk)) self.count(nums[nk], seq);
        } else {
          seq = seq.reverse();
          var L = seq.length, w_ = unit(seq[L - 1][0] - seq[L - 2][0], seq[L - 1][1] - seq[L - 2][1]);
          var stop = self.head('production', seq[L - 1], w_, lcol);
          self.path(seq.slice(0, -1).concat([stop]), lcol, lwd, dash, false, true);
          if (nums && nums.hasOwnProperty(nk)) self.count(nums[nk], seq.slice().reverse());
        }
        self.close();
      });
    });
    var gateInputs = new Set(), mods = findall(x, 'cd:listOfModification/cd:modification');
    mods.forEach(function (m) {
      if ((get(m, 'type') || '').indexOf('BOOLEAN_LOGIC_GATE') === 0) get(m, 'aliases').split(',').forEach(function (a) { gateInputs.add(a + '\u0001' + get(m, 'modificationType')); });
    });
    var squares = [];
    mods.forEach(function (m, n) {
      var t = get(m, 'type'), a = get(m, 'aliases'), T = target(m, sq, fl), seq, u, stop;
      if (t.indexOf('BOOLEAN_LOGIC_GATE') === 0) {
        var gp = editPoints(get(m, 'editPoints')), G = gp[gp.length - 1], gbend = gp.slice(0, -1), gl = find(m, 'cd:line'), gcol = gl ? colour(get(gl, 'color'))[0] : col;   // the gate, its inputs and its head in the gate's line colour

        if (!G) throw new Error('IndexError: list index out of range');
        a.split(',').forEach(function (i) {
          if (!self.alias.has(i)) return;
          var k = mods.findIndex(function (o) { return get(o, 'aliases') === i && get(o, 'type') === get(m, 'modificationType'); }), own = k >= 0 ? mods[k] : null;
          var Cc = self.end(own ? find(own, 'cd:linkTarget') : null, i), c = Cc[0];
          var s2 = [c].concat((own ? editPoints(get(own, 'editPoints')) : []).map(function (p) { return fromFrame(c, G, p); }), [G]);
          s2[0] = self.clip(i, c, Cc[1], s2[1]);
          var L2 = s2.length, u2 = unit(G[0] - s2[L2 - 2][0], G[1] - s2[L2 - 2][1]);
          s2[L2 - 1] = [G[0] - 6.5 * u2[0], G[1] - 6.5 * u2[1]];
          if (own) self.open(self.cur + '|m' + k);   // as cd_edit's edge from the input to the gate
          self.path(s2, gcol, wd, false, true, false);
          if (own) self.close();
        });
        seq = [G].concat(gbend.map(function (p) { return fromFrame(G, T, p); }), [T]);
        u = unit(seq[seq.length - 1][0] - seq[seq.length - 2][0], seq[seq.length - 1][1] - seq[seq.length - 2][1]);
        self.open(self.cur + '|m' + n);   // before the head, so the head is in its line's group (greyed and selected with it)
        stop = self.head(HEADS[get(m, 'modificationType')] || 'stimulation', T, u, gcol);
        self.path(seq.slice(0, -1).concat([stop]), gcol, wd, false, false, false);
        self.close();
        squares.push(self.gate(G, t, self.cur + '|g' + n, gcol));
        return;
      }
      if (gateInputs.has(a + '\u0001' + t) || !self.alias.has(a)) return;
      var Mm = self.end(find(m, 'cd:linkTarget'), a), M = Mm[0];
      self.open(self.cur + '|m' + n);
      seq = [M].concat(editPoints(get(m, 'editPoints')).map(function (p) { return fromFrame(M, T, p); }), [T]);
      seq[0] = self.clip(a, M, Mm[1], seq[1]);
      u = unit(seq[seq.length - 1][0] - seq[seq.length - 2][0], seq[seq.length - 1][1] - seq[seq.length - 2][1]);
      var mc = find(m, 'cd:line'), mcol = mc ? colour(get(mc, 'color'))[0] : col;
      stop = self.head(HEADS[t] || 'stimulation', T, u, mcol);
      self.path(seq.slice(0, -1).concat([stop]), mcol, mc ? F(get(mc, 'width', wd)) : wd, t.indexOf('UNKNOWN') === 0, true, false);
      self.close();
    });
    var ang = Math.atan2(fl[1], fl[0]) * 180 / Math.PI;
    var glyph = '<rect x="-5" y="-5" width="10" height="10" fill="#fff" stroke="' + ink(col) + '" transform="translate(' + fmt(sq[0]) + ',' + fmt(sq[1]) + ') rotate(' + fmt(ang) + ')"/>';
    var mark = { UNKNOWN_TRANSITION: '?', KNOWN_TRANSITION_OMITTED: '//' }[typ];
    if (mark) glyph += '<text x="' + fmt(sq[0]) + '" y="' + fmt(sq[1] + 3) + '" font-family="\'Times New Roman\', serif" font-weight="bold" font-size="10" text-anchor="middle"' + (ink(col) !== '#000' ? ' fill="' + col + '"' : '') + '>' + mark + '</text>';
    this.lines.push(this.GROUPS ? '<g data-n="' + attr(this.cur) + '|proc">' + glyph + '</g>' : glyph);
    if (this.cur) { this.hit(this.cur).at = [round(sq[0], 1), round(sq[1], 1)]; this.hit(this.cur).ang = round(ang, 1); }
    squares.forEach(function (s) { self.lines.push(s); });
  };
  // MINERVA's lines in a layer text's notes, not drawn (cd_make reads the words with it too)
  var FT_KEY = /^[ \t]*(?:BackgroundColor|BorderColor|Z-Index|Glyph|SemanticZoomLevelTransparency)[ \t]*[:=]/i;
  function freeWords(notes) {   // a layer text's lines to draw (cd_make ftLines: blank lines at either end left out)
    var ls = String(notes || '').replace(/\r\n?/g, '\n').split('\n').filter(function (l) { return !FT_KEY.test(l); });
    while (ls.length && !ls[0].trim()) ls.shift();
    while (ls.length && !ls[ls.length - 1].trim()) ls.pop();
    return ls;
  }
  // a layer's free texts; one whose notes name a picture is that picture in its box, its words not drawn, also on a
  // layer marked not visible: under everything, over everything only with a positive 'Z-Index:', never picked by the
  // pointer. Stacked as MINERVA stacks them: by Z-Index (none lowest), of one Z-Index the one first in the file on top.
  // A free text (a layer text with no picture) as words alone, as MINERVA draws one whose notes clear its fill and
  // border: in its paint colour and opacity, from the box's top left (2 + a twentieth of the size in, the first baseline
  // the size down, 1.15 times the size a line, CellDesigner's spacing), every line of its notes but MINERVA's own
  // (BackgroundColor, BorderColor, Z-Index, Glyph, SemanticZoomLevelTransparency); data-ft its number among the layer
  // texts (cd_make freeTexts' n), for the editor
  D.texts = function () {
    var self = this, pics = [], nText = 0;
    findall(this.ext, 'cd:listOfLayers/cd:layer').forEach(function (layer) {
      findall(layer, 'cd:listOfTexts/cd:layerSpeciesAlias').forEach(function (t) {
        var ln = find(t, 'cd:layerNotes'), notes = ln ? text(ln) || '' : '', pic = self.pic(notes), b = find(t, 'cd:bounds'), k = nText++;
        if (pic && b) {
          var zi = /Z-Index:[ \t]*(-?\d+)/i.exec(notes);
          pics.push({ z: zi ? +zi[1] : -Infinity, k: pics.length, svg: image(pic, F(get(b, 'x')), F(get(b, 'y')), F(get(b, 'w')), F(get(b, 'h')), ' pointer-events="none"') });
          return;
        }
        if (get(layer, 'visible') === 'false' || !b) return;
        var fe = find(t, 'cd:font'), x = F(get(b, 'x')), y = F(get(b, 'y')), pe = find(t, 'cd:paint'), c = colour(pe && get(pe, 'color'));
        var z = fe && get(fe, 'size') ? F(get(fe, 'size')) : 11.0, lines = freeWords(notes);
        if (self.GROUPS) self.out.push('<g data-ft="' + k + '">');
        lines.forEach(function (line, j) { if (line.trim()) self.text(line, x + 2 + z / 20, y + z + z * 1.15 * j, z, 'start', null, ' xml:space="preserve"' + (c[0] !== '#000000' ? ' fill="' + c[0] + '"' : '') + (c[1] < 1 ? ' fill-opacity="' + fmt(c[1]) + '"' : '')); });
        if (self.GROUPS) self.out.push('</g>');
      });
    });
    pics.sort(function (p, q) { return p.z - q.z || q.k - p.k; }).forEach(function (p) { (p.z > 0 ? self.over : self.under).push(p.svg); });
  };
  D.svg = function () {
    this.compartments(); this.species(); this.texts(); this.reactions();
    var body = shared((this.GROUPS ? '<g transform="translate(0,0)">\n' : '') + this.under.map(function (s) { return s + '\n'; }).join('') + this.out.join('\n') + '\n' +
      '<g fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">\n' + this.halo.join('\n') + '\n</g>\n' + this.lines.join('\n') + '\n' + this.over.map(function (s) { return s + '\n'; }).join('') + (this.GROUPS ? '</g>\n' : ''));
    return '<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="' + fmt(this.W) + '" height="' + fmt(this.H) + '" viewBox="0 0 ' + fmt(this.W) + ' ' + fmt(this.H) + '">\n' +
      body.defs + '<rect width="100%" height="100%" fill="#fff"/>\n' + body.text + '</svg>\n';
  };

  // an image used by two or more nodes kept once, so the same image on 200 proteins does not make the drawing 200
  // images heavy: its data in <defs> as a symbol stretched to whatever box uses it (100 units, not 1: a browser may draw
  // an SVG image at its size in user units before scaling it), each node a <use> at its own box,
  // so the drawing grows by one image whatever the number of nodes. An image used once stays an <image> as before (one()
  // and the editor's live drawing of a single node write it so too, so one() differs there from the whole drawing's group). The symbol's id comes from the image's data, so two
  // drawings in one page (the editor's and another) naming the same id name the same image.
  var IMG = /<image href="([^"]*)" (x="[^"]*" y="[^"]*" width="[^"]*" height="[^"]*") preserveAspectRatio="none"([^>]*?)\/>/g;
  function shared(text) {
    var n = {}, id = {}, defs = '';
    for (var m; (m = IMG.exec(text));) n[m[1]] = (n[m[1]] || 0) + 1;   // counted without a copy of the drawing (it can be many MB)
    Object.keys(n).forEach(function (href) {
      if (n[href] < 2) return;
      var h1 = 0x811c9dc5, h2 = 0x01000193;
      for (var i = 0; i < href.length; i++) { var c = href.charCodeAt(i); h1 = Math.imul(h1 ^ c, 16777619) >>> 0; h2 = Math.imul(h2 + c, 2654435761) >>> 0; }
      id[href] = 'm2img-' + h1.toString(36) + h2.toString(36);
      defs += '<symbol id="' + id[href] + '" viewBox="0 0 100 100" preserveAspectRatio="none"><image href="' + href + '" width="100" height="100" preserveAspectRatio="none"/></symbol>\n';
    });
    if (!defs) return { defs: '', text: text };
    return { defs: '<defs>\n' + defs + '</defs>\n', text: text.replace(IMG, function (m, href, box, extra) { return id[href] ? '<use href="#' + id[href] + '" ' + box + extra + '/>' : m; }) };
  }

  function render(src, opt) { return new Drawing(src, opt).svg(); }
  // one element drawn alone, as render(src, { groups: true }) draws it: a species alias (its group), a compartment alias
  // (its group), or a reaction (by its id, or one of its lines' ids, re1|a: every group of the reaction, its halo and
  // its lines). elements(src, opt).one(id) -> { out, halo, lines }: the pieces in the order the whole drawing has them
  // (tests/one-element.js), or null when there is no such element; the map read once. one(src, id, opt): the same once
  function elements(src, opt) {
    var d = new Drawing(src, Object.assign({}, opt || {}, { groups: true })), cas = {}, rxs = {};
    findall(d.ext, 'cd:listOfCompartmentAliases/cd:compartmentAlias').forEach(function (a) { if (find(a, 'cd:bounds')) cas[get(a, 'id')] = a; });
    findall(d.model, 's:listOfReactions/s:reaction').forEach(function (r) { rxs[rxKey(r)] = r; });
    return { one: function (id) {
      d.out = []; d.halo = []; d.lines = []; d.hitReactions = new Map(); d.cur = null;
      var rid = String(id).split('|')[0];
      if (d.alias.has(id)) { d.out.push('<g data-n="' + attr(id) + '"' + d.kindMark(id) + '>'); d.node(id); d.out.push('</g>'); }
      else if (Object.prototype.hasOwnProperty.call(cas, id)) { d.out.push('<g data-n="' + attr(id) + '">'); d.compartment(cas[id]); d.out.push('</g>'); }
      else if (Object.prototype.hasOwnProperty.call(rxs, rid)) { d.cur = rid; try { d.reaction(rxs[rid]); } catch (e) { d.log(rid + ': ' + e.message); } }
      else return null;
      return { out: d.out, halo: d.halo, lines: d.lines };
    } };
  }
  function one(src, id, opt) { return elements(src, opt).one(id); }
  function renderHits(src, opt) {
    var d = new Drawing(src, opt), svg = d.svg(), aliases = [];
    d.alias.forEach(function (a, i) { aliases.push({ id: i, species: get(a[2], 'species'), 'class': a[0], box: a[1].map(function (v) { return round(v, 1); }) }); });
    var reactions = {}; d.hitReactions.forEach(function (v, k) { reactions[k] = v; });
    return [svg, { aliases: aliases, reactions: reactions }];
  }
  // the code that draws, named by a hash of its own text: a picture made by other code (an earlier release, a drawing
  // kept in the browser) is told apart by its stamp (data-drawn on the svg, put by stamp) and drawn again, never
  // shown beside parts drawn by this code
  var VERSION = null;
  function version() {
    if (VERSION === null) { var t = cdrenderCode.toString(), h = 0x811c9dc5, g = 0x01000193; for (var i = 0; i < t.length; i++) { h = Math.imul(h ^ t.charCodeAt(i), 0x01000193) >>> 0; g = Math.imul(g ^ t.charCodeAt(t.length - 1 - i), 0x811c9dc5) >>> 0; } VERSION = ('0000000' + h.toString(16)).slice(-8) + ('0000000' + g.toString(16)).slice(-8); }
    return VERSION;
  }
  function stamp(svg) { return svg.indexOf('<svg data-drawn="') >= 0 ? svg : svg.replace('<svg ', '<svg data-drawn="' + version() + '" '); }
  function drawnBy(svg) { var m = / data-drawn="([^"]*)"/.exec(String(svg || '').slice(0, 400)); return m ? m[1] : null; }
  var api = { version: version, rxKey: rxKey, parse: parse, stamp: stamp, drawnBy: drawnBy, render: render, renderHits: renderHits, elements: elements, one: one, Drawing: Drawing, py: py, xml: xml, FT_KEY: FT_KEY, SQUARE: SQUARE, ANCHOR: ANCHOR, fromFrame: fromFrame, toFrame: toFrame,
    editPoints: editPoints, unit: unit, onBorder: onBorder, width: width, target: target, plainName: plainName, NAME: NAME, SUB: SUB, SUP: SUP, GATE: GATE, SYMBOL: SYMBOL, ROLE: ROLE, anchorAt: anchorAt, portClass: portClass, kindOf: kindOf, ionBox: ionBox, PROTEIN_TYPES: PROTEIN_TYPES, frontBox: frontBox, compartmentShape: compartmentShape, nameLeft: nameLeft, NAME_PLACES: NAME_PLACES, namePoint: namePoint, namePlaceOf: namePlaceOf };   // GATE: the editor's palette checks its signs against it   // NAME: cd_make.js writes names
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.cdrender = api;

  if (typeof require !== 'undefined' && typeof module !== 'undefined' && require.main === module) {   // node cdrender.js map.xml out.svg
    var fs = require('fs'), DP = require('@xmldom/xmldom').DOMParser;
    fs.writeFileSync(process.argv[3], render(fs.readFileSync(process.argv[2], 'utf8'), { DOMParser: DP, log: function (s) { process.stderr.write(s + '\n'); } }));
  }
})(typeof window !== 'undefined' ? window : globalThis);
