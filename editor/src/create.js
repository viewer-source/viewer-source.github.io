import { shared, V, RK } from './state.js';
import { ownClips, ownDo, ownAny, bendLocked, madeFix, twinsOf, G, GE, HANDLE, MODS, Y, asSpace, at, emptyClick, moving, movedIds, box, boxOf, changed, commit, complexHere, cutShape, doc, edges2, editing, f1, fmt, full, gE, gN, gridSet, grown, hit, holder, holderSize, holds, oneMeasure, hubEnd, hubPorts, inComplex, inRim, landBox, keyTake, kindWindow, landMarks, lateItem, layTool, map, moveFix, name, nodes2, num, on, origFromFolder, origToFolder, outlineD, overlap, ownMenus, ownSels, paint, parse, parseFix, quiet, rclick, realizerOf, refit, regroup, remember, render, rimOf, roleOf, roomy, setBoxes, setPort, setText, settle, shifted, site, srcEd, subItem, sx, sy, takes, toGrid, under, undo, unpush, warn, noteSay, x0, y0 } from './core.js';
import { bx, livePose } from './live.js';
import { GEO, sbO } from './sbgn.js';
import { sbPicItems, sbIconPicItems, afKind, cardAll, cardAt, hubGroup, hybridActs, palKind, palOn, sbNameDown, sbOn, PF_SB, sbAnts, sbCols, sbColsRow, sbFileAf, sbFormAf, sbFormOk, sbLookSet, sbNotation, sbNotationSet, sbCloneColour, sbLimits, sbReversible, svBase, svCopies, svDeleteSb, svShareMove, svShareText } from './sbcreate.js';
import { sbJs } from './engines.js';
import { CD_DEF_KEY, CD_GATE, PF_CD, cdClick, cdDeleteItem, cdFill, cdGateMarks, cdGhost, cdInfo, cdItems, cdKind, cdMake, cdNameDown, cdOverMarks, cdPal } from './cdcreate.js';
import { origAll, origKeep, origGh, origPut } from './own.js';
import NT from '../../renderers/converter/notation.js';   // the notation's kinds and rules table
import { annotateItem, findFor, findWrite, findOnline, onlineDb, findProc, tablesDates } from './annotate.js';

// a failure handled here noted where tests read it (self.__failures; release/empty-handlers.js)
function failed(where, e) { var l = self.__failures || (self.__failures = []); if (l.length < 500) l.push({ where: where, at: Date.now(), what: String(e && e.message ? (e.name || 'Error') + ': ' + e.message : e).slice(0, 300) }); }
    // ---------- making new things: the palette (editor/src/create.js) ----------
    // The full editor: entities taken from a palette in the Edit window, as in yEd and Newt. A click on
    // a sign takes it for one use: the next click on the map puts it there and the sign lets go; a double click keeps it
    // in hand for several in a row, until a click on the sign again or Esc; a sign
    // dragged onto the map is put where it is dropped. The pointer stays the plain arrow. Only at the full level (V.level:
    // every map but an SBML map and a page whose include says edit="layout"), and on SBGN-ML maps: sbgn_edit (renderers/converter/sbgn_edit.js, its master, tested against the
    // converter by tests/sbgn-create.js) writes what is made into the editor's GraphML as the converter writes it, and
    // into the SBGN-ML file. Made here: a macromolecule, its name, its state variables (added from the right-click menu over
    // a macromolecule, not from the palette), its units of
    // information (free text, typed in SBGN's notation), a multimer or a
    // single macromolecule again (right-click Make multimer, Make macromolecule), and deleting them; a simple chemical,
    // 40 by 40 at the map's scale, with its name only (no state variable or unit of information on it,
    // though SBGN allows them: CellDesigner keeps none, and they are rarely used there).
    // Nothing asks for a name when made: a double click on a named entity or a
    // state variable, or a click on a state variable already selected, opens its text in place, in the glyph's own
    // colours and font; Enter or a click elsewhere keeps it, Esc not.
    // The other glyphs (perturbing agent, phenotype, nucleic acid feature, empty set,
    // complex, submap, compartment with line thickness 2 pixels, unspecified entity; nothing else of the
    // SBGN card): each made empty at its size (sbgn_edit SIZE), named by a double click (not the empty
    // set); a nucleic acid feature takes units of information from its right-click menu, ct:mRNA and ct:gene offered;
    // a complex is made empty, beside others (members by a drop onto it); a compartment lies under what is there, its border 2, and
    // takes in every glyph and compartment whose box lies fully inside it (regroup in core.js); any glyph made goes into
    // the innermost compartment that holds its box fully
    var PRESET;
    function __run1() {   // run at start, in order (__start)
    PRESET = { 'nucleic acid feature ct:gene': ['nucleic acid feature', ['ct:gene']], 'nucleic acid feature ct:mRNA': ['nucleic acid feature', ['ct:mRNA']] };
    }
    function baseKind(k) { return PRESET[k] ? PRESET[k][0] : k; }
    var PAL_PD, PHENO, OTHER, GATES_PD, ARC_PD, DELAY, INFL, ACT, ACT_UNIT, ACT_NAME, ACTS, PD_SIGN, ACTS_CD, NAF_ACT, NAF_CT, nafSplit, ACT_PROT, ACT_REST, ACT_REST_CD, PERT, LOGIC;
    function __run2() {   // run at start, in order (__start)
    PAL_PD = [   // groups named as SBGN's PD reference card, ordered
      // nodes first, the gates, the arcs last; the gates and the arcs each start a block of the one list (palSigns);
      // each sign fills the 24-unit box as far as the tools' own signs do (as large as the ? beside them)
      ['Entity pool nodes', [['macromolecule', 'Macromolecule', '<rect x="1.5" y="5" width="21" height="14" rx="3.5"/>'],
        ['simple chemical', 'Simple chemical', '<circle cx="12" cy="12" r="7"/>'],   // as tall as the macromolecule's sign
        // two presets in place of the bare one (conceptual type gene and conceptual type mRNA, so the kind is always clear
        // and compatible: CellDesigner has a gene and an RNA, no nucleic acid feature): each
        // made with its unit of information (PRESET), which can be retyped or deleted as any other; the signs' words centred
        // in the shape at one size, mRNA in its own capitals (the unit made stays ct:mRNA)
        ['nucleic acid feature ct:gene', 'Nucleic acid feature, ct:gene', '<path d="M1.5 5h21v9.5q0 4.5-4.5 4.5h-12q-4.5 0-4.5-4.5z"/><text x="12" y="14" text-anchor="middle" font-size="5.5">gene</text>'],
        ['nucleic acid feature ct:mRNA', 'Nucleic acid feature, ct:mRNA', '<path d="M1.5 5h21v9.5q0 4.5-4.5 4.5h-12q-4.5 0-4.5-4.5z"/><text x="12" y="14" text-anchor="middle" font-size="5.5">mRNA</text>'],
        ['unspecified entity', 'Unspecified entity', '<ellipse cx="12" cy="12" rx="10.5" ry="7"/>'],
        ['complex', 'Complex', '<path d="M6 4h12l4 4v8l-4 4h-12l-4-4v-8z"/>'],
        ['perturbing agent', 'Perturbing agent', '<path d="M1.5 5h21l-3.5 7 3.5 7h-21l3.5-7z"/>'],
        ['source and sink', 'Empty set (source and sink)', '<circle cx="12" cy="12" r="8"/><path d="M4 20l16-16"/>']]],
      // processes (process, omitted, uncertain; no association or dissociation, by choice): a bare
      // square, its antennas grown by its first arc; the other kinds from its right-click menu too
      ['Process nodes', [['process', 'Process', '<rect x="5" y="5" width="14" height="14"/>'],
        ['omitted process', 'Omitted process', '<rect x="5" y="5" width="14" height="14"/><path d="M9 15l2.5-6M12.5 15l2.5-6" class="in"/>'],
        ['uncertain process', 'Uncertain process', '<rect x="5" y="5" width="14" height="14"/><path d="M9.8 10.2a2.2 2.2 0 1 1 3.2 2c-.7.4-1 .8-1 1.6" class="in"/><circle class="dot" cx="12" cy="16.4" r=".8"/>'],
        ['phenotype', 'Phenotype', '<path d="M6 5h12l4.5 7-4.5 7h-12l-4.5-7z"/>']]],
      // the card's one-sign sections (Container Nodes, Encapsulation Node) joined, as Newt's Other nodes (no
      // group of a single sign)
      ['Other nodes', [['compartment', 'Compartment', '<rect x="1.5" y="3" width="21" height="18" rx="4.5" stroke-width="2.2"/>'],
        ['submap', 'Submap', '<rect x="1.5" y="4" width="21" height="16"/>'],
        // a tag: dropped on a submap's border it is that submap's terminal, sliding along it; elsewhere a free tag. Only
        // with the palette's CellDesigner compatible unticked (CellDesigner has neither; compat()); its sign the
        // macromolecule's box with the phenotype's point
        ['tag', 'Tag / terminal', '<path d="M1.5 5h16.5l4.5 7-4.5 7h-16.5z"/>']]],
      // logic gates (with SBGN's equivalence operator), a
      // circle with its word or sign, made bare as a process, its antennas grown by its arcs; marks inside a sign are class
      // 'in', a dot class 'dot', letters plain <text>: their weight is the Edit window's one rule (atlas-app.html, Sign weights)
      ['Logical operators', [['and', 'AND', '<circle cx="12" cy="12" r="10"/><text x="12" y="14.7" text-anchor="middle" font-size="7.4" letter-spacing="-.1">AND</text>'],
        ['or', 'OR', '<circle cx="12" cy="12" r="10"/><text x="12" y="14.9" text-anchor="middle" font-size="8.2">OR</text>'],
        ['not', 'NOT', '<circle cx="12" cy="12" r="10"/><text x="12" y="14.7" text-anchor="middle" font-size="7.4" letter-spacing="-.1">NOT</text>'],
        ['equivalence', 'Equivalence', '<circle cx="12" cy="12" r="10"/><path d="M7.5 8.8h9M7.5 12h9M7.5 15.2h9" class="in"/>']], true],
      // arcs: drawn by a drag from a node with the arc's sign picked
      ['Connecting arcs', [['consumption', 'Consumption / logic arc', '<path d="M3 12h18"/>'],
        ['production', 'Production', '<path d="M3 12h11"/><path d="M13 7.5l8 4.5-8 4.5z" fill="currentColor"/>'],
        // the modulations, by use: catalysis, the most used, first; modulation, the least used, last
        ['catalysis', 'Catalysis', '<path d="M3 12h12"/><circle cx="18" cy="12" r="3"/>'],
        ['stimulation', 'Stimulation', '<path d="M3 12h10"/><path d="M13 7.5l8 4.5-8 4.5z"/>'],
        ['inhibition', 'Inhibition', '<path d="M3 12h17M20 7.5v9"/>'],
        ['necessary stimulation', 'Necessary stimulation', '<path d="M3 12h10M10 7v10"/><path d="M13 7.5l8 4.5-8 4.5z"/>'],
        ['modulation', 'Modulation', '<path d="M3 12h10"/><path d="M13 12l4-4 4 4-4 4z"/>']], true]
    ];
    // Activity Flow (two tabs, PD and AF, and under AF the
    // view, Reduced notation (CellDesigner) or SBGN: one set of rules, two ways of drawing the nodes). A node made in either
    // view is the same glyph in the file: a biological activity whose unit of information holds its entity (none for a
    // protein's; sbgn_edit write), drawn in the SBGN view as the activity (a sharp-cornered rectangle, the unit small at
    // its top right), in the reduced notation view as the entity itself. No processes, no empty set, no consumption or production, no catalysis (AF has
    // none); the four influences of the AF reference card under its names; the delay (tau) added to the gates, the
    // equivalence kept (AF lacks it only because its specification was not updated)
    PHENO = PAL_PD[1][1].filter(function (q) { return q[0] === 'phenotype'; })[0], OTHER = PAL_PD[2];
    GATES_PD = PAL_PD[3][1], ARC_PD = {};
    PAL_PD[4][1].forEach(function (q) { ARC_PD[q[0]] = q; });
    DELAY = ['delay', 'Delay', '<circle cx="12" cy="12" r="10"/><text x="12" y="17" text-anchor="middle" font-size="14" fill="currentColor" stroke="none">\u03c4</text>'];
    INFL = [['stimulation', 'Positive influence'], ['inhibition', 'Negative influence'], ['modulation', 'Unknown influence'], ['necessary stimulation', 'Necessary stimulation']];
    // the activities, all the same size: Activity, a sharp rectangle with no unit (a protein's, as SBGN's AF examples), then one for each
    // entity with its unit at the top right (sbgn_edit.afUnitBox), the protein's twice as wide as high, the metabolite's a
    // circle; the rectangle's top edge left open under the unit, the unit an inner mark (Sign weights). ACT_UNIT: the
    // unit each makes ('' none). The logic arc, the bare line into a gate, its own sign here
    ACT = ['activity', 'Activity', '<rect x="1.5" y="5" width="21" height="14"/>'];
    ACT_UNIT = { activity: '' }, ACT_NAME = {};   // the palette's kind -> its unit, and back
    ACTS = [ACT].concat([['macromolecule', 'Protein activity', '<rect x="10.5" y="2.5" width="10" height="5" rx="1.6"/>', 10.5, 20.5],
      ['simple chemical', 'Metabolite activity', '<circle cx="18" cy="5" r="2.5"/>', 15.5, 20.5],
      ['nucleic acid feature', 'Nucleic acid feature activity', '<path d="M10.5 2.5h10v3.4q0 1.6-1.6 1.6h-6.8q-1.6 0-1.6-1.6z"/>', 10.5, 20.5],
      ['complex', 'Complex activity', '<path d="M12 2.5h7l1.5 1.5v2l-1.5 1.5h-7l-1.5-1.5v-2z"/>', 10.5, 20.5],
      ['unspecified entity', 'Unspecified entity activity', '<ellipse cx="15.5" cy="5" rx="5" ry="2.5"/>', 10.5, 20.5]].map(function (q) {
      var kind = q[1].toLowerCase();
      ACT_UNIT[kind] = q[0]; ACT_NAME[q[0]] = kind;
      return [kind, q[1], '<path d="M' + q[3] + ' 5H1.5v14h21V5H' + q[4] + '"/><g class="in">' + q[2] + '</g>'];
    }));
    // the reduced notation view's activities (drawn there as the simple entity, in the SBGN
    // view as the activity): the kinds of ACTS, so the file is the same whichever view drew them, as the entity glyphs (the
    // PD palette's signs), SBGN's names kept in either view; no bare Activity, the protein's being it: saved with no
    // unit, as the SBGN view's Activity (a protein's activity gets no unit by default), the others with theirs
    PD_SIGN = {}; PAL_PD[0][1].forEach(function (q) { PD_SIGN[q[0]] = q[2]; });
    PD_SIGN['nucleic acid feature'] = '<path d="M1.5 5h21v9.5q0 4.5-4.5 4.5h-12q-4.5 0-4.5-4.5z"/>';
    ACTS_CD = ['macromolecule', 'simple chemical', 'nucleic acid feature', 'complex', 'unspecified entity'].map(function (c) {
      var k = ACT_NAME[c]; return [c === 'macromolecule' ? 'activity' : k, ACTS.filter(function (q) { return q[0] === k; })[0][1], PD_SIGN[c]];
    });
    // a nucleic acid feature's activity as two presets, in both views (gene told apart
    // from mRNA; the AF specification's conceptual types, text in the unit as SBGN-ML keeps it): made with the unit's
    // text ct:gene or ct:mRNA (PRESET), retyped or removed from its right-click menu; the signs' words as the PD presets'
    NAF_ACT = 'nucleic acid feature activity', NAF_CT = [['ct:gene', 'gene'], ['ct:mRNA', 'mRNA']];   // the conceptual types and their signs' words
    NAF_CT.forEach(function (q) { PRESET[NAF_ACT + ' ' + q[0]] = [NAF_ACT, [q[0]]]; });
    nafSplit = function (set, sbgnLook) {
      return [].concat.apply([], set.map(function (q) {
        if (q[0] !== NAF_ACT) return [q];
        return NAF_CT.map(function (c) {
          var sign = sbgnLook ? q[2] + '<text x="12" y="15.9" text-anchor="middle" font-size="5.5">' + c[1] + '</text>' : PAL_PD[0][1].filter(function (p) { return p[0] === 'nucleic acid feature ' + c[0]; })[0][2];
          return [NAF_ACT + ' ' + c[0], q[1] + ', ' + c[0], sign];
        });
      }));
    };
    ACTS = nafSplit(ACTS, true); ACTS_CD = nafSplit(ACTS_CD, false);
    // Protein auxiliary unit (a tick box: what is seen is what the file gets; ticked, the palette's protein activity
    // has the protein box): the first sign of both views is the protein's activity, in the SBGN
    // view the sharp rectangle with the protein's box when ticked (Protein activity, its unit a macromolecule), plain when
    // not (Activity, no unit); in the reduced notation view the protein's sign either way (the
    // glyph is drawn there as the entity); then the other kinds as before
    ACT_PROT = ACTS.filter(function (q) { return q[0] === 'protein activity'; })[0];
    ACT_REST = ACTS.filter(function (q) { return q !== ACT && q !== ACT_PROT; }), ACT_REST_CD = ACTS_CD.filter(function (q) { return q[0] !== 'activity'; });
    PERT = ['perturbing agent', 'Perturbation', PAL_PD[0][1].filter(function (q) { return q[0] === 'perturbing agent'; })[0][2]];
    LOGIC = ['logic arc', 'Logic arc', '<path d="M3 12h18"/>'];
    }
    function palAf(sbgnLook, prot) {
      var first = prot ? ACT_PROT : ACT;   // in the reduced notation view its sign the protein's, as drawn there (no box on entities), as the view's other signs
      return [
        ['Activity nodes', [sbgnLook ? first : [first[0], first[1], PD_SIGN.macromolecule]].concat(sbgnLook ? ACT_REST : ACT_REST_CD, [PHENO, PERT])],
        OTHER,
        ['Logical operators', GATES_PD.concat([DELAY]), true],
        ['Arcs', INFL.map(function (x) { var q = ARC_PD[x[0]]; return [q[0], sbgnLook || x[0] === 'necessary stimulation' ? x[1] : q[1] + ' (' + x[1].toLowerCase() + ')', q[2]]; }).concat([LOGIC]), true]
      ];
    }
    var PALS, ARCS, MODK;
    function __run3() {   // run at start, in order (__start)
    PALS = { pd: PAL_PD, rn: palAf(false), sbgn: palAf(true), rnP: palAf(false, true), sbgnP: palAf(true, true) };
    ARCS = {}, MODK = {};   // the signs that draw an arc, not a glyph (Connecting arcs, Modulating arcs), and among them the modulations
    PAL_PD[4][1].forEach(function (q) { ARCS[q[0]] = 1; if (!/^(consumption|production)$/.test(q[0])) MODK[q[0]] = 1; });   // sbgn_edit loads later
    ARCS['logic arc'] = 1;
    }
    function arcTool() { return tool && ARCS[tool.kind] ? tool.kind : null; }
    var tool, pal, PAL_KEY, palSet;
    function __run4() {   // run at start, in order (__start)
    tool = null;   // { kind, sticky } in hand
    pal = document.createElement('div');
    pal.className = 'm2-ed-palette'; pal.hidden = true; pal.setAttribute('role', 'toolbar'); pal.setAttribute('aria-label', 'Palette');
    // which set the palette shows: PD or AF, and AF's look, per map in this browser; a map not chosen yet
    // starts on what its file is (an Activity Flow file AF in the SBGN view, else PD)
    PAL_KEY = 'atlas-edit-palette', palSet = { lang: 'pd' };
    RK.when(function () { [PAL_KEY, CHOICE_KEY || 'atlas-edit-map-choices'].forEach(function (k) { try { var t = localStorage.getItem(k), all = t && RK.in(JSON.parse(t) || {}); if (all && JSON.stringify(RK.out(all)) !== t) localStorage.setItem(k, JSON.stringify(RK.out(all))); } catch (e) { failed("create.js __run4", e); } }); });   // the palettes and the map choices under the IDs once the list is in
    }
    function palStore() { try { return RK.in(JSON.parse(localStorage.getItem(PAL_KEY)) || {}); } catch (e) { return {}; } }   // each map's under its ID (rec.key), written so (rec.out)
    function palId() { return site && (site.id || site.path) || name || null; }   // the map edited (V.current is the editor's own entry then)
    function palFor() {   // the map's choice, else from its file
      var all = palStore(), id = palId(), k = id && all[id], af = sbFileAf();
      // an Activity Flow file always opens on the AF tab: a PD tab kept in this browser does not carry over to it
      if (k && (k.lang === 'pd' || k.lang === 'af')) return { lang: af ? 'af' : k.lang, strict: k.strict === true, sbgn: k.sbgn === true, cdc: k.cdc != null ? k.cdc === true : nt().val.cdc };
      return { lang: af ? 'af' : 'pd', strict: !nt().val.rn, sbgn: nt().val.sbgn, cdc: nt().val.cdc };   // a map with no choice of its own: Settings, Notation, New maps start with
    }
    function palKeep() { var all = palStore(), id = palId(); if (!id) return; all[id] = palSet; try { localStorage.setItem(PAL_KEY, JSON.stringify(RK.out(all))); } catch (e) { failed("create.js palKeep", e); } }
    function palSign(q) {
      return '<button type="button" class="m2-ui-sign" data-make="' + q[0] + '" title="' + q[1] + ((q[0] === 'and' || q[0] === 'or') && !noteSays('fan').refuse ? ', several lines out (experimental)' : '') + (ARCS[q[0]] ? ': drag from one node to another (click: once; double click: several)' : CD_GATE[q[0]] ? (/^(NOT|UNKNOWN)$/.test(CD_GATE[q[0]]) ? ': drag from the input to the reaction\u2019s square or the target species, or click one then the other' : ': click the inputs, then the reaction\u2019s square or the target species') + ' (double click: several)' : ' (click: once; double click: several)') + '" aria-label="' + q[1] + '" aria-pressed="false">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true">' + q[2] + '</svg></button>';
    }
    // the one list in blocks: a group marked as starting a block (its third item, true) begins a new row, so the list reads
    // as a few small groups with no names; always at the panel's usual width, and on a narrowed panel kept while they cost
    // no row more than the plain list would at its width and every width below the usual one (palBlocks), else the plain
    // list, so a narrowed panel stays compact
    function palSigns(set) {
      var blocks = [];
      set.forEach(function (s, i) { if (!i || s[2]) blocks.push(0); blocks[blocks.length - 1] += s[1].length; });
      return '<div class="m2-ed-prow" data-blocks="' + blocks.join(',') + '">' + set.map(function (s, i) { return (i && s[2] ? '<span class="m2-ed-pbr" aria-hidden="true"></span>' : '') + s[1].map(palSign).join(''); }).join('') + '</div>';
    }
    // the notation, PD or AF, and with AF its look, as sign buttons in one row (icons that stay pressed,
    // so nothing in the Edit window draws the eye): PD and AF as letters at
    // about 13 px, as large as text buttons, the look as the glyph it draws, SBGN's
    // activity (a rectangle with the entity's shape on its top edge) or the entity itself (Reduced notation), the names in
    // the titles; the look is the file's form: a click turns the file (sbLookSet), so the view mode draws what the editor drew
    // PD and AF only choose the palette, Activity Flow or Process Description, on every map, nothing else;
    // what the map is follows what is drawn (palKind, write)
    // Reduced notation, ticked by default (as CellDesigner's View, Change Toolbar Visible, Reduced Notation; the free way
    // by default, as in CellDesigner, unticked on purpose for the restriction, e.g. for teaching): under PD a modulation may end on an
    // entity, and a gate's output go to one, as CellDesigner's reduced notation, while ticked; per map in this browser
    // (`strict`, true when unticked)
    function hybOn() { return palLangNow() === 'pd' && !mapPdo() && !sbgnStrict(); }
    // the map's own limits: an SBGN-ML map's file (sbLimits, written by the panel's ticks), else this browser's per map (palSet)
    function mapPdo() { var L = sbLimits(); return L && L.pdOnly != null ? L.pdOnly : palSet.strict === true; }
    // a CellDesigner map has neither tick of its own (palShow does not sync palSet there, so it would hold another map's)
    function mapStrict() { if (shared.F.line) return false; var L = sbLimits(); return L && L.strict != null ? L.strict : palSet.sbgn === true; }
    function mapCdc() { if (shared.F.line) return false; var L = sbLimits(); return L && L.cdc != null ? L.cdc : palSet.cdc === true; }
    // Settings, Notation, New maps start with (atlas-app.html, V.notation): the values a new map takes, and a map whose file
    // has no choice of its own. A page without it (an older page with this editor): none ticked
    var NT0;
    function nt() { return V.notation || NT0 || (NT0 = { val: { sbgn: false, rn: true, cdc: false, prot: false, bind: false, clone: false, sitesShown: false }, preset: 'Default' }); }
    function strictWhy() { return within().sbgn && !mapStrict() ? 'Strict SBGN is set in Settings, Preset' : 'Strict SBGN is ticked in the palette'; }
    function redWhy() { return 'Process Description only is ticked in the panel'; }
    // Strict SBGN, unticked by default (per map in this browser, `sbgn`): ticked, what is drawn from then on keeps to the
    // SBGN specification of the map's own notation alone (mapLang; notation.js, the set strict), whatever palette tab is
    // shown. A Process Description map: no reduced notation (its tick box shown pale, its own tick kept), no proposed
    // demerging links, a process's one catalysis and one necessary stimulation, an empty set's one line, nothing from a
    // phenotype. An Activity Flow map: AF's influences, no equivalence operator, no demerging links. Unticked, the
    // specification and what CellDesigner allows beyond it (a phenotype a reaction's reactant or modifier). What the map
    // holds is never changed by it
    function sbgnSet() { return !!within().sbgn || mapStrict(); }   // Strict SBGN ticked, Settings' limit or the map's own
    function sbgnStrict() { return limitOn('sbgn', 'lines'); }   // the line rules of the specification alone, on this map
    // the notation the map open is in, read from the map, never from the palette tab: an Activity Flow map 'af', a Process
    // Description one (reduced notation lines included) 'pd'. A map that does not say (empty; entities alone with no line
    // and no process, as an Activity Flow map's reduced notation view starts; a map with no palette of its own, palKind
    // 'empty') follows the tab. Read once per map text (palKind reads the map's icons)
    var langMemo;
    function mapKindNow() {
      if (langMemo && langMemo[0] === shared.text) return langMemo[1];
      var k = palKind();
      if (k === 'pd' && !edges2.length && !nodes2.some(function (n, i) { var q = ntKind(i); return q && q.kind === 'process'; })) k = 'empty';
      langMemo = [shared.text, k];
      return k;
    }
    function mapPdKind() { var k = mapKindNow(); return k === 'pd' || k === 'hybrid'; }   // the map read as Process Description, never by the tab
    function mapLang() { var k = mapKindNow(); return k === 'af' ? 'af' : k === 'pd' || k === 'hybrid' ? 'pd' : palLangNow(); }
    // Settings, Preset (atlas-app.html, V.within): limits new drawing keeps to, the file's own choices unchanged. A
    // page without it: none
    function within() { var w = V.within || {}; return { sbgn: !!w.sbgn, cdc: !!w.cdc }; }
    // one break lifts one row (notation matrix finding 18; the owner: a map that contradicts the setup "removes certain
    // limitations accordingly"): a limit set in Settings does not hold, on the map open, for the rows of notation.js
    // FEATURES the map already holds beyond it, so those can be drawn more of; every other row it refuses still holds.
    // The map's own tick lifts nothing. { key: true } by the rows' key ('sbgn' or 'cdc')
    function lifted(lim) {
      if (!within()[lim] || (lim === 'sbgn' ? mapStrict() : mapCdc())) return {};
      var o = (mapBreaks().in || {})[lim] || {}, L = {};
      Object.keys(o).forEach(function (k) { if (o[k].length) L[k] = true; });
      return L;
    }
    function limitOn(lim, key) { return (lim === 'sbgn' ? mapStrict() : mapCdc()) || (!!within()[lim] && !lifted(lim)[key]); }   // a limit holds for that row here
    // what the map open holds beyond each limit, read from the map in its own notation (mapLang), nothing kept (once per
    // map text): beyond Strict SBGN a line the notation's rules refuse (on a PD map reduced notation and what CellDesigner
    // allows beyond the specification: notation.js, the set strict), a logic gate with several lines out, a process on
    // its line, a circle, on an AF map an equivalence operator; beyond Process Description only a line of reduced
    // notation; beyond CellDesigner compatible a logic gate with several lines out, a tag, a submap's terminal, a delay and
    // the units CellDesigner holds nowhere: each limit's rows of notation.js FEATURES, by their detectors.
    // { sbgn, cdc, pdo } whether it breaks each, delays their count, lang the notation, pdKind the map read
    // as PD (not by the tab), and in has the items by kind, node and line ids (the line under the limits)
    var brMemo;
    function mapBreaks() {
      if (!shared.text || !shared.F) return {};
      if (shared.F.line) return shared.F.line.breaks ? shared.F.line.breaks() : {};   // a format's own lines and palette (CellDesigner: cdcreate.js cdBreaks)
      var lang = mapLang();
      if (brMemo && brMemo[0] === shared.text && brMemo[2] === lang) return brMemo[1];
      // the detectors, each the items of one kind a map holds (notation.js FEATURES names them), then each limit's rows
      var D = { strictLines: [], reducedLines: [], gateFanout: [], beads: [], circles: [], equivalences: [], tags: [], terminals: [], delays: [], cdUnits: [], naStates: [], complexStates: [], gateChains: [] }, outs = {}, arc = {};
      brMemo = [shared.text, {}, lang];   // the checks' own reasons ask within() again while this runs
      try { (shared.F.circles && shared.F.circles.read() || []).forEach(function (c) { D.circles.push(c.m || []); }); } catch (e) { failed("create.js mapBreaks", e); }
      try { if (shared.text.indexOf('style.bead') >= 0 && sbJs && sbJs.beadIds) D.beads = sbJs.beadIds(shared.text).slice(); } catch (e) { failed("create.js mapBreaks", e); }
      nodes2.forEach(function (n, i) {
        if (roleOf(i) === 'tag') (n.sub != null ? D.terminals : D.tags).push(n.id);
        var k = ntKind(i); if (k && k.kind === 'gate' && k.cls === 'delay') D.delays.push(n.id);
        if (k && k.kind === 'gate' && k.cls === 'equivalence') D.equivalences.push(n.id);
      });
      if (lang !== 'af') cdBeyond(D);
      edges2.forEach(function (e) {
        var ks = ntKind(e.s); if (ks && ks.kind === 'gate') (outs[e.s] = outs[e.s] || []).push(e.id);
        var kt = ks && ks.kind === 'gate' && ks.cls !== 'equivalence' && ntKind(e.t); if (kt && kt.kind === 'gate' && kt.cls !== 'equivalence') D.gateChains.push(e.id);   // a gate feeding a gate
      });
      Object.keys(outs).forEach(function (g) { if (outs[g].length > 1) outs[g].forEach(function (id) { arc[id] = 1; D.gateFanout.push(id); }); });
      var at = lineTable();
      edges2.forEach(function (e, j) {
        var ks = ntKind(e.s), kt = ntKind(e.t);
        if (arc[e.id] || !ks || !kt || !edges2[j]) return;
        var cls = moveCls(j, e.s, e.t), chk = ntCheck(cls, e.s, e.t, j, at), noGate = function (c) { return c === 'gateOneOut' ? null : chk(c); };
        var base = lang === 'af' ? ['af'] : ['pd'];   // the map's own notation
        var free = NT.allowed(cls, ks, kt, { sets: base.concat(lang === 'af' ? [] : ['reduced'], ['fanout']), check: noGate });   // what the editor draws with no limit
        if (free) return;
        if (NT.allowed(cls, ks, kt, { sets: base.concat(['strict']), check: noGate })) D.strictLines.push(e.id);
        if (lang === 'pd' && NT.allowed(cls, ks, kt, { sets: ['pd', 'fanout'], check: noGate })) D.reducedLines.push(e.id);   // reduced notation: beyond Process Description only
      });
      var IN = {};
      [['sbgn', 'strict'], ['cdc', 'cdc'], ['pdo', 'pdo']].forEach(function (q) {
        var o = IN[q[0]] = {};
        NT.FEATURES.forEach(function (r) { if (r.key && (NT.says(r, q[1], 'pd') === 'refuse' || NT.says(r, q[1], 'af') === 'refuse')) o[r.key] = o[r.key] || []; });   // every key the limit can name in either notation, empty or not
        NT.limitRows(q[1], lang).forEach(function (r) { o[r.key] = o[r.key].concat(D[r.detect]); });
      });
      var any = function (o) { return Object.keys(o).some(function (k) { return o[k].length > 0; }); };
      var b = { sbgn: any(IN.sbgn), cdc: any(IN.cdc), pdo: any(IN.pdo), delays: D.delays.length, lang: lang, pdKind: mapPdKind(), in: IN };   // in: lifted() and the veto, by row
      brMemo = [shared.text, b, lang];
      return b;
    }
    function lineTable() {   // node index -> the indices of its lines (a loop once)
      var at = {};
      edges2.forEach(function (e, j) { (at[e.s] = at[e.s] || []).push(j); if (e.t !== e.s) (at[e.t] = at[e.t] || []).push(j); });
      return at;
    }
    // no limit in force on the map open (Settings' or the map's own): the change's check needs only the delays a
    // Process Description map refuses, counted without reading the map's lines
    function limitsHeld() { var w = V.within || {}; return !!(w.sbgn || w.cdc || mapStrict() || mapCdc() || mapPdo()); }
    function lightBreaks() {
      var n = 0;
      nodes2.forEach(function (x, i) { var k = ntKind(i); if (k && k.kind === 'gate' && k.cls === 'delay') n++; });
      return { light: true, delays: n, lang: mapLang(), pdKind: mapPdKind() };
    }
    // the auxiliary units an SBGN-ML map holds that CellDesigner cannot (notes/notation-matrix/units, findings 36 and 39;
    // measured through the converter and seen in CellDesigner 4.4.2): a state variable on a nucleic acid feature or on a
    // complex (the converter leaves those out, finding 16), a unit of information on a compartment; into the detectors D
    // (naStates, complexStates, cdUnits) by node id, one per icon
    function cdBeyond(D) {
      var res = null;
      nodes2.forEach(function (n, i) {
        var to = n.comp ? [UI, D.cdUnits] : n.shape.kind === 'NucleicAcidFeature' ? [SV, D.naStates] : n.shape.kind === 'Complex' ? [SV, D.complexStates] : null;
        if (!to) return;
        svList(i, res || (res = svIcons())).forEach(function (q) { if (q[3] === to[0]) to[1].push(n.id); });
      });
    }
    // the line under the limits (book/settings-logic.md, decision 6): a limit ticked, in Settings or as the map's own tick,
    // on a map that holds what it does not allow, named by kind and count, with Select them; nothing greyed, nothing removed
    function limWords() { var W = {}; NT.FEATURES.forEach(function (r) { if (r.key && !W[r.key]) W[r.key] = r.name; }); return W; }   // by key, in the table's order
    function limLines() {
      var b = mapBreaks(), w = V.within || {}, out = [];
      if (!b.in) return out;
      var sel = {}; NT.FEATURES.forEach(function (r) { if (r.key && r.sel) sel[r.key] = r.sel; });   // what each row's detector gives: lines, a circle's members, else nodes
      var one = function (key, name) {
        var o = b.in[key], parts = [], n = [], e = [], W = limWords();
        Object.keys(W).forEach(function (k) {
          var L = o[k]; if (!L || !L.length) return;
          parts.push(L.length + ' ' + W[k][L.length === 1 ? 0 : 1]);
          var to = sel[k] === 'lines' ? e : n; to.push.apply(to, sel[k] === 'members' ? [].concat.apply([], L) : L);
        });
        if (parts.length) out.push({ key: key, text: 'This map holds what ' + name + ' does not allow: ' + parts.join(', ') + '.', n: n, e: e });
      };
      if (w.sbgn || mapStrict()) one('sbgn', NT.LIMITS.strict);
      else if (mapPdo() && b.lang === 'pd') one('pdo', NT.LIMITS.pdo);
      if (w.cdc || mapCdc()) one('cdc', NT.LIMITS.cdc);
      return out;
    }
    var limShown;
    function limFill() {
      var el = pal.querySelector('.m2-ed-plim'), L = limLines(), key = JSON.stringify(L.map(function (q) { return q.text; }));
      if (limShown === key && el.isConnected) return;
      limShown = key;
      el.hidden = !L.length;
      el.innerHTML = L.map(function (q) { return '<p>' + q.text + ' <button type="button" class="m2-ui-text m2-ui-silent" data-lim="' + q.key + '">Select them</button></p>'; }).join('');
    }
    function limSelect(key) {   // the items the line names, selected as a press would, nothing else
      var q = limLines().filter(function (x) { return x.key === key; })[0];
      if (!q) return;
      shared.selN = []; shared.selP = []; shared.selE = []; shared.part = null;
      nodes2.forEach(function (x, i) { if (q.n.indexOf(x.id) >= 0) shared.selN.push(i); });
      edges2.forEach(function (x, k) { if (q.e.indexOf(x.id) >= 0) shared.selE.push(k); });
      render(); paint();
    }
    function __run65() {   // run at start, in order (__start)
    window.m2EditBreaks = function () { brMemo = null; return mapBreaks(); };   // the tests' look at what the map breaks
    window.m2EditLimitOn = function (lim, key) { return limitOn(lim, key); };   // the tests' look at whether a limit holds for a row here
    window.m2EditHow = function (a, b, kind) {   // the tests' look at what a line drawn from node a to node b (ids) with sign kind would be (linkHow), drawing nothing
      var ix = function (id) { for (var i = 0; i < nodes2.length; i++) if (nodes2[i].id === id) return i; return -1; }, keep = tool;
      tool = kind ? { kind: kind } : null;
      try { return linkHow(ix(a), ix(b), null); } finally { tool = keep; }
    };
    // every change, whatever way it comes in (drawing, a moved end, Change identity, paste, a menu item): one that makes a
    // map that keeps a limit break it is undone at once, with the reason (core.js commit). A limit kept: Settings' limit or
    // the map's own tick, on a map that did not break it before the change
    shared.vetoes = [function (pre) {
      var light = !shared.F.line && !limitsHeld();
      if (!arguments.length) return light ? lightBreaks() : mapBreaks();
      if (light || (pre && pre.light)) {   // no limit before or after the change (a limit turned on by the change itself holds from the next one)
        var nl = shared.F.line ? mapBreaks() : lightBreaks();
        return nl.pdKind && pre && pre.lang !== 'af' && (nl.delays || 0) > (pre.delays || 0) ? 'A Process Description map takes no delay, so it was undone.' : null;
      }
      var now = mapBreaks(), w = V.within || {};
      // a row is kept when the map held none of it before the change: what it held already can grow (one break lifts one row)
      var grew = function (lim) { var a = pre && pre.in && pre.in[lim] || {}, z = now.in && now.in[lim] || {}; return pre && Object.keys(z).some(function (k) { return z[k].length > 0 && !(a[k] || []).length; }); };
      if (now.pdKind && pre && pre.lang !== 'af' && (now.delays || 0) > (pre.delays || 0)) return 'A Process Description map takes no delay, so it was undone.';
      if ((w.sbgn || mapStrict()) && grew('sbgn')) return 'Not under Strict SBGN: this change adds what SBGN ' + (now.lang === 'af' ? 'Activity Flow' : 'Process Description') + ' does not allow, so it was undone.';
      if (mapPdo() && grew('pdo')) return 'Not under Process Description only: this change adds a line between entities (reduced notation), so it was undone.';
      if ((w.cdc || mapCdc()) && grew('cdc')) return 'Undone: CellDesigner cannot hold this change (CellDesigner compatible is ticked).';
      return null;
    }];
    }
    // Settings that depend on each other (atlas-app.html, V.pairs, the table of pairs): what the table says of a target
    // (rn, sbgn, cdc, fan, bead, ring) on the map open, { hide, pale, refuse, set }. A page without it: nothing
    // A target that is a row of notation.js FEATURES (fan, bead, ring, rn) is asked with each limit as it holds for that row
    // on this map (limitOn); the others with the limits as ticked
    var pairKey;
    function noteSays(target) {
      if (!V.pairs) return {};
      if (!pairKey) { pairKey = {}; NT.FEATURES.forEach(function (r) { if (r.pair && r.key) pairKey[r.pair] = r.key; }); }
      var w = within(), k = pairKey[target];
      return V.pairs(target, { sbgn: k ? limitOn('sbgn', k) : sbgnSet(), cdc: k ? limitOn('cdc', k) : compat(), af: mapLang() === 'af', withinSbgn: !!w.sbgn, withinCdc: !!w.cdc });
    }
    function palLangNow() { return palSet.lang === 'af' ? 'af' : 'pd'; }
    // the views (SBGN or CellDesigner) only where the map is pure Activity Flow or still empty (the AF SBGN view has no
    // process); elsewhere the reduced notation view, no switch shown
    function palViews() { var k = palKind(); return palLangNow() === 'af' && (k === 'af' || k === 'empty'); }
    // the two views shown under the AF tab on every SBGN-ML map: on one with what only Process Description has the reduced
    // notation view, SBGN AF view refused with the reason (sbLookSet)
    function palLooks() { return palLangNow() === 'af' && palOn() && sbFormOk(); }
    // Activity Flow has no state variables, and an activity one unit of information: its shape the entity's kind, its text
    // free, set from the activity's right-click menu, never by a click on the unit
    function afMap() { return palOn() && palLangNow() === 'af'; }
    // the view is the file's form (sbcreate.js sbFormAf): SBGN AF view on a file written as Activity Flow, the reduced
    // notation view on one written as Process Description (entities linked directly); a click turns the file (sbLookSet)
    function palLookNow() { return palViews() && sbFormAf() ? 'sbgn' : 'rn'; }
    function palBtn(attr, title, sign) { return '<button type="button" class="m2-ui-sign" ' + attr + ' title="' + title + '" aria-label="' + title + '" aria-pressed="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true">' + sign + '</svg></button>'; }
    function palTab(lang, title, name) { return '<button type="button" role="tab" data-lang="' + lang + '" title="' + title + '" aria-label="' + title + '" aria-selected="false" tabindex="-1">' + name + '</button>'; }
    function palTabLine() { var t = pal.querySelector('.m2-ed-pnot'); if (t && V.tabLine && t.offsetWidth) V.tabLine(t); }   // redrawn when the open tab changes or the strip is shown or resized
    function palView(look, name, title) { return '<button type="button" role="radio" data-look="' + look + '" title="' + title + '" aria-label="' + title + '" aria-checked="false"><span class="m2-ed-radio" aria-hidden="true"></span>' + name + '</button>'; }
    // the circled i beside the views and the tick boxes: its text in data-info, shown in the page's info window (.m2-itip, atlas-app.html)
    var INFO;
    function __run5() {   // run at start, in order (__start)
    INFO = {
      strict: 'Ticked, the SBGN Process Description rules alone: stimulation, inhibition, necessary stimulation and modulation end on a process. Unticked (the default), they may also link entities, phenotypes and submaps (reduced notation, CellDesigner\'s Reduced Notation); other tools may not read such maps. In force while Strict SBGN is ticked.',
      sbgnPd: 'New drawing keeps to SBGN alone: Process Description on a Process Description map, Activity Flow on an Activity Flow map. Unticked (the default), also extensions such as a phenotype as a reactant or modifier.',
      rn: 'Each activity saved as its entity, joined by direct links, as in CellDesigner\'s reduced notation. The map is saved as a Process Description SBGN-ML file; other tools may read such links as errors.',
      sbgn: 'Follows SBGN Activity Flow. The map is saved as an Activity Flow SBGN-ML file. Refused while the map holds what only Process Description has (a process, a state variable, members), named when refused.',
      prot: 'Ticked, protein activities show their auxiliary unit. An activity without one is a protein activity by default.',
      bind: 'The map draws association and dissociation as their glyphs wherever a process binds or splits a complex, found by the software. Unticked, every process is drawn as a process.',
      sites: 'Each state variable shows its site, as P@S1177. Unticked, the value alone is drawn and the site stays in the file. Saved with the map.',
      clone: 'A glyph drawn more than once on the map carries a clone marker on every copy. Its colour, and its transparency in percent: 0, solid; 100, not seen.',
      cdc: 'The palette offers only what CellDesigner and MINERVA can hold. Unticked, it adds tags, submap terminals, demerging arcs and, on an Activity Flow map, delays. What the map holds is not changed.'
    };
    }
    function palTip(line, name, t) {
      t = t.replace(/&/g, '&amp;').replace(/"/g, '&quot;');   // into attributes
      return '<div class="m2-ed-pline">' + line + '<button type="button" class="m2-ed-pinfo m2-ed-ptip m2-itip" aria-label="About ' + name + '" data-info="' + t + '" aria-expanded="false"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" aria-hidden="true"><circle cx="8" cy="8" r="7.2" stroke-width="1.1"/><path d="M8 7.3v4.2" stroke-width="1.8" stroke-linecap="round"/><circle cx="8" cy="4.6" r="1.2" fill="currentColor" stroke="none"/></svg></button></div>';
    }
    var palSignsEl;
    function __run6() {   // run at start, in order (__start)
    // the notation as tabs on a line, drawn as the map list's Website and GitHub tabs (V.tabLine, atlas-app.html spaceLine):
    // short tabs of two letters, so a third notation (ER) adds a tab; the open one is the tab the line rises into
    pal.innerHTML = '<div class="m2-ed-pnot" role="tablist" aria-label="Notation"><svg aria-hidden="true"><path/></svg>' +
      palTab('pd', 'Process Description', 'PD') + palTab('af', 'Activity Flow', 'AF') +
      '</div>' +
      // AF's two views as named round choices under the tabs (icons there would read as
      // glyphs to drag onto the map), shown only where the views apply (palViews)
      '<div class="m2-ed-plook" role="radiogroup" aria-label="Activity Flow view">' +
      palTip(palView('rn', 'Reduced notation view', 'Reduced notation view: each activity saved as its entity, the file Process Description'), 'Reduced notation view', INFO.rn) +
      palTip(palView('sbgn', 'SBGN AF view', 'SBGN Activity Flow view: each entity saved as its SBGN activity, the file Activity Flow'), 'SBGN Activity Flow view', INFO.sbgn) + '</div>' +
      // Notation, folded so the panel stays one row as choices are added, its button naming the preset the map's ticks match (foldName);
      // open, the limits shown in the panel, then under a line the map's own choices
      '<div class="m2-ed-pfold"><button type="button" class="m2-ed-pfoldb" aria-expanded="false" title="The map\u2019s choices and the limits"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 4l4 4-4 4"/></svg><span>Notation</span><span class="m2-ed-pfoldv"></span></button></div>' +
      '<div class="m2-ed-pfoldin" hidden>' +
      // the limits first, in Settings’ order (Strict SBGN, CellDesigner compatible, Process Description only), with the
      // line naming what breaks one; under a line the map’s drawing choices, in Settings’ New maps order
      '<div class="m2-ed-pblk m2-ed-psbgn">' + palTip('<label class="m2-ed-phyb" title="Ticked, new drawing keeps to SBGN: no reduced notation, no gate with several lines out, no equivalence operator on an Activity Flow map, and no Put on line, Make a circle or Add circle."><input type="checkbox" data-pair="sbgn"><span>Strict SBGN</span></label>', 'Strict SBGN', INFO.sbgnPd) + '</div>' +
      '<div class="m2-ed-pblk m2-ed-pcdc">' + palTip('<label class="m2-ed-phyb" title="Ticked, only what CellDesigner and MINERVA can hold: no tags, submap terminals, gates with several lines out, or delays on an Activity Flow map."><input type="checkbox" data-pair="cdc"><span>CellDesigner compatible</span></label>', 'CellDesigner compatible', INFO.cdc) + '</div>' +
      '<div class="m2-ed-pblk m2-ed-pstrict">' + palTip('<label class="m2-ed-phyb" title="Ticked, a modulation or a logic gate\u2019s output ends on a process only. Unticked (the default), it may also end on an entity (reduced notation)."><input type="checkbox" data-pair="rn"><span>Process Description only</span></label>', 'Process Description only', INFO.strict) + '</div>' +
      '<div class="m2-ed-plim" hidden></div>' +
      '<div class="m2-ed-pfsep"></div>' +
      '<div class="m2-ed-pblk m2-ed-pprot">' + palTip('<label class="m2-ed-phyb" title="Ticked, every protein activity has an auxiliary unit, drawn and saved."><input type="checkbox" data-pair="prot"><span>Protein auxiliary unit</span></label>', 'Protein auxiliary unit', INFO.prot) + '</div>' +
      '<div class="m2-ed-pblk m2-ed-pbind" hidden>' + palTip('<label class="m2-ed-phyb" title="Ticked, bindings drawn as association and dissociation."><input type="checkbox" data-pair="bind"><span>Association and dissociation</span></label>', 'Association and dissociation', INFO.bind) + '</div>' +
      // clone markers, apart from the notation ticks: the tick, then while ticked their colour and its transparency
      '<div class="m2-ed-psec m2-ed-pclone" hidden>' +
      '<div class="m2-ed-pblk">' + palTip('<label class="m2-ed-phyb" title="Ticked, glyphs drawn more than once carry a clone marker."><input type="checkbox" data-pair="clones"><span>Show clone markers</span></label>', 'Clone markers', INFO.clone) + '</div>' +
      '<table class="m2-ed-ptab m2-ed-pccol" hidden><tbody><tr><th><label for="m2-ed-pccol-f">Colour</label></th><td><span class="m2-ed-pc"><input type="color" tabindex="-1" aria-label="Clone marker colour, picker"><input type="text" id="m2-ed-pccol-f" spellcheck="false" autocomplete="off" placeholder="#BDBDBD" title="#RRGGBB; empty, grey"></span></td></tr>' +
      '<tr><th><label for="m2-ed-pccol-t">Transparency</label></th><td><span class="m2-ed-pc"><input type="number" id="m2-ed-pccol-t" min="0" max="100" step="1" placeholder="0" title="0 %, solid; 100 %, not seen"><span>%</span></span></td></tr></tbody></table></div>' +
      '<div class="m2-ed-pblk m2-ed-psites" hidden>' + palTip('<label class="m2-ed-phyb" title="Ticked, sites drawn on their state variables."><input type="checkbox" data-pair="sites"><span>Show sites</span></label>', 'Show sites', INFO.sites) + '</div>' +
      '</div>' +   // the fold's end: the glyphs below it stay in sight while the fold is closed
      '<div class="m2-ed-psigns"></div>';
    palSignsEl = pal.querySelector('.m2-ed-psigns');
    }
    function palBlocks() {   // the blocks of the one list shown, or the plain list (palSigns)
      var row = palSignsEl.querySelector('.m2-ed-prow[data-blocks]'), b = row && row.querySelector('button');
      if (!row || !b) return;
      var n = row.dataset.blocks.split(',').map(Number), all = n.reduce(function (a, x) { return a + x; }, 0);
      // blocks whenever a row holds 5 signs or more (the panel's usual width); narrower, only while they cost no row more
      // than the plain list at this width and every width up to 5 signs (the panel's max-width no longer sets that bound)
      var gap = parseFloat(getComputedStyle(row).columnGap) || 0, step = b.offsetWidth + gap;
      var cols = Math.max(1, Math.floor((row.clientWidth + gap) / step)), top = Math.max(cols, 5), flat = false;
      for (var c = cols; c < top && !flat; c++) flat = n.reduce(function (a, x) { return a + Math.ceil(x / c); }, 0) > Math.ceil(all / c);
      row.classList.toggle('m2-ed-pflat', flat);
    }
    function __run7() {   // run at start, in order (__start)
    if (window.ResizeObserver) new ResizeObserver(palBlocks).observe(palSignsEl);
    if (window.ResizeObserver) new ResizeObserver(palTabLine).observe(pal.querySelector('.m2-ed-pnot'));
    pal.querySelector('.m2-ed-pnot').addEventListener('keydown', function (e) {   // a tab list's keys: Left and Right open the tab beside
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      var l = Array.prototype.filter.call(e.currentTarget.querySelectorAll('button[data-lang]'), function (b) { return !b.disabled; }), i = l.indexOf(document.activeElement);
      e.preventDefault(); e.stopPropagation();
      var n = l[(i + (e.key === 'ArrowRight' ? 1 : l.length - 1)) % l.length]; if (n) { n.click(); n.focus(); }
    });
    }
    function palKey() { return palLangNow() === 'pd' ? 'pd' : palLookNow() + (protOn ? 'P' : ''); }
    // CellDesigner compatible, the palette's tick box above Strict SBGN (an SBGN-ML map's file, cd-compatible, as its other
    // limits; else per map in this browser, palSet.cdc, a map with no choice of its own taking Settings' New maps start
    // with; undone as a setting or as a change of the map): ticked, the palette offers only what CellDesigner can hold (notation.js FEATURES, the rows CellDesigner compatible
    // refuses); unticked, the palette adds the tag (and the submap's terminals) and AF's delay (CellDesigner has no delay, the converter joins its input to its target; the
    // equivalence stays, written as CellDesigner's unknown gate); a missing key reads unticked. What a map already holds is never changed by it. Not shown on
    // a CellDesigner map, whose palette is CellDesigner's own
    function compat() { return !!within().cdc || mapCdc(); }   // CellDesigner compatible ticked, Settings' limit or the map's own
    // what the palette takes away from a set (notation.js signsOff): CellDesigner compatible the signs it refuses; a Process
    // Description map the delay, whatever the tab (Activity Flow's alone); Strict SBGN the equivalence operator from
    // Activity Flow's signs
    function palOff() { return NT.signsOff({ cdc: compat(), strict: sbgnSet(), lift: { cdc: lifted('cdc'), strict: lifted('sbgn') }, lang: mapLang(), pdKind: mapPdKind() }); }
    function cdcNo(id) { var r = NT.feature(id); return compat() && NT.says(r, 'cdc', mapLang()) === 'refuse' && !lifted('cdc')[r.key]; }   // a right-click offer CellDesigner compatible takes away (FEATURES)
    function palSet0(set) { var o = palOff(); return Object.keys(o).length ? set.map(function (g) { return [g[0], g[1].filter(function (q) { return !o[q[0]]; }), g[2]]; }) : set; }
    // the tick box's state lives in the file: on opening, ticked when the map's protein activities all
    // carry the protein's unit, unticked when none or some do; read again after every change where they all agree (an
    // undo of the tick included), kept where they are mixed or there are none, so new protein activities follow it
    var protOn, protMemo;
    function __run9() {   // run at start, in order (__start)
    protOn = false, protMemo = [null, null];
    }
    function protFile() {   // true: every protein activity has the box; false: none; null: mixed, or no protein activity (one whose unit has text not counted: it keeps its unit either way)
      if (protMemo[0] === shared.text) return protMemo[1];
      var A = sbJs.activities(shared.text, null, true), u = Object.keys(A).map(function (k) { return A[k]; }).filter(function (x) { return x === '' || x === 'macromolecule'; });
      var r = !u.length ? null : u.every(function (x) { return x === 'macromolecule'; }) ? true : u.every(function (x) { return x === ''; }) ? false : null;
      protMemo = [shared.text, r];
      return r;
    }
    // the map's own choices for new nodes (Style, Colours) in a block of their own under the palette (pmap), shown where
    // Properties is while nothing is selected: rows as Properties' (the name, then a field with its arrow), the field's
    // list a small window of its own over the page, as a graph editor's drop-down: the field's width at least, under the
    // field, above it where the window has no room below; closed by a choice, Escape, a press elsewhere, a scroll or a
    // resize. Rows in the order made.
    // o: { key, label, title, list: [[id, name, title]], get(), set(id), sq(id): the choice's squares as HTML, or none }
    var pmap, ddOpen;
    function __run10() {   // run at start, in order (__start)
    pmap = document.createElement('div'); pmap.className = 'm2-ed-pmap'; pmap.hidden = true;
    pmap.innerHTML = '<table class="m2-ed-ptab"></table>';
    ddOpen = null;
    }   // the open list's window (_r: its row, _t and _list: the map and choices it was made from)
    function ddClose() {
      if (!ddOpen) return;
      var f = ddOpen._r.querySelector('.m2-ed-pdd'), back = ddOpen._keys && ddOpen.contains(document.activeElement);
      f.setAttribute('aria-expanded', 'false');
      ddOpen.remove(); ddOpen = null;
      if (back) f.focus();   // opened by the keys: the focus back on its field
    }
    function __run11() {   // run at start, in order (__start)
    document.addEventListener('pointerdown', function (e) { if (ddOpen && !ddOpen.contains(e.target) && !ddOpen._r.contains(e.target)) ddClose(); }, true);
    // the list's keys, before the editor's own (arrows would also move the selection): up and down walk the choices,
    // Enter or Space choose (the focused button's own click), Escape closes the list only; another key (Tab too) closes it and goes on
    document.addEventListener('keydown', function (e) {
      if (!ddOpen || e.key === 'Enter' || e.key === ' ' || /^(Shift|Control|Alt|Meta)$/.test(e.key)) return;
      if (!/^(ArrowDown|ArrowUp|Escape)$/.test(e.key)) { if (/^Arrow/.test(e.key)) e.preventDefault(); ddClose(); return; }   // left or right only closes it, as Escape (never a step to another map)
      e.stopImmediatePropagation(); e.preventDefault();
      if (e.key === 'Escape') { ddClose(); return; }
      var list = Array.prototype.slice.call(ddOpen.querySelectorAll('button')); if (!list.length) return;
      var i = list.indexOf(document.activeElement), d = e.key === 'ArrowDown' ? 1 : -1;
      if (i < 0) i = list.findIndex(function (b) { return b.getAttribute('aria-selected') === 'true'; });
      list[i < 0 ? (d > 0 ? 0 : list.length - 1) : (i + d + list.length) % list.length].focus();
    }, true);
    window.addEventListener('resize', ddClose);
    document.addEventListener('scroll', function (e) { if (ddOpen && !ddOpen.contains(e.target)) ddClose(); }, true);
    }
    function palDrop(o) {
      var r = pmap.querySelector('tr[data-k="' + o.key + '"]');
      if (!r) {
        r = document.createElement('tr'); r.dataset.k = o.key;
        r.innerHTML = '<th></th><td><button type="button" class="m2-ed-pdd" aria-haspopup="listbox" aria-expanded="false"><span></span><svg viewBox="0 0 10 6" aria-hidden="true"><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.4"/></svg></button></td>';
        var bx = r.querySelector('button');
        bx.addEventListener('click', function (e) {
          e.stopPropagation();
          var was = ddOpen && ddOpen._r === r, keys = e.detail === 0; ddClose(); bx.blur();   // the editor's keys work at once
          if (was) return;
          var q = r._o, m = q.get(), box = document.createElement('div');
          box.className = 'm2-cx m2-ed-pdl'; box.setAttribute('role', 'listbox'); box.setAttribute('aria-label', q.label);
          q.list.forEach(function (c) {
            var b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'option'); b.setAttribute('aria-selected', String(c[0] === m));
            b.title = c[2];
            b.innerHTML = '<span>' + c[1] + '</span>' + (q.sq ? q.sq(c[0]) : '');
            b.addEventListener('click', function (ev) { ev.stopPropagation(); var same = box._t === srcEd(); ddClose(); if (same) { q.set(c[0]); palDrop(q); } });   // the map it was opened on
            box.appendChild(b);
          });
          document.body.appendChild(box);
          // under the field, its left edge on the field's and at least its width; above it where the window has no room
          // below and more above; inside the window. The page's own zoom: a fixed box is placed in its units
          var f = bx.getBoundingClientRect(), k = box.getBoundingClientRect().width / box.offsetWidth || 1;
          box.style.minWidth = f.width / k + 'px';
          var w = box.offsetWidth * k, h = box.offsetHeight * k, below = V.winH() - 4 - f.bottom, above = f.top - 4;
          var y = h + 2 * k <= below || below >= above ? f.bottom + 2 * k : f.top - 2 * k - h;
          box.style.left = Math.max(4, Math.min(f.left, V.winW() - 4 - w)) / k + 'px';
          box.style.top = Math.max(4, Math.min(y, V.winH() - 4 - h)) / k + 'px';
          ddOpen = box; box._r = r; box._t = srcEd(); box._list = q.list; box._keys = keys; bx.setAttribute('aria-expanded', 'true');
          if (keys) { var s = box.querySelector('[aria-selected="true"]') || box.firstChild; if (s) s.focus(); }   // opened by Enter or Space (detail 0: no pointer): the keys walk the list
        });
        pmap.querySelector(':scope > table:not(.m2-ed-pft)').appendChild(r);   // the map's own table (a CellDesigner free text's is put first)
      }
      r._o = o;
      if (ddOpen && ddOpen._r === r && (ddOpen._t !== srcEd() || ddOpen._list !== o.list)) ddClose();   // the map changed (an edit, an undo, another format): its squares and choices would be stale
      var th = r.firstChild, f = r.querySelector('.m2-ed-pdd'), cur = o.get(), v = o.list.filter(function (c) { return c[0] === cur; })[0][1];
      if (th.textContent !== o.label) th.textContent = o.label;
      if (f.title !== o.title) { f.title = o.title; f.setAttribute('aria-label', o.label + ', ' + o.title); }
      if (f.firstChild.textContent !== v) f.firstChild.textContent = v;   // written only when changed (every paint comes here)
      return r;
    }
    // Style and Colours belong to the map: kept per map in this browser (map -> { style, cols }), as the palette's set is
    // (PAL_KEY), so another map opened shows its own. Colours a map was given no choice on are read from the map (mapCols)
    var CHOICE_KEY, choiceMemo;
    function __run12() {   // run at start, in order (__start)
    CHOICE_KEY = 'atlas-edit-map-choices', choiceMemo = {};
    try { ['atlas-edit-style', 'atlas-edit-sb-colours', 'atlas-edit-cd-colours'].forEach(function (k) { localStorage.removeItem(k); }); } catch (e) { failed("create.js __run12", e); }
    }   // the earlier choices for every map at once
    function choicesKept() { try { return RK.in(JSON.parse(localStorage.getItem(CHOICE_KEY)) || {}); } catch (e) { return {}; } }   // the same (rec.in)
    function mapChoice(what, ids) { var id = palId(), k = id && choicesKept()[id], v = k && k[what]; return ids.indexOf(v) >= 0 ? v : null; }
    function keepMapChoice(what, v) {
      var all = choicesKept(), id = palId();
      choiceMemo = {};
      if (!id) return;
      (all[id] = all[id] || {})[what] = v;
      try { localStorage.setItem(CHOICE_KEY, JSON.stringify(RK.out(all))); } catch (e) { failed("create.js keepMapChoice", e); }
    }
    // Original, Colours' first choice: the map's own colours. Taken (the format's colours(), by element) when another
    // choice is made while the map is in its own colours, kept per map in this browser and with the map on GitHub
    // (own.js origPut) or in the folder (core.js origToFolder), and put back by Original, each
    // element the record knows; one added since keeps its colour, and the map as it then is is its own again (taken at
    // the next choice). New glyphs under Original: the colour most of their kind have on the map
    // the record itself: own.js origAll, origKeep, origDrop (beside origPut and the copies that carry it)
    var pickSeq;
    function __run14() {   // run at start, in order (__start)
    pickSeq = 0;
    SCHEME_MORE = { linen: { protein: '#C1D7CE', metabolite: '#F0EDDE' } };   // its compartment Mist and sage's #F7F6F3
    }
    function colsPick(v, cur, take, back, recolour) {   // a choice of Colours on the map (cur: the one it shows): take its own colours, put them back, or recolour
      var id = palId(), seq = ++pickSeq;
      if (v === 'file') {
        if (!id) { palDid([CHOICE_KEY], function () { keepMapChoice('cols', 'file'); }); return; }
        var mine0 = origAll()[id] || null, s0 = site;
        Promise.all([origGh(), origFromFolder(id)]).then(function (o) {
          if (seq !== pickSeq || !on || site !== s0 || palId() !== id) return;   // another choice, map or Done meanwhile
          var r = [o[0], o[1]].reduce(function (a, x) { return x && typeof x === 'object' && (x.fill || x.node) && (!a || (x.at || 0) > (a.at || 0)) ? x : a; }, mine0);   // the newest: GitHub's, the folder's or this browser's
          if (r && r !== mine0) origKeep(id, Object.assign({}, r, { sent: r === o[0] ? 1 : undefined }));   // kept here too, so the field reads it
          if (!r) { palDid([CHOICE_KEY], function () { keepMapChoice('cols', 'file'); }); paint(); return; }   // no colours of this map kept: the map stays as it is, nothing said; the choice alone its undo step
          keepMapChoice('cols', 'file');   // only now: a choice made while GitHub was asked still saw the map's scheme (no record taken from it)
          back(r);
          paint();
        });
        return;
      }
      if (id && cur === 'file') {   // the map in its own colours, as the field shows (after an undo too)
        var r = take(), was = origAll()[id], bare = function (o) { return JSON.stringify(Object.assign({}, o, { at: 0, sent: 0 })); };
        var same = !!was && bare(was) === bare(r);
        r.at = same ? was.at : Date.now();
        if (same && was.sent) r.sent = was.sent;
        if (!origKeep(id, r)) warn('Map colours not kept in this browser.');
        origToFolder(id, r);   // without a token, the folder's hidden .viewer/ (core.js); a map not in the folder yet gets it with its first file
        if (!r.sent) origPut(r, function () { var all = origAll(); if (all[id] && all[id].at === r.at) { all[id].sent = 1; origKeep(id, all[id]); } });   // GitHub once per change of the colours (own.js)
      }
      var keys = [CHOICE_KEY].map(function (k) { return id ? k + '#' + id : k; }), was = V.lsSnap(keys);
      keepMapChoice('cols', v);
      if (!recolour(v)) V.lsDid(was, palAgain);   // nothing on the map changed: the choice alone its undo step (as palDid), so Cmd+Z takes it back and the map's waiting redo goes
    }
    // the map's Colours: the choice kept for it while the map still shows it (Custom always); else the first
    // of ids the map shows (is: every filled glyph as that choice colours it, its lines apart; Confetti every one a confetti
    // pastel), else Original. So a map recoloured elsewhere, or a recolour undone, shows what the map now is. Read once per
    // change of the map
    // is(m): true, false, or null where the map has nothing to read (an empty map: a kept choice stands, none is read).
    // An SBGN-ML map's moves and resizes change no colour: read again only when more than places changed (sbgn.js GEO)
    function mapCols(ids, is) {
      var id = palId(), b = shared.F.beside(), M = choiceMemo;   // the file kept beside the GraphML (CellDesigner), else null
      if (M.id === id && M.t === shared.text && M.b === b) return M.v;
      var key = b == null ? shared.text.replace(GEO, '') : null;
      if (M.id === id && b == null && M.key === key) { M.t = shared.text; return M.v; }
      var k = mapChoice('cols', ids), v = k === 'custom' || (k && is(k) !== false) ? k : null;   // Original while the map has its kept colours (or none were kept)
      if (!v) ids.some(function (m) { return m !== 'file' && m !== 'custom' && is(m) === true && (v = m); });
      choiceMemo = { id: id, t: shared.text, b: b, key: key, v: v || 'file' };
      return choiceMemo.v;
    }
    // Style, the sizes of new nodes, kept per map (mapChoice): the size most nodes of that kind
    // have on the map (sbgn_edit.defaults, cd_make.classSize; the built-in size where it has none), or the built-in sizes
    // Custom: the size kept by Set as default for that kind (each format keeps its own: atlas-edit-defaults,
    // atlas-edit-cd-defaults), From map for a kind with none
    var STYLES;
    function __run15() {   // run at start, in order (__start)
    STYLES = [['file', 'From map', 'New nodes at the size most of their kind have on this map'], ['default', 'Standard sizes', 'New nodes at the standard sizes'], ['custom', 'Custom default', 'New nodes at the size kept by Set as default (else From map)']];
    }
    function palStyle() { return mapChoice('style', ['file', 'default', 'custom']) || 'file'; }
    function styleRow() { return palDrop({ key: 'style', label: 'Style', title: 'Sizes of new nodes', list: STYLES, get: palStyle, set: function (v) { palDid([CHOICE_KEY], function () { keepMapChoice('style', v); }); } }); }
    // Confetti, a choice of both palettes' Colours: every new entity a pastel of its own, whatever its kind (processes,
    // gates, empty sets and compartments keep From map's look). The hues are the golden-angle sequence (k times 137.508
    // degrees), HSL saturation 55% and lightness 82%, so black text reads on each; of the first 64 hues, the one farthest
    // from every clearly coloured hue already on the map (chroma above 0.08, so near-white and near-black tints count for
    // none), the earliest on a tie. The same map gives the same colour; to a reader it looks random
    function confettiHex(h) {
      var s = .55, l = .82, f = function (n) { var k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l); return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
      return '#' + [f(0), f(8), f(4)].map(function (v) { return ('0' + Math.round(v * 255).toString(16)).slice(-2); }).join('');
    }
    // the schemes beside Mist and sage ('default'): each as Mist and sage but its protein, small molecule and compartment
    // fills (the Metabolism Regulation Colours page's Colour Scheme #009, complexes white); an activity as its entity.
    // The one master for both formats (sbcreate.js sbFill, cdcreate.js cdColourIn)
    var SCHEME_MORE;   // set at start (__run14)
    function isScheme(m) { return m === 'default' || !!SCHEME_MORE[m]; }   // Mist and sage or one of its kind
    function schemeRole(m, role) { var S = SCHEME_MORE[m]; return S && S[role] || null; }   // a scheme's own fill for a role (protein, metabolite, compartment), else null: Mist and sage's
    function sbFill(m, cls, unit) {   // an SBGN glyph's fill under a scheme: Mist and sage's (sbgn_edit.fillFor), a protein's, small molecule's or compartment's the scheme's own
      var f = sbJs.fillFor(cls, unit);
      if (!f || !SCHEME_MORE[m]) return f;
      var c = cls === 'biological activity' ? sbJs.unitClass(unit) : String(cls || '').replace(/ multimer$/, '');
      return schemeRole(m, c === 'macromolecule' ? 'protein' : c === 'simple chemical' ? 'metabolite' : c === 'compartment' ? 'compartment' : '') || f;
    }
    function confettiFill(text) { return confettiPick(confettiHues(text)); }   // the next confetti colour, #rrggbb, for the map's text (any format: #rrggbb, #rrggbbaa, CellDesigner's ARGB)
    function confettiHues(text) {   // the clearly coloured hues in a text
      var hues = [], re = /(?:#|color="[0-9a-fA-F]{2})([0-9a-fA-F]{6})(?:[0-9a-fA-F]{2})?\b/g, m;
      while ((m = re.exec(String(text || '')))) {
        var r = parseInt(m[1].slice(0, 2), 16) / 255, g = parseInt(m[1].slice(2, 4), 16) / 255, b = parseInt(m[1].slice(4, 6), 16) / 255;
        var mx = Math.max(r, g, b), d = mx - Math.min(r, g, b);
        if (d <= .08) continue;
        var H = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
        hues.push((H * 60 + 360) % 360);
      }
      return hues;
    }
    function confettiPick(hues) { return confettiHex(confettiHue(hues)); }   // a node's pastel, its hue added to hues
    // a line's colour of the same hues, darker and stronger so a thin line reads on white (HSL 70%, 42%: the colour test
    // maps' lines)
    function confettiLine(hues) {
      var h = confettiHue(hues), s = .7, l = .42, f = function (n) { var k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l); return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
      return '#' + [f(0), f(8), f(4)].map(function (v) { return ('0' + Math.round(v * 255).toString(16)).slice(-2); }).join('');
    }
    function confettiHue(hues) {   // the hue farthest from those given (the earliest on a tie), added to them
      var best = 0, far = -1;
      for (var k = 0; k < 64; k++) {
        var h = k * 137.508 % 360, near = hues.reduce(function (n, u) { var a = Math.abs(h - u) % 360; return Math.min(n, a, 360 - a); }, 360);
        if (near > far + 1e-9) { far = near; best = h; }
      }
      if (far < 1e-6) best = hues.length % 64 * 137.508 % 360;   // all 64 taken: round them again, so a large map is not one colour
      hues.push(best);
      return best;
    }
    var CONF;
    function __run16() {   // run at start, in order (__start)
    CONF = null;
    }
    function confettiOne(hex) {   // a colour (#rrggbb) one of Confetti's pastels
      if (!CONF) { CONF = {}; for (var k = 0; k < 64; k++) CONF[confettiHex(k * 137.508 % 360).toUpperCase()] = 1; }
      return !!hex && CONF[String(hex).slice(0, 7).toUpperCase()] === 1;
    }
    function confettiSquares() { return '<span class="m2-cs-sw">' + [0, 1, 2, 3, 4].map(function (k) { var x = confettiHex(k * 137.508 % 360); return '<i style="background:' + x + '" title="' + x.toUpperCase() + '"></i>'; }).join('') + '</span>'; }
    function palFill() {   // the signs of the set chosen; the tabs and the look marked
      var k = palKey();
      var lang = palLangNow(), look = palLookNow();
      var pn = pal.querySelector('.m2-ed-pnot'); pn.hidden = false; pn.style.display = '';   // hidden on a CellDesigner map (cdFill)
      styleRow(); sbColsRow();   // the map's choices for new glyphs (pmap); a CellDesigner map shows the same rows with its own (cdFill)
      Array.prototype.forEach.call(pmap.querySelectorAll('tr.m2-ed-pbg'), function (r) { r.remove(); });   // a CellDesigner map's Background rows (cdBgRows)
      Array.prototype.forEach.call(pal.querySelectorAll('[data-lang]'), function (b) { var on = b.dataset.lang === lang; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
      palTabLine();
      Array.prototype.forEach.call(pal.querySelectorAll('[data-look]'), function (b) { b.setAttribute('aria-checked', String(b.dataset.look === look)); });
      pal.querySelector('.m2-ed-plook').hidden = !palLooks();
      var hy = pal.querySelector('.m2-ed-pstrict'), hyc = hy.querySelector('input'), sg = pal.querySelector('.m2-ed-psbgn'), sgc = sg.querySelector('input');
      var Prn = noteSays('rn'), Psg = noteSays('sbgn');
      hy.hidden = !!Prn.hide; sg.hidden = !!Psg.hide;
      cdInfo(hy, false);   // its SBGN texts back after a CellDesigner map
      if (sgc.checked !== sbgnSet()) sgc.checked = sbgnSet();
      palHeld(sg, Psg, 'sbgn');
      var pdo = mapPdo();   // Process Description only: its own tick, kept while Strict SBGN puts it in force
      if (hyc.checked !== pdo) hyc.checked = pdo;
      hyc.disabled = !!Prn.pale; hy.classList.toggle('m2-ed-poff', !!Prn.pale);
      var pb = pal.querySelector('.m2-ed-pprot'), pbc = pb.querySelector('input');
      pb.hidden = !palViews();   // only on an Activity Flow map or an empty one (proteinBoxes leaves a map turned PD as it is)
      if (palViews()) { var pf = protFile(); if (pf != null) protOn = pf; k = palKey(); }
      if (pbc.checked !== protOn) pbc.checked = protOn;
      sbNotation(pal); sitesRow();
      pal.querySelector('.m2-ed-pfsep').hidden = false;   // hidden on a CellDesigner map (cdFill): one limit there, no group to set apart
      var cc = pal.querySelector('.m2-ed-pcdc'), ccb = cc.querySelector('input'); cc.hidden = false;   // hidden on a CellDesigner map (cdFill)
      if (ccb.checked !== compat()) ccb.checked = compat();
      palHeld(cc, noteSays('cdc'), 'cdc');
      foldName();
      limFill();
      var fanNo = !!noteSays('fan').refuse;   // the gates' hover names their several lines out where offered
      var shownKey = k + Object.keys(palOff()).sort().join() + fanNo;
      if (shared.palShown === shownKey) return;
      shared.palShown = shownKey;
      if (tool && !palOk(tool.kind)) tool = null;   // a sign in hand that this set lacks (e.g. a delay kept after the map turned PD)
      palSignsEl.innerHTML = palSigns(palSet0(PALS[k])); palBlocks();
    }
    // the fold's button: the preset this map's ticks match, as Settings names its own (Custom when none); only the rows
    // shown count (a row a map has no use for, e.g. Association on an Activity Flow map, matches any), the first match wins
    function foldName() {
      var P = V.presets || [], v = {};
      [['sbgn', 'psbgn'], ['cdc', 'pcdc'], ['rn', 'pstrict'], ['bind', 'pbind'], ['clone', 'pclone'], ['sitesShown', 'psites']].forEach(function (r) {
        var el = pal.querySelector('.m2-ed-' + r[1]), c = el && !el.hidden && el.style.display !== 'none' && el.querySelector('input[type="checkbox"]');
        if (c) v[r[0]] = r[0] === 'rn' ? !c.checked : c.checked;   // Process Description only ticked: no reduced notation
      });
      var hit = P.filter(function (p) {
        if ('sbgn' in v && v.sbgn !== (p[1] === 'sbgn')) return false;
        if ('cdc' in v && v.cdc !== (p[1] === 'cdc')) return false;
        return Object.keys(p[2]).every(function (k) { return !(k in v) || v[k] === !!p[2][k]; });
      })[0];
      pal.querySelector('.m2-ed-pfoldv').textContent = 'Preset: ' + (hit ? hit[0] : 'Custom');
    }
    // a limit the Preset holds (the table's set): the map's own tick shown ticked and pale, its hover saying where it is set;
    // the file's own choice unchanged
    // on a map that already holds some of what it refuses, the hover says it is not in force for those (lifted)
    // Show sites, the map's own (the format's F.sites): on every map that keeps sites, never greyed
    function sitesRow() {
      var r = pal.querySelector('.m2-ed-psites'), F = shared.F && shared.F.sites, ok = !!F && F.ok(), c = r.querySelector('input');
      r.hidden = !ok;
      if (ok && c.checked !== F.on(sitesH())) c.checked = F.on(sitesH());
    }
    // what a format's Show sites is given (F.sites on, set, typed): the editor's change, and on a map with no site the
    // choice kept per map in this browser (one undo step)
    function sitesKept() { var k = palStore()[palId()]; return k && k.sites != null ? k.sites === true : !!nt().val.sitesShown; }   // none kept: Settings' New maps
    function sitesKeep(on) {
      palDid([PAL_KEY], function () {
        var all = palStore(), id = palId();
        if (!id) return;
        all[id] = Object.assign({}, all[id]);
        all[id].sites = on;
        try { localStorage.setItem(PAL_KEY, JSON.stringify(RK.out(all))); } catch (e) { failed("create.js sitesKeep", e); }
      });
    }
    var sitesHelp;
    function sitesH() { return sitesHelp || (sitesHelp = { commit: commit, setText: setText, parse: parse, kept: sitesKept, keep: sitesKeep }); }
    // a map whose format offers Show sites and no palette of its own (GraphML): the palette with that row alone, in the fold
    function sitesOnly() { var F = shared.F && shared.F.sites; return on && V.current === map && V.level === 'full' && !palOn() && !cdPal() && !!F && F.ok(); }
    function palHeld(row, P, key) {
      var c = row.querySelector('input'), l = row.querySelector('label'), some = P.set && Object.keys(lifted(key)).length > 0;
      if (l.dataset.tip == null) l.dataset.tip = l.title;
      c.disabled = !!P.set; row.classList.toggle('m2-ed-poff', !!P.set);
      l.title = P.set ? V.withinTip + (some ? '. Not in force for what this map already holds' : '') : l.dataset.tip;
    }
    function palLook() {   // an Activity Flow map with no process drawn in the SBGN AF view whichever tab is chosen: the file's form decides, never the palette tab (drawing.js afSbgn)
      var k = palKind(), want = palOn() && (k === 'af' || k === 'empty') && sbFormAf();
      if (want === shared.afSbgn) return;
      shared.afSbgn = want;
      if (on && V.current === map && shared.F.afView) render();
    }
    function palPick(lang) {
      palSet = { lang: lang || palSet.lang, strict: palSet.strict, sbgn: palSet.sbgn, cdc: palSet.cdc };
      if (tool && !palOk(tool.kind)) tool = null;
      palKeep(); palFill(); palShow();   // palShow sets the look
    }
    // the fold open or closed, kept in this browser (closed by default)
    function palFoldKept() { try { return localStorage.getItem('atlas-ed-notation-open') === 'on'; } catch (e) { return false; } }
    function palFold(open) {
      pal.querySelector('.m2-ed-pfoldin').hidden = !open; pal.querySelector('.m2-ed-pfoldb').setAttribute('aria-expanded', String(open));
      try { if (open) localStorage.setItem('atlas-ed-notation-open', 'on'); else localStorage.removeItem('atlas-ed-notation-open'); } catch (e) { failed("create.js palFold", e); }
    }
    function palOk(kind) { return palSet0(PALS[palKey()]).some(function (s) { return s[1].some(function (q) { return q[0] === kind; }); }); }
    var palMap;
    function __run20() {   // run at start, in order (__start)
    pal.addEventListener('click', function (e) {
      var v = e.target.closest('button[data-look]');
      if (v && !v.disabled) { v.blur(); if (sbLookSet(v.dataset.look)) { shared.palShown = null; palShow(); paint(); } return; }   // the map turned, one undo step of the map
      var b = e.target.closest('button[data-lang]');
      if (b && !b.disabled) palDid([PAL_KEY], function () { palPick(b.dataset.lang); });
    });
    pal.querySelector('.m2-ed-pstrict input').addEventListener('change', function (e) { e.target.blur(); if (cdPal()) return; if (sbLimits()) { sbNotationSet('pd-only', e.target.checked); palShow(); return; } palDid([PAL_KEY], function () { palSet.strict = e.target.checked; palKeep(); }); });   // an SBGN-ML map: in its file, one undo step of the map   // a CellDesigner map's own: cdcreate.js   // blurred: the editor's keys (undo) work at once
    pal.querySelector('.m2-ed-plim').addEventListener('click', function (e) { var b = e.target.closest('button[data-lim]'); if (!b) return; b.blur(); limSelect(b.dataset.lim); });   // blurred: the editor's keys (Delete, undo) work at once
    pal.querySelector('.m2-ed-pfoldb').addEventListener('click', function (e) { var b = e.currentTarget; b.blur(); palFold(b.getAttribute('aria-expanded') !== 'true'); });
    palFold(palFoldKept());
    pal.querySelector('.m2-ed-psbgn input').addEventListener('change', function (e) { e.target.blur(); if (cdPal()) return; if (sbLimits()) { sbNotationSet('strict-sbgn', e.target.checked); palShow(); return; } palDid([PAL_KEY], function () { palSet.sbgn = e.target.checked; palKeep(); palFill(); }); });   // an SBGN-ML map: in its file   // blurred: the editor's keys (undo) work at once
    pal.querySelector('.m2-ed-pcdc input').addEventListener('change', function (e) {
      var v = e.target.checked; e.target.blur();   // the editor's keys (undo) work at once
      if (sbLimits()) sbNotationSet('cd-compatible', v);   // an SBGN-ML map: in its file, one undo step of the map
      else palDid([PAL_KEY], function () { palSet.cdc = v; palKeep(); });
      if (tool && !palOk(tool.kind)) tool = null;   // a tag in hand
      shared.palShown = null; palShow(); paint();
    });
    pal.querySelector('.m2-ed-pbind input').addEventListener('change', function (e) { e.target.blur(); sbNotationSet('association', e.target.checked); palShow(); paint(); });   // blurred: the editor's keys (undo) work at once
    pal.querySelector('.m2-ed-psites input').addEventListener('change', function (e) { e.target.blur(); if (shared.F.sites) shared.F.sites.set(e.target.checked, sitesH()); shared.palShown = null; palShow(); paint(); });   // one undo step of the map
    pal.querySelector('.m2-ed-pclone input[type="checkbox"]').addEventListener('change', function (e) {
      var v = e.target.checked; e.target.blur();
      if (sbNotationSet('clones', v) && !v && sbgnSet()) warn('Clone markers hidden. Strict SBGN asks for them on a glyph drawn more than once.');
      palShow(); paint();
    });
    var ccText = pal.querySelector('.m2-ed-pccol input[type="text"]'), ccPick = pal.querySelector('.m2-ed-pccol input[type="color"]'), ccTr = pal.querySelector('.m2-ed-pccol input[type="number"]');
    function ccApply(rgb, tr) {   // the colour (#RRGGBB, empty: the default grey) and its transparency in percent, written as #RRGGBBAA
      if (!rgb && !tr) return sbCloneColour('');
      var a = tr ? ('0' + Math.round(255 * (1 - tr / 100)).toString(16).toUpperCase()).slice(-2) : '';
      return sbCloneColour((rgb || '#BDBDBD') + a);
    }
    function ccDone(e) { e.target.blur(); palShow(); paint(); }
    ccText.addEventListener('change', function (e) {   // #RRGGBB keeps the transparency; #RRGGBBAA sets both; empty, the default grey, solid
      var v = e.target.value.trim(), m = /^#?([0-9a-fA-F]{6})([0-9a-fA-F]{2})?$/.exec(v);
      if (v && !m) { e.target.value = ''; return ccDone(e); }   // refilled from the file
      if (!v) sbCloneColour(''); else if (m[2]) sbCloneColour('#' + m[1] + m[2]); else ccApply('#' + m[1].toUpperCase(), +ccTr.value || 0);
      ccDone(e);
    });
    ccPick.addEventListener('change', function (e) { ccApply(e.target.value.toUpperCase(), +ccTr.value || 0); ccDone(e); });
    ccTr.addEventListener('change', function (e) {
      var t = e.target.value.trim() === '' ? 0 : Math.round(+e.target.value);
      if (isFinite(t)) ccApply(ccText.value.trim() ? ccText.value.trim().toUpperCase() : '', Math.max(0, Math.min(100, t)));
      ccDone(e);
    });
    window.m2EditAllowed = function () { if (on && palMap) { palSet = palFor(); shared.cdStrictMemo = [null, false]; shared.palShown = null; palShow(); paint(); } };   // Settings, Notation changed (atlas-app.html): the palette's ticks shown or hidden, the map's Strict and Reduced read again (its protein unit kept)
    pal.querySelector('.m2-ed-pprot input').addEventListener('change', function (e) {   // every protein activity given the box or not, one undo step
      protOn = e.target.checked; e.target.blur();   // the editor's keys (undo) work at once, not the tick box's
      var t2 = palOn() ? sbJs.proteinBoxes(shared.text, protOn) : shared.text;
      commit(t2, { name: 'protein boxes' });
      palShow(); paint();
    });
    palMap = null;
    }
    // the palette's choices kept in this browser (its set, Strict, Style, Set as default) undone as settings (V.lsDid):
    // the map's own entry put back (KEY#id), the others' left as they are, then read again here for the map open
    function palAgain() { palMap = null; shared.cdStrictMemo = [null, false]; choiceMemo = {}; if (on) { palSync(); shared.palShown = null; palShow(); paint(); } }
    function palDid(keys, act) { var id = palId(), was = V.lsSnap(keys.map(function (k) { return k === PAL_KEY || k === CHOICE_KEY ? (id ? k + '#' + id : k) : k; })); act(); V.lsDid(was, palAgain); }
    function palSync() { var id = palId(); if (id !== palMap) { palMap = id; palSet = palFor(); var pf = protFile(); protOn = pf == null ? nt().val.prot : pf; shared.palShown = null; palFill(); } }   // none or mixed: Settings, Notation   // only when the map changes (palShow runs on every paint)
    function __run21() {   // run at start, in order (__start)
    box.querySelector('.m2-ed-tools').insertAdjacentElement('afterend', pal);
    lvlNote = document.createElement('p'); lvlNote.className = 'm2-set-note m2-ed-lvl'; lvlNote.hidden = true;   // a map edited for its layout alone (V.level: an SBML model, a site's edit="layout"): said once, where the palette would be
    lvlNote.textContent = 'Only the layout is edited here: nodes, lines and compartments move; names and the model stay as they are.';
    pal.insertAdjacentElement('afterend', lvlNote);
    makeNote = document.createElement('p'); makeNote.className = 'm2-set-note m2-ed-nomake'; makeNote.hidden = true;   // a format that takes no new node (F.noMake, GraphML): said where the palette would be
    lvlNote.insertAdjacentElement('afterend', makeNote);
    }
    var lvlNote, makeNote;
    function palShow() {
      if (!on && V.grid.classList.contains('m2-ed-between')) return;   // another map being opened for editing: the palette and the map's rows stay as they are until editing is on it (core.js between), so the same setup does not blink
      var cdp_ = cdPal(), show = palOn() || cdp_, only = !show && sitesOnly();   // a CellDesigner map: its own set (cdcreate.js)
      if (cdp_) cdFill();
      else if (show) { palSync(); palFill(); }   // palFill: a process added or removed turns the SBGN view off or on
      else if (only) sitesFill();
      pal.classList.toggle('m2-ed-ponly', only);
      pal.hidden = !show && !only;
      if (lvlNote) lvlNote.hidden = !(on && V.current === map && V.level === 'layout');
      var nm = on && V.current === map && V.level === 'full' && !show && shared.F && shared.F.noMake;
      if (makeNote) { makeNote.hidden = !nm; if (nm && makeNote.textContent !== nm) makeNote.textContent = nm; }
      pmap.hidden = !show || !!(shared.selN.length || shared.selE.length || shared.selP.length || shared.svSel) || ownSels.some(function (f) { return f(); });   // only while nothing is selected (a part's own element neither)
      if (pmap.hidden) ddClose();
      if (!show) tool = null;
      Array.prototype.forEach.call(pal.querySelectorAll('button[data-make]'), function (b) {
        var mine = !!tool && tool.kind === b.dataset.make;
        b.setAttribute('aria-pressed', String(mine));
        b.classList.toggle('m2-ed-sticky', mine && tool.sticky);
      });
      if (!tool && V.view.style.cursor === 'default') V.view.style.cursor = '';
      if (props) propsShow();   // Properties (below), as the selection or Settings change
      palLook();
    }
    function sitesFill() {   // sitesOnly: the fold's button with no preset, no signs
      pal.querySelector('.m2-ed-pfoldv').textContent = '';
      sitesRow();
      if (shared.palShown === 'sites') return;
      shared.palShown = 'sites';
      palSignsEl.innerHTML = '';
    }
    function palTake(kind, sticky) { tool = kind ? { kind: kind, sticky: !!sticky } : null; shared.cdGate = null; palShow(); }   // a CellDesigner gate's clicks begun start again
    var placeAt, placedAt;
    function __run22() {   // run at start, in order (__start)
    pal.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-make]');
      if (!b) return;
      palTake(tool && tool.kind === b.dataset.make ? null : b.dataset.make, false);   // a second click lets go
    });
    pal.addEventListener('dblclick', function (e) {
      var b = e.target.closest('button[data-make]');
      if (b) palTake(b.dataset.make, true);
    });
    document.addEventListener('keydown', function (e) { if (tool && e.key === 'Escape' && !e.defaultPrevented && !link) palTake(null); }, true);   // a line being drawn goes first (Escape does one thing per press)

    // the map clicked with something in hand: a press only noted, so a drag still moves the map; the click is taken on release
    placeAt = null, placedAt = 0;
    }   // placedAt: when something was last put on the map (a double click there is not a second request)
    function palDown(e) {
      if (!tool || arcTool() || !(palOn() || cdPal())) return false;   // an arc's sign: the drag from a node draws it (linkDown)
      placeAt = { x: e.clientX, y: e.clientY, P: at(e) };
      var L = shared.F.line;   // a gate of one input: a drag from its input draws it as a line (cdcreate.js cdDragGate), a click still picks the input (palUp)
      if (L && L.dragGate && L.dragGate() && linkDown(e, placeAt.P, hit(placeAt.P))) shared.tap = null;
      return true;
    }
    function palUp(e) {
      var p = placeAt; placeAt = null;
      if (!p || e.type !== 'pointerup' || Math.hypot(e.clientX - p.x, e.clientY - p.y) >= 5) return false;
      link = null;   // a gate's line begun on the press (palDown): no drag, the click is taken
      e.stopImmediatePropagation();   // not the viewer's click (it would open an annotation)
      if (!tool) return true;   // let go between the press and the release (Esc)
      placedAt = Date.now();
      if (cdPal()) { cdClick(p.P); if (tool && !tool.sticky && !CD_GATE[tool.kind]) palTake(null); return true; }   // a gate lets go once made (cdGateClick)
      makeEntity(p.P, tool.kind);
      if (tool && !tool.sticky) palTake(null);
      return true;
    }
    function freeId(base, taken) {   // an id neither file has (nor taken: ids given in the same step)
      var s = srcEd(), i = 1;
      var del = sbJs.gone(shared.text), used = function (q) { return shared.text.indexOf('"' + q + '"') >= 0 || s.indexOf('"' + q + '"') >= 0 || s.indexOf("'" + q + "'") >= 0 || del.indexOf(q) >= 0 || (taken || []).indexOf(q) >= 0; };   // an id deleted earlier is not used again (a draft reopened on an older build would join them)
      while (used(base + i)) i++;
      return base + i;
    }
    function innermost(P, test) {   // the smallest node round P that passes test
      var best = -1, area = Infinity;
      nodes2.forEach(function (n, i) {
        var b = boxOf(i);
        if (P[0] < b[0] || P[1] < b[1] || P[0] > b[0] + b[2] || P[1] > b[1] + b[3] || !test(n, i)) return;
        if (b[2] * b[3] < area) { area = b[2] * b[3]; best = i; }
      });
      return best;
    }
    // a glyph dropped on a complex becomes its member, as soon as it is dropped on the complex's surface (a smaller
    // complex on a larger one too), as a glyph dropped in a compartment joins it: each glyph moved (not one inside another
    // moved, nor one in a complex already) whose centre lies on a complex not moving with it joins the innermost such
    // complex, in the move's undo step, and the complex is packed (Pack: the members side by side, the complex and what
    // holds it grown); a glyph made from the palette on a complex the same. SBGN-ML maps (not Activity Flow) with
    // sbgn_edit.join, CellDesigner maps with cd_make.join; Full editing only. A glyph with lines is not taken in (a line
    // goes to a complex, never to a member): the whole move is taken back, nothing said (joinPlan's why).
    // joinPlan(moved, leaving) -> { joins: [[id, complex id], ...], why }   moved: the ids the move moved, or the one made;
    // leaving: the ids whose holder the move changes (a member taken out with Shift may land on another complex)
    function joinWhy(code, name) {
      return { lines: name + ' has lines, so it stays where it was: a line goes to a complex, never to its member.',
        copies: name + ' is drawn more than once, so it stays where it was: a complex member is drawn once.' }[code] || '';
    }
    function joinPlan(moved, leaving) {
      var out = { joins: [], why: '' };
      var J = shared.F.join;   // the format's way to join (F.join): none on GraphML maps
      if (!on || V.current !== map || V.level !== 'full' || !moved.length || !J || !J.ok()) return out;
      var at = {}, cx = [], mv0 = {};
      nodes2.forEach(function (n, i) { at[n.id] = i; if (n.shape.kind === 'Complex') cx.push(i); });
      moved.forEach(function (id) { mv0[id] = 1; });
      var out0 = {}; (leaving || []).forEach(function (id) { out0[id] = 1; });
      var inCx = function (i) { for (var u = nodes2[i].up; u != null; u = nodes2[u].up) if (nodes2[u].shape.kind === 'Complex') return true; return false; };
      moved.forEach(function (id) {
        var i = at[id];
        if (i == null || out.why || (J.own && J.own(i)) || (nodes2[i].up != null && mv0[nodes2[nodes2[i].up].id]) || (!out0[id] && inCx(i))) return;
        var b = boxOf(i), P = [b[0] + b[2] / 2, b[1] + b[3] / 2], best = -1, area = Infinity;
        cx.forEach(function (j) {   // the innermost complex round its centre that does not move with it
          var q = boxOf(j);
          if (mv0[nodes2[j].id] || P[0] < q[0] || P[1] < q[1] || P[0] > q[0] + q[2] || P[1] > q[1] + q[3] || q[2] * q[3] >= area) return;
          for (var u = nodes2[j].up; u != null; u = nodes2[u].up) if (mv0[nodes2[u].id]) return;
          best = j; area = q[2] * q[3];
        });
        if (best < 0) return;
        var why;
        try { why = J.joinable(id, nodes2[best].id); } catch (err) { return; }
        if (!why) out.joins.push([id, nodes2[best].id]);
        else out.why = joinWhy(why, '"' + (nameOf(i) || id) + '"');
      });
      return out;
    }
    // the joins of joinPlan written by the format (F.join.write; SBGN-ML: into the editor's GraphML; CellDesigner: into the
    // file, the GraphML made again from it), the selection kept; returns the ids of the complexes that took a member
    // a glyph joining a complex where it would lie on a member is put first under the members, its left side on theirs
    // (Pack keeps members where they are and would leave the two on top of each other), with what it holds
    function joinBeside(id, cid) {
      var at = {}; nodes2.forEach(function (n, k) { at[n.id] = k; });
      var i = at[id], c = at[cid];
      if (i == null || c == null) return;
      var b = boxOf(i), ms = nodes2.map(function (n, k) { return k; }).filter(function (k) { return nodes2[k].up === c && k !== i; });
      if (!ms.some(function (k) { return overlap(boxOf(k), b); })) return;
      var u = ms.map(boxOf).reduce(function (a, q) { return [Math.min(a[0], q[0]), Math.max(a[1], q[1] + q[3])]; }, [Infinity, -Infinity]), dx = u[0] - b[0], dy = u[1] + 4 - b[1], nb = {};
      nodes2.forEach(function (n, k) { if (k === i || under(k, i)) { var q = boxOf(k); nb[k] = [q[0] + dx, q[1] + dy, q[2], q[3]]; } });
      setBoxes(nb);
    }
    function joinDo(joins) {
      if (!joins.length) return [];
      joins.forEach(function (q) { joinBeside(q[0], q[1]); });
      var sel = shared.selN.map(function (i) { return nodes2[i].id; }), done = shared.F.join.write(joins);   // written the format's way (F.join)
      if (!done.length) return done;
      parse(); shared.dirty = true;
      var at = {}; nodes2.forEach(function (n, i) { at[n.id] = i; });
      shared.selN = sel.filter(function (id) { return at[id] != null; }).map(function (id) { return at[id]; });
      return done;
    }
    // the complexes that took a member packed, in the same undo step (Pack's own code, layTool)
    function joinPack(cids) { if (cids.length) layTool('pack', cids, true); }
    // a member whose drawing changed size (made a multimer or single, its count's unit): the outermost complex round it
    // packed, in the same undo step, so the complex holds it as Repack complex would (not where members are not drawn)
    function packRound(ids) {
      if (shared.afSbgn) return;
      var cs = [];
      ids.forEach(function (id) {
        var i = nodes2.findIndex(function (n) { return n.id === id; }), c = null;
        if (i < 0) return;
        for (var u = nodes2[i].up; u != null; u = nodes2[u].up) if (nodes2[u].shape.kind === 'Complex') c = u;
        if (c != null && cs.indexOf(nodes2[c].id) < 0) cs.push(nodes2[c].id);
      });
      joinPack(cs);
    }
    // a submap's terminals: tags on its border (yEd's Tag, a top-level node as the submap: neither holds the other), each
    // moving with its submap as what a group holds (inside); sub: the submap a tag belongs to. A tag the file calls a
    // terminal (node property SBGN class) touching a submap, or one inside a submap's box meeting one of its sides (a yEd
    // file, the converter's rule); the nearest submap
    // (core.js parseFix); the converter's graphml.terminals is the master of the rule
    function terminals() {
      var subs = [], key = null;
      nodes2.forEach(function (n, i) { n.sub = null; if (n.shape.kind === 'Submap') subs.push(i); });
      if (!subs.length) return;
      Array.prototype.forEach.call(doc.getElementsByTagNameNS(G, 'key'), function (k) { if (k.getAttribute('attr.name') === 'SBGN class' && k.getAttribute('for') === 'node') key = k.getAttribute('id'); });
      nodes2.forEach(function (n, i) {
        if (n.shape.kind !== 'Tag') return;
        var d = key && Array.prototype.filter.call(n.el.childNodes, function (c) { return c.localName === 'data' && c.getAttribute('key') === key; })[0];
        var marked = !!d && d.textContent.trim() === 'terminal', b = boxOf(i), best = -1, bd = Infinity;
        subs.forEach(function (j) {
          var q = boxOf(j), touch = b[0] <= q[0] + q[2] + 1 && q[0] <= b[0] + b[2] + 1 && b[1] <= q[1] + q[3] + 1 && q[1] <= b[1] + b[3] + 1;
          var side = q[0] - 1 <= b[0] && b[0] + b[2] <= q[0] + q[2] + 1 && q[1] - 1 <= b[1] && b[1] + b[3] <= q[1] + q[3] + 1 &&
            Math.min(Math.abs(b[0] - q[0]), Math.abs(b[0] + b[2] - q[0] - q[2]), Math.abs(b[1] - q[1]), Math.abs(b[1] + b[3] - q[1] - q[3])) <= 1;
          if (!(marked ? touch : side)) return;
          var dd = Math.hypot(b[0] + b[2] / 2 - q[0] - q[2] / 2, b[1] + b[3] / 2 - q[1] - q[3] / 2);
          if (dd < bd) { bd = dd; best = j; }
        });
        if (best >= 0) { n.sub = best; nodes2[best].inside.push(i); }
      });
    }
    function __run23() {   // run at start, in order (__start)
    parseFix.push(terminals);
    }
    // a submap's terminal: its flat back on its border, sliding along it (as units of information along a glyph), its point
    // into the submap (SBGN PD's examples), so its way is away from the side it is on, long across the side (a tag's two sizes swapped
    // between a left or right side and the top or bottom). subAt: the submap P lies in, or whose border passes within d of it
    function subAt(P, d) {
      var best = -1, bd = Infinity;
      nodes2.forEach(function (n, j) {
        if (n.shape.kind !== 'Submap') return;
        var q = boxOf(j), ins = P[0] >= q[0] && P[0] <= q[0] + q[2] && P[1] >= q[1] && P[1] <= q[1] + q[3];
        var e = ins ? 0 : Math.hypot(Math.max(q[0] - P[0], 0, P[0] - q[0] - q[2]), Math.max(q[1] - P[1], 0, P[1] - q[1] - q[3]));
        if (e <= d && (e < bd || (e === bd && best >= 0 && q[2] * q[3] < boxOf(best)[2] * boxOf(best)[3]))) { bd = e; best = j; }   // inside several: the innermost
      });
      return best;
    }
    function onBorder(b, q) {   // [its box on submap q's nearest side, inside and touching it, its way]
      var c = [b[0] + b[2] / 2, b[1] + b[3] / 2], L = Math.max(b[2], b[3]), S = Math.min(b[2], b[3]);
      // its centre inside the submap: the side whose track is nearest it, the line its centre keeps on that side (L/2 in
      // from it, from S/2 to S/2 short of the corners), so a terminal moved along its side stays on it, held at the corner,
      // whatever the submap's size (measured to the sides themselves, on a low submap it turned after a few pixels down);
      // outside: the side nearest it, as a segment
      var seg = function (u, lo, hi) { return Math.max(lo - u, 0, u - Math.max(lo, hi)); }, d;
      if (c[0] >= q[0] && c[0] <= q[0] + q[2] && c[1] >= q[1] && c[1] <= q[1] + q[3]) {
        var ty = seg(c[1], q[1] + S / 2, q[1] + q[3] - S / 2), tx = seg(c[0], q[0] + S / 2, q[0] + q[2] - S / 2);
        d = [Math.hypot(c[0] - q[0] - L / 2, ty), Math.hypot(q[0] + q[2] - L / 2 - c[0], ty), Math.hypot(tx, c[1] - q[1] - L / 2), Math.hypot(tx, q[1] + q[3] - L / 2 - c[1])];
      } else {
        var oy = seg(c[1], q[1], q[1] + q[3]), ox = seg(c[0], q[0], q[0] + q[2]);
        d = [Math.hypot(c[0] - q[0], oy), Math.hypot(q[0] + q[2] - c[0], oy), Math.hypot(ox, c[1] - q[1]), Math.hypot(ox, q[1] + q[3] - c[1])];
      }
      var k = d.indexOf(Math.min.apply(null, d));
      var clamp = function (v, lo, hi) { return Math.max(lo, Math.min(v, Math.max(lo, hi))); };
      if (k < 2) { var y = clamp(c[1] - S / 2, q[1], q[1] + q[3] - S); return [[k ? q[0] + q[2] - L : q[0], y, L, S], k ? 'left' : 'right']; }
      var x = clamp(c[0] - S / 2, q[0], q[0] + q[2] - S);
      return [[x, k === 3 ? q[1] + q[3] - L : q[1], S, L], k === 3 ? 'up' : 'down'];
    }
    // a terminal already on the side its way says (its back on that side, within the submap along it): kept there, slid back
    // inside along the side if the submap shrank, else null. At a corner its centre is nearer the other side, which onBorder
    // would take (a submap resized, a terminal moved by the keys to the end of a side)
    var SIDE;
    function __run24() {   // run at start, in order (__start)
    SIDE = { right: 0, left: 1, down: 2, up: 3 };
    }   // the side a way points away from: left, right, top, bottom
    function onSide(b, q, way, any) {   // any: kept on that side wherever it is (a submap resized moves its sides from it)
      var k = SIDE[way], L = Math.max(b[2], b[3]), S = Math.min(b[2], b[3]), e = 0.5;
      if (k == null) return null;
      var clamp = function (v, lo, hi) { return Math.max(lo, Math.min(v, Math.max(lo, hi))); };
      if (k < 2) {
        var x = k ? q[0] + q[2] - L : q[0];
        if (!any && (Math.abs(b[0] - x) > e || b[2] !== L || b[1] < q[1] - e || b[1] + b[3] > q[1] + q[3] + e)) return null;
        return [[x, clamp(b[1], q[1], q[1] + q[3] - S), L, S], way];
      }
      var y = k === 3 ? q[1] + q[3] - L : q[1];
      if (!any && (Math.abs(b[1] - y) > e || b[3] !== L || b[0] < q[0] - e || b[0] + b[2] > q[0] + q[2] + e)) return null;
      return [[clamp(b[0], q[0], q[0] + q[2] - S), y, S, L], way];
    }
    // the arrow keys move a submap's terminal (selected alone) round its submap's border, as a state variable round its
    // node: by 1 unit, with Shift by 10, its centre along a track that keeps it whole on each side, turning at the corners
    // to the next side; the key's direction along the side as keyDir, a key held keeping its first direction round the
    // corners. Written at each step (one undo step for a run, as the keys' moves)
    var tKey, HORIZ;
    function __run25() {   // run at start, in order (__start)
    tKey = null;
    keyTake.push(function (d, e) {
      if (!sbJs || !sbJs.way || shared.selN.length !== 1 || shared.selP.length) return false;
      var i = shared.selN[0], n = nodes2[i];
      if (!n || n.shape.kind !== 'Tag' || n.sub == null || shared.selE.some(function (k) { return edges2[k].s !== i && edges2[k].t !== i; })) return false;   // alone, or with its own lines
      var b = boxOf(i), q = boxOf(n.sub), L = Math.max(b[2], b[3]), S = Math.min(b[2], b[3]);
      var R = [q[0] + S / 2, q[1] + S / 2, Math.max(q[2] - S, 0), Math.max(q[3] - S, 0)], w = R[2], h = R[3], P = 2 * (w + h);
      if (!P) return true;   // a submap no bigger than the tag: no room to move along (a side shorter than the tag: one place on it)
      var way = (sbJs.wayOfR && sbJs.wayOfR(realizerOf(n.el))) || onBorder(b, q)[1];
      var cx = Math.max(R[0], Math.min(b[0] + b[2] / 2, R[0] + w)), cy = Math.max(R[1], Math.min(b[1] + b[3] / 2, R[1] + h));
      var t = { down: cx - R[0], left: w + cy - R[1], up: w + h + R[0] + w - cx, right: 2 * w + h + R[1] + h - cy }[way];   // its place on the track, clockwise from the top left
      if (t == null) return false;
      if (!tKey || tKey.id !== n.id || tKey.key !== e.key || !e.repeat) tKey = { id: n.id, key: e.key, dir: keyDir([0, 0, w, h], t, [Math.sign(d[0]), Math.sign(d[1])]) };
      t = (((t + tKey.dir * Math.max(Math.abs(d[0]), Math.abs(d[1]))) % P) + P) % P;
      var nb, nw;
      if (t < w) { nw = 'down'; nb = [R[0] + t - S / 2, q[1], S, L]; }
      else if (t < w + h) { nw = 'left'; nb = [q[0] + q[2] - L, R[1] + t - w - S / 2, L, S]; }
      else if (t < 2 * w + h) { nw = 'up'; nb = [R[0] + w - (t - w - h) - S / 2, q[1] + q[3] - L, S, L]; }
      else { nw = 'right'; nb = [q[0], R[1] + h - (t - 2 * w - h) - S / 2, L, S]; }
      var o = {}; o[i] = nb.map(function (v) { return +fmt(v); });
      var eids = shared.selE.map(function (k) { return edges2[k] && edges2[k].id; });   // by id: the map is read again
      commit(null, { name: 'tag turned', ids: [tKey.id], merge: true, write: function () { setBoxes(o); }, parsed: true, then: function () {
        var at = -1; nodes2.forEach(function (m, k) { if (m.id === tKey.id) at = k; });
        if (at >= 0) { var t2 = tagTurnT(shared.text, at, nw, true); if (t2 !== shared.text) { setText(t2); parse(); } }
        shared.selN = at >= 0 ? [at] : []; shared.selE = edges2.map(function (q, k) { return eids.indexOf(q.id) >= 0 ? k : -1; }).filter(function (k) { return k >= 0; });
      } });
      return true;
    });
    // a tag turned spins as a whole (its width and height swapped round its centre between left or right and up or down;
    // placed: its box already set, as onBorder gives it), and its lines end at its two ports, its point and the middle of its
    // flat back: a free tag's one line at its point, which faces the line's other end by itself (tagAim); a terminal's line
    // from outside its submap at its back (on the border), one from inside at its point. Text in, text out, for node i as the map is read now
    HORIZ = { left: 1, right: 1 };
    }
    function tagTurnT(t, i, way, placed) {
      var n = nodes2[i], id = n.id, b = boxOf(i), now = (sbJs.wayOfR && sbJs.wayOfR(realizerOf(n.el))) || 'right', nb = b;
      if (!placed && (HORIZ[way] ? b[3] > b[2] : b[2] > b[3])) nb = [b[0] + b[2] / 2 - b[3] / 2, b[1] + b[3] / 2 - b[2] / 2, b[3], b[2]].map(function (v) { return +fmt(v); });   // long across its point's direction
      if (nb !== b) t = sbJs.resize(t, id, nb);
      if (way !== now) t = sbJs.way(t, id, way);
      var q = n.sub != null ? boxOf(n.sub) : null, es = edges2.filter(function (e) { return e.s === i || e.t === i; });
      if (!q && es.length !== 1) return t;
      es.forEach(function (e) {
        var end = e.t === i, o = boxOf(end ? e.s : e.t), p = tagEnd(way, nb, q, [o[0] + o[2] / 2, o[1] + o[3] / 2]);
        t = GE.pathOf(t, e.id, [[end ? 'tx' : 'sx', p[0]], [end ? 'ty' : 'sy', p[1]]].map(function (k) { return [k[0], sbJs.repr(k[1])]; }));   // its Path in this edge only; a missing offset added
      });
      return t;
    }
    // a line's port on a tag of box b turned way, as an offset from its centre: at its point for a free tag (q null) and
    // for a terminal's line from inside its submap q (oc: the centre of the line's other end), at its back from outside.
    // The one rule for the drop (tagTurnT) and the drag (livePose below)
    function tagEnd(way, b, q, oc) {
      var tip = { right: [b[2] / 2, 0], left: [-b[2] / 2, 0], down: [0, b[3] / 2], up: [0, -b[3] / 2] }[way];
      return !q || (oc[0] > q[0] && oc[0] < q[0] + q[2] && oc[1] > q[1] && oc[1] < q[1] + q[3]) ? tip : [-tip[0], -tip[1]];
    }
    function tagAim(ids) {   // the free tags among ids with one line: each turned to face the line's other end
      var t2 = shared.text;
      nodes2.forEach(function (n, i) {
        if (ids.indexOf(n.id) < 0 || n.shape.kind !== 'Tag' || n.sub != null) return;
        var es = edges2.filter(function (q) { return q.s === i || q.t === i; });
        if (es.length !== 1) return;
        var o = es[0].s === i ? es[0].t : es[0].s, b = boxOf(i), q = boxOf(o), dx = q[0] + q[2] / 2 - b[0] - b[2] / 2, dy = q[1] + q[3] / 2 - b[1] - b[3] / 2;
        t2 = tagTurnT(t2, i, Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'right' : 'left') : (dy >= 0 ? 'down' : 'up'));
      });
      if (t2 !== shared.text) { setText(t2); parse(); shared.dirty = true; }
    }
    // after a move (core.js fixMoved) or a submap resized: each terminal back onto its submap's border, its way by its side
    function termsFix(list, any) {   // any: each kept on the side it is on (onSide)
      if (!sbJs || !sbJs.way) return;
      var nb = {}, ways = [];
      list.forEach(function (i) {
        var s = nodes2[i] && nodes2[i].sub;
        if (s == null) return;
        var b = boxOf(i), q = boxOf(s), on = onSide(b, q, (sbJs.wayOfR && sbJs.wayOfR(realizerOf(nodes2[i].el))) || '', any) || onBorder(b, q);
        if (on[0].some(function (v, j) { return Math.abs(v - b[j]) > 0.001; })) nb[i] = on[0];
        ways.push([nodes2[i].id, on[1]]);
      });
      if (Object.keys(nb).length) setBoxes(nb);
      var t2 = shared.text, at = {};
      nodes2.forEach(function (n, k) { at[n.id] = k; });
      ways.forEach(function (q) { t2 = tagTurnT(t2, at[q[0]], q[1], true); });   // its lines at its ports (its box set above)
      if (t2 !== shared.text) { setText(t2); parse(); shared.dirty = true; }
    }
    // a tag moved: a terminal moved without its submap slides along it, and with Shift (alone) dropped with its centre out
    // of the submap it leaves it, a free tag again; a free tag dropped with its centre inside a submap joins it (as a
    // glyph joins a compartment), its terminal from then on. Shift keeps a free tag free
    var TURN;
    function __run26() {   // run at start, in order (__start)
    moveFix.push(function (set, alone) {
      if (!sbJs || !sbJs.terminal) return;
      var ids = new Set(), keep = new Set(), out = [], join = [];
      set.forEach(function (i) { ids.add(nodes2[i].id); });   // by id: terminal() reorders the nodes
      set.forEach(function (i) {
        var n = nodes2[i];
        if (n.shape.kind !== 'Tag') return;
        if (n.sub != null) {
          if (set.has(n.sub)) return;
          if (alone && !centreIn(boxOf(i), boxOf(n.sub))) {   // taken out with Shift: a free tag has one line
            if (linesAt(i) <= 1) { out.push(n.id); return; }   // a free tag has one line: a terminal with two stays in its submap
          }
          keep.add(n.id); return;
        }
        if (alone) return;
        var j = subIn(boxOf(i), set);
        if (j >= 0) join.push([i, j]);
      });
      var nb = {};
      join.forEach(function (q) { nb[q[0]] = onBorder(boxOf(q[0]), boxOf(q[1]))[0]; keep.add(nodes2[q[0]].id); });   // onto its side first, so it is the submap's it touches
      if (join.length) setBoxes(nb);
      var t2 = shared.text;
      out.forEach(function (id) { t2 = sbJs.terminal(t2, id, false); });
      join.forEach(function (q) { t2 = sbJs.terminal(t2, nodes2[q[0]].id, true); });
      if (t2 !== shared.text) { setText(t2); parse(); shared.dirty = true; }
      termsFix(nodes2.map(function (m, k) { return keep.has(m.id) ? k : -1; }).filter(function (k) { return k >= 0; }));
      // the free tags moved apart from their line's other end (one of the two moved): moved together, a tag faces as it did
      var aim = [];
      edges2.forEach(function (q) { if (q.s != null && q.t != null) [[q.s, q.t], [q.t, q.s]].forEach(function (p) { if (nodes2[p[0]].shape.kind === 'Tag' && ids.has(nodes2[p[0]].id) !== ids.has(nodes2[p[1]].id)) aim.push(nodes2[p[0]].id); }); });
      tagAim(aim);
    });
    // the same during the drag (live.js livePose): each tag shown where the release puts it, by the rules above: a terminal
    // held on its submap's border, sliding along it and turning at its corners (with Shift and its centre out of the
    // submap, with one line, free); a free tag dragged with its centre into a submap on its border; a free tag with one
    // line facing the line's other end
    TURN = { right: 0, down: 90, left: 180, up: 270 };
    livePose.push(function (sets, alone, out, rs) {
      if (!sbJs || !sbJs.terminal) return;
      var wayNow = function (n) { return (sbJs.wayOfR && sbJs.wayOfR(realizerOf(n.el))) || 'right'; };   // the way a tag points in the file
      if (rs) {   // a submap resized: each of its terminals scaled with the box and kept on its side (sbSetSize, termsFix with any), its lines' ports with it
        nodes2.forEach(function (n, i) {
          if (n.shape.kind !== 'Tag' || n.sub !== rs.i) return;
          var b = termScaled(boxOf(i), boxOf(rs.i), rs.box), now = wayNow(n), on = onSide(b, rs.box, now, true) || onBorder(b, rs.box), ports = {};
          edges2.forEach(function (e, k) { if (e.s === i || e.t === i) { var o = boxOf(e.s === i ? e.t : e.s); ports[k] = tagEnd(on[1], on[0], rs.box, [o[0] + o[2] / 2, o[1] + o[3] / 2]); } });
          out[i] = { box: on[0], way: on[1], turn: (TURN[on[1]] - TURN[now] + 360) % 360, ports: ports };
        });
        return;
      }
      // a line's other end where the drop has it: posed in the first pass (a terminal on its border), else moved by the drag
      var raw = function (k) { var b = boxOf(k); return sets.n.has(k) ? [b[0] + sets.dx, b[1] + sets.dy, b[2], b[3]] : b; };
      var moved = function (k) { return out[k] ? out[k].box : raw(k); };
      var mid = function (b) { return [b[0] + b[2] / 2, b[1] + b[3] / 2]; };
      var lines = null, linesOf = function (i) {   // the tags' lines, gathered once per frame
        if (!lines) { lines = {}; edges2.forEach(function (q, k) { if (q.s != null && q.t != null) [q.s, q.t].forEach(function (x) { if (nodes2[x].shape.kind === 'Tag') (lines[x] = lines[x] || []).push(k); }); }); }
        return lines[i] || [];
      };
      // two passes, as the drop: the terminals onto their borders first (termsFix), then the free tags facing their line's
      // other end where it now is (tagAim), the terminals' ports from the posed ends too
      [0, 1].forEach(function () { nodes2.forEach(function (n, i) {
        if (n.shape.kind !== 'Tag' || (n.sub != null && sets.n.has(n.sub))) return;   // a terminal going with its submap
        var mine = sets.n.has(i);
        if (!mine && n.sub != null) return;
        var es = linesOf(i);
        if (!mine && !(es.length === 1 && (out[edges2[es[0]].s === i ? edges2[es[0]].t : edges2[es[0]].s] || sets.n.has(edges2[es[0]].s === i ? edges2[es[0]].t : edges2[es[0]].s)))) return;   // nothing it does follows this move
        var mb = raw(i), on = null, q = null, now = wayNow(n);
        if (mine && n.sub != null) { if (!(alone && !centreIn(mb, boxOf(n.sub)) && es.length <= 1)) q = boxOf(n.sub); }
        else if (mine && !alone) { var j = subIn(mb, sets.n); if (j >= 0) q = boxOf(j); }
        if (q) on = (n.sub != null && onSide(mb, q, now)) || onBorder(mb, q);   // as termsFix on release
        else {   // free, facing its one line's other end (tagAim)
          if (es.length !== 1) return;
          if (mine && sets.n.has(edges2[es[0]].s === i ? edges2[es[0]].t : edges2[es[0]].s)) return;   // moved with that end: it faces as it did
          var e = edges2[es[0]], oc = mid(moved(e.s === i ? e.t : e.s)), c = mid(mb), dx = oc[0] - c[0], dy = oc[1] - c[1];
          var way = Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'right' : 'left') : (dy >= 0 ? 'down' : 'up');
          on = [!!HORIZ[way] === (mb[2] >= mb[3]) ? mb : [c[0] - mb[3] / 2, c[1] - mb[2] / 2, mb[3], mb[2]], way];   // as tagTurnT: long across its point's direction
        }
        var ports = {};
        es.forEach(function (k) { var e = edges2[k]; ports[k] = tagEnd(on[1], on[0], q, mid(moved(e.s === i ? e.t : e.s))); });   // as tagTurnT sets them
        out[i] = { box: on[0], way: on[1], turn: (TURN[on[1]] - TURN[now] + 360) % 360, ports: ports };
      }); });
    });
    }
    function centreIn(b, q) { var c = [b[0] + b[2] / 2, b[1] + b[3] / 2]; return c[0] >= q[0] && c[0] <= q[0] + q[2] && c[1] >= q[1] && c[1] <= q[1] + q[3]; }
    function subIn(b, not) {   // the innermost submap holding b's centre (not one of the set `not`), else -1
      var j = -1, a = Infinity;
      nodes2.forEach(function (m, k) { var q = boxOf(k); if (m.shape.kind === 'Submap' && !(not && not.has(k)) && centreIn(b, q) && q[2] * q[3] < a) { a = q[2] * q[3]; j = k; } });
      return j;
    }
    function linesAt(i) { return edges2.filter(function (q) { return q.s === i || q.t === i; }).length; }
    // a line taking a tag's port (drawn, or an end dragged onto it): a free tag one, a terminal one from outside its
    // submap and one from inside; a reason, or null. o: the line's other end, k: a line not counted (the one moved)
    function tagRoom(tg, o, k) {
      var n = nodes2[tg], es = edges2.filter(function (q, j) { return j !== k && (q.s === tg || q.t === tg); });
      if (n.sub == null) return es.length ? 'A tag has one line, and this one has it.' : null;
      var q = boxOf(n.sub), side = function (x) { return centreIn(boxOf(x), q); }, mine = side(o);
      return es.some(function (e) { return side(e.s === tg ? e.t : e.s) === mine; }) ? 'A terminal has one line from outside its submap, at its back, and one from inside, at its point; this one is taken.' : null;
    }
    function makeEntity(P, cls) {
      var units = PRESET[cls] ? PRESET[cls][1] : null; cls = baseKind(cls);
      var act = ACT_UNIT[cls], D = defOf(cls), w = D.w, h = D.h, X = P[0] - w / 2, Y2 = P[1] - h / 2;   // act: an activity's unit
      if (gridSet.snap) { X += toGrid(X + w / 2, gridSet.step); Y2 += toGrid(Y2 + h / 2, gridSet.step); }   // its centre on the grid, as a drag puts it
      var bx0 = [+fmt(X), +fmt(Y2), w, h], c = holder(bx0, function () { return false; }, boxOf), id = freeId('glyph_'), onCx = innermost(P, function (n) { return n.shape.kind === 'Complex'; }) >= 0;   // c: the innermost compartment holding its box
      var t2, way = null, sm = cls === 'tag' ? subAt(P, Math.max(w, h) / 2) : -1;
      if (cls === 'tag') { var on = sm >= 0 ? onBorder([X, Y2, w, h], boxOf(sm)) : null; way = on ? on[1] : 'right'; if (!on && bx0[3] > bx0[2]) bx0 = [+fmt(P[0] - h / 2), +fmt(P[1] - w / 2), h, w]; if (on) { bx0 = on[0].map(function (v) { return +fmt(v); }); c = nodes2[sm].up; } }   // its box onto the submap's side, pointing in, held where its submap is
      try { t2 = sbJs.add(shared.text, { id: id, cls: act != null ? sbJs.unitClass(act) : cls, activity: act, label: '', box: bx0, parent: c != null ? nodes2[c].id : null, fill: D.fill, line: D.line, width: D.width, multimer: D.multimer, font: D.font, units: units || undefined, way: way, letters: sbJs.GLT.test(cls) ? stdLetters() : null }, sbO()); if (sm >= 0) t2 = sbJs.terminal(t2, id, true); }
      catch (err) { var kd = act != null ? 'activity' : cls; warn(kd.charAt(0).toUpperCase() + kd.slice(1) + ' not added (' + (err && err.message || err) + ').'); return; }
      remember(false); setText(t2);
      if (cls === 'compartment') {   // what it covers taken in, in the same undo step
        parse();
        var ni = nodes2.findIndex(function (n) { return n.id === id; }), inn = ni >= 0 ? regroup('box', new Set([ni]), boxOf, function (k) { return k === ni ? [0, 0, 0, 0] : boxOf(k); }) : new Map();
        return settle(inn, { moving: [id] }, function () { made(id); }, function () { made(id); });   // also stacked among the compartments it partly overlaps
      }
      if (!onCx) { if (madeFix.length) { parse(); madeFix.forEach(function (f) { f(id); }); } made(id); return; }   // a part's own take of the node just dropped, in its step (circles.js: dropped on a circle's rail, its member)
      parse();
      var cids = joinDo(joinPlan([id]).joins);   // made on a complex: its member, the complex packed round it
      made(id); joinPack(cids);
    }
    // the kinds of glyph the palette makes, and Delete removes (the map's own ones too)
    // the kinds made: sbgn_edit's MAKE (the master), but the compartment, resized and deleted its own way
    function isMade(n) { var K = sbJs && sbJs.MAKE; return !!K && n.shape.kind !== 'Compartment' && Object.keys(K).some(function (c) { return K[c] === n.shape.kind; }) && n.el.getAttribute('yfiles.foldertype') !== 'group'; }
    function emptyComp(n) { return !!n.comp && !nodes2.some(function (m) { return m.up != null && nodes2[m.up] === n; }); }   // a compartment with nothing in it: deleted like the others
    function madeAt(P) { return innermost(P, isMade); }
    // the macromolecule under P, only when it is the innermost such glyph there: a simple chemical lying over a protein
    // takes the right click (else Add state variable would go to the protein under it)
    function macroAt(P) { var i = madeAt(P); return i >= 0 && nodes2[i].shape.kind === 'Macromolecule' ? i : -1; }
    // the complex under P off its members (SBGN-ML: its state variables and units of information, as a macromolecule's)
    function lineAt(P) { var h = hit(P); return !!(h && h.e != null && h.p == null); }   // a line (not its bend point) under P
    function complexAt(P) { return madeAt(P) >= 0 ? -1 : innermost(P, function (n) { return n.shape.kind === 'Complex'; }); }
    // the places a state variable sits on its node's border, as [rx, ry], as ports:
    // the corners, each side's middle and the points between them; never marked, a drag always lands on the nearest.
    // new ones fill them by svPlaces (worked out from the node's size, below)
    // a drag lands on the nearest of more places: each side cut in eighths,
    // so the corners, the middles, the quarters and the points between; the arrow keys move it by single units (below)
    var PLACES;
    function __run27() {   // run at start, in order (__start)
    PLACES = (function () { var out = [], k; for (k = -4; k <= 4; k++) { out.push([k / 8, -0.5], [k / 8, 0.5]); if (Math.abs(k) < 4) out.push([-0.5, k / 8], [0.5, k / 8]); } return out; })();
    }
    function border(i, P) {   // the place nearest P
      var b = svBox(i), best = null, d0 = Infinity;
      PLACES.forEach(function (q) { var d = Math.hypot(b[0] + (0.5 + q[0]) * b[2] - P[0], b[1] + (0.5 + q[1]) * b[3] - P[1]); if (d < d0) { d0 = d; best = q; } });
      return best.slice();
    }
    // the right-click menu over a macromolecule (not over its state variables or units): Add state variable, Add unit of
    // information, Make multimer or Make macromolecule (SBGN's names, macromolecule and macromolecule
    // multimer); [label, action] pairs
    var NAME_WORDS;
    function __run28() {   // run at start, in order (__start)
    NAME_WORDS = { tl: 'Top left', t: 'Top middle', tr: 'Top right', l: 'Middle left', c: 'Centre', r: 'Middle right', bl: 'Bottom left', b: 'Bottom middle', br: 'Bottom right' };
    // Select all of this kind, at the end of the right-click menu over a node: every node of the map of its kind selected
    // (SBGN-ML: its class, a multimer with its plain kind; CellDesigner: its species class, or compartment; GraphML: its
    // shape), so Properties sets them together
    ownMenus.push(function (P) { return svOn() && svAt(P); });   // a state variable or unit of information: its own menu only (edited in Full; in Layout the node's menu)
    window.m2EditNodeItems = function () {
      var it = nodeItems(), h = rclick && on && V.current === map ? hit(rclick) : null, i = h && h.n != null && h.p == null ? h.n : -1;
      if (h && h.e != null && h.p == null && edges2[h.e] && !ownMenus.some(function (f) { return f(rclick); })) {   // a line (not a circle's own, its menu apart): every line of its kind, then every line of the map; a CellDesigner reaction's square: its kind alone
        var lk = shared.F.lineKind(edges2[h.e]);
        it = it || [];
        it.tail = (lk == null ? [] : [['Select all of this kind', function () { selectLines(lk); }]]).concat(h.glyph ? [] : [['Select all lines', function () { selectLines(null); }]]);
        return it;
      }
      if (i < 0 || (svOn() && svAt(rclick)) || kindKey(i) == null || asSpace(i)) return it;   // not over a state variable or unit (its own menu; edited in Full); a compartment with members counts as empty space (core.js asSpace): the map's menu alone
      it = it || [];
      it.tail = [['Select all of this kind', function () { selectKind(i); }]];   // the object's last item before Delete
      return it;
    };
    }
    function kindKey(i) { return nodes2[i] ? shared.F.kind(nodes2[i]) : null; }   // the node's kind, its format's (F.kind)
    // node k is one of several selected: its menu's changing items act on every selected node they fit, in one undo step,
    // or are not offered (an item that types in place or places something at the pointer)
    function selMany(k) { return k >= 0 && shared.selN.length > 1 && shared.selN.indexOf(k) >= 0; }
    function selectKind(i) {
      var key = kindKey(i);
      if (key == null) return;
      shared.selN = nodes2.map(function (n, k) { return kindKey(k) === key && !(shared.afSbgn && inComplex(k)) ? k : -1; }).filter(function (k) { return k >= 0; });   // not the members the SBGN AF view does not draw
      shared.selP = []; shared.selE = []; shared.part = null; shared.svSel = null; ownDo('clear');
      paint();
    }
    // the lines of one kind selected, nothing else (key: the format's F.lineKind; SBGN-ML: the arc's class; CellDesigner: a
    // reaction's or modifier's type; GraphML: its arrowheads), or every line of the map (null), so Properties and a
    // line's right-click set them together
    function selectLines(key) {
      shared.selE = edges2.map(function (e, k) { return key == null || shared.F.lineKind(e) === key ? k : -1; }).filter(function (k) { return k >= 0; });
      shared.selN = []; shared.selP = []; shared.part = null; shared.svSel = null; ownDo('clear');
      paint();
    }
    function nodeItems() {
      if (cdPal()) return cdItems();   // a CellDesigner map's (cdcreate.js): a residue's or unit's own items among them
      var ii = rclick ? sbIconPicItems(rclick) : [];   // over a state variable or unit of an SBGN-ML map: its image's items (sbcreate.js)
      if (ii.length && svAt(rclick)) { ii.late = true; return ii; }   // its own menu alone
      // an SBGN-ML glyph's: its own, then its image's (sbcreate.js sbPicItems), rarely used: after the common items; over
      // an Activity Flow activity's unit (SBGN AF view) the unit's image items after the activity's
      var it = sbNodeItems(), h = rclick && palOn() && !svAt(rclick) ? hit(rclick) : null, pi = ii.length ? ii : h && h.n != null && h.p == null && !selMany(h.n) ? sbPicItems(h.n) : [];   // an image is set on one glyph at a time
      if (!pi.length) return it;
      var out = (it || []).concat(pi); out.late = it ? !!it.late : true;
      return out;
    }
    function sbNodeItems() {
      if (rclick && svAt(rclick)) return null;   // a state variable or unit, also where it lies outside its node over a compartment: its own menu alone
      var P = rclick, k = P && palOn() && !svAt(P) ? madeAt(P) : -1;
      if (k < 0 && P && palOn()) {   // a modulation under the pointer: Change identity, its kinds
        var h = hit(P), ed = h && h.e != null && h.p == null ? edges2[h.e] : null, now = ed && Object.keys(MODK).filter(function (c) { return sbJs.ARROW[c] === ed.arr[1]; })[0];
        var afN = afKind();   // an AF map (the map, not the tab): its influences by AF's names, no catalysis there
        if (now) return lateItem(['Change identity', subItem(function (r, done) {   // its kinds by Change identity (core.js kindWindow), the palette's names
          return kindWindow(r, PAL_PD[4][1].filter(function (q) { return MODK[q[0]] && !((q[0] === 'catalysis' || q[0] === 'necessary stimulation') && q[0] !== now && (afN && q[0] === 'catalysis' || ruleSays(q[0], ed.s, ed.t, h.e))); }).map(function (q) {
            var c = q[0], af = afN && sbJs.AF_ARC[c];
            return { name: af ? af[0].toUpperCase() + af.slice(1) : q[1], own: c === now, go: function () {
              var t2 = sbJs.arcKind(shared.text, ed.id, c);
              commit(t2, { name: 'arc kind', sel: [], selE: [ed.id] });
            } };
          }), done);
        })]);
      }
      // an activity under AF: made another kind, its unit
      // given, or its unit taken off (a protein's activity again: with no auxiliary unit an activity is a protein's)
      var au = k >= 0 && afMap() ? sbJs.activities(shared.text)[nodes2[k].id] : null;
      if (au == null && k >= 0 && afMap() && palKind() === 'af' && !nodes2[k].kids.length) au = sbJs.unitFor(nodes2[k].shape.kind);   // a plain entity of an AF map: written as its activity (an AF file's turned so, toAf; a reduced-notation file keeps the entity's class, sbgn_edit write0)
      if (au === undefined) au = null;
      if (au != null && selMany(k)) return null;   // its unit typed in place: one activity at a time
      if (au != null) {
        var aid = nodes2[k].id, setU = function (u) { return function () { commit(sbJs.activity(shared.text, aid, u), { name: 'activity unit', sel: [aid], quiet: true }); }; };
        // its unit's text (free text, not restricted to a vocabulary): typed, or
        // ct:gene and ct:mRNA on a nucleic acid feature's; one unit per activity (AF), so one text
        var ui = svList(k).filter(function (q) { return q[3] === UI; })[0], ut = ui ? ui[0] : '';
        var setT = function (v) { return function () {
          var t2 = ui ? (v === null ? sbJs.unitDelete(shared.text, aid, 0, sbO()) : sbJs.unitValue(shared.text, aid, 0, v, sbO())) : sbJs.unit(shared.text, aid, v, sbO());
          commit(t2, { name: 'unit text', sel: [aid], quiet: true });
        }; };
        var typeT = function () {
          if (!ui && !commit(sbJs.unit(shared.text, aid, '', sbO()), { name: 'unit added to type in', sel: [aid], quiet: true })) return;
          var j = svList(nodes2.findIndex(function (n) { return n.id === aid; })).map(function (q) { return q[3]; }).indexOf(UI);
          if (j >= 0) typeIn(aid, j, !ui);   // made for this: gone again when nothing is typed
        };
        // its unit's text worded as PD's unit items (Add, Edit, Remove unit of information); its kind under Change identity,
        // as a PD entity's and a CellDesigner species' (core.js kindWindow): Activity (no unit: a protein's) and the five
        // with their unit, its own greyed
        var texts = [[ut ? 'Edit unit of information' : 'Add unit of information', typeT]];
        if (au === 'nucleic acid feature') NAF_CT.forEach(function (c) { if (ut !== c[0]) texts.push(['Unit of information ' + c[0], setT(c[0])]); });
        if (ut) texts.push(['Remove unit of information', setT(null)]);
        var kinds = [''].concat(sbJs.UNITS.filter(function (u) { return u && ACT_NAME[u]; }));
        return [['Change identity', subItem(function (r, done) {
          return kindWindow(r, kinds.map(function (u) { var nm = u ? ACT_NAME[u] : 'activity'; return { name: nm[0].toUpperCase() + nm.slice(1), own: u === au, go: setU(u) }; }), done);
        })], annotateItem(PF_SB, [aid], warn)].filter(Boolean).concat(texts);   // Annotate: the entity its label and unit name (sbcreate.js sbIdKind)
      }
      var gc = k >= 0 && nodes2[k].shape.kind === 'Operator' ? sbJs.classOf(srcEd(), nodes2[k].id) : '';
      if (/^(and|or|not)$/.test(gc) && selMany(k)) return null;   // a gate's kind rests on its own inputs: one gate at a time
      if (/^(and|or|not)$/.test(gc)) {   // the other gates; an equivalence keeps its own rules (entities only)
        var gid = nodes2[k].id;
        var gins = edges2.filter(function (q) { return q.t === k; }).length;
        return ['and', 'or', 'not'].filter(function (c) { return c !== gc && !(c === 'not' && gins > 1); }).map(function (c) {   // a NOT has one input
          return ['Make ' + c.toUpperCase(), function () { commit(sbJs.kind(shared.text, gid, c), { name: 'gate kind', sel: [gid], quiet: true }); }];
        });
      }
      // an entity (macromolecule, simple chemical, nucleic acid feature, unspecified entity; not an Activity Flow activity
      // drawn as one: write() carries none of its changes), as a CellDesigner species: its icons first, then Change
      // identity and Make multimer, after the common items
      var ec = k >= 0 && !afKind() && !svAt(P) ? (sbJs.classOf(srcEd(), nodes2[k].id) || '') : '', eb = ec.replace(/ multimer$/, '');
      if (sbJs.ENTITIES.indexOf(eb) >= 0) {
        var eid = nodes2[k].id, eout = [], emulti = isMulti(k), ek = k;
        if (selMany(k)) {   // several selected: Change identity for every selected entity, one step; the items placing or typing something not offered
          var base = function (i) { return (sbJs.classOf(srcEd(), nodes2[i].id) || '').replace(/ multimer$/, ''); };
          var eids = shared.selN.filter(function (i) { return sbJs.ENTITIES.indexOf(base(i)) >= 0; }).map(function (i) { return nodes2[i].id; });
          var same = eids.every(function (x) { return base(nodes2.findIndex(function (n) { return n.id === x; })) === eb; });
          eout.push(['Change identity', subItem(function (r, done) {
            return kindWindow(r, sbJs.ENTITIES.map(function (c) {
              return { name: c[0].toUpperCase() + c.slice(1), own: same && c === eb, go: function () { var t2 = shared.text; eids.forEach(function (x) { t2 = sbJs.entityKind(t2, x, c); }); commit(t2, { name: 'entity kind', sel: eids, quiet: true }); } };
            }), done);
          })], annotateItem(PF_SB, eids, warn));
          eout.late = true;
          return eout;
        }
        if (eb === 'macromolecule') eout.push(['Add state variable', function () { makeState(P); }], ['Add unit of information', function () { makeUnit(eid); }]);
        if (eb === 'nucleic acid feature' && !cdcNo('state-variable-nucleic-acid')) eout.push(['Add state variable', function () { makeState(P, ek); }]);   // SBGN's, not CellDesigner's (its gene and RNA keep none)
        if (eb === 'nucleic acid feature') eout.push(['Add unit of information', function () { makeUnit(eid); }],   // the conceptual types offered
          ['Add unit of information ct:mRNA', function () { makeUnit(eid, 'ct:mRNA'); }], ['Add unit of information ct:gene', function () { makeUnit(eid, 'ct:gene'); }]);
        if (eb === 'simple chemical') eout.push(['Add unit of information', function () { makeUnit(eid); }]);   // no state variable (SBGN PD 2.3.2); CellDesigner draws one, a multimer's too
        eout.push(['Change identity', subItem(function (r, done) {   // its kinds by the palette's names (core.js kindWindow)
          return kindWindow(r, sbJs.ENTITIES.map(function (c) {
            return { name: c[0].toUpperCase() + c.slice(1), own: c === eb, go: function () { commit(sbJs.entityKind(shared.text, eid, c), { name: 'entity kind', sel: [eid], quiet: true }); } };
          }), done);
        })], annotateItem(PF_SB, [eid], warn));
        if (multiOk(ek)) eout.push([emulti ? 'Make ' + eb : 'Make multimer', function () { makeMulti(eid, !emulti); }]);   // every kind with a multimer (as Properties' Multimer)
        eout.late = true;   // rarely used: after the common items, above Delete
        return eout;
      }
      if (ec === 'perturbing agent' && selMany(k)) return null;
      if (ec === 'perturbing agent') { var paid = nodes2[k].id, pa = [['Add unit of information', function () { makeUnit(paid); }]]; pa.late = true; return pa; }   // CellDesigner's phenotype draws one too
      var cx = k < 0 && P && palOn() && !afKind() && !shared.afSbgn && !lineAt(P) ? complexAt(P) : -1;   // a line entering the complex there: the line's menu alone
      if (cx >= 0 && selMany(cx)) return null;   // its items place a state variable or unit, or type one in: one complex at a time
      if (cx >= 0) {   // a complex off its members: its icons as a macromolecule's (SBGN PD allows them, Newt writes them)
        var cxid = nodes2[cx].id, cxm = isMulti(cx), cxo = (cdcNo('state-variable-complex') ? [] : [['Add state variable', function () { makeState(P); }]]).concat([['Add unit of information', function () { makeUnit(cxid); }]]);   // CellDesigner's complex keeps no SBGN state variable
        var cxa = annotateItem(PF_SB, [cxid], warn);   // with its members; before Make multimer, as on the other nodes
        if (cxa) cxo.push(cxa);
        if (multiOk(cx)) cxo.push([cxm ? 'Make complex' : 'Make multimer', function () { makeMulti(cxid, !cxm); }]);   // a complex multimer: CellDesigner's complex homodimer too
        return cxo;
      }
      var pc = k >= 0 && nodes2[k].shape.kind === 'Process' ? sbJs.classOf(srcEd(), nodes2[k].id) : '';
      if (sbJs.PROCESSES.indexOf(pc) >= 0) {   // its kinds by Change identity, the palette's names (not an association or dissociation of a file)
        var pid = nodes2[k].id, psigns = PAL_PD.filter(function (g) { return g[0] === 'Process nodes'; })[0][1];
        var pit = lateItem(['Change identity', subItem(function (r, done) {
          return kindWindow(r, sbJs.PROCESSES.map(function (c) {
            var q = psigns.filter(function (s) { return s[0] === c; })[0];
            var pids = selMany(k) ? shared.selN.filter(function (i) { return nodes2[i].shape.kind === 'Process' && sbJs.PROCESSES.indexOf(sbJs.classOf(srcEd(), nodes2[i].id)) >= 0; }).map(function (i) { return nodes2[i].id; }) : [pid];   // several processes selected: all of them, one step
            var pown = pids.every(function (x) { return sbJs.classOf(srcEd(), x) === pc; });
            return q && { name: q[1], own: pown && c === pc, go: function () { var t2 = shared.text; pids.forEach(function (x) { t2 = sbJs.kind(t2, x, c); }); commit(t2, { name: 'process kind', sel: pids, quiet: true }); } };
          }).filter(Boolean), done);
        })]);
        // Make reversible or Make irreversible, after Change identity, as on CellDesigner reactions: its consumptions
        // turned into productions from the same port (productions on both sides, SBGN's reversible process), or those on
        // the port-in side turned back (sbgn_edit.reversible); one undo step, the turned lines selected
        var rv = sbJs.reversibility(shared.text, pid, { sbgn: srcEd() });
        // on a process among several processes selected: all of them, as Properties' tick box (sbReversibleAll)
        var rvAll = shared.selN.indexOf(k) >= 0 ? PF_SB.rx.all() : null;
        if (rv && (rv.can || rv.rev)) pit.push([rv.rev ? 'Make irreversible' : 'Make reversible', function () { if (rvAll) PF_SB.rx.setAll(rvAll.map(function (q) { return q.rid; }), !rv.rev); else sbReversible(pid, !rv.rev, false); }]);
        var pan = annotateItem(PF_SB, selMany(k) ? shared.selN.filter(function (i) { return nodes2[i].shape.kind === 'Process'; }).map(function (i) { return nodes2[i].id; }) : [pid], warn);   // its Rhea reaction (annotate.js planProcs)
        if (pan) pit.push(pan);
        return pit;
      }
      // a compartment's name in one of its nine places: Place name
      // over a named compartment and nothing else, its places in a list beside the menu, its own greyed (sbgn_edit.nameAt). Layout only too:
      // both change only the drawing, as Turn process and bend points do
      var stackOn = on && V.current === map && shared.F.stacks && !!sbJs;   // stacking on GraphML maps too, names on SBGN-ML maps (F.stacks)
      var hc = k < 0 && P && stackOn ? hit(P) : null;
      if (hc && hc.n != null && hc.p == null && nodes2[hc.n].comp) {
        var cid = nodes2[hc.n].id, np = sbOn() ? sbJs.namePlaces(shared.text, cid) : null, sm = sbJs.stackMoves(shared.text, cid);   // the places its name can take (a name too wide for a side: the middles only); where it partly overlaps another, its order
        var go = function (t2) { commit(t2, { name: 'compartment', sel: [cid], quiet: true }); };
        var its = np && np[1].length ? [['Place name', subItem(function (r, done) {   // one item, its places in a list beside the menu (core.js kindWindow)
          return kindWindow(r, sbJs.NAME_PLACES.filter(function (q) { return q === np[0] || np[1].indexOf(q) >= 0; }).map(function (q) {
            return { name: NAME_WORDS[q], own: q === np[0], go: function () { go(sbJs.nameAt(shared.text, cid, q)); } };
          }), done, 'Place name');
        })]] : [];
        if (sm[1]) its.push(['Bring forward', function () { go(sbJs.restack(shared.text, cid, 1)); }]);
        if (sm[0]) its.push(['Send backward', function () { go(sbJs.restack(shared.text, cid, -1)); }]);
        if (sbOn() && palOn() && !afKind() && !cdcNo('unit-elsewhere')) its.push(['Add unit of information', function () { makeUnit(cid); }]);   // SBGN's (2.3.1), CellDesigner's compartments keep none (cdBeyond)
        if (its.length) return its;
      }
      return null;
    }
    function isMulti(i) {   // drawn as a multimer: yEd's mcount (sbgn_edit.multimer)
      var r = realizerOf(nodes2[i].el), sp = r && Array.prototype.filter.call(r.children, function (c) { return c.localName === 'StyleProperties'; })[0];
      return !!sp && Array.prototype.some.call(sp.children, function (c) { return c.getAttribute('name') === 'com.yworks.sbgn.style.mcount' && c.getAttribute('value') !== '1'; });
    }
    // Icons that never touch (notes/state-crowding.md; the CellDesigner copy: cdcreate.js cdRoom, cd_make placesFor): a
    // node's state variables and units of information keep 2 px between their boxes. A new or changed one takes the first
    // free place of svPlaces, worked out from the node's size; with none free the node grows about its centre (svGrowStep),
    // the state variables on a grown side spread again (iconSpread), and the places are worked out again. Nothing else
    // moves, but those state variables and one a unit of information now meets. Never when a map is opened or saved
    // the places by size, as [rx, ry]: inside each side as many as fit a step apart (20: an 18 icon and a 2 gap), spread
    // evenly (sideSlots), and the corners; the order of the places most used (the bottom from the middle outwards, right
    // first, the sides' middles, the bottom corners, the top corners, the top, the sides' other places, lower first). On 80
    // by 40 the corners, the middles and the bottom's and top's quarters; on 100 by 50 four places along the bottom
    function svPlaces(w, h, step) {
      var S = step || 20, bx = sideSlots(w, S), sy = sideSlots(h, S), out = [];
      var near = sy.length ? sy.filter(function (d) { return Math.abs(Math.abs(d) - Math.abs(sy[0])) < 1e-6; }) : [0];
      bx.forEach(function (d) { out.push([d / w, 0.5]); });
      near.forEach(function (d) { out.push([0.5, d / h], [-0.5, d / h]); });
      out.push([0.5, 0.5], [-0.5, 0.5], [0.5, -0.5], [-0.5, -0.5]);
      bx.forEach(function (d) { out.push([d / w, -0.5]); });
      sy.slice(near.length).forEach(function (d) { out.push([0.5, d / h], [-0.5, d / h]); });
      return out;
    }
    // the places inside a side L long, as distances from its middle: as many as fit S apart between its corners, spread
    // evenly (L / S - 1 of them), nearest the middle first (the positive one, right or lower, before its twin); the
    // CellDesigner copy: cd_make placesFor's slots
    function sideSlots(L, S) {
      var n = Math.max(0, Math.floor(L / S + 1e-9) - 1), o = [];
      for (var j = 1; j <= n; j++) o.push(Math.round((-L / 2 + j * L / (n + 1)) * 1e6) / 1e6);
      return o.sort(function (a, b) { return Math.abs(a) - Math.abs(b) || b - a; });
    }
    // a point p on the border of a box w0 by h0 (from its centre, y down) on the box grown to w by h, at its distance from
    // the middle of its side (a corner stays a corner); off the border in proportion
    function iconKeep(p, w0, h0, w, h) {
      var x = p[0], y = p[1], onX = Math.abs(Math.abs(x) - w0 / 2) < 0.5, onY = Math.abs(Math.abs(y) - h0 / 2) < 0.5, sx = x < 0 ? -1 : 1, sy = y < 0 ? -1 : 1;
      if (onX && onY) return [sx * w / 2, sy * h / 2];
      if (onY) return [x, sy * h / 2];
      if (onX) return [sx * w / 2, y];
      return [x * w / w0, y * h / h0];
    }
    // icons in order at kept distances p (sorted) given places on their side (sorted, as many or more): the places, in
    // order, that move them least; on a tie the outer places taken and, of two as near the middle, the left one, so the
    // place left free is the one svPlaces offers first (nearest the middle, right before left)
    function spreadOn(slots, p) {
      var n = slots.length, m = p.length, C = [], W = [];
      var cost = function (d, x) { return Math.abs(d - x) - 1e-3 * Math.abs(d) - (d < 0 ? 1e-6 : 0); };
      for (var j = 0; j <= m; j++) { C.push([]); W.push([]); for (var k = 0; k <= n; k++) C[j].push(j === 0 ? 0 : Infinity); }
      for (j = 1; j <= m; j++) for (k = j; k <= n; k++) {
        var take = C[j - 1][k - 1] + cost(slots[k - 1], p[j - 1]), skip = C[j][k - 1];
        if (take <= skip) { C[j][k] = take; W[j][k] = 1; } else { C[j][k] = skip; W[j][k] = 0; }
      }
      var out = [];
      for (j = m, k = n; j > 0; k--) if (W[j][k] === 1) { out.unshift(slots[k - 1]); j--; }
      return out;
    }
    // icons moved with their glyph grown from w0 by h0 to w by h, as points from the box's centre (y down); the one master,
    // cdcreate.js cdOn calls it (and iconKeep). mv: { p, s } the icons that may move; fixed: { p, s } the others, already on the new box.
    // Each kept at its distance from the middle of its side (a corner stays a corner); on a side whose length changed its
    // icons are spread again over that side's places (sideSlots), in their order, each as little as can be (spreadOn),
    // so the glyph grows in even steps (notes/state-crowding.md, Steadier growth); a side whose icons would then
    // meet one another or another icon is kept as it was
    function iconSpread(mv, fixed, w0, h0, w, h, S) {
      var meet = function (a, sa, c, sc) { return Math.abs(a[0] - c[0]) < (sa[0] + sc[0]) / 2 + 2 - 1e-6 && Math.abs(a[1] - c[1]) < (sa[1] + sc[1]) / 2 + 2 - 1e-6; };
      var sides = { b: [], r: [], l: [], t: [] }, out = mv.map(function (q) { return iconKeep(q.p, w0, h0, w, h); });
      mv.forEach(function (q, k) {
        var onX = Math.abs(Math.abs(q.p[0]) - w0 / 2) < 0.5, onY = Math.abs(Math.abs(q.p[1]) - h0 / 2) < 0.5;
        if (onY && !onX) sides[q.p[1] > 0 ? 'b' : 't'].push(k); else if (onX && !onY) sides[q.p[0] > 0 ? 'r' : 'l'].push(k);
      });
      ['b', 'r', 'l', 't'].forEach(function (sd) {
        var ks = sides[sd], hz = sd === 'b' || sd === 't', L = hz ? w : h;
        if (!ks.length || Math.abs(L - (hz ? w0 : h0)) < 1e-6) return;
        var at = function (d) { return hz ? [d, sd === 'b' ? h / 2 : -h / 2] : [sd === 'r' ? w / 2 : -w / 2, d]; };
        var o = fixed.concat(mv.map(function (q, k) { return ks.indexOf(k) < 0 ? { p: out[k], s: q.s } : null; }).filter(Boolean));
        var slots = sideSlots(L, S).filter(function (d) { return !o.some(function (f) { return meet(at(d), [S - 2, S - 2], f.p, f.s); }); });
        if (slots.length < ks.length) return;
        var ord = ks.slice().sort(function (a, b) { return hz ? mv[a].p[0] - mv[b].p[0] : mv[a].p[1] - mv[b].p[1]; });
        var res = spreadOn(slots.slice().sort(function (a, b) { return a - b; }), ord.map(function (k) { return hz ? out[k][0] : out[k][1]; })).map(at);
        var ok = ord.every(function (k, j) { return !o.some(function (f) { return meet(res[j], mv[k].s, f.p, f.s); }) && ord.every(function (k2, j2) { return j2 === j || !meet(res[j], mv[k].s, res[j2], mv[k2].s); }); });
        if (ok) ord.forEach(function (k, j) { out[k] = res[j]; });
      });
      return out;
    }
    function svPt(b, r) { return [b[0] + (0.5 + r[0]) * b[2], b[1] + (0.5 + r[1]) * b[3]]; }
    // node i's icons (svIconsOn) on box b, the node grown from b0: its state variables moved as iconSpread moves them, its
    // units of information at their ratios (sbgn_edit keeps them so)
    function svMoved(i, ic, b0, b, S) {
      if (b === b0) return ic;
      var rel = function (B, r) { return [r[0] * B[2], r[1] * B[3]]; }, sv = ic.filter(function (q) { return q.k === SV; });
      var at = iconSpread(sv.map(function (q) { return { p: rel(b0, q.r), s: q.s }; }), ic.filter(function (q) { return q.k !== SV; }).map(function (q) { return { p: rel(b, q.r), s: q.s }; }), b0[2], b0[3], b[2], b[3], S || svStep(i));
      return ic.map(function (q) { var k = sv.indexOf(q); return k < 0 ? q : { r: [at[k][0] / b[2], at[k][1] / b[3]], s: q.s, k: q.k, n: q.n }; });
    }
    function svStep(i) { return Math.max(20, 18 * svK(i) + 2); }   // a place's width: an icon and the 2 px gap
    // node id grown to box nb: its state variables moved as svMoved moves them (their ratios written again); its units of
    // information keep their places too (sbgn_edit keeps their ratios)
    function svGrowTo(id, nb, skip) {   // skip(icon): left out, as svRoom left it out (it moves next)
      var i = nodes2.findIndex(function (n) { return n.id === id; }), b = boxOf(i), ic = svMoved(i, svIconsOn(i).filter(function (q) { return !skip || !skip(q); }), b, nb);
      setText(sbJs.resize(shared.text, id, nb));
      ic.forEach(function (q) { if (q.k === SV) setText(sbJs.stateMove(shared.text, id, q.n, q.r[0], q.r[1])); });
      parse();
    }
    function svIconsOn(i) {   // node i's icons as ratios of its box (sbgn_edit keeps them so through a resize): { r, s, k: kind, n: index among its kind }
      var b = boxOf(i);
      return svList(i).map(function (q) { return { r: [(q[1][0] - b[0]) / b[2] - 0.5, (q[1][1] - b[1]) / b[3] - 0.5], s: q[2], k: q[3], n: q[4] }; });
    }
    function svClash(c, s, b, icons) { return icons.some(function (q) { var p = svPt(b, q.r); return Math.abs(c[0] - p[0]) < (s[0] + q.s[0]) / 2 + 2 - 1e-6 && Math.abs(c[1] - p[1]) < (s[1] + q.s[1]) / 2 + 2 - 1e-6; }); }
    // the next size tried, as cdcreate.js cdGrowStep: one place's width (S) wider and higher in its kind's proportion (80
    // by 40: 100 by 50, 120 by 60, ...), about its centre, so the glyph keeps its kind's shape and grows in even steps
    function svGrowStep(b, base, S) {
      var w = b[2] + S, h = b[3] + S * base[1] / base[0];
      return [b[0] - (w - b[2]) / 2, b[1] - (h - b[3]) / 2, w, h];
    }
    // a free place for an icon of size s on node i: { box: grown (null: as it is), r }; skip(icon): not counted
    function svRoom(i, s, skip) {
      var b0 = boxOf(i), b = b0, base = svBase(i), S = svStep(i), ic0 = svIconsOn(i).filter(function (q) { return !skip || !skip(q); }), c;
      for (var g = 0; g < 80; g++) {
        var ic = svMoved(i, ic0, b0, b, S);   // on the size tried: state variables spread as they will be, units at their ratios
        c = svPlaces(b[2], b[3], Math.max(20, s[1] + 2));
        for (var j = 0; j < c.length; j++) if (!svClash(svPt(b, c[j]), s, b, ic)) return { box: b === b0 ? null : b, r: c[j] };
        b = svGrowStep(b, base, S);
      }
      return { box: b === b0 ? null : b, r: c[0] };
    }
    function svK(i) { var q = svList(i).filter(function (x) { return x[3] === SV; })[0]; return q ? q[2][1] / 18 : 1; }   // the node's icons' scale (a Newt map's own font)
    // after node id's icons changed (a unit added or typed, a state variable j typed): units of information apart from one
    // another (the node grown in width, the units on its top edge spread along it), then state variable j if it meets an icon, or
    // (a unit changed, j null) every state variable a unit meets, moved to its first free place (the node grown where none
    // is); the text changed in place, one undo step with the change; true when it grew (its holders grown by svHold)
    function svSettle(id, j) {
      var i = nodes2.findIndex(function (n) { return n.id === id; });
      if (i < 0) return false;
      var grew = false, base = svBase(i);
      for (var g = 0; g < 80; g++) {
        var b = boxOf(i), ic = svIconsOn(i), us = ic.filter(function (q) { return q.k === UI && Math.abs(q.r[1] + 0.5) < 1e-6; });   // the units on the top edge: only width parts them (one moved elsewhere stays as it is)
        if (!us.some(function (u, k) { return svClash(svPt(b, u.r), u.s, b, us.slice(k + 1)); })) break;
        svGrowTo(id, [b[0] - 10, b[1], b[2] + 20, b[3]]);
        grew = true; i = nodes2.findIndex(function (n) { return n.id === id; });
      }
      for (var h = 0; h < 80; h++) {
        var b2 = boxOf(i), ic2 = svIconsOn(i), us2 = ic2.filter(function (q) { return q.k === UI; });
        var hit = ic2.filter(function (q) { return q.k === SV && (j != null ? q.n === j && svClash(svPt(b2, q.r), q.s, b2, ic2.filter(function (o) { return o !== q; })) : svClash(svPt(b2, q.r), q.s, b2, us2)); })[0];   // a state variable typed: that one alone; a unit changed: those it meets (a file's own overlaps stay)
        if (!hit) break;
        var sk = function (o) { return o.k === SV && o.n === hit.n; }, r = svRoom(i, hit.s, sk);
        if (r.box) { svGrowTo(id, r.box, sk); grew = true; }
        setText(sbJs.stateMove(shared.text, id, hit.n, r.r[0], r.r[1])); parse(); i = nodes2.findIndex(function (n) { return n.id === id; });
      }
      return grew;
    }
    // node id grown from box was: what holds it grown round it, as sbSetSize does (one undo step with the change)
    function svHold(id, was) {
      var k = nodes2.findIndex(function (n) { return n.id === id; });
      if (k < 0) return;
      setBoxes(grown([k], boxOf, function (q) { return q === k ? was : boxOf(q); }, function () { return false; }));
      refit([id]);
    }
    function makeState(P, i0) {   // an empty state variable on the first free place (svRoom: anywhere on the shape, from the bottom; the glyph grown where none is), selected to be dragged; i0: the node (a nucleic acid feature), else the macromolecule or complex at P
      var i = i0 != null ? i0 : macroAt(P);
      if (i < 0) i = complexAt(P);
      if (i < 0) return;
      var k = svK(i), room = svRoom(i, sbO() ? sbJs.newIconSize(shared.text, '', 'StateVariable', sbO()) : [18 * k, 18 * k], null), was = boxOf(i);   // an SBGN-ML map's at the box the file will hold
      var id = nodes2[i].id, j = svList(i).filter(function (h) { return h[3] === SV; }).length;   // after the state variables, before the units
      commit(null, { name: 'state variable added', sel: [id], quiet: true, reparse: true, write: function () {
        if (room.box) svGrowTo(id, room.box);
        setText(sbJs.state(shared.text, id, '', room.r[0], room.r[1], sbO()));
      }, then: function () {
        if (room.box) svHold(id, was);
        svCopies(id).forEach(function (c) { svAddTo(c, room.r, ''); });   // on every copy at the same place (svCopies)
      } });
      shared.selN = []; shared.svSel = { id: id, j: j }; paint();
    }
    // Once a variable, always a variable (as a CellDesigner residue belongs to the protein and shows on every species of
    // it): a state variable belongs to the entity, so every macromolecule of the same name (complex members included)
    // has it, at the same place of its border; its value stays each glyph's own. Made, its variable named or renamed,
    // moved and deleted on every copy in the same undo step; a glyph named as others takes their state variables. A copy's
    // own is found by the variable's name, an unnamed one by its place (svTwin); SBGN-ML maps only. The place taken on a copy: the copy grows
    // a few steps to free it, else the copy's first free place (svRoom); a move to a place taken there leaves the copy's
    // where it was. Process Description maps only (Activity Flow has no state variables)
    function svVar(s) { var a = (s || '').indexOf('@'); return a < 0 ? '' : s.slice(a + 1).trim(); }   // value@variable: the variable
    function svIdx(id) { return nodes2.findIndex(function (n) { return n.id === id; }); }
    function svOnly(i) { return svList(i).filter(function (q) { return q[3] === SV; }); }
    function svR(i, q) { var b = boxOf(i); return [(q[1][0] - b[0]) / b[2] - 0.5, (q[1][1] - b[1]) / b[3] - 0.5]; }
    // copy c's state variable answering one with text txt at place r: by its variable's name; an unnamed one at the same
    // place; for an empty one (txt ''), else the copy's empty one nearest r (one made with it where its place was taken).
    // Never by order alone, so a copy's own value-only state variable is never taken for another; -1 for none
    function svTwin(c, txt, r) {
      var k = svIdx(c);
      if (k < 0) return -1;
      var svs = svOnly(k), v = svVar(txt), d = function (q) { var p = svR(k, q); return Math.abs(p[0] - r[0]) + Math.abs(p[1] - r[1]); };
      var hit = v ? svs.filter(function (q) { return svVar(q[0]) === v; })[0]
        : svs.filter(function (q) { return !svVar(q[0]) && d(q) < 0.04; })[0]
          || (!txt ? svs.filter(function (q) { return !q[0]; }).sort(function (a, b) { return d(a) - d(b); })[0] : null);
      return hit ? hit[4] : -1;
    }
    function svSize(i, txt) { if (sbO()) return sbJs.newIconSize(shared.text, txt, 'StateVariable', sbO()); var k = svK(i), n = (txt || '').length; return [n <= 2 ? 18 * k : Math.ceil(n * 5.4 * k + 12 * k), 18 * k]; }   // as sbgn_edit sizes it (svIcon)
    function svAddTo(c, r, txt) {   // a state variable txt on copy c at place r (the copy grown a few steps to free it), else its first free place
      var k = svIdx(c);
      if (k < 0) return;
      var s = svSize(k, txt), b0 = boxOf(k), b = b0, base = svBase(k), S = svStep(k), ic0 = svIconsOn(k), at = null;
      for (var g = 0; g < 6 && !at; g++) {
        var ic = svMoved(k, ic0, b0, b, S);
        if (!svClash(svPt(b, r), s, b, ic)) at = { box: b === b0 ? null : b, r: r }; else b = svGrowStep(b, base, S);
      }
      if (!at) at = svRoom(k, s, null);
      if (at.box) svGrowTo(c, at.box);
      setText(sbJs.state(shared.text, c, txt, at.r[0], at.r[1], sbO())); parse();
      if (at.box) svHold(c, b0);
    }
    function svJoin(id) {   // node id named as other macromolecules: theirs added where it has none (the copy with most as the model)
      var i = svIdx(id), cs = svCopies(id).map(svIdx).sort(function (a, b) { return svOnly(b).length - svOnly(a).length; });
      if (i < 0 || !cs.length) return;
      var F = shared.F.sites, hid = !!F && F.ok() && !F.on(sitesH());   // a map hiding its sites: the copy's kept on its glyph (F.sites.full)
      var k = cs[0], want = svOnly(k).map(function (q) { return [svVar(hid && F.full(nodes2[k].id, q[4]) || q[0]), svR(k, q)]; });   // read before anything is added
      want.forEach(function (w) { if (svTwin(id, w[0] ? '@' + w[0] : 'x', w[1]) < 0) svAddTo(id, w[1], w[0] ? '@' + w[0] : ''); });   // an unnamed one matched by its place only
      if (hid && want.some(function (w) { return w[0]; })) F.typed(id, 0, '@', sitesH());   // the sites given kept hidden as the map's others
    }
    // Make multimer offered (the menu and Properties' Multimer row): every kind with a multimer, CellDesigner holding
    // each as a homodimer (seen in CellDesigner 4.4.2, notes/notation-matrix/units)
    function multiOk(i) { return hasMulti((sbJs.classOf(srcEd(), nodes2[i].id) || '').replace(/ multimer$/, '')); }
    // a multimer made single: its count's units (N:x) taken off with it, the last first so the others keep their index
    function countOff(t2, i) {
      var id = nodes2[i].id;
      svList(i).filter(function (q) { return q[3] === UI; }).map(function (q, j) { return /^N:\s*\d*$/.test(q[0]) ? j : -1; })
        .filter(function (j) { return j >= 0; }).reverse().forEach(function (j) { t2 = sbJs.unitDelete(t2, id, j, sbO()); });
      return t2;
    }
    // Make multimer (on): the class a multimer's, then an empty unit of information for its count typed at once (N:3),
    // its own undo step, gone again when nothing is typed (typeIn fresh); CellDesigner draws it on each kind's homodimer.
    // Made single again: its count's unit (N:x) taken off with it
    function makeMulti(id, on) {
      var i = nodes2.findIndex(function (n) { return n.id === id; });
      if (i < 0) return;
      var t2 = sbJs.multimer(shared.text, id, on, sbO());
      if (!on) {
        if (commit(countOff(t2, i), { name: 'multimer', sel: [id], quiet: true })) packRound([id]);
        return;
      }
      if (!commit(t2, { name: 'multimer', sel: [id], quiet: true, reparse: true })) return;
      var was = boxOf(nodes2.findIndex(function (n) { return n.id === id; }));
      if (!commit(sbJs.unit(shared.text, id, '', sbO()), { name: 'unit added to type in', sel: [id], quiet: true, reparse: true, then: function () { if (!shared.afSbgn && svSettle(id, null)) svHold(id, was); } })) return;   // its own step, so nothing typed takes back the unit alone
      var k = svList(nodes2.findIndex(function (n) { return n.id === id; })).map(function (q) { return q[3]; }).lastIndexOf(UI);
      if (k >= 0) typeIn(id, k, true, function () { packRound([id]); }); else packRound([id]);   // its complex packed once the count is typed (or the unit dropped)
    }
    // an empty unit of information, as with state variables (made at once, its text added by a double
    // click): N:2's box (the converter's smallest), the last on the top, selected; room made for it (svSettle)
    function makeUnit(id, value) {   // value: a unit with its text (ct:mRNA), else an empty one
      var i = nodes2.findIndex(function (n) { return n.id === id; });
      if (i < 0) return;
      var j = svList(i).length, was = boxOf(i);   // the units come last in the node's list
      var t2 = sbJs.unit(shared.text, id, value || '', sbO());
      if (!commit(t2, { name: 'unit added', sel: [id], quiet: true, reparse: true, then: function () { if (!shared.afSbgn && svSettle(id, null)) svHold(id, was); } })) return;
      shared.selN = []; shared.svSel = { id: id, j: j }; paint();
    }
    function made(id) {   // the text changed by a palette action: read again, the node (or nodes: an array) selected, drawn, saved
      var ids = [].concat(id);
      parse(); shared.selN = []; shared.selP = []; shared.selE = []; shared.part = null;
      nodes2.forEach(function (n, i) { if (ids.indexOf(n.id) >= 0) shared.selN.push(i); });
      shared.dirty = true; quiet(); render(); paint(); changed();
    }
    // a node's icons: its state variables and units of information (yEd's names), as one list in the order the node has
    // them (state variables first); svSel's j counts in that list, sbgn_edit counts each kind on its own (q[4])
    var SV, UI, SS;
    function __run29() {   // run at start, in order (__start)
    SV = 'StateVariable', UI = 'UnitOfInformation', SS = 'StructuralState';
    }   // SS: CellDesigner's structural state (cdcreate.js)
    function svIcons() {   // the map's icons of both kinds: id -> [kind, text]
      var res = {};
      Array.prototype.forEach.call(doc.getElementsByTagNameNS(Y, 'Resource'), function (q) {
        var gn = q.getElementsByTagNameNS(Y, 'GenericNode')[0], l = gn && gn.getElementsByTagNameNS(Y, 'NodeLabel')[0], m = gn && /(StateVariable|UnitOfInformation)$/.exec(gn.getAttribute('configuration') || '');
        if (m) res[q.getAttribute('id')] = [m[1], l ? ownText(l) : ''];
      });
      return res;
    }
    function ownText(l) { var t = ''; for (var c = l.firstChild; c; c = c.nextSibling) if (c.nodeType === 3 || c.nodeType === 4) t += c.nodeValue; return t; }
    function svList(i, res) {   // the icons shown on node i: [text, centre in yEd units, size, kind, index among its kind]; res: svIcons(), read once by a caller going through many nodes
      if (shared.F.sv) return shared.F.sv.list(i);   // the format's own (CellDesigner's, from its file)
      var r = realizerOf(nodes2[i].el), b = boxOf(i), out = [], n = {};
      res = res || svIcons();
      if (r) Array.prototype.forEach.call(r.children, function (l) {
        var q = l.localName === 'NodeLabel' && res[l.getAttribute('iconData')];
        if (!q) return;
        n[q[0]] = (n[q[0]] || 0) + 1;
        var w = num(l, 'width'), h = num(l, 'height');
        out.push([q[1], [b[0] + num(l, 'x') + num(l, 'width') / 2, b[1] + num(l, 'y') + num(l, 'height') / 2], [w, h], q[0], n[q[0]] - 1]);
      });
      return out;
    }
    function nameOf(i) {
      var r = realizerOf(nodes2[i].el), l = r && Array.prototype.filter.call(r.children, function (c) { return c.localName === 'NodeLabel' && !c.getAttribute('iconData'); })[0];
      return l ? ownText(l) : '';
    }
    // a name (j null), or the j-th icon's text (a state variable's value, a unit of information), typed in a box over the
    // map; Enter or leaving it keeps it, Esc not (a unit's text free: N:3, mt:prot, ct:mRNA; a CellDesigner map's icons have windows of their own, cdcreate.js cdSvWin)
    function typeIn(id, j, fresh, after) {   // fresh: the unit was made for this typing, deleted again when nothing is kept; after: run once the typing ends, on the same map
      if (shared.typing) shared.typing.done(true);
      var i = nodes2.findIndex(function (n) { return n.id === id; });
      if (i < 0) return;
      var b = boxOf(i), sv = j == null ? null : svList(i)[j];
      if (j != null && !sv) return;
      var unit = !!sv && sv[3] === UI;
      shared.selN = []; shared.selP = []; shared.selE = []; shared.part = null; shared.svSel = null; paint();   // only the cursor while typing, nothing shown selected
      // the text edited in place (its colour unchanged): the box
      // inside the glyph's outline, in its fill, text colour and font size, no frame
      var r = realizerOf(nodes2[i].el), fl = r && Array.prototype.filter.call(r.children, function (c) { return c.localName === 'Fill'; })[0];
      var lab = !sv ? r && Array.prototype.filter.call(r.children, function (c) { return c.localName === 'NodeLabel' && !c.getAttribute('iconData'); })[0] : null;
      var fs = lab ? num(lab, 'fontSize') || 12 : 10, inset = 2;
      // a group's name (a complex, a compartment) typed where it is drawn, in a band of its own across the group: the drawn
      // name's place, else the label's place in the file, else a compartment's top band or a complex's bottom one
      var grp = !sv && nodes2[i].el.getAttribute('yfiles.foldertype') === 'group', nb = grp ? nameBox(i) : null, padL = null, at0;
      if (grp) {
        var bh = Math.min(b[3] - 2 * inset, Math.max(fs * 1.6, nb ? nb[3] + 2 : 0)), ly = lab && lab.hasAttribute('y') ? num(lab, 'y') : null;
        var by = nb ? nb[1] + nb[3] / 2 - bh / 2 : ly != null && ly >= 0 && ly <= b[3] ? b[1] + ly + num(lab, 'height') / 2 - bh / 2 : nodes2[i].comp ? b[1] + inset : b[1] + b[3] - inset - bh;
        at0 = [b[0] + inset, Math.max(b[1] + inset, Math.min(by, b[1] + b[3] - inset - bh)), b[2] - 2 * inset, bh];
        if (nb && Math.abs(nb[0] + nb[2] / 2 - (b[0] + b[2] / 2)) > 2) padL = Math.max(0, nb[0] - at0[0]);   // a name drawn off the middle (a compartment's at its left) typed from where it starts
      } else at0 = !sv ? [b[0] + inset, b[1] + inset, b[2] - 2 * inset, b[3] - 2 * inset] : [sv[1][0] - sv[2][0] / 2 + 1, sv[1][1] - sv[2][1] / 2 + 1, sv[2][0] - 2, sv[2][1] - 2];
      var au0 = unit && shared.afSbgn ? sbJs.activities(shared.text)[id] : null;   // an activity's unit in the SBGN AF view: typed where it is drawn (afUnitBox)
      if (au0 != null) { var B0 = sbJs.afUnitBox(b, au0, sv[0] || 'x'); at0 = [B0[0] + 1, B0[1] + 1, B0[2] - 2, B0[3] - 2]; }
      var r0 = sv ? svR(i, sv) : null;   // for the copies (svShareText)
      var hs = !!sv && !unit && au0 == null && !shared.F.sv && shared.F.sites && shared.F.sites.ok() && !shared.F.sites.on(sitesH()), sv0 = hs && shared.F.sites.full(id, sv[4]);   // a map hiding its sites: the whole text typed over
      var inp = document.createElement('input'), before = !sv ? (shared.F.ownName ? shared.F.ownName(id) : nameOf(i)) : sv0 || sv[0], m0 = map;   // a format's own name (F.ownName: CellDesigner's from its file)
      inp.type = 'text'; inp.className = 'm2-ed-type'; inp.value = before; inp.spellcheck = false;
      inp.setAttribute('aria-label', !sv ? 'Name' : unit ? 'Unit of information' : 'State variable (value, or value@site)');
      // the drawn text hidden while typing, the field itself transparent (a filled field cut the shape's
      // rounded corners); before the editor's own drawing is in the page, the field in the glyph's fill. Whether the
      // drawing is there, not whether it has text: an empty glyph has no text to hide and would still get the filled box
      var hid = au0 != null ? Array.prototype.slice.call(gN && gN[id] ? gN[id].querySelectorAll('text.m2-af-ut') : []) : textsOf(i, j);
      hid.forEach(function (el) { el.style.visibility = 'hidden'; });
      var drawn = !!(gN && gN[nodes2[i].id]);   // the editor's own drawing in the page: the field stays transparent
      inp.style.background = drawn ? 'transparent' : !sv && fl && fl.getAttribute('hasColor') !== 'false' && fl.getAttribute('color') ? fl.getAttribute('color').slice(0, 7) : '#fff';
      inp.style.color = lab && lab.getAttribute('textColor') || '#000';
      if (shared.cdPend && sv && !sv[0]) { inp.style.background = '#fff'; inp.style.border = '1px solid #000'; }   // a CellDesigner icon not in the file yet: nothing drawn under the field
      var grow = unit || (!!sv && sv[3] === SS);   // a new CellDesigner structural state grows too (cdrender: its text and 12 a side)
      // an SBGN-ML map's state variable or unit of information: the field is the icon itself while typed (white, its outline,
      // a state variable's round ends), sized at every key as sbgn_edit sizes it on Enter (svIcon), the drawn icon hidden
      var own = !!sv && !shared.F.sv && au0 == null, ik = own ? sv[2][1] / (unit ? 16 : 18) : 1;
      if (own) {
        grow = true; fs = 10 * ik; at0 = [sv[1][0] - sv[2][0] / 2, sv[1][1] - sv[2][1] / 2, sv[2][0], sv[2][1]];
        inp.style.background = '#fff'; inp.style.boxSizing = 'border-box'; inp.style.padding = '0';
        shapesOf(i, j).forEach(function (el) { el.style.visibility = 'hidden'; hid.push(el); });
      }
      // a name longer than its glyph: the field grows with the text round the glyph's middle (from its left where the
      // name is drawn from there), so every letter stays in view while typed; back to the glyph when the text fits again.
      // Transparent past the glyph too (the owner's word: no box over the shape, the text simply runs past it, as it is
      // drawn after Enter), the letters in a thin white halo; white with a frame only where the field is filled anyway (the editor's drawing not yet in the page)
      var nm0 = !sv ? at0.slice() : null, bg0 = inp.style.background, cv = !sv && document.createElement('canvas').getContext('2d');
      var place = function () {   // at the glyph in the map's units: again after every zoom or pan (paint), so a pinch keeps it on its glyph
        var st = inp.style, n = inp.value.length;
        if (nm0) {
          var cs = getComputedStyle(inp);
          cv.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + fs + 'px ' + cs.fontFamily;
          var tw = Math.ceil(cv.measureText(inp.value).width) + fs + (padL || 0), wide = tw > nm0[2];
          at0[2] = wide ? tw : nm0[2];
          at0[0] = !wide || padL != null ? nm0[0] : nm0[0] + nm0[2] / 2 - tw / 2;
          var clear = drawn && !own; st.background = wide && !clear ? '#fff' : bg0; st.boxShadow = wide && !clear ? '0 0 0 1px #999' : '';
          var hz = Math.max(1, 1.5 * V.z); st.textShadow = wide && clear ? '0 0 ' + hz + 'px #fff, 0 0 ' + hz + 'px #fff, 0 0 ' + 2 * hz + 'px #fff' : '';   // a white halo round the letters only, so a line or a neighbour's name under them does not blur them
        }
        if (grow) {   // a unit of information grows with its text round its centre, as the converter sizes it (5.4 a character, 8 more)
          var cx = at0[0] + at0[2] / 2, uw = !own ? Math.max(at0[2], Math.ceil(n * 5.4 + (unit ? 8 : 24)) + 4)
            : unit ? Math.ceil(Math.max(n, 3) * 5.4 * ik + 8 * ik) : n <= 2 ? 18 * ik : Math.ceil(n * 5.4 * ik + 12 * ik);
          at0[0] = cx - uw / 2; at0[2] = uw;
        }
        st.left = sx(at0[0]) + 'px'; st.top = sy(at0[1]) + 'px'; st.width = at0[2] * V.z + 'px'; st.height = at0[3] * V.z + 'px'; st.fontSize = fs * V.z + 'px';
        if (own) st.border = V.z + 'px solid #000';
        if (sv && !unit) st.borderRadius = at0[3] * V.z / 2 + 'px';
        if (padL != null) { st.textAlign = 'left'; st.paddingLeft = padL * V.z + 'px'; }
      };
      if (grow || nm0) inp.addEventListener('input', place);
      V.view.appendChild(inp);
      place();   // in the page first, so a name's font is read from its style
      shared.typing = {
        done: function (keep) {
          if (!shared.typing || shared.typing.inp !== inp) return;
          typed(keep);
          if (after && on && map === m0) after();
        }, inp: inp, place: place
      };
      function typed(keep) {
          shared.typing = null; inp.remove(); hid.forEach(function (el) { el.style.visibility = ''; });
          var v = inp.value.replace(/[\r\n]+/g, ' ');
          if (shared.F.sv && sv) { shared.F.sv.typed(id, v, keep && on && map === m0); return; }   // the format's own (a CellDesigner map's new structural state)
          if (sv && !unit) v = v.replace(/@+$/, '');   // P@ is P (a site needs a name)
          if (unit) v = v.trim();   // a unit of only spaces is none
          if (fresh && (!keep || !v) && on && map === m0) { var t0 = undo.length ? unpush() : shared.text; if (t0 !== shared.text) { setText(t0); parse(); shared.dirty = true; quiet(); render(); paint(); changed(); } return; }
          if (!keep || v === before.replace(/[\r\n]+/g, ' ') || !on || map !== m0 ) return;   // a name on several lines, untouched, kept as it was (the box shows it on one)
          if (!sv) { setName(id, v); return; }
          var t2 = unit ? sbJs.unitValue(shared.text, id, sv[4], v, sbO()) : sbJs.stateValue(shared.text, id, sv[4], v, sbO());
          if (t2 === shared.text && !sv0) return;   // a hidden site's value typed alone: the site taken out (F.sites.typed)
          if (!fresh) remember(false);   // a unit made for this typing: one step with its making (its step is taken back when nothing is kept, above)
          setText(t2); parse();
          if (au0 == null) { var ix = nodes2.findIndex(function (n) { return n.id === id; }), was = ix >= 0 ? boxOf(ix) : null; if (was && svSettle(id, unit ? null : sv[4])) svHold(id, was); }   // a wider icon given room (notes/state-crowding.md)
          if (au0 == null && !unit) svShareText(id, sv[0], r0, sv[4], v);   // its variable on every copy
          if (hs) shared.F.sites.typed(id, sv[4], v, sitesH());   // a typed site kept hidden as the map's others
          shared.dirty = true; quiet(); render(); paint(); changed();
      }
      inp.addEventListener('keydown', function (e) {
        e.stopPropagation();
        if (e.key === 'Enter') { e.preventDefault(); shared.typing && shared.typing.done(true); V.view.focus({ preventScroll: true }); }
        else if (e.key === 'Escape') { e.preventDefault(); shared.typing && shared.typing.done(false); V.view.focus({ preventScroll: true }); }
      });
      inp.addEventListener('blur', function () { if (shared.typing && shared.typing.inp === inp) shared.typing.done(true); });
      inp.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
      setTimeout(function () { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }, 0);   // only the cursor, at the end, nothing selected in blue
    }
    // a name written as typing writes it (typeIn): a CellDesigner map's into its file (cdcreate.js), an SBGN-ML map's label
    function nameNow(i) { return (shared.F.ownName ? shared.F.ownName(nodes2[i].id) : nameOf(i)).replace(/[\r\n]+/g, ' ').trim(); }   // a name as one line (a format's own, F.ownName: CellDesigner's from its file)
    function shownName(i) { return (shared.F.ownName ? shared.F.ownName(nodes2[i].id, true) : nameOf(i)).replace(/[\r\n]+/g, ' ').trim(); }   // the name as drawn: a CellDesigner member still named after its id gives that id
    function setName(id, v) {
      if (shared.F.rename) { shared.F.rename(id, v); return; }   // a format's own writing (CellDesigner: into its file)
      if (!shared.F.nameable(id)) return;   // a GraphML map's label written as it stands; an SBGN-ML glyph's when its class takes a name
      var t2 = roomForName(sbJs.label(shared.text, id, v), id, v);
      commit(t2, { name: 'name', ids: [id], then: function () { svJoin(id); }, quiet: true });
    }
    // a simple chemical still a circle of its made size (40, sbgn_edit SIZE), named for the first time: widened round its
    // centre to the width Standard sizes gives its name (sbgn_edit nameFits: the name at NAME_FONT on one line), drawn as
    // SBGN's stretched circle, its height kept, in the name's own undo step; a name that fits keeps the circle, one sized
    // or named before keeps its box
    function roomForName(t, id, v) {
      var i = nodes2.findIndex(function (n) { return n.id === id; });
      if (i < 0 || nodes2[i].shape.kind !== 'SimpleChemical' || nameOf(i).trim() || !v || !sbJs.nameFits) return t;
      var b = boxOf(i), w = sbJs.nameFits(v);
      if (Math.abs(b[2] - 40) > 0.01 || Math.abs(b[3] - 40) > 0.01 || w <= b[2]) return t;
      return sbJs.resize(t, id, [b[0] + b[2] / 2 - w / 2, b[1], w, b[3]]);
    }
    // Name by members: a complex named by its members' names joined by colons (A:B, CellDesigner's usual name for
    // a complex), in reading order (rows from the top, each from the left); a member complex with no name gives its own
    // members' names. Offered with Repack complex (core.js) on every map that draws complexes with their members, in Layout
    // and Full editing alike; greyed only when the complex already has that name; members' names as drawn
    function membersName(c) {
      var ms = [], rows = [], mid = function (k, d) { var b = boxOf(k); return b[d] + b[d + 2] / 2; };
      nodes2.forEach(function (n, k) { if (n.up === c) ms.push(k); });
      ms.sort(function (a, b) { return mid(a, 1) - mid(b, 1); }).forEach(function (k) {   // rows from the top: a member joins the row whose first member's middle is within half its height
        var r = rows[rows.length - 1];
        if (r && mid(k, 1) - mid(r[0], 1) <= boxOf(r[0])[3] / 2) r.push(k); else rows.push([k]);
      });
      return [].concat.apply([], rows.map(function (r) { return r.sort(function (a, b) { return mid(a, 0) - mid(b, 0); }); }))
        .map(function (k) { return shownName(k) || (nodes2[k].shape.kind === 'Complex' ? membersName(k) : ''); }).filter(function (s) { return s; }).join(':');
    }
    function __run31() {   // run at start, in order (__start)
    window.m2EditNameHere = function (member) {
      var c = complexHere(member);
      if (c == null || shared.afSbgn || afKind()) return null;   // not in an Activity Flow view, where members are not drawn
      var v = membersName(c), id = nodes2[c].id, go = function () { setName(id, v); };
      go.same = v === nameNow(c) || !shared.F.nameable(id);   // greyed only when already so named (or the file cannot take a name), so the item stays where it is found
      return go;
    };
    // a double click on a named entity, or on one of its state variables or units of information, opens its text; on a
    // complex or a compartment anywhere off what it holds (a double click has no other use), the field at its drawn name.
    // Without the palette (GraphML maps, Layout editing) groups only: their names, as Name by members, on every map
    V.view.addEventListener('dblclick', function (e) {
      if (!editing(e) || cdPal()) return;   // a CellDesigner map in Full editing: cdcreate.js
      if (tool || Date.now() - placedAt < 600) { e.stopImmediatePropagation(); return; }   // the clicks of a placing: no box
      var P = at(e), q = palOn() ? svAt(P) : null;
      if (q) { e.stopImmediatePropagation(); typeIn(nodes2[q[0]].id, q[1]); return; }
      var i = labelAt(P);
      if (i >= 0) { e.stopImmediatePropagation(); typeIn(nodes2[i].id, null); }
    }, true);
    // Edit label on the right-click menu: what a double click at the same point names, typed in place (cdcreate.js
    // m2EditLabelCd on a CellDesigner map in Full editing); null over a process, a gate, a line or empty space
    window.m2EditLabel = function () {
      if (!on || V.current !== map || !rclick || cdPal() || tool || (palOn() && svAt(rclick))) return null;   // a state variable or unit: its own menu
      var i = labelAt(rclick);
      if (i < 0 || selMany(i)) return null;   // one label typed at a time: not offered with several selected
      var id = nodes2[i].id;
      return function () { typeIn(id, null); };
    };
    window.addEventListener('keydown', function (e) {   // Return or F2 (keyName): the node selected alone named in place
      if (cdPal()) return;   // cdcreate.js
      var i = keyName(e);
      if (i < 0 || !labelOk(nodes2[i])) return;
      e.preventDefault(); e.stopImmediatePropagation(); typeIn(nodes2[i].id, null);
    }, true);
    }
    // the node a double click at P names, or -1: a complex or a compartment anywhere off what it holds; with the
    // palette (Full editing) every other node a name can be typed on, never a GraphML group's own box
    function labelAt(P) { return nameAt(P, labelOk); }
    function labelOk(n) {   // a node a name can be typed on here (labelAt, Return and F2)
      var grp = n.el.getAttribute('yfiles.foldertype') === 'group';
      return (n.comp || n.shape.kind === 'Complex' && !shared.afSbgn && !afKind() || palOn() && !grp) && shared.F.nameable(n.id);   // the file can take the name (setName)
    }
    // Return or F2 with one node selected alone, the map in hand: its name typed in place, as a double click on it (yEd's F2;
    // cdcreate.js on a CellDesigner map in Full editing); a key typed in a field, the list or a menu is theirs
    function keyName(e) {
      if ((e.key !== 'Enter' && e.key !== 'F2') || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.isComposing || e.defaultPrevented) return -1;
      if (!on || V.current !== map || tool || link || ddOpen || shared.typing || V.typing() || shared.svSel) return -1;
      var a = document.activeElement;
      if (a && a !== document.body && a !== V.view && !V.view.contains(a)) return -1;
      if (shared.selN.length !== 1 || shared.selE.length || shared.selP.length) return -1;
      return shared.selN[0];
    }
    // what a double click at P names, by the selection's own hit (core.js): a node that is no holder names itself or, when it
    // cannot be named here (a member in Layout editing, a process, a gate), nothing; a line or a bend point nothing; else a
    // group's drawn name under P, else the holder round P (a complex or a compartment off what it holds); -1 for none
    function nameAt(P, test) {
      var h = hit(P) || {};
      if (h.e != null || h.p != null) return -1;   // a line or a bend point, also over a compartment: nothing named
      var n = h.n != null ? nodes2[h.n] : null, holder = !!n && (n.kids.length > 0 || !!n.comp) && !(shared.afSbgn && n.shape.kind === 'Complex');
      if (n && !holder) return test(n, h.n) ? h.n : -1;
      var g = nameHit(P, test);
      if (g >= 0) return g;
      return n && test(n, h.n) ? h.n : -1;
    }
    function svAt(P) {   // the state variable or unit of information under P: [node, j] (it may stand out of its node)
      var own = shared.F.sv;   // the format's own (CellDesigner's, its palette on): else not drawn in the SBGN AF view; an activity's unit text is set from its right-click menu, never clicked, moved or typed
      if (own ? !own.on() : shared.afSbgn || afKind()) return null;
      var res = own ? null : svIcons(), found = null, pad = 3 / V.z, acts = hybridActs();   // a hybrid map's activities keep their units as on an AF map (sbcreate.js)
      nodes2.forEach(function (n, k) {
        if (own ? own.far(P, k) : n.shape.kind !== 'Macromolecule' && n.shape.kind !== 'NucleicAcidFeature' && n.shape.kind !== 'Complex' || (acts && acts[n.id] != null)) return;   // the format's own: too far from its box
        svList(k, res).forEach(function (q, j) { if (Math.abs(P[0] - q[1][0]) <= q[2][0] / 2 + pad && Math.abs(P[1] - q[1][1]) <= q[2][1] / 2 + pad) found = [k, j]; });
      });
      return found;
    }
    // an Activity Flow activity's unit in the SBGN AF view, with text or none (drawn there by sbgn_edit actUnitBoxes' box,
    // a textless one not an icon of the editor's GraphML): a click selects it alone (svSel.af), never dragged, moved by
    // the keys or typed (its text is set from the activity's right-click menu); Properties shows its size and look
    // (sbcreate.js sbIconOf), Delete takes it off as Remove unit of information
    var afBoxes;
    function afUnitList() {
      if (!palOn() || !shared.afSbgn || !sbJs.actUnitBoxes) return {};
      if (!afBoxes || afBoxes[0] !== shared.text) { var B = {}; try { B = sbJs.actUnitBoxes(shared.text, sbO()); } catch (e) { failed("create.js afUnitList", e); } afBoxes = [shared.text, B]; }
      return afBoxes[1];
    }
    function afEntry(i) {   // node i's unit as an svList entry ([text, centre, size, kind, index among its kind, true]), null for none
      var B = i >= 0 && nodes2[i] ? afUnitList()[nodes2[i].id] : null;
      return B ? [B[5] ? B[4] || '' : '', [B[0] + B[2] / 2, B[1] + B[3] / 2], [B[2], B[3]], UI, 0, true] : null;
    }
    function afUnitAt(P) {   // the unit under P: [node, 0, true], else null
      var L = afUnitList(), pad = 3 / V.z, found = null;
      nodes2.forEach(function (n, k) {
        var B = L[n.id];
        if (B && P[0] >= B[0] - pad && P[0] <= B[0] + B[2] + pad && P[1] >= B[1] - pad && P[1] <= B[1] + B[3] + pad) found = [k, 0, true];
      });
      return found;
    }
    function svPick(i, j, af) { return af ? { id: nodes2[i].id, j: j, af: true } : { id: nodes2[i].id, j: j }; }   // the selection of node i's j-th icon (af: an Activity Flow unit, afEntry)
    function svQ(i) { var s = shared.svSel; return !s ? null : s.af ? afEntry(i) : svList(i)[s.j]; }   // the svList entry of the one selected, on node i

    // a state variable selected: a click selects it, a drag moves it along its node's border, snapping
    // to the nearest of its places (PLACES) only, its own drawing following; the arrow keys move it by single units; a click on it selected opens its text; Delete or the right-click menu
    // deletes it
    var svDrag, svKey;
    function __run32() {   // run at start, in order (__start)
    svDrag = null, svKey = null;
    }   // svSel: { id, j }; svKey: a move by the arrow keys under way
    function svOn() { return palOn() || cdPal(); }   // state variables edited: SBGN-ML maps (Full) and CellDesigner maps (cdcreate.js)
    function svBox(i) { return shared.F.sv ? shared.F.sv.box(i) : boxOf(i); }   // the box its state variables sit round (the format's own: a CellDesigner multimer's front copy)
    function svFixed(i, j) { if (shared.svSel && shared.svSel.af) return true;   // an Activity Flow unit: placed by the writer
      return !!(shared.F.sv && shared.F.sv.unitStays) && svList(i)[j][3] === UI; }   // a unit of information that stays at the top (CellDesigner's: its angle's convention not known)
    function svNode() { if (!shared.svSel) return -1; var i = nodes2.findIndex(function (n) { return n.id === shared.svSel.id; }); return i >= 0 && svQ(i) ? i : -1; }
    function svMarks(over) {   // four black squares at the corners of the state variable selected (paint, core.js)
      if (shared.typing) shared.typing.place();   // the text field follows a zoom or a pan
      cardMarks(over);   // a cardinality selected
      var i = svNode();
      if (i < 0 || !svOn()) { shared.svSel = null; return; }
      var q = svQ(i), c = svDrag && svDrag.to ? svDrag.to : svKey ? svKey.to : q[1], hs = Math.max(2, HANDLE * V.z);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (d) {
        over.push('<rect class="m2-ed-handle" x="' + f1(sx(c[0] + d[0] * q[2][0] / 2) - hs / 2) + '" y="' + f1(sy(c[1] + d[1] * q[2][1] / 2) - hs / 2) + '" width="' + f1(hs) + '" height="' + f1(hs) + '"/>');
      });
    }
    // a press on a state variable (called by the core's press before nodes, the state variable being on
    // top): a click on it selects it, also over its macromolecule, selected or not; true when it takes the press
    function svDown(e, P, h) {
      if (cdNameDown(e, P, h)) return true;   // a CellDesigner compartment's name dragged by itself (cdcreate.js)
      if (sbNameDown(e, P, h)) return true;   // an SBGN-ML compartment's name dragged by itself (sbcreate.js)
      if (cardDown(e, P)) return true;   // a cardinality, over its line and what lies under it
      var q = svOn() && !tool ? svAt(P) || afUnitAt(P) : null;
      if (!q || e.shiftKey || (h && h.p != null)) { if (shared.svSel) { shared.svSel = null; paint(); } return false; }   // Shift or a bend point there: the core's
      V.view.focus({ preventScroll: true });
      var again = !!shared.svSel && shared.svSel.id === nodes2[q[0]].id && shared.svSel.j === q[1] && !shared.svSel.af === !q[2];
      if (!again) { svDrag = { pick: q, x: e.clientX, y: e.clientY }; return true; }   // not selected: a drag goes on to move the map, a click selects it on release
      e.stopImmediatePropagation();
      shared.selN = []; shared.selP = []; shared.selE = []; shared.part = null;
      shared.svSel = svPick(q[0], q[1], q[2]);
      svDrag = { i: q[0], again: again, x: e.clientX, y: e.clientY, to: null, r: null, fixed: svFixed(q[0], q[1]) };
      paint();
      return true;
    }
    function textsOf(i, j, res) {   // the drawn text of node i's name (j null) or of its j-th icon; res: svIcons(), read once by a caller going through many nodes
      var g = gN && gN[nodes2[i].id];
      if (!g) return [];
      var svs = svList(i, res), r = V.view.getBoundingClientRect(), k = V.pz();
      var rect = function (q) { var L = r.left + sx(q[1][0] - q[2][0] / 2) * k, T = r.top + sy(q[1][1] - q[2][1] / 2) * k; return [L - 1.5, T - 1.5, L + q[2][0] * V.z * k + 1.5, T + q[2][1] * V.z * k + 1.5]; };
      var inside = function (b, R) { var cx = b.left + b.width / 2, cy = b.top + b.height / 2; return cx >= R[0] && cx <= R[2] && cy >= R[1] && cy <= R[3]; };
      return Array.prototype.filter.call(g.querySelectorAll('text:not(.m2-af-ut)'), function (t) {   // not an activity's unit text of the SBGN AF view
        if (t.closest('[data-n]') !== g) return false;   // a member's own drawing, if nested, is not this node's text
        if (!t.getClientRects().length) return false;   // not drawn
        var b = t.getBoundingClientRect();
        return j == null ? !svs.some(function (q) { return inside(b, rect(q)); }) : inside(b, rect(svs[j]));
      });
    }
    function shapesOf(i, j) {   // the drawn outline and fill of node i's j-th icon (its text: textsOf)
      var g = gN && gN[nodes2[i].id], q = g && svList(i)[j];
      if (!q) return [];
      var r = V.view.getBoundingClientRect(), k = V.pz(), L = r.left + sx(q[1][0] - q[2][0] / 2) * k, T = r.top + sy(q[1][1] - q[2][1] / 2) * k, W = q[2][0] * V.z * k, H = q[2][1] * V.z * k;
      return Array.prototype.filter.call(g.querySelectorAll('path, rect, ellipse, circle, polygon'), function (el) {
        if (el.closest('[data-n]') !== g) return false;
        var b = el.getBoundingClientRect();
        return Math.abs(b.left - L) < 3 && Math.abs(b.top - T) < 3 && Math.abs(b.width - W) < 4 && Math.abs(b.height - H) < 4;
      });
    }
    function nameBox(i, res) {   // the drawn name of node i as a box in the map's units [x, y, w, h], null when none is drawn (texts not in its name, a CellDesigner state or count, left out)
      var nm = nameNow(i), ts = textsOf(i, null, res).filter(function (t) { var x = t.textContent.trim(); return x && nm.indexOf(x) >= 0; });
      if (!ts.length) return null;
      var r = V.view.getBoundingClientRect(), k = V.pz(), L = Infinity, T = Infinity, R = -Infinity, B = -Infinity;
      ts.forEach(function (t) { var q = t.getBoundingClientRect(); L = Math.min(L, q.left); T = Math.min(T, q.top); R = Math.max(R, q.right); B = Math.max(B, q.bottom); });
      var X = function (c) { return ((c - r.left) / k - V.tx) / V.z + x0; }, Y2 = function (c) { return ((c - r.top) / k - V.ty) / V.z + y0; };
      return [X(L), Y2(T), X(R) - X(L), Y2(B) - Y2(T)];
    }
    function nameHit(P, test) {   // the innermost group (a complex, a compartment) whose drawn name lies under P and passes test: its name is edited where it is drawn
      var best = -1, area = Infinity, pad = 3 / V.z, res = null;
      nodes2.forEach(function (n, k) {
        var b = boxOf(k);
        if (n.el.getAttribute('yfiles.foldertype') !== 'group' || b[2] * b[3] >= area || P[0] < b[0] - 20 || P[1] < b[1] - 20 || P[0] > b[0] + b[2] + 20 || P[1] > b[1] + b[3] + 20 || !test(n, k)) return;   // a name drawn in or just by its group
        var nb = nameBox(k, res = res || svIcons());
        if (nb && P[0] >= nb[0] - pad && P[0] <= nb[0] + nb[2] + pad && P[1] >= nb[1] - pad && P[1] <= nb[1] + nb[3] + pad) { area = b[2] * b[3]; best = k; }
      });
      return best;
    }
    function svParts(i, q) {   // the drawn parts of a state variable (its box, outline, text) in its node's group of the editor's drawing
      var g = gN && gN[nodes2[i].id];
      if (!g) return [];
      var first = g.firstElementChild && g.firstElementChild.localName === 'a' ? g.firstElementChild : g, r = V.view.getBoundingClientRect(), k = V.pz();
      var L = r.left + sx(q[1][0] - q[2][0] / 2) * k - 1.5, T = r.top + sy(q[1][1] - q[2][1] / 2) * k - 1.5, R = L + q[2][0] * V.z * k + 3, B = T + q[2][1] * V.z * k + 3;
      return Array.prototype.filter.call(first.children, function (el) {
        var b = el.getBoundingClientRect(), cx = b.left + b.width / 2, cy = b.top + b.height / 2;
        return b.width + b.height > 0 && cx >= L && cx <= R && cy >= T && cy <= B && b.left >= L - 2 && b.right <= R + 2 && b.top >= T - 2 && b.bottom <= B + 2;
      });
    }
    function __run33() {   // run at start, in order (__start)
    window.addEventListener('pointermove', function (e) {
      if (svDrag && svDrag.pick) { if (!e.buttons || Math.hypot(e.clientX - svDrag.x, e.clientY - svDrag.y) >= 5) svDrag = null; return; }   // the map moved: no click
      if (!svDrag || !shared.svSel) return;
      if (!e.buttons) { svUp(); return; }   // released outside the window: no sticky hand
      if (!svDrag.to && Math.hypot(e.clientX - svDrag.x, e.clientY - svDrag.y) < 4) return;
      if (svDrag.fixed) { svDrag.moved = true; return; }   // a drag on it is no click
      var i = svDrag.i, b = svBox(i), r = border(i, at(e)), q = svList(i)[shared.svSel.j];
      if (!svDrag.parts) svDrag.parts = svParts(i, q);   // the state variable itself moves, as other items on the map, no copy
      svDrag.r = r; svDrag.to = [b[0] + (0.5 + r[0]) * b[2], b[1] + (0.5 + r[1]) * b[3]];
      var dx = svDrag.to[0] - q[1][0], dy = svDrag.to[1] - q[1][1];
      svDrag.parts.forEach(function (el) { if (dx || dy) el.setAttribute('transform', 'translate(' + f1(dx) + ' ' + f1(dy) + ')'); else el.removeAttribute('transform'); });
      paint();
    }, true);
    window.addEventListener('pointerup', svUp, true);
    document.addEventListener('keydown', function (e) {   // Esc while a state variable or a palette sign is dragged: put back, nothing written or made
      if (e.key !== 'Escape') return;
      if (svDrag && svDrag.parts) { svDrag.parts.forEach(function (el) { el.removeAttribute('transform'); }); svDrag = null; }
      else if (palDrag && palDrag.moved) { if (palDrag.img) palDrag.img.remove(); palDrag = null; }
      else return;
      e.preventDefault(); e.stopImmediatePropagation(); paint();
    }, true);
    }   // capture: the core's own handlers may stop the release on the map
    function svUp(e) {
      var d = svDrag; svDrag = null;
      if (!d) return;
      if (d.pick) {   // a click on one not selected: selected now, the viewer's release (a pick) not run
        if (e && e.stopImmediatePropagation) e.stopImmediatePropagation();
        shared.selN = []; shared.selP = []; shared.selE = []; shared.part = null; shared.svSel = svPick(d.pick[0], d.pick[1], d.pick[2]); paint(); return;
      }
      if (d.r && shared.svSel) svMove(d.i, shared.svSel.j, d.r);
      else if (d.again && !d.moved && shared.svSel && !shared.svSel.af) (shared.F.sv ? shared.F.sv.open : typeIn)(shared.svSel.id, shared.svSel.j);   // a click on it selected: its text, or the format's own (a CellDesigner map's window)
    }
    function svMove(i, j, r) {   // the state variable j of node i written at the place r (the format's own: CellDesigner's angle in its file)
      if (shared.F.sv) { shared.F.sv.move(i, j, r); return; }
      var q = svList(i)[j], share = q[3] === SV ? svShareMove(i, q, svR(i, q), r) : null;   // the copies too
      if (!commit((q[3] === UI ? sbJs.unitMove : sbJs.stateMove)(shared.text, nodes2[i].id, q[4], r[0], r[1]), { name: 'state variable moved', ids: [nodes2[i].id], then: share })) { render(); paint(); }
    }
    function svDelete() {
      var i = svNode();
      if (i < 0) return false;
      if (shared.F.sv) { var j = shared.svSel.j; shared.svSel = null; return shared.F.sv.del(i, j); }   // the format's own (CellDesigner: removed from its file)
      return svDeleteSb(i);   // an SBGN-ML map's (sbcreate.js)
    }
    // a cardinality (a consumption's or production's number; SBGN-ML maps): a click selects it with its line (Properties
    // shows the line's rows, Cardinality last), a press on it selected drags it along its line, to the side the pointer is
    // on, never past its ends (half its box short of them); with Snap a stop every Grid size from the entity's end and at
    // the middle; the arrow keys move it along its line (an arrow nearer across it: to that side), Snap's step or 1, Shift
    // 10; Delete takes it out; Esc during a drag puts it back; a click on it selected puts the cursor in Cardinality. Its
    // place is kept as sbgn_edit's pos (the GraphML label's ratio and side, the SBGN-ML glyph's bbox), drawn again where
    // its line runs after a move (sbgn.js sbPlace). A CellDesigner map's: cdcreate.js cdCardDown
    var cardSel, cardDrag, cardKey;
    function __run34() {   // run at start, in order (__start)
    cardSel = null, cardDrag = null, cardKey = null;
    }
    function cardK(id) { return edges2.findIndex(function (q) { return q.id === id; }); }
    function cardOn() { if (!cardSel) return null; var k = cardK(cardSel.id), c = cardAll()[cardSel.id]; if (k < 0 || !c || shared.selE.length !== 1 || shared.selE[0] !== k || shared.selN.length || shared.selP.length) { cardSel = null; return null; } return c; }
    function cardLen(line) { return sbJs.countLens(line).reduce(function (t, v) { return t + v; }, 0); }
    function cardClamp(c, r) {   // r kept half the box's length (and 1) off the line's ends, to 4 decimals
      var tot = cardLen(c.line), m = tot ? (2.5 * c.text.length + 4) / tot : 0.5;
      r = m >= 0.5 ? 0.5 : Math.max(m, Math.min(1 - m, r));
      return Math.round(r * 10000) / 10000;
    }
    function cardDir(c, r) {   // the line's way (entity to process) at r
      var L = c.line, lens = sbJs.countLens(L), d = r * cardLen(L);
      for (var i = 0; i < lens.length; i++) { if ((d <= lens[i] || i === lens.length - 1) && lens[i]) return [(L[i + 1][0] - L[i][0]) / lens[i], (L[i + 1][1] - L[i][1]) / lens[i]]; d -= lens[i]; }
      return [1, 0];
    }
    function cardSide(c) {   // the side it is drawn on now: 1 left of the line's way, -1 right
      if (c.pos) return c.pos.s;
      var b = c.box, q = sbJs.countAlong(c.line, [b[0] + b[2] / 2, b[1] + b[3] / 2]);
      return q ? q[1] : 1;
    }
    function cardParts(c) {   // its drawn box and number in the editor's drawing, hidden while it moves
      var gs = gE && gE[cardSel.id];
      if (!gs) return [];
      var r = V.view.getBoundingClientRect(), k = V.pz(), b = c.box, L = r.left + sx(b[0]) * k - 2, T = r.top + sy(b[1]) * k - 2, R = r.left + sx(b[0] + b[2]) * k + 2, B = r.top + sy(b[1] + b[3]) * k + 2, out = [];
      gs.forEach(function (g) { Array.prototype.forEach.call(g.querySelectorAll('rect, text'), function (el) {
        var q = el.getBoundingClientRect();
        if (q.width + q.height > 0 && q.left >= L && q.right <= R && q.top >= T && q.bottom <= B) out.push(el);
      }); });
      return out;
    }
    function cardShow(parts, on) { parts.forEach(function (el) { el.style.visibility = on ? '' : 'hidden'; }); }
    function cardMarks(over) {   // the box where it is or goes, with four black squares at its corners (paint, through svMarks)
      var c = cardOn();
      if (!c) return;
      var to = cardDrag && cardDrag.to || cardKey && cardKey.to, b = to ? sbJs.countOn(c.line, c.text, to) : c.box, hs = Math.max(2, HANDLE * V.z);
      if (to) over.push('<rect x="' + f1(sx(b[0])) + '" y="' + f1(sy(b[1])) + '" width="' + f1(b[2] * V.z) + '" height="' + f1(b[3] * V.z) + '" fill="#fff" stroke="#9aa0a6" stroke-width="' + f1(0.8 * V.z) + '"/>' +
        '<text x="' + f1(sx(b[0] + b[2] / 2)) + '" y="' + f1(sy(b[1] + b[3] / 2 + 3.2)) + '" font-family="Arial, Helvetica, sans-serif" font-size="' + f1(9 * V.z) + '" fill="#9aa0a6" text-anchor="middle">' + c.text.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</text>');
      [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(function (d) {
        over.push('<rect class="m2-ed-handle" x="' + f1(sx(b[0] + d[0] * b[2]) - hs / 2) + '" y="' + f1(sy(b[1] + d[1] * b[3]) - hs / 2) + '" width="' + f1(hs) + '" height="' + f1(hs) + '"/>');
      });
    }
    function cardPress(P) { return !!cardOn() && cardAt(P) === cardSel.id; }   // a press on the selected cardinality's box (core.js: before its line's end squares)
    function cardDown(e, P) {   // a press on a cardinality (svDown, before state variables): true when it takes the press
      if (tool || e.shiftKey) return false;
      if (shared.F.cardDown) return shared.F.cardDown(e);   // a format's own (CellDesigner: none in its file, cdcreate.js cdCardDown)
      var id = cardAt(P), k = id == null ? -1 : cardK(id);
      if (k < 0) return false;
      V.view.focus({ preventScroll: true });
      if (!(cardOn() && cardSel.id === id)) { cardDrag = { pick: k, id: id, x: e.clientX, y: e.clientY }; return true; }   // not selected: a click selects it on release, a drag moves the map
      e.stopImmediatePropagation(); e.preventDefault();
      cardDrag = { id: id, x: e.clientX, y: e.clientY, to: null, c: cardAll()[id] };
      return true;
    }
    function cardTo(c, r, s, free) {   // r on Snap's stops (every Grid size from the entity's end, and the middle) unless free
      if (gridSet.snap && !free) {
        var tot = cardLen(c.line), st = gridSet.step / (tot || 1), g = Math.round(r / st) * st;
        r = Math.abs(r - 0.5) < Math.abs(r - g) ? 0.5 : g;
      }
      return { r: cardClamp(c, r), s: s };
    }
    function __run35() {   // run at start, in order (__start)
    window.addEventListener('pointermove', function (e) {
      var d = cardDrag;
      if (!d) return;
      var far = Math.hypot(e.clientX - d.x, e.clientY - d.y);
      if (d.pick != null) { if (!e.buttons || far >= 5) cardDrag = null; return; }   // the map moved: no click
      if (!e.buttons) { cardUp(); return; }
      if (!d.to && far < 4) return;
      var q = sbJs.countAlong(d.c.line, at(e));
      if (!q) return;
      if (!d.parts) { d.parts = cardParts(d.c); cardShow(d.parts, false); }
      d.to = cardTo(d.c, q[0], q[1], e.altKey || e.ctrlKey);
      paint();
    }, true);
    window.addEventListener('pointerup', cardUp, true);
    }
    function cardUp(e) {
      var d = cardDrag; cardDrag = null;
      if (!d) return;
      if (d.pick != null) {   // a click: selected, with its line
        if (e && e.stopImmediatePropagation) e.stopImmediatePropagation();
        shared.selN = []; shared.selP = []; shared.selE = [d.pick]; shared.part = null; shared.svSel = null; cardSel = { id: d.id }; paint(); return;
      }
      if (d.to && cardSel) { cardMove(d.id, d.to); return; }
      if (d.parts) cardShow(d.parts, true);
      var f = !d.to && cardOn() && document.getElementById('m2-ed-card');   // a click on it selected: its number typed in Properties
      if (f && !f.closest('[hidden]')) { f.focus(); f.select(); }
      paint();
    }
    function cardMove(id, pos) {
      var t2 = sbJs.countMove(shared.text, id, pos);
      if (!commit(t2, { name: 'cardinality moved', ids: [id] })) { render(); paint(); }
    }
    function __run36() {   // run at start, in order (__start)
    window.addEventListener('keydown', function (e) {
      if (!cardSel || /input|textarea|select/i.test(document.activeElement.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape' && cardDrag && cardDrag.to) { if (cardDrag.parts) cardShow(cardDrag.parts, true); cardDrag = null; e.preventDefault(); e.stopImmediatePropagation(); paint(); return; }
      var c = cardOn();
      if (!c) return;
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault(); e.stopImmediatePropagation();
        var cid = cardSel.id, t2 = sbJs.recount(shared.text, cid, ''); cardSel = null;
        commit(t2, { name: 'cardinality taken off', ids: [cid] });
        return;
      }
      var d = KEYS[e.key];
      if (!d) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (!cardKey) cardKey = { id: cardSel.id, at: c.pos ? c.pos.r : 0.5, s: cardSide(c), parts: cardParts(c) };
      cardShow(cardKey.parts, false);
      var u = cardDir(c, cardKey.at), a = d[0] * u[0] + d[1] * u[1], n = d[0] * -u[1] + d[1] * u[0], tot = cardLen(c.line) || 1;
      if (Math.abs(a) >= Math.abs(n)) cardKey.at = cardClamp(c, cardKey.at + Math.sign(a) * (e.shiftKey ? 10 : 1) * (gridSet.snap ? gridSet.step : 1) / tot);
      else cardKey.s = n > 0 ? 1 : -1;   // nearer across the line: to that side
      cardKey.to = { r: cardKey.at, s: cardKey.s };
      paint();
    }, true);
    window.addEventListener('keyup', function (e) {
      if (!KEYS[e.key] || !cardKey) return;
      var k = cardKey; cardKey = null;
      if (k.to && cardSel && cardSel.id === k.id) cardMove(k.id, k.to); else { cardShow(k.parts, true); paint(); }
    }, true);
    }
    function nodesDelete(list, arcs) {   // the glyphs the palette makes, a complex with its members, an empty compartment too, deleted with every line at them,
      // and the lines selected with them (one undo step, as cdDelete on a CellDesigner map)
      list = list.concat(nodes2.map(function (n, k) { return n.sub != null && list.indexOf(n.sub) >= 0 && list.indexOf(k) < 0 ? k : -1; }).filter(function (k) { return k >= 0; }));   // a submap's terminals go with it (as Newt)
      var ids = list.filter(function (i) { return isMade(nodes2[i]) || emptyComp(nodes2[i]) || nodes2[i].shape.kind === 'Complex'; }).map(function (i) { return nodes2[i].id; });   // a complex with its members (sbgn_edit.remove)
      var eids = (arcs || []).map(function (k) { return edges2[k] && edges2[k].id; }).filter(Boolean);
      if (!ids.length && !eids.length) return false;
      var t2 = ids.length ? sbJs.remove(shared.text, ids) : shared.text;
      if (eids.length) t2 = sbJs.arcRemove(t2, eids);
      return commit(unmarked(shared.text, t2), { name: 'deleted', ids: ids.concat(eids), sel: [] });
    }
    // a map whose edited text is its file (F.textClip: GraphML) deletes in Full editing as an SBGN-ML map does: what
    // nodesDelete and arcsDelete take, by the Delete key and the right-click menu
    function textDel() { return on && V.current === map && full() && !!shared.F && !!shared.F.textClip && !!sbJs; }
    function delOn() { return palOn() || textDel(); }
    // sbgn_edit's deleted mark (a comment of ids at the file's end, for an SBGN-ML map's write()) kept out of a text that
    // is the file itself, which comes back with nothing added; the file's own ending kept
    // The ids it held are kept beside the text (textGone, by map), so a paste later in the same visit never takes the id of
    // a node deleted here: the three-way join would read the new node as the old one changed
    var textGone;   // set at start (__run63)
    function unmarked(t0, t) {
      if (!textDel() || t === t0 || sbJs.gone(t0).length || !sbJs.gone(t).length) return t;
      var k = V.current && V.current.id;
      if (k) textGone[k] = (textGone[k] || []).concat(sbJs.gone(t));
      return t.replace(/\s*<!-- deleted: [^>]*? -->\s*$/, t0.match(/\s*$/)[0]);
    }
    // the arrow keys move the state variable selected round its node's border by 1 unit, with Shift by 10, along
    // the border, free of the places. The key's direction along the
    // side: on the bottom Right and Down go right, Left and Up go left; a key across the side goes clockwise inward,
    // anticlockwise outward. A key held keeps its first direction round the corners.
    // Drawn live, written once on the key's release (one undo step)
    var KEYS;
    function __run37() {   // run at start, in order (__start)
    KEYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    }
    function perim(b) { return 2 * (b[2] + b[3]); }
    function toT(b, r) {   // a place [rx, ry] on the border as its distance clockwise from the top left corner
      var w = b[2], h = b[3], dt = Math.abs(r[1] + 0.5) * h, dr = Math.abs(r[0] - 0.5) * w, db = Math.abs(r[1] - 0.5) * h, dl = Math.abs(r[0] + 0.5) * w, m = Math.min(dt, dr, db, dl);
      if (m === dt) return (r[0] + 0.5) * w;
      if (m === dr) return w + (r[1] + 0.5) * h;
      if (m === db) return w + h + (0.5 - r[0]) * w;
      return 2 * w + h + (0.5 - r[1]) * h;
    }
    function fromT(b, t) {
      var w = b[2], h = b[3], P = perim(b); t = ((t % P) + P) % P;
      if (t < w) return [t / w - 0.5, -0.5];
      if (t < w + h) return [0.5, (t - w) / h - 0.5];
      if (t < 2 * w + h) return [0.5 - (t - w - h) / w, 0.5];
      return [-0.5, 0.5 - (t - 2 * w - h) / h];
    }
    function keyDir(b, t, d) {   // +1 clockwise, -1 anticlockwise; as the arrow points wherever it can (on a side, Down is down)
      var w = b[2], h = b[3], P = perim(b), sideOf = function (u) { u = ((u % P) + P) % P; return u < w ? 0 : u < w + h ? 1 : u < 2 * w + h ? 2 : 3; };
      var TAN = [[1, 0], [0, 1], [-1, 0], [0, -1]], OUT = [[0, -1], [1, 0], [0, 1], [-1, 0]];
      var sides = [sideOf(t), sideOf(t - 0.5), sideOf(t + 0.5)];   // at a corner both its sides: the one the arrow runs along
      for (var k = 0; k < sides.length; k++) { var a = d[0] * TAN[sides[k]][0] + d[1] * TAN[sides[k]][1]; if (a) return Math.sign(a); }
      return d[0] * OUT[sides[0]][0] + d[1] * OUT[sides[0]][1] > 0 ? -1 : 1;   // across the side: clockwise inward, anticlockwise outward
    }
    function __run38() {   // run at start, in order (__start)
    document.addEventListener('keydown', function (e) {
      var d = KEYS[e.key];
      if (!d || !shared.svSel || !svOn() || e.ctrlKey || e.metaKey || e.altKey || /input|textarea|select/i.test(document.activeElement.tagName)) return;
      var i = svNode();
      if (i < 0 || svFixed(i, shared.svSel.j)) return;
      e.preventDefault(); e.stopImmediatePropagation();
      var b = svBox(i), q = svList(i)[shared.svSel.j];
      if (!svKey) svKey = { i: i, t: toT(b, [(q[1][0] - b[0]) / b[2] - 0.5, (q[1][1] - b[1]) / b[3] - 0.5]), c0: q[1], parts: svParts(i, q) };
      if (!e.repeat || svKey.key !== e.key) { svKey.key = e.key; svKey.dir = keyDir(b, ((svKey.t % perim(b)) + perim(b)) % perim(b), d); }
      svKey.t += svKey.dir * (e.shiftKey ? 10 : 1);
      var r = fromT(b, svKey.t);
      svKey.r = [Math.round(r[0] * 10000) / 10000, Math.round(r[1] * 10000) / 10000];
      svKey.to = [b[0] + (0.5 + svKey.r[0]) * b[2], b[1] + (0.5 + svKey.r[1]) * b[3]];
      var dx = svKey.to[0] - svKey.c0[0], dy = svKey.to[1] - svKey.c0[1];
      svKey.parts.forEach(function (el) { el.setAttribute('transform', 'translate(' + f1(dx) + ' ' + f1(dy) + ')'); });
      paint();
    }, true);
    document.addEventListener('keyup', function (e) {
      if (!KEYS[e.key] || !svKey) return;
      var k = svKey; svKey = null;
      if (!k.r || !shared.svSel) return;
      svMove(k.i, shared.svSel.j, k.r);
    }, true);
    document.addEventListener('keydown', function (e) {   // Esc, undo, redo and select all leave no state variable selected
      if (shared.svSel && !V.typing() && (e.key === 'Escape' || ((e.ctrlKey || e.metaKey) && /^[zya]$/i.test(e.key)))) { shared.svSel = null; paint(); }   // not while a field or a small window has the keys (Esc in a Properties field of the icon puts its value back, the icon kept selected)
    }, true);
    document.addEventListener('keydown', function (e) {
      if ((e.key !== 'Delete' && e.key !== 'Backspace') || !(svOn() || textDel()) || /input|textarea|select/i.test(document.activeElement.tagName)) return;
      if (!delOn()) { if (svDelete()) { e.preventDefault(); e.stopImmediatePropagation(); } return; }   // the other palette's map (CellDesigner): the rest of its Delete is its own (cdcreate.js)
      if (svDelete() || ((shared.selN.length || (shared.selE.length && !shared.selP.length)) && nodesDelete(shared.selN, shared.selP.length ? [] : shared.selE))) { e.preventDefault(); e.stopImmediatePropagation(); }   // an area's bend points go with their lines, as the menu's Delete; bend points alone are core.js's
    }, true);
    window.m2EditDelete = function () {   // the right-click menu's Delete over a state variable, a unit of information, a node, a complex, an empty compartment or a line
      if (cdPal()) return cdDeleteItem();   // a CellDesigner map's (cdcreate.js)
      if (!delOn() || !rclick) return null;
      var q = palOn() ? svAt(rclick) : null;   // state variables are edited on SBGN-ML maps only
      if (q) return function () { shared.svSel = { id: nodes2[q[0]].id, j: q[1] }; svDelete(); };
      if (ownMenus.some(function (f) { return f(rclick); })) return null;   // a part's own menu there (a circle, its own line included: circles.js m2EditRing gives its Delete)
      var i = madeAt(rclick);
      if (i < 0 && !lineAt(rclick)) i = innermost(rclick, function (n) { return emptyComp(n) || n.shape.kind === 'Complex'; });   // inside a complex off its members and off any line: the complex, deleted with them
      if (i >= 0) return function () { if (shared.selN.indexOf(i) >= 0) nodesDelete(shared.selN, shared.selP.length ? [] : shared.selE); else nodesDelete([i]); };   // over the selection: all of it (as the key)
      var h = hit(rclick);   // a line: everything selected with it, or it alone
      if (!h || h.e == null || h.p != null) return null;
      return function () { if (shared.selE.indexOf(h.e) >= 0 && !shared.selP.length) nodesDelete(shared.selN, shared.selE); else arcsDelete([h.e]); };
    };
    }
    function arcsDelete(list) {   // arcs deleted, the file's own and those made (the full level, SBGN-ML and GraphML maps)
      var ids = list.map(function (k) { return edges2[k] && edges2[k].id; }).filter(Boolean);
      if (!ids.length) return false;
      return commit(unmarked(shared.text, sbJs.arcRemove(shared.text, ids)), { name: 'arcs deleted', ids: ids, sel: [] });
    }

    // copy and paste between maps of the same format (notes/copy-paste.md): one clipboard while the page lives, the
    // selection with what a move takes; the format's part cuts and pastes (PF_SB.clip: SBGN-ML maps, PF_CD.clip:
    // CellDesigner maps, TEXT_CLIP where the format's text is the file: GraphML maps; Full editing), same format only.
    // last: where the copy last landed on each map, so a further paste there goes one grid step on
    var clip, TEXT_CLIP;
    function __run63() {   // run at start, in order (__start)
    clip = null; textGone = {};
    TEXT_CLIP = { fmt: 'graphml', name: 'GraphML', out: textClipOut, put: textClipIn, why: function () { return null; } };   // Cut as Delete (nodesDelete)
    }
    function clipPart() { var f = propFmt(); return f && f.clip ? f.clip : full() && shared.F && shared.F.textClip && sbJs ? TEXT_CLIP : null; }
    // a map whose edited text is its file (F.textClip: GraphML): the copy cut from it and pasted into it by graphml_edit
    // (clipOut, clipIn: nodes and edges byte for byte, keys, pictures and namespaces carried), a top node landing in a
    // compartment moved into its group (sbgn_edit.moveInto, as a drop); one undo step
    function textClipOut(ids) {
      var c = GE.clipOut(shared.text, ids);
      if (!c) return c;
      c.said = 'GraphML';
      var cov = {}; (c.all || []).forEach(function (q) { cov[q] = 1; });
      c.circles = shared.F.circles && shared.F.circles.clip ? shared.F.circles.clip(shared.text, cov) : [];   // a whole circle copied goes as a circle (the format's circles)
      return c;
    }
    function textClipIn(c, dx, dy, refs) {
      var r, t;
      try {
        var gone = sbJs.gone(shared.text).concat(textGone[V.current && V.current.id] || []);   // ids deleted on this map stay taken (sbgn_edit's deleted mark, kept apart by unmarked), as for the palette's new ids
        r = GE.clipIn(shared.text, c, { dx: dx, dy: dy, taken: function (q) { return gone.indexOf(q) >= 0; } });
        var moves = c.glyphs.filter(function (g) { return refs[g.id] != null; }).map(function (g) { return [r.ids[g.id], refs[g.id]]; });
        t = moves.length ? sbJs.moveInto(r.text, moves) : r.text;
        if (shared.F.circles && shared.F.circles.paste) t = shared.F.circles.paste(t, c.circles, r.ids, dx, dy);
      } catch (err) { warn('Not pasted (' + (err && err.message || err) + ').'); return false; }
      return commit(t, { name: 'pasted', sel: r.tops, selE: r.arcs, ids: r.tops.concat(r.arcs) });
    }
    // a part's own element selected alone, copied as itself (core.js ownClips: a circle, circles.js); P: a right click over it
    function partClip(P) {
      for (var i = 0; i < ownClips.length; i++) { var c = ownClips[i].out(P); if (c) { c.via = ownClips[i]; c.fmt = clipPart().fmt; return c; } }
      return null;
    }
    function clipMapId() { return V.chosen ? V.chosen.id : null; }
    function clipCopy(sel) {   // sel: the nodes chosen; false when nothing could be copied
      var f = clipPart();
      if (!f) return false;
      var c = partClip() || (f.own && f.own());   // a part's own element selected alone (a circle), else an object of the format's own (a CellDesigner free text)
      if (!c) {
        if (!sel.length) return false;
        var keep = shared.selN; shared.selN = sel;
        var ids = movedIds(moving()); shared.selN = keep;
        c = ids.length ? f.out(ids) : null;
      }
      if (!c) return false;
      clip = { c: c, from: clipMapId(), last: {}, sum: {} };
      if (!shared.F.ownFrame) clip.sum[clip.from] = shifted();   // the editor's places shifted since (a map moved out of negative places at a change): the copy follows
      return true;
    }
    function clipCut(sel) {   // copied, then deleted as Delete deletes it (what Delete keeps stays): the format's own delete where it has one
      var f = clipPart();
      if (!clipCopy(sel)) return false;
      var r0 = shared.redo;   // every change made starts a new redo list (core.js remember): the same list, nothing was removed
      if (clip.c.via) clip.c.via.del(); else if (clip.c.own && f.ownDel) f.ownDel(); else if (f.del) f.del(sel); else nodesDelete(sel, shared.selP.length ? [] : shared.selE);
      clip.cut = shared.redo !== r0;   // a cut that removed nothing (a compartment with content, a node the format refuses to remove) is a copy: its paste goes one step off, as a copy's
      return true;
    }
    function clipWhy() {   // why the copy cannot go into this map (the format's own words); null when it can
      var f = clipPart();
      if (!f) return shared.F.pasteNo ? shared.F.pasteNo(clip.c) : 'Not pasted (this map takes no paste).';
      if (f.fmt !== clip.c.fmt) return 'Copy-paste works between maps of the same format.';   // across formats: not offered in this editor
      return clip.c.via ? clip.c.via.why(clip.c) : f.why(clip.c);
    }
    function clipPaste() {
      var why = clipWhy();
      if (why) { warn(why); return false; }
      var c = clip.c, b = c.box, id = clipMapId(), st = gridSet.step || 10, d;
      if (clip.last[id]) d = [clip.last[id][0] + st, clip.last[id][1] + st];   // again on this map: one grid step on
      else if (id === clip.from) d = clip.cut ? [0, 0] : [st, st];   // its own map: one grid step right and down of the original, so the copy shows; after a cut, where it was
      else {   // another map: centred in the part shown
        var r = V.view.getBoundingClientRect(), cx = (r.width / V.pz() / 2 - V.tx) / V.z + x0, cy = (r.height / V.pz() / 2 - V.ty) / V.z + y0;
        d = [cx - (b[0] + b[2] / 2), cy - (b[1] + b[3] / 2)];
        d = gridSet.snap ? [d[0] + toGrid(b[0] + d[0], st), d[1] + toGrid(b[1] + d[1], st)] : [Math.round(d[0]), Math.round(d[1])];
      }
      var s = shared.F.ownFrame ? null : shifted(), at0 = s && (clip.sum[id] || (clip.sum[id] = s)), m = s ? [d[0] + s[0] - at0[0], d[1] + s[1] - at0[1]] : d;   // d in the frame of the first paste here (of the copy on its own map), m in today's
      var refs = {}, own = {};   // a glyph copied without its compartment joins the one it lands in, as a drop; never the copy's own original
      c.all.forEach(function (q) { own[q] = 1; });
      c.glyphs.forEach(function (g) {
        if (g.ref || !g.box) return;
        var h = holder([g.box[0] + m[0], g.box[1] + m[1], g.box[2], g.box[3]], function (k) { return id === clip.from && !!own[nodes2[k].id]; }, boxOf);
        if (h != null && h >= 0) refs[g.id] = nodes2[h].id;
      });
      var before = new Set(nodes2.map(function (n) { return n.id; }));
      if (!(c.via ? c.via.put(c, m[0], m[1]) : clipPart().put(c, m[0], m[1], refs))) return false;
      // everything pasted selected, by identity: every node new on the map (a complex's members, a compartment's or a
      // group's content, a submap's terminals), never one already there that geometry would place inside a pasted one;
      // a reaction's square left out, as a move leaves it out (it goes with its lines). So the paste shows selected as it
      // was copied, and a drag or an undo after it keeps that selection
      var had = new Set(shared.selN);
      nodes2.forEach(function (n, k) { if (!before.has(n.id) && !had.has(k) && shared.F.square(n.id) == null) shared.selN.push(k); });
      paint();
      clip.last[id] = d;
      return true;
    }
    function __run64() {   // run at start, in order (__start)
    // Cmd+C, Cmd+X, Cmd+V (Ctrl on other systems) while editing, no field or text selection having the keys
    document.addEventListener('keydown', function (e) {
      var k = V.letter(e) || (e.key || '').toLowerCase();   // the letter typed, else its place on the keyboard (any layout)
      if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || !/^[cxv]$/.test(k)) return;
      var a = document.activeElement, field = a && (/textarea|select/i.test(a.tagName) || a.isContentEditable || (/input/i.test(a.tagName) && !/^(checkbox|radio|button|range)$/i.test(a.type || '')));   // a tick box keeps no keys
      if (!on || V.current !== map || !shared.text || V.typing() || field) return;
      if (k !== 'v' && window.getSelection && String(window.getSelection())) return;   // text selected on the page: the browser's copy
      if (k === 'v') { if (!clip) return; clipPaste(); }
      else if (!(k === 'c' ? clipCopy(shared.selN) : clipCut(shared.selN))) return;
      e.preventDefault(); e.stopImmediatePropagation();
    }, true);
    // the right-click menu's clipboard group (atlas-app.html build): Cut and Copy over a glyph, a process, a gate or inside a
    // compartment (the selection when it is in it, else it alone, selected first); Paste on empty space or inside a
    // compartment while the copy can go in
    window.m2EditClip = function () {
      if (!on || V.current !== map || !rclick || !clipPart()) return null;
      var key = clipKey, f = clipPart();
      if (ownMenus.some(function (o) { return o(rclick); })) return partClip(rclick) || (f.own && f.own(rclick)) ? [['Cut', function () { clipCut(shared.selN); }, key('X')], ['Copy', function () { clipCopy(shared.selN); }, key('C')]] : null;   // an object of the format's own under the pointer (a CellDesigner free text): Cut and Copy when the format copies it, of all that is selected with it
      var h = hit(rclick), i = h && h.n != null && h.p == null ? h.n : -1, out = [];   // inside a compartment: the compartment
      var sel = function () { if (shared.selN.indexOf(i) < 0) { shared.selN = [i]; shared.selE = []; shared.selP = []; shared.part = null; ownDo('clear'); paint(); } return shared.selN; };
      var n = i >= 0 && (!f.copies || f.copies(i)) ? nodes2[i] : null;   // the format's part may keep some objects out (a CellDesigner reaction's square)
      var gone = n && (f.cuts ? f.cuts(i) : isMade(n) || emptyComp(n) || n.shape.kind === 'Complex');   // Cut where Delete takes it (a compartment with content stays)
      if (n && gone) out.push(['Cut', function () { clipCut(sel()); }, key('X')]);
      if (n) out.push(['Copy', function () { clipCopy(sel()); }, key('C')]);
      if (emptyClick() && clip && !clipWhy()) out.push(['Paste', function () { clipPaste(); }, key('V')]);
      return out.length ? out : null;
    };
    }
    function clipKey(l) {   // a menu item's key: Cmd or Ctrl with the letter
      var mac = /mac|iphone|ipad|ipod/i.test((navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || navigator.userAgent);
      return '<span class="m2-cx-key">' + (mac ? '\u2318' : 'Ctrl+') + l + '</span>';
    }
    // a sign dragged from the palette onto the map: the future node at its own size and the map's zoom
    // follows the pointer inside the map window only, so over the panel it is hidden behind it and slides in as it nears
    // the map, as if already on the map behind the panel; it is put where it is dropped
    var palDrag, GHOST;
    function __run39() {   // run at start, in order (__start)
    palDrag = null;
    GHOST = { submap: 'rectangle', compartment: 'roundrectangle', process: 'rectangle', 'omitted process': 'rectangle', 'uncertain process': 'rectangle' };   // the outline a dragged sign is drawn with where yEd's kind (sbgn_edit's MAKE) is not outlineD's
    pal.addEventListener('pointerdown', function (e) {
      var b = e.target.closest('button[data-make]');
      if (b && e.button === 0 && !ARCS[b.dataset.make] && !CD_GATE[b.dataset.make]) palDrag = { kind: b.dataset.make, x: e.clientX, y: e.clientY, img: null };   // a gate is clicked, never dropped
    });
    }
    function palOver(e) { var r = V.view.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; }
    var link;
    function __run40() {   // run at start, in order (__start)
    window.addEventListener('pointermove', function (e) {
      if (!palDrag) return;
      if (!e.buttons) { if (palDrag.img) palDrag.img.remove(); palDrag = null; return; }   // released outside the window
      if (!palDrag.moved && Math.hypot(e.clientX - palDrag.x, e.clientY - palDrag.y) < 5) return;
      palDrag.moved = true;
      if (!(palOn() || cdPal())) { if (palDrag.img) palDrag.img.hidden = true; return; }
      if (!palDrag.img && cdKind(palDrag.kind)) {   // CellDesigner's shape at its size (cdcreate.js)
        var cg = cdGhost(palDrag.kind);
        palDrag.img = document.createElement('div'); palDrag.img.className = 'm2-ed-palghost';
        palDrag.img.style.cssText = 'width:' + cg.w * V.z + 'px;height:' + cg.h * V.z + 'px';
        palDrag.img.innerHTML = cg.svg;
        V.view.appendChild(palDrag.img);
      }
      if (!palDrag.img) {   // in the map window from the start, so it slides in from behind the panel as it nears the map
        var D = defOf(palDrag.kind);
        palDrag.img = document.createElement('div'); palDrag.img.className = 'm2-ed-palghost';
        palDrag.img.style.cssText = 'width:' + D.w * V.z + 'px;height:' + D.h * V.z + 'px';
        // drawn as the renderer draws the glyph (a CSS box with a 1 px border looks thin, its corners
        // round where yrender's are quadratic): its outline in map units (outlineD, core.js; radius 10, as sbgn_edit
        // writes), its border; a compartment unfilled, so the map shows through it
        var w = D.w, h = D.h, cmp = palDrag.kind === 'compartment', au = ACT_UNIT[baseKind(palDrag.kind)], act = shared.afSbgn && au != null, sh = act ? { kind: 'Macromolecule', props: { radius: '0' } } : { kind: GHOST[palDrag.kind] || sbJs.MAKE[au != null ? sbJs.unitClass(au) : baseKind(palDrag.kind)], props: { radius: '10', radiusX: '12', radiusY: '12' }, group: cmp };   // in the SBGN AF view an activity's rectangle, else its entity
        var ink = '" fill="' + (D.fill ? String(D.fill).split('>')[0] : cmp ? 'none' : '#fff') + '" stroke="' + (D.line || '#000') + '" stroke-width="' + (D.width || (cmp ? 2 : 1)) + '"/>';
        palDrag.img.innerHTML = '<svg width="100%" height="100%" viewBox="0 0 ' + w + ' ' + h + '" overflow="visible"><path d="' + outlineD(sh, 0, 0, w, h) + ink +
          (palDrag.kind === 'source and sink' ? '<path d="M0 ' + h + 'L' + w + ' 0' + ink : '') +
          (sbJs.SIGN[palDrag.kind] ? '<text x="' + w / 2 + '" y="' + h * 0.75 + '" text-anchor="middle" font-family="Dialog, Arial, sans-serif" font-size="' + h * 0.75 + '">' + sbJs.SIGN[palDrag.kind] + '</text>' : '') +
          (sbJs.GATE[palDrag.kind] ? '<text x="' + w / 2 + '" y="' + (h / 2 + 4.5) + '" text-anchor="middle" font-family="Dialog, Arial, sans-serif" font-size="12">' + sbJs.GATE[palDrag.kind] + '</text>' : '') + '</svg>';   // the sign as the renderer writes it
        V.view.appendChild(palDrag.img);
      }
      var r = V.view.getBoundingClientRect(), g = palDrag.img;
      g.hidden = false;
      g.style.left = (e.clientX - r.left) / V.pz() - g.offsetWidth / 2 + 'px'; g.style.top = (e.clientY - r.top) / V.pz() - g.offsetHeight / 2 + 'px';
    }, true);
    window.addEventListener('pointerup', function (e) {
      var d = palDrag; palDrag = null;
      if (!d || !d.moved) return;
      if (d.img) d.img.remove();
      if (!palOver(e) || !(palOn() || cdPal())) return;
      placedAt = Date.now();
      if (cdKind(d.kind)) { if (cdPal()) cdMake(at(e), d.kind); return; }
      makeEntity(at(e), d.kind);
    }, true);

    // ---------- arcs drawn by a drag from a node with an arc's sign picked ----------
    // At the full level (V.level): a drag from a node with a sign of
    // Connecting arcs picked, draws a line to where it is let go (a click still selects). The kind is guessed from the two
    // ends, no connector type needed: an entity to a
    // process a consumption, ending on its port in; a process to an entity a production, from its port out; an entity to
    // an entity a process made midway with both,
    // one undo step; anything else refused with the reason. A process's first arc sets its axis, the nearer of horizontal
    // or vertical (sbgn_edit.connect). A sign picked in the palette's Connecting arcs is used as it is, from any node,
    // selected or not; let go on empty space, nothing is made. Delete, or Delete in the right-click menu, removes an arc.
    link = null;
    }   // { from, x, y, moved, to, P, how }
    function linkEnd(P, not) {   // the innermost entity, process, gate, phenotype or submap under P (a complex, not its member: roleOf), not node `not`
      var R = 4 / V.z, best = -1, ba = Infinity, L = shared.F.line;   // a format's own lines (F.line, CellDesigner: cdcreate.js)
      nodes2.forEach(function (n, i) {
        var b = L ? boxOf(i) : landBox(i, boxOf(i)), r = L ? L.role(i) : roleOf(i) || (hybOn() && nodes2[i].shape.kind === 'Submap' ? 'sub' : null);   // a submap, with Reduced notation ticked: linkKind0 decides
        if (i === not || !r || P[0] < b[0] - R || P[0] > b[0] + b[2] + R || P[1] < b[1] - R || P[1] > b[1] + b[3] + R) return;
        if (b[2] * b[3] < ba) { ba = b[2] * b[3]; best = i; }
      });
      return best < 0 && L ? L.lineAt(P, not) : best;   // a CellDesigner reaction taken by its main line (cdcreate.js)
    }
    var downs;
    function __run41() {   // run at start, in order (__start)
    downs = new Set();   // the pointers down on the map: a second finger (a pinch) never begins a line
    window.addEventListener('pointerdown', function (e) { downs.add(e.pointerId); }, true);   // before the map's own (core.js stops the press it takes)
    ['pointerup', 'pointercancel'].forEach(function (k) { window.addEventListener(k, function (e) { downs.delete(e.pointerId); }, true); });
    }
    // A line starts only from a node with an arc's sign picked in the palette. With no sign picked, a drag on a node not
    // selected moves the map, as in the viewer, so a missed aim never starts a line.
    function linkDown(e, P, h) {   // a press on a node with an arc's sign picked: a line begun there
      if (!(palOn() || cdPal()) || e.shiftKey || downs.size > 1 || link) return false;
      var L = shared.F.line;
      if (!arcTool() && !(L && L.dragGate && L.dragGate())) return false;   // no sign picked: a drag on a node moves the map (or what is selected)
      var off = !h || (h.n == null && !h.glyph);
      // a press on a line or a bend point selects it, but for CellDesigner's Add reactant, Add product and a line's sign
      // kept in hand; on nothing or a line, a process's or gate's antennas and the space beside them start a line (landBox)
      if (off && (L ? !h || !L.onLine() : h && h.p != null)) return false;
      var i = linkEnd(P, -1);
      if (i < 0 || (off && !L && !nodes2[i].hub)) return false;
      if (L && !L.startOk(i)) return false;   // a CellDesigner gate's one line out is made with it: a drag moves the gate; Add reactant and Add product from their own ends only
      e.stopImmediatePropagation(); e.preventDefault();
      V.view.setPointerCapture(e.pointerId); V.view.focus({ preventScroll: true });
      link = { from: i, pid: e.pointerId, x: e.clientX, y: e.clientY, moved: false, to: -1, P: P, how: null, at: shared.text };
      shared.tap = { h: h, shift: false, x: e.clientX, y: e.clientY };   // no drag: a click, which selects (release, core.js)
      return true;
    }
    // what a line from node a to node b makes: { cls }, { pair }, { no: the reason }, or null over nothing. P: where it is
    // let go. With no kind picked (linkHow, a sign that does not fit the ends): an entity
    // into a process a consumption, or a modulation when it lands on a side off the antennas of a process that has them;
    // a process to an entity a production; two entities a process between them; into a gate a logic arc (from an entity,
    // or a gate into a gate), out of a gate a stimulation (to a process or a phenotype), out of an equivalence a logic
    // arc to its entity; an entity to a phenotype a modulation. A modulation guessed is the one most used on the map for
    // that kind of end (usual), on a map with none a catalysis onto a process that consumes a simple chemical (a metabolic
    // step), else a stimulation
    // An arc's sign kept in hand (a double click) draws forgivingly: the kind picked where it fits the two ends, else the
    // kind the ends give (no kind picked), silently; never a process made between two entities for a modulation picked
    // (that would say one is turned into the other); a catalysis that fits neither way a stimulation where one fits (an
    // activation: two entities in reduced notation, Activity Flow). A sign taken for one line (a click) makes that kind
    // or nothing
    function linkHow(a, b, P) {
      if (shared.F.line) return shared.F.line.how(a, b, P);   // a format's own (CellDesigner: cdcreate.js), with where its end lands
      var want = arcTool(), h = linkKind(a, b, P, want), g;
      if (h && h.no && want && tool.sticky && (g = linkKind(a, b, P, null)) && !g.no && !(g.pair && MODK[want])) return g;
      if (h && h.no && want === 'catalysis' && tool.sticky && (g = linkKind(a, b, P, 'stimulation')) && !g.no) return g;
      return h;
    }
    // ---------- the rules table (notation.js), asked by drawing (linkKind) and dragging (core.js takes) alike ----------
    // A line of class cls from node s to node t is put to the table in the notation's terms: each node's kind (ntKind), the
    // sets the palette has on (ntSets), the table's named checks answered from the map's lines (ntCheck), the line being
    // moved left out (skip). -1 for s or t: the process a line between two entities makes. A node the table has no kind for
    // (a compartment, a member of a complex) is left to the gesture's own test (core.js takes0, linkKind0). CellDesigner
    // maps ask the same table in their own part (cdcreate.js cdSays, cdMoveSays)
    function ntKind(i) {
      if (i < 0) return { kind: 'process', cls: 'process' };
      var r = roleOf(i), sub = nodes2[i].shape.kind === 'Submap' && !nodes2[i].comp;
      if (!r && !sub) return null;
      var l = nodes2[i].el.getElementsByTagNameNS(Y, 'NodeLabel')[0];   // a gate's word as drawn (a made one is not in the file yet)
      if (nodes2[i].shape.kind === 'NucleicAcidFeature') return NT.nodeKind('graphml', 'NucleicAcidFeature', ntUnits(i));   // ct:gene among its units: a gene
      return NT.nodeKind('graphml', r === 'proc' ? 'Process' : nodes2[i].shape.kind, l ? l.textContent.trim() : '');
    }
    var unitMemo;   // the map's icons, read once per map text: a drag asks for kinds on every pointer move
    function ntUnits(i) {
      if (!unitMemo || unitMemo[0] !== shared.text) unitMemo = [shared.text, svIcons()];
      return svList(i, unitMemo[1]).filter(function (q) { return q[3] === 'UnitOfInformation'; }).map(function (q) { return q[0].trim(); }).join(' ');
    }
    function ntSets() { var L = mapLang(), af = sbgnStrict() && L === 'af' || palLangNow() === 'af' && !(L === 'pd' && (sbgnStrict() || mapPdo())); return (af ? ['af'] : hybOn() ? ['pd', 'reduced'] : ['pd']).concat(noteSays('fan').refuse ? [] : ['fanout', 'keep-fanout'], sbgnStrict() ? ['strict'] : [], lineLimits()); }   // a gate's several lines out only where the limits allow them: drawing and a moved end alike
    function lineLimits() {   // the RULES sets CellDesigner compatible turns on, by its rows that name one (FEATURES rules), while each holds here
      return NT.FEATURES.filter(function (r) { return r.rules === 'cdc' && NT.says(r, 'cdc', mapLang()) === 'refuse' && limitOn('cdc', r.key); }).length ? ['cdc'] : [];
    }
    var revMemo;   // a process's reversibility, read once per map text: a drag asks it on every pointer move
    function reversibleNow(id) {
      if (!revMemo || revMemo.t !== shared.text) revMemo = { t: shared.text, r: {} };
      if (!(id in revMemo.r)) revMemo.r[id] = sbJs.reversibility(shared.text, id, { sbgn: srcEd() });
      return revMemo.r[id];
    }
    // at: the lines at each node (lineTable), so a check over the whole map reads each node's lines, never every line
    function ntCheck(cls, s, t, skip, at) {
      var plain = NT.arcHead('graphml', cls) === 'none', same = function (q) { return plain ? q.arr[1] === 'none' : NT.arcKind('graphml', q.arr[1]) === cls; };   // by kind: crows_foot_one and t_shape are both an inhibition
      var lines = function (f, x) {   // x: the one node every line f counts touches (the check's s or t); with no table, every line read
        if (!at) return edges2.filter(function (q, j) { return j !== skip && f(q); }).length;
        return (at[x] || []).filter(function (j) { return j !== skip && f(edges2[j]); }).length;
      };
      return function (c) {
        if (c === 'gateOneOut') return lines(function (q) { return q.s === s; }, s) ? 'A logic gate has one line out, and this one has it.' : null;
        if (c === 'oneInput') { var kg = ntKind(t); return lines(function (q) { return q.t === t; }, t) ? 'A ' + (kg && kg.cls === 'delay' ? 'delay' : 'NOT gate') + ' has one input, and this one has it.' : null; }
        if (c === 'already') return s >= 0 && t >= 0 && lines(function (q) { return same(q) && ((q.s === s && q.t === t) || (plain && q.s === t && q.t === s)); }, s) ? 'This ' + (cls === 'logic arc' && roleOf(t) !== 'gate' ? 'line' : cls) + ' is there already.' : null;
        if (c === 'tagRoom') { if (s < 0 || t < 0) return null; var tg = roleOf(s) === 'tag' ? s : t; return tagRoom(tg, tg === s ? t : s, skip); }
        if (c === 'reversible') { var rv = t >= 0 && reversibleNow(nodes2[t].id); return rv && rv.rev ? 'A reversible process has productions on both sides.' : null; }   // 3.5.2.5
        if (c === 'oneCatalysis' || c === 'oneNecessary') return t >= 0 && lines(function (q) { return q.t === t && same(q); }, t) ? 'A process has one ' + cls + ' in SBGN (' + strictWhy() + ').' : null;
        if (c === 'emptyOne') { var x = cls === 'consumption' ? s : t; return x >= 0 && lines(function (q) { return q.s === x || q.t === x; }, x) ? 'An empty set has one line in SBGN (' + strictWhy() + ').' : null; }
        return null;
      };
    }
    // line k, moved to start at s, is in reduced notation already and keeps its sort of source (an entity or a gate; a
    // phenotype or a submap): onto an entity, or from a phenotype or a submap to no process
    function ntHeld(k, s) {
      var h = k >= 0 ? edges2[k] : null, hs = h && ntKind(h.s), ht = h && ntKind(h.t), ns = h && ntKind(s);
      var pic = function (x) { return x.kind === 'phenotype' || x.kind === 'submap'; };
      return !!(ht && hs && ns) && pic(hs) === pic(ns) && (ht.kind === 'entity' || (pic(hs) && ht.kind !== 'process'));
    }
    function ruleSays(cls, s, t, skip) {
      var ks = ntKind(s), kt = ntKind(t);
      if (skip == null) skip = -1;
      if (!ks || !kt) return null;
      return NT.allowed(cls, ks, kt, { sets: ntSets(), check: ntCheck(cls, s, t, skip), held: ntHeld(skip, s) });
    }
    // the class line k would have with its ends at s and t: a plain line's kind follows its ends (into a process a
    // consumption, with a tag an equivalence arc, else a logic arc)
    function moveCls(k, s, t) {
      var e = edges2[k], kt = ntKind(t);
      if (e.arr[1] !== 'none') return NT.arcKind('graphml', e.arr[1]);
      if ([e.s, e.t, s, t].some(function (x) { return roleOf(x) === 'tag'; })) return 'equivalence arc';
      return NT.arcKind('graphml', 'none', kt ? kt.kind : '') || 'logic arc';
    }
    // an end of line k dragged onto node i (core.js takes, after takes0): the table's answer for the line as it would be,
    // so a drag never makes what drawing does not. A reason, or null
    function moveSays(k, end, i) {
      if (shared.F.line) return shared.F.line.moveSays(k, end, i);   // a format's own (CellDesigner: cdcreate.js)
      var e = edges2[k], s = end ? e.s : i, t = end ? i : e.t;
      if (!ntKind(s) || !ntKind(t)) return 'Not a glyph of the notation.';   // takes0 leaves the kinds to the table: a gate with a word it does not know takes no moved end
      return ruleSays(moveCls(k, s, t), s, t, k);
    }
    function linkKind(a, b, P, want) {   // linkKind0's kind for the gesture, then the table's answer for it
      var r = linkKind0(a, b, P, want), m = r && !r.no && (r.pair ? ruleSays('consumption', a, -1) || ruleSays('production', -1, b) : ruleSays(r.cls, a, b));
      return m ? { no: m } : r;
    }
    function linkKind0(a, b, P, want) {
      if (b < 0) return null;
      var ra = roleOf(a), rb = roleOf(b), eqA = !!nodes2[a].eq;
      var ok = function (cls) { return { cls: cls }; };   // a line there already: refused by the table for every kind given here (linkKind, RULES already)
      if (ra === 'tag' || rb === 'tag') {   // a tag (or terminal) and the entity it stands for: an equivalence arc, a plain line (sbgn_edit.connect writes it from the entity)
        var why = 'A tag is joined to an entity by an equivalence arc.';
        if ((ra === 'tag' ? rb : ra) !== 'epn' || (want && want !== 'consumption' && want !== 'logic arc')) return { no: why };
        var room = tagRoom(ra === 'tag' ? a : b, ra === 'tag' ? b : a, -1);
        if (room) return { no: room };
        return { cls: 'equivalence arc' };
      }
      // Reduced notation ticked: a phenotype or a submap starts a modulation as an entity does, and a submap takes one as a
      // phenotype does (CellDesigner has one glyph for phenotype, submap and perturbing agent, with lines both ways);
      // unticked, SBGN PD's rules alone
      // a phenotype, Strict SBGN unticked: a reaction's reactant, modifier or product, as CellDesigner's phenotype is a
      // species (notation.js phenotype-species, phenotype-product); then the entity's rules: on an antenna a consumption
      if (ra === 'pheno' && rb === 'proc' && !sbgnStrict()) ra = 'epn';
      if (ra === 'proc' && rb === 'pheno' && !sbgnStrict() && (!want || want === 'production')) return { cls: 'production' };
      var loose = hybOn(), subA = loose && nodes2[a].shape.kind === 'Submap', subB = loose && nodes2[b].shape.kind === 'Submap';
      if (subB) rb = 'pheno';
      if (!loose && (nodes2[a].shape.kind === 'Submap' || nodes2[b].shape.kind === 'Submap')) return { no: 'A submap is joined to the map by its tags or terminals (' + redWhy() + ').' };   // a submap has no role here: no line kind fits it
      if (loose && (ra === 'pheno' || subA)) {
        if ((want && !MODK[want]) || want === 'catalysis') return { no: 'A phenotype or a submap starts a stimulation, inhibition, necessary stimulation or modulation.' };
        if (rb !== 'proc' && rb !== 'pheno' && rb !== 'epn') return { no: 'A line from a phenotype or a submap goes to a process, an entity, a phenotype or a submap.' };
        var u = want || usual(b, 'stimulation');
        return ok(u === 'catalysis' ? 'stimulation' : u);   // the map's usual kind into a process may be catalysis
      }
      if (ra === 'pheno') return { no: sbgnStrict() ? 'Nothing leaves a phenotype in SBGN (' + strictWhy() + ').' : 'A line from a phenotype goes into a process (' + redWhy() + ').' };
      var af = palLangNow() === 'af';   // Activity Flow: influences join two activities, and leave a gate for one
      if (af) {
        if (ra === 'epn' && rb === 'epn') return want && !MODK[want] ? { no: 'Activity Flow joins activities by an influence.' } : ok(want || usual(b, 'stimulation'));
        if (ra === 'gate' && !eqA && rb === 'epn') return want && !MODK[want] ? { no: 'A logic gate\u2019s output is an influence.' } : ok(want || usual(b, 'stimulation'));
      } else if (hybOn()) {   // Hybrid: a modulation picked may end on an entity (two entities with no sign still get a process between them)
        if (ra === 'epn' && rb === 'epn' && want && MODK[want]) return want === 'catalysis' ? { no: 'A catalysis ends on a process.' } : ok(want);
        if (ra === 'gate' && !eqA && rb === 'epn' && (!want || MODK[want])) return want === 'catalysis' ? { no: 'A catalysis ends on a process.' } : ok(want || usual(b, 'stimulation'));
      }
      if (want === 'logic arc' && rb !== 'gate' && !(eqA && rb === 'epn')) return { cls: 'logic arc' };   // the table refuses it (RULES need)
      if (want && MODK[want]) {   // a modulation picked: from an entity or a gate to a process or a phenotype
        if ((ra === 'epn' || (ra === 'gate' && !eqA)) && (rb === 'proc' || rb === 'pheno')) return ok(want);
        return { no: 'A ' + want + ' goes from an entity or a logic gate to a process or a phenotype' + ((ra === 'epn' || ra === 'gate') && rb === 'epn' && mapLang() === 'pd' && mapPdo() && !sbgnStrict() ? ' (' + redWhy() + ').' : '.') };
      }
      if (rb === 'gate') {   // a logic arc in: from an entity, or from a gate into a gate (never into or out of an equivalence)
        if (want === 'production') return { no: 'A production goes from a process to an entity.' };
        if (ra === 'proc') return { no: 'A process does not go into a logic gate: the gate’s output goes to the process.' };
        return ok('logic arc');
      }
      if (ra === 'gate') {   // a gate's output
        if ((want === 'logic arc' || want === 'consumption') && eqA) return rb === 'epn' ? ok('logic arc') : { no: 'An equivalence\u2019s line goes to an entity.' };
        if (want) return { no: 'A ' + want + ' does not leave a logic gate: its output is a modulation (a stimulation, unless another is picked).' };
        if (eqA) return rb === 'epn' ? ok('logic arc') : { no: 'An equivalence’s line goes to an entity.' };
        return rb === 'epn' ? { no: 'A logic gate’s output goes to a process, a phenotype or another gate (' + redWhy() + ').' } : ok(usual(b, 'stimulation'));
      }
      if (rb === 'pheno') {
        if (ra !== 'epn' || want) return { no: 'A phenotype is modulated by an entity or a logic gate (a stimulation, unless another modulation is picked).' };
        return ok(usual(b, 'stimulation'));
      }
      if (ra === 'proc' && rb === 'proc') return { no: 'An arc goes from an entity into a process (a consumption) or from a process to an entity (a production), not between two processes.' };
      // two entities (a shortcut): a process made between them, with Consumption or Production picked
      if (ra === 'epn' && rb === 'epn') return !want || want === 'consumption' || want === 'production' ? { pair: true } : { no: 'A ' + want + ' does not join two entities. A process is made between them with Consumption or Production picked.' };
      var cls = ra === 'epn' ? 'consumption' : 'production';
      if (want && want !== cls) return { no: want === 'consumption' ? 'A consumption goes from an entity into a process.' : 'A production goes from a process to an entity.' };
      if (!want && cls === 'consumption' && P && offAxis(b, P)) {   // landed on a side off the antennas: a modulation
        var n = nodes2[a], sub = edges2.some(function (q) { return q.t === b && q.arr[1] === 'none' && nodes2[q.s].shape.kind === 'SimpleChemical'; });
        return ok(usual(b, sub && (/^(Macromolecule|Complex)$/.test(n.shape.kind) || n.kids.length > 0) ? 'catalysis' : 'stimulation'));
      }
      return { cls: cls };
    }
    // Drawing and dragging asked the same question (tests/rules-agree.js): for every line of the map, each of its ends put
    // on every other node, whether dragging takes it (core.js takes) and what drawing that line's kind between the same
    // two nodes gives (linkKind: its class, 'pair', or the reason), beside the rules table's answer (notation.js allowed)
    // for each: for the drag the moved line itself left out of the counts, for drawing a new line every line counted.
    // o: { lang: 'pd' or 'af', strict: Reduced notation unticked, sbgn: Strict SBGN ticked }, set for the asking only. One row per distinct question,
    // the nodes named by their notation kinds. Only where the SBGN palette is (palOn).
    function askAll(o) {
      if (!palOn()) return null;   // an SBGN or GraphML map in full editing
      var keep = palSet, rows = {};
      palSet = { lang: o && o.lang || 'pd', strict: !!(o && o.strict), sbgn: !!(o && o.sbgn) };
      try {
        var kindOf = ntKind, name = function (k) { return k.kind + ':' + k.cls; }, sets = ntSets();
        edges2.forEach(function (e, k) {
          var a = e.arr[1];
          if (a !== 'none' && !NT.arcKind('graphml', a)) return;
          [0, 1].forEach(function (end) {
            nodes2.forEach(function (n, i) {
              if (i === e.s || i === e.t) return;
              var s = end ? e.s : i, t = end ? i : e.t, ks = kindOf(s), kt = kindOf(t);
              if (!ks || !kt) return;
              var c = moveCls(k, s, t);
              var was = a !== 'none' ? c : NT.arcKind('graphml', 'none', kindOf(e.t) ? kindOf(e.t).kind : '') || 'logic arc';
              var key = [was, end, name(ks), name(kt), name(kindOf(e.s) || { kind: '?' }), name(kindOf(e.t) || { kind: '?' })].join('|');
              if (rows[key]) return;
              var want = c === 'equivalence arc' && (ks.kind === 'tag' || kt.kind === 'tag') ? 'consumption' : c, h = linkKind(s, t, null, want);   // a tag's line is drawn with the plain line's sign
              rows[key] = { arc: was, now: c, end: end ? 'target' : 'source', from: name(ks), to: name(kt), line: name(kindOf(e.s) || { kind: '?' }) + ' > ' + name(kindOf(e.t) || { kind: '?' }),
                            drag: !!takes(k, end, i), draw: !h ? 'nothing' : h.no ? h.no : h.pair ? 'pair' : h.cls,
                            tableDrag: NT.allowed(c, ks, kt, { sets: sets, check: ntCheck(c, s, t, k), held: ntHeld(k, s) }),
                            tableDraw: NT.allowed(c, ks, kt, { sets: sets, check: ntCheck(c, s, t, -1) }) };
            });
          });
          var ks = kindOf(e.s), kt = kindOf(e.t);   // the same line drawn again between its own two ends: refused, by the table
          if (!ks || !kt) return;
          var c = moveCls(k, e.s, e.t), key = ['again', c, name(ks), name(kt)].join('|');
          if (rows[key]) return;
          var want = c === 'equivalence arc' ? 'consumption' : c, h = linkKind(e.s, e.t, null, want);
          rows[key] = { arc: c, now: c, end: 'again', from: name(ks), to: name(kt), line: name(ks) + ' > ' + name(kt),
                        drag: false, draw: !h ? 'nothing' : h.no ? h.no : h.pair ? 'pair' : h.cls,
                        tableDrag: 'not a drag', tableDraw: NT.allowed(c, ks, kt, { sets: sets, check: ntCheck(c, e.s, e.t, -1) }) };
        });
      } finally { palSet = keep; }
      return Object.keys(rows).map(function (k) { return rows[k]; });
    }
    function __run61() {   // run at start, in order (__start)
    window.m2EditAsk = askAll;
    }
    // the modulation a line with no kind picked gets: the one most used on the map into nodes of b's role (catalysis only
    // into processes), ties in the palette's order, else `dflt` (a map with none yet)
    function usual(b, dflt) {
      var rb = roleOf(b), kind = {}, n = {}, best = dflt, most = 0;
      Object.keys(MODK).forEach(function (k) { if (k !== 'catalysis' || rb === 'proc') kind[sbJs.ARROW[k]] = k; });
      edges2.forEach(function (q) { var k = kind[q.arr[1]]; if (k && q.t != null && roleOf(q.t) === rb) n[k] = (n[k] || 0) + 1; });
      PAL_PD[4][1].forEach(function (q) { if (n[q[0]] > most) { most = n[q[0]]; best = q[0]; } });
      return best;
    }
    function offAxis(i, P) {   // P on a side off the antennas of process i, one with a consumption or production (a bare one has no axis yet)
      var id = nodes2[i].id, H = window.yrender && hubPorts()[id], b = bx(i), c = [b[0] + b[2] / 2, b[1] + b[3] / 2];
      if (!H || !H[0] || !edges2.some(function (q) { return (q.t === i && q.arr[1] === 'none') || (q.s === i && q.arr[1] === 'delta'); })) return false;
      var hz = Math.abs(H[0][0] - c[0]) >= Math.abs(H[0][1] - c[1]), dx = Math.abs(P[0] - c[0]), dy = Math.abs(P[1] - c[1]);
      return hz ? dy > dx : dx > dy;
    }
    function linkMove(e) {   // the pointer moving with a line begun (core.js)
      if (!link || e.pointerId !== link.pid) return false;
      e.stopImmediatePropagation();
      if ((e.pointerType === 'mouse' && !e.buttons) || link.at !== shared.text) { link = null; shared.tap = null; paint(); return true; }   // its release never came; the map changed under it (undo)
      if (!link.moved && Math.hypot(e.clientX - link.x, e.clientY - link.y) < 5) return true;
      link.moved = true; shared.tap = null;
      link.P = at(e); link.to = linkEnd(link.P, link.from); link.how = linkHow(link.from, link.to, link.P);
      paint();
      return true;
    }
    function linkUp(e) {   // the release (core.js): a line drawn is made; no drag, the click selects as before
      if (!link || e.pointerId !== link.pid) return false;
      var l = link; link = null;
      if (!l.moved) return false;
      e.stopImmediatePropagation(); paint();
      if (e.type !== 'pointerup' || !l.how || l.at !== shared.text) return true;
      if (l.how.no) return true;   // refused (drawn dashed, its target not lit while dragged): nothing made, nothing said
      linkMake(l.from, l.to, l.how);
      if (tool && !tool.sticky) palTake(null);
      return true;
    }
    function linkMake(a, b, how) {
      if (shared.F.line) { shared.F.line.make(a, b, how); return; }   // a format's own (CellDesigner: into its file, cdcreate.js)
      var ia = nodes2[a].id, ib = nodes2[b].id, t2 = shared.text, ids = [], o = { sbgn: srcEd(), ant: antNow() };   // ports worked out at the antenna Style gives
      try {
        if (how.cls) { ids.push(freeId('arc_')); t2 = sbJs.connect(t2, ids[0], ia, ib, how.cls, o); }
        else {   // two entities: a process midway on the grid, a consumption from the first, a production to the second
          var A = bx(a), B = bx(b), M = [(A[0] + A[2] / 2 + B[0] + B[2] / 2) / 2, (A[1] + A[3] / 2 + B[1] + B[3] / 2) / 2], D = defOf('process');
          var X = M[0] - D.w / 2, Y2 = M[1] - D.h / 2;
          if (gridSet.snap) { X += toGrid(X + D.w / 2, gridSet.step); Y2 += toGrid(Y2 + D.h / 2, gridSet.step); }
          var c = innermost(M, function (n) { return n.comp; }), pid = freeId('glyph_');
          t2 = sbJs.add(t2, { id: pid, cls: 'process', label: '', box: [+fmt(X), +fmt(Y2), D.w, D.h], parent: c >= 0 ? nodes2[c].id : null });
          ids.push(freeId('arc_')); ids.push(freeId('arc_', ids));
          t2 = sbJs.connect(t2, ids[0], ia, pid, 'consumption', o);
          t2 = sbJs.connect(t2, ids[1], pid, ib, 'production', o);
        }
      } catch (err) { warn('Arc not made (' + (err && err.message || err) + ').'); return; }
      if (sbCols() === 'confetti') ids.forEach(function (id) { t2 = sbJs.recolour(t2, id, confettiLine(confettiHues(t2)).toUpperCase()); });   // a new line a colour of its own, as the map's
      if (bendsOn() && allRounded(shared.text)) t2 = sbJs.rebend(t2, ids, true);   // rounded when every line already on the map is
      if (t2 === shared.text) return;
      commit(t2, { name: 'arc made', sel: [], selE: ids, quiet: true, then: function () { tagAim([ia, ib]); termsFix(nodes2.map(function (n, k) { return (n.id === ia || n.id === ib) && n.sub != null ? k : -1; }).filter(function (k) { return k >= 0; }));   // a tag's line at its point, a free tag facing it
      } });   // the new arcs selected: Delete takes them back at once
    }
    // where a line being drawn will be attached on node b, shown by the blue square of landMarks (as a CellDesigner map's
    // landing, and an end dragged): an entity's centre; a process's or gate's port in for what goes into it (its antenna
    // tip); a modulation at a process the middle of the side facing its source, off the antennas (sbgn_edit.connect)
    function linkLand(a, b, cls) {
      var B = bx(b), c = [B[0] + B[2] / 2, B[1] + B[3] / 2], r = roleOf(b), H = r && /^(proc|gate)$/.test(r) && window.yrender && hubPorts()[nodes2[b].id];
      if (!r || !/^(proc|gate)$/.test(r)) return c;
      if (cls === 'consumption' || cls === 'logic arc') { var A0 = bx(a), q = barePort(b, [A0[0] + A0[2] / 2, A0[1] + A0[3] / 2]); if (q || (H && H[0])) return q || H[0]; }
      if (!cls || !MODS.test(sbJs.ARROW[cls]) || r !== 'proc') return c;
      var A = bx(a), dx = A[0] + A[2] / 2 - c[0], dy = A[1] + A[3] / 2 - c[1];
      var vert = H && H[0] ? Math.abs(H[0][0] - c[0]) >= Math.abs(H[0][1] - c[1]) : Math.abs(dy) > Math.abs(dx);   // on the top or bottom side
      return vert ? [c[0], c[1] + (dy >= 0 ? 1 : -1) * B[3] / 2] : [c[0] + (dx >= 0 ? 1 : -1) * B[2] / 2, c[1]];
    }
    // the port a process or gate with no lines and no ports of its own will get from its first line (sbgn_edit.hubPorts):
    // facing the line's other end along the nearer axis, at the antenna Style gives; null for any other node
    function barePort(i, toward) {
      var r = roleOf(i);
      if (!r || !/^(proc|gate)$/.test(r) || sbAnts()[nodes2[i].id] != null || edges2.some(function (q) { return q.s === i || q.t === i; })) return null;
      var B = bx(i), c = [B[0] + B[2] / 2, B[1] + B[3] / 2], dx = toward[0] - c[0], dy = toward[1] - c[1], hz = Math.abs(dx) >= Math.abs(dy);
      var an = antNow()[r === 'gate' ? 'gate' : 'process'], d = (hz ? B[2] : B[3]) / 2 + (an >= 1 ? an : sbJs.ANT);
      return hz ? [c[0] + (dx >= 0 ? d : -d), c[1]] : [c[0], c[1] + (dy >= 0 ? d : -d)];
    }
    function linkPaint(out) {   // the line being drawn (paint, core.js): from its node's centre to the pointer, where it would be attached marked
      cdGateMarks(out); cdOverMarks(out);   // a CellDesigner gate's inputs clicked so far, Add product's join under the pointer (cdcreate.js)
      if (!link || !link.moved || link.at !== shared.text) return;
      var A = bx(link.from), C = [A[0] + A[2] / 2, A[1] + A[3] / 2], no = !!(link.how && link.how.no), L = shared.F.line;
      // drawn behind its nodes, as the line after the drop: from where it leaves its node's shape outline, none while the
      // pointer is still inside it, and over a node that would take it up to where it meets that node's outline; from a
      // process or gate with ports, from its port out (the tip of its second antenna, where sbgn_edit.connect puts it)
      var H = !L && nodes2[link.from].hub && window.yrender && hubPorts()[nodes2[link.from].id], cls = link.how && link.how.cls;
      var To = link.to >= 0 && link.to !== link.from ? bx(link.to) : null, Q = !L && cls !== 'consumption' ? barePort(link.from, To ? [To[0] + To[2] / 2, To[1] + To[3] / 2] : link.P) || (H && H[1]) || null : null;
      var P = link.P, inFrom = !Q && inRim(rimOf(link.from, A), [P[0] - C[0], P[1] - C[1]]), S = Q || (inFrom ? null : cutShape(link.from, C, P, A));
      // a process's or gate's port as the landing: the line ends there, and its antenna is drawn to it from the outline
      var T = !L && link.how && !no && To ? linkLand(link.from, link.to, cls) : null;
      var tip = T && nodes2[link.to].hub && (cls === 'consumption' || cls === 'logic arc') && (T[0] !== To[0] + To[2] / 2 || T[1] !== To[1] + To[3] / 2) ? T : null, sticks = [];
      if (S && link.to >= 0 && link.to !== link.from) P = tip || cutShape(link.to, P, S, bx(link.to));
      if (Q) sticks.push([cutShape(link.from, C, Q, A), Q]);
      if (S && tip) { var B = bx(link.to); sticks.push([cutShape(link.to, [B[0] + B[2] / 2, B[1] + B[3] / 2], tip, B), tip]); }
      var E = L && S ? L.liveEnds(S, P, C) : null;   // an added reactant's or product's join (cdcreate.js)
      if (E) { S = E[0]; P = E[1]; }
      if (L) L.marks(out);   // CellDesigner's marks (cdcreate.js)
      else if (link.how && !no && link.to >= 0) out.push(landMarks([], linkLand(link.from, link.to, link.how.cls)));
      sticks.forEach(function (q) { out.push('<path class="m2-ed-live" stroke-width="' + f1(Math.max(1, V.z)) + '" d="M' + f1(sx(q[0][0])) + ' ' + f1(sy(q[0][1])) + 'L' + f1(sx(q[1][0])) + ' ' + f1(sy(q[1][1])) + '"/>'); });   // the antennas the line will have
      if (S) out.push('<path class="m2-ed-live" stroke-width="' + f1(Math.max(1, V.z)) + '"' + (no ? ' stroke-dasharray="4 3"' : '') + ' d="M' + f1(sx(S[0])) + ' ' + f1(sy(S[1])) + 'L' + f1(sx(P[0])) + ' ' + f1(sy(P[1])) + '"/>');
    }
    function __run42() {   // run at start, in order (__start)
    document.addEventListener('keydown', function (e) { if (link && e.key === 'Escape') { e.preventDefault(); link = null; shared.tap = null; paint(); } }, true);   // the line only: a second Escape puts the sign down
    }

    // ---------- resizing and Properties ----------
    // A glyph selected (a complex's member too, its complex growing round it; a complex with members held round them,
    // roomy in core.js) is resized by its eight handles: the sides dragged move, its width and
    // height in multiples of Grid size (8 by default, so a drag gives regular sizes),
    // Alt or Ctrl held for any size (sized, core.js). Properties, under the palette, shows the width and the height of the
    // one selected, typed for an exact size (its centre kept); Grid size beside the Grid and Snap switches (core.js), kept in this browser with them.
    // sbgn_edit.resize writes the box, its name kept centred, its state variables at their places on the border; write()
    // scales what the SBGN-ML glyph carries the same way.
    // Resizing and Properties serve every format with a palette through its part's answers (propFmt: PF_SB in sbcreate.js, PF_CD in
    // cdcreate.js): which node they are for, which rows apply, its look, a field set, a size set
    function propFmt() { return palOn() ? PF_SB : cdPal() ? PF_CD : null; }
    function sizable(i) {   // a complex holding members on every format with a part (held round them: roomy, core.js), not in AF's SBGN view (its members not drawn); else the part's answer
      var f = propFmt(), n = nodes2[i];
      if (!f || !n) return false;
      return n.shape.kind === 'Complex' && n.kids.length ? !shared.afSbgn : f.sizable(i);
    }
    function setSize(i, nb) { setSizes([[i, nb]]); }
    function setSizes(pairs) {   // [[node, box], ...]: one undo step for them all (Properties with several nodes selected)
      var f = propFmt(); if (f) f.size(pairs.map(function (q) { return [q[0], q[1].map(function (v) { return +fmt(v); })]; }));
    }
    function termScaled(b, b0, b1) {   // a terminal's box b on a submap resized from b0 to b1: its place scaled with the box (the drop, sbSetSize, and the drag, livePose)
      var rx = b0[2] ? (b[0] + b[2] / 2 - b0[0]) / b0[2] : 0.5, ry = b0[3] ? (b[1] + b[3] / 2 - b0[1]) / b0[3] : 0.5;
      return [b1[0] + rx * b1[2] - b[2] / 2, b1[1] + ry * b1[3] - b[3] / 2, b[2], b[3]];
    }
    // Properties as yEd's Properties View (familiar from the graph editor, compact): two columns, the name on the left;
    // with Newt's fields the atlas maps keep (label, width, height, border and
    // fill colour, border width, so a map may be as colourful as its curator wants, multimer, Set as
    // default; state variables and units of information have their own ways on the map, Cloned skipped). A field is
    // applied on Enter or when it is left (Esc puts it back), a colour also when the picker closes; one undo step each.
    // Shown for any glyph selected that sbgn_edit restyles (LOOKS), its rows by its class (sbOff); Width and Height for a
    // member of a complex too (Pack keeps member sizes), a process or gate too (its antennas kept: sbgn_edit.fit), a holder's typed as
    // its handles resize it (holderSize). Grid size is beside the Grid and Snap switches (core.js)
    var ROWS, props, EROWS, RROWS, IROWS, AROWS;
    function __run43() {   // run at start, in order (__start)
    ROWS = [['label', 'Label', 'text'], ['font', 'Font size', 'num', ' min="1" max="200"', 'The name\u2019s size'], ['tcol', 'Text colour', 'colour', '', 'The name\u2019s colour'], ['bold', 'Bold', 'check', '', 'The name in bold'], ['w', 'Width', 'num'], ['h', 'Height', 'num'], ['fill', 'Fill colour', 'colour'],
      ['line', 'Border colour', 'colour'], ['width', 'Border width', 'num'], ['multimer', 'Multimer', 'check'], ['mcount', 'Count', 'num', ' min="1" max="99"', 'How many copies the multimer holds: CellDesigner\u2019s homodimer, SBGN\u2019s N:n; 1 makes it single']];
    // a row: [key, name, kind (text, num, colour, check), its input's limits, its title]; a format's part may add its own rows (propRows)
    props = document.createElement('div');
    props.className = 'm2-ed-props'; props.hidden = true;
    // a line's rows (yEd's Properties View for an edge): its colour and width, its two ports as offsets from its glyph's centre
    // and a consumption's or production's Cardinality (SBGN's, CellDesigner's stoichiometry; empty: 1, none shown)
    // (a text field: a file's ? is shown as it is; typed, a number above 0 up to 1000; empty shows the default 1 in grey,
    // which the file holds by writing nothing)
    EROWS = [['ecol', 'Line colour', 'colour'], ['ewid', 'Line width', 'num', ' min="0.25" max="6"'], ['bend', 'Bends', 'select', ['Sharp', 'Rounded', 'Curved', 'Mixed']], ['sx', 'Source port X', 'num'], ['sy', 'Source port Y', 'num'],
      ['tx', 'Target port X', 'num'], ['ty', 'Target port Y', 'num'], ['card', 'Cardinality', 'card']]   // Cardinality last;
    // a reaction's rows, one reaction selected on a map whose format's part has a reaction's answers (PF_CD.rx)
    RROWS = [['rev', 'Reversible', 'check']];
    // a state variable's or unit of information's own rows, the icon selected alone on a map whose format's part has an
    // icon's answers (PF_SB.icon): as a glyph's, its text's size and colour, its size, fill and border; Back to default
    // gives it the size a new one has on the map (its colours kept)
    IROWS = [['ifont', 'Font size', 'num', ' min="1" max="200"', 'The text\u2019s size'], ['itcol', 'Text colour', 'colour', '', 'The text\u2019s colour'], ['iw', 'Width', 'num'], ['ih', 'Height', 'num'],
      ['ifill', 'Fill colour', 'colour'], ['iline', 'Border colour', 'colour'], ['iwidth', 'Border width', 'num', ' min="0.25" max="20"'], ['ipic', 'Image', 'pic', '', 'PNG or SVG, stretched to the box']];   // Image: the format's (pf.icon.pic: SBGN-ML maps)
    // glyphs and lines selected together (Select all): one row, the width of every border and line selected (bothShow, bothSet)
    AROWS = [['awid', 'Line width', 'num', ' min="0.25" max="20"', 'Every border and line selected']];
    }
    function table(rows, cls) { return '<table class="m2-ed-ptab' + cls + '">' + rows.map(function (r) {
      var id = 'm2-ed-' + r[0], f = r[2] === 'check' ? '<input type="checkbox" id="' + id + '">'
        : r[2] === 'select' ? '<select id="' + id + '">' + r[3].map(function (o) { return '<option value="' + o + '">' + o + '</option>'; }).join('') + '</select>'
        : r[2] === 'colour' ? '<span class="m2-ed-pc"><input type="color" tabindex="-1" aria-label="' + r[1] + ', picker"><input type="text" id="' + id + '" spellcheck="false" autocomplete="off"' + (r[0] === 'fill' ? ' placeholder="none"' : '') + '></span>'
        : r[2] === 'num' ? '<input type="number" id="' + id + '" step="any"' + (r[3] || (r[0] === 'width' ? ' min="0.25" max="20"' : /^[st][xy]$/.test(r[0]) ? '' : ' min="1" max="5000"')) + '>'
        : r[2] === 'card' ? '<input type="text" inputmode="decimal" class="m2-ed-card" id="' + id + '" placeholder="1" spellcheck="false" autocomplete="off">'
        : r[2] === 'pic' ? '<span class="m2-ed-ppic"><img alt="" hidden><span class="m2-ed-ppicname"></span><button type="button" class="m2-ui-text m2-ui-silent" id="' + id + '">Upload</button><button type="button" class="m2-ui-text m2-ui-silent m2-ed-ppicoff">Remove</button></span>'
        : '<input type="text" id="' + id + '" spellcheck="false" autocomplete="off">';
      return '<tr data-k="' + r[0] + '"' + (r[4] ? ' title="' + r[4] + '"' : '') + '><th><label for="' + id + '">' + r[1] + '</label></th><td>' + f + '</td></tr>';
    }).join('') + '</table>'; }
    var inW, inH, field, pNow;
    function __run44() {   // run at start, in order (__start)
    props.innerHTML = '<p>Properties</p>' + table(ROWS, ' m2-ed-pnode') + table(EROWS, ' m2-ed-pedge') + table(RROWS, ' m2-ed-prx') + table(IROWS, ' m2-ed-picon') + table(AROWS, ' m2-ed-pboth') + '<table class="m2-ed-ptab m2-ed-pcard" hidden></table>' +
      '<table class="m2-ed-ptab m2-ed-pxids" hidden><tbody class="m2-ed-pxh"></tbody><tbody><tr class="m2-ed-pxadd" hidden><td colspan="2"><span class="m2-ed-ppic"><input type="text" class="m2-ed-pxin" aria-label="Rhea ID to add" placeholder="Rhea ID" spellcheck="false" autocomplete="off"><button type="button" class="m2-ui-text m2-ui-silent m2-ed-pxgo">Add</button><button type="button" class="m2-ui-text m2-ui-silent m2-ed-pxfind">Find</button></span></td></tr>' +
      '<tr class="m2-ed-pxfrow" hidden><td colspan="2"><div class="m2-ed-pfl m2-ed-pxfl" aria-live="polite"></div></td></tr></tbody><tbody class="m2-ed-pxl"></tbody></table>' +   // a process's Identifiers (its Rhea reaction), above its References
      '<table class="m2-ed-ptab m2-ed-prefs" hidden><tbody class="m2-ed-prefh"></tbody><tbody><tr class="m2-ed-padd" hidden><td colspan="2"><span class="m2-ed-ppic"><select class="m2-ed-pdb" aria-label="Database of the IDs typed"></select><input type="text" class="m2-ed-pin" aria-label="IDs or links to add" placeholder="IDs or links" spellcheck="false" autocomplete="off"><button type="button" class="m2-ui-text m2-ui-silent m2-ed-pgo">Add</button><button type="button" class="m2-ui-text m2-ui-silent m2-ed-pfind" hidden>Find</button><button type="button" class="m2-ed-pinfo m2-itip m2-ed-pfinfo" aria-label="About the name tables" data-info="" aria-expanded="false" hidden><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" aria-hidden="true"><circle cx="8" cy="8" r="7.2" stroke-width="1.1"/><path d="M8 7.3v4.2" stroke-width="1.8" stroke-linecap="round"/><circle cx="8" cy="4.6" r="1.2" fill="currentColor" stroke="none"/></svg></button></span></td></tr>' +
      '<tr class="m2-ed-pfrow" hidden><td colspan="2"><div class="m2-ed-pfl" aria-live="polite"></div></td></tr></tbody><tbody class="m2-ed-prefl"></tbody><tbody class="m2-ed-pfold"></tbody></table>' +   // the row to add under the heading, over the list it adds to
      '<button type="button" class="m2-ui-text m2-ui-silent m2-ed-pdef" title="New ones of this kind from the palette take these">Set as default</button>' +
      '<button type="button" class="m2-ui-text m2-ui-silent m2-ed-pidef" title="The size a new one has on this map">Back to default</button>' +
      '<button type="button" class="m2-ui-text m2-ui-silent m2-ed-pall" title="Every glyph of this kind on the map takes this one\u2019s size, antenna and border width">Apply to all of this kind</button>' +
      '<button type="button" class="m2-ui-text m2-ui-silent m2-ed-pstd" title="Standard size and antenna of processes and logic gates, at the map\u2019s scale">Standard size</button>' +
      '<button type="button" class="m2-ui-text m2-ui-silent m2-ed-plall" title="Every line on the map takes this line\u2019s bends and width">Apply to all lines</button>';
    pal.insertAdjacentElement('afterend', props);
    props.insertAdjacentElement('afterend', pmap);
    inW = props.querySelector('#m2-ed-w'), inH = props.querySelector('#m2-ed-h');
    field = function (k) { return props.querySelector('#m2-ed-' + k); }, pNow = {};
    }
    function propNode() {   // the one node selected that Properties is for (propFmt's node), else -1
      var f = propFmt();
      return !f || shared.selN.length !== 1 || shared.selP.length || shared.selE.length || shared.svSel ? -1 : f.node(shared.selN[0]);
    }
    // the nodes selected that Properties is for (no line or other item selected with them): one alone, or of several
    // those it covers (a CellDesigner complex's member, which it does not, left out); [] else
    function propNodes() {
      var f = propFmt();
      if (!f || !shared.selN.length || shared.selP.length || shared.selE.length || shared.svSel) return [];
      var a = shared.selN.map(function (i) { return f.node(i); });
      return shared.selN.length === 1 ? (a[0] >= 0 ? a : []) : a.filter(function (i) { return i >= 0; });
    }
    // the rows a glyph has by its class: Label where sbgn_edit keeps a name (NAMED), Multimer where it writes one (MULTI); Set as default for the kinds the palette makes in a kept look
    function hasMulti(c) { return sbJs.MULTI.test(c); }   // a kind with a multimer (sbgn_edit MULTI): Properties' Multimer row and the menu's Make multimer
    function lookKey(cls, unit) { return cls === 'biological activity' ? cls + ':' + (unit || '') : cls; }   // Set as default's kind: the glyph's class, an activity's by its unit
    // nodes of one measure only (a process, a gate: oneMeasure, core.js): Width named Size and Height not shown, the one
    // field setting both
    function sizeWord(ns) { var lb = props.querySelector('label[for="m2-ed-w"]'); if (lb) lb.textContent = ns.length && ns.every(oneMeasure) ? 'Size' : 'Width'; }
    function propsShow(all) { propsShow0(all); pxShow(); refsShow(); }   // the item's references or identifiers after its other rows
    function propsShow0(all) {   // all: every field shown again, the one focused too (Esc)
      var i = propNode(), k = propEdge(), r2 = function (v) { return String(Math.round(v * 100) / 100); }, ns = propNodes();
      if (ownAny()) { props.hidden = true; return; }   // a format's own objects selected with the rest (CellDesigner's free texts): no row common to both
      props.querySelector('.m2-ed-prx').hidden = true; pcard.hidden = true; props.querySelector('.m2-ed-plall').hidden = true;   // Apply to all lines: a line's (edgeShow)
      props.querySelector('.m2-ed-picon').hidden = props.querySelector('.m2-ed-pidef').hidden = true;   // an icon's: iconShow
      props.querySelector('.m2-ed-pboth').hidden = true;   // glyphs and lines together: bothShow
      field('rev').indeterminate = false;
      if (shared.svSel) { iconShow(all); return; }   // a state variable or unit of information selected alone: its own rows, or none
      var both = bothNow();
      if (both) { bothShow(both, all); return; }
      if (ns.length > 1 || (ns.length && shared.selN.length > 1)) { propsMany(ns, all, r2); rxMany(all); return; }
      var rx = propRx();
      if (rx && !propFmt().rx.withNode) {   // one reaction: its Reversible tick box alone (a CellDesigner reaction; an SBGN-ML process shows it under its own rows, below)
        props.hidden = false;
        ['.m2-ed-pnode', '.m2-ed-pedge', '.m2-ed-pdef', '.m2-ed-pall', '.m2-ed-pstd'].forEach(function (c) { props.querySelector(c).hidden = true; });
        props.querySelector('.m2-ed-prx').hidden = false;
        var fr = field('rev');
        if (all || document.activeElement !== fr) fr.checked = rx.on;
        rxCounts(rx, all);
        var rk = lineOfRx();   // and its Line colour, the whole reaction's
        if (rk >= 0) { props.querySelector('.m2-ed-pedge').hidden = false; edgeShow(rk, all, r2, true); }
        return;
      }
      var ks = propEdges();
      if (ks.length) { linesShow(all); rxMany(all); return; }
      Array.prototype.forEach.call(props.querySelectorAll('.m2-mixed'), function (tr) { tr.classList.remove('m2-mixed'); });
      props.querySelector('#m2-ed-multimer').indeterminate = props.querySelector('#m2-ed-bold').indeterminate = false;
      ROWS.forEach(function (r) { if (r[2] !== 'check') field(r[0]).placeholder = r[0] === 'fill' ? 'none' : ''; });
      props.hidden = i < 0 && k < 0;   // only with its node or line: nothing selected, no Properties
      if (props.hidden) return;
      props.querySelector('.m2-ed-pnode').hidden = i < 0; props.querySelector('.m2-ed-pedge').hidden = i >= 0;
      if (i < 0) { edgeShow(k, all, r2); return; }
      var pf = propFmt(), b = bx(i);
      pNow = pf.look(i);
      if (!pNow) { props.hidden = true; return; }
      Array.prototype.forEach.call(props.querySelectorAll('.m2-ed-pnode tr[data-k]'), function (tr) { tr.hidden = (/^[wh]$/.test(tr.dataset.k) && !sizable(i)) || (tr.dataset.k === 'h' && oneMeasure(i)) || pf.off(tr.dataset.k, i); });
      sizeWord([i]);
      props.querySelector('.m2-ed-pdef').hidden = !pf.def || pf.off('def', i);   // the part may keep it from a kind (CellDesigner: species only)
      props.querySelector('.m2-ed-pall').hidden = props.querySelector('.m2-ed-pstd').hidden = !pf.hub || !pf.hub(i);   // a process or gate (the part's answer: SBGN-ML's hubGroup)
      if (rx) { props.querySelector('.m2-ed-prx').hidden = false; var fr2 = field('rev'); if (all || document.activeElement !== fr2) fr2.checked = rx.on; rxCounts(rx, all); }   // an SBGN-ML process: Reversible after its own rows
      pNow.w = r2(b[2]); pNow.h = r2(b[3]); ROWS.forEach(function (r) { if (r[2] === 'num' && pNow[r[0]] != null) pNow[r[0]] = r2(pNow[r[0]]); });
      ROWS.forEach(function (r) {
        var f = field(r[0]);
        if (r[2] === 'pic') { picShow(f, pNow[r[0]]); return; }   // its button focused after a choice: shown all the same
        if (!all && document.activeElement === f) return;
        if (r[2] === 'check') { f.checked = pNow[r[0]]; return; }
        if (f.value !== pNow[r[0]]) f.value = pNow[r[0]];   // only what changed (it runs with every paint)
        var pk = f.previousElementSibling;
        if (r[2] === 'colour' && !pk.hasAttribute('data-choosing') && pk.value !== (pNow[r[0]] || '#ffffff')) pk.value = pNow[r[0]] || '#ffffff';   // not under a choice being made
      });
      var fx = !!(pf.nameFixed && pf.nameFixed(i)), fl = field('label');   // a name shown, not typed (a process's, PF_SB)
      fl.readOnly = fx; if (fx && fl.value !== fl.value.trim()) fl.value = fl.value.trim();   // the converter's label text padded for its box
      fl.closest('tr').title = fx ? 'The name the file gives this process, kept as it is. Settings, Display, Show names on processes draws it on the map' : '';
    }
    // the icon selected (svSel) and the part's answers for it: [node, its svList entry, its look { w, h, fill, line,
    // width, text, font }], else null (a format without them, CellDesigner's; an icon the part leaves out)
    function iconNow() {
      var pf = propFmt();
      if (!pf || !pf.icon) return null;
      var id = shared.svSel.id, i = nodes2.findIndex(function (n) { return n.id === id; }), q = i >= 0 ? svQ(i) : null, L = q ? pf.icon.of(i, q) : null;   // one reading of the icons (it runs with every paint)
      return L ? [i, q, L] : null;
    }
    function iconShow(all) {
      var c = iconNow(), r2 = function (v) { return String(Math.round(v * 100) / 100); };
      props.hidden = !c;
      if (!c) return;
      ['.m2-ed-pnode', '.m2-ed-pedge', '.m2-ed-pdef', '.m2-ed-pall', '.m2-ed-pstd'].forEach(function (s) { props.querySelector(s).hidden = true; });
      props.querySelector('.m2-ed-picon').hidden = props.querySelector('.m2-ed-pidef').hidden = false;
      var L = c[2], col = function (v, d) { return (v || d).slice(0, 7).toLowerCase(); };
      ['ifont', 'itcol'].forEach(function (k) { props.querySelector('.m2-ed-picon tr[data-k="' + k + '"]').hidden = !!L.bare; });   // an Activity Flow unit with no text: no text to size or colour
      var v = { iw: r2(L.w), ih: r2(L.h), ifill: col(L.fill, '#ffffff'), iline: col(L.line, '#000000'), iwidth: r2(L.width), itcol: col(L.text, '#000000'), ifont: r2(L.font) };
      var ip = propFmt().icon.pic;   // its image (the format's: an SBGN-ML map's)
      props.querySelector('.m2-ed-picon tr[data-k="ipic"]').hidden = !ip;
      if (ip) picShow(field('ipic'), ip.of(c[0], c[1]));
      IROWS.forEach(function (r) {
        if (r[2] === 'pic') return;
        var f = field(r[0]);
        if (!all && document.activeElement === f) return;
        if (f.value !== v[r[0]]) f.value = v[r[0]];
        var pk = f.previousElementSibling;
        if (r[2] === 'colour' && !pk.hasAttribute('data-choosing') && pk.value !== v[r[0]]) pk.value = v[r[0]];
      });
    }
    // a field of the icon's rows set (one undo step, the part's): a number outside its limits the nearest, silently
    // (Width and Height 1 to 5000, Border width 0.25 to 20, Font size in halves 1 to 200, as a glyph's); a colour as
    // its hex, an empty one the default (white fill, black border and text)
    function iconSet(k) {
      var c = iconNow(), f = field(k), o = {}, v = f.value;
      if (!c) return;
      var key = k.slice(1) === 'tcol' ? 'text' : k.slice(1);
      if (/^(iw|ih|iwidth|ifont)$/.test(k)) {
        var x = parseFloat(v);
        if (!isFinite(x)) { propsShow(true); return; }
        o[key] = k === 'iwidth' ? Math.min(Math.max(x, 0.25), 20) : k === 'ifont' ? Math.min(Math.max(Math.round(x * 2) / 2, 1), 200) : Math.min(Math.max(x, 1), 5000);
      } else {
        var h = hex(v);
        if (h === null) { propsShow(true); return; }
        o[key] = h || null;
      }
      if (!propFmt().icon.set(c[0], c[1], o)) propsShow(true);
    }
    // Several nodes selected (Select all of this kind, an area, Shift with clicks): the rows every one has, Label and Set as
    // default never; a row whose value is the same for all shows it, one that differs is an empty grey field
    // (a colour's swatch crossed out, a tick box neither), still editable: a value set goes to all of them in one
    // undo step, Width and Height each keeping its node's centre. Their looks read once per selection and file
    var mLook;
    function __run47() {   // run at start, in order (__start)
    mLook = [null, null, null];
    }   // [nodes, their looks, the file read]
    function propsMany(ns, all, r2) {
      var pf = propFmt(), key = ns.join(','), now = shared.F.beside() || shared.text;   // the file the looks are read from (CellDesigner's beside the GraphML)
      if (mLook[0] !== key || mLook[2] !== now) mLook = [key, ns.map(function (i) { var L = pf.look(i), b = bx(i); if (L) { L.w = r2(b[2]); L.h = r2(b[3]); ROWS.forEach(function (r) { if (r[2] === 'num' && L[r[0]] != null) L[r[0]] = r2(L[r[0]]); }); } return L; }), now];
      var Ls = mLook[1];
      if (Ls.some(function (L) { return !L; })) { props.hidden = true; return; }
      props.hidden = false;
      props.querySelector('.m2-ed-pnode').hidden = false; props.querySelector('.m2-ed-pedge').hidden = true;
      props.querySelector('.m2-ed-pdef').hidden = props.querySelector('.m2-ed-pall').hidden = true;
      props.querySelector('.m2-ed-pstd').hidden = !pf.hub || !ns.every(pf.hub);   // several processes or gates: Standard size for all of them
      ROWS.forEach(function (r) {
        var tr = props.querySelector('.m2-ed-pnode tr[data-k="' + r[0] + '"]'), f = field(r[0]);
        tr.hidden = r[0] === 'label' || ns.some(function (i, j) { pNow = Ls[j]; return (/^[wh]$/.test(r[0]) && (!sizable(i) || holds(i))) || pf.off(r[0], i); })   // a holder's size alone (holderSize)
          || (r[0] === 'h' && ns.every(oneMeasure));
        if (r[0] === 'w') sizeWord(ns);
        // the Image row on several selected nodes, to put one image on all of them: one image on all, its name and Remove (off all); none on any, Upload (on all); different ones, "mixed",
        // Upload (one image on all) and Remove (off all). Each one undo step (the part's buttons act on the whole selection)
        if (r[2] === 'pic') {
          if (tr.hidden) return;
          var ps = Ls.map(function (L) { return L.pic ? L.pic.name : ''; }), same = ps.every(function (p) { return p === ps[0]; });
          tr.classList.toggle('m2-mixed', !same);
          picShow(f, same ? Ls[0].pic : null);
          if (!same) { f.parentNode.querySelector('.m2-ed-ppicname').textContent = 'mixed'; f.parentNode.querySelector('.m2-ed-ppicoff').hidden = false; }   // mixed: Remove too (off all), the one state with both buttons
          return;
        }
        if (tr.hidden || (!all && document.activeElement === f)) return;
        var vs = Ls.map(function (L) { return r[2] === 'check' ? !!L[r[0]] : String(L[r[0]] == null ? '' : L[r[0]]); }), one = vs.every(function (v) { return v === vs[0]; });
        tr.classList.toggle('m2-mixed', !one);
        if (r[2] === 'check') { f.indeterminate = !one; f.checked = one && vs[0]; return; }
        var v = one ? vs[0] : '';
        if (f.value !== v) f.value = v;
        f.placeholder = one && r[0] === 'fill' ? 'none' : '';
        var pk = f.previousElementSibling;
        if (r[2] === 'colour' && one && !pk.hasAttribute('data-choosing')) pk.value = v || '#ffffff';
      });
    }
    function __run48() {   // run at start, in order (__start)
    [inW, inH].forEach(function (inp, k) {
      inp.addEventListener('change', function () {
        var ns = propNodes(), v = parseFloat(inp.value);
        if (!ns.length || !ns.every(sizable)) return;
        if (!isFinite(v)) { propsShow(true); return; }
        v = Math.min(Math.max(v, 1), 5000);   // outside 1 to 5000: the nearest, silently (a graph editor's fields; a compartment 30 below)
        var pairs = ns.map(function (i) {
          var b = boxOf(i), w = nodes2[i].comp ? Math.max(v, 30) : v, nb = b.slice(); nb[2 + k] = w; nb[k] = b[k] + b[2 + k] / 2 - w / 2;   // its centre kept; a compartment 30 at least (as its handles: room for its two lines)
          if (oneMeasure(i)) { nb[3 - k] = w; nb[1 - k] = b[1 - k] + b[3 - k] / 2 - w / 2; }   // one measure: the other side the same
          if (holds(i) && !nodes2[i].comp) nb = roomy(i, nb, k ? 'tb' : 'lr', b);   // a complex never smaller than its members need, as its handles
          return [i, nb];
        }).filter(function (q) { var b = boxOf(q[0]); return Math.abs(q[1][2] - b[2]) >= 0.005 || Math.abs(q[1][3] - b[3]) >= 0.005; });
        if (!pairs.length) { propsShow(true); return; }
        // a holder (a compartment, a complex with members) as its handles resize it: what it holds kept, let go or taken in
        // (holderSize, core.js); alone, so each its own step
        if (pairs.length === 1 && holds(pairs[0][0])) { var h = pairs[0]; keepSel(function () { holderSize(h[0], h[1].map(function (x) { return +fmt(x); }), boxOf(h[0])); }); return; }
        keepSel(function () { setSizes(pairs); });
      });
    });
    }
    function hex(v) {   // #rgb or #rrggbb, with or without #, as yEd writes it ('' for none, null not a colour)
      v = v.trim().replace(/^#/, '');
      if (/^[0-9a-f]{3}$/i.test(v)) v = v.replace(/./g, '$&$&');
      return /^[0-9a-f]{6}$/i.test(v) ? '#' + v.toUpperCase() : v ? null : '';
    }
    function propSet(k) {   // the label, its font size, a colour, the border width or multimer, from its field (the format's part writes it), to every node it is for
      var ns = propNodes();
      if (!ns.length) return;
      var f = field(k), chk = f.type === 'checkbox', v = chk ? f.checked : f.value;
      if (ns.length > 1 && !chk && v === '' && f.closest('tr').classList.contains('m2-mixed')) { propsShow(true); return; }   // left mixed: nothing set
      if (!keepSel(function () { return propFmt().set(k, v, ns); })) propsShow(true);
    }
    function keepSel(f) {   // a change made, the selection as it was (by id) selected again: a value set keeps every node chosen
      var ids = shared.selN.map(function (i) { return nodes2[i].id; }), r = f();
      if (shared.selN.length !== ids.length) { shared.selN = []; nodes2.forEach(function (n, k) { if (ids.indexOf(n.id) >= 0) shared.selN.push(k); }); paint(); }
      return r;
    }
    // Properties' Reversible tick box for one SBGN-ML process selected alone, under its own rows (withNode): { rid, on },
    // or null where it can be neither (no production, an association, a gate); read once per process and text, as
    // Properties runs with every paint
    var eFor, eForAll;   // eForAll: the lines a field of several was typed for (linesSet), else null
    function __run50() {   // run at start, in order (__start)
    // a line's Properties, one line selected on a map whose format's part has a line's answers (PF_SB.line): Line colour
    // and its ports as yEd gives them, offsets from its glyph's centre (sx, sy at the source, tx, ty at the target), set
    // as a dragged end sets them (setPorts). An end at a process's or gate's port goes with it: shown, not typed.
    // A field applies to the line it was typed for (eFor), also when another line was clicked before it was left
    eFor = null; eForAll = null;
    }
    function propRx() { var f = propFmt(); return f && f.rx ? f.rx.of() : null; }   // the reaction Properties is for ({ rid, on }), else null
    // several reactions selected (CellDesigner's, SBGN-ML's processes), each one that may be reversible: [{ rid, on }],
    // else null. Properties shows their Reversible tick box after the rows they share: ticked when all are, empty when
    // none, neither when they differ; ticked or cleared, all of them in one undo step
    function propRxAll() { var f = propFmt(); return f && f.rx && f.rx.all ? f.rx.all() : null; }
    function rxMany(all) {
      var rs = props.hidden ? null : propRxAll(), f = field('rev');
      if (!rs) return;
      props.querySelector('.m2-ed-prx').hidden = false;
      if (!all && document.activeElement === f) return;
      var n = rs.filter(function (r) { return r.on; }).length;
      f.indeterminate = n > 0 && n < rs.length; f.checked = n === rs.length;
      f.closest('tr').classList.toggle('m2-mixed', f.indeterminate);
    }
    // a reaction's Cardinality, one row per reactant and product by its name (a whole reaction selected: its main line
    // selects all of it), where its part lists them (PF_CD.rx.counts: [{ line, name, value }])
    var pcard, pcardKey;
    function __run51() {   // run at start, in order (__start)
    pcard = props.querySelector('.m2-ed-pcard'), pcardKey = null;
    }
    function rxCounts(rx, all) {
      var c = rx && propFmt().rx.counts ? propFmt().rx.counts(rx.rid) : [];
      pcard.hidden = !c.length;
      if (!c.length) return;
      var key = rx.rid + '\u0000' + c.map(function (p) { return p.line + '\u0001' + p.name; }).join('\u0000');
      if (key !== pcardKey) {
        pcardKey = key;
        pcard.innerHTML = '<tr><th colspan="2">Cardinality</th></tr>' + c.map(function (p) {
          return '<tr><th><label for="m2-ed-pc-' + escAttr(p.line) + '">' + escHtml(p.name) + '</label></th><td><input type="text" inputmode="decimal" class="m2-ed-card" id="m2-ed-pc-' + escAttr(p.line) + '" data-line="' + escAttr(p.line) + '" placeholder="1" spellcheck="false" autocomplete="off"></td></tr>';
        }).join('');
      }
      c.forEach(function (p) { var f = pcard.querySelector('[data-line="' + p.line.replace(/"/g, '\\"') + '"]'); if (f && (all || document.activeElement !== f) && f.value !== p.value) f.value = p.value; });
    }
    // ---------- References and Identifiers (notes/annotation-editing.md) ----------
    // References: PubMed and DOI on the reaction a selection is part of (a reaction's square, one of its lines, a modifier's
    // or a reduced notation's line selected alone). Identifiers: those of a species, a complex's member or a compartment
    // selected alone, the databases offered by its kind (ID_DBS: a protein UniProt and HGNC, a gene or RNA HGNC, a simple
    // molecule, ion or drug ChEBI, a phenotype or compartment GO and MeSH). One row each, those it holds as its own (a
    // reference under bqbiol:isDescribedBy, an identifier of those five under bqbiol:is) with a cross that takes one out,
    // every other link as the file has it (a bqmodel one marked about the map). One box takes what is pasted: IDs, their
    // links or prefixes, several at once; a note by the pointer says what came in. Each Add or cross one undo step. The
    // format's part reads and writes them: refs and ids { of() -> { id, title, kind (ids), items: [{ key, db, val, q,
    // own (refs), about }] }, set(id, add, del) }, keys as db:id (pubmed:19461003, doi:10.1038/nature08124,
    // uniprot:Q15831, hgnc:11389, chebi:CHEBI:15346, go:GO:0016573, mesh:D012345)
    var prefs, prefsKey, prefsRid, prefsFor, prefsNew, REF_DB, ID_DBS, ANN_DB, prefsOpen;   // prefsNew: [the item, the keys just added], shaded a moment where they landed   // prefsOpen: the whole list shown, not its first row and +N (kept from item to item until the page reloads)
    function __run62() {   // run at start, in order (__start)
    prefs = props.querySelector('.m2-ed-prefs'); prefsKey = null; prefsRid = null; prefsFor = null; prefsOpen = false; prefsNew = null; findState = null; findSeq = 0; px = props.querySelector('.m2-ed-pxids'); pxAt = null; pxKey = null; pxList = null; pxSeq = 0;
    REF_DB = { rhea: 'Rhea', pubmed: 'PubMed', doi: 'DOI', uniprot: 'UniProt', hgnc: 'HGNC', 'hgnc.symbol': 'HGNC symbol', chebi: 'ChEBI', go: 'GO', mesh: 'MeSH', ncbigene: 'NCBI Gene', 'entrez.gene': 'NCBI Gene', ensembl: 'Ensembl', refseq: 'RefSeq', 'pubchem.compound': 'PubChem', hmdb: 'HMDB', kegg: 'KEGG', 'kegg.compound': 'KEGG', reactome: 'Reactome', ec: 'EC', 'ec-code': 'EC', taxonomy: 'Taxonomy' };
    ID_DBS = { protein: ['hgnc.symbol', 'uniprot'], gene: ['hgnc.symbol'], molecule: ['chebi'], phenotype: ['go', 'mesh'], compartment: ['go', 'mesh'] };
    // each database: its key's id as checked (identifiers.org's patterns), what a plain value of it looks like, the form
    // said when one is not read
    ANN_DB = {
      pubmed: { ok: /^\d{1,9}$/, say: 'a PubMed ID is digits, as 19461003' },
      doi: { ok: /^\d{2}\.\d{4}\S*\/\S+$/, say: 'a DOI starts 10., as 10.1038/nature08124' },
      uniprot: { ok: /^(?:[OPQ][0-9][A-Z0-9]{3}[0-9]|[A-NR-Z][0-9](?:[A-Z][A-Z0-9]{2}[0-9]){1,2})(?:-\d+)?$/, plain: /^[A-Z][0-9][A-Z0-9]{3}[0-9](?:[A-Z0-9]{4})?(?:-\d+)?$/i, say: 'UniProt is six or ten letters and digits, as Q15831' },
      hgnc: { ok: /^\d{1,6}$/, plain: /^\d+$/, say: 'HGNC is digits, as 11389 or HGNC:11389' },
      'hgnc.symbol': { ok: /^[A-Za-z0-9][A-Za-z0-9_-]*@?$/, plain: /^[A-Za-z][A-Za-z0-9_-]*$/, say: 'an HGNC symbol, as PDPK1 (not the HGNC number)' },
      chebi: { ok: /^CHEBI:\d+$/, plain: /^\d+$/, say: 'ChEBI is digits, as 15346 or CHEBI:15346' },
      go: { ok: /^GO:\d{7}$/, plain: /^\d{7}$/, say: 'GO is seven digits, as GO:0016573' },
      mesh: { ok: /^[CD]\d{6,9}$/, plain: /^[CD]\d{6,9}$/i, say: 'MeSH is D or C and digits, as D012345' }
    };
    px.querySelector('.m2-ed-pxgo').addEventListener('click', pxAdd);
    px.querySelector('.m2-ed-pxfind').addEventListener('click', pxFind);
    px.querySelector('.m2-ed-pxin').addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); e.stopPropagation(); pxAdd(); } else if (e.key === 'Escape') { e.stopPropagation(); pxClose(); V.view.focus({ preventScroll: true }); } });
    px.addEventListener('click', pxClick);
    px.querySelector('.m2-ed-pxfl').addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.stopPropagation(); pxListClose(); } });
    px.querySelector('.m2-ed-pxfl').addEventListener('change', function () { pickSync(px.querySelector('.m2-ed-pxfl')); });
    var pin = prefs.querySelector('.m2-ed-pin');
    var enterAt = 0, pressAt = 0;
    ['.m2-ed-prefh', '.m2-ed-prefl', '.m2-ed-pfold', '.m2-ed-pfind', '.m2-ed-pfrow'].forEach(function (q) { prefs.querySelector(q).addEventListener('pointerdown', function () { pressAt = Date.now(); }, true); });   // the + and the crosses; Find and its list (the box's text is a name, not added)
    pin.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { if (findOn()) { findClose(); return; } pin.value = ''; refsClose(); }   // the row closed, nothing added (the panel's keys then blur it); a Find list open closed first
      else if (e.key === 'Enter' && !e.isComposing) { enterAt = Date.now(); e.preventDefault(); e.stopPropagation(); var R = annNow(); if (R && R.at === prefsFor) refsAdd(); }   // the panel's own Enter (leave the field) not run: the box keeps the cursor while something is left in it   // also when the box is as it was (a database chosen after a refusal)
    });
    pin.addEventListener('paste', function (e) {   // lines pasted kept apart (a text field would join them)
      var t = e.clipboardData && e.clipboardData.getData('text');
      if (t == null || !/[\r\n]/.test(t)) return;
      e.preventDefault();
      var a = pin.selectionStart, b = pin.selectionEnd, v = t.replace(/\s*[\r\n]+\s*/g, ' ').trim();
      pin.value = pin.value.slice(0, a) + v + pin.value.slice(b); pin.selectionStart = pin.selectionEnd = a + v.length;
    });
    pin.addEventListener('focus', function () { var R = annNow(); prefsFor = R ? R.at : null; });   // the item the box was opened for
    var pdb = prefs.querySelector('.m2-ed-pdb');
    pin.addEventListener('change', function () {   // Enter, or the box left with a new value; not when left for the database's list (chosen first, then added)
      var R = annNow(), at = R && R.at;
      if (Date.now() - enterAt < 200) return;   // Enter has added it
      setTimeout(function () { var R2 = annNow(); if (document.activeElement !== pdb && Date.now() - pressAt > 500 && R2 && R2.at === at && at === prefsFor) refsAdd(); }, 0);   // not when a press on a row's cross or the + left the box: the press is done, the box kept
    });
    prefs.querySelector('.m2-ed-padd').addEventListener('focusout', function () {   // clicked away from an empty row: closed (not while Find's list is open: Search online's answers may send the person back to the box)
      setTimeout(function () { var row = prefs.querySelector('.m2-ed-padd'); if (!row.contains(document.activeElement) && !pin.value.trim() && !findOn()) refsClose(); }, 0);
    });
    pdb.addEventListener('focus', function () { var R = annNow(); prefsFor = R ? R.at : null; });
    pdb.addEventListener('change', function () { pin.focus(); });   // back to the box: Enter adds what it holds as the database chosen
    prefs.querySelector('.m2-ed-pgo').addEventListener('click', refsAdd);
    prefs.querySelector('.m2-ed-pfind').addEventListener('click', findRun);
    prefs.querySelector('.m2-ed-pfl').addEventListener('click', findClick);
    prefs.querySelector('.m2-ed-pfl').addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.stopPropagation(); findClose(); } });
    prefs.querySelector('.m2-ed-pfl').addEventListener('change', function () { pickSync(prefs.querySelector('.m2-ed-pfl')); });
    prefs.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('.m2-ed-pplus')) { refsOpen(); return; }
      if (e.target.closest && e.target.closest('.m2-ed-pmore')) { prefsOpen = !prefsOpen; prefsKey = null; refsShow(); return; }
      var x = e.target.closest && e.target.closest('.m2-ed-px'), R = annNow();
      if (!x || !R) return;
      if (!R.api.set(R.id, [], [x.dataset.key])) { prefsKey = null; refsShow(); }
    });
    }
    // + by the heading: the row to add opens, its database the first of the item's it has none of (a reaction's always
    // PubMed, as papers repeat), the cursor in the box; Esc, or leaving it empty, closes it; all read on Enter closes it
    function refsOpen() {
      var R = annNow(), row = prefs.querySelector('.m2-ed-padd'), pdb = prefs.querySelector('.m2-ed-pdb'), pin = prefs.querySelector('.m2-ed-pin');
      if (!R) return;
      var has = R.items.filter(function (x) { return x.own; }).map(function (x) { return x.db; });
      pdb.value = (R.kind && R.dbs.filter(function (d) { return has.indexOf(d) < 0; })[0]) || R.dbs[0];
      row.hidden = false; prefsFor = R.at; pin.focus();
    }
    // ---------- Find (renderers/annotation/find.js, annotate.js findFor and findWrite) ----------
    // Find beside Add, for identifiers: the box's text (empty: the element's label) looked up in the site's name
    // tables. One sure answer is written at once as Annotate writes it, a line under the box saying so; several are a
    // list in a light grey frame, each a tick box, Add writing those ticked (pickRow); a family's ticked under hasVersion;
    // nothing: the start of the text searched. Each write one undo step; the tick also the n other (the format's twins: the
    // same name and kind with no identifiers) ticked by default. findState: { at, res, same } of the list shown
    // Not in the site's tables (nothing, or only names starting with the text): Search online, the kind's database named
    // beside it (online.js; book viewer/annotating-processes-8 and 9), on every site; one press sends the name alone, up
    // to five answers listed as Find's own (proteins ticked, chemicals clicked), the pick's notes line naming the database,
    // its release and the day; no connection or not reached: the button says so. findState also { kind, name, onSay }
    var findState, findSeq;   // set with prefs in its __run
    // every Find list (an element's, Search online's, a process's Rhea): a tick box per candidate, its text the box's
    // label (a click ticks, never writes; the identifier's link opens its page alone), Close and Add at the foot, Add
    // the last, off until a box is ticked; the entries held and a lone candidate come ticked, so Add writes what is seen
    function pickRow(i, body, cur, on) { return '<label class="m2-ed-pfr' + (cur ? ' m2-ed-pfcur' : '') + '" data-i="' + i + '"><input type="checkbox"' + (on ? ' checked' : '') + ' data-i="' + i + '"><span class="m2-ed-pfb">' + body + '</span></label>'; }
    function pickFoot(n) { return '<div class="m2-ed-pffoot"><button type="button" class="m2-ui-text m2-ed-pfx">Close</button>' + (n ? '<button type="button" class="m2-ui-text m2-ed-pfgo">Add</button>' : '') + '</div>'; }
    function pickSync(L) { var b = L.querySelector('.m2-ed-pfgo'); if (b) b.disabled = !L.querySelector('input[type="checkbox"][data-i]:checked'); }
    function pickedRows(L, rows) { return Array.prototype.filter.call(L.querySelectorAll('input[type="checkbox"][data-i]'), function (c) { return c.checked; }).map(function (c) { return rows[+c.dataset.i]; }); }
    function pickJoin(rows) { var u = function (k) { var o = []; rows.forEach(function (r) { (r.write[k] || []).forEach(function (x) { if (o.indexOf(x) < 0) o.push(x); }); }); return o; }; return { is: u('is'), encodedBy: u('encodedBy'), property: u('property') }; }
    function findOn() { return !!findState; }
    function findClose() { findState = null; var r = prefs.querySelector('.m2-ed-pfrow'); r.hidden = true; prefs.querySelector('.m2-ed-pfl').innerHTML = ''; }
    function findSay(at, words) {   // one line under the box (case 1), no frame
      findState = { at: at, said: true };
      var r = prefs.querySelector('.m2-ed-pfrow'), L = prefs.querySelector('.m2-ed-pfl');
      L.className = 'm2-ed-pfl m2-ed-pfsaid'; L.innerHTML = '<div class="m2-ui-note m2-ed-pfh">' + escHtml(words) + '</div>'; r.hidden = false;
    }
    function findRun() {
      var R = annNow(), pf = propFmt();
      if (!R || !R.kind || !pf || !pf.ids) return;
      var text = prefs.querySelector('.m2-ed-pin').value.trim(), at = R.at, seq = ++findSeq;
      findFor(pf.ids.items ? pf : null, R.id, text, warn).then(function (F) {
        var R2 = annNow();
        if (seq !== findSeq || !R2 || R2.at !== at) return;   // another item or another Find since
        if (!F) { findSay(at, 'No match'); return; }
        if (F.res.mode === 'sure') {
          if (findWrite(pf, R.id, R.kind, R2.items, { sure: F.res.write }, [])) { prefsOpen = true; prefsKey = null; refsShow(); }
          prefs.querySelector('.m2-ed-pin').value = '';
          findSay(at, F.res.head);
          return;
        }
        findState = { at: at, res: F.res, same: F.same || [], kind: R.kind, name: text || (F.item && F.item.label) || '', label: (F.item && F.item.label) || '', keys: (F.item && F.item.keys) || [] };
        findDraw();
      });
    }
    function findOff(res) { return !res.online && (res.mode === 'none' || res.typed); }   // the site's tables gave no candidate
    function findAgain(res) { return findOff(res) || !!res.online && res.mode === 'none'; }   // Search online offered: also again after nothing found, the name edited in the box
    function findOnlineRun() {
      var S = findState, R = annNow(), b = prefs.querySelector('.m2-ed-pfong');
      if (!S || !S.res || !findAgain(S.res) || !R || R.at !== S.at) return;
      var seq = ++findSeq, name = prefs.querySelector('.m2-ed-pin').value.trim() || S.label;   // the box as it is at the press (corrected since Find), else the label
      if (!name) return;
      if (b) { b.disabled = true; b.textContent = 'Searching online'; }
      findOnline(S.kind, name, S.keys).then(function (res) {
        var R2 = annNow();
        if (seq !== findSeq || !R2 || R2.at !== S.at || findState !== S) return;   // another item or another Find since
        if (!res || res.mode === 'off') { S.onSay = res && res.offline ? 'Search online: no connection' : res && res.tables ? 'Search online: name tables not reached' : 'Search online: not reached'; findDraw(); return; }
        findState = { at: S.at, res: res, same: S.same, kind: S.kind, name: name, label: S.label, keys: S.keys };
        findDraw();
      });
    }
    function findDraw() {
      var S = findState, res = S.res, L = prefs.querySelector('.m2-ed-pfl'), esc = escHtml, ea = escAttr;
      L.className = 'm2-ed-pfl';
      var off = findOff(res), db = findAgain(res) && onlineDb(S.kind);
      var h = '<div class="m2-ui-note m2-ed-pfh">' + esc(off ? (res.typed ? res.head.replace(/^No match/, "Not in the site's tables") : "Not in the site's tables") : res.head) + '</div>';
      if (off && !res.rows.length && S.name) h += '<div class="m2-ui-note m2-ed-pfw">Names starting with "' + esc(S.name) + '": none</div>';
      if (res.online && res.said) h += '<div class="m2-ui-note m2-ed-pfw">' + esc(res.said) + '</div>';
      h += res.rows.map(function (r, i) {
        var link = '<a class="m2-ed-pfa" href="' + ea(r.url) + '" target="_blank" rel="noopener noreferrer">' + esc(r.db + ' ' + r.val) + '</a>';
        var body = '<span class="m2-ed-pfn">' + esc(r.name) + '</span>' + link + '<span class="m2-ui-note m2-ed-pfw">' + esc(r.note + (r.current ? ' · current' : '')) + '</span>';
        return pickRow(i, body, r.current, r.current || res.rows.length === 1);
      }).join('');
      var R = annNow(), lab = R ? findName(R.id) : '';
      if (S.same.length && res.rows.length) h += '<label class="m2-ed-pfalso"><input type="checkbox" checked class="m2-ed-pfboth"><span class="m2-ui-note">also the ' + S.same.length + ' other ' + esc(lab) + '</span></label>';
      if (db) h += '<div class="m2-ed-pfon"><button type="button" class="m2-ui-text m2-ui-silent m2-ed-pfong" title="Send this name to ' + ea(db) + '">' + esc(S.onSay || 'Search online') + '</button><span class="m2-ui-note">' + esc(db) + '</span></div>';
      h += pickFoot(res.rows.length);
      L.innerHTML = h;
      pickSync(L);
      prefs.querySelector('.m2-ed-pfrow').hidden = false;
    }
    function findName(id) { var i = nodes2.findIndex(function (n) { return n.id === id; }); return i >= 0 ? String(nameNow(i) || '').replace(/\s+/g, ' ').trim() : ''; }
    function findClick(e) {
      var S = findState, t = e.target;
      if (!S || !S.res) return;
      if (t.closest('.m2-ed-pfa')) return;   // the identifier's page, opened by the link alone
      if (t.closest('.m2-ed-pfx')) { findClose(); return; }
      if (t.closest('.m2-ed-pfong')) { findOnlineRun(); return; }
      var R = annNow(), pf = propFmt();
      if (!R || R.at !== S.at || !pf || !pf.ids) { findClose(); return; }
      var both = prefs.querySelector('.m2-ed-pfboth'), others = both && both.checked ? S.same : [], rows;
      if (!t.closest('.m2-ed-pfgo')) return;   // a row's text ticks its box (its label), never writes
      rows = pickedRows(prefs.querySelector('.m2-ed-pfl'), S.res.rows);
      if (!rows.length) return;
      if (rows.every(function (r) { return r.current; }) && rows.length === S.res.rows.filter(function (r) { return r.current; }).length && !others.length) { findClose(); return; }   // the entries it holds, no more: nothing to write
      if (rows.length > 1 && S.res.mode !== 'family') rows = [{ write: pickJoin(rows) }];   // several of a list: all under is, as one pick
      var done = findWrite(pf, R.id, R.kind, R.items, { rows: rows, online: S.res.online || null }, others);
      findClose();
      prefs.querySelector('.m2-ed-pin').value = '';
      if (done) { prefsOpen = true; prefsKey = null; refsShow(); }
    }
    // ---------- a process's Identifiers (fmt.rxIds; renderers/annotation/process.js, annotate.js findProc) ----------
    // Above References, on a process selected alone (its square or one of its lines): its Rhea reaction under
    // bqbiol:is; not on a signalling step (a protein, gene, RNA or complex in or out: fmt.rxIds signal) holding none. + opens the row: a Rhea ID typed and Add, or Find: one sure reaction (an identified catalyst's own,
    // as Annotate writes it) written at once, a line under the box saying so; several, or none from a catalyst, a list
    // of the reactions the chemicals fit as tick boxes, Add writing those ticked in place of the Rhea reactions held, one undo step
    var px, pxAt, pxKey, pxList, pxSeq;
    function pxNow() {
      var pf = propFmt();
      if (props.hidden || shared.svSel || propNodes().length > 1 || !props.querySelector('.m2-ed-pboth').hidden || !pf || !pf.rxIds) return null;
      var R = pf.rxIds.of();
      return R && R.signal && !R.items.length ? null : R;   // a signalling step: no Rhea reaction to offer; one it holds stays shown
    }
    function rheaKey(v) { var m = /^(?:https?:\/\/\S*?rhea[:/])?(?:RHEA:)?(\d{4,6})$/i.exec(String(v).trim()); return m ? 'rhea:' + (+m[1]) : null; }
    function pxShow() {
      var R = pxNow();
      px.hidden = !R;
      if (!R) { pxKey = null; pxAt = null; pxList = null; return; }
      if (R.id !== pxAt) { pxAt = R.id; px.querySelector('.m2-ed-pxin').value = ''; px.querySelector('.m2-ed-pxadd').hidden = true; pxListClose(); }
      var key = R.id + '\u0000' + R.items.map(function (x) { return x.key + (x.own ? '' : '!'); }).join('\u0000');
      if (key === pxKey) return;
      pxKey = key;
      px.querySelector('.m2-ed-pxh').innerHTML = '<tr><th colspan="2">Identifiers<button type="button" class="m2-ui-sign m2-ed-pxplus" title="Add identifiers" aria-label="Add identifiers">' + signPlus() + '</button></th></tr>';
      px.querySelector('.m2-ed-pxl').innerHTML = R.items.map(function (x) {
        var name = REF_DB[x.db] || x.db || 'Link';
        return '<tr title="' + escAttr(name + ' ' + x.val + (x.own ? '' : ', kept as written')) + '"><th>' + escHtml(name) + '</th><td><span class="m2-ed-ppic"><span class="m2-ed-ppicname">' + escHtml(x.val) + '</span>' +
          (x.own ? '<button type="button" class="m2-ui-close m2-ed-pxx" data-key="' + escAttr(x.key) + '" title="Remove ' + escAttr(name + ' ' + x.val) + '" aria-label="Remove">' + signX() + '</button>' : '') + '</span></td></tr>';
      }).join('');
    }
    function pxListClose() { pxList = null; px.querySelector('.m2-ed-pxfrow').hidden = true; px.querySelector('.m2-ed-pxfl').innerHTML = ''; }
    function pxClose() { px.querySelector('.m2-ed-pxadd').hidden = true; pxListClose(); }
    function pxSay(words) { var L = px.querySelector('.m2-ed-pxfl'); L.className = 'm2-ed-pfl m2-ed-pxfl m2-ed-pfsaid'; L.innerHTML = '<div class="m2-ui-note m2-ed-pfh">' + escHtml(words) + '</div>'; px.querySelector('.m2-ed-pxfrow').hidden = false; }
    function pxAdd() {
      var R = pxNow(), pf = propFmt(), f = px.querySelector('.m2-ed-pxin'), v = f.value.trim();
      if (!R || !v) return;
      var k = rheaKey(v);
      if (!k) { warn('A Rhea ID is digits, as 15653 or RHEA:15653.'); return; }
      if (pf.rxIds.set(R.id, [k], [])) { f.value = ''; pxListClose(); }
    }
    function pxFind() {
      var R = pxNow(), pf = propFmt();
      if (!R || !pf) return;
      var at = R.id, seq = ++pxSeq, have = R.items.map(function (x) { return x.key; });
      findProc(pf, R.id, have, warn).then(function (F) {
        var R2 = pxNow();
        if (seq !== pxSeq || !R2 || R2.id !== at) return;
        if (!F) { pxSay('No match'); return; }
        if (F.mode === 'sure') { pf.rxIds.set(at, F.write.is, []); pxSay(F.head); return; }
        if (F.mode === 'none') { pxSay(F.head); return; }
        pxList = { at: at, res: F };
        var L = px.querySelector('.m2-ed-pxfl');
        L.className = 'm2-ed-pfl m2-ed-pxfl';
        L.innerHTML = '<div class="m2-ui-note m2-ed-pfh">' + escHtml(F.head) + '</div>' + F.rows.map(function (r, i) {
          var link = '<a class="m2-ed-pfa" href="' + escAttr(r.url) + '" target="_blank" rel="noopener noreferrer">Rhea ' + escHtml(r.id) + '</a>';
          return pickRow(i, '<span class="m2-ed-pfn">' + escHtml(r.eq) + '</span>' + link + '<span class="m2-ui-note m2-ed-pfw">' + escHtml(r.note + (r.current ? ' · current' : '')) + '</span>', r.current, r.current || F.rows.length === 1);
        }).join('') + pickFoot(F.rows.length);
        pickSync(L);
        px.querySelector('.m2-ed-pxfrow').hidden = false;
      });
    }
    function pxClick(e) {
      var t = e.target, R = pxNow(), pf = propFmt();
      if (!t.closest || !R) return;
      if (t.closest('.m2-ed-pxplus')) { px.querySelector('.m2-ed-pxadd').hidden = false; px.querySelector('.m2-ed-pxin').focus(); return; }
      var x = t.closest('.m2-ed-pxx');
      if (x) { pf.rxIds.set(R.id, [], [x.dataset.key]); return; }
      if (t.closest('.m2-ed-pfa')) return;   // the reaction's page, opened by the link alone
      if (t.closest('.m2-ed-pfx')) { pxListClose(); return; }
      if (!t.closest('.m2-ed-pfgo') || !pxList || pxList.at !== R.id) return;   // a row's text ticks its box (its label), never writes
      var ws = pickedRows(px.querySelector('.m2-ed-pxfl'), pxList.res.rows);
      if (!ws.length) return;
      pxListClose();
      var put = ws.map(function (w) { return 'rhea:' + w.id; });   // the reactions ticked are what it holds after Add
      var del = R.items.filter(function (y) { return y.own && /^rhea:/i.test(y.key) && put.indexOf('rhea:' + (+y.key.split(':')[1])) < 0; }).map(function (y) { return y.key; });
      put = put.filter(function (k) { return !R.items.some(function (y) { return y.key.toLowerCase() === k; }); });
      if (!put.length && !del.length) return;   // the reactions it holds, ticked as they were: nothing to write
      if (pf.rxIds.set(R.id, put, del)) px.querySelector('.m2-ed-pxin').value = '';
    }
    function refsClose() { var row = prefs.querySelector('.m2-ed-padd'); if (row.contains(document.activeElement)) V.view.focus({ preventScroll: true }); row.hidden = true; }   // the map's keys back, none left in a hidden field
    // the selection's references or identifiers, with what the box takes for it (dbs, in the order a plain value is read)
    function annNow() {
      var pf = propFmt(), R = pf && pf.refs ? pf.refs.of() : null, api = R && pf.refs, dbs = ['pubmed', 'doi'];
      if (!R && pf && pf.ids) { R = pf.ids.of(); api = pf.ids; dbs = R && ID_DBS[R.kind]; }
      if (!R || !dbs) return null;
      if (!R.kind && pf.rxIds) R.items = R.items.filter(function (x) { return !(x.q === 'bqbiol:is' && /^rhea:/i.test(x.key || '')); });   // a process's Rhea reaction: shown under its Identifiers, not twice
      R.api = api; R.dbs = dbs; R.at = (R.kind || 'refs') + '\u0000' + R.id;
      if (R.kind) R.items.forEach(function (x) { x.own = idOwn(x.q, x.db ? x.key : ''); });   // a link with no db:id key is shown, not taken out
      return R;
    }
    // an identifier the Identifiers section takes out: any db:id under bqbiol:is (an HGNC symbol, NCBI Gene, Ensembl as
    // much as the five it adds) or under bqbiol:hasVersion (a family's members); one under another qualifier (bqmodel,
    // isDescribedBy) is shown as written
    function idOwn(q, key) { return (q === 'bqbiol:is' || q === 'bqbiol:hasVersion') && /^[\w.]+:\S+$/.test(key || '') && !/^https?:/i.test(key); }
    // the signs of + and the cross, drawn so they sit in the middle of their square
    function signPlus() { return '<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M6 1.5v9M1.5 6h9" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>'; }
    function signX() { return '<svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true"><path d="M2.5 2.5l7 7M9.5 2.5l-7 7" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>'; }
    // a link the format's part read ({ q, link, key }) as a row: key (db:id, or the link where it has none), db, val, about
    function annItem(r) { var c = r.key ? r.key.indexOf(':') : -1; return { key: r.key || r.link, db: c > 0 ? r.key.slice(0, c) : '', val: c > 0 ? r.key.slice(c + 1) : r.link, q: r.q, about: /^bqmodel:/.test(r.q) }; }
    // what was pasted as db:id keys of the databases in dbs: a link (PubMed, doi.org, UniProt, HGNC's, ChEBI's, GO's
    // AmiGO and QuickGO, MeSH's, identifiers.org), a prefix (PMID:, pubmed:, doi:, uniprot:, HGNC:, CHEBI:, GO:, mesh:,
    // urn:miriam:), a plain value read as the database chosen (pick), a DOI's 10. as a DOI; checked by
    // each database's pattern (ANN_DB). bad: what was not read, a value of another database among them
    // pick: the database chosen in the list before the box; a plain value is read as it alone (a link, a prefix or a
    // DOI's 10. still says its own), one that fits another of dbs is said in out.fits
    function refsParse(text, dbs, pick) {
      dbs = dbs || ['pubmed', 'doi'];
      var out = { keys: [], bad: [], fits: [] }, t = String(text).replace(/\b(PMID|pubmed|doi|uniprot|HGNC|CHEBI|GO|mesh)(?!\.)\s*:?\s+(?=\d|[A-Z]\d)/gi, '$1:');
      t.split(/\s+|,(?=\s|\d|$)|;(?=\s|$)/).forEach(function (x) {   // a DOI may hold a semicolon or a comma
        x = x.replace(/^[(\[<"']+|[)\]>"'.,]+$/g, '');
        if (!x) return;
        var m, db = null, v = null, dec = function (s) { try { return decodeURIComponent(s); } catch (e) { return s; } };
        if ((m = /^(?:https?:\/\/)?(?:www\.)?(?:pubmed\.ncbi\.nlm\.nih\.gov|ncbi\.nlm\.nih\.gov\/pubmed)\/(\d+)\/?(?:[?#].*)?$/i.exec(x))) { db = 'pubmed'; v = m[1]; }
        else if ((m = /^(?:https?:\/\/)?(?:dx\.)?doi\.org\/(.+)$/i.exec(x))) { db = 'doi'; v = dec(m[1]); }
        else if ((m = /^(?:https?:\/\/)?(?:www\.|rest\.)?uniprot\.org\/(?:uniprot|uniprotkb)\/([A-Za-z0-9-]+)(?:[\/.?#].*)?$/i.exec(x))) { db = 'uniprot'; v = m[1]; }
        else if ((m = /^(?:https?:\/\/)?(?:www\.)?genenames\.org\/.*?(?:HGNC(?::|%3A)|hgnc_id\/)(\d+)/i.exec(x))) { db = 'hgnc'; v = m[1]; }
        else if ((m = /^(?:https?:\/\/)?(?:www\.)?genenames\.org\/.*?\/symbol\/([A-Za-z0-9_-]+)/i.exec(x))) { db = 'hgnc.symbol'; v = m[1]; }
        else if ((m = /^(?:https?:\/\/)?(?:www\.)?ebi\.ac\.uk\/chebi\/.*?CHEBI(?::|%3A)(\d+)/i.exec(x))) { db = 'chebi'; v = m[1]; }
        else if ((m = /^(?:https?:\/\/)?(?:amigo\.geneontology\.org|(?:www\.)?ebi\.ac\.uk\/QuickGO)\/.*?GO(?::|%3A)(\d{7})/i.exec(x))) { db = 'go'; v = m[1]; }
        else if ((m = /^(?:https?:\/\/)?(?:meshb\.nlm\.nih\.gov|(?:www\.)?ncbi\.nlm\.nih\.gov\/mesh)\/.*?\b([CD]\d{6,9})\b/i.exec(x))) { db = 'mesh'; v = m[1]; }
        else if ((m = /^(?:https?:\/\/)?identifiers\.org\/(?:([\w.]+)[:\/])?(.+)$/i.exec(x)) || (m = /^urn:miriam:([\w.]+):(.+)$/i.exec(x))) {
          db = (m[1] || '').toLowerCase().replace(/^obo\./, ''); v = dec(m[2]);
          var p = /^(CHEBI|GO|HGNC):(.+)$/i.exec(v);
          if (p && (!db || db === p[1].toLowerCase())) { db = p[1].toLowerCase(); v = p[2]; }
        }
        else if ((m = /^(pmid|pubmed|doi|uniprot|hgnc\.symbol|hgnc|chebi|go|mesh):(.+)$/i.exec(x))) { db = m[1].toLowerCase().replace('pmid', 'pubmed'); v = m[2]; }
        else if (/^10\./.test(x)) { db = 'doi'; v = x; }
        else {
          var fit = function (d) { var D = ANN_DB[d]; return d === 'pubmed' ? /^\d+$/.test(x) : !!(D.plain && D.plain.test(x)); };
          if (pick && dbs.indexOf(pick) >= 0) {
            if (pick === 'hgnc.symbol' && dbs.indexOf('uniprot') >= 0 && ANN_DB.uniprot.ok.test(x.toUpperCase())) out.fits.push([x, 'uniprot']);   // a UniProt accession's shape: never taken as a symbol unless written hgnc.symbol:
            else if (fit(pick)) { db = pick; v = x; }
            else dbs.some(function (d) { if (d !== pick && fit(d)) { out.fits.push([x, d]); return true; } return false; });
          } else dbs.some(function (d) { if (fit(d)) { db = d; v = x; return true; } return false; });
        }
        if (db === 'chebi' || db === 'go') v = db.toUpperCase() + ':' + String(v).replace(/^(chebi|go):/i, '');
        else if (db === 'uniprot' || db === 'mesh') v = String(v).toUpperCase();
        else if (db === 'hgnc') v = String(v).replace(/^hgnc:/i, '');
        var D = db && dbs.indexOf(db) >= 0 && ANN_DB[db], key = D && D.ok.test(v) ? db + ':' + v : null;
        if (!key) out.bad.push(x); else if (out.keys.indexOf(key) < 0) out.keys.push(key);
      });
      return out;
    }
    function refsAdd() {
      var pin = prefs.querySelector('.m2-ed-pin'), v = pin.value.trim(), R = annNow();
      if (!v || !R) return;
      var pick = prefs.querySelector('.m2-ed-pdb').value, P = refsParse(v, R.dbs, pick), had = R.items.map(function (x) { return x.key; }), add = P.keys.filter(function (k) { return had.indexOf(k) < 0; }), said = [];
      var got = [];
      if (add.length) got.push(add.length + ' added');
      if (P.keys.length > add.length) got.push((P.keys.length - add.length) + ' already there');
      if (got.length) said.push(got.join(', '));
      if (P.bad.length) said.push('Not read: ' + P.bad.join(' ') + ' (' + (ANN_DB[pick] ? ANN_DB[pick].say : R.dbs.map(function (d) { return ANN_DB[d].say; }).join('; ')) + ')' +
        P.fits.map(function (f) { return '. ' + f[0] + ' looks like ' + REF_DB[f[1]] + ': choose it in the list'; }).join(''));
      pin.value = P.bad.join(' ');   // what was not read stays to be put right, the row open
      if (!P.bad.length) refsClose();
      if (add.length) {   // what was just added in sight: the whole list open, the new rows shaded where they landed, faded after a moment
        prefsOpen = true; var mark = prefsNew = [R.at, add];
        setTimeout(function () { if (prefsNew !== mark) return; prefsNew = null; prefs.querySelectorAll('.m2-ed-pnew').forEach(function (r) { r.classList.add('m2-ed-pfade'); }); }, 1200);
      }
      var sym = add.filter(function (k) { return k.indexOf('hgnc.symbol:') === 0; }), ni = nodes2.findIndex(function (n) { return n.id === R.id; });
      var nm = R.kind === 'protein' && sym.length === 1 && ni >= 0 && !nameNow(ni) ? sym[0].slice(12) : null;   // one HGNC symbol added to a protein with no name names it too, in the same step
      var refused = add.length && !R.api.set(R.id, add, [], nm);
      prefsKey = null; refsShow();
      if (refused) warn('Not added (the file did not take them).');   // said by the pointer (msgs.js), as every result in Properties
      else if (said.length) (P.bad.length ? warn : noteSay)(said.join('. ') + '.');   // a plain note when all was taken in
    }
    function refsShow() {
      var R = !props.hidden && !shared.svSel && propNodes().length <= 1 && props.querySelector('.m2-ed-pboth').hidden ? annNow() : null;   // an icon's rows: none
      prefs.hidden = !R;
      if (!R) { prefsKey = null; if (findState) findClose(); return; }
      var pin = prefs.querySelector('.m2-ed-pin');
      if (R.at !== prefsRid) {   // another item: the box starts empty, saying what it takes; a Find list closed
        pin.value = ''; prefsRid = R.at; refsClose(); findClose();
        prefs.querySelector('.m2-ed-pfind').hidden = !R.kind;   // Find: identifiers only (a name looked up), never references
        var fi = prefs.querySelector('.m2-ed-pfinfo');   // its circled i: the tables' releases (annotate.js tablesDates)
        fi.hidden = !R.kind;
        if (R.kind && !fi.dataset.read) tablesDates().then(function (t) { fi.dataset.info = t || 'The name tables were not reached.'; if (t) fi.dataset.read = '1'; });
        var pdb = prefs.querySelector('.m2-ed-pdb');   // the item's databases, the first chosen (notes/annotation-editing.md, The database list)
        pdb.innerHTML = R.dbs.map(function (d) { return '<option value="' + d + '">' + escHtml(REF_DB[d]) + '</option>'; }).join('');
        pdb.value = R.dbs[0]; pdb.disabled = R.dbs.length < 2;
        pin.placeholder = R.kind ? 'ID or name' : 'IDs or links'; pin.setAttribute('aria-label', R.kind ? 'IDs or links to add, or a name to find' : 'IDs or links to add');
      }
      var key = prefsOpen + '\u0000' + R.at + '\u0000' + R.title + '\u0000' + R.items.map(function (x) { return x.key + '\u0001' + x.q + (x.own ? '' : '!'); }).join('\u0000');
      if (key === prefsKey) return;
      prefsKey = key;
      var order = R.dbs.concat(R.items.map(function (x) { return x.db; })), rows = R.items.map(function (x, j) { return [x, j]; }).sort(function (a, b) { return (order.indexOf(a[0].db) - order.indexOf(b[0].db)) || a[1] - b[1]; }).map(function (r) { return r[0]; });   // grouped by database, the item's own first in the list's order, each group as the file has it
      prefs.querySelector('.m2-ed-pfold').innerHTML = rows.length < 2 ? '' : '<tr><td colspan="2"><button type="button" class="m2-ed-pmore" aria-expanded="' + prefsOpen + '">' + (prefsOpen ? 'Show fewer' : 'Show all ' + rows.length) + '</button></td></tr>';   // under the list, on the left: the total when folded to its first row
      prefs.querySelector('.m2-ed-prefh').innerHTML = '<tr><th colspan="2">' + escHtml(R.title) + '<button type="button" class="m2-ui-sign m2-ed-pplus" title="Add ' + (R.kind ? 'identifiers' : 'references') + '" aria-label="Add ' + (R.kind ? 'identifiers' : 'references') + '">' + signPlus() + '</button></th></tr>';
      prefs.querySelector('.m2-ed-prefl').innerHTML = rows.map(function (x, j) {
        if (!prefsOpen && j > 0) return '';   // a long list folded to its first row, Show all under it opening the rest
        var name = REF_DB[x.db] || x.db || 'Link', tip = name + ' ' + x.val + (x.own ? '' : ', ' + x.q + (x.about ? ': about the map as a model, kept as written' : ', kept as written'));
        return '<tr title="' + escAttr(tip) + '"' + (prefsNew && prefsNew[0] === R.at && prefsNew[1].indexOf(x.key) >= 0 ? ' class="m2-ed-pnew"' : '') + '><th>' + escHtml(name) + '</th><td><span class="m2-ed-ppic"><span class="m2-ed-ppicname">' + escHtml(x.val) + (x.about ? ' <span class="m2-ed-pabout">about the map</span>' : '') + '</span>' +
          (x.own ? '<button type="button" class="m2-ui-close m2-ed-px" data-key="' + escAttr(x.key) + '" title="Remove ' + escAttr(name + ' ' + x.val) + '" aria-label="Remove">' + signX() + '</button>' : '') + '</span></td></tr>';
      }).join('');
      var fresh = prefsNew && prefs.querySelector('.m2-ed-pnew');
      if (fresh) fresh.scrollIntoView({ block: 'nearest' });
    }
    function escHtml(v) { return String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
    function escAttr(v) { return escHtml(v).replace(/"/g, '&quot;'); }
    function cardOf(f) {   // a Cardinality typed: '' for none (1), a number above 0 in hundredths, null for anything else
      var v = f.value.trim(), n = parseFloat(v);
      return v === '' ? '' : n > 0 && n <= 1000 ? String(Math.round(n * 100) / 100) : null;
    }
    function __run52() {   // run at start, in order (__start)
    pcard.addEventListener('change', function (e) {
      var f = e.target, r = propRx(), pf = propFmt(), v = f.dataset && f.dataset.line ? cardOf(f) : null;
      if (!r || !pf.rx.setCount || v === null || !pf.rx.setCount(r.rid, f.dataset.line, v)) propsShow(true);   // not written: the field shows the file again
    });
    field('rev').addEventListener('change', function (e) {
      e.target.blur();   // the editor's keys (undo) work at once
      var r = propRx(), rs = r ? null : propRxAll();
      if (rs) { if (!propFmt().rx.setAll(rs.map(function (q) { return q.rid; }), e.target.checked)) propsShow(true); return; }   // several: all of them
      if (!r || !propFmt().rx.set(r.rid, e.target.checked)) propsShow(true);   // not written: the box shows the file again
    });
    }
    // a line selected alone that its format's part gives Properties (PF_SB.line, PF_CD.line: a colour it reads, null when
    // it has none of its own)
    function propEdge() {
      var f = lineFmt(), k = shared.selE[0];
      return f && f.line && shared.selE.length === 1 && !shared.selN.length && !shared.selP.length && !shared.svSel && edges2[k] && edges2[k].path && (!f.line.colour || f.line.colour(k) != null) ? k : -1;
    }
    // a line's bends, sharp or rounded, on a map whose format keeps them (F.bends: GraphML, SBGN-ML; sbgn_edit rebend,
    // roundedOf): Properties' Bends with Apply to all lines, a line's right-click, a new line rounded when every line on the
    // map is; read from the map's lines, nothing kept beside them. A map with no Properties of its own (GraphML, Layout
    // only) shows a line's Bends alone (PF_LINES)
    function bendsOn() { return on && V.current === map && !!sbJs && !!shared.F && !!shared.F.bends && shared.F.bends(); }
    var PF_LINES;
    function lineFmt() { var f = propFmt(); return f || (bendsOn() ? PF_LINES : null); }
    function lineEl(k) { var el = edges2[k] && edges2[k].path; while (el && el.localName !== 'edge') el = el.parentNode; return el; }
    function lineBendable(k) { var el = lineEl(k); return !!el && sbJs.bendable(el) && !bendLocked(edges2[k].id); }   // yEd's curved edges have no bend style; a circle's own line has the circle's (core.js bendLocks)
    function lineRounded(k) { var el = lineEl(k); return !!el && sbJs.roundedOf(el); }
    function hasBends(k) { return !!edges2[k] && edges2[k].pts.length > 0; }   // a straight line has no bends to draw sharp, rounded or curved
    function linesHere(k) { return shared.selE.indexOf(k) >= 0 ? shared.selE.slice() : [k]; }   // a line's right-click acts on the lines selected with it, else on it alone
    // a line's bends in one word, read from the map as it is: Sharp, Rounded, Curved (yEd's Quadratic curve) or Mixed (a
    // curve with sharp corners kept as point pairs, sbgn_edit bendKinds)
    function bendsWord(k) {
      var pl = edges2[k] && edges2[k].path && edges2[k].path.parentNode;
      if (!pl || pl.localName !== 'QuadCurveEdge') return lineRounded(k) ? 'Rounded' : 'Sharp';
      return edges2[k].pts.some(function (pi) { return twinsOf([pi]).length > 1; }) ? 'Mixed' : 'Curved';
    }
    function kindOf(word) { return { Sharp: 'S', Rounded: 'R', Curved: 'C' }[word] || null; }   // Bends' word as a bend point's kind
    function lineRound(k, v) { return linesRound([edges2[k].id], v); }
    function linesRound(ids, v) { return linesKind(ids, v ? 'R' : 'S'); }
    function linesKind(ids, kind) {   // one undo step, the lines selected kept; false when nothing changed
      var t2 = kind === 'C' ? sbJs.recurve(shared.text, ids, 'C') : sbJs.rebend(shared.text, ids, kind === 'R');
      return keepLines(t2, ids, kind === 'C' ? 'bends curved' : kind === 'R' ? 'bends rounded' : 'bends sharp');
    }
    function keepLines(t2, ids, name) {
      if (!t2 || t2 === shared.text) return false;
      var sel = shared.selE.map(function (j) { return edges2[j] && edges2[j].id; });
      commit(t2, { name: name, ids: ids, then: function () { shared.selE = []; edges2.forEach(function (q, j) { if (sel.indexOf(q.id) >= 0) shared.selE.push(j); }); } });
      return true;
    }
    function allRounded(t) { var B = sbJs.bends(t), ks = Object.keys(B); return ks.length > 0 && ks.every(function (k) { return B[k]; }); }   // a new line follows the map
    function lineOfRx() {   // a line of the one reaction selected (Properties' reaction rows) whose colour is the reaction's, else -1
      var r = propRx(), f = propFmt();
      if (!r || !f.line) return -1;
      var k = edges2.findIndex(function (q) { return q.id.indexOf(r.rid + '|') === 0 && !/\|[mrp]\d+$/.test(q.id); });   // not a line with its own colour
      return k >= 0 && f.line.colour(k) != null ? k : -1;
    }
    // an end the Properties' port fields cannot move: one at no node, or at a process's or gate's antenna (a consumption's,
    // a product's, a gate's input or output: it goes with the process); a modifier's end at a process or gate is free
    function atHub(k, end) { var e = edges2[k]; return (end ? e.t : e.s) == null || hubEnd(k, end) != null; }
    function edgeShow(k, all, r2, rxLine) {   // rxLine: the line of a whole reaction selected (its colour, not one participant's number)
      props.querySelector('.m2-ed-pdef').hidden = props.querySelector('.m2-ed-pall').hidden = props.querySelector('.m2-ed-pstd').hidden = true;
      var e = edges2[k], pl = lineFmt().line, card = !rxLine && pl.count ? pl.count(k) : undefined, bends = !rxLine && bendsOn() && lineBendable(k);
      var now = { ecol: pl.colour ? (pl.colour(k) || '#000000').slice(0, 7).toLowerCase() : '', ewid: pl.width ? r2(pl.width(k)) : '', card: card || '', bend: bends ? bendsWord(k) : 'Sharp' };
      var mixedOpt = field('bend').querySelector('option[value="Mixed"]');
      if (mixedOpt) mixedOpt.hidden = mixedOpt.disabled = now.bend !== 'Mixed';   // shown only for a line that has it
      bendBlank().hidden = true;
      Array.prototype.forEach.call(props.querySelectorAll('.m2-ed-pedge tr.m2-mixed'), function (tr) { tr.classList.remove('m2-mixed'); });   // left by several lines (linesShow)
      var bendRow = bends && hasBends(k), plall = props.querySelector('.m2-ed-plall');
      plall.hidden = !(bendRow || (bends && pl.width && pl.setWidth));   // a straight line gives its width alone
      plall.title = bendRow ? 'Every line on the map takes this line\u2019s bends and width' : 'Every line on the map takes this line\u2019s width';
      ['sx', 'sy', 'tx', 'ty'].forEach(function (a) { now[a] = r2(num(e.path, a) || 0); });
      EROWS.forEach(function (r) {
        var f = field(r[0]);
        var port = /^[st][xy]$/.test(r[0]);
        f.closest('tr').hidden = (port && !pl.ports) || (r[0] === 'card' && card === undefined) || (r[0] === 'bend' && !(bends && hasBends(k))) || (r[0] === 'ecol' && !pl.colour) || (r[0] === 'ewid' && !pl.width);   // the ports as offsets: yEd's, not every format's; a number only on a consumption or production
        if (port) { f.disabled = atHub(k, r[0].charAt(0) === 't'); f.closest('tr').title = f.disabled && hubEnd(k, r[0].charAt(0) === 't') ? 'Fixed on the antenna. Drag the process or gate, or use Turn in its right-click menu.' : ''; }
        if (!all && document.activeElement === f) return;
        if (f.value !== now[r[0]]) f.value = now[r[0]];
        var pk = f.previousElementSibling;
        if (r[2] === 'colour' && !pk.hasAttribute('data-choosing') && pk.value !== now.ecol) pk.value = now.ecol;
      });
    }
    // Several lines selected together, nothing else: the rows they share, as several glyphs' (propsMany). A value they all
    // have is shown; one that differs leaves its field empty on the grey of a mixed row, and a value typed there goes to
    // every line selected in one undo step, an empty field leaving each as it was. The ports' offsets are each line's own
    // place: shown greyed, not editable. Bends: the lines with bend points among them, as the right-click's Make bends.
    // A line with no Properties of its own (a CellDesigner gate's input) keeps no row from the others: it is left out, as
    // a line whose bends cannot be set is from Bends (bentOf).
    var linesMemo;   // [selection, file, bends on, the lines' values]: read once per both, as Properties runs with every paint (linesVals); the file compared by ===, never joined into the key
    function bentOf(ks) { return bendsOn() ? ks.filter(function (k) { return lineBendable(k) && hasBends(k); }) : []; }   // the lines among ks whose bends can be set
    function hundredths(v) { return String(Math.round(v * 100) / 100); }
    function linesVals(sel) {   // each row's values over the lines sel that have Properties (ks among the values; null: a row they do not all have); null when fewer than two have
      var pl = lineFmt().line, key = sel.map(function (k) { return edges2[k] && edges2[k].id; }).join('\u0000'), now = shared.F.beside() || shared.text, bo = bendsOn();
      if (linesMemo && linesMemo[0] === key && linesMemo[1] === now && linesMemo[2] === bo) return linesMemo[3];
      var ks = sel.filter(function (k) { return edges2[k] && edges2[k].path && (!pl.colour || pl.colour(k) != null); }), vals = null;
      if (ks.length > 1) {
        var bent = bentOf(ks), cards = pl.count ? ks.map(function (k) { return pl.count(k); }) : null;
        var port = function (a) { return pl.ports ? ks.map(function (k) { return hundredths(num(edges2[k].path, a) || 0); }) : null; };
        vals = {
          ecol: pl.colour ? ks.map(function (k) { return (pl.colour(k) || '#000000').slice(0, 7).toLowerCase(); }) : null,
          ewid: pl.width ? ks.map(function (k) { return hundredths(pl.width(k)); }) : null,
          bend: bent.length ? bent.map(bendsWord) : null,
          card: cards && cards.every(function (c) { return c !== undefined; }) ? cards.map(function (c) { return c || ''; }) : null,
          sx: port('sx'), sy: port('sy'), tx: port('tx'), ty: port('ty')
        };
        vals.ks = ks;
        if (!EROWS.some(function (r) { return vals[r[0]]; })) vals = null;   // nothing to show (straight GraphML lines): no panel
      }
      linesMemo = [key, now, bo, vals];
      return vals;
    }
    function allSame(vs) { return vs.every(function (v) { return v === vs[0]; }); }
    function propEdges() {   // the lines selected together that Properties shows (linesShow), else []; a whole reaction's are its own (propRx)
      var f = lineFmt();
      if (!f || !f.line || shared.selE.length < 2 || shared.selN.length || shared.selP.length || shared.svSel || propRx()) return [];
      var vals = linesVals(shared.selE);
      return vals ? vals.ks.slice() : [];
    }
    // Glyphs and lines selected together (Select all, an area, Shift-clicks): one row, Line width, for every border and
    // line selected; a width they all have is shown, else the field is empty on a mixed row. A value typed goes to every
    // glyph's border (0.25 to 20) and every line (0.25 to 6, a line's limit) in one undo step; an empty field changes
    // nothing. Glyphs with no border width in the format (a CellDesigner compartment or Unknown, a reaction's square or
    // gate, drawn by its lines) are left out. A format's part gives widths(glyphs, lines, w)
    var bothMemo;   // [selection, file, the row's values], read once per both (it runs with every paint); the file compared by ===, never joined into the key
    function bothNow() {
      var pf = propFmt(), pl = pf && pf.line;
      if (!pf || !pf.widths || !pl || !pl.width || shared.svSel || !shared.selN.length || !shared.selE.length || propRx()) return null;
      var key = shared.selN.join() + '\u0001' + shared.selE.join(), now = shared.F.beside() || shared.text;
      if (bothMemo && bothMemo[0] === key && bothMemo[1] === now) return bothMemo[2];
      var ns = [], ks = [], vs = [], wv = function (w) { return w == null || !isFinite(w) ? '' : hundredths(w); };
      shared.selN.forEach(function (j) {
        var i = pf.node(j), L = i >= 0 && ns.indexOf(i) < 0 ? pf.look(i) : null;
        if (!L) return;
        pNow = L;   // what off() reads
        if (pf.off('width', i)) return;
        ns.push(i); vs.push(wv(L.width));
      });
      shared.selE.forEach(function (k) {
        if (!edges2[k] || !edges2[k].path || (pl.colour && pl.colour(k) == null)) return;   // a line with no Properties (a CellDesigner gate's own)
        var w = pl.width(k);
        if (w == null) return;
        ks.push(k); vs.push(wv(w));
      });
      var r = ns.length && ks.length ? { ns: ns, ks: ks, vs: vs } : null;
      bothMemo = [key, now, r];
      return r;
    }
    function bothShow(b, all) {
      props.hidden = false;
      ['.m2-ed-pnode', '.m2-ed-pedge', '.m2-ed-pdef', '.m2-ed-pall', '.m2-ed-pstd', '.m2-ed-plall'].forEach(function (c) { props.querySelector(c).hidden = true; });
      props.querySelector('.m2-ed-pboth').hidden = false;
      var f = field('awid'), one = allSame(b.vs), v = one ? b.vs[0] : '';
      f.closest('tr').classList.toggle('m2-mixed', !one);
      if (!all && document.activeElement === f) return;
      if (f.value !== v) f.value = v;
    }
    function bothSet() {
      var b = bothNow(), w = parseFloat(field('awid').value);
      if (!b || !isFinite(w) || !propFmt().widths(b.ns, b.ks, w)) propsShow(true);
    }
    function bendBlank() {   // Bends' empty choice, shown while the lines' bends differ
      var s = field('bend'), o = s.querySelector('option[value=""]');
      if (!o) { o = document.createElement('option'); o.value = ''; o.disabled = true; s.insertBefore(o, s.firstChild); }
      return o;
    }
    function linesShow(all) {
      var vals = linesVals(shared.selE);
      props.hidden = false;
      ['.m2-ed-pnode', '.m2-ed-pdef', '.m2-ed-pall', '.m2-ed-pstd', '.m2-ed-plall'].forEach(function (c) { props.querySelector(c).hidden = true; });
      props.querySelector('.m2-ed-pedge').hidden = false;
      EROWS.forEach(function (r) {
        var f = field(r[0]), tr = f.closest('tr'), vs = vals[r[0]];
        tr.hidden = !vs;
        if (!vs) return;
        var one = allSame(vs), v = one ? vs[0] : '';
        tr.classList.toggle('m2-mixed', !one);
        if (/^[st][xy]$/.test(r[0])) { f.disabled = true; tr.title = ''; }
        if (r[0] === 'bend') {
          var mo = f.querySelector('option[value="Mixed"]');
          mo.hidden = mo.disabled = v !== 'Mixed';
          bendBlank().hidden = one;
        }
        if (!all && document.activeElement === f) return;
        if (f.value !== v) f.value = v;
        var pk = f.previousElementSibling;
        if (r[2] === 'colour' && one && !pk.hasAttribute('data-choosing')) pk.value = v;
      });
    }
    // a value typed in Line colour, Line width or Cardinality as it is written: { v }, or null when it is not one
    // (colour: null for black; width: 0.25 to 6 in hundredths, the nearest silently; cardinality: '' for none)
    function lineValue(key, f) {
      if (key === 'ecol') { var c = hex(f.value); return c === null ? null : { v: c === '' || c === '#000000' ? null : c }; }
      if (key === 'ewid') { var w = parseFloat(f.value); return isFinite(w) ? { v: Math.round(Math.min(Math.max(w, 0.25), 6) * 100) / 100 } : null; }
      var n = cardOf(f);
      return n === null ? null : { v: n };
    }
    function linesSet(key, ids) {   // a field of several lines (linesShow): to every one of them, one undo step
      var f = field(key), pf = lineFmt(), ks = ids.map(function (id) { return edges2.findIndex(function (q) { return q.id === id; }); }).filter(function (k) { return k >= 0; });
      if (!pf || !pf.line || ks.length < 2) { propsShow(true); return; }
      if (key === 'bend') {
        f.blur();
        var bent = bentOf(ks).map(function (k) { return edges2[k].id; });
        if (!bendsOn() || !kindOf(f.value) || !linesKind(bent, kindOf(f.value))) propsShow(true);
        return;
      }
      var vals = linesVals(ks), x = f.value.trim() === '' && vals && vals[key] && !allSame(vals[key]) ? null : lineValue(key, f);   // left empty where they differ: each keeps its own
      if (!x || !pf.line.many || !pf.line.many(ks, key, x.v)) propsShow(true);
    }
    function edgeSet(key) {   // one undo step; a field left unchanged or not a number puts the value back
      var live = propEdges().map(function (j) { return edges2[j].id; }), many = key === 'bend' ? live : eForAll && eForAll.join('\u0000') === live.join('\u0000') ? eForAll : null;   // a choice applies at once; a typed value only to the lines still selected
      if (many && many.length) { linesSet(key, many); return; }
      if (key !== 'bend' && eForAll) { propsShow(true); return; }   // typed for several lines no longer selected: nothing written
      var f = field(key), k = key === 'bend' ? propEdge() : edges2.findIndex(function (q) { return q.id === eFor; }), pf = lineFmt();   // a choice applies at once, to the line selected
      if (k < 0 || !pf || !pf.line) return;
      var e = edges2[k];
      if (key === 'bend') {   // Sharp, Rounded or Curved
        f.blur();   // the editor's keys (undo) work at once
        if (!bendsOn() || !kindOf(f.value) || !linesKind([edges2[k].id], kindOf(f.value))) propsShow(true);
        return;
      }
      if (key === 'ecol') {
        var c = lineValue(key, f);
        if (!c || !pf.line.set(k, c.v)) propsShow(true);
        return;
      }
      if (key === 'card') {   // empty or 1: none; not a number above 0: the field shows the file again
        var n = lineValue(key, f);
        if (!n || !pf.line.setCount || !pf.line.setCount(k, n.v)) propsShow(true);
        return;
      }
      if (key === 'ewid') {   // outside 0.25 to 6: the nearest, silently (Border width keeps 20)
        var w = lineValue(key, f);
        if (!w || !pf.line.setWidth(k, w.v)) propsShow(true);   // in hundredths, as shown and written
        return;
      }
      var end = key.charAt(0) === 't', v = parseFloat(f.value), a = end ? ['tx', 'ty'] : ['sx', 'sy'];
      if (atHub(k, end) || !(Math.abs(v) <= 5000)) { propsShow(true); return; }
      var to = a.map(function (q) { return q === key ? v : num(e.path, q) || 0; });
      setPort({ k: k, end: end, n: end ? e.t : e.s, to: to });
    }
    function __run54() {   // run at start, in order (__start)
    PF_LINES = { line: {} };   // a line's Bends alone (edgeShow)
    // the right-click's Make bends rounded or Make bends sharp, over a line of such a map (a line's own items)
    window.m2EditBends = function () {
      if (!bendsOn() || !rclick || ownMenus.some(function (f) { return f(rclick); })) return null;
      var h = hit(rclick), k = h && h.e != null && !h.glyph ? h.e : -1;
      if (k < 0 || !edges2[k] || !lineBendable(k)) return null;
      var ks = linesHere(k).filter(function (j) { return edges2[j] && lineBendable(j); }), bent = ks.filter(hasBends);
      if (!bent.length) return null;   // only straight lines: nothing would change on the map
      var r = bendsWord(hasBends(k) ? k : bent[0]) !== 'Sharp';
      return [r ? 'Make bends sharp' : 'Make bends rounded', function () { linesRound(ks.map(function (j) { return edges2[j].id; }), !r); }];
    };
    // a bend point's right-click: Make bend curved (yEd's Quadratic curve round it) or Make bend sharp, one undo step;
    // a rounded line's other points turn sharp, as a curve holds no rounded corner (sbgn_edit rekind)
    window.m2EditBendKind = function () {
      if (!bendsOn() || !rclick || ownMenus.some(function (f) { return f(rclick); })) return null;
      var h = hit(rclick);
      if (!h || h.p == null) return null;
      var k = edges2.findIndex(function (e) { return e.pts.indexOf(h.p) >= 0; }), el = k >= 0 && lineEl(k);
      if (!el) return null;
      var e = edges2[k], j = e.pts.indexOf(h.p), i = -1;
      for (var q = 0; q <= j; q++) { i++; if (q + 1 < e.pts.length && twinsOf([e.pts[q]]).indexOf(e.pts[q + 1]) >= 0) { if (q + 1 === j) break; q++; } }   // a sharp pair counts as one point
      var id = el.getAttribute('id'), ks = sbJs.kindsOf(shared.text, id);
      if (!ks || ks[i] == null) return null;
      var curve = ks[i] === 'C';
      return [curve ? 'Make bend sharp' : 'Make bend curved', function () { keepLines(sbJs.rekind(shared.text, id, i, curve ? 'S' : 'C'), [id], curve ? 'bend sharp' : 'bend curved'); }];
    };
    // Lay along a circle, over a line: the lines selected with it (else it alone) put on the circle through their ends
    // (one line: through its ends and the middle of its route), Curve points where the circle's tangents cross, one undo
    // step (sbgn_edit circle); again after moving the nodes puts the lines back on the circle
    window.m2EditCircle = function () {
      if (!bendsOn() || !rclick || ownMenus.some(function (f) { return f(rclick); })) return null;
      var h = hit(rclick), k = h && h.e != null && !h.glyph ? h.e : -1;
      if (k < 0 || !lineEl(k) || bendLocked(edges2[k].id)) return null;   // a circle's own line: on its circle already
      var ks = linesHere(k).filter(function (j) { return edges2[j] && !bendLocked(edges2[j].id); });
      if (ks.length < 2 && !hasBends(k)) return null;   // one straight line: no circle through its ends and its middle
      var ids = ks.map(function (j) { var el = lineEl(j); return el && el.getAttribute('id'); }).filter(Boolean);
      return ['Lay along a circle', function () { if (!keepLines(sbJs.circle(shared.text, ids), ids, 'laid along a circle')) warn('No circle fits these lines.'); }];
    };
    props.querySelector('.m2-ed-plall').addEventListener('click', function () {   // every line on the map takes this one's bends and, where Properties shows it, its width; one undo step
      var k = propEdge(), pl = k >= 0 && lineFmt().line;
      if (!pl) return;
      var w = hasBends(k) ? kindOf(bendsWord(k)) : null, all = Object.keys(sbJs.bends(shared.text)).filter(function (id) { return !bendLocked(id); });   // a mixed line gives no one kind to all, a straight line none
      var t2 = !w ? shared.text : w === 'C' ? sbJs.recurve(shared.text, all, 'C') : sbJs.rebend(shared.text, all, w === 'R');
      if (pl.width && pl.setWidth) t2 = sbJs.rewidth(t2, sbJs.edgeIds(t2), sbJs.widthOf(lineEl(k)));
      if (t2 === shared.text) return;
      var sel = shared.selE.map(function (j) { return edges2[j] && edges2[j].id; });
      commit(t2, { name: 'lines alike', ids: Object.keys(sbJs.bends(shared.text)), then: function () { shared.selE = []; edges2.forEach(function (q, j) { if (sel.indexOf(q.id) >= 0) shared.selE.push(j); }); } });
    });
    EROWS.forEach(function (r) {
      var f = field(r[0]);
      [f, f.previousElementSibling].filter(Boolean).forEach(function (x) { x.addEventListener('focus', function () { var ks = propEdges(), k = propEdge(); if (k < 0) k = lineOfRx(); eFor = k < 0 ? null : edges2[k].id; eForAll = ks.length ? ks.map(function (j) { return edges2[j].id; }) : null; }); });
      f.addEventListener('change', function () { edgeSet(r[0]); });
      if (r[2] === 'colour') f.previousElementSibling.addEventListener('change', function (e) { f.value = e.target.value; edgeSet(r[0]); });
    });
    }
    function propListen(r) {
      if (/^[wh]$/.test(r[0]) || r[2] === 'pic') return;   // Width and Height: above; a picture's row: its format's part (its buttons)
      var f = field(r[0]);
      f.addEventListener('change', function () { propSet(r[0]); });
      if (r[2] === 'colour') f.previousElementSibling.addEventListener('change', function (e) { f.value = e.target.value; propSet(r[0]); });
    }
    var EXTRA;
    function __run55() {   // run at start, in order (__start)
    // a colour picker is being chosen in while its input events come, until its change or its blur: only then is its swatch
    // left as it is (its focus alone said so before, and a picker keeps the focus after a choice, so an undo left its
    // swatch in the colour undone)
    document.addEventListener('input', function (e) { if (e.target.type === 'color') e.target.setAttribute('data-choosing', ''); }, true);
    ['change', 'focusout'].forEach(function (t) { document.addEventListener(t, function (e) { if (e.target.type === 'color') e.target.removeAttribute('data-choosing'); }, true); });
    ROWS.forEach(propListen);
    IROWS.forEach(function (r) {   // an icon's rows (iconSet)
      if (r[2] === 'pic') return;   // its Image row: the format's (below)
      var f = field(r[0]);
      f.addEventListener('change', function () { iconSet(r[0]); });
      if (r[2] === 'colour') f.previousElementSibling.addEventListener('change', function (e) { f.value = e.target.value; iconSet(r[0]); });
    });
    // an icon's Image row: Upload and Remove ask the format's part (pf.icon.pic), the file chosen by picChoose
    field('ipic').addEventListener('click', function () { var c = iconNow(), P = propFmt(); if (c && P.icon.pic) picChoose(function (f) { P.icon.pic.set(c[0], c[1], f); }); });
    field('ipic').parentNode.querySelector('.m2-ed-ppicoff').addEventListener('click', function () { var c = iconNow(), P = propFmt(); if (c && P.icon.pic) P.icon.pic.set(c[0], c[1], null); });
    field('awid').addEventListener('change', bothSet);   // glyphs and lines together (bothShow)
    props.querySelector('.m2-ed-pidef').addEventListener('click', function (e) { e.target.blur(); var c = iconNow(); if (c) propFmt().icon.set(c[0], c[1], null); });   // its size back to a new one's
    // a format's part adds rows of its own after Border width, each call after the rows added before (its off() hides them where they do not apply; other parts' off() by EXTRA)
    EXTRA = [];
    }
    function propRows(rows) {
      var last = EXTRA.length ? EXTRA[EXTRA.length - 1] : 'width', at = props.querySelector('.m2-ed-pnode tr[data-k="' + last + '"]'), tmp = document.createElement('div');   // after the rows added before
      tmp.innerHTML = table(rows, '');
      Array.prototype.slice.call(tmp.querySelectorAll('tr')).reverse().forEach(function (tr) { at.insertAdjacentElement('afterend', tr); });
      var k = ROWS.findIndex(function (r) { return r[0] === last; });
      rows.forEach(function (r, j) { ROWS.splice(k + 1 + j, 0, r); EXTRA.push(r[0]); propListen(r); });
    }
    // a picture's row (a format's part adds one: CellDesigner's Picture): v { name, src } or null; its preview, its file's
    // name, and Upload while there is none, Remove while there is one: one button at a time, so the row fits the panel at
    // its default width (240 px); a picture is replaced by Remove then Upload, or by a drop or the right-click. The
    // buttons are the part's
    function picShow(f, v) {
      var box = f.parentNode, img = box.querySelector('img'), nm = box.querySelector('.m2-ed-ppicname'), src = v && v.src || '';
      nm.textContent = v ? v.name.replace(/^glyphs\//, '') : 'none';
      nm.title = v ? v.name : '';
      if (img.getAttribute('src') !== src) { if (src) img.setAttribute('src', src); else img.removeAttribute('src'); }
      img.hidden = !src; box.querySelector('.m2-ed-ppicoff').hidden = !v; f.hidden = !!v;
    }
    // an image chosen for a node (the Image row's Upload, Set image... on the right-click, a background's): one file
    // input for the page, go given the file chosen; a picture's width and height, and a box given its proportions
    var picker, pickFor;
    function picChoose(go) {
      if (!picker) {
        picker = document.createElement('input');
        picker.type = 'file'; picker.accept = '.png,.svg,image/png,image/svg+xml'; picker.hidden = true;
        picker.addEventListener('change', function () { var f = picker.files[0], go2 = pickFor; pickFor = null; picker.value = ''; if (f && go2) go2(f); });
        document.body.appendChild(picker);
      }
      pickFor = go; picker.value = ''; picker.click();
    }
    // a picture's width and height: an SVG's from its own width and height, else its viewBox; a PNG's as the browser reads it
    function picDims(src) {
      var m = /^data:image\/svg\+xml;base64,(.*)$/.exec(src || '');
      if (m) {
        try {
          var tx = new TextDecoder().decode(Uint8Array.from(atob(m[1]), function (c) { return c.charCodeAt(0); })), a = (/<svg\b[^>]*>/i.exec(tx) || [''])[0];
          var w = /\swidth="([\d.]+)(?:px)?"/.exec(a), h = /\sheight="([\d.]+)(?:px)?"/.exec(a), vb = /\sviewBox="\s*[-\d.e]+[\s,]+[-\d.e]+[\s,]+([\d.e]+)[\s,]+([\d.e]+)/i.exec(a);
          if (w && h && +w[1] > 0 && +h[1] > 0) return Promise.resolve([+w[1], +h[1]]);
          if (vb && +vb[1] > 0 && +vb[2] > 0) return Promise.resolve([+vb[1], +vb[2]]);
        } catch (e) { failed("create.js picDims", e); }
      }
      return new Promise(function (res) { var im = new Image(); im.onload = function () { res(im.naturalWidth > 0 && im.naturalHeight > 0 ? [im.naturalWidth, im.naturalHeight] : null); }; im.onerror = function () { res(null); }; im.src = src; });
    }
    function picFitBox(b, d) { var h = b[2] * d[1] / d[0]; return [b[0], b[1] + b[3] / 2 - h / 2, b[2], h]; }   // the picture's proportions, its centre and width kept
    var DEF_KEY;
    function __run56() {   // run at start, in order (__start)
    propRows([['way', 'Orientation', 'select', ['right', 'left', 'up', 'down']]]);   // a tag's (sbOff)
    propRows([['ant', 'Antenna', 'num', ' min="1" max="200"', 'The stick from a process or logic gate to its port, in px from its side']]);   // a process's or gate's (sbOff)
    propRows([['shape', 'Shape', 'select', ['Rectangle', 'Oval']]]);   // a compartment's (sbOff): its outline, kept in the file (sbgn_edit.shape)
    props.addEventListener('keydown', function (e) {   // Enter keeps the value, Esc takes it back; the map's keys stay out of the fields
      if (e.key === 'Enter') { e.target.blur(); e.preventDefault(); }
      else if (e.key === 'Escape') { propsShow(true); e.target.blur(); e.preventDefault(); }   // the value put back first, so leaving the field changes nothing
      e.stopPropagation();
    });
    // Set as default (Newt's): this node's size, colours, border and multimer kept as they are, by kind, in this browser
    // for every map (atlas-edit-defaults), and Style and Colours switched to Custom: Style Custom takes the size and
    // multimer, Colours Custom the fill, border colour and width; a kind with none kept takes From map
    DEF_KEY = 'atlas-edit-defaults';
    }
    function looksKept(key) { try { return JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch (e) { return {}; } }   // the looks kept by Set as default, by kind (a format's own key)
    function defsKept() { return looksKept(DEF_KEY); }
    function defOf(cls) {   // the look a new glyph of that kind gets: the map's (sbgn_edit.defaults), or the one set as default
      cls = baseKind(cls);
      var kind0 = cls;
      if (ACT_UNIT[cls] != null) cls = 'biological activity';   // its size by its unit's kind (sbgn_edit.defaults)
      var D = sbJs.defaults(srcEd(), null, cls, ACT_UNIT[kind0]), kept = defsKept(), k = kept[lookKey(cls, ACT_UNIT[kind0])];   // an activity's fill by its unit where the map has none (sbgn_edit.fillFor)
      D.multimer = false;
      // on an Activity Flow map a plain entity is saved as its activity: its fill as the map's activities of that kind
      // (CaMKII: a protein placed from the PD palette white as its unfilled protein activities, not the Default blue)
      var u = cls !== 'biological activity' && palKind() === 'af' ? sbJs.unitFor(kind0) : null;
      if (u != null) { k = kept[lookKey('biological activity', u)]; var DA = sbJs.defaults(srcEd(), null, 'biological activity', u); D.fill = DA.fill; D.fallback = DA.fallback; if (DA.w !== DA.w0 || DA.h !== DA.h0) { D.w = DA.w; D.h = DA.h; } }   // and its size, where the map's activities of that kind share one
      if (k && !(k.w > 0)) k = null;   // a look kept before sizes were kept as they are
      var st = palStyle(), cm = sbCols();
      if (st === 'default') { D.w = D.w0; D.h = D.h0; }   // Style: Default, the built-in sizes (at the map's scale)
      else if (st === 'custom' && k) {
        if (k.w > 0 && k.h > 0) { D.w = k.w; D.h = k.h; }
        if ('multimer' in k) D.multimer = k.multimer;
        if (k.font > 0) D.font = k.font;   // its name's size with the size
      }
      var kc = cm === 'custom' && !!k;   // Colours: Custom, the look kept
      if (kc) ['fill', 'line', 'width'].forEach(function (q) { if (q in k) D[q] = k[q]; });
      else if (isScheme(cm)) { D.fill = sbFill(cm, u != null ? 'biological activity' : cls, u != null ? u : ACT_UNIT[kind0]); D.line = null; D.fallback = true; }
      else if (cm === 'none') { D.fill = null; D.line = null; D.fallback = false; }
      else if (cm === 'confetti' && cls !== 'compartment' && sbJs.fillFor(u != null ? 'biological activity' : cls, u != null ? u : ACT_UNIT[kind0])) { D.fill = confettiFill(srcEd()); D.line = null; D.fallback = false; }   // entities only: FILL has none for processes, gates and empty sets
      else if (cm === 'confetti' && /^(process|omitted process|uncertain process|association|dissociation|and|or|not)$/.test(cls)) D.line = confettiLine(confettiHues(srcEd())).toUpperCase();   // a process or logic gate white, its outline a line colour of its own (sbcreate.js sbConfLine)
      // a metabolite's activity is placed square, as tall as the others, in either view (in the reduced
      // notation view a circle 40 by 40, not an 80 by 40 stadium; in the SBGN view a square, its palette sign
      // still a rectangle)
      if (kind0 === 'metabolite activity') D.w = D.h;
      return D;
    }
    // Set as default asks the format's part (propFmt().def: sbDef here, cdDef in cdcreate.js), which keeps the look and
    // switches its rows to Custom
    function __run57() {   // run at start, in order (__start)
    props.querySelector('.m2-ed-pdef').addEventListener('click', function () {
      var i = propNode(), pf = propFmt();
      if (i >= 0 && pf.def) palDid([DEF_KEY, CD_DEF_KEY, CHOICE_KEY], function () { pf.def(i); });
    });
    }
    function keepLook(key, all) { try { localStorage.setItem(key, JSON.stringify(all)); return true; } catch (e) { warn('Default not kept in this browser.'); return false; } }
    // Processes and logic gates as two kinds for sizes and antennas (each drawn alike: Apply to all, Set as default, the
    // antenna of new arcs); hubGroup and sbAnts, the kind of a node and every antenna of the map, are in sbcreate.js
    var HUB_KINDS;
    function __run58() {   // run at start, in order (__start)
    HUB_KINDS = { process: ['process', 'omitted process', 'uncertain process', 'association', 'dissociation'], gate: ['and', 'or', 'not', 'equivalence', 'delay'] };
    }
    // the antenna new arcs give a process or gate with no port yet (sbgn_edit.connect's opt.ant), by Style: Standard
    // sizes the standard (sbgn_edit.ANT), Custom the one kept by Set as default, From map (and Custom with none) the one
    // most of that kind have on the map, else the standard
    function antNow() {
      var st = palStyle(), kept = defsKept(), A = sbAnts(), out = {};
      Object.keys(HUB_KINDS).forEach(function (g) {
        var k = kept[HUB_KINDS[g][0]];
        if (st === 'default') { out[g] = sbJs.ANT * stdScale(); return; }
        if (st === 'custom' && k && k.ant != null) { out[g] = k.ant; return; }
        var cnt = {}, top = null;
        nodes2.forEach(function (n, i) { var L = A[n.id]; if (L == null || hubGroup(i) !== g) return; cnt[L] = (cnt[L] || 0) + 1; if (top == null || cnt[L] > cnt[top]) top = L; });
        out[g] = top != null ? +top : sbJs.ANT * stdScale();
      });
      return out;
    }
    // Apply to all of this kind (one process or gate selected): every other of its kind on the map takes its size (each
    // keeping its centre), its antenna and, a gate, its letters' size; Standard size (one or several selected): each
    // takes the standard size, antenna and letters at the map's scale. One undo step each, in one reading of the text
    // (sbgn_edit.fit); the compartments round them grown to hold them, as a resize does
    function stdScale() { var D = sbJs.defaults(srcEd(), null, 'process'); return D.w0 / sbJs.SIZE.process[0]; }   // the map's scale (sbgn_edit.defaults)
    function stdLetters() { return Math.round(sbJs.GATE_FONT * stdScale() * 2) / 2; }

    export function __start() { __run1(); __run2(); __run3(); __run4(); __run5(); __run6(); __run7(); __run9(); __run10(); __run11(); __run12(); __run14(); __run15(); __run16(); __run20(); __run21(); __run22(); __run23(); __run24(); __run25(); __run26(); __run27(); __run28(); __run29(); __run31(); __run32(); __run33(); __run34(); __run35(); __run36(); __run37(); __run38(); __run63(); __run64(); __run65(); __run39(); __run40(); __run41(); __run42(); __run43(); __run44(); __run47(); __run48(); __run50(); __run51(); __run52(); __run54(); __run55(); __run56(); __run57(); __run58(); __run61(); __run62(); }   // the part's statements, in their order
    export { keyName, isScheme, schemeRole, sbFill, SCHEME_MORE, afUnitAt, foldName, limitOn, countOff, multiOk, picChoose, picDims, picFitBox, sitesRow, sitesKept, sitesKeep, noteSays, ARCS, annItem, origAll, cardPress, idOwn, pmap, colsPick, confettiFill, confettiHues, confettiLine, confettiOne, confettiPick, confettiSquares, ddOpen, DEF_KEY, defOf, defsKept, EXTRA, field, freeId, hasMulti, hex, HUB_KINDS, hybOn, iconKeep, iconSpread, innermost, isMade, joinDo, joinPack, joinPlan, packRound, keepLook, keepMapChoice, keepSel, link, linkDown, linkEnd, linkMove, linkPaint, linkUp, lookKey, looksKept, mapCols, moveSays, nameAt, nameOf, pal, PAL_KEY, palBlocks, palDid, palDown, palDrop, palId, palShow, palSigns, palSignsEl, palStore, palStyle, palTake, palUp, placedAt, pNow, propFmt, propNode, propNodes, propRows, props, setSize, sizable, SS, stdLetters, stdScale, styleRow, SV, svAddTo, svAt, svClash, svDelete, svDown, svHold, svIcons, svIconsOn, svIdx, svList, svMarks, svOnly, svParts, svPt, svQ, svR, svSettle, svTwin, svVar, tagTurnT, termScaled, termsFix, textsOf, tool, typeIn, UI };
