// Hidden elements (editor/src/hidden.js; book page Hidden elements): the check alone, under Node, on made-up maps.
//   node tests/hidden.js
var path = require('path');
(async function () {
  var H = await import(path.join(__dirname, '..', 'editor', 'src', 'hidden.js'));
  var bad = 0, ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + JSON.stringify(more) : '')); };
  var it = function (kind, sig, box, z, up) { return { kind: kind, sig: sig, box: box, z: z, up: up == null ? null : up }; };
  // 1. two copies on one place, a third one grid step off: one stack of two, back to front
  var r = H.findHidden([it('P', 'COX-1', [10, 10, 80, 40], 0), it('P', 'COX-1', [10, 10, 80, 40], 2), it('P', 'COX-1', [18, 18, 80, 40], 1)]);
  ok('stacked copies found, the one off its place left out', r.stacks.length === 1 && r.stacks[0].join() === '0,1' && !r.covered.length, r);
  // 2. within half a unit is the same place; one unit off is not
  ok('half a unit off: the same place', H.findHidden([it('P', 'a', [0, 0, 80, 40], 0), it('P', 'a', [0.4, 0.3, 80, 40], 1)]).stacks.length === 1);
  ok('a cover reaching just past a grid line (its corner a cell up and left): found', H.findHidden([it('P', 'a', [199.8, 399.8, 20, 20], 0), it('C', 'b', [200.1, 400.1, 60, 60], 1)]).covered.length === 1);
  r = H.findHidden([0, 0.4, 0.8, 1.2].map(function (x, k) { return it('P', 'a', [x, 0, 80, 40], k); }));
  ok('copies 0.4 apart in a row: no chain wider than half a unit', r.stacks.every(function (g) { var xs = g.map(function (i) { return [0, 0.4, 0.8, 1.2][i]; }); return Math.max.apply(null, xs) - Math.min.apply(null, xs) <= 0.5; }), r.stacks);
  ok('a fifth of a unit apart across a whole number (Recon2 hepcoa[m]): the same place', H.findHidden([it('P', 'a', [1482.457, 7388.9, 70, 25], 0), it('P', 'a', [1482.668, 7388.794, 70, 25], 1)]).stacks.length === 1);
  r = H.findHidden([it('P', 'a', [0, 0, 80, 40], 0), it('P', 'a', [1, 0, 80, 40], 1)]);
  ok('one unit off: not a stack, and not covered (it shows)', !r.stacks.length && !r.covered.length, r);
  // 3. another name on the same place: the one behind is covered, not a stack
  r = H.findHidden([it('P', 'a', [0, 0, 80, 40], 0), it('P', 'b', [0, 0, 80, 40], 1)]);
  ok('another name on the same place: covered', !r.stacks.length && r.covered.length === 1 && r.covered[0].join() === '0,1', r);
  // 4. a small element wholly under a larger one drawn in front; the same drawn behind it shows
  ok('wholly under one in front: covered', H.findHidden([it('S', 'PI3P', [100, 10, 70, 25], 0), it('P', 'LC3B', [90, 5, 180, 45], 1)]).covered.length === 1);
  ok('in front of the larger one: shows', !H.findHidden([it('S', 'PI3P', [100, 10, 70, 25], 1), it('P', 'LC3B', [90, 5, 180, 45], 0)]).covered.length);
  ok('partly under: shows', !H.findHidden([it('S', 'PI3P', [250, 10, 70, 25], 0), it('P', 'LC3B', [90, 5, 180, 45], 1)]).covered.length);
  // 5. holders: a member inside its complex or compartment, at any depth, is no fault; a compartment in front of an
  //    element it does not hold is
  var cx = it('C', 'complex', [0, 0, 300, 200], 0), cp = it('K', 'cell', [-50, -50, 500, 400], 0);
  r = H.findHidden([cp, it('C', 'complex', [0, 0, 300, 200], 1, 0), it('P', 'm', [10, 10, 80, 40], 2, 1)]);
  ok('members inside their holders: nothing', !r.stacks.length && !r.covered.length, r);
  r = H.findHidden([it('P', 'nAChR', [10, 10, 80, 40], 0), it('K', 'cleft', [0, 0, 300, 200], 1)]);
  ok('a compartment drawn in front of an element it does not hold: covered', r.covered.length === 1, r);
  r = H.findHidden([it('K', 'endoplasmic reticulum', [200, 100, 1100, 960], 0), Object.assign(it('K', 'cytoplasm', [40, 40, 1580, 1180], 1), { open: true })]);
  ok('a compartment drawn in front with no fill (vitamin K map, cytoplasm round the ER): nothing', !r.covered.length, r);
  // 6. what is left out: a reaction's square, an empty box
  ok('a square left out', !H.findHidden([it('Q', '', [0, 0, 10, 10], 0), Object.assign(it('Q', '', [0, 0, 10, 10], 1), { skip: true })]).stacks.length);
  ok('an empty box left out', !H.findHidden([it('P', 'a', [0, 0, 0, 0], 0), it('P', 'a', [0, 0, 0, 0], 1)]).stacks.length);
  // 7. the case of 4 December: four places of 32 copies each, and the words said
  var items = [], names = ['COX-1', 'COX-1', 'aspirin', 'salicylate'], z = 0;
  names.forEach(function (n, p) { for (var k = 0; k < 32; k++) items.push(it('P' + p % 2, n, [p * 200, 0, 70, 40], z++)); });
  r = H.findHidden(items);
  ok('four places of 32', r.stacks.length === 4 && r.stacks.every(function (g) { return g.length === 32; }), r.stacks.map(function (g) { return g.length; }));
  var w = H.hiddenWords(r, function (i) { return items[i].sig; });
  ok('words: the names once each, no counts', /^Some elements lie under others, so nobody sees them: COX-1, (aspirin and salicylate|salicylate and aspirin)\./.test(w.text) && !/\d+ (copies|elements|places)/.test(w.text) && /right-click it and choose Remove hidden elements\.$/.test(w.text), w.text);
  ok('short words for Publish', /^elements hidden under others \(COX-1, /.test(w.short) && w.places === 4, w);
  ok('nothing hidden: no words', H.hiddenWords({ stacks: [], covered: [] }, function () { return ''; }) === null);
  // 8. time on a large map: 30,000 elements on a grid
  var big = [];
  for (var i = 0; i < 30000; i++) big.push(it('P', 'n' + i, [(i % 200) * 100, Math.floor(i / 200) * 60, 80, 40], i));
  var t0 = Date.now(); r = H.findHidden(big); var ms = Date.now() - t0;
  ok('30,000 elements in under 500 ms (' + ms + ' ms)', ms < 500 && !r.stacks.length && !r.covered.length);
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
