# viewer-source

A viewer for pathway maps. Maps in yEd GraphML, CellDesigner XML or SBGN-ML are shown with a map list. Its editor can be used in layout mode for improving the layout and in full edit mode for creating or modifying a diagram and saving it in the map's own format.

Demo: https://viewer-source.github.io

Licence: MIT (`LICENSE`).

## Map IDs in a data repository

Every map gets a short map ID, its lasting address on the site. The editor gives it when it saves a map. A map that
reaches the data repository another way (uploaded on GitHub's website, pushed from a clone) gets its ID from a
workflow kept in `data-repo/.github/`: copy that folder once into the root of the data repository and allow the
workflow to write (Settings, Actions, General, Workflow permissions: Read and write permissions). What it does and how
to take a newer copy: `data-repo/.github/map-ids/README.md`. Its scripts give IDs through `places.js`, the editor's
own code for `places.tsv`, run with Node; `node places.js read places.tsv` prints a table's rows.
