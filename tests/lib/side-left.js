// Tests written while the Edit window opened in the list's place (Left, the default until the side became one choice
// for the annotations and the Edit window, Right by default): every page these tests open keeps Left, unless the test
// itself sets the side. Required once at a test's top; it wraps each engine's launch so each page gets the setting before
// the viewer reads it.
var pw = require('playwright');
var pin = function () { try { if (location.protocol.indexOf('http') === 0 && localStorage.getItem('atlas-info-side') == null) localStorage.setItem('atlas-info-side', 'left'); } catch (e) {} };
['chromium', 'firefox', 'webkit'].forEach(function (name) {   // every engine: a test run with BROWSER=firefox or webkit opens the same side
  var engine = pw[name], launch = engine && engine.launch;
  if (!launch || launch.sideLeft) return;
  engine.launch = async function () {
    var b = await launch.apply(this, arguments), newPage = b.newPage, newContext = b.newContext;
    b.newContext = async function () { var c = await newContext.apply(b, arguments); await c.addInitScript(pin); return c; };
    b.newPage = async function () { var p = await newPage.apply(b, arguments); await p.context().addInitScript(pin); return p; };
    return b;
  };
  engine.launch.sideLeft = true;
});
