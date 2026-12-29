#!/bin/sh
# Gives a site the viewer: sh copy-to-site.sh <clone of the site's repository>
# Copies only the viewer (atlas-app.html, the interface recipe recipe.css, atlas-tags.css, its look in look-lines.css and look-view.css, the editor's editor/ and the renderers it runs in renderers/ (loaded only where --m2-edit is on), the overlay code in overlay/, and the legend card into images/legend/) into the site's _includes/ and writes _includes/VERSION
# (this repository and its commit). The site's own header, styles, tab icon and pages are not touched.
set -e
site=$1
here=$(dirname "$0")
# each entry's stem, the name its files are stored under (build.py): the editor finds a map's files by it, never by its
# key in the list, which is the map's ID once the key is turned (map IDs piece 4b); a site whose index lacks it gets no copy
# a closed page (closed= on its include) keeps its index in the private data repository, written by the site's own build,
# which carries stem there; it is not here to check
if ! grep -q 'closed="' "$site"/index.html 2>/dev/null && ! grep -q '"stem":' "$site"/pages/*index.json "$site"/index.json 2>/dev/null; then
  echo 'refused: the site'"'"'s map index has no "stem" field (the name each map'"'"'s files are stored under); add it as in index.json here' >&2
  exit 1
fi
# the editor built from its sources first, so a stale editor.js is never copied (needs npm ci in the viewer folder)
if [ -f "$here/editor/build.js" ]; then (cd "$here" && node -e "require.resolve('esbuild')" 2>/dev/null && node editor/build.js >/dev/null) || echo "note: editor/editor.js copied as it is (no esbuild here: npm ci in the viewer folder)"; fi
cp "$here/_includes/atlas-app.html" "$here/_includes/recipe.css" "$here/_includes/atlas-tags.css" "$here/_includes/look-lines.css" "$here/_includes/look-view.css" "$site/_includes/"
rm -f "$site/_includes/atlas-edit.js"   # the editor's older single file, from before editor/
rm -rf "$site/editor" && cp -r "$here/editor" "$site/editor"   # the editor, loaded by the viewer only where --m2-edit is on
for f in yrender/yrender.js converter/cdrender.js converter/cd_edit.js converter/cd_make.js converter/sbgn_edit.js converter/sbgn_worker.js converter/sbml_edit.js converter/sbgnml_read.js converter/sbml_read.js converter/sbml_first.js layout/layout.js layout/first_layout.js; do   # the renderers the editor runs, of the same commit
  mkdir -p "$site/renderers/$(dirname $f)" && cp "$here/renderers/$f" "$site/renderers/$f"
done
rm -rf "$site/overlay" && mkdir -p "$site/overlay" && cp "$here"/overlay/*.js "$site/overlay/"   # the overlay code, loaded when Overlays is first opened
cp "$here/sw.js" "$site/sw.js"   # the page kept for offline, registered by the viewer at the site's root
mkdir -p "$site/images/legend" && cp "$here"/images/legend/* "$site/images/legend/"   # the legend card the viewer opens
git -C "$here" log -1 --format='viewer-source/viewer-source.github.io %h' > "$site/_includes/VERSION"
mkdir -p "$site/images/theme" && cp "$here"/images/theme/* "$site/images/theme/"   # the pictures a theme lays (Cast iron 2's grain)
cat "$site/_includes/VERSION"
grep -q '"v":' "$site"/pages/*index.json "$site"/index.json 2>/dev/null || echo 'note: the site'"'"'s map index has no "v" field (each map'"'"'s version); add it as in index.json here'
