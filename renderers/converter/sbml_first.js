// sbml_first: a first layout added to an SBML file that has none, so it opens drawn (renderers/layout/first_layout.js
// places it). Only added: the layout (Level 3: the layout package, declared on the root; Level 2: its layout in the
// model's annotation) and nothing else changed, byte for byte. Read back by sbml_read as any file with a layout.
//   has(text) -> whether the SBML file has a layout of its own (which kind of file it is: sbgn.js isSbml)
//   add(text, opt) -> { text: the file with its first layout, placed: the places, messages }   opt.DOMParser under Node;
//     opt.stage: 1 for the layered drawing of book/first-layout-stages.md, 2 for it with its main line straight, 3 with the
//     small things beside their process, 4 by kind (the drawing a file opens with when no stage is given), 0 the free
//     drawing; opt.settings, stage 4's one setting for the tests
//   model(text, opt) -> the plain model first_layout.place takes
// Needs first_layout.js and layout.js (loaded before it in a page; required under Node).
(function (root) {
  'use strict';
  var NODE = typeof module === 'object' && module.exports;
  var FL = NODE ? require('../layout/first_layout.js') : root.first_layout;
  var LAY = NODE ? require('../layout/layout.js') : root.layout;
  // the text parsed through cdrender.parse where it is loaded (the notes' XHTML titles renamed: Chromium walks the
  // document at each one, a minute on Recon2), else as it is; the document is only read here
  function xmlDoc(t, opt) {
    var C = typeof module === 'object' && module.exports ? require('./cdrender.js') : root.cdrender, DP = (opt && opt.DOMParser) || root.DOMParser;
    return C && C.parse ? C.parse(t, DP) : new DP().parseFromString(t, 'application/xml');
  }
  var L3 = 'http://www.sbml.org/sbml/level3/version1/layout/version1', L2 = 'http://projects.eml.org/bcb/sbml/level2';
  var MAX = 800;   // species and reactions: a first layout of more would hold the page too long (Stanford 2013's 580, with its copies of common molecules: 4 s)
  var SIMPLE = { '0000247': 1, '0000327': 1, '0000299': 1, '0000298': 1 };   // simple chemicals: a smaller box

  function kids(el, name) { var o = []; for (var c = el ? el.firstChild : null; c; c = c.nextSibling) if (c.nodeType === 1 && c.localName === name) o.push(c); return o; }
  function kid(el, name) { return kids(el, name)[0] || null; }
  function attr(el, a) { if (el.hasAttribute(a)) return el.getAttribute(a); for (var i = 0; i < el.attributes.length; i++) if (el.attributes[i].localName === a) return el.attributes[i].value; return null; }
  function inList(el, list, item) { var l = kid(el, list); return l ? kids(l, item) : []; }

  function has(text) { return /<([\w.-]+:)?listOfLayouts[\s>\/]/.test(text); }
  function chebis(el) {   // the ChEBI identifiers the species is (bqbiol:is), never those it has as parts
    var ann = kid(el, 'annotation'), out = [];
    if (!ann) return out;
    var walk = function (e) {
      for (var c = e.firstChild; c; c = c.nextSibling) {
        if (c.nodeType !== 1) continue;
        if (c.localName === 'is' && /biology-qualifiers/.test(c.namespaceURI || '')) {
          var lis = c.getElementsByTagNameNS ? c.getElementsByTagNameNS('*', 'li') : [];
          for (var i = 0; i < lis.length; i++) {
            var m = /chebi[^0-9]*?(\d+)\s*$/i.exec(decodeURIComponent(attr(lis[i], 'resource') || ''));
            if (m) out.push('CHEBI:' + m[1]);
          }
        } else walk(c);
      }
    };
    walk(ann);
    return out;
  }
  function size(name, simple) {
    var n = String(name || '').length;
    return simple ? { w: Math.max(40, Math.min(240, Math.round(6.5 * n + 18))), h: 26 } : { w: Math.max(60, Math.min(320, Math.round(7 * n + 22))), h: 34 };
  }
  function model(text, opt) {
    var doc = xmlDoc(text.replace(/^﻿/, ''), opt);
    var sb = doc.documentElement, m = sb ? kid(sb, 'model') : null;
    if (!m) throw new Error('no model in this SBML file');
    var out = { level: +(attr(sb, 'level') || 3), species: [], reactions: [], influences: [], compartments: [], ids: {} };
    var all = doc.getElementsByTagName('*');
    for (var i = 0; i < all.length; i++) { var id = attr(all[i], 'id'); if (id) out.ids[id] = 1; }
    inList(m, 'listOfCompartments', 'compartment').forEach(function (c) { out.compartments.push({ id: attr(c, 'id'), outside: attr(c, 'outside') }); });
    inList(m, 'listOfSpecies', 'species').forEach(function (s) {
      var name = attr(s, 'name') || attr(s, 'id'), term = (attr(s, 'sboTerm') || '').replace(/^SBO:/, '');
      var z = size(name, SIMPLE[term]);
      out.species.push({ id: attr(s, 'id'), name: name, compartment: attr(s, 'compartment'), ids: chebis(s), w: z.w, h: z.h, sbo: term });
    });
    out.species.forEach(function (s) { if (FL.commonOf(s) && !SIMPLE[s.sbo]) { var z = size(s.name, true); s.w = z.w; s.h = z.h; } });
    inList(m, 'listOfReactions', 'reaction').forEach(function (r) {
      var refs = function (list, item) { return inList(r, list, item).map(function (e) { return { species: attr(e, 'species'), ref: attr(e, 'id') }; }); };
      out.reactions.push({ id: attr(r, 'id'), reactants: refs('listOfReactants', 'speciesReference'), products: refs('listOfProducts', 'speciesReference'),
        modifiers: refs('listOfModifiers', 'modifierSpeciesReference') });
    });
    inList(m, 'listOfQualitativeSpecies', 'qualitativeSpecies').forEach(function (q) {   // SBML-qual: activities, joined by influences
      var name = attr(q, 'name') || attr(q, 'id'), z = size(name, false);
      out.species.push({ id: attr(q, 'id'), name: name, compartment: attr(q, 'compartment'), ids: [], w: z.w, h: z.h, qual: true });
    });
    inList(m, 'listOfTransitions', 'transition').forEach(function (t, k) {
      var ins = inList(t, 'listOfInputs', 'input'), outs = inList(t, 'listOfOutputs', 'output');
      ins.forEach(function (a) { outs.forEach(function (b) {
        out.influences.push({ id: (attr(t, 'id') || 't' + k), source: attr(a, 'qualitativeSpecies'), target: attr(b, 'qualitativeSpecies'), sign: attr(a, 'sign') || '' });
      }); });
    });
    return out;
  }

  // the layout written as the file's level writes it
  function layoutXml(M, P, l3, pre) {
    var p = l3 ? pre + ':' : '', a = function (n, v) { return ' ' + p + n + '="' + String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;') + '"'; };
    var bb = function (b, id) { return '<' + p + 'boundingBox' + (id ? a('id', id) : '') + '><' + p + 'position' + a('x', b.x) + a('y', b.y) + '/><' + p + 'dimensions' + a('width', b.w) + a('height', b.h) + '/></' + p + 'boundingBox>'; };
    var taken = Object.assign({}, M.ids), nid = function (base) { var k = base, n = 1; while (taken[k]) k = base + '_' + (++n); taken[k] = 1; return k; };
    var gid = {}; P.glyphs.forEach(function (g) { gid[g.id] = nid(g.id); }); P.sinks.forEach(function (g) { gid[g.id] = nid(g.id); });
    var qual = {}; M.species.forEach(function (s) { if (s.qual) qual[s.id] = 1; });
    var o = [];
    o.push(l3 ? '<' + p + 'listOfLayouts xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' : '<listOfLayouts xmlns="' + L2 + '" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">');
    o.push('<' + p + 'layout' + a('id', nid('first_layout')) + '><' + p + 'dimensions' + a('width', P.width) + a('height', P.height) + '/>');
    if (P.compartments.length) {
      o.push('<' + p + 'listOfCompartmentGlyphs>');
      P.compartments.forEach(function (c) { o.push('<' + p + 'compartmentGlyph' + a('id', nid('fl_' + c.id)) + a('compartment', c.id) + '>' + bb(c) + '</' + p + 'compartmentGlyph>'); });
      o.push('</' + p + 'listOfCompartmentGlyphs>');
    }
    var sg = P.glyphs.filter(function (g) { return !qual[g.species]; }), gg = P.glyphs.filter(function (g) { return qual[g.species]; });
    if (sg.length || P.sinks.length) {
      o.push('<' + p + 'listOfSpeciesGlyphs>');
      sg.forEach(function (g) { o.push('<' + p + 'speciesGlyph' + a('id', gid[g.id]) + a('species', g.species) + '>' + bb(g) + '</' + p + 'speciesGlyph>'); });
      P.sinks.forEach(function (g) { o.push('<' + p + 'speciesGlyph' + a('id', gid[g.id]) + '>' + bb(g) + '</' + p + 'speciesGlyph>'); });   // a source or sink: no species
      o.push('</' + p + 'listOfSpeciesGlyphs>');
    }
    if (P.processes.length) {
      var byR = {}; P.lines.forEach(function (l) { (byR[l.reaction] = byR[l.reaction] || []).push(l); });
      var sinkOf = {}; P.sinks.forEach(function (k) { (sinkOf[k.reaction] = sinkOf[k.reaction] || []).push(k); });
      o.push('<' + p + 'listOfReactionGlyphs>');
      P.processes.forEach(function (r) {
        o.push('<' + p + 'reactionGlyph' + a('id', nid('fl_' + r.reaction)) + a('reaction', r.reaction) + '>' + bb(r) + '<' + p + 'listOfSpeciesReferenceGlyphs>');
        (byR[r.reaction] || []).forEach(function (l) {
          o.push('<' + p + 'speciesReferenceGlyph' + a('id', nid(l.glyph + '_' + l.role)) + (l.ref ? a('speciesReference', l.ref) : '') + a('speciesGlyph', gid[l.glyph]) + a('role', l.role) + '/>');
        });
        (sinkOf[r.reaction] || []).forEach(function (k) { o.push('<' + p + 'speciesReferenceGlyph' + a('id', nid(k.id + '_line')) + a('speciesGlyph', gid[k.id]) + a('role', k.role) + '/>'); });
        o.push('</' + p + 'listOfSpeciesReferenceGlyphs></' + p + 'reactionGlyph>');
      });
      o.push('</' + p + 'listOfReactionGlyphs>');
    }
    if (gg.length) {   // SBML-qual: one general glyph per qualitative species (as CaSQ writes them); their lines come from the transitions
      o.push('<' + p + 'listOfAdditionalGraphicalObjects>');
      gg.forEach(function (g) { o.push('<' + p + 'generalGlyph' + a('id', gid[g.id]) + a('reference', g.species) + '>' + bb(g) + '</' + p + 'generalGlyph>'); });
      o.push('</' + p + 'listOfAdditionalGraphicalObjects>');
    }
    o.push('</' + p + 'layout></' + p + 'listOfLayouts>');
    return o.join('\n');
  }

  // where the model's own children start and end in the text (a scan of its tags, comments and CDATA aside)
  var TAG = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<!(?!--)[^>]*>|<(\/?)([\w.:-]+)(?:"[^"]*"|'[^']*'|[^'">])*?(\/?)>/g;   // a > inside a quoted value is no end
  function modelParts(text) {
    var m, depth = 0, modelAt = -1, out = { open: -1, children: [], close: -1 }, cur = null;
    TAG.lastIndex = 0;
    while ((m = TAG.exec(text))) {
      if (!m[2]) continue;
      var local = m[2].split(':').pop(), end = m.index + m[0].length;
      if (m[1]) {   // a closing tag
        depth--;
        if (modelAt >= 0 && depth === modelAt) { out.close = m.index; break; }
        if (cur && depth === modelAt + 1) { cur.end = end; cur = null; }
        continue;
      }
      if (modelAt < 0 && local === 'model') { modelAt = depth; out.open = end; if (!m[3]) depth++; else return out; continue; }
      if (modelAt >= 0 && depth === modelAt + 1) { cur = { name: local, start: m.index, end: end }; out.children.push(cur); if (m[3]) cur = null; }
      if (!m[3]) depth++;
    }
    return out;
  }
  function add(text, opt) {
    var M = model(text, opt), l3 = M.level >= 3;
    if (!M.species.length) throw new Error('no species in this SBML file: nothing to draw');
    var size0 = M.species.length + M.reactions.length;
    if (size0 > MAX) throw new Error('no layout in this SBML file, and too large for a first layout (' + M.species.length + ' species, ' + M.reactions.length + ' reactions; up to ' + MAX + ' in all)');
    var P = FL.place(M, { layout: LAY, DOMParser: (opt && opt.DOMParser) || root.DOMParser, stage: opt && opt.stage, settings: opt && opt.settings });
    var root0 = /<([\w.-]+:)?sbml\b(?:"[^"]*"|'[^']*'|[^'">])*>/.exec(text), declared = root0 ? new RegExp('xmlns:([\\w.-]+)\\s*=\\s*["\']' + L3.replace(/[.\/]/g, '\\$&') + '["\']').exec(root0[0]) : null;
    var xml = layoutXml(M, P, l3, declared ? declared[1] : 'layout'), parts = modelParts(text), out;
    if (parts.open < 0 || parts.close < 0) throw new Error('no model in this SBML file');
    if (l3) {   // the package declared on the root, its layouts last in the model
      out = text.slice(0, parts.close) + xml + '\n' + text.slice(parts.close);
      if (root0 && !declared) {
        var at = root0.index + root0[0].length - 1;
        out = out.slice(0, at) + ' xmlns:layout="' + L3 + '" layout:required="false"' + out.slice(at);
      }
    } else {   // Level 2: in the model's annotation, made after its notes where it has none
      var ann = parts.children.filter(function (c) { return c.name === 'annotation'; })[0];
      if (ann && text.slice(ann.start, ann.end).slice(-2) === '/>') {   // <annotation/>: opened and closed round the layout
        out = text.slice(0, ann.start) + text.slice(ann.start, ann.end - 2).replace(/\s+$/, '') + '>\n' + xml + '\n</' + text.slice(ann.start + 1, ann.end).split(/[\s\/>]/)[0] + '>' + text.slice(ann.end);
      } else if (ann) {
        var closeAt = text.lastIndexOf('</', ann.end - 1);
        out = text.slice(0, closeAt) + xml + '\n' + text.slice(closeAt);
      } else {
        var notes = parts.children.filter(function (c) { return c.name === 'notes'; })[0];
        var at2 = notes ? notes.end : parts.open;
        out = text.slice(0, at2) + '\n<annotation>\n' + xml + '\n</annotation>' + text.slice(at2);
      }
    }
    var copies = P.glyphs.filter(function (g) { return g.copy; }).length;
    var msgs = [['added', 'a first layout: ' + P.glyphs.length + ' species glyphs' + (copies ? ' (' + copies + ' copies of common molecules)' : '') + ', ' + P.processes.length + ' reactions']];
    if (P.compartmentsLeftOut) msgs.push(['left out', 'compartment boxes: ' + P.compartmentsLeftOut + ' (their species could not be kept apart)']);
    return { text: out, placed: P, messages: msgs };
  }

  var api = { has: has, add: add, model: model };
  if (NODE) module.exports = api; else root.sbml_first = api;
  if (NODE && require.main === module) {   // node sbml_first.js <in> <out> [--stage=0|1|2|3|4]: the site's build (sbml_group.py); a file with a layout copied as it is
    var fs = require('fs'), t = fs.readFileSync(process.argv[2], 'utf8'), st = /^--stage=(\d+)$/.exec(process.argv[4] || '');
    fs.writeFileSync(process.argv[3], has(t) || /<(?:\w+:)?modelDisplay\b/.test(t) ? t : add(t, { DOMParser: require('@xmldom/xmldom').DOMParser, stage: st ? +st[1] : undefined }).text);
  }
})(typeof window !== 'undefined' ? window : globalThis);
