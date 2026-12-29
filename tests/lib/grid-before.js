// Tests written while the editor opened with Grid size 8 and Snap to grid off (the earlier defaults, now 16 and
// Snap on, core.js STEP0 and gridSet): every page these tests open keeps 8 and Snap off, unless the test itself sets the
// grid (atlas-edit-grid). Loaded by lib/settle.js, so nearly every browser test has it; tests/grid-default.js, which
// checks the defaults, does not load either. Wraps chromium.launch as lib/side-left.js does.
var pw = require('playwright');
var pin = function () { try { if (location.protocol.indexOf('http') === 0 && localStorage.getItem('atlas-edit-grid') == null) localStorage.setItem('atlas-edit-grid', JSON.stringify({ shown: true, snap: false, step: 8 })); } catch (e) {} };
var launch = pw.chromium.launch;
if (!launch.gridBefore) {
  pw.chromium.launch = async function () {
    var b = await launch.apply(this, arguments), newPage = b.newPage, newContext = b.newContext;
    b.newContext = async function () { var c = await newContext.apply(b, arguments); await c.addInitScript(pin); return c; };
    b.newPage = async function () { var p = await newPage.apply(b, arguments); await p.context().addInitScript(pin); return p; };
    return b;
  };
  for (var k in launch) pw.chromium.launch[k] = launch[k];   // side-left.js's mark, if it came first
  pw.chromium.launch.gridBefore = true;
}
