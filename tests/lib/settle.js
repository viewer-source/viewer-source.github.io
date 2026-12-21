// Waits until the page has no pending work (window.m2Idle, the first script of _includes/atlas-app.html: short timers,
// animation frames, idle callbacks, requests and finite animations), at most maxMs, the fixed time the test waited
// before; so a test is never slower than with the fixed wait. A page without m2Idle (an older release, another page)
// gets the fixed wait as before. A page that navigates away during the wait gets the rest of the time.
//   var settle = require('./lib/settle.js');
//   await page.mouse.up(); await settle(page, 3000);      in place of   await page.waitForTimeout(3000);
// SETTLE=0 in the environment: the fixed waits again, to compare a test before and after.
module.exports = async function settle(page, maxMs) {
  var t0 = Date.now(), ok = false;
  if (process.env.SETTLE !== '0') {
    try { ok = await page.evaluate(function (ms) { return window.m2Idle ? window.m2Idle(ms) : false; }, maxMs); } catch (e) { ok = false; }
  }
  if (!ok) { var left = maxMs - (Date.now() - t0); if (left > 0) await page.waitForTimeout(left); }
};
