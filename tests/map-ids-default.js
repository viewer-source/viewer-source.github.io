// Map IDs on by default (book/map-identity.md, IDs on by default): every site has them unless it says map_ids: no.
// The page's MAP_IDS (atlas-app.html) and the build's count of maps shown with none (build.py) read the site's _config.yml the same way:
//   1. no map_ids line: IDs on
//   2. map_ids: yes (or true, or quoted): on
//   3. map_ids: no (or false, or quoted): off
//   4. a closed page (closed= on the include): off, unless map_ids="yes" on the include
// The Liquid line is played here as Jekyll fills it ({{ site.map_ids | jsonify }}: null, true, false or a string).
//   node tests/map-ids-default.js
var fs = require('fs'), path = require('path'), cp = require('child_process'), os = require('os');
var V = path.join(__dirname, '..'), bad = 0;
var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
var html = fs.readFileSync(path.join(V, '_includes', 'atlas-app.html'), 'utf8');
var line = (html.match(/^\s*var MAP_IDS = .*$/m) || [''])[0].replace(/\/\/.*$/, '');
ok('the page has its MAP_IDS line', !!line, 'none found');
var page = function (json, closed, inc) { return Function('CLOSED', line.replace('{{ site.map_ids | jsonify }}', json).replace('{{ include.map_ids | jsonify }}', inc || 'null') + '; return MAP_IDS;')(closed || ''); };
// Jekyll's YAML: yes and true are true, no and false are false, quoted words strings, no line nil (jsonify: null)
var cases = [['no line', 'null', true], ['map_ids: yes', 'true', true], ['map_ids: "yes"', '"yes"', true],
  ['map_ids: no', 'false', false], ['map_ids: "no"', '"no"', false], ['map_ids: "false"', '"false"', false]];
cases.forEach(function (c) { ok('page, ' + c[0] + ': IDs ' + (c[2] ? 'on' : 'off'), page(c[1]) === c[2], 'got ' + page(c[1])); });
ok('page, a closed page: IDs off', page('true', 'tests') === false);
ok('page, a closed page with map_ids="yes": IDs on', page('null', 'tests', '"yes"') === true);
ok('page, a closed page with map_ids="no": IDs off', page('true', 'tests', '"no"') === false);
// the build: the same reading of the same file
var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mapids-'));
var build = function (cfg) {
  fs.writeFileSync(path.join(dir, '_config.yml'), 'name: Test\n' + cfg);
  var py = 'import sys, importlib.util; sys.path.insert(0, sys.argv[3]); s = importlib.util.spec_from_file_location("b", sys.argv[1]); b = importlib.util.module_from_spec(s); s.loader.exec_module(b); b.ROOT = sys.argv[2]; ' +
    'print("on" if not (b.config_is("map_ids", "no") or b.config_is("map_ids", "false")) else "off")';
  return cp.execFileSync('python3', ['-c', py, path.join(V, 'build.py'), dir, V], { encoding: 'utf8', cwd: V }).trim().split('\n').pop();
};
var src = fs.readFileSync(path.join(V, 'build.py'), 'utf8');
ok('the build counts maps with no ID unless map_ids: no', /if not \(config_is\('map_ids', 'no'\) or config_is\('map_ids', 'false'\)\):/.test(src));
[['no line', '', 'on'], ['map_ids: yes', 'map_ids: yes\n', 'on'], ['map_ids: no', 'map_ids: no\n', 'off'], ['map_ids: "no"  # a comment', 'map_ids: "no"  # a comment\n', 'off']]
  .forEach(function (c) { var got = build(c[1]); ok('build, ' + c[0] + ': IDs ' + c[2], got === c[2], 'got ' + got); });
fs.rmSync(dir, { recursive: true, force: true });
// the template says it
var tplAt = path.join(V, '..', 'release', 'template', '_config.yml');   // the working repository's; a checkout of the release has no template
if (fs.existsSync(tplAt)) {
  var tpl = fs.readFileSync(tplAt, 'utf8');
  ok('the template keeps map_ids: yes and says no goes without', /^map_ids: yes$/m.test(tpl) && /Write no in place of yes to go without/.test(tpl));
} else console.log('--    the template: not in this checkout, not checked');
console.log(bad ? bad + ' wrong' : 'all ok');
process.exit(bad ? 1 : 0);
