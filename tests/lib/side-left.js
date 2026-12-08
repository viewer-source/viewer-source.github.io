// Tests written while the Edit window opened in the list's place (Left, the default until the side became one choice
// for the annotations and the Edit window, Right by default): every page these tests open keeps Left, unless the test
// itself sets the side. Required once at a test's top; it wraps chromium.launch so each page gets the setting before
// the viewer reads it.
var pw = require('playwright');
var pin = function () { try { if (location.protocol.indexOf('http') === 0 && localStorage.getItem('atlas-info-side') == null) localStorage.setItem('atlas-info-side', 'left'); } catch (e) {} };
var launch = pw.chromium.launch;
if (!launch.sideLeft) {
  pw.chromium.launch = async function () {
    var b = await launch.apply(this, arguments), newPage = b.newPage, newContext = b.newContext;
    b.newContext = async function () { var c = await newContext.apply(b, arguments); await c.addInitScript(pin); return c; };
    b.newPage = async function () { var p = await newPage.apply(b, arguments); await p.context().addInitScript(pin); return p; };
    return b;
  };
  pw.chromium.launch.sideLeft = true;
}
