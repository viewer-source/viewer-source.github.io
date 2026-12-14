#!/bin/sh
# The 55 BioModels files with SBML Layout (the survey in notes/sbml-counts/ of the working repository, column
# layout 1), fetched into a folder for tests/sbml-read.js and tests/sbml-edit.js; about 22 MB, so not kept in a
# repository. A file already in the folder is not fetched again.
#   sh tests/sbml-biomodels.sh <the survey's .tsv> <folder>
set -e
tsv="$1"; out="$2"
[ -f "$tsv" ] && [ -n "$out" ] || { echo "usage: sh tests/sbml-biomodels.sh <survey .tsv> <folder>"; exit 2; }
mkdir -p "$out"
awk -F'\t' 'NR > 1 && $5 == 1 { print $1 "\t" $3 }' "$tsv" | while IFS="$(printf '\t')" read -r id f; do
  [ -s "$out/$id.xml" ] && continue
  q=$(python3 -c 'import sys, urllib.parse; print(urllib.parse.quote(sys.argv[1]))' "$f")
  curl -sfL --max-time 300 -o "$out/$id.xml" "https://www.ebi.ac.uk/biomodels/model/download/$id?filename=$q" || { echo "not fetched: $id"; rm -f "$out/$id.xml"; }
done
echo "$(ls "$out" | wc -l) files in $out"
