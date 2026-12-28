// Cut and Paste in the map list (own.js clipItems, pasteInto), as a reader moves a map or a group into another group
// since Cut, Copy and Paste took the place of the Move to submenu: Cut on the row or heading `from`, then Paste on the
// heading of group `to` ('' : the list's empty space, the top level). Any group above `to` that is closed is opened first,
// so its heading is in the list. Resolves true when both items were found and chosen, false when one is missing, 'off'
// when the Paste item is greyed (nothing can go there); the menu is closed in both of these cases.
//   var clip = require('./lib/clip.js');
//   await clip.cutPaste(page, '#m2-list .m2-map[data-key~="x"]', 'Outer/Mid');
var settle = require('./settle.js');   // waits for the page's pending work, the fixed time its limit
async function pick(page, label) {   // the open menu's item whose name is label (or starts with label + ' ', e.g. Cut 3 maps)
  if (/^Download ./.test(label) && !/^Download( \d+ maps)?$/.test(label) && await dlOpen(page)) label = '\u0000' + label;   // a download: in the Download submenu, found by its whole name
  var hit = await page.evaluateHandle(function (n) {
    if (n[0] === '\u0000') { n = n.slice(1); var subs = document.querySelectorAll('.m2-cx[role="menu"]'); return Array.prototype.filter.call(subs[subs.length - 1].querySelectorAll('button[data-full]'), function (x) { var f = x.dataset.full; return f === n || f.indexOf(n + ' ') === 0 || f.replace(/^Download \d+ maps /, 'Download ') === n; })[0] || null; }
    var bs = document.querySelectorAll('.m2-cx[role="menu"]'), box = bs[0];
    if (!box) return null;
    return Array.prototype.filter.call(box.querySelectorAll('button'), function (x) {
      var t = x.firstChild && x.firstChild.textContent.trim();
      return t === n || (t && t.indexOf(n + ' ') === 0);
    })[0] || null;
  }, label);
  var el = hit.asElement();
  if (!el) { await page.keyboard.press('Escape'); return false; }
  if (await el.isDisabled()) { await page.keyboard.press('Escape'); return 'off'; }
  await el.click(); return true;
}
// the open menu's Download submenu opened (the menus fold two or more downloads into it); false where the menu has none
async function dlOpen(page) {
  var b = await page.evaluateHandle(function () { var box = document.querySelectorAll('.m2-cx[role="menu"]')[0]; return box ? Array.prototype.filter.call(box.querySelectorAll('button[aria-haspopup]'), function (x) { return /^Download( \d+ maps)?$/.test(x.firstChild && x.firstChild.textContent.trim()); })[0] || null : null; });
  var el = b.asElement(); if (!el) return false;
  if (await el.isDisabled()) return false;
  await el.hover(); await el.click(); await page.waitForTimeout(250);
  return true;
}
function headSel(g) { return '#m2-list .m2-group:not(.m2-link-group)[data-group=' + JSON.stringify(g) + ']'; }
async function openTo(page, g) {   // every group above g opened, so g's heading shows
  var parts = g.split('/');
  for (var i = 1; i < parts.length; i++) {
    var a = parts.slice(0, i).join('/'), h = await page.$(headSel(a));
    if (h && await h.evaluate(function (x) { return x.classList.contains('m2-shut'); })) {
      var arrow = await h.$('.m2-gx'); await (arrow || h).click(); await settle(page, 400);
    }
  }
}
async function pasteAt(page, to) {   // the right-click menu where a paste into `to` is offered
  if (to) {
    await openTo(page, to);
    await page.click(headSel(to), { button: 'right' });
  } else {   // the list's empty space: its own box, not a row, at the list's lower left
    await page.$eval('#m2-list', function (box) {
      var r = box.getBoundingClientRect();
      box.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: Math.round(r.left + 8), clientY: Math.round(r.bottom - 4) }));
    });
  }
  await settle(page, 300);
}
async function cut(page, from) {
  await page.click(from, { button: 'right' }); await settle(page, 300);
  return pick(page, 'Cut');
}
async function paste(page, to, wait) {
  await pasteAt(page, to);
  var r = await pick(page, 'Paste');
  if (r === true) await settle(page, wait == null ? 2500 : wait);
  return r;
}
async function cutPaste(page, from, to, wait) {
  var c = await cut(page, from);
  if (c !== true) return c;
  return paste(page, to, wait);
}
module.exports = { dlOpen: dlOpen, cutPaste: cutPaste, cut: cut, paste: paste, pick: pick, headSel: headSel, openTo: openTo, menuOn: pasteAt };   // menuOn(page, g): the menu of g's heading, or of the empty space ('')
