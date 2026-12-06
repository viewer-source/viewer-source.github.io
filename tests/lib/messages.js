// The editor's messages as a test reads them, whatever place they are shown in (editor/src/msgs.js: a window, the dot on
// the Edit button, a note by the pointer, or nothing), so a test does not depend on where a message is shown.
//   status(page): the fault said last and not let go since by the next thing that worked ('' when none)
//   waiting(page): the changes waiting (Offline: ...) or a passing line, '' when none
//   marks(page): the troubles the dot stands for, { cause: text }
//   list(page): every message kept, [{ text, where, map }]
//   chooseFolder(page): a folder chosen as a person does it, by the question of where to save (Work from a folder), asked
//     at the first edit (on the Default page the first change) or opened by Switch where maps are saved
function read(page, k, none) {
  return page.evaluate(function (k) { return window.m2Messages ? window.m2Messages[k]() : null; }, k)
    .then(function (v) { return v == null ? none : v; }, function () { return none; });
}
module.exports = {
  status: function (page) { return read(page, 'now', ''); },
  waiting: function (page) { return read(page, 'waiting', ''); },
  marks: function (page) { return read(page, 'marks', {}); },
  list: function (page) { return read(page, 'list', []); },
  chooseFolder: async function (page) {
    if (!(await page.$('.m2-ask .m2-ask-copy:visible'))) await page.click('#m2-ed-gh-off');
    await page.click('.m2-ask .m2-ask-copy');
  }
};
