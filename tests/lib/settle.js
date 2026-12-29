// Waits until the page has no pending work (window.m2Idle, the first script of _includes/atlas-app.html: timers due
// within the wait, animation frames, idle callbacks, requests and their bodies, worker messages, loads, animations,
// a navigation begun), at most maxMs, the fixed time the test waited
// before; so a test is never slower than with the fixed wait. A page without m2Idle (an older release, another page)
// gets the fixed wait as before. A page that navigates away during the wait gets the rest of the time.
//   var settle = require('./lib/settle.js');
//   await page.mouse.up(); await settle(page, 3000);      in place of   await page.waitForTimeout(3000);
// SETTLE=0 in the environment: the fixed waits again, to compare a test before and after. SETTLE_LOG=<file>: one line
// per wait (its limit, the time taken, whether the page went idle, and what was still pending when it did not).
require('./grid-before.js');   // the grid the tests were written on (8, Snap off), where a test sets none
module.exports = async function settle(page, maxMs) {
  if (!(maxMs > 0)) return;
  var t0 = Date.now(), ok = false;
  if (process.env.SETTLE !== '0') {
    try { ok = await page.evaluate(function (ms) { return window.m2Idle ? window.m2Idle(ms) : false; }, maxMs); } catch (e) { ok = false; }
  }
  if (!ok) { var left = maxMs - (Date.now() - t0); if (left > 0) await page.waitForTimeout(left); }
  if (process.env.SETTLE_LOG) {
    var still = ok ? [] : await page.evaluate(function () { return window.m2Pending ? window.m2Pending() : null; }).catch(function () { return null; });
    require('fs').appendFileSync(process.env.SETTLE_LOG, JSON.stringify({ test: require('path').basename(process.argv[1]), max: maxMs, took: Date.now() - t0, idle: ok, still: still, at: (new Error().stack.split('\n')[2] || '').trim() }) + '\n');
  }
};
