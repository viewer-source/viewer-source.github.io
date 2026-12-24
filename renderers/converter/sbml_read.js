// sbml_read: an SBML file with its layout (SBML Level 3 Layout, or Level 2's layout in annotations; Render in part;
// SBML-qual drawn as Activity Flow; MINERVA's use of multi) read into the GraphML the editor edits it as, in the browser
// and under Node, with no other program.
// The editor's own reader, and the master of how the editor reads SBML. It began as a JavaScript copy of the
// converter's sbml.read followed by graphml.write (its sbml.py; the GraphML written by sbgnml_read.js's
// graphml.write; VERSION below: the converter's commit it last took a change from), the same GraphML byte for byte as
// Python's lxml prints it. The two inform each other: a better way found on either side is proposed to the other and
// taken where it fits. tests/sbml-read.js compares this reader with the converter at the commit in
// tests/converter-ref.txt; with --master, with the converter's repository as it is now.
//   graphml(sbmlText, opt) -> { text: the GraphML, messages: [[kind, text], ...] }   opt.DOMParser under Node
//   read(sbmlText, opt) -> the map model { nodes, arcs, messages }, as graphml() writes it
//   opt.fileLines: an SBML-qual model's lines as the file draws them only, none drawn from its transitions
// Needs sbgnml_read.js (loaded before it in a page; required under Node).
(function (root) {
  'use strict';
  var VERSION = 'aaeeefb';   // the converter's commit this reader last took a change from
  var SR = typeof module === 'object' && module.exports ? require('./sbgnml_read.js') : root.sbgnml_read;
  // the text parsed through cdrender.parse where it is loaded (the notes' XHTML titles renamed: Chromium walks the
  // document at each one, a minute on Recon2), else as it is; the document is only read here
  function xmlDoc(t, opt) {
    var C = typeof module === 'object' && module.exports ? require('./cdrender.js') : root.cdrender, DP = (opt && opt.DOMParser) || root.DOMParser;
    return C && C.parse ? C.parse(t, DP) : new DP().parseFromString(t, 'application/xml');
  }
  var P = SR.parts, colour = P.colour, urn = P.urn, keptLinks = P.keptLinks, pyFloat = P.pyFloat;
  var RDF = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#', XMLNS = 'http://www.w3.org/2000/xmlns/';
  var BQ = { 'http://biomodels.net/biology-qualifiers/': 'bqbiol', 'http://biomodels.net/model-qualifiers/': 'bqmodel' };
  // species SBO term -> the map's glyph (SBGN PD), with a unit of information where SBGN draws one
  var SPECIES = { '0000245': 'Macromolecule', '0000252': 'Macromolecule', '0000289': 'Macromolecule',   // protein; Reactome's sets
    '0000297': 'Complex', '0000253': 'Complex',
    '0000247': 'SimpleChemical', '0000327': 'SimpleChemical', '0000299': 'SimpleChemical', '0000298': 'SimpleChemical',
    '0000354': 'NucleicAcidFeature', '0000250': 'NucleicAcidFeature', '0000251': 'NucleicAcidFeature',
    '0000278': ['NucleicAcidFeature', 'ct:mRNA'], '0000243': ['NucleicAcidFeature', 'ct:gene'],
    '0000291': 'EmptySet', '0000358': 'Phenotype', '0000285': 'UnspecifiedEntity' };
  // reaction SBO term -> process glyph, and the SBGN class it is drawn as
  var REACTION = { '0000397': ['OmittedProcess', null], '0000396': ['UncertainProcess', null],
    '0000177': ['Process', 'association'], '0000180': ['Process', 'dissociation'] };
  // modifier SBO term or role -> the arc's head
  var MODIFIER = { '0000013': 'catalysis', '0000020': 'inhibition', '0000459': 'stimulation', '0000461': 'trigger',
    '0000594': 'modulation', '0000019': 'modulation', '0000021': 'stimulation', '0000170': 'stimulation',
    '0000171': 'trigger', '0000169': 'inhibition',
    modifier: 'modulation', activator: 'stimulation', inhibitor: 'inhibition' };
  var PROCESS = 24;   // px, a process glyph's side where the reaction glyph gives only a point or a large box
  var POINT = [60.0, 30.0];   // px, a species given as a point drawn at this size round it
  var SINK = 20;   // px, the least side of a source or sink, drawn as a circle round its glyph's centre (COPASI gives a point, 1 by 1)
  var INFLUENCE = { positive: 'stimulation', negative: 'inhibition' };   // Activity Flow's influences; else modulation
  var GATE = { AND: 1, OR: 1, NOT: 1, 'τ': 1 };   // a gate glyph's text, the map's Operator label
  var ENDHEAD = { head_stimulation: 'stimulation', head_inhibition: 'inhibition', head_necessary_stimulation: 'trigger',
    head_modulation: 'modulation' };   // the converter's SBML writer's line endings
  var QUAL_HEAD = { activator: 'stimulation', inhibitor: 'inhibition' };
  // CellDesigner's modification states (celldesigner.STATE): MINERVA's residue state word -> the state's text
  var STATE = { P: 'phosphorylated', Ac: 'acetylated', Ub: 'ubiquitinated', Me: 'methylated', OH: 'hydroxylated',
    G: 'glycosylated', My: 'myristoylated', Pa: 'palmytoylated', Pr: 'prenylated', S: 'sulfated', H: 'protonated',
    '*': "don't care", '?': 'unknown' };

  function has(o, k) { return k !== null && k !== undefined && Object.prototype.hasOwnProperty.call(o, k); }
  function isEl(c) { return c && c.nodeType === 1; }
  function kids(el, name) { var out = []; if (!el) return out; for (var c = el.firstChild; c; c = c.nextSibling) if (isEl(c) && c.localName === name) out.push(c); return out; }
  function kid(el, name) { return kids(el, name)[0] || null; }
  function elems(el) { var out = []; for (var c = el.firstChild; c; c = c.nextSibling) if (isEl(c)) out.push(c); return out; }
  function iter(el, test) {   // the element and every element below it, in the file's order (lxml's iter)
    var out = [];
    (function walk(e) { if (test(e)) out.push(e); for (var c = e.firstChild; c; c = c.nextSibling) if (isEl(c)) walk(c); })(el);
    return out;
  }
  function all(el, name) { return iter(el, function (e) { return e.localName === name; }); }
  function attr(el, k) {   // an attribute, with or without the package's prefix (layout:x, x)
    if (!el) return null;
    var as = el.attributes;
    for (var i = 0; i < as.length; i++) { var a = as[i]; if (a.namespaceURI !== XMLNS && a.name !== 'xmlns' && (a.localName || a.name) === k) return a.value; }
    return null;
  }
  function plain(el, k) {   // an attribute without a namespace (lxml's get)
    var as = el.attributes;
    for (var i = 0; i < as.length; i++) { var a = as[i]; if (!a.namespaceURI && a.name === k) return a.value; }
    return null;
  }
  function textOf(el) {   // lxml's .text: the text before the first child element, null when none
    var t = null;
    for (var c = el.firstChild; c && c.nodeType !== 1; c = c.nextSibling) if (c.nodeType === 3 || c.nodeType === 4) t = (t || '') + c.data;
    return t;
  }
  var WS = '[\\s\\x1c-\\x1f\\x85]', STRIP = new RegExp('^' + WS + '+|' + WS + '+$', 'g');   // Python's str.strip: \s and the separators it adds
  function strip(s) { return s.replace(STRIP, ''); }
  function num(v) { if (v === null || v === undefined) return null; try { return pyFloat(v); } catch (e) { return null; } }
  function pySum(v) {   // Python's sum() of floats (3.12 and later): Neumaier's compensated sum
    var f = 0.0, c = 0.0;
    v.forEach(function (x) { var t = f + x; c += Math.abs(f) >= Math.abs(x) ? (f - t) + x : (x - t) + f; f = t; });
    return c && isFinite(c) ? f + c : f;
  }
  function py(v) { return v === null ? 'None' : String(v); }   // Python's '%s' of a text or None
  function sbo(el) { var v = attr(el, 'sboTerm') || ''; return v.indexOf('SBO:') === 0 ? v.slice(4) : v; }
  function get(m, k, dflt) { return m.has(k) ? m.get(k) : dflt; }
  function truthy(o) { return !!o && Object.keys(o).length > 0; }   // Python's truth of a dict
  function minBy(list, key) {   // Python's min: the first of the least
    var best = null, bv = null;
    list.forEach(function (x) { var v = key(x); if (best === null || v < bv) { best = x; bv = v; } });
    return best;
  }
  function same(a, b) { if (a === b) return true; if (!a || !b || a.length !== b.length) return false; for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; }
  function node(o) {   // a node as the converter's model.Node has it, its defaults filled in
    var d = { id: null, kind: null, box: null, labels: null, parent: null, fill: null, grad: null, line: null, weight: null,
      states: [], units: [], unit_at: [], count: 1, label_at: null, label_wh: null, data: {}, dashed: false, border: true,
      outline: null, species: null, font: null, small: null, small_weight: null, text: null, bold: false, way: null, oval: false };
    Object.keys(o).forEach(function (k) { d[k] = o[k]; });
    return d;
  }
  function arc(o) {   // an arc as model.Arc has it
    var a = { id: null, source: null, target: null, head: null, tail: false, points: [], source_at: [0.0, 0.0], target_at: [0.0, 0.0],
      dashed: false, line: null, weight: null, rounded: false, curve: null, count: null, count_at: null };
    Object.keys(o).forEach(function (k) { a[k] = o[k]; });
    return a;
  }

  function box(g) {
    var b = kid(g, 'boundingBox');
    if (!b) return null;
    var p = kid(b, 'position'), d = kid(b, 'dimensions');
    if (!p) return null;
    var f = function (e, k) { var v = attr(e, k); return v ? pyFloat(v) : 0; };   // no dimensions: a point (MonaLisa's Petri net places)
    return [f(p, 'x'), f(p, 'y'), f(d, 'width'), f(d, 'height')];
  }
  function points(g) {
    // a curve's points in order: each segment's start, the last segment's end (Bezier control points not kept)
    var c = kid(g, 'curve'), l = c ? kid(c, 'listOfCurveSegments') : null, pts = [];
    (l ? kids(l, 'curveSegment') : []).forEach(function (s) {
      [kid(s, 'start'), kid(s, 'end')].forEach(function (e) {
        if (e && num(attr(e, 'x')) !== null && num(attr(e, 'y')) !== null) {
          var p = [pyFloat(attr(e, 'x')), pyFloat(attr(e, 'y'))], q = pts[pts.length - 1];
          if (!pts.length || Math.abs(q[0] - p[0]) > 0.01 || Math.abs(q[1] - p[1]) > 0.01) pts.push(p);
        }
      });
    });
    return pts;
  }
  function annotations(el) {
    // an element's MIRIAM links as node properties (annotation.kept: the four databases, the rest as read)
    var a = kid(el, 'annotation');
    var d = a ? iter(a, function (e) { return e.localName === 'Description' && e.namespaceURI === RDF; })[0] || null : null;
    var bags = (d ? elems(d) : []).map(function (q) {
      var ns = q.namespaceURI || null;
      var links = iter(q, function (e) { return e.localName === 'li' && e.namespaceURI === RDF; })
        .map(function (li) { return li.getAttributeNS(RDF, 'resource') || ''; }).filter(Boolean)
        .map(function (u) { return urn(u) || u; });
      return [has(BQ, ns) ? BQ[ns] : ns, q.localName, links];
    });
    return keptLinks(bags.filter(function (b) { return b[2].length; }));
  }
  function styles(model, lay) {
    // Render: glyph id or glyph type -> its style's fill, stroke, stroke-width, font-size and text colour, from its first shape
    // where the shape sets them (what is drawn), else from the style's group; the layout's own styles over the global ones
    var defs = new Map(), byId = new Map(), byType = new Map();
    all(model, 'listOfGlobalRenderInformation').concat(all(lay, 'listOfRenderInformation')).forEach(function (ri) {
      all(ri, 'colorDefinition').forEach(function (c) { defs.set(attr(c, 'id'), attr(c, 'value')); });
      all(ri, 'style').forEach(function (st) {
        var g = kid(st, 'g');
        if (!g) return;
        var shape = elems(g)[0] || null, v = {}, tx = kid(g, 'text');
        ['fill', 'stroke', 'stroke-width', 'font-size'].forEach(function (k) { var x = attr(shape, k) || attr(g, k); if (x) v[k] = x; });
        var ts = attr(tx, 'stroke') || attr(g, 'stroke');   // a text's colour: its text element's stroke, else its group's
        if (ts) v.text = ts;
        (attr(st, 'idList') || '').split(/\s+/).filter(Boolean).forEach(function (i) { byId.set(i, v); });
        (attr(st, 'typeList') || '').split(/\s+/).filter(Boolean).forEach(function (t) { byType.set(t.toUpperCase(), v); });
      });
    });
    return { defs: defs, byId: byId, byType: byType };
  }
  function signs(t) {
    // a transition's inputs read from its function terms where the inputs give no sign: id -> 'positive', 'negative' or
    // 'dual', by what each is compared with where the result is reached (= 0 or < 1: negative; = 1 or more: positive)
    var out = new Map();
    all(t, 'functionTerm').forEach(function (ft) {
      all(ft, 'apply').forEach(function (a) {
        var c = elems(a);
        if (c.length !== 3 || ['eq', 'geq', 'gt', 'lt', 'leq'].indexOf(c[0].localName) < 0) return;
        var ci = null, cn = null, x;
        for (x = 1; x < 3; x++) if (c[x].localName === 'ci' && textOf(c[x])) { ci = strip(textOf(c[x])); break; }
        for (x = 1; x < 3; x++) if (c[x].localName === 'cn') { cn = num(textOf(c[x])); break; }
        if (ci === null || cn === null) return;
        var op = c[0].localName, neg = (op === 'eq' && cn === 0) || ((op === 'lt' || op === 'leq') && cn <= 1);
        var v = neg ? 'negative' : 'positive';
        out.set(ci, get(out, ci, v) === v ? v : 'dual');
      });
    });
    return out;
  }
  function skip(skipped, what, id) { if (!skipped.has(what)) skipped.set(what, []); skipped.get(what).push(id); }

  function qualLines(model, lay, nodes, arcs, glyphsOf) {
    // a transition drawn as lines (a general glyph naming it, its reference glyphs): each line from its glyph to the
    // glyph its curve ends at, among the transition's outputs and the gates (its own source too: a node regulating
    // itself), its bends kept, its head from its style's line ending, else from its role; a line into a gate a logic
    // arc. The transitions read so
    var heads = new Map();
    all(lay, 'style').forEach(function (st) { (attr(st, 'idList') || '').split(/\s+/).filter(Boolean).forEach(function (i) { heads.set(i, attr(kid(st, 'g'), 'endHead')); }); });
    var outs = new Map();
    all(model, 'transition').forEach(function (t) {
      var gs = [];
      all(t, 'output').forEach(function (o) { gs = gs.concat(get(glyphsOf, attr(o, 'qualitativeSpecies'), [])); });
      outs.set(attr(t, 'id'), gs);
    });
    var gates = []; nodes.forEach(function (n) { if (n.kind === 'Operator') gates.push(n); });
    var drawn = new Set();
    all(lay, 'generalGlyph').forEach(function (g) {
      var tr = attr(g, 'reference');
      if (!outs.has(tr)) return;
      all(g, 'referenceGlyph').forEach(function (rf) {
        var src = attr(rf, 'glyph'), line = points(rf);
        if (!nodes.has(src) || line.length < 2) return;
        var x = line[line.length - 1][0], y = line[line.length - 1][1];
        var near = function (n) { return Math.pow(Math.max(n.box[0] - x, x - n.box[0] - n.box[2], 0), 2) + Math.pow(Math.max(n.box[1] - y, y - n.box[1] - n.box[3], 0), 2); };
        var t = minBy(outs.get(tr).filter(function (i) { return nodes.has(i); }).map(function (i) { return nodes.get(i); })
          .concat(gates.filter(function (n) { return n.id !== src; })), near);
        if (t === null) return;
        var head = ENDHEAD[heads.get(attr(rf, 'id'))] || (t.kind === 'Operator' ? null : (has(QUAL_HEAD, (attr(rf, 'role') || '').toLowerCase()) ? QUAL_HEAD[(attr(rf, 'role') || '').toLowerCase()] : 'modulation'));
        arcs.push(arc({ id: attr(rf, 'id'), source: src, target: t.id, head: head, points: line.slice(1, -1) }));
        drawn.add(tr);
      });
    });
    return drawn;
  }
  function transitions(model, acts, arcs, skipped, drawn) {
    // SBML-qual transitions not drawn as lines as Activity Flow influences, drawn straight from each input's box to each
    // output's: the sign from the input, else from the function terms (signs)
    all(model, 'transition').forEach(function (t) {
      var tid = attr(t, 'id');
      if (drawn.has(tid)) return;
      var outs = all(t, 'output').map(function (o) { return attr(o, 'qualitativeSpecies'); });
      var ins = all(t, 'input').map(function (x) { return [attr(x, 'qualitativeSpecies'), attr(x, 'sign')]; });
      var read = signs(t);
      if (!ins.length) read.forEach(function (v, i) { ins.push([i, null]); });
      var k = 0;
      ins.forEach(function (qs) {
        var q = qs[0], sign = qs[1];
        outs.forEach(function (o) {
          if (!acts.has(q) || !acts.has(o)) { skip(skipped, 'influence to or from a species without a box', tid); return; }
          var s = has(INFLUENCE, sign) ? sign : get(read, q, null);
          arcs.push(arc({ id: py(tid) + '.' + k, source: acts.get(q), target: acts.get(o), head: has(INFLUENCE, s) ? INFLUENCE[s] : 'modulation' }));
          k++;
        });
      });
    });
  }
  function minervaMulti(model, lay, nodes, text) {
    // MINERVA's use of multi (its own, not the package's model of sites): a species' feature of the type
    // minerva_modification_type_<class>_Residue_<STATE> is a state variable (EMPTY: an empty one), _UnitOfInformation a
    // unit of information (its value's name the text), minerva_dimer_ the multimer count; each feature value's general
    // glyph (layout:reference, its reference glyph naming the species glyph) places the state or unit on that glyph's
    // border, with the text MINERVA draws (P). Read onto every glyph of the species. Returns the general glyphs used
    var word = {};
    Object.keys(STATE).forEach(function (k) { word[STATE[k].replace(/'/g, '').replace(/ /g, '_').toUpperCase()] = k; });
    var names = new Map();
    all(model, 'possibleSpeciesFeatureValue').forEach(function (v) { names.set(attr(v, 'id'), attr(v, 'name')); });
    var feats = new Map();   // species id -> [[feature value id, 'state' | 'unit' | 'count', text]]
    var add = function (s, f) { if (!feats.has(s)) feats.set(s, []); feats.get(s).push(f); };
    all(model, 'species').forEach(function (s) {
      all(s, 'speciesFeature').forEach(function (f) {
        var t = attr(f, 'speciesFeatureType') || '';
        all(f, 'speciesFeatureValue').forEach(function (v) {
          var st = /_Residue_([A-Z_]+)$/.exec(t), n = get(names, attr(v, 'value'), null);
          if (st) add(plain(s, 'id'), [attr(v, 'id'), 'state', st[1] === 'EMPTY' ? '' : (has(word, st[1]) ? word[st[1]] : st[1].toLowerCase())]);
          else if (/_UnitOfInformation$/.test(t) && n) add(plain(s, 'id'), [attr(v, 'id'), 'unit', n]);
          else if (t.indexOf('minerva_dimer_') === 0 && /^\d+$/.test(n || '')) add(plain(s, 'id'), [null, 'count', n]);
        });
      });
    });
    if (!feats.size) return new Set();
    var fids = new Set();
    feats.forEach(function (fs) { fs.forEach(function (f) { if (f[0]) fids.add(f[0]); }); });
    var place = new Map(), used = new Set();   // feature value id -> {species glyph id: [its text, centre x, centre y]}
    all(lay, 'generalGlyph').forEach(function (g) {
      var b = box(g);
      all(g, 'referenceGlyph').forEach(function (r) {
        if (b !== null && fids.has(attr(g, 'reference')) && nodes.has(attr(r, 'glyph'))) {
          if (!place.has(attr(g, 'reference'))) place.set(attr(g, 'reference'), new Map());
          place.get(attr(g, 'reference')).set(attr(r, 'glyph'), [get(text, attr(g, 'id'), null), b[0] + b[2] / 2, b[1] + b[3] / 2]);
          used.add(attr(g, 'id'));
        }
      });
    });
    nodes.forEach(function (n) {
      var x = n.box[0], y = n.box[1], w = n.box[2], h = n.box[3];
      get(feats, n.species, []).forEach(function (f) {
        var kind = f[1], txt = f[2];
        if (kind === 'count') { n.count = parseInt(txt, 10); return; }
        var p = get(get(place, f[0], new Map()), n.id, [null, x + w / 2, y]), drawn = p[0];
        var at = [w ? (p[1] - x - w / 2) / w : 0.0, h ? (p[2] - y - h / 2) / h : -0.5];
        if (kind === 'state') n.states.push([drawn !== null && drawn !== 'unset' ? drawn : txt, at[0], at[1]]);
        else {
          var more = []; for (var j = n.unit_at.length; j < n.units.length; j++) more.push(null);
          n.unit_at = n.unit_at.concat(more, [at]);
          n.units.push(txt);
        }
      });
    });
    return used;
  }

  function read(text, opt) {
    var doc = xmlDoc(text.replace(/^﻿/, ''), opt), msgs = [];
    var rootEl = doc.documentElement;
    if (!rootEl || doc.getElementsByTagName('parsererror').length) throw new Error('not an XML file');
    var say = function (kind, t) { msgs.push([kind, t]); };
    var model = kid(rootEl, 'model');
    if (!model) throw new Error('no model in this SBML file');
    var layouts = all(model, 'layout');
    if (!layouts.length) throw new Error('no layout in this SBML file: nothing to draw as the file places it');
    var lay = layouts[0];
    if (layouts.length > 1) say('left out', 'layouts after the first: ' + (layouts.length - 1));
    var byKey = function (list, key) { var m = new Map(); list.forEach(function (e) { m.set(key(e), e); }); return m; };
    var sp = byKey(all(model, 'species'), function (e) { return plain(e, 'id'); });
    var comp = byKey(all(model, 'compartment'), function (e) { return plain(e, 'id'); });
    var meta = byKey(iter(model, function (e) { return !!plain(e, 'metaid'); }), function (e) { return plain(e, 'metaid'); });
    var rx = byKey(all(model, 'reaction'), function (e) { return plain(e, 'id'); });
    var qsp = byKey(all(model, 'qualitativeSpecies'), function (e) { return attr(e, 'id'); });   // SBML-qual: activities, drawn as Activity Flow
    var refs = new Map();   // reaction id -> [[role, species, SBO term, the reference's id]]
    rx.forEach(function (r, i) {
      [['listOfReactants', 'substrate'], ['listOfProducts', 'product'], ['listOfModifiers', 'modifier']].forEach(function (lr) {
        var l = kid(r, lr[0]);
        if (!l) return;
        kids(l, 'speciesReference').concat(kids(l, 'modifierSpeciesReference')).forEach(function (s) {
          if (!refs.has(i)) refs.set(i, []);
          refs.get(i).push([lr[1], plain(s, 'species'), sbo(s), plain(s, 'id')]);
        });
      });
    });
    var name = function (e) { return plain(e, 'name') || plain(e, 'id'); };
    var text = new Map();   // glyph id -> its text glyph's text
    all(lay, 'textGlyph').forEach(function (t) {
      var g = attr(t, 'graphicalObject'), o = attr(t, 'originOfText');
      var e = [sp, comp, rx, qsp].filter(function (d) { return d.has(o); }).map(function (d) { return d.get(o); })[0] || null;
      var v = attr(t, 'text') || (e ? name(e) : null);
      if (g && v && !text.has(g)) text.set(g, v);   // 'unset': COPASI's text for a glyph it has no name for
    });
    var tx = function (i) { return get(text, i, null); };
    var nodes = new Map(), arcs = [], skipped = new Map();
    all(lay, 'compartmentGlyph').forEach(function (g) {
      var b = box(g), c = get(comp, attr(g, 'compartment'), null), i = attr(g, 'id');
      if (b === null || !b[2] || !b[3]) { skip(skipped, 'compartment glyph without a box', i); return; }
      if (b[2] <= 1 && b[3] <= 1) { skip(skipped, 'compartment glyph of one unit, not drawn', i); return; }   // a place kept for a compartment the diagram does not draw (Reactome's 1 by 1 boxes)
      nodes.set(i, node({ id: i, kind: 'Compartment', box: b, labels: [tx(i) || (c ? name(c) : '')], data: c ? annotations(c) : {} }));
    });
    var comps = []; nodes.forEach(function (n) { comps.push(n); });
    function inside(b) {   // the smallest compartment glyph holding the box's centre
      var cx = b[0] + b[2] / 2, cy = b[1] + b[3] / 2;
      var hold = comps.filter(function (n) { return n.box[0] <= cx && cx <= n.box[0] + n.box[2] && n.box[1] <= cy && cy <= n.box[1] + n.box[3]; });
      return hold.length ? minBy(hold, function (n) { return n.box[2] * n.box[3]; }).id : null;
    }
    var acts = new Map(), glyphsOf = new Map();   // a qualitative species' id -> its (first) glyph's id, all its glyphs' ids
    function activity(g, q, b) {   // an SBML-qual species drawn as an Activity Flow activity (as sbgnml.read draws one)
      var i = attr(g, 'id'), data = annotations(q);
      if (!acts.has(attr(q, 'id'))) acts.set(attr(q, 'id'), i);
      if (!glyphsOf.has(attr(q, 'id'))) glyphsOf.set(attr(q, 'id'), []);
      glyphsOf.get(attr(q, 'id')).push(i);
      data['SBGN class'] = 'biological activity';
      nodes.set(i, node({ id: i, kind: 'Macromolecule', box: b, parent: inside(b),
        labels: [(tx(i) !== 'unset' ? tx(i) : null) || attr(q, 'name') || attr(q, 'id')], data: data }));
    }
    all(lay, 'speciesGlyph').forEach(function (g) {
      var i = attr(g, 'id'), ref = attr(g, 'species');
      if (qsp.has(ref)) {   // a qualitative species given a species glyph (Path2Models)
        if (box(g) === null) skip(skipped, 'species glyph without a box', i);
        else activity(g, qsp.get(ref), box(g));
        return;
      }
      var s = ref ? get(sp, ref, null) : get(meta, attr(g, 'metaidRef'), null), b = box(g);
      if (b === null) { skip(skipped, 'species glyph without a box', i); return; }
      var named = ref || attr(g, 'metaidRef');
      var sink = s === null && !named && get(text, i, 'unset') === 'unset';   // no species, no text: a source or sink (COPASI)
      if (s === null && !sink) skip(skipped, 'species glyph naming no species of the model (drawn as an unspecified entity)', i);
      var term = s !== null ? sbo(s) : '', k = has(SPECIES, term) ? SPECIES[term] : 'UnspecifiedEntity';
      var kind = typeof k === 'string' ? k : k[0], units = typeof k === 'string' ? [] : [k[1]];
      if (!sink && (b[2] < 1 || b[3] < 1)) b = [b[0] - POINT[0] / 2, b[1] - POINT[1] / 2, POINT[0], POINT[1]];   // a point: a glyph of the usual size round it
      if (sink) {
        kind = 'EmptySet'; units = [];
        if (b[2] !== b[3] || b[2] < SINK) {   // a circle of its own size round the glyph's centre, never a stretched one
          var d = Math.max(SINK, Math.min(b[2], b[3]));
          b = [b[0] + b[2] / 2 - d / 2, b[1] + b[3] / 2 - d / 2, d, d];
        }
      }
      nodes.set(i, node({ id: i, kind: kind, box: b, units: units, parent: inside(b), species: s !== null ? plain(s, 'id') : null,
        labels: [kind === 'EmptySet' ? '' : ((tx(i) !== 'unset' ? tx(i) : null) || (s !== null ? name(s) : ''))],
        data: s !== null ? annotations(s) : {} }));
    });
    var placed = minervaMulti(model, lay, nodes, text);
    var gates = new Set();
    all(lay, 'generalGlyph').forEach(function (g) {   // SBML-qual's boxes (CaSQ, bioLQM): one general glyph per qualitative species
      var i = attr(g, 'id'), q = get(qsp, attr(g, 'reference'), null);
      if (has(GATE, tx(i)) && box(g) !== null) {   // a logic gate drawn as such
        nodes.set(i, node({ id: i, kind: 'Operator', box: box(g), parent: inside(box(g)), labels: [tx(i)] }));
        gates.add(attr(g, 'reference'));
      } else if (q !== null && box(g) !== null) activity(g, q, box(g));
    });
    all(lay, 'textGlyph').forEach(function (t) {   // a free text glyph (a label of no glyph): its text alone, in its box
      if (attr(t, 'graphicalObject')) return;
      var i = attr(t, 'id'), b = box(t), o = attr(t, 'originOfText');
      var e = [sp, comp, rx, qsp].filter(function (d) { return d.has(o); }).map(function (d) { return d.get(o); })[0] || null;
      var v = attr(t, 'text') || (e ? name(e) : null);
      if (b === null || !v) { skip(skipped, 'free text glyph without a box or text', i); return; }
      nodes.set(i, node({ id: i, kind: 'Text', box: b, parent: inside(b), labels: [v] }));
    });
    if (qsp.size) {
      var gone = []; qsp.forEach(function (e, i) { if (!acts.has(i) && !gates.has(i)) gone.push(i); });
      gone.forEach(function (i) { skip(skipped, 'qualitative species without a box', i); });
      var lined = qualLines(model, lay, nodes, arcs, glyphsOf);
      all(lay, 'generalGlyph').forEach(function (g) { if (lined.has(attr(g, 'reference'))) placed.add(attr(g, 'id')); });   // drawn by its lines
      if (!(opt && opt.fileLines)) transitions(model, acts, arcs, skipped, lined);
    }
    var any = false; nodes.forEach(function (n) { if (n.kind !== 'Compartment' && n.kind !== 'Text') any = true; });
    if (!any) throw new Error('no species glyph in its layout: nothing to draw');
    var cx = []; nodes.forEach(function (n) { if (n.kind === 'Complex') cx.push(n); });
    nodes.forEach(function (n) {   // a glyph lying within a complex's box is its member (MINERVA draws members as species glyphs)
      var x = n.box[0], y = n.box[1], w = n.box[2], h = n.box[3];
      var hold = cx.filter(function (c) { return c !== n && c.box[0] <= x && c.box[1] <= y && x + w <= c.box[0] + c.box[2] && y + h <= c.box[1] + c.box[3] && c.box[2] * c.box[3] > w * h; });
      if (n.kind !== 'Compartment' && hold.length) n.parent = minBy(hold, function (c) { return c.box[2] * c.box[3]; }).id;
    });
    var drawnAs = new Map();   // a species' id -> its first glyph; a species drawn more than once gets no clone marker (SBML has none)
    nodes.forEach(function (n) { if (n.species && !drawnAs.has(n.species)) drawnAs.set(n.species, n.id); });
    var modHead = function (term, role) { return has(MODIFIER, term) && term !== '0000019' ? MODIFIER[term] : has(MODIFIER, role) ? MODIFIER[role] : 'modulation'; };
    all(lay, 'reactionGlyph').forEach(function (g) {
      var i = attr(g, 'id'), r = get(rx, attr(g, 'reaction'), null), pts = points(g), b = box(g), x, y;
      var srgs = all(g, 'speciesReferenceGlyph');
      var ends = srgs.map(function (e) { return attr(e, 'speciesGlyph'); }).filter(function (t) { return nodes.has(t); }).map(function (t) { return nodes.get(t); });
      if (pts.length) { x = (pts[0][0] + pts[pts.length - 1][0]) / 2; y = (pts[0][1] + pts[pts.length - 1][1]) / 2; }   // the reaction's own curve: the process at its middle
      else if (b !== null && (b[2] || b[3])) { x = b[0] + b[2] / 2; y = b[1] + b[3] / 2; }
      else if (b !== null && (b[0] || b[1])) { x = b[0]; y = b[1]; }
      else if (ends.length) {   // no place in the file (a box of 0 by 0 at 0, 0): the middle of the glyphs it joins
        x = pySum(ends.map(function (n) { return n.box[0] + n.box[2] / 2; })) / ends.length;
        y = pySum(ends.map(function (n) { return n.box[1] + n.box[3] / 2; })) / ends.length;
        skip(skipped, 'reaction glyph without a place (drawn amid its species)', i);
      } else { skip(skipped, 'reaction glyph without a place (its lines with it)', i); return; }
      var side = b !== null && Math.min(b[2], b[3]) >= 8 && Math.min(b[2], b[3]) <= 40 ? Math.min(b[2], b[3]) : PROCESS;
      var term = r !== null ? sbo(r) : '', kc = has(REACTION, term) ? REACTION[term] : ['Process', null];
      var data = r !== null ? annotations(r) : {};
      if (kc[1]) data['SBGN class'] = kc[1];
      nodes.set(i, node({ id: i, kind: kc[0], box: [x - side / 2, y - side / 2, side, side], labels: [''], data: data }));
      var used = [], mine = get(refs, attr(g, 'reaction'), []);
      if (!srgs.length) {   // a reaction glyph with no lines (MonaLisa): its reaction's, drawn straight
        mine.forEach(function (e, k) {
          var role = e[0], t = get(drawnAs, e[1], null);
          if (t === null) { skip(skipped, 'line to a species with no glyph', py(i) + '.' + k); return; }
          var head = role === 'product' ? 'production' : role === 'substrate' ? null : has(MODIFIER, e[2]) && e[2] !== '0000019' ? MODIFIER[e[2]] : 'modulation';
          arcs.push(arc({ id: py(i) + '.' + k, source: role === 'product' ? i : t, target: role === 'product' ? t : i, head: head }));
        });
      }
      srgs.forEach(function (rg, k) {
        var t = attr(rg, 'speciesGlyph'), aid = attr(rg, 'id') || py(i) + '.' + k;
        if (!t) { skip(skipped, 'line naming no species glyph', aid); return; }
        if (!nodes.has(t)) { skip(skipped, 'line to a glyph left out', aid); return; }
        // its species reference: by id, else by the species its glyph draws
        // (a species in two roles of one reaction: its glyphs take the references in their order, each once)
        var spc = nodes.get(t).species, rid = attr(rg, 'speciesReference');
        var hit = mine.filter(function (e) { return e[3] && e[3] === rid; });
        if (!hit.length) hit = mine.filter(function (e) { return e[1] === spc && !used.some(function (u) { return same(u, e); }); });
        if (!hit.length) hit = mine.filter(function (e) { return e[1] === spc; });
        var ref = hit.length ? hit[0] : null;
        used.push(ref);
        var role = (attr(rg, 'role') || (ref ? ref[0] : '')).toLowerCase(), line = points(rg);
        if (line.length > 1) {   // the curve set to run from the species: the specification leaves its direction open
          var tb = nodes.get(t).box, cx0 = tb[0] + tb[2] / 2, cy0 = tb[1] + tb[3] / 2;
          var dd = function (p) { return Math.pow(p[0] - cx0, 2) + Math.pow(p[1] - cy0, 2); };
          if (dd(line[line.length - 1]) < dd(line[0])) line = line.slice().reverse();
        }
        var inner = line.slice(1, -1);
        if (role === 'substrate' || role === 'sidesubstrate') arcs.push(arc({ id: aid, source: t, target: i, points: inner }));
        else if (role === 'product' || role === 'sideproduct') arcs.push(arc({ id: aid, source: i, target: t, head: 'production', points: inner.slice().reverse() }));
        else arcs.push(arc({ id: aid, source: t, target: i, head: modHead(ref ? ref[2] : '', role), points: inner }));
      });
    });
    var S = styles(model, lay), defs = S.defs;
    var pick = function () { for (var j = 0; j < arguments.length; j++) if (truthy(arguments[j])) return arguments[j]; return {}; };
    nodes.forEach(function (n) {
      var st = pick(S.byId.get(n.id), S.byType.get(n.kind === 'Compartment' ? 'COMPARTMENTGLYPH' : /Process$/.test(n.kind) ? 'REACTIONGLYPH' : 'SPECIESGLYPH'), S.byType.get('ANY'));
      if (n.kind === 'Text') return;   // a free text: no box drawn
      if (['Process', 'OmittedProcess', 'UncertainProcess', 'EmptySet'].indexOf(n.kind) < 0) n.fill = colour(has(st, 'fill') ? st.fill : null, defs);
      var c = colour(has(st, 'stroke') ? st.stroke : null, defs);   // the outline's colour, every glyph
      n.line = c !== null && c !== '#000000' ? c : null;
      if (n.kind === 'Compartment') n.weight = num(has(st, 'stroke-width') ? st['stroke-width'] : null);
    });
    all(lay, 'textGlyph').forEach(function (t) {   // a label's font size from its text glyph's style
      var g = attr(t, 'graphicalObject') || attr(t, 'id'), st = pick(S.byId.get(attr(t, 'id')), S.byType.get('TEXTGLYPH'));
      var f = num(has(st, 'font-size') ? st['font-size'] : null);
      if (nodes.has(g) && f) nodes.get(g).font = f;
      var tc = colour(has(st, 'text') ? st.text : null, defs);   // the name's colour, black left as the default
      if (nodes.has(g) && tc !== null && tc !== '#000000' && (nodes.get(g).labels || []).some(Boolean)) nodes.get(g).text = tc;
    });
    arcs.forEach(function (a) {
      var st = pick(S.byId.get(a.id), S.byType.get('SPECIESREFERENCEGLYPH')), c = colour(has(st, 'stroke') ? st.stroke : null, defs);
      a.line = c !== null && c !== '#000000' ? c : null;
    });
    all(lay, 'generalGlyph').forEach(function (g) { if (!nodes.has(attr(g, 'id')) && !placed.has(attr(g, 'id'))) skip(skipped, 'general glyph', attr(g, 'id')); });
    var drawn = new Set(all(lay, 'reactionGlyph').map(function (e) { return attr(e, 'reaction'); }));
    rx.forEach(function (e, r) { if (!drawn.has(r)) skip(skipped, 'reaction without a glyph', r); });
    skipped.forEach(function (ids, what) {
      say('left out', what + ': ' + ids.length + ' left out (' + ids.slice(0, 5).map(py).join(', ') + (ids.length > 5 ? ' ...' : '') + ')');
    });
    return { nodes: nodes, arcs: arcs, messages: msgs };
  }

  function graphml(text, opt) {
    var M = read(text, opt);
    return { text: P.write(M, opt), messages: M.messages };
  }

  var api = { graphml: graphml, read: read, VERSION: VERSION };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.sbml_read = api;
})(typeof self !== 'undefined' ? self : this);
