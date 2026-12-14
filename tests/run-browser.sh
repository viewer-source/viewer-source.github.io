#!/bin/sh
# Browser tests run by hand on the live page (by default the root page) after a release, and by the workflow Other
# browsers in WebKit or Firefox. The tests without a browser are in run-all.sh. Every test runs; the exit is
# 1 when any failed, and the last lines name them.
#   sh tests/run-browser.sh <clone of the site's data repository>
failed=''; ran=0
t() {
  ran=$((ran + 1)); echo "== $*"
  if "$@"; then :; else failed="$failed
  $*"; fi
}
t node tests/gestures.js
t node tests/palette-rows.js --data="$1"
t node tests/palette-style.js --data="$1"
t node tests/props-range.js
t node tests/repack-one.js
t node tests/repack-bottom.js --data="$1"
t node tests/cd-fit-live.js
t node tests/cd-line-own.js
t node tests/page-width.js
t node tests/palette-size.js --data="$1"
t node tests/tag-colours.js --data="$1"
t node tests/hostile-files.js "$1"
t node tests/sbml-live.js
t node tests/sbml-files.js "$1"/test-maps/sbml/R-HSA-70326.sbml "$1"/test-maps/sbml/biomodels-BIOMD0000000786-lipniacki2004.xml "$1"/test-maps/sbml/biomodels-MODEL2307180001-casq-ra-m1.xml "$1"/test-maps/sbml/biomodels-MODEL2101150001-corral2021.xml "$1"/test-maps/sbml/biomodels-BIOMD0000000899-ota2015.xml
t node tests/save-paths.js https://viewer-source.github.io/ "$1"
t node tests/save-clash.js https://viewer-source.github.io/ "$1"
t node tests/error-catch.js
t env LIVE=1 node tests/drag-preview.js --data="$1"
t node tests/rules-agree.js https://viewer-source.github.io/#test-glycolysis-sbgn "" "" --check
t node tests/cd-rules.js
t env LIVE=1 node tests/holding-live.js --data="$1"
t node tests/tool-map.js https://viewer-source.github.io/ "$1"
t node tests/modifier-ends.js --data="$1"
t node tests/antenna-landing.js --data="$1"
t node tests/tab-drag.js
t node tests/line-click-unbend.js
t node tests/bend-delete.js
if [ -n "$failed" ]; then echo "Failed:$failed"; exit 1; fi
echo "All $ran browser tests passed."
