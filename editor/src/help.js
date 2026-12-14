import { V } from './state.js';
import { box, on } from './core.js';

    // ---------- How to edit (editor/src/help.js) ----------
    // The one source of the editor's how-to (a popover, so the Edit window keeps its room for palettes and
    // new tools need): shown as a popover over the map's left edge by the "?" after the tools, or the ? key while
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
          ['Shift + click, Shift + drag', 'adds an item or an area to the selection; Shift + click takes an item out'],
          ['Shift + drag on what is selected', 'moves it by itself, out of what holds it'],
          ['Arrow keys', 'move what is selected by 1, with Shift by 10; with nothing selected, the next or previous map in the list'],
          [MOD + ' + Z, ' + MOD + ' + Shift + Z or ' + MOD + ' + Y', 'undo, redo the last change, of the map or of a setting'],
          [MOD + ' + A', 'select all'],
          [MOD + ' + S', 'save at once; while the changes are in this browser only, asks where to keep them'],
          [MOD + ' + C, ' + MOD + ' + X, ' + MOD + ' + V', 'copy, cut, paste what is selected, also into another map of the same format'],
          ['Esc', 'clears the selection'],
          ['Delete', 'remove what is selected, where it can be removed'],
          ['E, or ' + MOD + ' + E', 'switch between editing and viewing']]],
        ['Less obvious', ['Gesture', 'What it does', 'Maps'], [
          ['Double click a palette sign', 'keeps it in hand for several uses, Esc lets go', 'SBGN-ML, CellDesigner'],
          ['Drag between two entities with Consumption or Production', 'makes the process between them, with both arcs', 'SBGN-ML'],
          ['A sign kept in hand, dragged between two nodes', 'draws what the two ends call for: consumption, modulation, production', 'SBGN-ML, CellDesigner'],
          ['Drop a node on a complex', 'makes it a member, the complex packed round it', 'SBGN-ML, CellDesigner'],
          ['Double click a name', 'types it in place', 'SBGN-ML, CellDesigner'],
          ['Click a state variable already selected', 'types its text in place (P, P@S505)', 'SBGN-ML'],
          ['Alt held while dragging or resizing', 'no snapping: any place, any size', 'all'],
          ['Esc during a drag', 'puts it back: nothing moved, resized, bent or made', 'all'],
          ['Click a line\u2019s end square, then arrow keys', 'moves its port round the node\u2019s outline', 'all'],
          ['Click a state variable, then arrow keys', 'moves it round the node\u2019s outline', 'SBGN-ML, CellDesigner'],
          ['Right click on a line', 'adds a bend point there, or removes the one clicked', 'all'],
          ['Right click on empty space', 'Remove all bend points, Snap map to grid, Repack all complexes; Save changes while the changes are in this browser only', 'all'],
          ['Right click on empty space, Replace with SBGN glyphs', 'turns the CellDesigner-only shapes (receptor, ion channel, truncated protein, ion, drug) into SBGN glyphs, one undo step', 'CellDesigner'],
          ['Bends in Properties, or Make bends rounded or sharp on a line\u2019s right click', 'a line\u2019s bends drawn sharp, rounded or curved, offered once it has bend points; the right click acts on the lines selected with it; Apply to all lines gives every line its bends and width (a straight line its width)', 'SBGN-ML, GraphML'],
          ['Right click on a bend point: Make bend curved or sharp', 'that point alone a curve or a sharp corner, the rest of the line as it is', 'SBGN-ML, GraphML'],
          ['Right click on lines: Lay along a circle', 'the selected lines (or the one clicked, once it has bend points) curved along one circle through their ends', 'SBGN-ML, GraphML'],
          ['Right click on a node of a selection: Make a circle (Settings, Circles)', 'the loop among the selected nodes put on a circle (the one with the most of them; none when two tie; lit on the map while the pointer is on the item): molecules on it, processes where it runs level or upright, the lines between them along it; up to four processes. With Process on its line ticked too: every member at its own angle, each process turned with the circle, any number of processes', 'SBGN-ML, GraphML'],
          ['Right click on empty space: Add circle (Settings, Circles)', 'a circle of its own, drawn while editing only: a node dragged near it lands on it and slides along it (a process at any angle, turned with it, when Process on its line is ticked too), a drag further takes it off; a member selected alone moves along it by the arrow keys (1, with Shift 10; a process at the four places to the next free one), never off it; a click inside or on one of its lines selects the circle (a second click on the line, the line), its corners or Diameter in Properties resize it (never smaller than its members need; a node joined to one member alone moves with it), a drag inside moves it with them, Delete (its right-click: Remove circle) removes it and keeps the nodes where they are, its lines straight; Distribute nodes evenly on its right-click spreads its members with equal room between them (processes at the four places and members lined up with a node off the circle stay; several members selected: only they move); a member\'s right-click: Take off the circle', 'SBGN-ML, GraphML'],
          ['Right click on a complex', 'Name by members (A:B), Repack complex', 'all'],
          ['Right click on a process or logic gate', 'Turn process or Turn logic gate, a quarter clockwise', 'SBGN-ML, GraphML'],
          ['Right click on a process: Put on line (Settings, Process on its line)', 'the process on the straight line between its two neighbours, turned with it; dragged, it slides along it; Take off line sets it free', 'SBGN-ML, GraphML'],
          ['Right click on an entity, a process or a modulation', 'Change identity: another kind, its lines kept', 'SBGN-ML, CellDesigner'],
          ['Right click on overlapping compartments', 'Bring forward, Send backward', 'SBGN-ML, GraphML'],
          ['Right click on an added reactant or product', 'Make main reactant, Make main product; Make line curved or straight (CellDesigner\u2019s own curve)', 'CellDesigner'],
          ['Add reactant or Add product, onto a reaction\u2019s line', 'joins a line to a reaction already there', 'CellDesigner'],
          ['A logic gate sign: click its inputs, then the reaction (NOT and ?: or drag from the input to it)', 'places the gate by itself', 'CellDesigner'],
          ['Image in Properties, or a PNG or SVG dropped on a compartment or species', 'an image drawn in the box; Fit box to image on the right click', 'CellDesigner'],
          ['Right click on empty map space, Add background image, or a PNG or SVG dropped there', 'an image under the whole map: click to select, drag to move, handles to resize (Shift keeps proportions), Delete to remove', 'CellDesigner'],
          ['Text in the palette, then a click on the map and typing (Enter a new line, Esc to end)', 'words anywhere, attached to nothing: drag to move, handles to resize, double click to type again, arrows to nudge, Delete to remove; Font size, Text colour and Fit box to text in the left panel. An area, Shift with a click and Cmd+A take texts with the rest, moved, deleted, cut and copied with it', 'CellDesigner'],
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
      var table = function (head, rows) { return '<table>' + (head ? '<tr>' + head.map(function (h) { return '<th>' + e(h) + '</th>'; }).join('') + '</tr>' : '') + rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + e(c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</table>'; };
      helpBox.innerHTML = '<button type="button" class="m2-ed-help-x" aria-label="Close">\u00d7</button><h3>How to edit</h3>' + helpList().map(function (s) { return '<h4>' + e(s[0]) + '</h4>' + table(s[1], s[2]); }).join('');
      document.body.appendChild(helpBox);
      helpBox.querySelector('.m2-ed-help-x').addEventListener('click', function () { help(false); });
    }
    function help(show, at) {   // show: true, false, or undefined to switch; at: a section's title, scrolled to
      if (!helpBox) helpBuild();
      show = show === undefined ? helpBox.hidden : show;
      if (show) { helpBox.remove(); helpBuild(); }   // built again, so the rows follow Settings (Drag selects an area)
      if (show) {   // over the map's edge on the "?"'s side (left, or right with the Edit window on the right), level with it; on a narrow page under it
        var b = helpBtn.getBoundingClientRect(), p = V.view.getBoundingClientRect(), right = b.left > p.left + p.width / 2;
        helpBox.hidden = false;
        var k = V.pz(), w = helpBox.offsetWidth * k, h = helpBox.offsetHeight * k, left = right ? Math.min(p.right - 28 - w, b.left - 8 - w) : Math.max(p.left + 28, b.right + 8), top = b.top;   // past the separator over the map window's edge
        if (right ? left < 16 : left + w > V.winW() - 16) { left = Math.max(16, Math.min(b.right - w, V.winW() - 16 - w)); top = b.bottom + 6; }
        helpBox.style.left = left / k + 'px'; helpBox.style.top = Math.max(16, Math.min(top, V.winH() - 16 - h)) / k + 'px';   // a fixed box in the page's zoomed units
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
