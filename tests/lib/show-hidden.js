// The browser tests click maps of the group Tests in the list, a group the demo leaves out of the list (index.html
// hide="Tests"; atlas-app.html hiddenHere). Required once at a test's top: every context made by chromium.launch()
// after it sets atlas-show-hidden, so the list shows the hidden groups as it did before.
var pw = require('playwright'), launch = pw.chromium.launch.bind(pw.chromium);
pw.chromium.launch = async function () {
  var b = await launch.apply(null, arguments), make = b.newContext.bind(b);
  b.newContext = async function () {
    var ctx = await make.apply(null, arguments);
    await ctx.addInitScript(function () { try { localStorage.setItem('atlas-show-hidden', '1'); } catch (e) {} });
    return ctx;
  };
  b.newPage = async function () { var c = await b.newContext.apply(null, arguments); return c.newPage(); };
  return b;
};
