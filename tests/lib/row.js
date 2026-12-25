// A map's row in the list, found by any name it goes by: its key in the list (data-id), the name its files are stored
// under (its stem: the file name, a map of this browser's record id) or its ID. Each row carries them in data-key
// (atlas-app.html rowKeys), read with ~=, a name that is another row's key left off, so a name finds one row; data-stem
// holds the stem alone. The tests' selectors use the same attribute inline ([data-key~="..."]).
//   var row = require('./lib/row.js');
//   await page.click(row.sel('test-glycolysis-sbgn'))            '#m2-list .m2-map' whose names include it
//   await page.click(row.sel(id, '.m2-item.m2-on'))              with more of the selector after it
//   var k = await row.key(page, 'test-glycolysis-sbgn')          the row's key in the list (null: no such row)
//   var s = await row.stem(page)                                 the stem of the row shown (m2-on)
function sel(x, more) { return '#m2-list .m2-map[data-key~=' + JSON.stringify(String(x)) + ']' + (more || ''); }
function key(page, x) { return page.$eval(sel(x), function (b) { return b.getAttribute('data-id'); }).catch(function () { return null; }); }
function stem(page, x) { return page.$eval(x == null ? '#m2-list .m2-map.m2-on' : sel(x), function (b) { return b.getAttribute('data-stem'); }).catch(function () { return null; }); }
module.exports = { sel: sel, key: key, stem: stem };
