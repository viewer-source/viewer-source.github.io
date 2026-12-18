# Write a CellDesigner 4.0 file (SBML L2V4 with the CellDesigner extension)
# from a map (model.py) read from a yEd SBGN map; read() at the end goes the other way.
# Where lines, squares and points go: cd_layout.py (the CellDesigner adapter); this module writes
# them. Four layouts: straight, straight & bends, advanced (the tidy moves of
# cd_tidy.py) and as drawn; only advanced moves nodes (all keep the room of a complex's name).
# - Every yEd entity node is a species with one alias at the yEd position
#   (all coordinates shifted so the map starts at MARGIN).
# - Proteins with the same label share one CellDesigner protein; its residues
#   come from the state variables (yEd icons: "P", "Ac@S516", empty = site
#   without a value), placed at the icon's position on the node border.
#   Nodes of one protein share a residue by site (S516), wherever the icon
#   sits; icons without a site share one by place. Site names are not
#   written on the residues (CellDesigner draws them over the species' name):
#   only the symbol in the circle (P, Ac, Me); every site of a species goes
#   into its notes as one line, PTM: P@S1177 Pa@C26, which CellDesigner keeps
#   and does not draw (read back by from_notes).
# - Nucleic acid features: genes, or RNAs when they carry ct:mRNA; one gene or
#   RNA per label; the ct: unit of information is kept (info prefix "ct").
# - Source/sink (EmptySet): a DEGRADED species, named after its id.
# - Every Process node is a reaction: consumption edges give the reactants,
#   production edges the products, modulation edges the modifiers. The main
#   line runs straight between the centres of the main reactant and product,
#   the square midway (CellDesigner's default); the other reactants and
#   products are added links. Where two processes join the same two species
#   (HMGCR <-> HMGCR-P), each line uses the quarter points on the facing sides.
# - Bend points only for long connectors that yEd draws as one L (layout.py);
#   others are added by hand. Lines end at node centres.
# - MIRIAM annotation from the map's node properties (annotation.py):
#   bqbiol:is for one entity, bqbiol:hasVersion for a family.
# - Metabolites become circles of cd_layout.CHEMICAL diameter on the yEd centre, or ellipses as wide as a long name
#   (cd_layout.chemical_width), and back to circles when read.
# - Complexes: complexSpeciesAlias; members are included species (aliases
#   with complexSpeciesAlias, RDF in their notes). An unlabelled complex is
#   named after its members (A:B).
# - Multimers: the count in the N:x unit of information becomes homodimer N
#   (yEd's mcount is only the number of shapes drawn, always 2). Beyond 2 the
#   SBGN way: homodimer 2, drawn as a dimer at yEd's size,
#   and the count as the unit N:x (prefix N, as AsthmaMap), so a tetramer does not grow and
#   push its neighbours (CellDesigner grows the box 6 per unit).
# - A state variable without a modification state (cAMP) is a bound ligand:
#   one structural state per species, the same text twice written once.
# - A process with production arcs on both sides and no consumption arc is a
#   reversible reaction, the entities on the upper (or left) side as reactants.
# Checked by opening and saving in CellDesigner 4.4.2: no warning, nothing
# dropped (ChEBI must be urn:miriam:obo.chebi:CHEBI%3A...).
import math, os, re, sys
from dataclasses import replace
from struct import pack, unpack
from lxml import etree
from . import cd_layout, cd_tidy, report
from .cd_layout import ANCHOR, SQUARE, anchor_point, from_frame, square_point, to_frame
from .layout import count_text, visible
from .annotation import PHENOTYPE_CLASSES, bags, drawn_units, from_notes, from_references, kept, notes, references
from .annotation import units as undrawn
from .graphml import EQUIV, without_delays, without_tags
from .model import Map, Node, Arc

CD = 'http://www.sbml.org/2001/ns/celldesigner'
CLASS = {'Macromolecule': 'PROTEIN', 'SimpleChemical': 'SIMPLE_MOLECULE', 'NucleicAcidFeature': 'GENE',
         'UnspecifiedEntity': 'UNKNOWN', 'Complex': 'COMPLEX', 'Phenotype': 'PHENOTYPE',
         'SourceAndSink': 'DEGRADED', 'EmptySet': 'DEGRADED',
         # CellDesigner has no submap: a phenotype (the SREBP file)
         'Submap': 'PHENOTYPE'}
# arc between two entities (no process) -> CellDesigner reduced-notation reaction. A stimulation
# as REDUCED_PHYSICAL_STIMULATION, its white arrowhead SBGN's; POSITIVE_INFLUENCE (an
# open arrow, nothing in SBGN) is read as a stimulation, never written
REDUCED = {'stimulation': 'REDUCED_PHYSICAL_STIMULATION',
           'inhibition': 'NEGATIVE_INFLUENCE',
           'modulation': 'REDUCED_MODULATION', 'trigger': 'REDUCED_TRIGGER'}  # as the PD map (CellDesigner 4.4, autumn 2025)
# a logic gate on arcs between entities: a BOOLEAN_LOGIC_GATE reaction, its arc typed as in the PD map
GATE_ARC = {'stimulation': 'REDUCED_PHYSICAL_STIMULATION', 'inhibition': 'NEGATIVE_INFLUENCE',  # as between entities
            'trigger': 'REDUCED_TRIGGER', 'modulation': 'REDUCED_MODULATION'}  # tests/celldesigner/gate-trigger-modulation.xml
# a dashed arc (unknown) in CellDesigner's unknown types, where it has one (as the PD map)
UNKNOWN = {'CATALYSIS': 'UNKNOWN_CATALYSIS', 'INHIBITION': 'UNKNOWN_INHIBITION'}
# reduced notation, between entities and out of a gate: UNKNOWN_ before the type (the file
# tests/celldesigner/unknown-reduced.xml); a stimulation as REDUCED_PHYSICAL_STIMULATION, the same head
UNKNOWN.update({t: 'UNKNOWN_' + t for t in ('NEGATIVE_INFLUENCE', 'REDUCED_PHYSICAL_STIMULATION',
                                             'REDUCED_MODULATION', 'REDUCED_TRIGGER')})
REACTION = {'Process': 'STATE_TRANSITION', 'OmittedProcess': 'KNOWN_TRANSITION_OMITTED', 'UncertainProcess': 'UNKNOWN_TRANSITION'}
GATE = {'AND': 'BOOLEAN_LOGIC_GATE_AND', 'OR': 'BOOLEAN_LOGIC_GATE_OR', 'NOT': 'BOOLEAN_LOGIC_GATE_NOT',
        '?': 'BOOLEAN_LOGIC_GATE_UNKNOWN'}  # CellDesigner's unknown gate, a ? in yEd (no SBGN glyph)
GATE_LABEL = {v: k for k, v in GATE.items()}
# glyph at the end of an arc into a process -> CellDesigner modification type
MOD = {'catalysis': 'CATALYSIS', 'inhibition': 'INHIBITION', 'modulation': 'MODULATION',
       'stimulation': 'PHYSICAL_STIMULATION', 'trigger': 'TRIGGER'}
STATE = {'P': 'phosphorylated', 'Ac': 'acetylated', 'Ub': 'ubiquitinated', 'Me': 'methylated',
         'OH': 'hydroxylated', 'G': 'glycosylated', 'My': 'myristoylated', 'Pa': 'palmytoylated',
         'Pr': 'prenylated', 'S': 'sulfated',
         # XML values checked through MINERVA (it shows H, *, ?; other spellings are rejected)
         'H': 'protonated', '*': "don't care", '?': 'unknown'}
# CellDesigner's modification circles (its symbol sheet, docs/components44-overview.png):
# a state variable with one of these symbols (or empty) is a residue, as many as the node has;
# any other text (active, cAMP, Ca) goes into the one free-text structural state of the species
NAME = [(' ', '_space_'), ('-', '_minus_'), ('/', '_slash_'), ('+', '_plus_'),
        ('α', '_alpha_'), ('β', '_beta_'), ('γ', '_gamma_'), ('δ', '_delta_'), ('ε', '_epsilon_'), ('ζ', '_zeta_'),
        ('η', '_eta_'), ('θ', '_theta_'), ('ι', '_iota_'), ('κ', '_kappa_'), ('λ', '_lambda_'), ('μ', '_mu_'),
        ('ν', '_nu_'), ('ξ', '_xi_'), ('π', '_pi_'), ('ρ', '_rho_'), ('σ', '_sigma_'), ('τ', '_tau_'),
        ('φ', '_phi_'), ('χ', '_chi_'), ('ψ', '_psi_'), ('ω', '_omega_')]


def one_corner(pts, near=1.01):  # a curve's points with each sharp corner (two points within near) one at their middle
    out, i = [], 0
    while i < len(pts):
        if i + 1 < len(pts) and math.dist(pts[i], pts[i + 1]) <= near:
            out.append(((pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2)); i += 2
        else:
            out.append(pts[i]); i += 1
    return out


def cd_name(s):  # a line break as CellDesigner's _br_, its lines' spaces made single
    s = '_br_'.join(' '.join(l.split()) for l in s.split('\n') if l.strip())
    for a, b in NAME:
        s = s.replace(a, b)
    return s


def plain_name(s):  # inverse of cd_name: _space_, _alpha_ back to text, _br_ a line break
    for a, b in NAME + [('\n', '_br_')]:
        s = s.replace(b, a)
    return s


def units_of_information(d):
    # the units of information other than the multimer count (that becomes homodimer N)
    return [u for u in d.units if not re.fullmatch(r'N:\d+', u)]


# CellDesigner's units of information (its Edit Information window, 4.4.2): pc, mt and ct each with labels of its own, N
# with any label, "free input" any text
INFO = {'pc': ('T', 'V', 'pH'), 'mt': ('ion', 'rad', 'rna', 'dna', 'prot', 'psac'), 'ct': ('gene', 'tss', 'coding', 'grr', 'mRNA')}


def cd_info(u):
    # a unit of information as CellDesigner's info (prefix, label): pc:T, mt:prot, ct:gene (prefix and label in any
    # case) as that prefix with its label as CellDesigner spells it, a multimer's N:4 (or n:4) as prefix N (AsthmaMap's
    # files: homodimer 2 with N:4), any other text, a label the prefix lacks included (ct:asRNA), as "free input", as
    # CellDesigner saves a free-text unit
    p, sep, lab = (x.strip() for x in u.partition(':'))
    own = [l for l in INFO.get(p.lower(), ()) if sep and l.lower() == lab.lower()]
    return (p.lower(), own[0]) if own else ('N', lab) if sep and p in ('N', 'n') and lab else ('free input', u)


def cd_class(d):
    # a nucleic acid feature is an RNA when it carries ct:mRNA (or another ct:...RNA), else a gene
    if d.kind == 'NucleicAcidFeature' and any(u.startswith('ct:') and u.lower().endswith('rna') for u in units_of_information(d)):
        return 'RNA'
    return CLASS[d.kind]


def is_structural(txt):
    # a state variable without a modification state (cAMP: a bound ligand)
    return bool(txt) and '@' not in txt and txt not in STATE


def border_angle(rx, ry):
    # CellDesigner's residue angle of a point on the node border, given as
    # offsets from the centre in node widths/heights (yEd nodeRatio, y down).
    # The angle runs linearly along the border: 0 east, pi/4 at the
    # north-east corner, pi/2 north, and so on (checked through MINERVA).
    q = math.pi / 4
    yy = -ry
    if abs(rx) >= abs(yy):
        a = q * yy / 0.5 if rx > 0 else math.pi - q * yy / 0.5
    else:
        a = math.pi / 2 - q * rx / 0.5 if yy > 0 else 3 * math.pi / 2 + q * rx / 0.5
    return a % (2 * math.pi)


def opened_ors(m):
    # an OR gate fed by another gate (Newt's TGF-beta: AND into OR) has no CellDesigner form: each of
    # its inputs points at its target with the type of its arc out, as several arcs onto one target
    # read as any of them. A gate into an AND stays left out: no such reading.
    ops = {i for i, d in m.nodes.items() if d.kind == 'Operator'}
    opened, arcs = [], m.arcs
    for o in ops:
        if ' | '.join(m.nodes[o].labels).strip().upper() != 'OR':
            continue
        outs = [a for a in m.arcs if a.source == o and a.head is not None]
        ins = [a.target if a.source == o else a.source for a in m.arcs if o in (a.source, a.target) and a.head is None]
        if len(outs) == 1 and any(i in ops for i in ins):
            opened.append(o)
            arcs = [a for a in arcs if o not in (a.source, a.target)] + \
                   [replace(outs[0], id='%s_%s' % (outs[0].id, i), source=i, points=[], source_at=(0.0, 0.0)) for i in ins]
    if not opened:
        return m
    report.say('changed', 'OR gate fed by a gate: no CellDesigner form, its inputs joined to its target (%s)' % ', '.join(sorted(opened)))
    return replace(m, nodes={i: d for i, d in m.nodes.items() if i not in opened}, arcs=arcs)


LAYOUTS = ('straight', 'bends', 'advanced', 'drawn')


def write(diagram, ann, layout='straight'):
    # the CellDesigner file of a map (model.Map), with ann the MIRIAM annotation (annotation.py), in
    # one of LAYOUTS: 'straight', the simplest fallback (straight lines between
    # centres, process glyphs midway); 'bends' (straight & bends), the fallback: also the input's key
    # bends, anchors and modifier routes (F022 BCAA v04); 'advanced', the main file: that, with the
    # tidy moves (main lines straightened, an end in line with where its line meets a larger node, a modifier onto
    # its process glyph; cd_tidy.py); 'drawn' (as drawn): no node moved, process glyphs and ports held
    # where the input has them by edit points, for round trips between editors
    advanced = layout != 'straight'
    diagram = opened_ors(without_delays(without_tags(diagram, 'CellDesigner'), 'CellDesigner'))
    eq = [i for i, d in diagram.nodes.items() if d.kind == 'Operator' and d.labels[:1] == [EQUIV]]
    if eq:  # CellDesigner has no equivalence operator: its unknown gate, the line out a dashed stimulation
        report.say('changed', 'equivalence operator written as CellDesigner\'s unknown gate ? (%s)' % ', '.join(eq))
        diagram = replace(diagram, nodes={i: replace(d, labels=['?']) if i in eq else d for i, d in diagram.nodes.items()},
                          arcs=[replace(a, head='stimulation', dashed=True) if a.source in eq else a for a in diagram.arcs])
    # a curved line's sharp corners (two points a unit or less apart) one bend point each: CellDesigner's lines are
    # polylines, but for an added reactant's or product's own Curve (cd_layout link)
    diagram = replace(diagram, arcs=[replace(a, points=one_corner(a.points)) if a.curve is not None else a for a in diagram.arcs])
    N, E = diagram.nodes, diagram.arcs
    ents = {i: d for i, d in N.items() if d.kind in CLASS}
    procs = {i: d for i, d in N.items() if d.kind in ('Process', 'OmittedProcess', 'UncertainProcess')}
    comps = {i: d for i, d in N.items() if d.kind == 'Compartment'}
    def comp_of(i):
        q = N[i].parent
        while q is not None and q not in comps:
            q = N[q].parent
        return q
    other = set(N) - set(ents) - set(procs) - set(comps) - {i for i, d in N.items() if d.kind == 'Operator'}
    if other:
        report.say('left out', 'not converted: ' + ', '.join(sorted('%s %s' % (i, N[i].kind) for i in other)))
    mult = {i: d.count for i, d in N.items() if d.kind in CLASS}
    label = {i: ' '.join(d.labels[0].split()) if d.labels else '' for i, d in ents.items()}
    # yEd ids of nested nodes (n3::n0) are no SBML ids: n3_n0 (a double underscore makes
    # MINERVA cut the id: re_n1__n28 and re_n1__n31 both became re_n1)
    sid = lambda i: re.sub(r'\W+', '_', i)
    members = {}
    for i, d in ents.items():
        if d.parent in ents:
            members.setdefault(d.parent, []).append(i)
    def name_complex(c):  # an unlabelled complex is named after its members, as CellDesigner does
        if not label[c]:  # (inner complexes first: PKA cat:PKA reg:cAMP:cAMP, not "PKA cat:")
            # each member once (PKA reg:cAMP, not PKA reg:cAMP:cAMP)
            label[c] = ':'.join(dict.fromkeys(name_complex(m) if m in members else label[m] for m in members[c]))
        return label[c]
    for c in members:
        name_complex(c)
    # where every line, square and point goes (cd_layout.py), after the tidy moves (advanced)
    drawing = cd_layout.draw(diagram, ents, members, label, advanced, layout == 'drawn')
    if layout == 'advanced':
        cd_tidy.tidy(diagram, drawing, ents, members, label)
    box, cen = drawing.box, drawing.cen
    W, H = drawing.size

    # proteins: one per label, residues from the state variables of all its nodes
    sv = {i: [(txt, border_angle(rx, ry)) for txt, rx, ry in d.states] for i, d in ents.items() if d.kind in ('Macromolecule', 'Complex')}
    # bound ligands: CellDesigner has one structural state per species; same text twice (two cAMP) is written once
    struct = {}
    for i in sv:
        st = [(txt, ang) for txt, ang in sv[i] if is_structural(txt)]
        if st:
            # counts dropped (1:cAMP and 2:cAMP -> cAMP, as in a hand edit of estrogen);
            # placed where the icon with the highest count is
            name = lambda txt: re.sub(r'^\d+:', '', txt)
            cnt = lambda txt: int(re.match(r'^(\d+):', txt).group(1)) if re.match(r'^\d+:', txt) else 0
            struct[i] = ('/'.join(dict.fromkeys(name(txt) for txt, _ in st)), max(st, key=lambda q: cnt(q[0]))[1])
        sv[i] = [(txt, ang) for txt, ang in sv[i] if not is_structural(txt)]
        if ents[i].kind == 'Complex' and sv[i]:
            report.say('left out', 'complex %s: state variables not converted' % i); sv[i] = []
    # a protein marked only by free text (Su, Glut: not in CellDesigner's menu) gets no empty
    # residues: the free-text state where it is marked, nothing where unmodified
    free = {label[i] for i in struct} - {label[i] for i in sv if any(txt for txt, _ in sv[i])}
    for i in sv:
        if label[i] in free: sv[i] = []
    cls = {i: cd_class(d) for i, d in ents.items()}
    nucl = {'GENE': {}, 'RNA': {}}  # one gene / RNA per label, as one protein per label
    for i in sorted(ents, key=lambda i: [int(x) for x in re.findall(r'\d+', i)]):
        if cls[i] in nucl:
            nucl[cls[i]].setdefault(label[i], ('g_' if cls[i] == 'GENE' else 'r_') + sid(i))
    prot, res_of = {}, {}
    for i in sorted((i for i in sv if ents[i].kind == 'Macromolecule'), key=lambda i: [int(x) for x in re.findall(r'\d+', i)]):
        pid = prot.setdefault(label[i], 'pr_' + sid(i))
        sites = res_of.setdefault(pid, [])
        for k, (txt, ang) in enumerate(sv[i]):
            if txt.split('@')[0] and txt.split('@')[0] not in STATE:
                sys.exit('state variable %r on %s: unknown modification state' % (txt, label[i]))
            # the same site on another node of this protein: same site (Pa@26), wherever the
            # icon sits (eNOS: Pa@26 at three places gave three residues); no site: same place.
            # Site names are not written: CellDesigner and MINERVA show only the modification
            # symbol in the circle (P, Ac, Me); glutaminase
            site = txt.partition('@')[2]
            hit = next((s for s in sites if s['site'] == site and (site or abs(s['angle'] - ang) < 0.3)), None)
            if hit is None:
                hit = {'id': '%s_r%d' % (pid, len(sites) + 1), 'site': site, 'angle': ang}
                # the top middle stays free for MINERVA's N:x; state variables on the sides
                # (lower half) or at the corners
                if mult[i] > 1 and abs(ang - math.pi / 2) < math.pi / 8:
                    report.say('warning', '%s: state variable %r at the top middle, where N:%d goes' % (label[i], txt, mult[i]))
                sites.append(hit)
            sv[i][k] = (txt, hit['id'])

    def sub(p, tag, text=None, **a):
        e = etree.SubElement(p, '{%s}%s' % (CD, tag), {k.rstrip('_'): str(v) for k, v in a.items()})
        if text is not None: e.text = text
        return e

    sbml = etree.Element('sbml', nsmap={None: 'http://www.sbml.org/sbml/level2/version4', 'celldesigner': CD}, level='2', version='4')
    mid = re.sub(r'\W', '_', diagram.name)
    model = etree.SubElement(sbml, 'model', metaid=mid, id=mid)
    ext = sub(etree.SubElement(model, 'annotation'), 'extension')
    sub(ext, 'modelVersion', '4.0'); sub(ext, 'modelDisplay', sizeX=int(W), sizeY=int(H))
    inc = sub(ext, 'listOfIncludedSpecies') if members else None
    lco = sub(ext, 'listOfCompartmentAliases')
    depth = lambda i: 0 if comp_of(i) is None else 1 + depth(comp_of(i))
    for i in sorted(comps, key=lambda i: (depth(i), box[i][1], box[i][0])):  # outer ones first
        d = comps[i]; x, y, w, h = box[i]
        a = sub(lco, 'compartmentAlias', id='ca_' + sid(i), compartment='c_' + sid(i))
        # an oval: the source's oval, or a plain yEd ellipse read as a compartment (a cell, AsthMap)
        oval = d.oval or d.outline == 'ShapeNode ellipse'
        sub(a, 'class', 'OVAL' if oval else 'SQUARE'); sub(a, 'bounds', x=x, y=y, w=w, h=h)
        # the name where yEd has its label (top left of the label box)
        # CellDesigner's name point is the text baseline: 12.5 below the label top (its save of estrogen v01)
        lx, ly = d.label_at or (6, 0)
        at = (x + lx, y + ly + 12.5)
        if d.outline != 'ShapeNode ellipse':  # inside the compartment, as CellDesigner keeps it on saving
            nm_ = ' '.join(' | '.join(t for t in d.labels if t.strip()).split())
            inside = cd_layout.name_inside(box[i], nm_, at)
            if math.dist(inside, at) > 0.05:
                report.say('changed', 'compartment %s: name moved %.0f px inside it (CellDesigner keeps it there)' % (nm_ or i, math.dist(inside, at)))
            at = inside
        sub(a, 'namePoint', x=at[0], y=at[1])
        # as CellDesigner's own files (F021); colour: the paint whose band shows the yEd fill over white (yEd
        # uses transparency), the inverse of band(); the outline's colour when that is the paint (a round trip)
        sub(a, 'doubleLine', thickness='12.0', outerWidth='2.0', innerWidth='1.0')
        fc = (d.fill or '#FFFFFF').lstrip('#'); al = int(fc[6:8], 16) / 255 if len(fc) == 8 else 1
        seen = [round(255 - al * (255 - int(fc[k:k + 2], 16))) for k in (0, 2, 4)]
        rgb = (d.line[1:].lower() if d.line and band(d.line) == '#%02X%02X%02X' % tuple(seen) else
               ''.join('%02x' % max(0, round(255 - (255 - c) / BAND)) for c in seen))
        sub(a, 'paint', color='ff' + rgb, scheme='Color'); sub(a, 'info', state='empty', angle='-1.5707963267948966')
    # one species per entity, each glyph an alias of it, as CellDesigner saves a molecule drawn
    # twice (the pyrimidine map: ATP is species s11 with aliases n3 and n12);
    # a member's species belongs to its complex's species; a source or sink stays on its own (SBGN
    # does not clone the empty set)
    rep, first, more = {}, {}, {}  # more: per glyph, its units of information CellDesigner does not draw
    def rep_of(i):
        if i not in rep:
            d = ents[i]
            k = i if cls[i] == 'DEGRADED' else (rep_of(d.parent) if d.parent in ents else None, diagram.biology.glyph[i])
            rep[i] = first.setdefault(k, i)
        return rep[i]
    for i in ents: rep_of(i)
    spec = lambda i: 's_' + sid(rep[i])
    lca = sub(ext, 'listOfComplexSpeciesAliases')
    las = sub(ext, 'listOfSpeciesAliases')
    for i, d in ents.items():
        x, y, w, h = box[i]
        cx = d.parent if d.parent in ents else None
        if d.kind == 'Complex':
            a = sub(lca, 'complexSpeciesAlias', id='sa_' + sid(i), species=spec(i))
        else:
            a = sub(las, 'speciesAlias', id='sa_' + sid(i), species=spec(i))
        if cx: a.set('complexSpeciesAlias', 'sa_' + sid(cx))  # members carry no compartment (CellDesigner's files)
        elif comp_of(i): a.set('compartmentAlias', 'ca_' + sid(comp_of(i)))
        sub(a, 'activity', 'inactive'); sub(a, 'bounds', x=x, y=y, w=w, h=h)
        sub(a, 'font', size='%g' % (d.font or 12)); sub(a, 'view', state='usual')  # the source's size, else CellDesigner's
        if d.kind == 'Complex':
            sub(a, 'backupSize', w='0.0', h='0.0'); sub(a, 'backupView', state='none')
        if i in struct:
            sub(a, 'structuralState', angle=struct[i][1])
        for v in ('usualView', 'briefView'):
            u = sub(a, v)
            # members: the usual view sits at the offset in the complex (CellDesigner's own files)
            # in a compartment: the offset from the compartment's top left (CellDesigner's save of estrogen v01)
            cm = comp_of(i) if not cx else None
            ip = (x - box[cx][0], y - box[cx][1]) if cx and v == 'usualView' else \
                 (x - box[cm][0], y - box[cm][1]) if cm and v == 'usualView' else (0.0, 0.0)
            sub(u, 'innerPosition', x=ip[0], y=ip[1]); sub(u, 'boxSize', width=w, height=h)
            # CellDesigner keeps this one width as a float (107.45129863291555 -> 107.45130157470703)
            sub(u, 'singleLine', width=unpack("f", pack("f", w))[0] if d.kind == 'Complex' and v == 'briefView' else '1.0')
            sub(u, 'paint', color='ff' + (d.fill or '#FFFFFF').lstrip('#').lower(), scheme='Color')
        # ct: first, then a multimer's count beyond 2 (drawn as a dimer, as SBGN does)
        us = sorted(units_of_information(d), key=lambda u: not u.startswith('ct:'))
        if mult[i] > 2:
            us.insert(sum(u.startswith('ct:') for u in us), 'N:%d' % mult[i])
        if us:  # one per alias: <info state="open" prefix="ct" label="gene"/> (angle as in the old files)
            prefix, lab = cd_info(us[0])
            sub(a, 'info', state='open', prefix=prefix, label=lab, angle='-1.5707963267948966')
            k = d.units.index(us[0]) if us[0] in d.units else -1
            at = d.unit_at[k] if 0 <= k < len(d.unit_at) else None
            if at:  # placed in its file away from its slot: CellDesigner's angle for another place not known yet
                report.say('changed', '%s: unit of information %s placed at the top (CellDesigner\'s default)' % (label[i], us[0]))
            more[i] = us[1:]
        else:
            sub(a, 'info', state='empty', angle='-1.5707963267948966')
    # the units beyond the drawn one go into the species' notes (annotation.DRAWN), read back on every glyph of the
    # species: so only those all its glyphs carry; the others are reported
    glyphs = {}
    for j in ents: glyphs.setdefault(rep[j], []).append(j)
    kept_units = {}
    for i, js in glyphs.items():
        kept_units[i] = [u for u in more.get(js[0], ()) if all(u in more.get(j, ()) for j in js)]
        for j in js:
            if more.get(j):
                lost = [u for u in more[j] if u not in kept_units[i]]
                if len(more[j]) > len(lost):
                    report.say('changed', '%s: units of information %s kept in the notes (CellDesigner draws one)' % (
                        label[j], ', '.join(u for u in more[j] if u in kept_units[i])))
                if lost:
                    report.say('left out', '%s: units of information %s left out (CellDesigner draws one, and other '
                               'glyphs of this species lack them)' % (label[j], ', '.join(lost)))
    sub(ext, 'listOfGroups')
    lp = sub(ext, 'listOfProteins')
    for lab, pid in prot.items():
        p = sub(lp, 'protein', id=pid, name=cd_name(lab), type='GENERIC')
        if res_of[pid]:
            lr = sub(p, 'listOfModificationResidues')
            for s in res_of[pid]:
                sub(lr, 'modificationResidue', angle=s['angle'], id=s['id'], side='none')
    lg = sub(ext, 'listOfGenes')
    for lab, gid in nucl['GENE'].items(): sub(lg, 'gene', id=gid, name=cd_name(lab), type='GENE')
    lrn = sub(ext, 'listOfRNAs')
    for lab, rid in nucl['RNA'].items(): sub(lrn, 'RNA', id=rid, name=cd_name(lab), type='RNA')
    for tag in ('listOfAntisenseRNAs', 'listOfLayers', 'listOfBlockDiagrams'):
        sub(ext, tag)
    # the default units; without them CellDesigner warns when it opens the file
    units = etree.SubElement(model, 'listOfUnitDefinitions')
    for k, (name, kind, exp) in enumerate([('substance', 'mole', None), ('volume', 'litre', None),
                                           ('area', 'metre', '2'), ('length', 'metre', None), ('time', 'second', None)]):
        ud = etree.SubElement(units, 'unitDefinition', metaid=name, id=name, name=name)
        u = etree.SubElement(etree.SubElement(ud, 'listOfUnits'), 'unit', metaid='CDMT%05d' % (k + 1), kind=kind)
        if exp: u.set('exponent', exp)
    lcm = etree.SubElement(model, 'listOfCompartments')
    etree.SubElement(lcm, 'compartment', metaid='default', id='default', size='1', units='volume')
    for i in sorted(comps, key=lambda i: (depth(i), box[i][1], box[i][0])):
        nm = cd_name(' '.join(' | '.join(x for x in comps[i].labels if x.strip()).split()))
        cp = etree.SubElement(lcm, 'compartment', metaid='c_' + sid(i), id='c_' + sid(i), name=nm,
                              size='1', units='volume', outside='c_' + sid(comp_of(i)) if comp_of(i) else 'default')
        sub(sub(etree.SubElement(cp, 'annotation'), 'extension'), 'name', nm)  # CellDesigner adds it when it saves

    RDF = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#'
    BQ = 'http://biomodels.net/biology-qualifiers/'
    BQM = 'http://biomodels.net/model-qualifiers/'
    def description(parent, about, abc=False):
        # the namespaces CellDesigner declares, so its save changes nothing;
        # in the notes of included species it writes them in alphabetical order
        ns = {'rdf': RDF, 'dc': 'http://purl.org/dc/elements/1.1/', 'dcterms': 'http://purl.org/dc/terms/',
              'vCard': 'http://www.w3.org/2001/vcard-rdf/3.0#', 'bqbiol': BQ, 'bqmodel': BQM}
        if abc: ns = dict(sorted(ns.items()))
        rdf = etree.SubElement(parent, '{%s}RDF' % RDF, nsmap=ns)
        return etree.SubElement(rdf, '{%s}Description' % RDF, {'{%s}about' % RDF: '#' + about})
    def bag(d, qualifier, uris):
        b = etree.SubElement(etree.SubElement(d, qualifier), '{%s}Bag' % RDF)
        for u in uris:
            etree.SubElement(b, '{%s}li' % RDF, {'{%s}resource' % RDF: u})
    def miriam(parent, about, lab, p, abc=False):  # the label's identifiers, then the node's other bags as read
        more = [(BQ if pre == 'bqbiol' else BQM, q, [u for u in links if u.startswith('urn:miriam:')])
                for pre, q, links in bags(p) if pre in ('bqbiol', 'bqmodel')]
        gone = [u for _, _, links in bags(p) for u in links if not u.startswith('urn:miriam:')]
        if gone:  # CellDesigner's annotation holds MIRIAM URNs
            report.say('left out', '%s: links that are no MIRIAM URN: %s' % (about, ' '.join(gone)))
        more = [m for m in more if m[2]]
        if lab not in ann and not more: return
        d = description(parent, about, abc)
        if lab in ann:
            fam, uris = ann[lab]
            bag(d, '{%s}%s' % (BQ, 'hasVersion' if fam else 'is'), uris)
        for q_ns, q, links in more:
            bag(d, '{%s}%s' % (q_ns, q), links)
    def described(parent, about, d):  # a process's references: bqbiol:isDescribedBy (evidence for the biology), one bag each, as MINERVA maps hold them
        uris = references(d.data.get('References'))
        if uris:
            desc = description(parent, about)
            for u in uris:
                bag(desc, '{%s}isDescribedBy' % BQ, [u])

    catalysed = {}
    for e in E:
        # CellDesigner lists every modifier here, not only catalysts (its save of glutaminase v01; F021)
        if e.target in procs and e.source in ents and e.head in MOD:
            catalysed.setdefault(e.source, []).append('re_' + sid(e.target))
    # logic gates (yEd Operator nodes): inputs are the entities joined to the operator by
    # plain arcs (either direction); the operator's modulation arc goes to a process
    ops = {i for i, d in N.items() if d.kind == 'Operator'}
    gate_in = {o: [e.source if e.target == o else e.target for e in E if o in (e.source, e.target) and e.head is None
                   and (e.source if e.target == o else e.target) in ents] for o in ops}
    for o in ops:  # left to right, as in a CellDesigner file
        gate_in[o].sort(key=lambda m: (N[m].box[0], N[m].box[1]))
    for e in E:
        if e.source in ops and e.target in procs and e.head in MOD:
            for m in gate_in[e.source]:  # CellDesigner lists the gate's inputs (the mevalonate gate)
                catalysed.setdefault(m, []).append('re_' + sid(e.target))
    def identity(x, i):
        d = ents[i]
        si = sub(x, 'speciesIdentity'); sub(si, 'class', cls[i])
        if d.dashed: sub(si, 'hypothetical', 'true')  # a dashed border (PD map: after the class)
        if d.kind == 'Macromolecule':
            sub(si, 'proteinReference', prot[label[i]])
        elif cls[i] in nucl:
            sub(si, 'geneReference' if cls[i] == 'GENE' else 'rnaReference', nucl[cls[i]][label[i]])
        n = mult[i]
        if n > 1 or sv.get(i) or i in struct:
            st = sub(si, 'state')
            if n > 1: sub(st, 'homodimer', '2')  # beyond 2 the count is the unit N:x (above)
            if sv.get(i):
                lm = sub(st, 'listOfModifications')
                for txt, rid in sv[i]:
                    m = txt.split('@')[0]
                    sub(lm, 'modification', residue=rid, state=STATE[m] if m else 'empty')
            if i in struct:
                sub(sub(st, 'listOfStructuralStates'), 'structuralState', structuralState=struct[i][0])
        if d.kind != 'Macromolecule' and cls[i] not in nucl:
            sub(si, 'name', name_of(i))

    def facts(d, i):   # the note lines; a phenotype standing for a submap or a perturbing agent says so first
        c = 'submap' if d.kind == 'Submap' else d.data.get('SBGN class') if d.kind == 'Phenotype' else None
        c = 'perturbing agent' if c == 'perturbation' else c   # Activity Flow's perturbation: PD's perturbing agent
        return (['SBGN class: ' + c] if c in PHENOTYPE_CLASSES else []) + notes(d.data, ptm(i), kept_units.get(i, ()))

    def ptm(i):   # every site of the entity, its circles' first (value@site), then the property PTM's: the notes' line PTM:
        return list(dict.fromkeys([t for t, _ in sv.get(i, ()) if t.partition('@')[2]] + (ents[i].data.get('PTM') or '').split()))
    # a source/sink is named after its id, as CellDesigner names a new degraded species (s48)
    # the name as drawn, its line breaks kept (label: on one line, for the messages and the lists of proteins)
    name_of = lambda i: spec(i) if cls[i] == 'DEGRADED' else cd_name(ents[i].labels[0] if ''.join(ents[i].labels[:1]).strip() else label[i])
    XH = 'http://www.w3.org/1999/xhtml'
    lsp = etree.SubElement(model, 'listOfSpecies')
    for i, d in ents.items():
        if rep[i] != i:
            continue
        if d.parent in ents:
            # a complex member: an included species, its MIRIAM RDF in the notes (CellDesigner's convention)
            s = sub(inc, 'species', id=spec(i), name=name_of(i))
            h = etree.SubElement(sub(s, 'notes'), '{%s}html' % XH, nsmap={None: XH})
            etree.SubElement(etree.SubElement(h, '{%s}head' % XH), '{%s}title' % XH)
            body = etree.SubElement(h, '{%s}body' % XH)
            # the family's name, its members' sites, each line ended: CellDesigner 4.4.2 drops, on saving, the text
            # on the same line as the RDF ('Family: PKA regulatory subunits', carnitine and glycolysis)
            body.text = ''.join(l + '\n' for l in facts(d, i)) or None
            miriam(body, spec(i), label[i], d.data, abc=True)
            x = sub(s, 'annotation'); sub(x, 'complexSpecies', spec(d.parent))
            identity(x, i)
            continue
        s = etree.SubElement(lsp, 'species', metaid=spec(i), id=spec(i), name=name_of(i),
                             compartment='c_' + sid(comp_of(i)) if comp_of(i) else 'default', initialAmount='0')
        lines = facts(d, i)
        if lines:  # the family's name, the sites, its members' sites (SBML notes, before the annotation)
            h = etree.SubElement(etree.SubElement(s, 'notes'), '{%s}html' % XH, nsmap={None: XH})
            etree.SubElement(etree.SubElement(h, '{%s}head' % XH), '{%s}title' % XH)
            etree.SubElement(h, '{%s}body' % XH).text = ''.join(l + '\n' for l in lines)   # each line ended, as CellDesigner saves it
        an = etree.SubElement(s, 'annotation'); x = sub(an, 'extension')
        sub(x, 'positionToCompartment', 'inside')
        identity(x, i)
        cat = list(dict.fromkeys(r for j in glyphs[i] for r in catalysed.get(j, ())))
        if cat:
            lc = sub(x, 'listOfCatalyzedReactions')
            for r in cat: sub(lc, 'catalyzed', reaction=r)
        miriam(an, spec(i), label[i], d.data)

    def typed(e, t):  # a dashed arc: CellDesigner's unknown type, or the type itself with a note
        if not e.dashed: return t
        if t not in UNKNOWN: report.say('changed', 'arc %s: dashed %s written solid (CellDesigner has no unknown form)' % (e.id, t))
        return UNKNOWN.get(t, t)
    lr = etree.SubElement(model, 'listOfReactions')
    n_ref = [0]
    def ref(parent, tag, i, count=None):
        n_ref[0] += 1
        r = etree.SubElement(parent, tag, metaid='SR%d' % n_ref[0], species=spec(i))
        try:  # a cardinality other than 1 as the reactant's or product's stoichiometry (CellDesigner holds numbers only)
            if count and float(count) != 1:
                r.set('stoichiometry', count)
        except ValueError:
            pass
        sub(sub(etree.SubElement(r, 'annotation'), 'extension'), 'alias', 'sa_' + sid(i))
    def line(k, n=1, **a):  # connect scheme with n segments
        ld = sub(sub(k, 'connectScheme', connectPolicy='direct', **a), 'listOfLineDirection')
        for j in range(n): sub(ld, 'lineDirection', index=j, value='unknown')
    for p, fl in drawing.lines().items():
        if fl is None:
            report.say('left out', 'process %s: no reactant or product, skipped' % p); continue
        ins, outs, mods, gates, reversible, c = fl
        g = drawing.geometry(p, fl)
        r_, q_, ra, qa, A, B, sq, f = (g[k] for k in ('r', 'q', 'ra', 'qa', 'A', 'B', 'sq', 'f'))
        side_of = lambda pt: drawing.side(g, pt)
        rx = etree.SubElement(lr, 'reaction', metaid='re_' + sid(p), id='re_' + sid(p))
        if not reversible: rx.set('reversible', 'false')  # true is the SBML default; CellDesigner then leaves it out
        an = etree.SubElement(rx, 'annotation')
        x = sub(an, 'extension')
        described(an, 're_' + sid(p), N[p])
        sub(x, 'reactionType', REACTION.get(N[p].kind, 'STATE_TRANSITION'))
        br = sub(sub(x, 'baseReactants'), 'baseReactant', species=spec(r_), alias='sa_' + sid(r_)); ra and sub(br, 'linkAnchor', position=ra)
        bp = sub(sub(x, 'baseProducts'), 'baseProduct', species=spec(q_), alias='sa_' + sid(q_)); qa and sub(bp, 'linkAnchor', position=qa)
        # added reactants and products: to the centre, no linkAnchor (as CellDesigner saves them), but on a metabolite
        # where its name is not; the input's bends as edit points
        for lst, tag, attr, es, end, idx in (('listOfReactantLinks', 'reactantLink', 'reactant', ins[1:], 'source', '-1,0'),
                                             ('listOfProductLinks', 'productLink', 'product', outs[1:], 'target', '-1,1')):
            if es:
                l = sub(x, lst)
                for e in es:
                    k = sub(l, tag, **{attr: spec(getattr(e, end))}, alias='sa_' + sid(getattr(e, end)), targetLineIndex=idx)
                    at, pts, curve = drawing.link(p, g, e, end == 'source')
                    if at: sub(k, 'linkAnchor', position=at)
                    line(k, len(pts) + 1)
                    if pts: sub(k, 'editPoints', ' '.join('%s,%s' % q for q in pts))
                    sub(k, 'line', width='1.0', color='ff000000', type='Curve' if curve else 'Straight')
        line(x, len(g['ep']) + 1, rectangleIndex=g['k'])
        if g['ep']:
            sub(x, 'editPoints', ' '.join('%s,%s' % q for q in g['ep']))
        sub(x, 'line', width='1.0', color='ff000000')
        if mods or gates:
            lm = sub(x, 'listOfModification')
            spot = drawing.spots(p, g, fl)
            for e in mods:
                m = e.source
                i, M, T, at, pts = drawing.modifier(p, g, e, len(mods) + len(gates) > 1, spot[e.id])
                # a line to the centre has no linkTarget (a CellDesigner edit of estrogen)
                k = sub(lm, 'modification', type=typed(e, MOD[e.head]), modifiers=spec(m), aliases='sa_' + sid(m),
                        targetLineIndex='-1,%d' % i)
                if pts:  # frame: origin the modifier's centre (or its anchor), x axis to the arc's end
                    k.set('editPoints', ' '.join('%s,%s' % to_frame(M, T, q) for q in pts))
                line(k, len(pts) + 1)
                if at:  # as the PD map writes an anchored modifier
                    sub(sub(k, 'linkTarget', species=spec(m), alias='sa_' + sid(m)), 'linkAnchor', position=at)
                sub(k, 'line', width='1.0', color='ff000000')
            # a gate (a CellDesigner file, mevalonate): one modification of type
            # BOOLEAN_LOGIC_GATE_* listing all inputs, the gate at editPoints (absolute; checked
            # through MINERVA), then one modification per input to the gate, centre (INACTIVE)
            for e in gates:
                o = e.source; inp = gate_in[o]
                gc = cen(o)
                k = sub(lm, 'modification', type=GATE[' | '.join(N[o].labels).strip().upper()], modifiers=','.join(spec(m) for m in inp),
                        aliases=','.join('sa_' + sid(m) for m in inp), modificationType=MOD[e.head],
                        targetLineIndex='-1,%d' % side_of(gc), editPoints='%s,%s' % gc)
                line(k)
                sub(k, 'line', width='1.0', color='ff000000')
                for m in inp:
                    # as CellDesigner saves it: targetLineIndex -1,0, no linkTarget (mevalonate)
                    k = sub(lm, 'modification', type=MOD[e.head], modifiers=spec(m), aliases='sa_' + sid(m), targetLineIndex='-1,0')
                    line(k)
                    sub(k, 'line', width='1.0', color='ff000000')
        lr_ = etree.SubElement(rx, 'listOfReactants')
        for e in ins: ref(lr_, 'speciesReference', e.source, e.count)
        lp_ = etree.SubElement(rx, 'listOfProducts')
        for e in outs: ref(lp_, 'speciesReference', e.target, e.count)
        if mods or gates:
            lm_ = etree.SubElement(rx, 'listOfModifiers')
            for e in mods: ref(lm_, 'modifierSpeciesReference', e.source)
            for e in gates:
                for m in gate_in[e.source]: ref(lm_, 'modifierSpeciesReference', m)
        left = [e for e in E if p in (e.source, e.target) and e.id not in {f.id for f in ins + outs + mods + gates}]
        if left: report.say('left out', 'process %s: edges not converted: %s' % (p, ', '.join(e.id for e in left)))
    cd_layout.say_places(drawing, label)
    # arcs between two entities (no process: reduced notation, e.g. a stimulation of a phenotype)
    for e in E:
        if e.source in ents and e.target in ents and e.head in REDUCED:
            # from source to target, no process: the input's bends as edit points (cd_layout reduced), none in the
            # straight layout
            sa, ta, pts = drawing.reduced(e)
            rx = etree.SubElement(lr, 'reaction', metaid='re_' + sid(e.id), id='re_' + sid(e.id), reversible='false')
            x = sub(etree.SubElement(rx, 'annotation'), 'extension')
            sub(x, 'reactionType', typed(e, REDUCED[e.head]))
            # an end at the centre has no linkAnchor (CellDesigner's save of the SREBP and ACLY files)
            br = sub(sub(x, 'baseReactants'), 'baseReactant', species=spec(e.source), alias='sa_' + sid(e.source)); sa and sub(br, 'linkAnchor', position=sa)
            bp = sub(sub(x, 'baseProducts'), 'baseProduct', species=spec(e.target), alias='sa_' + sid(e.target)); ta and sub(bp, 'linkAnchor', position=ta)
            line(x, len(pts) + 1)
            if pts:
                sub(x, 'editPoints', ' '.join('%s,%s' % q for q in pts))
            sub(x, 'line', width='1.0', color='ff000000')
            ref(etree.SubElement(rx, 'listOfReactants'), 'speciesReference', e.source)
            ref(etree.SubElement(rx, 'listOfProducts'), 'speciesReference', e.target)
        elif e.source in ents and e.target in ents:
            report.say('left out', 'arc %s (%s -> %s, %s): no process, not converted' % (e.id, label[e.source] or e.source, label[e.target] or e.target, e.head))
        elif e.source in ops and e.target in ents and e.head is not None:
            # (a plain line from a gate to an entity is one of the gate's inputs, drawn the other way)
            # a logic gate on arcs between entities (the PD map's coding): one reaction, the inputs
            # as base reactants, the gate at its edit point (absolute), then a gate member for the
            # gate and one per input
            o, inp = e.source, gate_in[e.source]
            kind = ' | '.join(N[o].labels).strip().upper()
            nested = len(inp) < sum(1 for a in E if o in (a.source, a.target) and a.head is None)
            if e.head not in GATE_ARC or kind not in GATE or not inp or nested:
                report.say('left out', 'arc %s (%s gate -> %s, %s): a logic gate on an arc between entities, not converted%s' % (
                    e.id, kind, label[e.target] or e.target, e.head, ' (a gate into a gate)' if nested else ''))
                continue
            gx, gy = cen(o)
            rx = etree.SubElement(lr, 'reaction', metaid='re_' + sid(e.id), id='re_' + sid(e.id), reversible='false')
            x = sub(etree.SubElement(rx, 'annotation'), 'extension')
            sub(x, 'reactionType', 'BOOLEAN_LOGIC_GATE')
            brs = sub(x, 'baseReactants')
            for m in inp:
                sub(brs, 'baseReactant', species=spec(m), alias='sa_' + sid(m))
            sub(sub(x, 'baseProducts'), 'baseProduct', species=spec(e.target), alias='sa_' + sid(e.target))
            sub(x, 'connectScheme', connectPolicy='direct')
            sub(x, 'editPoints', '%s,%s' % (gx, gy))
            sub(x, 'line', width='1.0', color='ff000000')
            gm = sub(x, 'listOfGateMember')
            g = sub(gm, 'GateMember', type=GATE[kind], aliases=','.join('sa_' + sid(m) for m in inp),
                    modificationType=typed(e, GATE_ARC[e.head]), editPoints='%s,%s' % (gx, gy))
            line(g); sub(g, 'line', width='1.0', color='ff000000')
            for m in inp:
                g = sub(gm, 'GateMember', type=UNKNOWN[GATE_ARC[e.head]] if e.dashed else GATE_ARC[e.head], aliases='sa_' + sid(m), targetLineIndex='-1,0')
                line(g); sub(g, 'line', width='1.0', color='ff000000')
            lr_ = etree.SubElement(rx, 'listOfReactants')
            for m in inp:
                ref(lr_, 'speciesReference', m)
            ref(etree.SubElement(rx, 'listOfProducts'), 'speciesReference', e.target)
    # a species' catalysed reactions in the order the reactions are written, as CellDesigner saves them
    order = {rx.get('id'): k for k, rx in enumerate(lr)}
    for lc in sbml.iter('{%s}listOfCatalyzedReactions' % CD):
        lc[:] = sorted(lc, key=lambda c: order.get(c.get('reaction'), len(order)))
    # written as CellDesigner writes it (no indentation, double-quoted declaration),
    # so a file opened and saved in CellDesigner can be compared line by line
    report.say('summary', '%s: %d species, %d proteins, %d reactions' % (diagram.name, len(ents), len(prot), len(lr)))
    xml = '<?xml version="1.0" encoding="UTF-8"?>\n' + etree.tostring(sbml, encoding='UTF-8', pretty_print=True).decode('utf-8')
    # an RDF after text in a member's notes is mixed content, which lxml leaves on one line: one element per line, as
    # CellDesigner saves it
    return '\n'.join(l.replace('><', '>\n<') if '<rdf:RDF ' in l and '</rdf:RDF>' in l else l for l in (l.lstrip() for l in xml.split('\n')))


# --- reading a CellDesigner file into the map model (rules: docs/CD-TO-SBGN.md)
SBML = 'http://www.sbml.org/sbml/level2/version4'
KIND = {'PROTEIN': 'Macromolecule', 'GENE': 'NucleicAcidFeature', 'RNA': 'NucleicAcidFeature',
        'ANTISENSE_RNA': 'NucleicAcidFeature', 'SIMPLE_MOLECULE': 'SimpleChemical', 'ION': 'SimpleChemical',
        'DRUG': 'SimpleChemical', 'UNKNOWN': 'UnspecifiedEntity', 'COMPLEX': 'Complex', 'PHENOTYPE': 'Phenotype',
        'DEGRADED': 'EmptySet'}
UNIT = {'GENE': 'ct:gene', 'RNA': 'ct:mRNA', 'ANTISENSE_RNA': 'ct:asRNA'}  # when the file has no ct: unit
# a drug (no SBGN glyph of its own) is a simple chemical when the file gives it an identifier of a compound database,
# else an unspecified entity (a mixture, a class of drugs, a peptide): from the file alone, its notes' text left out.
# Its identifiers count wherever CellDesigner keeps them, a complex's member's in an RDF block inside its
# celldesigner:notes (the viewer's cd_make, Replace with SBGN glyphs, reads them the same way)
COMPOUND = re.compile(r'(?:urn:miriam:|identifiers\.org/)(?:obo\.chebi|chebi|pubchem\.compound|kegg\.compound|drugbank)[:/]', re.I)


def drug_kind(species):
    local = lambda n: etree.QName(n).localname if isinstance(n.tag, str) else ''
    rdf = {x for n in species.iter() if local(n) == 'RDF' for x in n.iter()}
    noted = {x for n in species.iter() if local(n) == 'notes' for x in n.iter()} - rdf
    hit = any(COMPOUND.search(v) for e in species.iter() if isinstance(e.tag, str) and e not in noted for v in e.attrib.values())
    return 'SimpleChemical' if hit else 'UnspecifiedEntity'
PROCESS = {'KNOWN_TRANSITION_OMITTED': 'OmittedProcess', 'UNKNOWN_TRANSITION': 'UncertainProcess'}  # others: Process
PROCESSES = ('Process',) + tuple(PROCESS.values())
BINDING = {'HETERODIMER_ASSOCIATION': 'association', 'DISSOCIATION': 'dissociation'}  # TRUNCATION stays a process (a covalent bond broken)
HEAD = {v: k for k, v in MOD.items()}
HEAD.update({'UNKNOWN_CATALYSIS': 'catalysis', 'UNKNOWN_INHIBITION': 'inhibition',
             'TRANSCRIPTIONAL_ACTIVATION': 'stimulation', 'TRANSLATIONAL_ACTIVATION': 'stimulation',
             'TRANSCRIPTIONAL_INHIBITION': 'inhibition', 'TRANSLATIONAL_INHIBITION': 'inhibition',
             'POSITIVE_INFLUENCE': 'stimulation', 'NEGATIVE_INFLUENCE': 'inhibition',
             'REDUCED_PHYSICAL_STIMULATION': 'stimulation', 'REDUCED_MODULATION': 'modulation',
             'REDUCED_TRIGGER': 'trigger'})
HEAD.update({'UNKNOWN_' + k: v for k, v in list(HEAD.items()) if k.startswith(('POSITIVE', 'NEGATIVE', 'REDUCED'))})


# a compartment's one paint colour: its two lines in it, the band between them in it at alpha 63 (as
# ExposomeMap-PM shows in CellDesigner's screen and PDF export), the inside not filled
BAND = 63 / 255


def band(c):
    # the band's colour over white, as #RRGGBB: the compartment's fill on other targets
    return c and '#' + ''.join('%02X' % round(255 - BAND * (255 - int(c[k:k + 2], 16))) for k in (1, 3, 5))


def paint(c):
    # a CellDesigner colour AARRGGBB as #RRGGBB; None when transparent (alpha 00, or six digits, which
    # CellDesigner reads as alpha 00: ExposomeMap-PM's name tags, drawn as bare text)
    return None if len(c) < 8 or c[:2] == '00' else '#' + c[2:].upper()


def border_point(a):
    # inverse of border_angle: the point on the border at residue angle a, as offsets from
    # the centre in node widths and heights (y down)
    q = math.pi / 4
    a = (a + q) % (2 * math.pi) - q  # in [-pi/4, 7pi/4)
    if a < q:
        return 0.5, -0.5 * a / q
    if a < 3 * q:
        return 0.5 * (math.pi / 2 - a) / q, -0.5
    if a < 5 * q:
        return -0.5, -0.5 * (math.pi - a) / q
    return 0.5 * (a - 3 * math.pi / 2) / q, 0.5




def points(s):
    return [tuple(float(v) for v in q.split(',')) for q in (s or '').split()]


def older(r):
    # a file of an older CellDesigner layout (SBML Level 2 Version 1 to 3, ACSN 2.0's archive): its CellDesigner elements
    # straight in each annotation, read as the extension of the current one; the SBML elements in the current namespace
    if etree.QName(r).localname != 'sbml' or not (etree.QName(r).namespace or '').startswith('http://www.sbml.org/sbml/level2'):
        raise ValueError('not a CellDesigner file: no SBML Level 2 model in it (%s)' % etree.QName(r).localname)
    if etree.QName(r).namespace == SBML:
        return r
    report.say('changed', 'an older CellDesigner layout (SBML Level 2 Version %s): read as CellDesigner 4.4 reads it' % (r.get('version') or '1'))
    old = etree.QName(r).namespace
    for e in r.iter(etree.Element):
        if etree.QName(e).namespace == old:
            e.tag = '{%s}%s' % (SBML, etree.QName(e).localname)
    for a in r.iter('{%s}annotation' % SBML):
        cd = [c for c in a if isinstance(c.tag, str) and etree.QName(c).namespace == CD]
        if cd and not any(etree.QName(c).localname == 'extension' for c in cd):
            x = etree.SubElement(a, '{%s}extension' % CD)
            for c in cd:
                x.append(c)
    return r


def read(path):
    # a CellDesigner file as a map (model.Map), its own geometry kept (node sizes, arcs at its anchor
    # points as yEd ports, modifier arcs ending beside the square, PD02
    # eicosanoids); what does not convert is printed. The straight layout: layout.at_centres
    r = older(etree.parse(path).getroot())
    ns = {'cd': CD, 's': SBML, 'rdf': 'http://www.w3.org/1999/02/22-rdf-syntax-ns#', 'bq': 'http://biomodels.net/biology-qualifiers/',
          'bqm': 'http://biomodels.net/model-qualifiers/', 'xh': 'http://www.w3.org/1999/xhtml'}
    f = lambda x, q: x.find(q, ns)
    xs = lambda x, q: x.iterfind(q, ns)
    ext = f(r, 's:model/s:annotation/cd:extension')
    name = lambda s: '\n'.join(' '.join(l.split()) for l in plain_name(s or '').split('\n') if l.strip())
    nodes, arcs = {}, []
    # compartments: a box with its name where CellDesigner has it
    comps = {c.get('id'): c for c in xs(r, './/s:listOfCompartments/s:compartment')}
    cname = {i: c.get('name') or i for i, c in comps.items()}
    calias = {a.get('compartment'): a.get('id') for a in xs(ext, 'cd:listOfCompartmentAliases/cd:compartmentAlias')}
    for a in xs(ext, 'cd:listOfCompartmentAliases/cd:compartmentAlias'):
        b = f(a, 'cd:bounds')
        if b is None:  # closeup compartments: a line, no box
            report.say('left out', 'compartment %s: %s, not converted' % (cname.get(a.get('compartment')), f(a, 'cd:class').text)); continue
        box = tuple(float(b.get(k)) for k in ('x', 'y', 'w', 'h'))
        np_, c = f(a, 'cd:namePoint'), paint(f(a, 'cd:paint').get('color'))
        nodes[a.get('id')] = Node(id=a.get('id'), kind='Compartment', box=box, labels=[name(cname.get(a.get('compartment')))],
                                  parent=calias.get(comps[a.get('compartment')].get('outside')), fill=band(c), line=c,
                                  oval=f(a, 'cd:class') is not None and f(a, 'cd:class').text == 'OVAL',
                                  label_at=(float(np_.get('x')) - box[0], float(np_.get('y')) - box[1] - 12.5) if np_ is not None else None)
    # species: one node per alias; included species (complex members) as top-level ones
    species = {s.get('id'): (s, f(s, 's:annotation/cd:extension/cd:speciesIdentity'), f(s, 's:annotation'))
               for s in xs(r, 's:model/s:listOfSpecies/s:species')}
    species.update({s.get('id'): (s, f(s, 'cd:annotation/cd:speciesIdentity'), f(s, 'cd:notes'))
                    for s in xs(ext, 'cd:listOfIncludedSpecies/cd:species')})
    def note(s):  # the text of a species' notes, its RDF left aside
        return ''.join(t for q in ('s:notes/xh:html/xh:body', 'cd:notes/xh:html/xh:body') for b in xs(s, q) for t in b.xpath('text()'))
    # a residue belongs to the protein: CellDesigner draws every residue on every species of it, empty where the
    # species sets no state. Entries of one name and type (a file with one per species) count as one protein: their
    # residues joined, matched by site name, an unnamed one by its angle. kin: protein id -> its joined residues
    # [(angle, site)]; residues: (protein id, residue id) -> (its place in that list, its own angle)
    residues, kin, joined, truncated, receptor, on_receptor, ions = {}, {}, {}, set(), set(), set(), set()
    for p in xs(ext, 'cd:listOfProteins/cd:protein'):
        if p.get('type') == 'TRUNCATED':  # a fragment: not its full protein, though it has the same identifier
            truncated.add(p.get('id'))
        if p.get('type') == 'RECEPTOR':  # its lines' anchors on the receptor's own outline (end, below)
            receptor.add(p.get('id'))
        rs = joined.setdefault((p.get('name'), p.get('type') or 'GENERIC'), [])
        kin[p.get('id')] = rs
        for m in xs(p, 'cd:listOfModificationResidues/cd:modificationResidue'):
            ang, site = float(m.get('angle', 0)), m.get('name')
            turn = lambda a: (a - ang + math.pi) % (2 * math.pi) - math.pi
            k = next((k for k, (a, n) in enumerate(rs) if (n == site if site else not n and abs(turn(a)) < 0.01)), None)
            if k is None:
                k = len(rs); rs.append((ang, site))
            residues[p.get('id'), m.get('id')] = (k, ang)
    INV = {v: k for k, v in STATE.items()}
    aliases = list(xs(ext, 'cd:listOfComplexSpeciesAliases/cd:complexSpeciesAlias')) + \
        list(xs(ext, 'cd:listOfSpeciesAliases/cd:speciesAlias'))
    def props(cls, text, p):   # the notes' properties; on a phenotype, the line SBGN class: (the writer's facts)
        line = re.search(r'^\s*SBGN class: (.+?)\s*$', text or '', re.M) if cls == 'PHENOTYPE' else None
        return dict(p, **{'SBGN class': line.group(1)}) if line and line.group(1) in PHENOTYPE_CLASSES else p
    plain_chem = set()  # simple molecules (not ions or drugs), whose circle may come back (below)
    for a in aliases:
        s, si, an = species[a.get('species')]
        cls = f(si, 'cd:class').text
        if cls not in KIND:
            report.say('left out', 'species %s: class %s, not converted' % (s.get('name'), cls)); continue
        kind = drug_kind(s) if cls == 'DRUG' else KIND[cls]
        if cls == 'ION':  # its lines end on its circle (cd_layout.ion_box)
            ions.add(a.get('id'))
        b = f(a, 'cd:bounds'); box = tuple(float(b.get(k)) for k in ('x', 'y', 'w', 'h'))
        n = int(f(si, 'cd:state/cd:homodimer').text) if f(si, 'cd:state/cd:homodimer') is not None else 1
        if n > 2:  # CellDesigner grew the box 6 per unit beyond 2, top left kept
            box = box[:2] + (box[2] - 6 * (n - 2), box[3] - 6 * (n - 2))
        states = []
        pref = f(si, 'cd:proteinReference')
        pid = pref.text if pref is not None else None
        if pid in receptor and cls == 'PROTEIN':  # as the viewer draws it (cdrender portClass): a receptor drawn as a protein
            on_receptor.add(a.get('id'))
        rs, own = kin.get(pid, []), []  # the species' states in its own order, then the protein's other residues, empty
        for m in xs(si, 'cd:state/cd:listOfModifications/cd:modification'):
            k, ang = residues.get((pid, m.get('residue')), (None, 0))
            if k is None or k in own: continue
            own.append(k)
            sym = '' if m.get('state') == 'empty' else INV.get(m.get('state'), m.get('state'))
            states.append((sym + ('@' + rs[k][1] if rs[k][1] else ''),) + border_point(ang))
        for k, (ang, site) in enumerate(rs):
            if k not in own: states.append((('@' + site if site else ''),) + border_point(ang))
        for st in xs(si, 'cd:state/cd:listOfStructuralStates/cd:structuralState'):
            sa = f(a, 'cd:structuralState')
            states.append((st.get('structuralState'),) + border_point(float(sa.get('angle')) if sa is not None else math.pi / 2))
        if (f(a, 'cd:activity').text if f(a, 'cd:activity') is not None else '') == 'active':
            states.append(('active', 0.5, -0.5))
        info = f(a, 'cd:info')
        units = [info.get('label') if info.get('prefix') == 'free input' else '%s:%s' % (info.get('prefix'), info.get('label'))] \
            if info is not None and info.get('state') != 'empty' else []
        units += drawn_units(note(s))  # the units beyond the one CellDesigner draws (annotation.DRAWN)
        if cls in UNIT and not any(u.startswith('ct:') for u in units):
            units.append(UNIT[cls])
        cnt = [int(u[2:]) for u in units if re.fullmatch(r'N:\d+', u)]
        if n == 2 and cnt:  # a dimer with its count as a unit (the writer beyond 2, AsthmaMap)
            n = cnt[0]
        elif n > 1:  # N:x as on every multimer of the atlas yEd maps (N:2 included)
            units.append('N:%d' % n)
        pv = f(a, 'cd:usualView/cd:paint')
        desc = f(an, './/rdf:Description') if an is not None else None
        bags = [({ns['bq']: 'bqbiol', ns['bqm']: 'bqmodel'}.get(etree.QName(q).namespace, etree.QName(q).namespace),
                 etree.QName(q).localname, [li.get('{%s}resource' % ns['rdf']) for li in xs(q, 'rdf:Bag/rdf:li')])
                for q in (desc if desc is not None else []) if isinstance(q.tag, str)]
        hyp = f(si, 'cd:hypothetical')
        font = f(a, 'cd:font')
        data = props(cls, note(s), from_notes(note(s), kept([b for b in bags if b[2]])))
        if pid in truncated:  # drawn as a plain macromolecule; the unit not drawn keeps it apart from its protein
            if 'truncated' not in undrawn(data):
                data['Unit of information'] = '\n'.join(undrawn(data) + ['truncated'])
        if cls == 'SIMPLE_MOLECULE':
            plain_chem.add(a.get('id'))
        nodes[a.get('id')] = Node(
            id=a.get('id'), kind=kind, box=box, labels=[name(s.get('name')) if cls != 'DEGRADED' else ''],
            parent=a.get('complexSpeciesAlias') or a.get('compartmentAlias'),
            fill=None if cls == 'DRUG' or pv is None else paint(pv.get('color')), border=cls != 'UNKNOWN',
            states=states, units=units, count=n, data=data,
            dashed=hyp is not None and hyp.text == 'true', species=a.get('species'),
            font=float(font.get('size')) if font is not None and font.get('size') else None)
    # an unlabelled complex in yEd is named after its members in CellDesigner: the name goes
    def member_names(c):
        return [m.labels[0] or ':'.join(member_names(m.id)) for m in nodes.values() if m.parent == c]
    for d in nodes.values():
        if d.kind == 'Complex' and set(d.labels[0].split(':')) == set(':'.join(member_names(d.id)).split(':')):
            d.labels = ['']
    alias_of = lambda x: x.get('alias') or x.get('aliases')
    cen = lambda i: (nodes[i].box[0] + nodes[i].box[2] / 2, nodes[i].box[1] + nodes[i].box[3] / 2)

    def end(e):  # where the main line meets an alias: its centre, or a quarter point
        b = f(e, 'cd:linkAnchor')
        d = nodes[alias_of(e)]
        if b is None or b.get('position') not in ANCHOR:
            return cen(d.id)
        circle = d.kind in cd_layout.ROUND
        x_, y_, w_, h_ = cd_layout.ion_box(d.box) if d.id in ions else d.box  # a multimer's anchors on its front shape, 6 smaller (cd_layout.draw)
        k = 6 if d.count > 1 and not circle else 0
        return anchor_point((x_, y_, w_ - k, h_ - k), b.get('position'), circle, d.kind == 'Phenotype', d.id in on_receptor)
    # an arc's port: where it meets its node, from the node's centre
    port = lambda i, P: (P[0] - cen(i)[0], P[1] - cen(i)[1])

    def rim(e, P, Q):  # where CellDesigner draws the main line's end P (towards Q): an anchor, else the border
        b = f(e, 'cd:linkAnchor')
        if b is not None and b.get('position') in ANCHOR:
            return P
        d = nodes[alias_of(e)]
        return cd_layout.rim(cd_layout.ion_box(d.box) if d.id in ions else d.box, d.kind in cd_layout.ROUND, P, Q)
    # a reaction's references (isDescribedBy, either qualifier set; MINERVA reads both): the process's property References
    refs = lambda rx: from_references([li.get('{%s}resource' % ns['rdf']) for q in ('bq', 'bqm')
                                       for li in xs(rx, 's:annotation/rdf:RDF/rdf:Description/%s:isDescribedBy/rdf:Bag/rdf:li' % q)])
    unplaced = []  # references on a reaction drawn as an arc (no process to hold them)
    for rx in xs(r, 's:model/s:listOfReactions/s:reaction'):
        x = f(rx, 's:annotation/cd:extension')
        rid = rx.get('id') or rx.get('metaid')  # an id is required by SBML, but VMH's Recon2 has a reaction with only a metaid
        if x is None:  # added by another tool (COPASI) after CellDesigner: not in the drawing
            report.say('left out', 'reaction %s: not in the CellDesigner drawing, left out' % rid); continue
        typ = f(x, 'cd:reactionType').text
        if typ in HEAD or typ == 'BOOLEAN_LOGIC_GATE':
            refs(rx) and unplaced.append(rid)
        br, bp = list(xs(x, 'cd:baseReactants/cd:baseReactant')), list(xs(x, 'cd:baseProducts/cd:baseProduct'))
        if any(alias_of(e) not in nodes for e in br + bp):
            report.say('left out', 'reaction %s: an end is not converted, left out' % rid); continue
        if typ in HEAD:  # a reaction typed by an arrowhead is one arc between the entities, its ends at their
            # ports and its edit points in the frame between them, as a process's main line
            A, B, s_, t_ = end(br[0]), end(bp[0]), alias_of(br[0]), alias_of(bp[0])
            arcs.append(Arc(id=rid, source=s_, target=t_, head=HEAD[typ],
                            points=[from_frame(A, B, q) for q in points(x.findtext('cd:editPoints', namespaces=ns))],
                            source_at=port(s_, A), target_at=port(t_, B), dashed=typ.startswith('UNKNOWN_')))
            continue
        ep = f(x, 'cd:editPoints')
        pts = points(ep.text if ep is not None else '')
        if typ == 'BOOLEAN_LOGIC_GATE':
            # a logic gate on reduced arcs: the inputs (base reactants) into the gate at the edit
            # point (absolute), the gate's arc to the base product (PD map, Histamine signalling)
            g = f(x, 'cd:listOfGateMember/cd:GateMember')
            mt = g.get('modificationType')
            if mt not in HEAD or not pts:
                report.say('left out', 'reaction %s: logic gate with %s, not converted' % (rid, mt)); continue
            (gx, gy), op = pts[-1], rid + '_gate'
            nodes[op] = Node(id=op, kind='Operator', box=(gx - 15, gy - 15, 30, 30), labels=[GATE_LABEL[g.get('type')]])
            for e in br:
                arcs.append(Arc(id='%s_%s' % (op, alias_of(e)), source=alias_of(e), target=op))
            arcs.append(Arc(id=op + '_out', source=op, target=alias_of(bp[0]), head=HEAD[mt], dashed=mt.startswith('UNKNOWN_')))
            continue
        if len(br) + len(bp) == 3:
            # a branched reaction (association: two reactants, dissociation, truncation: two products): three arms
            # meeting at a point, the last edit point in the frame of the three species (origin the first, axes to the
            # other two); each arm's own edit points (num0, num1, num2) in the frame point -> its species (cd2sbgnml,
            # AssociationReactionModel). CellDesigner draws the process glyph midway on segment tShapeIndex of the
            # single arm, its segments counted from the point (to the product of an association, to the reactant of a
            # dissociation; its PDF of ReconMap 2 and of the PD map), so the process goes there and the two other arms
            # run through the point to it
            three = [alias_of(e) for e in br + bp]
            O, X, Y = (cen(i) for i in three)
            u, v = pts[-1]
            J = (O[0] + u * (X[0] - O[0]) + v * (Y[0] - O[0]), O[1] + u * (X[1] - O[1]) + v * (Y[1] - O[1]))
            n = [int(ep.get('num%d' % k, 0)) for k in range(3)]
            arm = [pts[sum(n[:k]):sum(n[:k + 1])] for k in range(3)]
            ends = [end(e) for e in br + bp]
            bent = [[from_frame(J, ends[k], q) for q in arm[k]] for k in range(3)]  # from the point out
            assoc = len(br) == 2
            s_ = 2 if assoc else 0  # the single arm, its line in the flow's direction
            run = [J] + bent[2] + [ends[2]] if assoc else [ends[0]] + bent[0][::-1] + [J]
            e_ = (br + bp)[s_]
            if assoc: run[-1] = rim(e_, run[-1], run[-2])
            else: run[0] = rim(e_, run[0], run[1])
            k = min(int(ep.get('tShapeIndex', 0)), len(run) - 2)
            if not assoc:  # the segments counted from the point, so a dissociation's from the far end of its run
                k = len(run) - 2 - k
            P, Q = run[k], run[k + 1]
            sq = ((P[0] + Q[0]) / 2, (P[1] + Q[1]) / 2)
            L = math.hypot(Q[0] - P[0], Q[1] - P[1]) or 1
            fl = ((Q[0] - P[0]) / L, (Q[1] - P[1]) / L)
            before, after = run[1:k + 1], run[k + 1:-1]  # the single arm's bends before and after the process
            if assoc:  # each reactant through the point and the bends before the process; the product after it
                lines = [(three[j], True, bent[j][::-1] + [J] + before, port(three[j], ends[j])) for j in (0, 1)] + \
                        [(three[2], False, after, port(three[2], ends[2]))]
            else:  # the reactant up to the process; each product through the bends after it and the point
                lines = [(three[0], True, before, port(three[0], ends[0]))] + \
                        [(three[j], False, after + [J] + bent[j], port(three[j], ends[j])) for j in (1, 2)]
            link_ends = None  # where added links join the main line (none in a branched reaction)
        elif len(br) == 1 and len(bp) == 1:
            # the main line: its ends, edit points, the square midway on segment rectangleIndex
            A, B = end(br[0]), end(bp[0])
            line = [A] + [from_frame(A, B, q) for q in pts] + [B]
            cs = f(x, 'cd:connectScheme')
            k = int(cs.get('rectangleIndex', 0)) if cs is not None else 0
            P, Q = line[k], line[k + 1]
            sq = ((P[0] + Q[0]) / 2, (P[1] + Q[1]) / 2)
            L = math.hypot(Q[0] - P[0], Q[1] - P[1]) or 1
            fl = ((Q[0] - P[0]) / L, (Q[1] - P[1]) / L)
            lines = [(alias_of(br[0]), True, line[1:k + 1], port(alias_of(br[0]), A)),
                     (alias_of(bp[0]), False, line[k + 1:-1], port(alias_of(bp[0]), B))]
            # an added reactant's link joins the square's segment at 3/8, a product's at 5/8, the
            # segment's ends where CellDesigner draws them (the file
            # tests/celldesigner/added-link-bends.xml; all 22 such links of two PD map submaps fit)
            P = rim(br[0], P, Q) if k == 0 else P
            Q = rim(bp[0], Q, P) if k == len(line) - 2 else Q
            link_ends = cd_layout.joins(P, Q)
        else:
            report.say('left out', 'reaction %s (%s): %d base reactants, %d base products, left out' % (rid, typ, len(br), len(bp))); continue
        S = 18.0  # the process size in the atlas yEd maps
        data = {'References': refs(rx)} if refs(rx) else {}
        if typ in BINDING and rx.get('reversible') == 'false':  # the author's choice of a non-covalent binding kept as SBGN's
            data['SBGN class'] = BINDING[typ]  # glyph (DRAWN_AS), drawn as a process here; reversible: a process (SBGN's are irreversible)
        nodes[rid] = Node(id=rid, kind=PROCESS.get(typ, 'Process'), box=(sq[0] - S / 2, sq[1] - S / 2, S, S), labels=[''], data=data)
        reversible = rx.get('reversible') != 'false'
        stoich = {(sr.findtext('s:annotation/cd:extension/cd:alias', None, ns), lst == 'Reactants'): count_text(sr.get('stoichiometry'))
                  for lst in ('Reactants', 'Products') for sr in xs(rx, 's:listOf%s/s:speciesReference' % lst)}
        stoich = {k: v for k, v in stoich.items() if v not in (None, '1', '?')}  # a reactant's or product's number other than 1
        def flow(alias, into, pts=(), at=(0.0, 0.0), curve=None):  # a consumption arc into the process, or a production arc out of it
            n = stoich.get((alias, into))
            if into and not reversible:
                arcs.append(Arc(id='%s_%s' % (rid, alias), source=alias, target=rid, points=list(pts), source_at=at, count=n, curve=curve))
            else:  # a reversible reaction's reactant drawn out of the process: its bends from the process on
                arcs.append(Arc(id='%s_%s' % (rid, alias), source=rid, target=alias, head='production',
                                points=list(pts)[::-1] if into else list(pts), target_at=at, count=n, curve=curve))
        for alias, into, bends, at in lines:
            flow(alias, into, bends, at)
        for tag, into in (('cd:listOfReactantLinks/cd:reactantLink', True), ('cd:listOfProductLinks/cd:productLink', False)):
            for l in xs(x, tag):
                if alias_of(l) in nodes:
                    # its edit points in the frame species -> join (a product's: join -> species)
                    q, O = points(l.get('editPoints') or l.findtext('cd:editPoints', '', ns)), end(l)
                    if q and link_ends is None:
                        report.say('left out', 'reaction %s: edit points of an added link left out (a branched reaction)' % rid); q = []
                    J = link_ends[0 if into else 1] if link_ends else None
                    ln = f(l, 'cd:line')
                    if not q and J is not None and ln is not None and ln.get('type') == 'Curve':
                        # CellDesigner's Curve (no bend points of its own): straight from the species to M, the middle of
                        # its centre and C (the start of the main line's piece with the square, for a product its end D),
                        # then round C into the main line. As a Quadratic curve of straightness 0 through M and C: M on
                        # the straight line from the species to C, so drawn straight, and the curve round C starting
                        # halfway from M; within 2.8 to 4.5 units of CellDesigner's cubic
                        C = P if into else Q
                        X = cen(alias_of(l))
                        M = ((X[0] + C[0]) / 2, (X[1] + C[1]) / 2)
                        pts = [M, C]
                        flow(alias_of(l), into, pts if into else pts[::-1], port(alias_of(l), O), curve=0.0)
                        continue
                    flow(alias_of(l), into, [from_frame(O, J, p) if into else from_frame(J, O, p) for p in q], port(alias_of(l), O))
        # modifiers: the arc ends at the point of the square targetLineIndex names (a side middle or a
        # corner); in yEd at that point of the 18 px process (corners at 9, 9)
        gate_inputs, gates = {}, 0  # (input, type) -> its arc into the gate
        for m in xs(x, 'cd:listOfModification/cd:modification'):
            t = m.get('type')
            spot = SQUARE.get(int(m.get('targetLineIndex', '-1,2').split(',')[1]), SQUARE[3])
            T = square_point(sq, fl, *spot)
            if t.startswith('BOOLEAN_LOGIC_GATE'):
                op = '%s_gate%d' % (rid, gates); gates += 1
                # the gate at the last edit point (absolute), the bends of its line before it, in the
                # frame gate -> process (CellDesigner's save, pd65 of the Osteoarthritis map)
                *bends, (gx, gy) = points(m.get('editPoints'))
                nodes[op] = Node(id=op, kind='Operator', box=(gx - 15, gy - 15, 30, 30), labels=[GATE_LABEL[t]])
                for a_ in m.get('aliases').split(','):
                    if a_ in nodes:
                        arcs.append(Arc(id='%s_%s' % (op, a_), source=a_, target=op)); gate_inputs[(a_, m.get('modificationType'))] = arcs[-1]
                arcs.append(Arc(id=op + '_out', source=op, target=rid, head=HEAD.get(m.get('modificationType'), 'stimulation'),
                                points=[from_frame((gx, gy), T, q) for q in bends]))
                continue
            a_ = m.get('aliases')
            lt = f(m, 'cd:linkTarget')
            if (a_, t) in gate_inputs:  # an input of a gate, listed once more by CellDesigner: its anchor,
                g = gate_inputs[(a_, t)]  # its bends in the frame input -> gate
                M = end(lt) if lt is not None else cen(a_)
                g.source_at, g.points = port(a_, M), [from_frame(M, cen(g.target), q) for q in points(m.get('editPoints'))]
                continue
            if a_ not in nodes:
                continue  # not converted
            if t not in HEAD:
                report.say('left out', 'reaction %s: modifier type %s, not converted' % (rid, t)); continue
            M = end(lt) if lt is not None else cen(a_)  # its anchor on the modifier, else the centre
            arcs.append(Arc(id='%s_%s_%s' % (rid, a_, t.lower()), source=a_, target=rid, head=HEAD[t],
                            points=[from_frame(M, T, q) for q in points(m.get('editPoints'))],
                            source_at=port(a_, M), target_at=square_point((0, 0), fl, *spot, S / 2),
                            dashed=t.startswith('UNKNOWN_')))
    if unplaced:
        report.say('left out', 'references of %d reactions drawn as arcs (no process glyph to hold them): %s' % (len(unplaced), ', '.join(unplaced)))
    # an end at a receptor's anchor inside its box (its top's dip, its bottom's point): out to the box's edge along the
    # arc, as the viewer draws it on the plain macromolecule (cdrender whole), so no other tool draws it inside the glyph;
    # the bends stay where the anchor put them
    def out_of(i, at, Q):
        x_, y_, w_, h_ = nodes[i].box
        k = 6 if nodes[i].count > 1 else 0
        c = cen(i); P = (c[0] + at[0], c[1] + at[1])
        if not (x_ < P[0] < x_ + w_ - k and y_ < P[1] < y_ + h_ - k):
            return at
        E = cd_layout.layout.exit_point((x_, y_, w_ - k, h_ - k), P, Q)
        return (E[0] - c[0], E[1] - c[1])
    far = lambda i, at: (cen(i)[0] + at[0], cen(i)[1] + at[1])
    for a in arcs:
        if a.source in on_receptor:
            a.source_at = out_of(a.source, a.source_at, a.points[0] if a.points else far(a.target, a.target_at))
        if a.target in on_receptor:
            a.target_at = out_of(a.target, a.target_at, a.points[-1] if a.points else far(a.source, a.source_at))
    for tag in ('cd:listOfLayers/cd:layer', 'cd:listOfGroups/cd:group'):  # an empty layer (CellDesigner's default two) says nothing
        k = sum(1 for x in xs(ext, tag) if x.tag.endswith('group') or any(len(c) for c in x))
        if k: report.say('left out', '%d %s left out' % (k, tag.split(':')[-1] + 's'))
    # only the bends CellDesigner shows (none hidden under a node or on the straight line between
    # their neighbours, as the advanced layout's two points beside the square)
    m = visible(Map(name=os.path.basename(path).rsplit('.', 1)[0], nodes=nodes, arcs=arcs))
    # a metabolite this converter widened for its name (cd_layout.chemical_width: the circle's height, the name's
    # width) is its circle again, centre kept, its lines' ends brought onto the circle as they were on the ellipse
    C = cd_layout.CHEMICAL
    for d in m.nodes.values():
        x, y, w, h = d.box
        if d.id in plain_chem and abs(h - C) < 0.01 and w > C and abs(w - cd_layout.chemical_width(d.labels[0], d.font)) < 0.5:
            d.box = (x + w / 2 - C / 2, y, C, C)
            for a in m.arcs:
                if a.source == d.id:
                    a.source_at = (a.source_at[0] * C / w, a.source_at[1])
                if a.target == d.id:
                    a.target_at = (a.target_at[0] * C / w, a.target_at[1])
    return m
