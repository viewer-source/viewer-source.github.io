// The untouched-elements check: given a map's text before and after a change, and the ids the change was meant to touch,
// every other element with an id (a node, an edge, a glyph, an arc, a species, an alias, a reaction) compares equal:
// its own text, attributes in their order, with the elements inside it that have ids of their own left out (each is
// compared by itself), so a member moved inside a complex touches the member and not the complex, nor does a touched
// element added to it or taken out of it (its place among the others is not compared). An indent changed is seen;
// what the parser evens out is not (quotes, an entity written another way, <c/> for <c></c>, spaces between attributes):
// a writer that keeps the file byte for byte is checked by comparing the texts themselves. The text outside
// every element with an id (the file's header, its lists) is compared as the element '' and is touched only when ''
// is named; so is the declaration before the root, compared as written. Format-free: GraphML, SBGN-ML and CellDesigner alike.
//   var U = require('./lib/untouched.js');
//   U.diff(before, after, touched, opt) -> [] when nothing else changed, else one line per difference
//     touched: an array of ids, or a function (id) -> true for an id the change may touch (added and removed ids too)
//     opt.DOMParser: a DOMParser (default @xmldom/xmldom's)
//   U.elements(text, opt) -> { id: own text } (an id met again is keyed id#2, id#3, ...); the object is shared with
//     the next call on the same text, read only
var X = require('@xmldom/xmldom');
function own(el, S) {   // the element as text, its id'd descendants as a mark in their place: swapped in for the print and back, no copy
  var swaps = [];
  (function cut(n) {
    for (var k = n.firstChild; k; k = k.nextSibling) {
      if (k.nodeType !== 1) continue;
      if (k.getAttribute('id')) { var m = el.ownerDocument.createComment('#' + k.getAttribute('id')); n.replaceChild(m, k); swaps.push([n, m, k]); k = m; }
      else cut(k);
    }
  })(el);
  var out = S.serializeToString(el);
  for (var i = swaps.length - 1; i >= 0; i--) swaps[i][0].replaceChild(swaps[i][2], swaps[i][1]);
  return out;
}
var seenTexts = [];   // the last few texts read, with their parser: a text compared again (the same before for every edit of a file) is read once
function elements(text, opt) {
  var key = String(text), dp = (opt && opt.DOMParser) || X.DOMParser;
  for (var i = 0; i < seenTexts.length; i++) if (seenTexts[i].dp === dp && seenTexts[i].text === key) return seenTexts[i].out;
  var out = read(key, dp);
  seenTexts.unshift({ text: key, dp: dp, out: out }); if (seenTexts.length > 4) seenTexts.pop();
  return out;
}
function read(text, DP) {   // what elements answers, read from the text
  var S = new X.XMLSerializer();
  var d = new DP().parseFromString(String(text).replace(/^﻿/, ''), 'application/xml'), out = {}, seen = {};
  (function walk(n) {
    Array.prototype.forEach.call(n.childNodes, function (k) {
      if (k.nodeType !== 1) return;
      var id = k.getAttribute('id');
      if (id) { seen[id] = (seen[id] || 0) + 1; out[seen[id] > 1 ? id + '#' + seen[id] : id] = own(k, S); }
      walk(k);
    });
  })(d);
  out[''] = own(d.documentElement, S);
  return out;
}
function diff(before, after, touched, opt) {
  var may = (function (t) { return function (id) { id = id.replace(/#\d+$/, ''); return typeof t === 'function' ? t(id) : t.indexOf(id) >= 0; }; })(touched || []);   // a second element of one id (a render colour and a glyph both c1) by its id
  var A = elements(before, opt), B = elements(after, opt), out = [];
  var mine = function (t) { return t.replace(/\s*<!--#([^]*?)-->/g, function (all, id) { return may(id) ? '' : all; }); };   // a touched element added, taken out or moved in it, with the indent before it
  var pro = function (t) { var m = /<[^?!]/.exec(String(t).replace(/^\ufeff/, '')); return m ? String(t).replace(/^\ufeff/, '').slice(0, m.index) : ''; };   // the declaration and what stands before the root, as written
  if (!may('') && pro(before) !== pro(after)) out.push('the text before the root element: changed' + first(pro(before), pro(after)));
  Object.keys(A).forEach(function (id) {
    if (may(id)) return;
    if (!(id in B)) out.push((id || 'the file outside its elements') + ': removed');
    else if (mine(A[id]) !== mine(B[id])) out.push((id || 'the file outside its elements') + ': changed' + first(A[id], B[id]));
  });
  Object.keys(B).forEach(function (id) { if (!(id in A) && !may(id)) out.push(id + ': added'); });
  return out;
}
function first(a, b) {   // where two texts part, shortened
  var c = 0; while (c < a.length && a[c] === b[c]) c++;
  var cut = function (s) { return s.slice(Math.max(0, c - 40), c + 60).replace(/\s+/g, ' '); };
  return ' (before: ' + cut(a) + ' | now: ' + cut(b) + ')';
}
module.exports = { diff: diff, elements: elements };
