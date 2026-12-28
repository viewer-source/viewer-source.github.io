# cdrender: its rules and their reasons

The comments of `cdrender.py`, the Python twin of `cdrender.js`, kept here when the twin was retired: the JavaScript is the one master, and where its comments name a rule by a function (`cdrender.py's clip`
in older comments, `clip` here), its reason is under that name below. A rule changed in the code is changed here in the
same commit. Code quoted beside a reason is the Python of that day; the JavaScript does the same under the same name
(snake_case there, camelCase in the JavaScript).

## Header

```text
A CellDesigner file drawn as CellDesigner draws it: the CD viewer's
CellDesigner view. The rules are read off SVG exports from CellDesigner
(cdviewer/celldesigner/: iNOS, eNOS, ACLY, mevalonate, SREBP, estrogen), the geometry of lines
as the converter reads it (anchors, edit points in the frame of their two ends, added links
joining the main line at 3/8 and 5/8).
```

## attr

- `def attr(s):`: a value between double quotes

## colour

- `def colour(c, default='#000000'):`: aarrggbb -> (#rrggbb, alpha); anything but eight hex digits as none

## counts

a reactant's or product's stoichiometry other than 1 (SBGN's cardinality), by ('r' or 'p', its alias)

- `out[(k, a)] = str(int(n)) if n == int(n) else repr(n)`: as the converter's count_text writes it (2.50: 2.5)

## outline

the shape a line stops at, as a polygon; with drawn (the visual end) a protein's and an ion channel's box with its corners of radius 5 as shape draws them, a truncated protein's left corners so and its cut right end with the notch, an ellipse in steps of 3 at most; without it the plain box (the reaction's square is placed from those ends, as CellDesigner places it)

- `if cls == 'RECEPTOR':`: CellDesigner's receptor: notched at the top, pointed at the bottom

## enter

where the segment Q (outside) -> P first enters one of the shapes (('e', cx, cy, rx, ry) an ellipse, ('r', x, y, w, h) a rectangle), else P: a state variable or unit of information on the way (the shape outline)

## leave

where the segment P (inside) -> Q leaves the polygon, else P

## name_left

the left of a compartment's name (its namePoint x) at the top middle of box: its widest line centred

## name_point

a compartment's name at one of nine places in box (cdrender.js namePoint): its box the membrane's thickness + 5 from a side and + 0.5 from the top and bottom, centred otherwise; on an oval a corner's box has its outer corner on the inner ellipse at 45 degrees; the namePoint is its top left, to 0.1

## name_place_of

which of the nine places a namePoint is at (within 1 on each axis), else None; one: None also where two or more places meet there, so a move or resize keeps the name as it is

## Drawing (class)

- `def box(self, i):`: lines meet the alias's whole box, a multimer's copies included
- `def front(self, i):`: a multimer's front copy, 6 smaller per copy behind it
- `def open(self, e):`: a group of the editor's (GROUPS) for one line, in the lines and in their halo

## The XML, as lxml read it (find, findall)

CellDesigner 4.0's layout read as the later one: SBML Level 2 in any of its versions (4.0 wrote Version 1,
`http://www.sbml.org/sbml/level2`; later versions Version 4), and an annotation holding CellDesigner's elements
straight, with no `<celldesigner:extension>` round them, taken as that extension (ACSN 2.0's archive, 35 maps, was refused
with an AttributeError when the model was not found). The writer keeps such a file in its own layout
(cd_make's older and bare).

## __init__

- `self.extra = {}`: extras(): per alias, what does not depend on its box
a compartment drawn as a picture (MINERVA's glyphs: 'Glyph: glyphs/x.png' in its notes): glyph(path) gives the picture's address, or None; with no glyph every compartment is drawn as lines aliases: id -> (class, box, alias element, species name, identity) where things are drawn, for a viewer's clicks: alias id -> box; reaction id -> lines and square
an image on two or more nodes kept once: its data in <defs> as a <symbol> (100 by 100 units, stretched), each node a <use> at its own box; an image on one node stays an <image> (shared, at the end of svg)

## compartments

The larger drawn under the smaller (by the area of the box). Compartments whose notes give a `Z-Index:` keep the
places the area gave them, taken in the order of their Z-Index, the lower under: MINERVA draws compartments by Z-Index,
not by area (a smaller compartment at -4 is drawn wholly under a larger at -3). A compartment with none stays where
the area put it. Among the open MINERVA zips this changes only AD/UC, where two nerve endings (-2) lie
over two smaller blood vessels (-3).

-- nodes ----------------------------------------------------------------------------

## compartment

one compartment, at its bounds or at box (the editor's live drawing of one growing during a drag: its name moved with its corner, as cd_edit's place() moves the namePoint) the lines in the compartment's colour, black for a near-white one (CellDesigner's PDF exports compared with the SVG exports of other maps) the band between the two lines in the compartment's colour, at a quarter (CellDesigner's opacity 0.498 on a fill-opacity 0.498); the inner corners concentric with the outer ones (radius 20 less the thickness), so the band keeps its width round the corners

## species

top-level complexes first, then the other top-level species, each complex followed at once by what it holds (its
complexes first, then its other members), all in the file's order. So an element added later (a paste, appended to its
list) lies over what was there, the members of other complexes included; before, every complex member came after
every top-level species, and a paste over a complex lay under its members. On the maps of the demo and the test set
(155) no overlapping pair changes place against that earlier order. The Python of the official site keeps the earlier
order; the two differ only where a top-level species and another complex's member overlap.

## node

- `fill, alpha = colour(paint.get('color') if paint is not None else 'ffffffff', '#ffffff')`: a paint that is no colour: white, as none
- `sl = f(a, 'cd:usualView/cd:singleLine')`: the border's width (2 on some maps' complexes)
- `self.open_ = cls == 'ION_CHANNEL' and act is not None and act.text == 'active'`: an active ion channel is drawn open
- `if act is not None and act.text == 'active' and not self.open_:`: active: a dashed outline 4 outside the shape (CellDesigner's PDF)
- `for k in range(n - 1, -1, -1):`: the copies of a multimer behind, offset 6 each, each with its states
- `fe = f(a, 'cd:font')`: the alias's font size, 12 by default; lines 7/6 of it apart
- `mid = x + (fw - 20) / 2 if cls == 'ION_CHANNEL' else x + fw / 2`: an ion channel's name on its body, not its gate

## shape

an unknown entity has no outline in CellDesigner (group labels drawn as unknown entities)

- `if cls == 'ION_CHANNEL' and fill != 'none':`: a channel and its 20 wide gate: touching when closed, apart when open
- `elif cls == 'TRUNCATED':`: a protein whose right end is cut: square corners there, a notch in from the bottom
- The kind drawn is the file's (kindOf: the screen and CellDesigner never differ): a receptor, an ion channel and a truncated protein, which CellDesigner 4 keeps as class PROTEIN with that protein type, drawn in their own shapes
- `elif cls == 'ION':`: a circle of the box's smaller side in its middle (ionBox; CellDesigner's PDF: Ca2+ 46.25 by 36.25 a circle of 36.25), the box kept as the file has it
- `elif cls == 'DRUG':`: a capsule, its ends a fifth of the width deep (16 for 80, 36 for 180 in the PDF), a second outline 4 inside
- `elif cls == 'DEGRADED':`: a circle of 3/8 the box, a slash across the whole box

## states

CellDesigner draws every residue of the protein, an empty circle where the species gives no state a residue's name inside the shape, as CellDesigner 4.4 draws it (its PDF of residues all round four proteins): at the same angle on the outline 9 in, 2 more in from a side the circle sits on, its middle level with that point; left-aligned left of the middle, right-aligned right of it, centred in the middle

## site_name

shown as the file has it, a text of class residue-name (read by tools/truth/minerva_truth.js, E5); a map hiding its sites keeps them in its notes (cd_make sitesOut), so no name is drawn

- `label = st.get('structuralState')`: an ellipse 12 wider than its 10 px text on each side
- `self.text(label, px, py + 3, size=9)`: drawn at 9 (CellDesigner 4.4 PDF); the ellipse is sized from the text width at 10
- `self.text(label.strip(), x + w / 2, uy + 12)`: centred in its box, as CellDesigner (AsthmaMap mast cell PDF)

## centre

-- lines ----------------------------------------------------------------------------

## end

where a line meets alias i: its anchor (linkAnchor in e), else its centre; and whether anchored

- `if side not in ANCHOR:`: no anchor: the centre of the whole box, a multimer's copies included (iNOS's SVG)

## at

anchor side's point on alias i an anchor sits on a multimer's front copy (a large map's PDF from CellDesigner: FTH1 as 12 copies)

- `if self.alias[i][0] == 'RNA':`: on the parallelogram, slant h: along its top and bottom edges, down its
slanted sides (a large map's PDF from CellDesigner: SSE three quarters along the bottom edge)
- `ANTISENSE_RNA`: RNA's places mirrored, on its mirrored parallelogram (the top edge from x to x+w-h, the bottom from
x+h to x+w)

- `if self.alias[i][0] == 'DEGRADED':`: on its drawn circle, 3/4 of the box (AsthmaMap mast cell PDF: no gap)
- `if self.alias[i][0] == 'COMPLEX' and side in ('NE', 'SE', 'SW', 'NW'):`: a corner on the middle of its cut
- `if cls == 'RECEPTOR':`: on the receptor's outline: the top dipping to h/5 at the middle, the
sides ending at 4h/5, the bottom's point at h; quarter points halfway between (CellDesigner's PDF of eight PD map and
COVID-19 map submaps, MINERVA the same). CellDesigner keeps a receptor as class PROTEIN with its protein's type
RECEPTOR, so the kind taken is kindOf's (the alias's [0] and [6]); the edit points are in the frame of the two anchors, so
an anchor on the box moved every bend by up to a fifth of its height
- an ion: on its circle (ionBox), as CellDesigner puts them (an ion of 50 by 25 saved in CellDesigner)
- else: on an ellipse at 22.5 degree steps, on a phenotype's hexagon, else on the box (the converter's rule)

## clip

the line's visual end at alias i: an anchor as it is, else where the line from the centre leaves the shape as drawn (a protein's, an ion channel's and a truncated protein's rounded corners, radius 5: outline with drawn), carried on to that outline where it stops off it in the box (corner_end); on a multimer then where it first meets any copy (whole); then the first state variable or unit of information it meets on its way in (the shape outline)

## whole

a multimer's visual end (the line meets the whole shape, the copies over it, not the front copy alone): where the line, coming from its other end Q, first meets the outline of any copy, from the anchor on the front copy or, with no anchor, from the centre of the whole box. Only the drawn end moves: the port (CellDesigner's anchor on the front copy, at), the shape-only ends the square is placed from and the editor's 16 landing places stay CellDesigner's. CellDesigner itself stops the line at the front copy's anchor, or at the whole box with no anchor (a gap by the back copy's corner); this departs from its look on purpose

## corner_end

an end off the drawn shape but within its box (half a unit round it), as a box corner by a rounded corner or an anchor at one (CellDesigner's NW of a protein is the box's corner): carried on along the line's own way, from its other end Q, to where it meets the drawn outline, at most half the box's shorter side further; elsewhere, or where the way misses the shape, as it is (yrender's corner_end does the same on SBGN-ML and yEd maps). On a single shape and on a multimer's front copy for an anchor; the port, the plain-box ends the reaction's square is placed from and the editor's landing places stay CellDesigner's (a line had ended in the empty space of PRDX5's rounded corner on XpoMap; tests/rounded-ends.js)

## ends

a reaction's visual ends, cut at a multimer's copies (whole) and the state variables once its square is placed from the shape-only ends

## extras

the shapes states() draws round alias i, on every copy of a multimer: residue circles, structural state ellipses, the unit of information's box on the front copy. What does not depend on the box is read once per alias (the editor moves boxes in place, never the states)

## path

dash: False, True (6,4) or a pattern: transcription dash-dot-dot, translation dash-dot (CellDesigner's PDF) a line: no white halo under it (it read as a white tunnel round every line on a map with a background picture); its halo group kept empty, so each line still has the two groups the editor finds

## head

an arrowhead with its tip at T, the line arriving along u; returns where the line stops

- in its line's colour (outline, bar, filled head), the white inside of an open head kept; black written as `#000`. The process square (outline and its mark), a gate (circle and sign) and an association's dot or a dissociation's circles take the colour of their reaction's or gate's line, as CellDesigner's PDF export draws them (acsn-antioxidant-response: grey lines with grey heads and squares, green gate lines with green gates); a modifier's head its own line's colour

- `if kind == 'stimulation-reduced':`: SBGN's open triangle, as yrender's white_delta
- `c = at(6, 0)`: 2 px of white before the outline (CellDesigner's 4.5 left 0.5 px, 1 px not enough), as yrender
- `if kind == 'inhibition':` the bar 4 px back: 3 px of white before the outline (2 px merged with it zoomed out), as yrender

## reactions

- `except Exception as e:`: a reaction this drawing cannot place is left out, said on stderr

## count

a cardinality (the converter's layout.count_box): a box beside the middle of the participant's line (from the species' visual end to the process), a long side along it, above it or right of a line near upright, light grey

## reaction

- `line[0] = self.clip(ra, A, ancA, line[1], True)`: the shape alone: the square's place (ends below)
- `dash = reduced and typ.startswith('UNKNOWN')`: an unknown transition keeps a solid line, a ? in its square
- `if reduced:`: an arc between the entities, its head by type
the main line: reactant to product, the head at the product (and the reactant if reversible)

- `if GROUPS:`: split at the process glyph, each half with its own head

## branched

two entities binding into one (heterodimer association) or one coming apart into two (dissociation): three arms meeting at a point. The point is the last edit point, in the frame of the three species' centres (the first as origin, to the second and the third, not orthogonal); the arms' own edit points come before it, num0, num1 and num2 of them, each in the frame of the point to its species (checked against CellDesigner's PDFs of two large maps). The square sits halfway along segment tShapeIndex of the single arm, its segments counted from the point (to the product of an association, to the reactant of a dissociation: CellDesigner's PDF of the PD map's Glycolysis, MINERVA the same), a dissociation draws two circles at the point.

- `ends = br + bp`: association: reactant, reactant, product; dissociation: reactant, product, product
- `inward = (k < 2) if assoc else (k == 0)`: the line runs from the species to the point
every arm's points in the frame of the point to the species, listed from the point outward (a large map's PDF from CellDesigner)

- `if inward:`: the shape alone: the square's place, the visual end below
- `for seq, inward, al in arms:`: the visual ends, once the square is placed
- `head_here = (not inward) or reversible`: products get a head, reactants too when reversible

## gate_reaction

a logic gate between entities: each input to the gate (its GateMember: anchor and edit points in the frame of input to gate), the gate at its absolute point, a line from the gate to the product, its head by the gate's modificationType (checked against CellDesigner's PDF of Mitophagy)

- `G, gbend = gp[-1], gp[:-1]`: the gate last, bends of its line to the product before it

## gate

a gate: a circle with its sign; in the editor's drawing (GROUPS) a group of its own, its node's id ('<reaction>|g' between entities, '<reaction>|g<n>' for the reaction's modification n), as cd_edit's GraphML

## links_and_modifiers

added reactants and products join the square's segment at 3/8 and 5/8 of its ends' anchors

- `lcol = colour(lc.get('color'))[0] if lc is not None else col`: its own colour and width, as CellDesigner keeps one for each
modifiers end at the point of the square targetLineIndex names the gate at the last point (absolute); points before it bend its line to the square, in the frame of gate to square (CellDesigner's PDF of Mitophagy) the input's own entry (same alias, the gate's modificationType): its anchor and bends, in the frame of input to gate (Mitophagy PDF); without one, a straight line from the centre

- `if own is not None:`: as cd_edit's edge from the input to the gate
the process glyph: a 10 px square along the line, over the lines

- `if mark:`: Times bold 10, upright

## texts

the free texts of visible layers, left aligned in their box and centred in its height (the CellDesigner legend); a line such as BackgroundColor=#D7EDFF is a setting, not text

## on_border

the point of the box's border at residue angle a (radians, y up), as CellDesigner places state circles

## render_hits

the drawing and where its parts are: aliases (id, species, class, box) and reactions (id, lines, square), for a viewer that opens what is clicked

## At the module level

- CLASSES (set by the viewer's build): each species' fill and name get the class c-<role> and t-<role> of yrender's
- --roles beside their colours, so a colour scheme (the viewer's Settings, Map colours) can recolour them; off, the
- output is unchanged. Compartments keep their colours (their lines are drawn in it too).
- GROUPS (set by the viewer's editor): each compartment and alias in a group of its own (data-n, its id), each line of a
- reaction with its heads in one (data-e: <reaction>|a reactant to process glyph, |b process glyph to product, |m<i> a
- modifier, |r<i> and |p<i> an added reactant or product; its white halo in a group of the same name), the process glyph
- in one (data-n <reaction>|proc), the main line split at the glyph, the whole in <g transform="translate(0,0)">: so the
- editor moves each part while a drag runs. Off, the output is unchanged.
- Helvetica's widths (Arial's metrics), per 1000 of the font size, for characters 32 to 126
- a reduced notation's head by its type; a gate reaction's by its modificationType, else as a reduced type's
