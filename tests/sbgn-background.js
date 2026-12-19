// A background image under an SBGN-ML map (sbgn_edit imagesOf, yrender images; the map's drawing extension
// <drawing xmlns=DRAWING><background href x y w h/></drawing>, as SBGN-ML has no element for it), on a small map:
//   1. imagesOf gives it first, { id: '#background', href, box }, beside a glyph's image; none without one, none with
//      a box of no size;
//   2. yrender draws it first, under every node, at its box, in a group data-bg taking no pointer events, and counts its
//      box for the picture's size; without an address for it, or without its box, the map as before;
//   3. the writers keep it: an edit through the GraphML written back (write), an image put on a glyph and taken off
//      (setImage), a choice ticked (setChoice), circles set and taken off (setCircles): the element byte for byte;
//   3b. the editor's GraphML holds its box as the graph's property Background (backgroundIn), which the shift out of
//      negative places moves (graphml_edit shift) and the writer puts back into the element (backgroundOut);
//   4. the build's renderer (render.js images) draws it from a picture beside the map;
//   5. a pack (minerva.js packPlan, packEntries: the MINERVA zip and the COMBINE archive) takes it with its box, an SVG
//      named as it is renamed to its PNG in the map packed, the picture in glyphs/.
//   node tests/sbgn-background.js
var fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
var here = path.join(__dirname, '..'), se = require(path.join(here, 'renderers/converter/sbgn_edit.js')), sr = require(path.join(here, 'renderers/converter/sbgnml_read.js'));
var yr = require(path.join(here, 'renderers/yrender/yrender.js'));
var DP = require('@xmldom/xmldom').DOMParser, opt = { DOMParser: DP };
var fails = 0, ok = function (c, what) { console.log((c ? 'ok   ' : 'FAIL ') + what); if (!c) fails++; };
var BG = '<drawing xmlns="https://viewer-source.github.io/ns/drawing"><background href="glyphs/bands.png" x="-50" y="-40" w="600" h="400"/></drawing>';
var MAP = '<?xml version="1.0" encoding="UTF-8"?>\n<sbgn xmlns="http://sbgn.org/libsbgn/0.3">\n  <map id="m" language="process description">\n    <extension>\n      ' + BG + '\n    </extension>\n' +
  '    <glyph id="a" class="macromolecule"><label text="A"/><bbox x="100" y="100" w="60" h="40"/></glyph>\n' +
  '    <glyph id="b" class="macromolecule"><label text="B"/><bbox x="300" y="100" w="60" h="40"/></glyph>\n' +
  '    <glyph id="p" class="process" orientation="horizontal"><bbox x="220" y="112" w="16" h="16"/><port id="p.1" x="212" y="120"/><port id="p.2" x="244" y="120"/></glyph>\n' +
  '    <arc id="c" class="consumption" source="a" target="p.1"><start x="160" y="120"/><end x="212" y="120"/></arc>\n' +
  '    <arc id="r" class="production" source="p.2" target="b"><start x="244" y="120"/><end x="300" y="120"/></arc>\n  </map>\n</sbgn>\n';
var conv = function (t) { return sr.graphml(t, opt).text; };

// 1
var L = se.imagesOf(MAP, opt);
ok(L.length === 1 && L[0].id === '#background' && L[0].href === 'glyphs/bands.png' && L[0].box.join(' ') === '-50 -40 600 400', '1. imagesOf gives the background with its box');
var withImg = se.setImage(MAP, ['a'], 'glyphs/a.png', opt), L2 = se.imagesOf(withImg, opt);
ok(L2.length === 2 && L2[0].id === '#background' && L2[1].id === 'a' && L2[1].href === 'glyphs/a.png', '1. first, beside a glyph\'s image');
ok(se.imagesOf(MAP.replace(BG, '<drawing xmlns="https://viewer-source.github.io/ns/drawing"/>'), opt).length === 0, '1. none without one');
ok(se.imagesOf(MAP.replace('w="600"', 'w="0"'), opt).length === 0, '1. none with a box of no size');

// 2
var g = conv(MAP), f = function (id) { return id === '#background' ? 'data:image/png;base64,AA' : null; };
f.background = L[0].box;
var s = yr.render(g, { classes: true, groups: true, sbgn: true, DOMParser: DP, images: f }).svg;
var at = s.indexOf('<g data-bg="1"><image href="data:image/png;base64,AA" x="-50" y="-40" width="600" height="400" preserveAspectRatio="none" pointer-events="none"/></g>');
ok(at > 0 && at < s.indexOf('data-n="a"') && at < s.indexOf('data-e="c"'), '2. drawn first, under every node and line, at its box');
var size = function (t) { var m = t.match(/<svg[^>]* width="(\d+)" height="(\d+)"/); return [+m[1], +m[2]]; };
var plain = yr.render(g, { classes: true, groups: true, sbgn: true, DOMParser: DP }).svg;
ok(size(s)[0] >= 600 && size(s)[1] >= 400 && size(plain)[0] < 600, '2. its box counts for the picture\'s size (' + size(s) + ' against ' + size(plain) + ')');
var f2 = function () { return null; }; f2.background = L[0].box;
ok(yr.render(g, { classes: true, groups: true, sbgn: true, DOMParser: DP, images: f2 }).svg === plain, '2. no address for it: the map as before');
ok(yr.render(g, { classes: true, groups: true, sbgn: true, DOMParser: DP, images: function (id) { return id === '#background' ? 'x' : null; } }).svg === plain, '2. no box: the map as before');

// 3
var has = function (t) { return t.indexOf('<background href="glyphs/bands.png" x="-50" y="-40" w="600" h="400"/>') > 0; };
var moved = g.replace(/(<y:Geometry [^>]*?)x="100(\.0)?"/, '$1x="120"');
var w = se.write(MAP, moved, opt);
ok(w !== MAP && has(w) && /<bbox x="120"/.test(w), '3. an edit written back keeps it');
ok(has(withImg) && has(se.setImage(withImg, ['a'], null, opt)), '3. an image put on a glyph and taken off keeps it');
ok(has(se.setChoice(MAP, 'association', 'on', opt)), '3. a choice ticked keeps it');
var circ = se.setCircles(MAP, [{ id: 'circle1', x: 230, y: 120, r: 80, m: ['a', 'p', 'b'] }], opt);
ok(/<background href="glyphs\/bands.png" x="-50" y="-40" w="600" h="400"\/>/.test(circ) && /<circle id="circle1"/.test(circ), '3. circles set keep it');
ok(/<background /.test(se.setCircles(circ, [], opt)), '3. circles taken off keep it');
// 3b. the editor's GraphML carries its box (graph property Background), moved with the map out of negative places
var GE = require(path.join(here, 'renderers/converter/graphml_edit.js'));
var ge = se.graphml(MAP, g, opt);
ok(JSON.stringify(se.graphmlBackground(ge, opt)) === '[-50,-40,600,400]', '3b. the editor\'s GraphML holds its box');
ok(se.write(MAP, ge, opt) === MAP && se.graphml(MAP, ge, opt) === ge, '3b. written back as it was, read again the same');
var gs = GE.shift(ge, 160, 80), ws = se.write(MAP, gs, opt);
ok(/<background href="glyphs\/bands.png" x="110" y="40" w="600" h="400"\/>/.test(ws) && /<bbox x="260(\.0)?" y="180(\.0)?"/.test(ws), '3b. a shift of the map moves it with the glyphs (' + (ws.match(/<background [^>]*>/) || [''])[0] + ')');
ok(JSON.stringify(se.graphmlBackground(se.graphml(ws, gs, opt), opt)) === '[110,40,600,400]', '3b. the file written read back at the new place');
var noBg = MAP.replace(BG, ''), gn = se.graphml(noBg, conv(noBg), opt);
ok(gn.indexOf('"Background"') < 0 && se.write(noBg, gn, opt) === noBg, '3b. a map without one: no property, written as it was');

// 4
var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sbgn-bg-'));
fs.mkdirSync(path.join(dir, 'glyphs'));
fs.writeFileSync(path.join(dir, 'm.sbgn'), MAP);
fs.writeFileSync(path.join(dir, 'glyphs', 'bands.svg'), '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="#F0D1F0"/></svg>');
fs.writeFileSync(path.join(dir, 'm.graphml'), g);
var out = cp.execFileSync('node', [path.join(here, 'renderers/render.js')], { input: JSON.stringify({ kind: 'yed', src: path.join(dir, 'm.graphml'), sbgn: true, groups: true, images: path.join(dir, 'm.sbgn') }) + '\n', env: Object.assign({}, process.env, { NODE_PATH: path.join(here, 'node_modules') }) }).toString();
var r = JSON.parse(out.split('\n')[0]);
ok(r.svg && /<g data-bg="1"><image href="data:image\/svg\+xml;base64,/.test(r.svg), '4. the build draws it from the picture beside the map');
fs.rmSync(dir, { recursive: true, force: true });

// 5
var es = require('esbuild'), src = es.buildSync({ entryPoints: [path.join(here, 'editor', 'src', 'minerva.js')], bundle: true, format: 'cjs', write: false }).outputFiles[0].text;
var mod = { exports: {} }; new Function('module', 'exports', src)(mod, mod.exports); var Mi = mod.exports;
var maps = [{ path: 'm.xml', text: MAP.replace('glyphs/bands.png', 'glyphs/bands.svg'), title: 'm' }], plan = Mi.packPlan(maps);
var n = plan.filter(function (q) { return q.name === 'glyphs/bands.png'; })[0];
ok(n && n.box && n.box.join(' ') === '600 400' && /<background href="glyphs\/bands.png"/.test(maps[0].text), '5. planned with its box, the SVG named as its PNG in the map packed');
var e = Mi.packEntries(maps.map(function (m) { return { path: m.path, text: m.text }; }), { 'glyphs/bands.png': new Uint8Array([137, 80, 78, 71]) }, {}, []);
var names = e.entries.map(function (x) { return x.name || x[0] || x.path; });
ok(JSON.stringify(names).indexOf('glyphs/bands.png') >= 0, '5. packed with the picture in glyphs/ (' + JSON.stringify(names) + ')');
console.log(fails ? fails + ' FAILED' : 'all ok');
process.exit(fails ? 1 : 0);
