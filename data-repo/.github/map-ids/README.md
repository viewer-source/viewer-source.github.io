# Map IDs, given on GitHub

The workflow `.github/workflows/ids.yml` and the scripts here give every map of a site's data repository a map ID and a
row in `places.tsv`, however the map came in: saved by the editor, uploaded on GitHub's website or pushed from a clone.
The editor gives the maps it saves their IDs itself; this workflow is the net for every other way in.

On every push that changes `places.tsv`, `maps/`, `map-ids/moved.tsv` or an example's `sources.tsv`:

1. `keep_ids.py . <the commit before the push>` checks that every map ID stayed with its map. A map's ID gone,
   changed or moved to another file with no line in `map-ids/moved.tsv` stops the run, naming the row.
2. `give.py . --new-maps` gives a map file in `maps/` with no row in `places.tsv` its row, in the GitHub folder New
   maps, with its old ID where the table's history has one and otherwise a new one. A file under the name of a map
   deleted forever is refused, as that name is never given again. A data repository with no `places.tsv` yet gets one.

`places.js` is the viewer's own code for `places.tsv`: it reads and writes the table, makes every new ID and checks a
change before it is written, so the editor and these scripts give IDs one way. The scripts run it with Node, which
GitHub's runners have; run by hand, they need Node too. `node .github/map-ids/places.js read places.tsv` prints the
table's rows as the viewer reads them.

`register.py` reads the two forms of `places.tsv`; run `python3 .github/map-ids/register.py . --give` once on a table
in the older form (seven columns) to write it in the register's form (eight columns), the form the workflow gives IDs
in.

Nothing in `.github/` is published by the site's build.

## Copying it into a data repository

1. Copy the folder `data-repo/.github/` of the viewer's repository into the root of the data repository, so that it
   holds `.github/workflows/ids.yml` and `.github/map-ids/` with these five files.
2. On GitHub, in the data repository's Settings, Actions, General, under Workflow permissions, choose Read and write
   permissions, so the workflow can push the rows it gives.
3. Commit and push. The next push that adds a map runs it; its result is under the repository's Actions tab.

A newer copy of these files is taken the same way, all six together, `places.js` with the scripts.
