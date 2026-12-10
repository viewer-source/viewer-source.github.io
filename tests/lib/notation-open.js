// The edit panel's Notation is folded by default (create.js palFold). Required once at a test's top, after show-hidden.js:
// every context made by chromium.launch() after it opens the fold (atlas-ed-notation-open), so the tests reach its ticks.
var pw = require('playwright'), launch = pw.chromium.launch.bind(pw.chromium);
pw.chromium.launch = async function () {
  var b = await launch.apply(null, arguments), make = b.newContext.bind(b);
  b.newContext = async function () {
    var ctx = await make.apply(null, arguments);
    await ctx.addInitScript(function () { try { if (localStorage.getItem('atlas-ed-notation-open') == null) localStorage.setItem('atlas-ed-notation-open', 'on'); } catch (e) {} });
    return ctx;
  };
  b.newPage = async function () { var c = await b.newContext.apply(null, arguments); return c.newPage(); };
  return b;
};
