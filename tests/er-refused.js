// Every SBGN-ML map in the Entity Relationship language is refused in one sentence that names the languages read:
// libsbgn 0.2 files (language="entity relationship") and libsbgn 0.3 files (version naming sbgn.er), from the editor test
// files; a Process Description map is not taken for one.
// Run: node tests/er-refused.js <editor-test-files>/test-files
var fs = require('fs'), path = require('path');
var RF = require('../renderers/converter/refusals.js');
var dir = process.argv[2];
if (!dir) { console.log('usage: node tests/er-refused.js <test-files folder>'); process.exit(2); }
var SAID = 'Entity Relationship maps are not read; Process Description and Activity Flow are';
var bad = 0, n = 0;
['libsbgn/er', 'ours/er-refused'].forEach(function (sub) {
  fs.readdirSync(path.join(dir, sub)).filter(function (f) { return /\.sbgn$/.test(f); }).forEach(function (f) {
    n++;
    var got = RF.erMap(fs.readFileSync(path.join(dir, sub, f), 'utf8'));
    if (got !== SAID) { bad++; console.log('WRONG ' + sub + '/' + f + ': ' + got); }
  });
});
var pd = RF.erMap('<sbgn><map id="m" version="http://identifiers.org/combine.specifications/sbgn.pd.level-1.version-2"><glyph/></map></sbgn>');
if (pd !== null) { bad++; console.log('WRONG a Process Description map taken for Entity Relationship'); }
console.log(bad ? bad + ' wrong' : 'all ok (' + n + ' Entity Relationship files)');
process.exit(bad ? 1 : 0);
