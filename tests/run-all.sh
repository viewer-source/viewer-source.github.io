#!/bin/sh
# Every test that runs without a browser, in one list: the workflow Compare renderers runs it (by hand, at the end of a
# build round; the release itself runs no tests). Run from the viewer's root after `python3 build.py` (some tests read downloads/), with
# the demo and test maps in maps/, test-maps/ and parked/ (the site's data), and BASE an earlier release's checkout
# for the comparisons (tests/compare.js; without it they run their own checks only). Every test runs; the exit is 1 when any
# failed, and the last lines name them. The writer tests read back what the editor wrote with the editor's own readers
# (tests/lib/readback.js); with READBACK_DIR set they also leave those files there.
#   sh tests/run-all.sh       every test, then part c where a converter is at hand
#   sh tests/run-all.sh 2     only part 2 of 6: Compare renderers runs the six parts at once on six machines. The number
#                             before each test is its part, chosen so each part takes about 9 to 11 min on GitHub
#                             (rebalanced 21 December 2026 by the times in tests/test-files/seconds.tsv: part 4 had taken
#                             28 min, sbgn-icon-props alone 13, now split in two by folder); a new test goes into the
#                             part with the least time, by those times.
#   sh tests/run-all.sh c     part c, the tests that compare with the converter or read CellDesigner through it (its
#                             Python, tests/lib/converter.js: CONVERTER or a clone beside this repository; none, the part
#                             is skipped): the readers against the converter, also on READBACK_DIR's files when set (the
#                             editor's own writing, read by both), member arcs, cd-join, cd-make and the converter's
#                             table against the notation matrix (converter-table.js). Not on GitHub.
#   sh tests/run-all.sh l     part l, local only: the tests that read the working repository beside viewer/ (notes/,
#                             tools/, never released, so never on GitHub) or a clone of pathwayforge (PATHWAYFORGE, or
#                             one beside this repository; its sources/minerva/) and the converter's clone (CONVERTER_REPO, or one beside); run from the working repository, by hand
#                             at the end of a block (heaps.tsv, C1b of the test files). Not in the plain run: name it.
part="$1"
case "$part" in ''|1|2|3|4|5|6|c|l) ;; *) echo "::error::no part $part (1 to 6, c, l)"; exit 1;; esac
failed=''; ran=0
t() {
  p=$1; shift
  case "$p" in 1|2|3|4|5|6|c|l) ;; *) echo "::error::no part for: $p $*"; failed="$failed
  $p $*"; return;; esac
  if [ -n "$part" ] && [ "$p" != "$part" ]; then return; fi
  if [ "$p" = l ] && [ "$part" != l ]; then return; fi
  if [ "$p" = c ] && [ -z "$conv" ]; then return; fi
  ran=$((ran + 1))
  echo "::group::$*"
  if "$@"; then echo "::endgroup::"; else echo "::endgroup::"; echo "::error::failed: $*"; failed="$failed
  $*"; fi
}
t 1 node tests/yrender-compare.js
t 1 node tests/notation.js
t 1 node tests/py-copies.js
t 1 node tests/quick-usage.js
t 1 node tests/dir-whole.js
t 1 node tests/map-ids-default.js
t 1 node tests/tools.js
t 2 node tests/layout-compare.js
t 2 node tests/no-page.js
t 1 node tests/cd-compare.js
t 2 node tests/cd-live.js
t 4 node tests/cd-snap-redo.js
t 4 node tests/cd-fit.js
t 1 node tests/cd-modifier-spot.js
t 3 node tests/cd-reconnect.js
t 3 node tests/cd-dup-ids.js
t 1 node tests/graphml-edit.js
t 1 node tests/cd-make-main.js
t 4 node tests/cd-square.js
t 4 node tests/cd-pdf-places.js
t 4 node tests/cd-metaid.js
t 3 node tests/sbgn-edit.js
t 3 node tests/sbgn-overlap-end.js
t 3 node tests/process-axis.js maps
t 4 node tests/sbml-edit.js test-maps/sbml
t 4 node tests/sbml-edit.js tests/sbml-cases
t 4 node tests/sbml-read-cases.js
t 4 node tests/sbgn-reconnect.js
t 2 node tests/sbgn-create.js
t 3 node tests/sbgn-connect.js
t 2 node tests/sbgn-af.js
t 2 node tests/cardinality-selfclosed.js
t 2 node tests/cardinality-prefixed.js
t 2 node tests/sbgn-images-prefixed.js
t 4 node tests/sbgn-icon-props.js test-maps/sbgn-ml maps/sbgn-ml maps/extra   # split in two (792 s whole, 21 December): these folders here, the top of maps/ and downloads/ in part 5
t 5 node tests/sbgn-icon-props.js maps/*.sbgn maps/*.nwt downloads
t 4 node tests/binding.js
t 4 node tests/notation-choices.js
t 4 node tests/submap-under.js
t 4 node tests/sites-notes.js maps test-maps
t 4 node tests/cd-sites-remove.js
t 4 node tests/sbgn-restyle.js
t 4 node tests/sbgn-arcs-no-id.js
t 4 node tests/sbgn-join.js
t 6 node tests/sbgn-names.js
t 2 node tests/sbgn-stack.js
t 1 node tests/membership.js
t 4 node tests/one-element.js
t 4 node tests/live-hubs.js
t 5 node --max-old-space-size=8000 tests/clip-graphml.js --data=.
t 6 node tests/clip.js
t 6 node tests/clip-cd.js --data=.
t 6 node tests/sbgn-identity.js maps/extra/glycogen-muscle-graphml/glycogen-muscle-graphml.sbgn
t 6 node tests/grid-size.js
t 6 node tests/merge.js .
t 6 node tests/merge-line-ends.js
t 6 node tests/corner-ports.js --data=.
t 6 node tests/cd-name-markup.js
t 6 node tests/cd-participant-names.js
t 6 node tests/cd-name-places.js
t 6 node tests/cd-sbgn-look.js
t 6 node tests/port-grid.js
t 6 node tests/sbgn-unique.js
t 6 node tests/sbgn-tags.js
t 6 node tests/sv-icon-number.js
t 6 node tests/cd-rate-laws.js
# run by no list until 21 December 2026 (heaps.tsv, C1 of the test files): windowless, green then, each a few seconds but bead-outline (about 2.5 min)
t 5 node tests/antenna-turned.js .
t 5 node tests/bead-outline.js .
t 5 node tests/cd-antisense.js
t 5 node tests/rounded-ends.js
t 5 node tests/cd-free-text.js
t 5 node tests/cd-hold.js .
t 5 node tests/cd-influence-mods.js
t 5 node tests/cd-kinds.js
t 5 node tests/cd-plain-save.js
t 6 node tests/cd-stale-drawing.js .
t 6 node tests/circle-arcs.js
t 6 node tests/long-label.js
t 6 node tests/cd-reaction-heads.js .
t 6 node tests/circle-file.js
t 6 node tests/compartment-names.js
t 6 node tests/first-layout.js
t 6 node tests/gradients.js
t 6 node tests/hidden.js
t 6 node tests/molecule-circle.js
t 6 node tests/places-file.js
t 6 node tests/places-forms.js
t 6 node tests/sbgn-af-unit-look.js
t 6 node tests/sbgn-background.js
t 6 node tests/sbgn-delete-ids.js
t 6 node tests/sbgn-line.js
t 6 node tests/sbgn-oval.js
t 6 node tests/sbgn-unit-images.js
t 6 node tests/newt-sbml-read.js
t 6 node tests/newt-complex-members.js
t 6 node tests/yrender-colours-escaped.js .
t 6 node tests/yrender-unknown-font.js .
t 6 python3 tests/extra-downloads.py
# part c: with the converter only (after the parts, so READBACK_DIR holds what they wrote)
conv=''
if [ -z "$part" ] || [ "$part" = c ]; then
  if conv=$(node tests/lib/converter.js); then export CONVERTER="$conv"; else conv=''; echo "part c skipped: no converter at hand (tests/lib/converter.js)"; fi
fi
t c node tests/sbgnml-read.js maps test-maps parked
t c node tests/sbml-read.js maps test-maps parked tests/sbml-cases
if [ -n "$READBACK_DIR" ] && [ -d "$READBACK_DIR" ]; then   # the files the parts wrote, apart: thousands, too many for one call with the maps
  t c node tests/sbgnml-read.js "$READBACK_DIR"
  t c node tests/sbml-read.js "$READBACK_DIR"
fi
t c node tests/cd-join.js
t c node tests/cd-make.js
t c node tests/converter-table.js
t c node tests/member-arcs.js "$conv"
t c node tests/rounded-bends.js "$conv"
# part l: local only, from the working repository (notes/ and tools/ beside viewer/, a pathwayforge clone)
if [ "$part" = l ]; then
  [ -d ../notes ] || { echo "::error::part l runs from the working repository (no notes/ beside viewer/)"; exit 1; }
  pf="${PATHWAYFORGE:-../../pathwayforge}"
  [ -d "$pf/sources/minerva" ] || { echo "::error::part l: no pathwayforge clone (PATHWAYFORGE, or ../../pathwayforge) with sources/minerva/"; exit 1; }
  [ -d "${CONVERTER_REPO:-../../map-converter}/mapconv" ] || { echo "::error::part l: no converter clone (CONVERTER_REPO, or ../../map-converter)"; exit 1; }
fi
t l node tests/cd-sites.js
t l node tests/graphml-sites.js
t l node tests/circle-graphml.js
t l node tests/curved-bends-yed.js
t l node tests/curved-bends.js "${CONVERTER_REPO:-../../map-converter}"
t l node tests/notation-table.js .
t l node tests/standard-sizes.js
t l node tests/minerva-draw.js "$pf/sources/minerva"
t l node tests/minerva-pictures.js . "$pf/sources/minerva"
if [ -n "$failed" ]; then echo "Failed:$failed"; exit 1; fi
echo "All $ran tests passed${part:+ (part $part)}."
