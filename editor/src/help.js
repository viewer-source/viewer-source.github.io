import { V } from './state.js';
import { box, on } from './core.js';

    // ---------- How to edit (editor/src/help.js) ----------
    // The one source of the editor's how-to (a window of its own, so the Edit window keeps its room for palettes and
    // new tools): shown at the place of the map's description window by the "?" after the tools, or the ? key while
    // editing; never open by itself (the switch to edit stays clean). A gesture or menu item not easy to find, added
    // or changed, gets its row here in the same change.
    // Short on purpose: only what a person would not find by trying (a drag moves, a handle resizes, Delete removes stay
    // out); each section a title, a header row or null, and rows of a gesture, what it does and, in Less obvious, the
    // maps it applies to.
    var MOD;
    function __run1() {   // run at start, in order (__start)
    MOD = /mac|iphone|ipad|ipod/i.test((navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || navigator.userAgent) ? 'Cmd' : 'Ctrl';
    }
    function helpList() {
      return [
        ['While editing', null, [
          ['Click, then drag', 'an item is selected first, then moved'],
          ['Drag on empty space or an item not selected', V.grab === false ? 'selects an area in place of the selection' : 'moves the map, as outside editing'],
        ].concat(V.grab === false ? [] : [['Prefer a drag to select an area, as in CellDesigner?', 'Settings, Gestures, Drag selects an area (recommended): a drag then selects, two fingers move the map']], [   // pointed to while unticked, the default
          ['Shift + click, Shift + drag', 'adds an item or an area to the selection; Shift + click takes an item out'],
          ['Shift + drag on what is selected', 'moves it by itself, out of what holds it'],
          ['Arrow keys', 'move what is selected by 1, with Shift by 10; with nothing selected, the next or previous map in the list'],
          [MOD + ' + Z, ' + MOD + ' + Shift + Z or ' + MOD + ' + Y', 'undo, redo the last change, of the map or of a setting'],
          [MOD + ' + A', 'select all'],
          [MOD + ' + S', 'save at once; while the changes are in this browser only, asks where to keep them'],
          [MOD + ' + C, ' + MOD + ' + X, ' + MOD + ' + V', 'copy, cut, paste what is selected, also into another map of the same format'],
          ['Esc', 'clears the selection'],
          ['Delete', 'remove what is selected, where it can be removed'],
          ['E, or ' + MOD + ' + E', 'switch between editing and viewing'],
          ['Right click in the list, Add map from file; or a file dropped on the list', 'opens your own map file in the list']])],
        ['Less obvious', ['Gesture', 'What it does', 'Maps'], [
          ['Double click a palette sign', 'keeps it in hand for several uses, Esc lets go', 'SBGN-ML, CellDesigner'],
          ['Drag between two entities with Consumption or Production', 'makes the process between them, with both arcs', 'SBGN-ML'],
          ['A sign kept in hand, dragged between two nodes', 'draws what the two ends call for: consumption, modulation, production', 'SBGN-ML, CellDesigner'],
          ['Drop an item on a complex', 'makes it a member, the complex packed round it', 'SBGN-ML, CellDesigner'],
          ['Double click a name, or Return or F2 with its item selected alone', 'types it in place', 'SBGN-ML, CellDesigner, GraphML compartments and complexes'],
          ['Click a state variable already selected', 'types its text in place (P, P@S505)', 'SBGN-ML'],
          ['Alt held while dragging or resizing', 'no snapping: any place, any size', 'all'],
          ['Esc during a drag', 'puts it back: nothing moved, resized, bent or made', 'all'],
          ['Click a line\u2019s end square, then arrow keys', 'moves its port by 1, with Shift by 10, round the node\u2019s outline or inside it (a CellDesigner line\u2019s end steps among its fixed places)', 'all'],
          ['Click a state variable, then arrow keys', 'moves it round the node\u2019s outline', 'SBGN-ML, CellDesigner'],
          ['Right click on a line', 'adds a bend point there, or removes the one clicked', 'all'],
          ['Right click on empty space', 'Remove all bend points, Snap map to grid, Repack all complexes, Standard sizes (SBGN-ML: proteins 40 high and every kind at its standard size and font, complexes repacked, the view kept; CellDesigner: every species outside a complex at the new size CellDesigner gives its kind, its centre kept); Save changes while the changes are in this browser only', 'all'],
          ['Right click on empty space, Replace with SBGN glyphs', 'turns the CellDesigner-only shapes (receptor, ion channel, truncated protein, ion, drug) into SBGN glyphs, one undo step', 'CellDesigner'],
          ['Bends in Properties, or Make bends rounded or sharp on a line\u2019s right click', 'a line\u2019s bends drawn sharp, rounded or curved, offered once it has bend points; the right click acts on the lines selected with it; Apply to all lines gives every line its bends and width (a straight line its width)', 'SBGN-ML, GraphML'],
          ['Right click on a line: Select all of this kind, or Select all lines', 'every line of its kind (a stimulation, a consumption), or every line of the map; then Properties, or a right click on one of them, changes them all in one step', 'all'],
          ['Right click on a bend point: Make bend curved or sharp', 'that point alone a curve or a sharp corner, the rest of the line as it is', 'SBGN-ML, GraphML'],
          ['Right click on lines: Lay along a circle', 'the selected lines (or the one clicked, once it has bend points) curved along one circle through their ends', 'SBGN-ML, GraphML'],
          ['Right click on a node of a selection: Make a circle (experimental)', 'the loop among the selected nodes put on a circle (the one with the most of them; none when two tie; lit on the map while the pointer is on the item): every member at its own angle, each process turned with the circle, the lines between them along it, any number of processes', 'SBGN-ML, GraphML'],
          ['Right click on empty space: Add circle (experimental)', 'a circle of its own, drawn while editing only: a node dragged near it lands on it and slides along it (a process at any angle, turned with it), a drag further takes it off; a member selected alone moves along it by the arrow keys (1, with Shift 10), never off it; a click inside or on one of its lines selects the circle (a second click on the line, the line), its corners or Diameter in Properties resize it (never smaller than its members need; a node joined to one member alone moves with it), with the grid shown, rings round it every Ring step (its own in Properties, else Grid size), and with Snap a node joined only to its members drops onto the nearest ring (where the radial line holds, at their crossing), Snap map to grid too; Grid off hides the rings, a drag inside or the arrow keys (1, with Shift 10) move it with them, Delete (its right-click: Remove circle) removes it and keeps the nodes where they are, its lines straight; the circle selected alone, ' + MOD + ' + C (its right-click: Copy) copies the circle itself, no members, ' + MOD + ' + X (Cut) copies it and removes it as Remove circle does, ' + MOD + ' + V pastes an empty circle one grid step right and down; Distribute evenly on its right-click spreads its members with equal room between them (members lined up with a node off the circle joined to them, and members shared with another circle, stay; several members selected: only they move); a member\'s right-click: Take off the circle; every member copied (' + MOD + ' + A, a selection) pastes as a circle again, and a circle whose last members are deleted or cut goes with them', 'SBGN-ML, GraphML'],
          ['The circle grid (Grid shown)', 'rings round each circle in the grid\'s grey, out to 120 from it on each side, the square grid left out there, at Grid size or the circle\'s own Ring step (its Properties), a light dot every 30 degrees on the outermost ring, and spokes across the rings every Angle step (5 degrees until changed, 0 at the top, every 15 degrees stronger); while a node that follows the square grid is dragged, the square grid over the rings; with Snap on, a circle made or resized has its centre on the grid and its diameter in whole ring steps, a node joined only to one circle\'s members ends where a ring crosses a spoke (a guide holding goes first: on the ring along it), a member sliding on its circle also stops at the spokes (its other stops first), and Snap map to grid puts those nodes on their nearest crossing, the members left as they are; Shift pressed once the drag has begun: the square grid', 'SBGN-ML, GraphML'],
          ['Right click on a complex', 'Name by members (A:B), Repack complex', 'all'],
          ['Right click on a process or logic gate', 'Turn process or Turn logic gate, a quarter clockwise', 'SBGN-ML, GraphML'],
          ['Right click on a process: Put on line (Process on its line, experimental)', 'the process on the straight line between its two neighbours, turned with it; dragged or moved by the arrow keys, it slides along it; Take off line sets it free', 'SBGN-ML, GraphML'],
          ['A reaction selected, then its square dragged or the arrow keys (Process on its line, experimental)', 'the square slides along its straight run (1, with Shift 10), never off it', 'CellDesigner'],
          ['Right click on an entity, a process or a modulation', 'Change identity: another kind, its lines kept', 'SBGN-ML, CellDesigner'],
          ['Right click on overlapping compartments', 'Bring forward, Send backward', 'SBGN-ML, GraphML'],
          ['Right click on an added reactant or product', 'Make main reactant, Make main product; Make line curved or straight (CellDesigner\u2019s own curve)', 'CellDesigner'],
          ['Add reactant or Add product, onto a reaction\u2019s line', 'joins a line to a reaction already there', 'CellDesigner'],
          ['A logic gate sign: click its inputs, then the reaction (NOT and ?: or drag from the input to it)', 'places the gate by itself', 'CellDesigner'],
          ['Image in Properties, or a PNG or SVG dropped on a compartment or species', 'an image drawn in the box; Fit box to image on the right click', 'CellDesigner'],
          ['Right click on empty map space, Add background image, or a PNG or SVG dropped there', 'an image under the whole map: click to select, drag to move, handles to resize (Shift keeps proportions), Delete to remove', 'CellDesigner'],
          ['Add text in the right click on empty map space, then typing (Enter a new line, Esc to end)', 'words anywhere, attached to nothing: drag to move, handles to resize, double click to type again, arrows to nudge, Delete to remove; Font size, Text colour in Properties, and Fit box to text on its right click. An area, Shift + click and ' + MOD + ' + A take texts with the rest, moved, deleted, cut and copied with it', 'CellDesigner'],
          ['Properties with several glyphs or several lines selected', 'the rows they share; a value that differs left empty, a value typed set for all of them in one undo step', 'SBGN-ML, CellDesigner'],
          ['Set as default, in Properties', 'the next ones of that kind made this size and look', 'SBGN-ML, CellDesigner'],
          ['Colours, Original', 'puts back the map\u2019s own colours after another choice', 'SBGN-ML, CellDesigner']]]
      ];
    }
    var helpBtn, helpBox;
    function __run2() {   // run at start, in order (__start)
    helpBtn = box.querySelector('#m2-ed-help'), helpBox = null;
    }
    function helpBuild() {
      var e = function (t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;'); };
      helpBox = document.createElement('div');
      helpBox.id = 'm2-ed-help-box'; helpBox.setAttribute('role', 'dialog'); helpBox.setAttribute('aria-label', 'How to edit'); helpBox.hidden = true;
      var table = function (head, rows) { return '<table>' + (head ? '<tr>' + head.map(function (h) { return '<th>' + e(h) + '</th>'; }).join('') + '</tr>' : '') + rows.map(function (r) { return '<tr>' + r.map(function (c, i) { return '<td>' + (i ? e(c) : V.keyCaps(e(c))) + '</td>'; }).join('') + '</tr>'; }).join('') + '</table>'; };
      helpBox.innerHTML = '<button type="button" class="m2-info-close m2-ui-close m2-ed-help-x" title="Close" aria-label="Close"><svg viewBox="0 0 14 14" aria-hidden="true"><path d="M2 2l10 10M12 2L2 12"/></svg></button><h3>How to edit</h3>' + helpList().map(function (s) { return '<h4>' + e(s[0]) + '</h4>' + table(s[1], s[2]); }).join('');
      document.body.appendChild(helpBox);
      helpBox.querySelector('.m2-ed-help-x').addEventListener('click', function () { help(false); });
    }
    function help(show, at) {   // show: true, false, or undefined to switch; at: a section's title, scrolled to
      if (!helpBox) helpBuild();
      show = show === undefined ? helpBox.hidden : show;
      if (show) { helpBox.remove(); helpBuild(); }   // built again, so the rows follow Settings (Drag selects an area)
      if (show) {   // at the place and width of the map's description window (the page's bigPut)
        helpBox.hidden = false;
        V.bigPut(helpBox);
        var h4 = at && Array.prototype.filter.call(helpBox.querySelectorAll('h4'), function (x) { return x.textContent === at; })[0];
        if (h4) helpBox.scrollTop = h4.offsetTop - 8;
      } else helpBox.hidden = true;
      helpBtn.setAttribute('aria-pressed', String(show));
    }
    function __run3() {   // run at start, in order (__start)
    helpBtn.addEventListener('click', function () { help(); });
    document.addEventListener('keydown', function (ev) {
      if (helpBox && !helpBox.hidden && ev.key === 'Escape') { help(false); ev.stopPropagation(); return; }
      if (ev.key !== '?' || ev.ctrlKey || ev.metaKey || ev.altKey || !on) return;
      var a = document.activeElement;
      if (a && (/input|textarea|select/i.test(a.tagName) || a.isContentEditable)) return;
      ev.preventDefault(); help();
    }, true);
    document.addEventListener('pointerdown', function (ev) {   // a click elsewhere closes it
      if (helpBox && !helpBox.hidden && !helpBox.contains(ev.target) && !helpBtn.contains(ev.target)) help(false);
    }, true);
    }

    export function __start() { __run1(); __run2(); __run3(); }   // the part's statements, in their order
    export { help, helpBox };
