// An image given to a glyph of an SBGN-ML file whose images' render information carries a prefix (libsbgn's Java writer
// writes ns1:renderInformation, ns1:style, ns1:idList): the new style, its g and its image are written with that prefix,
// so they are Render elements and not SBGN-ML ones; both glyphs read back with their image. Also an SBGN-ML file whose
// own elements carry a prefix (s:), with no render information yet: the extension in the map's prefix, Render by its
// namespace.
//   node tests/sbgn-images-prefixed.js
var path = require('path'), here = path.join(__dirname, '..');
var se = require(path.join(here, 'renderers/converter/sbgn_edit.js'));
var DP = require('@xmldom/xmldom').DOMParser, opt = { DOMParser: DP }, bad = 0;
var NS = 'http://sbgn.org/libsbgn/0.3', RNS = 'http://www.sbml.org/sbml/level3/version1/render/version1';
var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
var glyphs = function (p) { return '    <' + p + 'glyph class="macromolecule" id="a"><' + p + 'label text="A"/><' + p + 'bbox x="0" y="0" w="60" h="40"/></' + p + 'glyph>\n' +
  '    <' + p + 'glyph class="macromolecule" id="b"><' + p + 'label text="B"/><' + p + 'bbox x="100" y="0" w="60" h="40"/></' + p + 'glyph>\n'; };
var java = '<?xml version="1.0" encoding="UTF-8"?>\n<sbgn xmlns="' + NS + '" xmlns:ns1="' + RNS + '">\n  <map id="m" language="process description">\n' +
  '    <extension>\n      <ns1:renderInformation ns1:id="images">\n        <ns1:listOfStyles>\n' +
  '          <ns1:style ns1:id="image_1" ns1:idList="a">\n            <ns1:g>\n              <ns1:image ns1:x="0" ns1:y="0" ns1:width="100%" ns1:height="100%" ns1:href="one.png"/>\n            </ns1:g>\n          </ns1:style>\n' +
  '        </ns1:listOfStyles>\n      </ns1:renderInformation>\n    </extension>\n' + glyphs('') + '  </map>\n</sbgn>\n';
var pre = '<?xml version="1.0" encoding="UTF-8"?>\n<s:sbgn xmlns:s="' + NS + '">\n  <s:map id="m" language="process description">\n' + glyphs('s:') + '  </s:map>\n</s:sbgn>\n';
var stray = function (t) {   // elements inside a render information not in Render's namespace, and extensions not in SBGN-ML's
  var d = new DP().parseFromString(t, 'text/xml'), out = [];
  Array.prototype.forEach.call(d.getElementsByTagName('*'), function (e) {
    var p = e.parentNode, inR = false; while (p && p.nodeType === 1) { if (p.localName === 'renderInformation') inR = true; p = p.parentNode; }
    if ((inR || e.localName === 'renderInformation') && e.namespaceURI !== RNS) out.push(e.tagName);
    if (e.localName === 'extension' && e.namespaceURI !== NS) out.push(e.tagName);
  });
  return out;
};
[['a prefixed render information (libsbgn Java)', java, 'b', 'two.png', { a: 'one.png', b: 'two.png' }],
 ['a prefixed render information, the same image', java, 'b', 'one.png', { a: 'one.png', b: 'one.png' }],
 ['a prefixed SBGN-ML file, no render information', pre, 'a', 'one.png', { a: 'one.png' }]].forEach(function (k) {
  var w = se.setImage(k[1], [k[2]], k[3], opt), s = stray(w);
  ok(k[0] + ': every new element in its namespace', !s.length, s.join(', ') + '\n' + w);
  var got = {}; se.imagesOf(w, opt).forEach(function (x) { got[x.id] = x.href; });
  ok(k[0] + ': read back, the images as given', JSON.stringify(got) === JSON.stringify(k[4]), JSON.stringify(got));
});
console.log(bad ? bad + ' WRONG' : 'all ok'); process.exit(bad ? 1 : 0);
