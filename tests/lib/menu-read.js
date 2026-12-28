// The open right-click menu's items as names, the Download submenu read in its place by its formats' whole names
// (the item's data-dl, one a line: Download SBGN-ML, Download PNG, Download as MINERVA zip), so a test asks for
// Download PNG as before the menus folded their downloads into one item (atlas-app.html dlFold, dlSub). A line is '|'.
//   var menuRead = require('./lib/menu-read.js');
//   var names = await menuRead.items(page);              // every open menu (a submenu open: its short names too)
//   var names = await menuRead.items(page, '#m2-cx');    // a menu of its own selector
//   await menuRead.click(page, 'Download PNG');          // opens the Download submenu where the item is in it
var clip = require('./clip.js');
var SEL = '.m2-cx > button, .m2-cx > a, .m2-cx > .m2-sep, .m2-cx > .m2-cx-sub > button';
function read(list) {   // runs in the page: elements to names
  var out = [];
  list.forEach(function (x) {
    if (x.classList.contains('m2-sep')) return out.push('|');
    if (x.dataset && x.dataset.dl) return x.dataset.dl.split('\n').forEach(function (n) { out.push(n); });
    out.push((x.firstChild ? x.firstChild.textContent : x.textContent).trim());
  });
  return out;
}
async function items(page, sel) {
  return page.$$eval(sel || SEL, read);
}
// in a page.evaluate of a test's own: the names of these elements, as items() gives them
var inPage = read.toString();
async function click(page, name) {   // the open menu's item name, in the Download submenu or not; as clip.pick
  return clip.pick(page, name);
}
module.exports = { items: items, click: click, inPage: inPage, SEL: SEL };
