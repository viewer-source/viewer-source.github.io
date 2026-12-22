#!/bin/sh
# The quick check's slow windowless tests (the test files' notes/test-files-book/plan.md, C1b): the eleven Node tests that
# take over 60 s on the whole demo (tests/heaps.tsv), run on the concept files and cards of the test files in place of
# it (tests/test-files/files.js lists them; a refused file left out). The whole demo stays in the full run (run-all.sh).
# Run from the viewer's root; every test runs, each one's seconds printed, the exit 1 when any failed. A red listed in
# tests/known-red.tsv as quick/<test>/<folder>/<file> (a fault a concept file shows) is left out of that test's list and
# said (tests/test-files/files.js), so the test runs on the rest and a new red still fails the run.
# ONLY="<test> <test> ..." runs those alone (the quick check, tests/test-files/quick.js, runs them in two lanes).
#   sh tests/test-files/quick-windowless.sh <the test files' folder>
tf="$1"
[ -d "$tf/sbgn-pd" ] || { echo "usage: sh tests/test-files/quick-windowless.sh <the test files' folder>"; exit 2; }
failed=''; ran=0; start=$(date +%s)
files() { QUICK_TEST=$1 node tests/test-files/files.js "$tf" $2; }
q() {
  name=$1; shift
  case " ${ONLY:-$name} " in *" $name "*) ;; *) return 0;; esac
  ran=$((ran + 1)); s=$(date +%s)
  echo "::group::$name"
  if "$@"; then r=ok; else r=red; fi
  echo "::endgroup::"
  echo "$name: $r, $(( $(date +%s) - s )) s"
  [ "$r" = red ] && failed="$failed $name"
}
q sbgn-icon-props node tests/sbgn-icon-props.js $(files sbgn-icon-props sbgn)
q sbgn-names node tests/sbgn-names.js $(files sbgn-names sbgn)
q sbgn-edit node tests/sbgn-edit.js $(files sbgn-edit sbgn)
q sbgn-create node tests/sbgn-create.js $(files sbgn-create sbgn)
q sbgn-connect node tests/sbgn-connect.js $(files sbgn-connect sbgn)
q clip node tests/clip.js $(files clip sbgn)
q clip-graphml node tests/clip-graphml.js $(files clip-graphml graphml)
q cd-make-main node tests/cd-make-main.js $(files cd-make-main celldesigner)
q cd-modifier-spot node tests/cd-modifier-spot.js $(files cd-modifier-spot celldesigner)
q cd-live node tests/cd-live.js $(files cd-live celldesigner)
export QUICK_TEST=membership; q membership node tests/membership.js --concepts="$tf"; unset QUICK_TEST
echo "$ran tests on the concept files, $(( $(date +%s) - start )) s"
if [ -n "$failed" ]; then echo "Failed:$failed"; exit 1; fi
