// The interface recipe holds by machine (_includes/recipe.css, one class per kind of control). Reads the code, no browser, under a second:
//  1. controls made without their kind's class: every <button> and <input> (text, number, radio) written as markup or made by
//     el()/createElement() in atlas-app.html, editor/src/ and overlay/, counted per file and kind when it carries no
//     class of a kind (KIND_CLASSES); a count may not rise over tests/recipe-baseline.json;
//  2. looks written as numbers: colour, background, border, outline, font-size and border-radius declarations in the
//     page's styles and recipe.css that give a colour or a size in px with no named value (var(--m2-...)), and inline
//     colours or sizes in the scripts, counted per file; a count may not rise either.
//  3. pressed or open looks in the accent: a rule for a pressed, open or chosen state (aria-pressed, aria-expanded, m2-on,
//     m2-open, ...) that paints it with the accent or a colour written as a number is refused: the pressed look is the
//     light grey square (--m2-soft) behind the control's own colour, unless the rule's selector holds a place written in
//     tests/recipe-exceptions.tsv.
// A count that falls (a place moved onto its class) is said, and lowered in the same commit: node tests/recipe.js --write.
// A rise is refused; a control that is a written exception takes the class m2-ui-own and its line in
// tests/recipe-exceptions.tsv (place, reason, where it was asked), never a look of its own unlisted.
//   node tests/recipe.js [--write] [--list: each control not yet on a kind's class, file:line]
var fs = require('fs'), path = require('path');
var V = path.join(__dirname, '..'), BASE = path.join(__dirname, 'recipe-baseline.json'), EXC = path.join(__dirname, 'recipe-exceptions.tsv');
// the classes that name a kind: the recipe's m2-ui-*, and the kinds already one class (rail icons, circled i, the
// list's row buttons, menus' items made by listMenu)
var KIND_CLASSES = /\bm2-ui-[a-z]+\b|\bm2-ri\b|\bm2-itip\b|\bm2-ed-pinfo\b|\bm2-set-itip\b|\bm2-gx\b|\bm2-more\b/;
function files() {
  var out = ['_includes/atlas-app.html', '_includes/recipe.css'];
  ['editor/src', 'overlay'].forEach(function (d) { fs.readdirSync(path.join(V, d)).sort().forEach(function (f) { if (/\.js$/.test(f)) out.push(d + '/' + f); }); });
  return out;
}
var MARK = /<(button|select|input)\b([^>]*)>?|(?:\bel|createElement)\(\s*'(button|select|input)'\s*(?:,\s*'([^']*)')?/g;
var TYPE = /type=\\?["']?([a-z]+)|\.type\s*=\s*'([a-z]+)'/;
var LOOKPROP = /(?:^|[;{\s])(color|background(?:-color)?|border(?:-(?:top|right|bottom|left))?(?:-color)?|outline(?:-color)?|font-size|border-radius)\s*:\s*([^;}]*)/g;
var INLINE = /style=\\?["'][^"']*(#[0-9a-fA-F]{3,8}\b|rgba?\()|\.style\.(color|background|backgroundColor|borderColor|border|fontSize|borderRadius)\s*=\s*'[^']*(#|rgb|\dpx)|cssText\s*=\s*'[^']*(#[0-9a-fA-F]{3}|rgb|font-size\s*:\s*\d)/;
function literal(v) { return !/var\(--/.test(v) && /#[0-9a-fA-F]{3,8}\b|rgba?\(|\d(\.\d+)?px/.test(v) && !/^\s*(0|0px|none|inherit|transparent|currentColor)\s*$/i.test(v); }
function measure() {
  var unclassed = {}, numbers = {};
  files().forEach(function (f) {
    var text = fs.readFileSync(path.join(V, f), 'utf8'), lines = text.split('\n'), inStyle = f.endsWith('.css');
    lines.forEach(function (line) {
      if (f.endsWith('.html')) { if (/<style\b/.test(line)) inStyle = true; if (/<\/style>/.test(line)) { inStyle = false; return; } }
      var code = line.replace(/\/\*.*?\*\//g, '');
      if (inStyle) {   // the page's styles: look declarations written as numbers (the custom properties, --m2-x: are the values themselves)
        var m; LOOKPROP.lastIndex = 0;
        while ((m = LOOKPROP.exec(code))) if (literal(m[2])) numbers[f] = (numbers[f] || 0) + 1;
        return;
      }
      if (/^\s*\/\//.test(line)) return;
      if (INLINE.test(code)) numbers[f] = (numbers[f] || 0) + 1;
      var k; MARK.lastIndex = 0;
      while ((k = MARK.exec(code))) {
        var tag = k[1] || k[3], ctx = code.slice(k.index, k.index + 400), t = ctx.match(TYPE), ty = t ? (t[1] || t[2]) : '';
        if (tag === 'input' && /^(hidden|file|password|color)$/.test(ty)) continue;
        // drop-downs, tick boxes and sliders take their kind from one rule for the element itself (atlas-app.html:
        // Every drop-down's arrow, the tick boxes' one rule, Map size's track), so they need no class
        if (tag === 'select' || /^(checkbox|range)$/.test(ty)) continue;
        var kind = tag === 'select' ? 'drop-down' : tag === 'button' ? 'button' : ty === 'checkbox' ? 'tick box' : ty === 'range' ? 'slider' : ty === 'radio' ? 'radio' : ty === 'number' ? 'number box' : 'text field';
        var cls = (k[2] || '').match(/class=\\?["']([^"'\\]*)/), c = cls ? cls[1] : (k[4] || '');
        if (!c) { var near = ctx.match(/className\s*=\s*'([^']*)'|classList\.add\('([^']*)'/); if (near) c = near[1] || near[2]; }
        if (KIND_CLASSES.test(c)) continue;
        (unclassed[f] = unclassed[f] || {})[kind] = ((unclassed[f] || {})[kind] || 0) + 1;
        if (LIST) console.log(f + ':' + (lines.indexOf(line) + 1) + '\t' + kind + '\t' + (c || '(no class)') + '\t' + code.slice(k.index, k.index + 90).trim());
      }
    });
  });
  return { unclassed: unclassed, numbers: numbers };
}
var LIST = process.argv.includes('--list');
var PRESSED = /aria-pressed="true"|aria-expanded="true"|aria-selected="true"|aria-checked="true"|\.m2-on\b|\.m2-open\b|\.m2-leg-on\b|\.m2-plug-on\b|-open\b/;
var PAINT = /^\s*(color|background(?:-color)?|border(?:-color)?|fill|stroke)\s*:\s*([\s\S]*)$/;
function grey(v) {   // a colour written as a number that is a grey: no colour of its own (counted with the numbers, not here)
  var h = v.match(/#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/), c;
  if (h) { var x = h[1].length === 3 ? h[1].replace(/(.)/g, '$1$1') : h[1]; c = [0, 2, 4].map(function (i) { return parseInt(x.substr(i, 2), 16); }); }
  else { var r = v.match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/); if (!r) return !/#|rgb/.test(v); c = [+r[1], +r[2], +r[3]]; }
  return Math.max.apply(null, c) - Math.min.apply(null, c) <= 16;
}
function pressedLooks(places) {   // the rules that mark a pressed or open state with the accent or a number
  var out = [];
  files().forEach(function (f) {
    if (!/\.(html|css)$/.test(f)) return;
    var t = fs.readFileSync(path.join(V, f), 'utf8'), css = f.endsWith('.css') ? t : (t.match(/<style\b[^>]*>[\s\S]*?<\/style>/g) || []).join('\n');
    css = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<\/?style\b[^>]*>/g, '').replace(/\{%[\s\S]*?%\}/g, '');
    var m, R = /([^{}]+)\{([^{}]*)\}/g;
    while ((m = R.exec(css))) {
      var sel = m[1].trim().replace(/\s+/g, ' ');
      // each selector of the list on its own: one that names no pressed state is no pressed look
      var parts = sel.split(/,(?![^(]*\))/).map(function (x) { return x.trim(); }).filter(function (x) { return PRESSED.test(x); });
      if (!parts.length) continue;
      var blue = m[2].split(';').some(function (d) { var q = d.match(PAINT); return q && (/--m2-(on-)?accent\b/.test(q[2]) || (literal(q[2]) && !grey(q[2]))); });
      if (!blue) continue;
      parts.forEach(function (x) { if (!places.some(function (p) { return x.indexOf(p) >= 0; })) out.push(f + ': ' + x); });
    }
  });
  return out;
}
var now = measure();
if (process.argv.includes('--write')) {
  var head = 'counts of tests/recipe.js (the interface recipe): controls with no class of a kind, per file and kind; looks written as numbers, per file. They may only fall; lowered with node tests/recipe.js --write in the commit that moves a place onto its class.';
  fs.writeFileSync(BASE, JSON.stringify({ _: head, unclassed: now.unclassed, numbers: now.numbers }, null, 1) + '\n');
  console.log('written ' + path.relative(process.cwd(), BASE));
  process.exit(0);
}
var was = JSON.parse(fs.readFileSync(BASE, 'utf8')), bad = [], fell = [];
Object.keys(now.unclassed).forEach(function (f) { Object.keys(now.unclassed[f]).forEach(function (k) {
  var a = now.unclassed[f][k], b = ((was.unclassed[f] || {})[k]) || 0;
  if (a > b) bad.push(f + ': ' + (a - b) + ' more ' + k + (a - b > 1 ? 's' : '') + ' with no class of a kind (' + a + ', was ' + b + '): give each its kind\'s class from _includes/recipe.css (m2-ui-sign, m2-ui-text, m2-ui-quiet, m2-ui-close, ...), or m2-ui-own with its line in tests/recipe-exceptions.tsv');
}); });
Object.keys(now.numbers).forEach(function (f) { var a = now.numbers[f], b = was.numbers[f] || 0;
  if (a > b) bad.push(f + ': ' + (a - b) + ' more look' + (a - b > 1 ? 's' : '') + ' written as a number (' + a + ', was ' + b + '): use a named value (var(--m2-...)) from the token block or recipe.css'); });
Object.keys(was.unclassed).forEach(function (f) { Object.keys(was.unclassed[f]).forEach(function (k) { var a = ((now.unclassed[f] || {})[k]) || 0; if (a < was.unclassed[f][k]) fell.push(f + ' ' + k + ' ' + was.unclassed[f][k] + ' -> ' + a); }); });
Object.keys(was.numbers).forEach(function (f) { var a = now.numbers[f] || 0; if (a < was.numbers[f]) fell.push(f + ' numbers ' + was.numbers[f] + ' -> ' + a); });
var exc = fs.existsSync(EXC) ? fs.readFileSync(EXC, 'utf8').split('\n').filter(function (l) { return l && !/^#|^place\t/.test(l); }) : [];
exc.forEach(function (l) { if (l.split('\t').length < 3) bad.push('tests/recipe-exceptions.tsv: a line without its place, reason and where it was asked: ' + l); });
pressedLooks(exc.map(function (l) { return l.split('\t')[0]; })).forEach(function (x) { bad.push(x + ': a pressed or open state in the accent or a number; give it the light grey square behind its own colour (background: var(--m2-soft)), or write the place in tests/recipe-exceptions.tsv'); });
bad.forEach(function (b) { console.log('red: ' + b); });
if (fell.length) console.log('fallen, lower the baseline in this commit (node tests/recipe.js --write): ' + fell.join('; '));
var tu = 0, tn = 0; Object.keys(now.unclassed).forEach(function (f) { Object.keys(now.unclassed[f]).forEach(function (k) { tu += now.unclassed[f][k]; }); }); Object.keys(now.numbers).forEach(function (f) { tn += now.numbers[f]; });
console.log('interface recipe: ' + tu + ' controls not yet on a kind\'s class, ' + tn + ' looks written as numbers, ' + exc.length + ' written exceptions; ' + (bad.length ? bad.length + ' red' : 'ok'));
process.exit(bad.length ? 1 : 0);
