# yrender: its rules and their reasons

The comments of `yrender.py`, the Python twin of `yrender.js`, kept here when the twin was retired: the JavaScript is the one master, and where its comments name a rule by a function (`yrender.py's clip`
in older comments, `clip` here), its reason is under that name below. A rule changed in the code is changed here in the
same commit. Code quoted beside a reason is the Python of that day; the JavaScript does the same under the same name
(snake_case there, camelCase in the JavaScript).

## Header

```text
Draw a yEd GraphML map (SBGN palette) as yEd exports it: SVG at 1:1 with a 15 px margin,
PNG at 2:1 with an 8 px margin.
The vocabulary is closed: a node type, style, shape, arrow or option not listed below stops
the script with a list of what it cannot draw, and nothing is written.
Rules read from yEd's own exports of the website maps:
 - shapes: Macromolecule corner radius 12 (style 'radius'), Complex corner cut 15 ('radiusX',
   'radiusY'), NucleicAcidFeature bottom radius 12, Phenotype indent h/4, round rectangle 4
   (a compartment read from SBGN-ML: 16, COMPARTMENT_R, the viewer's one standard),
   multimer (mcount 2): a second outline 6 px down and right, behind the node
 - labels: the GraphML keeps each label's box; the text block (ascent and line height as yEd
   measured them, Dialog being Lucida Grande on a Mac) is centred in it inside the insets
 - state variables and units of information are label icons (a node kept in Resources),
   centred in the label box
 - edges: from port to port through the bends, cut at the node's shape outline (its shape with its state
   variables and units of information: visual_end); soft bends are
   quadratic curves cutting 10 px (at most half a segment) on each side of the bend
 - arrows: tip on the outline; every white head's outline (triangle, circle, diamond) lies inside its shape, so its
   outer size is the shape's and its outer tip is on the outline as a filled head's;
   the line stops where the arrow head covers it. A catalysis circle or an
   inhibition bar cut at the outline, or with its port on it, is moved back along its line until 2 px (the circle)
   or 3 px (the bar) of white part it from the outline, also when it comes in at a slant (a head touching the outline
   reads badly, and a bar on it almost disappears, at 2 px too when zoomed out; 1 px is not enough for the circle);
   a port 1 px or more outside the node's box, as hand-made gaps, as given; a port inside the box but off a rounded or
   cut outline (a box corner) carried on to the outline (corner_end). The file is never changed, only the drawing
 - an arc goes behind its own nodes (a bend or an antenna's tip inside a node would draw the line across
   it, to its middle): it starts where it first leaves its source and stops where it last enters its target;
   a stick whose tip lies inside a node joined by an arc at that port stops on that node's outline, and that arc runs along
   the stick between the two outlines (a product keeps its arrowhead); nodes inside one another as before
 - PerturbingAgent: the Phenotype's hexagon turned inside out, its points indented h/4 (the SBGN
   learner's card); white_diamond (modulation) 16 long and 12 wide like white_delta; a QuadCurveEdge drawn as a
   polyline with soft bends (yEd's spline is close to that at the card's straightness 0.1)
 - association and dissociation: a Process whose node property SBGN class says so (yEd has
   neither) drawn as SBGN's filled circle or circle in a circle (the inner one 0.6 of the outer), the generic square
   kept beside it in a g of class sbgn-generic (display none), the circles in a g of class sbgn-association or
   sbgn-dissociation, so a page can show either; the arcs end at the square's outline as before
 - ports (SBGN ports, not bend points): a Process (any SBGN class) or an Operator (logic
   gate) gets a stick on each side that has an arc at it (the second grows only with a link), ANTENNA (10 px from its side, whatever its size: the
   editor's antenna), drawn beside the glyph. Port one:
   where a consumption or a gate's input ends (an arc without arrows between a hub and an entity, whichever way it
   was drawn). Port two: where every other arc leaving the hub starts (a product, a gate's output; with nothing
   coming in, each takes the nearer port: reversible). The axis runs from the mean of the arcs' near points coming
   in to that of those going out (with nothing coming in, along the leaving arcs' spread), horizontal unless
   steeper (a gate: from its centre to what it controls: its output turned back otherwise), as the
   converter puts SBGN-ML's ports; ports the map gives (an arc's end outside the glyph, as the
   converter keeps SBGN-ML's own: each tool's antenna length) are drawn where they are. Bends lying on a stick (the bend points that drew antennas
   in older files) are left out; modifiers end on the glyph's outline as before; arc labels keep yEd's anchor point
 - UnspecifiedEntity drawn as an ellipse, dashed lines as dashes 6 and gaps 2 times the line width
   (checked against a yEd export: same shapes)
 - edge labels: placed from the edge's first point (anchor and up vector when rotated,
   turned half round when upside down)
 - the image spans the nodes and their labels; edges are painted after every node, so an edge crossing a node
   is drawn over it (SBGN PD 4.2.2; yEd's export paints each after the top-level block holding its later end)
--roles (the website's /colours/ page): every fill gets the class c-<role> of the node it draws
(ROLE below; label boxes, units of information, state variables and white arrow heads c-white),
every text t-<role> of the fill it sits on (t-page outside any node), in place of their colours;
lines, borders and filled arrow heads get no colour, so they take the root's (the page's Lines).
Node fills are opaque then (a node without fill gets one), label backgrounds keep their transparency.
```

## role

the /colours/ role of a node: its realizer's tag, yEd style (or shape) and fill

- `return 'white'`: a label on its own box
- `return 'complex'`: one without members

## color

'#RRGGBB' or '#RRGGBBAA' -> (rgb, opacity); a gradient's ('#C1>#C2') its first colour

## ink

a line's colour; with roles none, so the root's

## area

a fill's colour; with roles its class (and its transparency unless opaque)

## grad_fill

yEd's gradient fill (`y:Fill` `color2`, the converter's reading of an SBGN-ML linear gradient): `color` at the
shape's top left corner to `color2` at its bottom right, in the page's units (`userSpaceOnUse`), so on a shape wider
than high the colours change mostly across it, as on the SBGN website's colour example of the neuro-muscular
junction (measured: about 26 degrees on a 64 by 32 box); a definition per shape beside it, its id from its colours and
place. With roles (a style's colours) a gradient is drawn in its role's colour, as any fill; anywhere else (a
border, a line) a two-colour value is drawn in its first colour.

## white

a white arrow head's fill

- `K = 0.5523`: cubic approximation of a quarter circle

## round_rect

quad: yEd's quadratic corners; otherwise circular corners (cubic curves)

## oval

an ellipse of any proportions, four cubic curves

## hexagon

- `if inward:`: perturbing agent: the points go into the box

## inside

even-odd test

## clip

where the segment from outer to port first meets the node's outlines (a multimer has two); the port itself when it lies outside them. crossed: any outline the segment crosses counts, the port inside it or not (a state variable on the way)

## behind

an arc goes behind the node it starts at (a bend or an antenna's tip inside the node would draw the line across it, to its middle): the leading points inside the node's outline are dropped and the line starts where it first leaves it. None when every point lies inside (nested nodes, or a port inside the node: edge_svg)

- `if k == 0:`: the end itself outside the shape: as visual_end gives it (a state variable on the way still stops it)

## tag_way

- `def tag_way(props):`: yrender.js's tagWay: yEd's plain (right) and inverse (left), and orientation up, down, left, right

## tag_shape

- `def tag_shape(x, y, w, h, way):`: a box with a point 3/8 as deep as the box across it (Newt's), the angle kept on resize

## outline

- a compartment of a map read from SBGN-ML (render(sbgn=True), a group node of shape roundrectangle): corner radius
  COMPARTMENT_R, 16, the viewer's one standard; a yEd file's own round rectangle, group or not, keeps yEd's 4
- `return rect(x, y, w, h)`: Process, Submap, UnitOfInformation, rectangle; yEd's plain ellipse (a ShapeNode of type ellipse) the oval of its box, its flowchart terminator (GenericNode com.yworks.flowchart.terminator) a box with ends rounded by half its smaller side, as yEd draws them in another tool's GraphML

## paint_layer

- `def paint_layer(node):`: 0 a compartment (a group not a complex), 1 a complex, 2 any other node (read_graph)

## text_lines

the label's text in its box (x, y, w, h absolute); text: drawn in place of the label's own

- `y0 = y + top + (h - top - bottom - len(lines) * lh) / 2`: text block centred in the box

## label_place

the label's box (absolute). A smart label model places it as yEd does on loading (label point on node point, plus offset), so a GraphML edited by a script draws as in yEd; a label without size is centred on that point, its height from the font. An internal label (t, tr, bl, c ...) sits at its model position inside the node, as yEd puts it on loading, so a node resized by a script keeps its name inside. Other labels: the box yEd saved.

## compName

a compartment's own name (a group that is not a complex; an internal label with no background or frame): at its place
(tl, t, tr, l, c, r, bl, b, br), its text half its font size in from the inner edge of the border line on every side of
the place, measured to the text (its width by Helvetica's widths, Arial's too; its top at the capitals, its bottom at
the last line's baseline); a name too wide for a side centred across, too tall for a row centred down. The label's
border distance and box are not used: a name read off an image kept the image's distance from the border, the same
distance was used sideways, and the text was centred in a box of estimated width, so names at the same place stood at
different distances (Insulin signalling: 67 and 44 from the right). sbgn_edit's nameInk is the same rule for the
editor (NAME_W kept the same, tests/compartment-names.js).

## on_outline

p within eps of the outline poly (a port written on the outline, which the flattened outline may leave a hair outside or inside)

## visual_end

the visual end: where the line from outer to port first meets the node's shape outline, its shape with its state variables and units of information (the line stops at a state variable on its way, never crossing it to the shape behind); a port on the outline counts as inside, so a port on the far side of the shape is reached where the line first meets it, never across the node

## corner_end

a port off the node's shape but inside its box (the box round all its outlines, a multimer's two together; 0.5 of
slack): the line is carried on to the outline, as a corner port belongs on the border. A box corner lies outside a
rounded, cut or slanted outline, and yEd, the converter and typed numbers put ports there; drawn as given, the line
stopped short with a gap (COX-1 in Aspirin, the source port 40, -16.72 in its rounded top right corner; the
Glycolysis maps' arrowheads short of a metabolite's round end). Where the line crosses the shape on its way, it ends
where it first meets it, as a far-side port. Otherwise it goes on along its own way from the port to the outline, so it
stays straight; when that way misses the shape within the box, towards the node's centre (Newt draws every line at an
entity so, aimed at its centre and cut at its outline). A port outside the box stays a hand-made gap, as before.
Measured on the site's data when it was made: 90 lines in 39 drawings moved, 68 by less than 3 px, the most 9.5 px, each a
corner gap closed.

## icon_svg

a state variable or unit of information kept as a label icon, centred in the label box; its outline added to aux, part of the node's shape outline

On a map from SBGN-ML its border and its text take its glyph's border colour and the colour of the glyph's name (the SBGN-ML reader keeps no colour of their own); its fill stays white. An activity's unit the same. A CellDesigner map keeps CellDesigner's black residues and units.

A state variable with its site (P@Y) is drawn once, as the file writes it: a map shows or hides its sites in its file (the edit panel's Show sites), never by a reader's setting.

## drawn

the text centred in the icon, as yEd sizes the label to it: a stored box left wider than the text (P@T456 cut to P) cannot push it out

- `while len(lines) > 1 and not lines[-1].strip():`: as text_lines drops them

## __init__

- `self.nodes = {}`: id -> dict(geo, polys, svg)
- `self.order = []`: paint order: ('n', id), ('e', element)
- `self.boxes = []`: nodes, node labels and edge bends: the image spans them
- `self.ports = {}`: hub id -> (port one, port two, has arcs coming in)

## link

- `k = re.sub(r'[\t\n\r]', '', u)`: a browser reads java\tscript: as javascript:
- `return u`: a web address or a relative one, never a script

## read_graph

nodes depth first, groups before their members; parent: the role of the group they are in. Among the nodes of one graph, compartments (any group but a complex) first, complexes next, the rest last, each kind in the file's order, so a compartment lies under everything in its graph and a complex under the glyphs beside it (a complex always behind its proteins, a compartment always behind everything else); the edges keep their places among the nodes bends outside every node (links routed in lanes below a cell) count for the image, else they would be cut off

## read_node

a node drawn without fill (SBGN-ML has none) takes its role's colour too; a glyph of an SBGN-ML file with no fill is white, not transparent (an edge behind a transparent glyph shows through it), compartments stay transparent; a yEd GraphML node with no fill stays as yEd draws it the generic square white as every process (Newt fills an association dark grey)

- `aux = []`: the outlines of its state variables and units of information (visual_end)
- a biological activity (the node property SBGN class, as sbgnml.read keeps it) whose shape is an entity's is drawn as
  SBGN draws it: a sharp-cornered rectangle, with one unit of information in its entity's shape (the property SBGN
  unit, none for a protein's activity with no unit): the file's unit icon where it has one (its text), else where the
  file put a unit with no text (SBGN unit at), else at actUnitBox. Off when the caller asks (render(activities=False):
  the editor's plain look, where an activity keeps its entity's shape as yEd draws it)
  An activity is one rectangle, a multimer's too (no second outline). Its node's group is marked data-act, so the
  editor's plain look never takes such a picture (view mode's) as its own drawing
the text's role: of the fill under its start, the label's box, the node or the group

## images

A node drawn as an image (opt.images: a function from the node's id to the image's address, or nothing): the image
stretched over the node's box in place of its outline, a multimer's second outline too, as MINERVA draws a picture on
an element and as the SBML Render package's Image fills its box (width and height 100%). What the glyph says stays
drawn over it: its name, its clone marker, its state variables and units of information; its lines end at its
outline as without the image, so a catalysis or an inhibition reads the same, but a multimer's at its own box: the
copy behind is not drawn, so a line ending on it would stop short of the image. A process and a logic gate take none.
The editor gives the addresses from the SBGN-ML file's render styles (sbgn_edit imagesOf), the build the same from
the SBGN-ML file beside the GraphML (render.js).

A background image under the whole map (opt.images.background, its box [x, y, w, h] in map units, its address the
function's answer for the id `#background`): drawn first, under every compartment, stretched to its box, in a group
`data-bg` of its own (no data-n: no node), taking no pointer events, so a press on it is a press on the empty map; its
box counts for the picture's size. SBGN-ML has no element for it: the map's drawing extension keeps it (sbgn_edit
imagesOf).

## clone_svg

SBGN PD's clone marker (L1 V2.1, 2.3.3 and 3.5.3): a band over the lower 30 % of the glyph, inside its outline (`below0`
clips each outline polygon to the part under the band's top, Sutherland-Hodgman), filled with the map's clone colour
(node property SBGN clone colour, else `#BDBDBD`, a grey without transparency; `#RRGGBBAA` gives fill-opacity), then
the outline stroked again over it so the band never hides the border; a label (SBGN clone label) in black, centred in
the band. A multimer's copy behind gets its own band, 6 px lower, and only its outline under that band is stroked again (its upper part lies under the front glyph). Everything in `<g class="sbgn-clone">`, so a page can hide the markers by one rule (Settings, Clone markers).
Not on processes, logic gates or compartments; read from the node properties SBGN clone, SBGN clone label and SBGN
clone colour (YMap's `clone` table, `cloneOf`).

## actUnitBox

an activity's unit of information where none is placed: sbgn_edit.afUnitBox copied (its master; a test keeps them alike): at
the top right, 0.3 of the activity's height, twice as wide (a simple chemical's as high), wider for its text

## actUnit

an Activity Flow biological activity's unit of information (SBGN AF 1.2, 2.3.1): its entity's shape (a protein's rounded
rectangle, a simple chemical's stadium, a gene's cut corners, a complex, an unspecified entity's ellipse, a perturbing
agent), white, the activity's line, its text if any centred in it. The outline joins aux, its box the image's boxes

## ends

how an arc meets a hub at its source and at its target: 'in' (port one), 'out' (port two) or None (a modifier, or no hub). An arc without arrows between a hub and an entity is a consumption whichever way it was drawn (yEd's maps draw some from the process); between two gates, the source's output, the target's input (an equivalence gate's output is a plain line too: always its output)

## hub_ports

the two ports of every process and gate (the header's ports), their sticks put beside the glyph

- `ins, outs, given, near, lead = {}, {}, {}, {}, {}`: near: (hub, 'in' or 'out') -> the nodes whose arcs use that port
- `def mean(q):`: added in order (not sum(), which compensates since Python 3.12): as yrender.js adds

## turn

Processes on their line (the editor's Put on line, Settings, Proposed extensions, Process on its line, book page viewer/process-on-line-2). A process whose
style property `com.yworks.sbgn.style.bead` is set, with both ports given (offsets outside its box), has its square
turned along port one to port two round its centre, its outline with it, so lines and antennas stop at the turned
edges. A text inside it (the uncertain process's question mark) stays level. Read only from the property, never from
slanted ports alone: 193 processes of the data repository's maps have a slanted given port and keep their level
square. A GraphML map's own file ends its two lines where they meet the level box's outline (yEd draws no antennas,
so its lines touch the square there). A bead's end is given wherever it lies (a short antenna's tip on a slant stays
inside the box's sides). On a map not made from SBGN-ML (opt.sbgn false), an end on or inside the level outline is
read as such and its port put at the antenna's tip along the line, half the width and 10 (the editor's antenna) from
the centre; one such end alone (the other line reconnected in yEd) is not taken, the antennas level as any process's.
On a map made from SBGN-ML the ends are the tips, taken as they are. The workbench's frozen Python copy
takes the property too and turns the square (its lines run to the turned outline, it draws no antennas).

## rings

The circles of Make a circle (the editor's circles.js): a centre, a radius and member node ids, given as opt.circles (the
editor, from the file as it is now; an SBGN-ML map keeps them in its drawing extension, not in the GraphML drawn) or
read from the graph's property Circles (a GraphML map's own, and the GraphML made from an SBGN-ML file: sbgn_edit
circlesIn). The circle is drawn perfect, whatever points the file holds for other tools (points every 15 degrees with
control points, which other tools draw as their own approximation, about 1 unit off):
- a line between two members of one circle, its two ends on the circle within 2 units and its bend points where the
  circle's tangents cross (outside it by at most r / cos 22.5 degrees), is drawn along the circle itself, in pieces of
  about 2 units, from its start to its end the way its middle bend point lies (a loop of two: one line each side);
  its pieces inside a node dropped up to the last one, so its visual end is cut on the piece that crosses the outline;
- a process member whose two antenna tips lie on the circle has its antennas bent along it: from the tip along the
  circle to where the circle meets its square, so the circle runs on through the process; where it misses the square,
  the antenna stays straight. An antenna is bent only where its line leaves the tip along the circle: the line's next
  point (its first bend or control point, else the node at its other end) nearer the circle's tangent at the tip than
  the square's axis, and within 15 degrees of the tangent; with several lines at a tip, the one leaving nearest the
  tangent decides. Otherwise the antenna is straight, in line with its line (a member taken off the circle, its line
  plain; a level line to a node off the circle), from the middle of its side to its tip. The editor places a process
  with its side middles on the circle: a side holding one of the circle's own lines has its tip on the circle 10 of arc
  further on (bent), any other its tip on the square's axis 10 past the side, up to about 2.1 off the circle (straight);
  a tip on the circle is taken back 10 of arc to its side middle before the square's axis and turn are read from the
  two tips (a bent antenna's tip alone lies a little inward of the axis). A process counts as on a circle with both
  tips within 2.5 of it; an antenna is bent only from a tip on it within 0.05. Antennas on a circle: bent or straight,
  and A process's side middles on the rail, in the viewer's book;
- such a process is turned with the circle at its own angle (a process at any angle, the editor's Make a circle step
  6): its square rotated round its centre by its tips' angle less the nearest quarter turn, so under an eighth either
  way; under a quarter of a degree it is drawn level, so the four places where the circle runs level or upright draw as
  before. Its ports are taken where the file puts them when both lie on its circle on a slant (as a process on its
  line's), and the turn is handed to the editor with them (`ports[id].turn`, the unit vector);
- anything else, a member moved off its circle included, is drawn as before. The file is never changed by this.

## lead

- `lead.setdefault(s, []).append(bends + [self.mid(t)])`: its points, for the stick it leaves from

## mean

- `if n['kind'] == 'Operator' and O:`: a gate faces what it controls, its inputs behind it
- `elif I:`: from what comes in to what goes out
- `elif len(O) > 1:`: nothing comes in (reversible): along the spread of the leaving arcs
- `if gin and gout and math.dist(gin, gout) < 2:`: both in one place (a file's slip): computed instead
- `if gin or gout:`: the file's own ports (SBGN-ML's, through the converter), a missing one mirrored
- `if not I and not O:`: no arcs: a bare glyph, its antennas grown by its first arc
a stick is part of its glyph: the glyph's border colour and width, never the lines' (one source, as SBGN-ML styles the process glyph; lines of several widths or colours at one port need no rule) a stick only where an arc is attached (the second grows only when another link is attached to it): port one with an arc coming in, port two with one leaving; nothing coming in (reversible), each leaving arc on the nearer port, as edge_svg puts it

- `q = next(p for p in q if p is q[-1] or not self.on_stick(nid, p))`: bends on a stick left out first, as edge_svg
- `d1 = self.stick_end(nid, e1, one, n_in + ([] if I else n_out))`: reversible: a leaving arc may take either

## stick_end

a stick whose tip lies inside a node joined by an arc at that port goes behind that node: it stops on the node's outline, the nearest such stop to the glyph (not when the glyph itself is inside the node: nested)

## given

an arc's end the map puts outside the hub's glyph is that port, the first one found (more than half a pixel outside its box: yEd's maps end some arcs on the outline)

## on_stick

a bend within 1.5 px of the line from the hub's centre to one of its ports: the stick draws it now

## centre

- `label_at = clip(pts[1], pts[0], S['polys'])`: the arc's labels keep the point yEd placed them from
- `if at_t == 'in':`: a consumption or a gate's input: ends on port one
- `if at_s:`: a consumption drawn from the process: port one; leaving: port two (nothing coming in: the nearer)
- `if kind in AIR and not (at_t == 'in' if end == 'target' else at_s):`: cut at the outline, or a port on it: moved off
- `both = len(pts) == 2 and ar.get('source' if end == 'target' else 'target') != 'none'`: the other head keeps its half
- `if L > 0:`: never past the segment's other end (a head longer than its segment: the line not run backwards)

## edge_label

upside down: turned half round its centre

- `tlx, tly = ax + h * ux, ay + h * uy`: top left corner: up from the anchor (lower left)

## svg

- `xs = self.boxes or [(0, 0, 0, 0)]`: an empty map (a new one): an empty picture of its margins
- `for item in self.order:`: every node, then every edge over them (SBGN PD 4.2.2: an edge crossing a node is drawn on top)
- `back`: every compartment of the map first, in the order read (a holder before the compartments it holds), then every other node in that order, so no compartment covers a glyph of another compartment (a compartment always behind everything else, whichever compartment holds the glyph); the submaps next, before every other node, so a submap's white fill never covers the glyphs drawn inside it (an expanded submap), whatever order the file gives them

## seg_dist

- `def seg_dist(p, a, b):`: from a point to a segment

## crosses

- `def crosses(a, b, c, d):`: two segments meet

## arrow

the arrow head at tip, pointing away from prev; returns (svg, how far the line stops short)

- `INSET`, `TOWARD`: a triangle moved in by d on every side, scaled toward its incentre (the diamond toward its centre,
  by its inradius 4.8 K; the circle's radius less half its outline): every white head's outline laid inside its outer
  size (the owner, 11 December 2026)

## bar

- delta, white_delta and white_delta_bar: one triangle, 12 long and 12 wide (the owner, 10 December 2026: one shape for the
  filled and the white heads; 11 December: 12 long, as Newt and SBGN-ED draw it as long as wide); the white triangle's
  outline drawn inside it (INSET by half its width), so its outer size is the filled head's at every line width; the bar
  5 behind the white triangle's base; the line runs through the bar to the head's base, as SBGN draws it
- `return bar(0, 5), 0`: t_shape
- white_delta_double and t_shape_double: ER's absolute stimulation and absolute inhibition (SBGN ER 2.2.3.6 and
  2.2.3.5), heads no yEd palette has, drawn for the ER look's scenes. The white head twice, the second's tip on the
  first's base, the line stopping inside the second (23 back); the inhibition bar twice, the second 3 px of white behind
  the first at every width (its back 3 K plus the bar's width), the line running to the first, kept 3 px off the outline
  as t_shape (AIR). Sized as PD's stimulation and inhibition heads, so they grow with the line on a map from SBGN-ML

## At the module level

- `EQUIV = '\u2261'`: the equivalence operator's label in yEd's SBGN palette
- `AIR, AIR_MAX = {'white_circle': 2, 't_shape': 3}, 16`: px of white each head keeps off the outline (the header, arrows)
- `FONTS = {`: ascent and line height / font size as yEd measured them; fallbacks for systems without the font
- `fontOf`: a label's font, Dialog's measures and drawing for a family with none (any font installed where the map was
  saved): the name stays in the file, the text is drawn and placed as Dialog's, never left out. The exception to the
  closed vocabulary, as a label's font is the saving computer's, not a kind of thing on the map
- `ROLES = False`: set by render(roles=True)
- `CLASSES = False`: set by the caller (the viewer's build and editor): the classes of --roles beside the colours, so a
- colour scheme (the viewer's Settings, Map colours) can recolour the fills by role; off, the output is unchanged
- `FROM_SBGN = False`: set by the caller (render(sbgn=True), the viewer's build and editor): the GraphML made from an SBGN-ML file
- `ACTS = True`: off by the caller (render(activities=False), the editor's plain look): activities drawn as their entities
- Outlines: lists of ('M'|'L', x, y), ('Q', cx, cy, x, y), ('C', c1x, c1y, c2x, c2y, x, y), ('Z',)
- ---- reading the GraphML ----
- a state variable with its site (value@site): drawn once, the whole text as the file has it
- two sticks, not one line under the glyph: a glyph without fill (SBGN-ML's) would show it through;
- one path when both are alike
- inside the node's own group when a caller puts each node in one (the editor's way), so it moves with it
- behind its own nodes (behind): the line starts where it first leaves its source and stops where it last
- enters its target. An arc from a port lying inside the node at its other end runs along the stick
- instead, from the glyph to that node's outline, so a product keeps its arrowhead (the stick stops there too,
- stick_end); nested nodes as before

## Process names

A process's own sign stays drawn: the omitted process's `\\` and the uncertain process's `?` (its label in the GraphML,
`PROCESS_SIGN`). Any other text on a process is a name (Reactome writes each reaction's name as a label on its
process glyph, 40 of 40 in R-HSA-70326), which SBGN does not draw on a process and which piled up over the lines. It is
not drawn: kept in the file and shown in Properties' Label, its box counted as before so nothing moves. No setting
shows it.

## yEd's other forms (from 21 December 2026)

Before, a yEd file with any of these was refused by the build (the whole build stopped) and drawn partly in the
editor. Each is now drawn as yEd 3.25 exports it, measured on the yEd round of the editor's test files (its saves and
SVG exports, frame by frame); a form not listed here is still said (errors) and the rest of the map drawn.

### yed_shapes

ShapeNode types diamond, triangle, hexagon, octagon, parallelogram, trapezoid, trapezoid2, star5, fatarrow and
fatarrow2, and the flowchart decision (a diamond): their corners as parts of the box (YED_SHAPES; hexagon and
parallelogram in a tenth of the width, trapezoid a quarter, octagon's cut 1 - 1/sqrt 2 of each side). Another of
yEd's palettes (BPMN, entity relationship, flowchart) is drawn as a box, round for a BPMN activity; yEd's shadow is
not drawn.

### yed_pictures

SVGNode and ImageNode: the picture the file's resources hold (SVGContent's or Image's refid), in the node's box; none
where the node names no resource, as yEd draws nothing there. Its lines end on its box.

### yed_labels

An underlined label: its text underlined. A turned label (rotationAngle): its saved box is the turned text's bounds, so
the text is drawn level in a box of its own size around that box's centre and turned about it (an internal or smart
label around its placed box's centre).

### yed_borders and lines

Border and line types dashed (6,2), dotted (0,4, round ends, from 2 in) and dashed_dotted (4,3,0,3, round ends), in
units of the width (DASHES, dashAttr). A line's dashed keeps its earlier form.

### yed_heads

diamond (filled, 14 long, 10 wide, the line to its middle), short (a filled dart 8 long, 12 wide, back 5 at its
middle), concave and convex (two open curves), circle and transparent_circle (radius 4 at the tip, filled or white),
dash (a bar 8 back, 8 long), skewed_dash (a slanted bar 4 to 12 back), crows_foot_many (three lines from 10 back to 2
past the tip, 16 apart there).

### yed_edges

BezierEdge: its bend points in pairs are the controls of cubic pieces from the source's centre to the target's (a
piece's end between pairs at their middle; an odd last point a quadratic control). SplineEdge: a curve through every
bend point (Catmull-Rom). ArcEdge: the circle through the centres and its one point. GenericEdge: drawn as its line
(yEd's framed and other looks are not drawn). All are then cut at their ends as a QuadCurveEdge is.

### yed_folders and multimers

A closed folder (yfiles.foldertype folder): its box alone, as yEd shows it; a line to a node inside ends on the folder,
a line between two nodes inside is not drawn. A group (foldertype group) whose realizer says closed is drawn open, as
yEd does on loading. A multimer count of 3 or more: a copy behind for each count past one, at most three, 6 apart.
