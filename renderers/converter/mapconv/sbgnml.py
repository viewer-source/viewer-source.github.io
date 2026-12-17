# Write a map (model.py) as SBGN-ML 0.3, the SBGN exchange format (Bergmann et al. 2020,
# doi:10.1515/jib-2020-0016; schema: libsbgn resources/SBGN.xsd). First direction: from yEd
# GraphML. Colours as the SBML render extension on the map (the spec's Appendix B), annotation
# as RDF in each glyph's extension with identifiers.org links in Newt's form (db:id).
# read() at the end goes the other way, also for Newt's .nwt (SBGN-ML with its settings).
import math, copy, os, re, urllib.parse
from lxml import etree
from . import report
from .annotation import PHENOTYPE_CLASSES, bags as bags_of, from_graphml, from_notes, from_references, kept as keep_links, notes, references, sites
from .layout import bends, border, centre, compartment_of, count_line, count_on, count_place, count_text, decorations, own_places, unbent
from . import newt_layout
from .graphml import DELAY, EQUIV, LINE, CHAR, touches, without_delays
from .model import Map, Node, Arc

NS = 'http://sbgn.org/libsbgn/0.3'
RENDER = 'http://www.sbml.org/sbml/level3/version1/render/version1'
RDF = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#'
XH = 'http://www.w3.org/1999/xhtml'
BQBIOL = 'http://biomodels.net/biology-qualifiers/'
BQMODEL = 'http://biomodels.net/model-qualifiers/'
DRAWING = 'https://viewer-source.github.io/ns/drawing'  # an arc's look SBGN-ML has no element for: rounded bends
S, R = '{%s}' % NS, '{%s}' % RENDER
OLD_RENDER = '{http://projects.eml.org/bcb/sbml/render'  # the render extension before SBML Level 3 (libSBGN's 0.2 examples)
CLASS = {'Macromolecule': 'macromolecule', 'SimpleChemical': 'simple chemical', 'NucleicAcidFeature': 'nucleic acid feature',
         'UnspecifiedEntity': 'unspecified entity', 'Complex': 'complex',
         'Phenotype': 'phenotype', 'SourceAndSink': 'source and sink', 'EmptySet': 'source and sink',
         'Submap': 'submap', 'Compartment': 'compartment', 'Process': 'process', 'OmittedProcess': 'omitted process',
         'UncertainProcess': 'uncertain process', 'Tag': 'tag'}
MULTIMER = ('Macromolecule', 'SimpleChemical', 'NucleicAcidFeature', 'Complex')
PROCESSES = ('Process', 'OmittedProcess', 'UncertainProcess')
OPERATORS = {'and': 'AND', 'or': 'OR', 'not': 'NOT', 'equivalence': EQUIV, 'delay': DELAY}  # SBGN class -> yEd label (delay: Activity Flow)
ARC = {'production': 'production', 'catalysis': 'catalysis', 'inhibition': 'inhibition', 'modulation': 'modulation',
       'stimulation': 'stimulation', 'trigger': 'necessary stimulation'}
# urn:miriam:<db> -> Newt's identifiers.org prefix (annotations-handler.js, dbList)
DB = {'obo.chebi': 'CHEBI', 'hgnc': 'hgnc', 'hgnc.symbol': 'hgnc.symbol', 'uniprot': 'uniprot', 'pubmed': 'pubmed', 'doi': 'doi', 'reactome': 'reactome'}


def identifiers(urns):
    # MIRIAM URNs as identifiers.org links in Newt's form (db:id), those of the databases in DB
    return ['http://identifiers.org/%s:%s' % (DB[db], urllib.parse.quote(re.sub(r'^(CHEBI|HGNC):', '', urllib.parse.unquote(x)), safe=':/()-._~'))
            for db, _, x in (u[len('urn:miriam:'):].partition(':') for u in urns) if db in DB]


def link(u):
    # a kept link (annotation.kept) as an SBGN-ML link: a MIRIAM URN as an identifiers.org link (an accession that
    # names its namespace, GO:0003873, alone; entrez.gene as ncbigene), any other address as written
    if not u.startswith('urn:miriam:'):
        return u
    if identifiers([u]):
        return identifiers([u])[0]
    db, _, x = u[len('urn:miriam:'):].partition(':')
    x = urllib.parse.unquote(x)
    return 'http://identifiers.org/%s' % (x if ':' in x else '%s:%s' % ({'entrez.gene': 'ncbigene'}.get(db, db), x))


# A site a circle stands for without drawing it: an RDF link on its glyph (bqbiol:hasProperty), naming the state
# variable and its value@site, as SBGN editors keep it (Newt keeps RDF links and drops a glyph's notes)
SITE_URN = 'urn:sbgn:site:'


def site_urn(sv, full):
    q = lambda x: urllib.parse.quote(x, safe="@-_.!~*'()")  # encodeURIComponent, @ kept
    return SITE_URN + q(sv) + ':' + q(full)


def site_of(link):
    # (state variable id, value@site) of a site link, None for any other link
    if not link.startswith(SITE_URN):
        return None
    sv, c, full = link[len(SITE_URN):].partition(':')
    full = urllib.parse.unquote(full)
    return (urllib.parse.unquote(sv), full) if c and '@' in full else None


def xml_id(i):
    # yEd's nested ids (n0::n1) are not XML ids
    return re.sub(r'[^\w.-]', '_', i if re.match(r'[A-Za-z_]', i) else '_' + i)


def at(d, ref, p, q, port=None):
    # where an arc read from SBGN-ML meets its glyph, from the glyph's centre (Arc.source_at, target_at): the file's own
    # point (SBGN-ML written here draws as the GraphML it came from; any tool's arc ends kept as the file gives them),
    # unless it lies on the line from the centre toward the next point q (within 1.5 px), which the centre (0, 0) draws
    # the same wherever on it the end stops (Newt stops short of the glyph for the arrowhead, others on its shape); an
    # end at a process's or gate's port is the port itself (each file's own antenna length; the
    # renderer draws a port given outside the glyph as it is, its own 0.5 only where none is given), else its centre
    if ref != d.id:
        if not port:
            return (0.0, 0.0)
        cx, cy = centre(d)
        return (port[0] - cx, port[1] - cy)
    if p is None or q is None:
        return (0.0, 0.0)
    (cx, cy) = centre(d)
    ux, uy, vx, vy = q[0] - cx, q[1] - cy, p[0] - cx, p[1] - cy
    n = math.hypot(ux, uy)
    if not n or (abs(ux * vy - uy * vx) / n <= 1.5 and ux * vx + uy * vy >= 0):
        return (0.0, 0.0)
    return (vx, vy)


def cuts(p, q, box, inset=1):
    # whether the segment p-q runs through the box's inside (Liang-Barsky)
    x, y, w, h = box
    t0, t1 = 0.0, 1.0
    for d, lo, hi, a in ((q[0] - p[0], x + inset, x + w - inset, p[0]), (q[1] - p[1], y + inset, y + h - inset, p[1])):
        if not d:
            if not lo < a < hi:
                return False
            continue
        u, v = sorted(((lo - a) / d, (hi - a) / d))
        t0, t1 = max(t0, u), min(t1, v)
    return t0 < t1


def bbox(parent, x, y, w, h):
    etree.SubElement(parent, S + 'bbox', x=repr(float(x)), y=repr(float(y)), w=repr(float(w)), h=repr(float(h)))


def shifted(diagram, margin=20):
    # the map moved so that it starts at the margin: SBGN-ML's origin is its top left corner,
    # yEd's anywhere
    d = copy.deepcopy(diagram)
    dx = margin - min(n.box[0] for n in d.nodes.values())
    dy = margin - min(n.box[1] for n in d.nodes.values())
    for n in d.nodes.values():
        n.box = (n.box[0] + dx, n.box[1] + dy) + tuple(n.box[2:])
    for a in d.arcs:
        a.points = [(x + dx, y + dy) for x, y in a.points]
    return d


UNKNOWN = 'Unknown (a dashed arc)'  # the note of an arc drawn dashed (CellDesigner's unknown catalysis, ...)


def note(el, lines):  # lines as the element's notes (xhtml)
    h = etree.SubElement(etree.SubElement(el, S + 'notes'), '{%s}html' % XH, nsmap={None: XH})
    etree.SubElement(h, '{%s}body' % XH).text = '\n'.join(lines)


REACH = 20  # px beyond a process's or gate's box: a bend there that only imitates its antenna joins the antenna


def write(diagram, newt=False, af=None):
    # the drawing of the source kept (bends, arcs at yEd ports), processes and gates with their antennas;
    # newt: the map adjusted as Newt needs it (newt_layout); without it the
    # SBGN-ML of the source, its compartments as drawn; af False: Process Description whatever the map (sbml.write
    # reads this drawing)
    # an Activity Flow map (activities, no process glyph: read from SBGN-ML Activity Flow or SBML-qual) is written as one,
    # its delays kept; every other map as Process Description
    af = af is not False and not any(d.kind in PROCESSES for d in diagram.nodes.values()) and \
        any(d.data.get('SBGN class') == 'biological activity' for d in diagram.nodes.values())
    if af:  # only what Activity Flow can say: no complex drawn with members, no state variable, influences and logic arcs
        inside = {d.parent for d in diagram.nodes.values()}
        odd = [i for i, d in diagram.nodes.items() if (d.kind == 'Complex' and i in inside) or (d.kind in CLASS and d.states)] + \
              [a.id for a in diagram.arcs if a.head not in (None, 'stimulation', 'inhibition', 'modulation', 'trigger')]
        if odd:
            af = False
            report.say('changed', 'written as Process Description: Activity Flow has no form for %s' % ', '.join(odd[:5]))
    diagram = shifted(diagram) if af else without_delays(shifted(diagram), 'SBGN Process Description')
    if newt:
        diagram = newt_layout.adjust(diagram)
    N = diagram.nodes
    sv_texts = [t for d in N.values() for t, _, _ in d.states]
    ids = {i: xml_id(i) for i in N}
    ann = from_graphml(diagram)
    comps = {i for i, d in N.items() if d.kind == 'Compartment'}
    ops = {i for i, d in N.items() if d.kind == 'Operator'}
    hubs = {i for i, d in N.items() if d.kind in PROCESSES} | ops
    eq = {i for i in ops if N[i].labels[:1] == [EQUIV]}  # its output, a plain line to the generic entity, keeps its direction

    # arcs in SBGN's direction: a consumption runs from the entity to the process (yEd maps
    # also draw it the other way), a logic arc from the entity into its gate
    arcs = []
    for a in diagram.arcs:
        s, t, pts, s_at, t_at = a.source, a.target, list(a.points), a.source_at, a.target_at
        given = (s_at, t_at)  # the ends as the map gives them: a process's or gate's port kept (below)
        if a.head is None and N[s].kind == 'Tag' and N[t].kind == 'Tag':
            report.say('left out', 'arc %s: a line between two tags has no SBGN form, left out' % a.id); continue
        if a.head is None and (N[s].kind == 'Tag') != (N[t].kind == 'Tag'):  # a tag's line: an equivalence arc, from the entity
            if N[s].kind == 'Tag':
                s, t, pts, s_at, t_at, given = t, s, pts[::-1], t_at, s_at, given[::-1]
            arcs.append((a, 'equivalence arc', s, t, pts, s_at, t_at, given)); continue
        if a.head is None:
            if s in hubs - eq and t not in hubs:
                s, t, pts, s_at, t_at, given = t, s, pts[::-1], t_at, s_at, given[::-1]
            cls = 'logic arc' if t in ops or s in eq else 'consumption'
        else:
            cls = ARC.get(a.head)
            if cls is None:
                report.say('left out', 'arc %s: no SBGN arc for %s, left out' % (a.id, a.head)); continue
        if N[s].kind == 'Phenotype' and N[s].data.get('SBGN class') not in PHENOTYPE_CLASSES:  # a perturbing agent, a submap or neither: not guessed
            report.say('warning', 'arc %s: leaves phenotype %s (%s), kept, though SBGN Process Description gives a phenotype no outgoing arc'
                       % (a.id, s, N[s].labels[0] if N[s].labels else ''))
        if a.tail:
            report.say('left out', 'arc %s: its arrow at the source has no place in SBGN-ML, dropped' % a.id)
        arcs.append((a, cls, s, t, pts, s_at, t_at, given))

    # a process or gate has two ports, on the line from its inputs to its outputs (the spec,
    # 2.10): port 1 where the consumptions (gate inputs) come in, port 2 where the products leave.
    # An arc comes in from its last bend (glycogen: IRS1 from the left, through a bend below)
    ports = {}
    for p in hubs:
        ins = [pts[-1] if pts else centre(N[s]) for _, c, s, t, pts, *_ in arcs if t == p and c in ('consumption', 'logic arc')]
        outs = [pts[0] if pts else centre(N[t]) for _, c, s, t, pts, *_ in arcs if s == p and (c == 'production' or p in ops)]
        (cx, cy), w, h = centre(N[p]), N[p].box[2], N[p].box[3]
        # a port the map gives (an arc's end more than 0.5 px outside the glyph's box: read from SBGN-ML)
        # is kept, the other one mirrored through the centre; both in one place (a file's slip): neither.
        # The same rule as the renderer's (the viewer's yrender, its header: ports), the master
        out_of = lambda o: abs(o[0]) > w / 2 + 0.5 or abs(o[1]) > h / 2 + 0.5
        gin = next(((cx + g[1][0], cy + g[1][1]) for _, c, s, t, _, _, _, g in arcs
                    if t == p and c in ('consumption', 'logic arc') and out_of(g[1])), None)
        gout = next(((cx + g[0][0], cy + g[0][1]) for _, c, s, t, _, _, _, g in arcs
                     if s == p and (c == 'production' or p in ops) and out_of(g[0])), None)
        if gin and gout and math.dist(gin, gout) < 2:
            gin = gout = None
        if gin or gout:
            one = gin or (2 * cx - gout[0], 2 * cy - gout[1])
            two = gout or (2 * cx - gin[0], 2 * cy - gin[1])
            ports[p] = ('horizontal' if abs(two[0] - one[0]) >= abs(two[1] - one[1]) else 'vertical', one, two)
            continue
        mean = lambda q, d: (sum(x for x, _ in q) / len(q), sum(y for _, y in q) / len(q)) if q else d
        a, b = mean(ins, (cx, cy)), mean(outs, (cx, cy))
        if p in ops and outs:  # a gate faces what it controls (the viewer's renderer the same)
            a = (cx, cy)
        if a == b:  # reversible (products on both sides): the line through the first two
            q = outs[:2] if len(outs) > 1 else [(cx - 1, cy), (cx + 1, cy)]
            a, b = q[0], q[1]
        vx, vy = b[0] - a[0], b[1] - a[1]
        horizontal = abs(vx) >= abs(vy)
        k = (1 if (vx if horizontal else vy) >= 0 else -1)
        side = w if horizontal else h
        r = side / 2 + 10  # the renderer's antenna: 10 px from the side
        one = (cx - k * r, cy) if horizontal else (cx, cy - k * r)
        two = (cx + k * r, cy) if horizontal else (cx, cy + k * r)
        ports[p] = ('horizontal' if horizontal else 'vertical', one, two)

    root = etree.Element(S + 'sbgn', nsmap={None: NS})
    # language, not version: libsbgn's schema lists no PD version after 1.3
    m = etree.SubElement(root, S + 'map', id=xml_id(diagram.name.replace('-', '_')), language='activity flow' if af else 'process description')

    # colours and font sizes: one render style per fill, outline and size (the source's sizes kept)
    fills = {}
    for i, d in N.items():
        if d.fill or d.line or d.font or d.weight or d.text or d.bold:
            fills.setdefault((d.fill.lower() if d.fill else None, d.line and d.line.lower(), d.font, d.weight, False,
                              d.text and d.text.lower(), d.bold), []).append(ids[i])
        if d.small or d.small_weight:
            n = len(decorations(d)[1])
            fills.setdefault((None, None, d.small, d.small_weight, False, None, False), []).extend(['%s_sv%d' % (ids[i], k) for k in range(len(d.states))] +
                                                         ['%s_ui%d' % (ids[i], k) for k in range(n)])
    for a, *_ in arcs:  # an arc's colour and width: a style naming the arc (arcs' styles and glyphs' apart)
        if a.line or a.weight:
            fills.setdefault((None, a.line and a.line.lower(), None, a.weight, True, None, False), []).append(xml_id(a.id))
    # the map's clone markers' colour (the viewer's drawing namespace), from a marked node that carries one
    cc = next((d.data['SBGN clone colour'] for d in N.values() if d.data.get('SBGN clone') and d.data.get('SBGN clone colour')), None)
    ext = None
    if cc and not newt:
        ext = etree.SubElement(m, S + 'extension')
        etree.SubElement(ext, '{%s}drawing' % DRAWING, nsmap={None: DRAWING}, clones='on', **{'clone-colour': cc})
    if fills:
        ri = etree.SubElement(ext if ext is not None else etree.SubElement(m, S + 'extension'), R + 'renderInformation', nsmap={None: RENDER},
                              id='renderInformation')
        cd = etree.SubElement(ri, R + 'listOfColorDefinitions')
        etree.SubElement(cd, R + 'colorDefinition', id='black', value='#000000')
        st = etree.SubElement(ri, R + 'listOfStyles')
        for k, ((f, line, size, weight, _, text, bold), members) in enumerate(fills.items()):
            s = etree.SubElement(st, R + 'style', id='style_%d' % k, idList=' '.join(members))
            g = etree.SubElement(s, R + 'g', stroke='black')
            if f:
                etree.SubElement(cd, R + 'colorDefinition', id='color_%d' % k, value=f)
                g.set('fill', 'color_%d' % k)
            if line:
                etree.SubElement(cd, R + 'colorDefinition', id='line_%d' % k, value=line)
                g.set('stroke', 'line_%d' % k)
            g.set('stroke-width', '%g' % (weight or 1))
            if size:
                g.set('font-size', '%g' % size)
            if text:  # a label's colour and weight as Newt writes them: the colour by value, as Newt reads no definition there
                g.set('font-color', text.lower())
            if bold:
                g.set('font-weight', 'bold')

    def rdf(g, i, bags):  # the glyph's annotation: one Description, a (namespace, qualifier, links) bag each
        e = etree.SubElement(g, S + 'extension')
        r = etree.SubElement(etree.SubElement(e, S + 'annotation', nsmap={None: NS}), '{%s}RDF' % RDF,
                             nsmap=dict([('rdf', RDF)] + [({BQBIOL: 'bqbiol', BQMODEL: 'bqmodel'}[ns], ns) for ns, _, _ in bags]))
        desc = etree.SubElement(r, '{%s}Description' % RDF, {'{%s}about' % RDF: '#' + ids[i]})
        for ns, q, uris in bags:
            bag = etree.SubElement(etree.SubElement(desc, '{%s}%s' % (ns, q)), '{%s}Bag' % RDF)
            for u in uris:
                etree.SubElement(bag, '{%s}li' % RDF, {'{%s}resource' % RDF: u})

    def annotate(g, i, d, undrawn, hidden=()):
        if d.kind not in CLASS or d.kind == 'Tag':
            return
        lines = notes(d.data, undrawn) if d.kind not in PROCESSES else []
        if lines:  # the family's name, its members' sites, its own sites no state variable holds
            note(g, lines)
        bags = []
        lab = ' '.join(d.labels[0].split()) if d.labels else ''
        if d.kind not in PROCESSES and lab in ann:
            family, urns = ann[lab]
            uris = identifiers(urns)
            if uris:
                bags.append((BQBIOL, 'hasVersion' if family else 'is', uris))
        bags += [({'bqbiol': BQBIOL, 'bqmodel': BQMODEL}[pre], q, [link(u) for u in links])
                 for pre, q, links in bags_of(d.data) if pre in ('bqbiol', 'bqmodel')]  # the other links, as read
        refs = references(d.data.get('References'))  # a process's references (any glyph's), one bag each, as MINERVA holds them
        uris = identifiers(refs)
        if len(uris) < len(refs):
            report.say('left out', '%s: references of databases SBGN-ML links are not written for: %s' % (
                lab or i, ' '.join(u for u in refs if u.split(':')[2] not in DB)))
        bags += [(BQBIOL, 'isDescribedBy', [u]) for u in uris]
        if hidden:  # the sites a circle stands for without drawing them, each naming its circle
            bags.append((BQBIOL, 'hasProperty', [site_urn(sv, full) for sv, full in hidden]))
        if bags:
            rdf(g, i, bags)

    def glyph(parent, i):
        d = N[i]
        x, y, w, h = d.box
        if d.kind == 'Operator':
            cls = {v.upper(): k for k, v in OPERATORS.items()}.get((d.labels[0] if d.labels else '').strip().upper())  # τ: Τ
            if cls is None:
                report.say('left out', 'gate %s: label %r is not AND, OR, NOT or %s, left out' % (i, d.labels[:1], EQUIV)); return
        elif d.kind in CLASS:
            cls = CLASS[d.kind] + (' multimer' if d.count > 1 and d.kind in MULTIMER else '')
            if DRAWN_AS.get(d.data.get('SBGN class')) == d.kind or (d.kind == 'Phenotype' and d.data.get('SBGN class') == 'submap'):
                # only on the glyph it belongs to (changed in yEd: dropped); a submap from CellDesigner's notes: its phenotype
                cls = d.data['SBGN class']
            if af and d.kind in ACTIVITY.values() and d.kind != 'Phenotype':  # an activity, its entity in its unit
                cls = 'biological activity'
            if i in term:
                cls = 'terminal'
        else:
            report.say('left out', 'node %s: no SBGN glyph for %s, left out' % (i, d.kind)); return
        g = etree.SubElement(parent, S + 'glyph', {'class': cls, 'id': ids[i]})
        q = None if i in term else compartment_of(N, i)
        if q and (d.parent is None or N[d.parent].kind != 'Complex'):  # a compartment's: the one around it
            g.set('compartmentRef', ids[q])
        if i in ports:
            g.set('orientation', ports[i][0])
        if d.kind == 'Tag':
            g.set('orientation', d.way or 'right')
        site, undrawn = sites(d.data, [t for t, _, _ in d.states])
        # a site in the circle's text is drawn (written as its variable); one from PTM is not (a site link)
        hidden = [('%s_sv%d' % (ids[i], k), txt + '@' + site[k]) for k, (txt, _, _) in enumerate(d.states) if site[k] and '@' not in txt]
        annotate(g, i, d, undrawn, hidden)
        if d.kind == 'Compartment' and d.oval and not newt:  # an oval, in the glyph's extension (SBGN-ML has no shape for a
            # compartment, which the spec lets take any shape; Newt draws every compartment its own way)
            x_ = g.find(S + 'extension')
            etree.SubElement(x_ if x_ is not None else etree.SubElement(g, S + 'extension'), '{%s}drawing' % DRAWING, {'shape': 'ellipse'}, nsmap={None: DRAWING})
        name = '' if d.kind in PROCESSES or not d.labels else d.labels[0]  # a second label is a unit (N:2)
        if d.kind != 'Operator' and name:
            lab = etree.SubElement(g, S + 'label', text=name)
            if d.kind == 'Compartment' and d.label_at:
                lines = name.split('\n')
                bbox(lab, x + d.label_at[0], y + d.label_at[1], max(len(t) for t in lines) * CHAR, len(lines) * LINE)
        elif d.kind == 'Operator' and cls != 'equivalence':  # the equivalence glyph has no label (the spec, 2.9.4)
            etree.SubElement(g, S + 'label', text=cls.upper())
        if d.data.get('SBGN clone') and d.kind in CLASS and d.kind not in PROCESSES:  # a clone marker, after the label
            cl = etree.SubElement(g, S + 'clone')
            if d.data.get('SBGN clone label'):
                etree.SubElement(cl, S + 'label', text=d.data['SBGN clone label'])
        bbox(g, x, y, w, h)
        states, units = decorations(d, sv_texts)
        for k, ((txt, _, _), box) in enumerate(zip(d.states, states)):
            sv = etree.SubElement(g, S + 'glyph', {'class': 'state variable', 'id': '%s_sv%d' % (ids[i], k)})
            st = etree.SubElement(sv, S + 'state', value=txt.partition('@')[0])
            if '@' in txt and site[k]: st.set('variable', site[k])
            bbox(sv, *box)
        # an activity's first unit names its entity (its shape; the reader's SBGN unit), its label the molecule's name;
        # none for a protein without a name in a unit, as the reader takes it
        entity = af and cls == 'biological activity' and (d.kind != 'Macromolecule' or d.data.get('SBGN unit') or d.units or d.count > 1)
        if entity and not d.units:  # where the reader found it (SBGN unit at), else where the viewer draws it
            units = [('', unit_box(d, x, y, w, h))] + list(units)
        for k, (u, box) in enumerate(units):
            ui = etree.SubElement(g, S + 'glyph', {'class': 'unit of information', 'id': '%s_ui%d' % (ids[i], k)})
            etree.SubElement(ui, S + 'label', text=u)
            if entity and k == 0:
                etree.SubElement(ui, S + 'entity', name=d.data.get('SBGN unit') or
                                 {v: k for k, v in ACTIVITY.items()}[d.kind] + (' multimer' if d.count > 1 else ''))
            bbox(ui, *box)
        for j in kids.get(i, []) if d.kind == 'Complex' else []:
            glyph(g, j)
        for j in (k for k, s in term.items() if s == i):
            glyph(g, j)
        if i in ports:
            for k, (px, py) in enumerate(ports[i][1:]):
                etree.SubElement(g, S + 'port', id='%s.%d' % (ids[i], k + 1), x=repr(float(px)), y=repr(float(py)))

    # a terminal: a tag the file says is one, its submap the one whose border it touches (yEd keeps both at the top level)
    subs = [i for i, d in N.items() if d.kind == 'Submap']
    term = {}
    for i, d in N.items():
        if d.kind == 'Tag' and d.data.get('SBGN class') == 'terminal':
            near = [j for j in subs if touches(d.box, N[j].box)]
            if near:
                term[i] = min(near, key=lambda j: math.dist(centre(d), centre(N[j])))
            else:
                report.say('warning', 'terminal %s: on no submap, written as a tag' % i)
    kids = {}
    for i, d in N.items():
        kids.setdefault(d.parent if d.parent in N else None, []).append(i)
    # compartments first, outer before inner (drawn under the rest), then every node outside a complex
    depth = lambda i: 0 if compartment_of(N, i) is None else 1 + depth(compartment_of(N, i))
    order = sorted((i for i, d in N.items() if (d.parent is None or N[d.parent].kind != 'Complex') and i not in term),
                   key=lambda i: (N[i].kind != 'Compartment', depth(i) if N[i].kind == 'Compartment' else 0))
    for i in order:
        glyph(m, i)

    made = {g.get('id') for g in m.iter(S + 'glyph')}
    def crossed(line, s, t):
        # the nodes a line runs through, besides its own ends and what holds them; a node outside the
        # rectangle the line spans is left out before the exact test (the same result, faster on large maps)
        ends = {s, t}
        for i in (s, t):
            while N[i].parent is not None:
                i = N[i].parent; ends.add(i)
        xs, ys = [p[0] for p in line], [p[1] for p in line]
        return {i for i, d in N.items() if d.kind != 'Compartment' and i not in ends and (d.parent is None or N[d.parent].kind == 'Compartment')
                and d.box[0] < max(xs) and min(xs) < d.box[0] + d.box[2] and d.box[1] < max(ys) and min(ys) < d.box[1] + d.box[3]
                and any(cuts(p, q, d.box) for p, q in zip(line, line[1:]))}
    turned = []  # arcs that meet a process from the side or behind: they turn at its antenna's tip
    for a, cls, s, t, pts, s_at, t_at, _ in arcs:
        if ids[s] not in made or ids[t] not in made:
            continue
        # the ends: a process's or gate's port on its flux side, else where the arc meets the
        # node's border (a yEd port: its own point)
        # a product leaves by port 2; of a reversible process (no consumption), by the nearer port
        k = 2
        if s in ports and s not in ops and not any(c == 'consumption' and y == s for _, c, _, y, *_ in arcs):
            dist = lambda q: (q[0] - centre(N[t])[0]) ** 2 + (q[1] - centre(N[t])[1]) ** 2
            k = 1 if dist(ports[s][1]) < dist(ports[s][2]) else 2
        src = '%s.%d' % (ids[s], k) if s in ports else ids[s]
        tgt = ids[t] + '.1' if t in ports and cls in ('consumption', 'logic arc') else ids[t]
        p0 = ports[s][k] if s in ports else None
        p1 = ports[t][1] if tgt.endswith('.1') and t in ports else None
        # a bend near a process or gate at or behind its antenna's tip drew the antenna: the antenna draws it now
        if p0:
            pts = antenna(N[s], p0, pts)
        if p1:
            pts = antenna(N[t], p1, pts[::-1])[::-1]
        nxt = pts[0] if pts else (p1 or centre(N[t]))
        prv = pts[-1] if pts else (p0 or centre(N[s]))
        if p0 is None:
            p0 = (centre(N[s])[0] + s_at[0], centre(N[s])[1] + s_at[1]) if any(s_at) else border(N[s], nxt)
            if newt and any(s_at) and s not in hubs:
                pts = newt_layout.leaving(N[s], p0, nxt, border(N[s], nxt)) + pts
        if p1 is None:
            p1 = (centre(N[t])[0] + t_at[0], centre(N[t])[1] + t_at[1]) if any(t_at) else border(N[t], prv)
            if newt and any(t_at) and t not in hubs:
                pts = pts + newt_layout.leaving(N[t], p1, prv, border(N[t], prv))
        if any(hub in ports and hub not in ops and (hub == s or tgt.endswith('.1')) and sideways(N[hub], end, q)
               for hub, end, q in ((s, p0, pts[0] if pts else p1), (t, p1, pts[-1] if pts else p0))):
            turned.append(a.id)
        # plain: every bend the source draws (the SBGN-ML looks as its GraphML), only a bend exactly on the line
        # between its neighbours left out. For Newt, key bends only: a bend stays if leaving it out moves the line by
        # more than 20 px (layout.bends, as for CellDesigner), or the line without it runs through a node it does not
        # run through now; then a bend on or near (5 px) the straight line between its neighbours is left out (the
        # bends that placed the process in CellDesigner, and the 3 px stubs at its ports, are not needed)
        line = [p0] + pts + [p1]
        if not newt:
            pts = unbent(line, 0.5)[1:-1] if a.curve is None else pts  # a curve's point on a straight run still places its curve
        else:
            key = [p0] + bends(line) + [p1]
            if crossed(key, s, t) - crossed(line, s, t):
                key = line
            pts = unbent(key, 5)[1:-1]
        if newt:
            pts = newt_layout.unaimed(pts, p0 if s in ports else centre(N[s]), p1 if t in ports else centre(N[t]))
        if af:
            cls = INFLUENCE.get(cls, cls)
        e = etree.SubElement(m, S + 'arc', {'class': cls, 'id': xml_id(a.id), 'source': src, 'target': tgt})
        if a.dashed:  # SBGN PD has no unknown arc: kept in its notes
            note(e, [UNKNOWN])
        if (a.rounded or a.curve is not None) and not newt:  # its bends drawn rounded or curved, in the arc's extension
            # (SBGN-ML has bend points, no corner style; Newt writes no arc extension back); a curve by its straightness,
            # its next points the bend points of yEd's Quadratic curve
            look = {'curve': repr(float(a.curve))} if a.curve is not None else {'rounded': 'true'}
            etree.SubElement(etree.SubElement(e, S + 'extension'), '{%s}drawing' % DRAWING, look, nsmap={None: DRAWING})
        if a.count and cls in ('consumption', 'production'):  # its cardinality, a glyph of the arc beside it
            drawn = [p0] + pts + [p1]  # the line as written, from the entity: a reader measures the place on it
            x, y, w, h = count_on(drawn[::-1] if N[s].kind in PROCESSES else drawn, a.count, a.count_at)
            c = etree.SubElement(e, S + 'glyph', {'class': 'cardinality', 'id': xml_id(a.id) + '_card'})
            etree.SubElement(c, S + 'label', text=a.count)
            etree.SubElement(c, S + 'bbox', x=repr(float(x)), y=repr(float(y)), w=repr(float(w)), h=repr(float(h)))
        etree.SubElement(e, S + 'start', x=repr(float(p0[0])), y=repr(float(p0[1])))
        for q in pts:
            etree.SubElement(e, S + 'next', x=repr(float(q[0])), y=repr(float(q[1])))
        etree.SubElement(e, S + 'end', x=repr(float(p1[0])), y=repr(float(p1[1])))
    if turned:
        report.say('changed', '%d %s a process from the side or behind and %s at its antenna\'s tip: %s'
                   % (len(turned), 'arcs meet' if len(turned) > 1 else 'arc meets', 'turn' if len(turned) > 1 else 'turns', ', '.join(turned)))
    return etree.tostring(root, pretty_print=True, xml_declaration=True, encoding='UTF-8').decode('utf-8')


def antenna(d, tip, pts):
    # pts from the antenna's tip outward without the bends near it (REACH beyond the glyph's box or the tip) that lie
    # on its side of the glyph, at or behind the tip: they drew the antenna, or the turn of the inputs into a gate (iNOS),
    # which the antenna now draws; a bend past the tip is a corner of the line, one beside or behind the glyph routes
    # the line around it, and both stay
    (cx, cy) = centre(d)
    ux, uy = tip[0] - cx, tip[1] - cy
    r = math.hypot(ux, uy)
    reach = max(max(d.box[2], d.box[3]) / 2, r) + REACH
    while pts and r:
        vx, vy = pts[0][0] - cx, pts[0][1] - cy
        if math.hypot(vx, vy) > reach or not 0 < (ux * vx + uy * vy) / r <= r + 0.5:
            break
        pts = pts[1:]
    return pts


def sideways(d, tip, q):
    # whether the line from the antenna's tip to q turns more than 45 degrees off the antenna (from the side or behind)
    (cx, cy) = centre(d)
    ux, uy, vx, vy = tip[0] - cx, tip[1] - cy, q[0] - tip[0], q[1] - tip[1]
    n = math.hypot(ux, uy) * math.hypot(vx, vy)
    return n > 0 and (ux * vx + uy * vy) / n < math.sqrt(0.5)


def text_of(el):  # an element's notes as plain text
    return ''.join(nt.itertext()) if (nt := el.find(S + 'notes')) is not None else ''


# --- reading SBGN-ML (and Newt's .nwt) into the map model (docs/SBGNML.md, The way back)
KIND = {v: k for k, v in CLASS.items() if k != 'SourceAndSink'}  # source and sink: yEd's EmptySet
KIND['empty set'] = 'EmptySet'  # SBGN PD L1 V2's name for source and sink (2.4.7), not yet in libSBGN 0.3's schema
KIND.update(association='Process', dissociation='Process')  # read as the generic process (MINERVA, Newt)
KIND['perturbing agent'] = 'Phenotype'  # as in CellDesigner
KIND['perturbation'] = 'Phenotype'  # Activity Flow's perturbation, drawn as the perturbing agent (else left out: CaMKII's Depolarization)
# SBGN classes the atlas maps draw as another glyph (association and dissociation as the generic process, a perturbing
# agent as a phenotype), kept as the node property SBGN class (shown as themselves): yrender draws
# the circles from it, yEd's PerturbingAgent carries the agent in GraphML, and SBGN-ML is written with the class again
DRAWN_AS = {'association': 'Process', 'dissociation': 'Process', 'perturbing agent': 'Phenotype', 'perturbation': 'Phenotype'}  # class: the atlas glyph (a
# submap is read as itself, yEd's Submap, a rectangle)
HEAD = {'consumption': None, 'logic arc': None, 'production': 'production', 'catalysis': 'catalysis',
        'inhibition': 'inhibition', 'modulation': 'modulation', 'stimulation': 'stimulation',
        'necessary stimulation': 'trigger'}
COUNT = ('cardinality', 'stoichiometry')  # an arc's count glyph: libSBGN's class (the one written), and the class
# Reactome's export gives it
# Activity Flow (L1V1.2, read only): an activity is drawn as the entity it comes
# from, CellDesigner's way. Its unit of information's shape gives the glyph (none: a protein;
# perturbation: phenotype, as in CellDesigner), its label (the molecule's name) stays a unit, and the
# node properties SBGN class (biological activity) and SBGN unit (the unit's entity, if any) keep it; the
# influences are arcs between entities; a delay is an Operator labelled tau; a submap, its terminals and
# the tags as in PD (yEd's Submap and Tags; whichever way the file names its language); an equivalence arc
# is a plain line. In Newt's hybrid maps (PD and AF) an activity joined to its entity by a performance
# arc is that entity, as in CellDesigner's reduced notation, and "activity" at the end of an activity's
# label goes
ACTIVITY = {'macromolecule': 'Macromolecule', 'nucleic acid feature': 'NucleicAcidFeature', 'simple chemical': 'SimpleChemical',
            'unspecified entity': 'UnspecifiedEntity', 'complex': 'Complex', 'perturbation': 'Phenotype'}
HEAD.update({'positive influence': 'stimulation', 'negative influence': 'inhibition', 'unknown influence': 'modulation'})
INFLUENCE = {'stimulation': 'positive influence', 'inhibition': 'negative influence', 'modulation': 'unknown influence'}  # written
URN = {v: k for k, v in DB.items()}


def unit_box(d, x, y, w, h):
    # the box of an activity's unit with no text, from SBGN unit at (its centre on the activity's box as two ratios,
    # then its width and height as ratios of the box's); a size not kept, or a value that is not a number, gives the
    # viewer's: 0.3 of the activity's height, twice as wide (as high for a simple chemical), at the top right
    try:
        at = [float(v) for v in (d.data.get('SBGN unit at') or '').split()]
    except ValueError:
        at = []
    if len(at) not in (2, 4) or not all(math.isfinite(v) for v in at):
        at = []
    uh = h * 0.3
    entity = d.data.get('SBGN unit') or {v: k for k, v in ACTIVITY.items()}.get(d.kind, '')
    uw = uh if entity.replace(' multimer', '') == 'simple chemical' else 2 * uh
    if len(at) == 4 and at[2] > 0 and at[3] > 0:
        uw, uh = at[2] * w, at[3] * h
    if at:
        return (x + w / 2 + at[0] * w - uw / 2, y + h / 2 + at[1] * h - uh / 2, uw, uh)
    return (x + w - uw - max(4, w * 0.1), y - uh / 2, uw, uh)


def urn(uri):
    # an identifiers.org link (db:id, or the older db/id) or a MIRIAM URN as a MIRIAM URN
    if uri.startswith('urn:miriam:'):
        return uri
    m = re.match(r'https?://identifiers\.org/(?:([\w.]+)/|([\w.]+):)?(.+)$', uri, re.I)
    if not m:
        return None
    db, x = m.group(1) or m.group(2), m.group(3)
    if db is None or db.upper() == 'CHEBI':
        return 'urn:miriam:obo.chebi:CHEBI%3A' + x.split(':')[-1] if (db or x).upper().startswith('CHEBI') else None
    if db.upper() == 'GO':  # an accession that names its namespace
        return 'urn:miriam:obo.go:GO%3A' + x.split(':')[-1]
    return 'urn:miriam:%s:%s' % (URN.get(db, db.lower()), x)


def colour(c, defs):
    # a render colour (an id or #RRGGBB[AA]) as yEd writes it: #RRGGBB, #RRGGBBAA when not opaque
    v = defs.get(c, c)
    if not v or not v.startswith('#'):
        return None
    v = v.upper()
    return v[:7] if len(v) == 9 and v.endswith('FF') else v


def text_colour(c, defs):
    # a label's colour as yEd writes it (#RGB written out), None for black, the default
    v = colour(c, defs)
    if v and re.fullmatch(r'#[0-9A-F]{3}', v):
        v = '#' + ''.join(k * 2 for k in v[1:])
    return None if not v or v in ('#000000', '#000000FF') else v


def hidden_sites(states, sv_ids, links):
    # the sites of a glyph's site links in the order of its circles: each on the circle it names when the value
    # matches, else on the first circle of its value showing no site; a circle that draws its site keeps it (the
    # link dropped); the sites no circle takes after
    left, got = list(links), [None] * len(states)
    for k, (txt, _, _) in enumerate(states):
        j = next((j for j, (sv, full) in enumerate(left) if sv == sv_ids[k] and full.partition('@')[0] == txt), None)
        if j is not None:
            got[k] = left.pop(j)[1]
        elif '@' in txt:
            left = [x for x in left if x[0] != sv_ids[k]]
    for sv, full in list(left):
        k = next((k for k, (txt, _, _) in enumerate(states) if got[k] is None and '@' not in txt and txt == full.partition('@')[0]), None)
        if k is not None:
            got[k] = full; left.remove((sv, full))
    return list(dict.fromkeys([x for x in got if x] + [full for _, full in left]))


def unique_ids(m):
    """Glyph element -> the id it is read under: a glyph whose id an earlier glyph already has gets <id>_<k>
    (k from 2, the first id not in the map: glyphs, ports, arcs), so two glyphs of one id are both kept. sbgn_edit.js
    unique() gives the same ids and takes each arc's ends from the build's GraphML."""
    els = list(m.iter(S + 'glyph'))
    taken, seen, out = {e.get('id') for e in m.iter() if isinstance(e.tag, str) and e.get('id')}, {}, {}  # ports and arcs too
    for g in els:
        i = g.get('id')
        if i in seen:
            k = seen[i] + 1
            while '%s_%d' % (i, k) in taken:
                k += 1
            seen[i] = k
            out[g] = '%s_%d' % (i, k)
            taken.add(out[g])
        else:
            seen[i] = 1
    return out


def nearest(boxes, p, hub):
    """Of glyphs sharing an id, the one an arc's end p meets: the nearest outline, on a tie the kind the arc's end
    takes (hub: a process or gate). boxes: (id, (x, y, w, h), is_hub)."""
    def far(b):
        x, y, w, h = b
        dx, dy = max(x - p[0], 0, p[0] - x - w), max(y - p[1], 0, p[1] - y - h)
        return math.hypot(dx, dy) if dx or dy else -min(p[0] - x, x + w - p[0], p[1] - y, y + h - p[1])
    return min(boxes, key=lambda c: (round(abs(far(c[1])), 3) if p else 0, c[2] != hub))[0]


def maps(path):
    # the ids of the maps in an SBGN-ML file (libsbgn 0.3 allows several; the submaps of one pathway, Reactome's)
    root = etree.parse(path, etree.XMLParser(remove_comments=True, remove_pis=True)).getroot()
    return [m.get('id') or '' for m in root if isinstance(m.tag, str) and etree.QName(m).localname == 'map' and
            (etree.QName(m).namespace or '').startswith('http://sbgn.org/libsbgn/')]


def num(v):
    # a coordinate or size; a decimal comma (60,5), as tools write numbers in some languages, is read as a point
    if isinstance(v, str) and v.count(',') == 1 and '.' not in v:
        v = v.replace(',', '.')
    return float(v)


def beziers(a):
    # an arc whose every piece (to each next and to the end) is a Bezier curve, SBGN-ML's own (one control point:
    # quadratic, two: cubic), as the points of a curve of straightness 0 (yEd's Quadratic curve): one point a piece, the
    # crossing of the piece's tangents at its two ends, so a run of equal pieces of a circle comes back as that circle.
    # None when a piece has no control point (a line with some straight pieces keeps its points as bend points)
    steps = a.findall(S + 'next') + a.findall(S + 'end')
    st = a.find(S + 'start')
    if st is None or not steps or any(not q.findall(S + 'point') for q in steps):
        return None
    xy = lambda e: (num(e.get('x')), num(e.get('y')))
    out, p0 = [], xy(st)
    for q in steps:
        c, p1 = [xy(c) for c in q.findall(S + 'point')][:2], xy(q)
        if len(c) == 1:
            out.append(c[0])
        else:  # where the tangents at the two ends cross; parallel tangents: the middle of the two control points
            d1, d2 = (c[0][0] - p0[0], c[0][1] - p0[1]), (p1[0] - c[1][0], p1[1] - c[1][1])
            den = d1[0] * d2[1] - d1[1] * d2[0]
            if abs(den) < 1e-9:
                out.append(((c[0][0] + c[1][0]) / 2, (c[0][1] + c[1][1]) / 2))
            else:
                k = ((p1[0] - p0[0]) * d2[1] - (p1[1] - p0[1]) * d2[0]) / den
                out.append((p0[0] + k * d1[0], p0[1] + k * d1[1]))
        p0 = p1
    return out


def read(path, which=0):
    # the file's map number which (0: the first); a file of several maps names them each in the messages
    root = etree.parse(path, etree.XMLParser(remove_comments=True, remove_pis=True)).getroot()  # a comment among a glyph's children is no element
    for e in root.iter(etree.Element):  # libsbgn 0.1 and 0.2 files: the same elements in an older namespace
        if e.tag.startswith('{http://sbgn.org/libsbgn/'):
            e.tag = S + etree.QName(e).localname
        elif e.tag.startswith(OLD_RENDER):  # the render extension's earlier namespace (SBML Layout's render level 2): the same elements
            e.tag = R + etree.QName(e).localname
            for a in [a for a in e.attrib if a.startswith(OLD_RENDER)]:
                e.set(etree.QName(a).localname, e.attrib.pop(a))
        if e.tag.startswith(R):  # render attributes written with the namespace's prefix (ns1:idList, ns1:fill: libsbgn's
            for a in [a for a in e.attrib if a.startswith(R)]:  # Java writer) read as the plain ones
                e.set(a[len(R):], e.attrib.pop(a))
    every = root.findall(S + 'map')
    if not 0 <= which < len(every):
        raise ValueError('the file has %d map%s: no map %d' % (len(every), '' if len(every) == 1 else 's', which + 1))
    m = every[which]
    if len(every) > 1:
        report.say('summary', 'map %d of %d in the file (%s)' % (which + 1, len(every), m.get('id') or 'no id'))
    defs = {c.get('id'): c.get('value') for c in m.iter(R + 'colorDefinition')}
    # the map's own drawing choices (the viewer's namespace): its clone markers' colour, kept on each marked node
    drw = next((d for x in m.findall(S + 'extension') for d in x.findall('{%s}drawing' % DRAWING)), None)
    clone_colour = drw.get('clone-colour') if drw is not None else None
    clone_colour = clone_colour.upper() if clone_colour and re.fullmatch(r'#[0-9A-Fa-f]{6}([0-9A-Fa-f]{2})?', clone_colour) else None
    grads = {}  # a linear gradient's id -> its first and last stop, as yEd's two fill colours
    for gr in (x for k in ('linearGradient', 'radialGradient') for x in m.iter(R + k)):  # a gradient: its middle colour,
        cs = [defs.get(s.get('stop-color'), s.get('stop-color')) or '' for s in gr.findall(R + 'stop')]  # halfway from first to last stop
        cs = [c[1:9] for c in cs if re.fullmatch(r'#[0-9A-Fa-f]{6}([0-9A-Fa-f]{2})?', c)]
        if cs:
            a, b = (c if len(c) == 8 else c + 'ff' for c in (cs[0], cs[-1]))
            defs[gr.get('id')] = '#' + ''.join('%02X' % round((int(a[k:k + 2], 16) + int(b[k:k + 2], 16)) / 2) for k in range(0, 8, 2))
            if etree.QName(gr).localname == 'linearGradient' and len(cs) > 1:
                grads[gr.get('id')] = tuple(colour('#' + c, {}) for c in (a, b))
    def style(a, f=str):  # glyph id -> one render attribute of its style, where the style gives it
        return {i: f(st.find(R + 'g').get(a)) for st in m.iter(R + 'style') if st.find(R + 'g') is not None
                and st.find(R + 'g').get(a) for i in (st.get('idList') or '').split()}
    fill, line, weight, font = style('fill'), style('stroke'), style('stroke-width', float), style('font-size', float)
    tcolour, tbold = style('font-color'), style('font-weight')
    line = {i: c for i, c in line.items() if colour(c, defs) != '#000000'}  # black: the default outline
    port, at_port = {}, {}
    nodes, skipped, activities, renamed = {}, {}, set(), []

    def text(g):
        lab = g.find(S + 'label')
        return lab.get('text', '') if lab is not None else ''

    new_id = unique_ids(m)
    shared = {g.get('id') for g in new_id}
    same = {}  # an id two glyphs share -> the ids they are read under

    def glyph(g, parent):
        cls, oid = g.get('class'), g.get('id')
        i = new_id.get(g, oid)
        x, y, w, h = (num(g.find(S + 'bbox').get(k)) for k in 'xywh')
        base = cls[:-len(' multimer')] if cls.endswith(' multimer') else cls
        kind = 'Operator' if cls in OPERATORS else KIND.get(base)
        unit = None  # a biological activity's unit of information: its entity's name, '' for none
        if cls == 'biological activity':
            u = next((c.find(S + 'entity') for c in g.findall(S + 'glyph') if c.get('class') == 'unit of information'), None)
            unit = (u.get('name') or '') if u is not None else ''
            kind = ACTIVITY.get(unit.replace(' multimer', ''), 'Macromolecule')
            activities.add(i)
            if re.search(r'\sactivity\s*$', text(g), re.I):  # the node is the molecule: "SHC activity" is SHC
                g.find(S + 'label').set('text', re.sub(r'\s+activity\s*$', '', text(g), flags=re.I))
                renamed.append(i)
        if cls == 'terminal':  # a submap's terminal: a tag on its border, yEd's way (a top-level node)
            kind = 'Tag'
        if kind is None:  # annotation and the other glyphs the atlas maps do not draw
            skipped.setdefault(cls, []).append(i); return
        for p in g.findall(S + 'port'):
            port[p.get('id')] = i
            at_port[p.get('id')] = (num(p.get('x')), num(p.get('y')))
        states, units, unit_at, sv_ids, state_wh, unit_wh = [], [], [], [], [], []
        for c in g.findall(S + 'glyph'):
            cb = c.find(S + 'bbox')
            wh = (num(cb.get('w')), num(cb.get('h'))) if cb is not None and cb.get('w') and cb.get('h') and num(cb.get('w')) > 0 and num(cb.get('h')) > 0 else None
            if c.get('class') == 'state variable':
                st = c.find(S + 'state')
                v, var = (st.get('value') or '', st.get('variable') or '') if st is not None else ('', '')
                cx, cy = num(cb.get('x')) + num(cb.get('w')) / 2, num(cb.get('y')) + num(cb.get('h')) / 2
                states.append((v + ('@' + var if var else ''), (cx - x - w / 2) / w, (cy - y - h / 2) / h))
                sv_ids.append(c.get('id')); state_wh.append(wh)
            elif c.get('class') == 'unit of information' and (text(c) or cls != 'biological activity'):
                units.append(text(c))  # with its place on the border, as a state variable's
                unit_wh.append(wh)
                unit_at.append(((num(cb.get('x')) + num(cb.get('w')) / 2 - x - w / 2) / w, (num(cb.get('y')) + num(cb.get('h')) / 2 - y - h / 2) / h) if cb is not None and w and h else None)
        n = [int(u[2:]) for u in units if re.fullmatch(r'N:\d+', u)]
        lab = g.find(S + 'label')
        lb = lab.find(S + 'bbox') if lab is not None else None
        data = {}
        own = [c for c in g if etree.QName(c).localname in ('extension', 'annotation')]  # not a member's
        refs, bags, hidden = [], [], []
        for d in (x for c in own for x in c.iter('{%s}Description' % RDF)):
            for q in (q for q in d if isinstance(q.tag, str)):
                links = [li.get('{%s}resource' % RDF) or '' for li in q.iter('{%s}li' % RDF)]
                if q.tag == '{%s}hasProperty' % BQBIOL:  # sites not drawn (as the viewer's editor reads them), never kept as links
                    found = [(u, site_of(u)) for u in links]
                    hidden += [x for _, x in found if x]
                    links = [u for u, x in found if not x]
                if etree.QName(q).localname == 'isDescribedBy':  # a glyph's references (either qualifier set)
                    refs += [u for u in map(urn, links) if u]
                elif any(links):  # the other bags, links as MIRIAM URNs where they are identifiers.org links
                    bags.append(({BQBIOL: 'bqbiol', BQMODEL: 'bqmodel'}.get(etree.QName(q).namespace, etree.QName(q).namespace),
                                 etree.QName(q).localname, [urn(u) or u for u in links if u]))
            break  # the glyph's own description
        data.update(keep_links(bags))
        if refs:
            data['References'] = from_references(refs)
        ptm = hidden_sites(states, sv_ids, hidden)
        if ptm:
            data['PTM'] = '\n'.join(ptm)
        data = from_notes(text_of(g), data)
        if cls in DRAWN_AS:  # drawn as itself, read as the glyph the atlas maps use
            data['SBGN class'] = cls
        # an activity drawn as its entity stays one (an Activity Flow map saved as Activity Flow): its
        # class, and its unit's entity where it has one (no auxiliary unit: a protein activity)
        if unit is not None:
            data['SBGN class'] = cls
            if unit:
                data['SBGN unit'] = unit
            u0 = next((c for c in g.findall(S + 'glyph') if c.get('class') == 'unit of information'), None)
            ub = u0.find(S + 'bbox') if u0 is not None and not text(u0) else None
            if ub is not None and w and h:  # a unit with no text (not kept as a unit): its centre on the box, as unit_at
                data['SBGN unit at'] = '%r %r %r %r' % ((num(ub.get('x')) + num(ub.get('w')) / 2 - x - w / 2) / w,
                                                        (num(ub.get('y')) + num(ub.get('h')) / 2 - y - h / 2) / h,
                                                        num(ub.get('w')) / w, num(ub.get('h')) / h)
        if oid in shared:
            same.setdefault(oid, []).append(i)
        nodes[i] = Node(id=i, kind=kind, box=(x, y, w, h), parent=parent,
                        labels=[OPERATORS[cls]] if kind == 'Operator' else [text(g)],
                        fill=colour(fill.get(oid), defs), grad=grads.get(fill.get(oid)), line=colour(line.get(oid), defs),
                        weight=weight.get(oid),
                        states=states, units=units, unit_at=unit_at, state_wh=state_wh, unit_wh=unit_wh,
                        count=(n[0] if n else 2) if cls.endswith(' multimer') else 1,
                        label_at=(num(lb.get('x')) - x, num(lb.get('y')) - y) if kind == 'Compartment' and lb is not None else None,
                        label_wh=(num(lb.get('w')), num(lb.get('h'))) if kind == 'Compartment' and lb is not None and lb.get('w') and lb.get('h') and num(lb.get('w')) > 0 and num(lb.get('h')) > 0 else None,
                        data=data, font=font.get(oid), text=text_colour(tcolour.get(oid), defs),
                        bold=(tbold.get(oid) or '').strip().lower() == 'bold',
                        small=next((font[c.get('id')] for c in g.findall(S + 'glyph') if c.get('id') in font and
                                    c.get('class') in ('state variable', 'unit of information')), None),
                        small_weight=next((weight[c.get('id')] for c in g.findall(S + 'glyph') if c.get('id') in weight and
                                           c.get('class') in ('state variable', 'unit of information') and weight[c.get('id')] != 1), None))
        if kind == 'Compartment':  # an oval: the drawing's shape in the glyph's own extension
            nodes[i].oval = any(x.get('shape') == 'ellipse' for c in own if etree.QName(c).localname == 'extension' for x in c.findall('{%s}drawing' % DRAWING))
        if kind == 'Tag':  # SBGN-ML's orientation, horizontal (its default) pointing right
            nodes[i].way = g.get('orientation') if g.get('orientation') in ('left', 'right', 'up', 'down') else 'right'
            if cls == 'terminal':
                data['SBGN class'] = 'terminal'
        cl = g.find(S + 'clone')
        if cl is not None and kind in CLASS:  # a clone marker (2.3.3): kept as node properties, its label with it
            data['SBGN clone'] = 'yes'
            cll = cl.find(S + 'label')
            if cll is not None and (cll.get('text') or '').strip():
                data['SBGN clone label'] = cll.get('text').strip()
            if clone_colour:
                data['SBGN clone colour'] = clone_colour
        for c in g.findall(S + 'glyph'):
            if c.get('class') not in ('state variable', 'unit of information'):  # a complex's members; glyphs drawn
                glyph(c, i if kind == 'Complex' else parent)  # inside any other glyph (a submap used as a frame) beside it

    for g in m.findall(S + 'glyph'):
        glyph(g, g.get('compartmentRef'))
    arcs, performers = [], {}
    head = dict(HEAD, **{'equivalence arc': None})  # a plain line (AF; PD too: to a submap)
    for a in m.findall(S + 'arc'):
        cls = a.get('class')
        e0, e1 = (a.find(S + k) for k in ('start', 'end'))
        def end(k, e, hub):  # an id two glyphs share: the one this end meets
            r = a.get(k)
            if r in port or r not in same:
                return port.get(r, r)
            return same[r][0] if len(same[r]) == 1 else nearest([(c, nodes[c].box, nodes[c].kind in PROCESSES + ('Operator',)) for c in same[r]],
                           (num(e.get('x')), num(e.get('y'))) if e is not None else None, hub)
        s = end('source', e0, cls == 'production')
        t = end('target', e1, cls not in ('production', 'equivalence arc'))
        if cls == 'performance arc' and t in activities and s in nodes and s not in activities:
            performers.setdefault(t, []).append((s, a.get('id'))); continue
        if cls not in head or s not in nodes or t not in nodes:
            skipped.setdefault(cls + ' arc' if cls not in head else 'arc to a glyph left out', []).append(a.get('id')); continue
        pts = [(num(p.get('x')), num(p.get('y'))) for p in a.findall(S + 'next')]
        bez = beziers(a)  # SBGN-ML's own curve (control points in every next and the end): as a curve of straightness 0
        if bez is not None:
            pts = bez
        flux = cls in ('consumption', 'logic arc')  # a port where an arc starts (a product, a gate's output) is kept, where
        # it ends only for these: a modifier aimed at a port ends on the glyph
        ends = [(num(e.get('x')), num(e.get('y'))) if e is not None else None for e in (a.find(S + 'start'), a.find(S + 'end'))]
        cg = next((g for g in a.findall(S + 'glyph') if g.get('class') in COUNT), None)
        card, cb = (cg.find(S + 'label'), cg.find(S + 'bbox')) if cg is not None else (None, None)
        arcs.append(Arc(id=a.get('id'), source=s, target=t, head=head[cls], dashed=UNKNOWN in text_of(a), points=pts,
                        count=count_text(card.get('text')) if card is not None and cls in ('consumption', 'production') else None,
                        line=colour(line.get(a.get('id')), defs), weight=weight.get(a.get('id')) if weight.get(a.get('id'), 1) != 1 else None,
                        rounded=any(d.get('rounded') == 'true' for x in a.findall(S + 'extension') for d in x.findall('{%s}drawing' % DRAWING)),
                        curve=0.0 if bez is not None else next((float(d.get('curve')) for x in a.findall(S + 'extension') for d in x.findall('{%s}drawing' % DRAWING) if d.get('curve') is not None), None),
                        source_at=at(nodes[s], a.get('source'), ends[0], (pts or ends[1:])[0], at_port.get(a.get('source'))),
                        target_at=at(nodes[t], a.get('target'), ends[1], (pts[-1:] or ends[:1])[0], flux and at_port.get(a.get('target')))))
        if arcs[-1].count and cb is not None:  # its place along the line, from the box the file gives
            arcs[-1].count_at = count_place(count_line(nodes, arcs[-1]), [num(cb.get(k, 0)) for k in ('x', 'y', 'w', 'h')])
    for t, ps in performers.items():
        if len(ps) > 1:  # which entity it stands for is not guessed
            skipped.setdefault('performance arc', []).extend(i for _, i in ps); continue
        s = ps[0][0]
        for a in arcs:  # the activity's arcs start or end at its entity, straight
            if t in (a.source, a.target):
                a.source, a.target, a.points = s if a.source == t else a.source, s if a.target == t else a.target, []
                a.source_at = a.target_at = (0.0, 0.0)
        report.say('changed', 'activity of %s: drawn as %s, its entity (performance arc)'
                   % (' '.join(nodes[t].labels[0].split()) or t, ' '.join(nodes[s].labels[0].split()) or s))
        del nodes[t]
    kept = [' '.join(nodes[i].labels[0].split()) for i in renamed if i in nodes]
    if kept:
        report.say('changed', '"activity" cut from the label of: %s' % ', '.join(kept))
    for what, ids in skipped.items():
        report.say('left out', '%s: %d left out (%s)' % (what, len(ids), ', '.join(ids[:5]) + (' ...' if len(ids) > 5 else '')))
    for d in nodes.values():
        d.unit_at = own_places(d)
    return Map(name=os.path.basename(path).rsplit('.', 1)[0] + ('-map%d' % (which + 1) if which else ''), nodes=nodes, arcs=arcs)
