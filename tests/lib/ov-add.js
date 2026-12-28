// The Overlays panel's + (overlay/panel.js): a menu of Add dataset and Add group, or, while the area to add a file is
// open, the area closed. ovAdd(page[, item]): the + clicked, then the menu's item (Add dataset by default) when it opens.
var settle = require('./settle.js');
module.exports = async function (page, item) {
  await page.click('#m2-info .m2-ov-add'); await settle(page, 250);
  await page.evaluate(function (t) {
    var m = document.querySelectorAll('.m2-cx'); m = m[m.length - 1];
    var b = m && Array.prototype.filter.call(m.querySelectorAll('button'), function (x) { return x.textContent === t; })[0];
    if (b) b.click();
  }, item || 'Add dataset');
  await settle(page, 300);
};
