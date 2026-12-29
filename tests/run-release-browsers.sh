#!/bin/sh
# The browser set for the serious stages, one engine at a time (BROWSER=chromium, firefox or webkit): before a release
# of the first edition and on demand, by the workflow Other browsers
# (set release); never on a push. A handful of files, not the whole list (run-browser.sh is the longer one):
# release-browsers.js (a file of each format added, edited, kept, downloaded; the Info window; the folder as the engine
# has it), save-paths.js (GitHub, a folder where the engine has one, this browser's store), gestures.js, page-width.js.
#   BROWSER=firefox sh tests/run-release-browsers.sh <clone of the site's data repository>
failed=''; ran=0
t() {
  ran=$((ran + 1)); echo "== $*"
  if "$@"; then :; else failed="$failed
  $*"; fi
}
t node tests/release-browsers.js --data="$1"
t node tests/save-paths.js https://viewer-source.github.io/ "$1"
t node tests/gestures.js
t node tests/page-width.js
if [ -n "$failed" ]; then echo "Failed (${BROWSER:-chromium}):$failed"; exit 1; fi
echo "All $ran tests of the release set passed (${BROWSER:-chromium})."
