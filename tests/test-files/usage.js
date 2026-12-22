// A test's usage line read for the quick check (quick.js): where its viewer folder goes among its places. A place is
// a [...] or <...> (an option's <...> with its spaces one token with the option, so "--data=<clone of the data
// repository>" is one, not five); options (--...) are no place. slot(line): the viewer folder's index among the places,
// -1 when the line names none (the test tests the live site only).
function places(line) {
  return (line.match(/\[[^\]]*\]|\S*<[^>]*>\S*|\S+/g) || []).filter(function (x) { return !/^\[?--/.test(x) && !/^<?--/.test(x); });
}
function slot(line) { return places(line).findIndex(function (x) { return /viewer folder/.test(x); }); }
module.exports = { places: places, slot: slot };
