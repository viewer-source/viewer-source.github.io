// Tests that draw every theme, those not offered to visitors too (the page's window.m2Themes marks them 'off'): every
// page these tests open has them tried on in the browser (atlas-dev-themes, as the developer window's tool Themes
// does), unless the test itself sets that key. Required once at a test's top; it wraps chromium.launch so each page
// gets the setting before the viewer reads it.
var pw = require('playwright'), fs = require('fs'), path = require('path');
var page = fs.readFileSync(path.join(__dirname, '..', '..', '_includes', 'atlas-app.html'), 'utf8'), m = page.match(/window\.m2Themes = (\[.*\]);/);
var on = {}; (m ? JSON.parse(m[1].replace(/'/g, '"')) : []).forEach(function (x) { if (x[2] === 'off') on[x[0]] = true; });   // the working tree's list: a theme added off is covered too
var pin = { content: '(' + function (v) { try { if (location.protocol.indexOf('http') === 0 && localStorage.getItem('atlas-dev-themes') == null) localStorage.setItem('atlas-dev-themes', v); } catch (e) {} } + ')(' + JSON.stringify(JSON.stringify(on)) + ')' };
var launch = pw.chromium.launch;
if (!launch.allThemes) {
  pw.chromium.launch = async function () {
    var b = await launch.apply(this, arguments), newPage = b.newPage, newContext = b.newContext;
    b.newContext = async function () { var c = await newContext.apply(b, arguments); await c.addInitScript(pin); return c; };
    b.newPage = async function () { var p = await newPage.apply(b, arguments); await p.context().addInitScript(pin); return p; };
    return b;
  };
  pw.chromium.launch.allThemes = true;
}
