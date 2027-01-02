# Builds the atlas from maps/: every map file drawn as its own editor draws it, with the data a click shows.
#   python3 build.py
# What is drawn (the book's Own sites): the public versions of the data repository's maps (the viewer's Move to website, staged
#   by --stage-public) and the maps in published/ of the site repository (a new site's examples) always (published()
#   below); the maps of the data repository (maps/, test-maps/) only where
#   _config.yml says publish: all (setup 3, how the sites made before Publish work), else they stay unseen, but for
#   the group Tests (tests_only: the maps the browser tests open by address, public as saved).
# maps/<id>.graphml (yEd) is drawn by renderers/yrender/yrender.js, maps/<id>.xml (CellDesigner) by
# renderers/converter/cdrender.js, through Node (renderers/render.js).
# Both give the same output, so the viewer (_includes/atlas-app.html) never knows the source:
#   downloads/<id>.svg and a copy of the map file;
#   atlas-data/<id>.json: {"nodes": [...]}, each clickable node's box in SVG pixels, label, class and properties
#     ([name, value] pairs), a process with references also its reaction (in, out, by) and references;
#   atlas-data/search.json: the search index of all maps;
#   _maps/<id>.md: the map's entry (front matter for the list and the downloads row, then its text); its v is a hash of
#     the picture, the click data and the text, so an open page fetches a map again only when it changed.
# Each map's entry says which legend the Legend window opens on: legend sbgn for a GraphML map, celldesigner for a
#   CellDesigner one. images/legend/celldesigner-legend.svg is a fixed file: the full CellDesigner legend's drawing,
#   made with the workbench's legend maps (only on the Metabolism Regulation Atlas, not in the demo).
# maps/<id>.md gives the entry: front matter title, group, order (and topic), its body the text under the map;
#   deleted: <date> puts the map in the list's Deleted (the viewer's Delete map, its group kept for Restore);
#   maps/deleted.json does the same for the maps made here with no page of their own (an SBGN-ML twin, an external
#   example): id -> {"deleted": <date>, "written": <when>}; "deleted": "forever" leaves the map out (the viewer's Delete
#   map and Delete forever on them; Restore example maps takes the examples' entries out). Where the data repository
#   has places.tsv, its rows hold a map's folder, order and Deleted state in their place (places() below);
#   example: true marks one of the site's example maps (the list's Hide example maps leaves them out; every other map is
#   the reader's, however it was made; its SBGN-ML twin below is an example with it); with
#   newt: true a Newt link opens the map's SBGN-ML on the demo, minerva: <address> a MINERVA link.
# SBGN-ML (shown the same way as GraphML): a map whose maps/extra/<id>/ has an
#   .sbgn file gets that file drawn as well, read by renderers/converter/sbgnml_read.js (the editor's reader: the file's
#   own places and sizes) into GraphML and drawn by yrender.js, with its click data: downloads/<id>-sbgnml.svg and
#   atlas-data/<id>-sbgnml.json, named in the entry's sbgn; the viewer shows it when Settings' Source is SBGN-ML.
# maps/<id>.sbgn with its maps/<id>.md: an SBGN-ML map of its own in the group its entry names, drawn from the file as
#   above and edited in place (edit_path maps/<id>.sbgn). maps/<id>.sbml the same for an SBML model (the viewer keeps
#   one there), read by renderers/converter/sbml_read.js (render.js sbml, the editor's first layout where the model has
#   none), edited for its layout alone (layout_only); published as any map (Publish, published/).
# The group SBGN-ML (the GraphML maps' twins): every map of the group GraphML, or whose page says twin: true (an
#   example GraphML map, so a renamed group keeps its twins), has a twin, its SBGN-ML kept as a file of its own in
#   maps/sbgn-ml/<name>-sbgn.sbgn (written once by the converter in its own place, advanced: the drawing kept, nothing
#   adjusted for Newt), drawn from that file as above and edited there in the viewer as the external maps below: a map
#   of its own with the GraphML map's title and text, so the formats stand side by side. The build runs no converter: a
#   later change to the GraphML map reaches its twin only when the file is written again (tools/maps/write_twins.py in
#   the working repository); a twin with no file is said and left out. Its first download is the SBGN-ML file drawn.
# The group SBGN-ML external (an external collection, its problems handled one by one):
#   the Process Description maps of test-maps/sbgn-ml/pd/ (other people's and tools' files, unchanged; libsbgn's
#   validation error tests left out), each drawn from its file as above (downloaded from its own address there), a map
#   of its own named after its source and file, its text the source, path and licence from sources.tsv. A file that
#   cannot be drawn is said and left out. Edited in the viewer: the editor saves a map's edited copy
#   to maps/sbgn-ml/pd/<its path>, which is then drawn in its place (downloaded from downloads/<id>.sbgn or .nwt), the
#   file in test-maps/ staying unchanged; atlas-data/<id>.graphml, the converter's GraphML of the file drawn, is what
#   the editor edits it as (entry's edit_base; edit_path, where it saves).
# Optional groups, each in a module of its own beside this file, taken when it is there (removing the module and its
#   reader removes the group): sbml_group.py, the group SBML test files, and the group SBML with a layout (examples/sbml/ of the
#   data repository, the demo's SBML examples, drawn on every site that reads the data repository).
# places.tsv (the data repository's, beside maps/): each folder's and map's place in the list's two tabs, read through
#   places.js (place_all below; taken per tab as each moves over to it).
# maps/extra/<id>/ (optional): more files for a map's download row, copied to downloads/ under their own names and
#   labelled by ending (.graphml GraphML, .xml CellDesigner, .sbgn SBGN-ML, -sbml.xml SBML, .png PNG, .csv Annotation):
#   the full set of the official site, for every map; a CellDesigner map gets the official GraphML, a GraphML map the official CellDesigner file.
# A node is clickable when it has annotation, a process when it has references (as on the Metabolism Regulation
# Atlas). The panel's names, function, location and cross-references come from UniProt, HGNC and ChEBI, and the
# citations from PubMed, fetched once per identifier and cached (databases.py); a node whose identifier field holds
# several IDs (a family drawn as one node in a CellDesigner file) shows only what the file holds.
# python3 build.py --refresh fetches every cached entry again. Needs lxml, Node and @xmldom/xmldom (npm install).
import collections, glob, hashlib, json, os, re, shutil, sys
from urllib.parse import unquote
from lxml import etree

ROOT = os.path.dirname(os.path.abspath(__file__))
# The drawings come from the JavaScript renderers (yrender.js, cdrender.js: the masters), run by
# Node through renderers/render.js, started once for the whole build; every fill and name gets its role's class beside
# its colour, for the viewer's Map colours (Settings), and 'colours' in a map's entry says its picture has them.
import subprocess  # noqa: E402
_node = None


def render(kind, src, sbgn=False, groups=False, images=None):   # sbgn: a GraphML made from an SBGN-ML file (its glyphs with no fill drawn white); images: that file, its glyphs' images drawn (render.js images())
    global _node
    if _node is None:
        _node = subprocess.Popen(['node', os.path.join(ROOT, 'renderers', 'render.js')], stdin=subprocess.PIPE,
                                 stdout=subprocess.PIPE, text=True, encoding='utf-8', bufsize=1)
    job = dict({'kind': kind}, **({'src': src} if src else {}), **({'sbgn': True} if sbgn else {}), **({'groups': True} if groups else {}), **({'images': images} if images else {}))
    _node.stdin.write(json.dumps(job) + '\n'); _node.stdin.flush()
    line = _node.stdout.readline()
    if not line:   # the renderer is gone: stop the build, never a map after another left out quietly
        stopped, _node = _node, None   # started again at the next call (private() goes on with the next map)
        sys.exit('the renderer stopped (node %s)' % stopped.poll())
    r = json.loads(line)
    if 'error' in r:
        raise SystemExit('%s: %s' % (src, r['error']))
    return r


# ---------- lines a click lights ----------
# Each drawn line of a map in its click data, so the viewer lights the one clicked, or every line of a process clicked:
# 'lines': [{'d': path in the picture's pixels, 'r': its process's key}], 'r' left out for a line joined to no process;
# a process's entry in 'nodes' carries the same 'r'. Read from the editor's drawing of the map (render.js groups), where
# each line is a group of its own (data-e): its stroked parts (an inhibition's bar too), not a filled arrowhead or a
# circle. A CellDesigner main line is two lines, reactant and product side. Kept per picture until drawn()
# writes the click data beside it.
LINES = {}
PAIR = re.compile(r'(-?\d+(?:\.\d+)?(?:e-?\d+)?) (-?\d+(?:\.\d+)?(?:e-?\d+)?)')   # an x and y of a path


def lines_of(svg, key):
    # key(data-e) -> the process's key or None; the last group of a name is the line itself (cdrender draws a white
    # halo under each line first, with the same name)
    root, out = etree.fromstring(svg.encode()), {}
    for g in root.iter('{http://www.w3.org/2000/svg}g'):
        e = g.get('data-e')
        if e is None:
            continue
        dx = dy = 0.0
        for a in g.iterancestors():
            m = re.match(r'translate\((-?[\d.]+),\s*(-?[\d.]+)\)', a.get('transform') or '')
            if m:
                dx, dy = dx + float(m.group(1)), dy + float(m.group(2))
        ds = []
        for el in g:
            tag = etree.QName(el).localname
            if tag == 'polyline':
                d = 'M' + ' L'.join(el.get('points').split())
            elif tag == 'path' and el.get('fill') == 'none':
                d = el.get('d')
            else:
                continue
            ds.append(PAIR.sub(lambda m: '%s %s' % (round(float(m.group(1)) + dx, 1), round(float(m.group(2)) + dy, 1)),
                               d.replace(',', ' ')))
        if ds:
            out[e] = dict({'d': ' '.join(ds)}, **({'r': key(e)} if key(e) else {}))
    return list(out.values())


def turns_of(svg):
    # node id -> the turn its drawing gives its shape, in degrees (yrender's rotate for a process on its line or on a
    # circle); a node drawn level is left out
    out = {}
    for m in re.finditer(r'<g data-n="([^"]*)"[^>]*>(?:(?!</g>|<g )[^<]|<(?!/?g[ >]))*<g transform="rotate\((-?[\d.]+) ', svg):
        out[m.group(1)] = float(m.group(2))
    return out


def floats(v):   # the click data's numbers as the Python renderer gave them (12.0, not 12, in the JSON written)
    return [floats(x) for x in v] if isinstance(v, list) else float(v) if isinstance(v, (int, float)) else v
import databases as db  # noqa: E402
from databases import realizer, first_label, search_entries  # noqa: E402

FIELDS = db.FIELDS
PROCESSES = ('Process', 'OmittedProcess', 'UncertainProcess', 'Association', 'Dissociation')


# ---------- yEd GraphML ----------
GN, YN = '{http://graphml.graphdrawing.org/xmlns}', '{http://www.yworks.com/xml/graphml}'


def graphml(src, out_svg, sbgn=False, images=None):   # images: the SBGN-ML file the GraphML was made from (render())
    r = render('yed', src, sbgn, groups=True, images=images)   # the picture is the editor's drawing (render.js), the lines below read from it
    turns = turns_of(r['svg'])   # a process's square as drawn: turned on its line or on its circle
    if r['errors']:   # what yrender cannot draw is said, the rest drawn: one map never stops the build
        print('warning: %s drawn without what it cannot draw:\n  %s' % (os.path.relpath(src, ROOT), '\n  '.join(r['errors'])))
    open(out_svg, 'w', encoding='utf-8').write(r['svg'])
    tx, ty = (float(v) for v in re.search(r'translate\((-?[\d.]+),(-?[\d.]+)\)', open(out_svg).read()).groups())
    root = etree.parse(src).getroot()
    keys = {k.get('id'): k.get('attr.name') for k in root.findall(GN + 'key') if k.get('for') == 'node'}
    label = {n.get('id'): first_label(realizer(n)) for n in root.iter(GN + 'node')}
    kind_of = {n.get('id'): ((realizer(n).get('configuration') or '') if realizer(n) is not None else '').replace('com.yworks.sbgn.', '')
               for n in root.iter(GN + 'node')}
    named = lambda i: kind_of.get(i) not in ('EmptySet', 'Operator') and label.get(i)   # a molecule's name, not a sink's or gate's
    arrow = lambda e: next((a.get('target', 'none') for a in e.iter(YN + 'Arrows')), 'none')
    arcs = [(e.get('source'), e.get('target'), arrow(e)) for e in root.iter(GN + 'edge')]
    # what the file itself holds for an element with no identifiers (own_props): its compartment (the group round it),
    # its state variables and units of information (label icons, each a resource of its own), its description
    icons = {}
    for rs in root.iter(YN + 'Resource'):
        g = rs.find('.//' + YN + 'GenericNode')
        if g is not None:
            icons[rs.get('id')] = ((g.get('configuration') or '').replace('com.yworks.sbgn.', ''), first_label(g))
    outer = {c.get('id'): n.get('id') for n in root.iter(GN + 'node') for c in n.findall(GN + 'graph/' + GN + 'node')}
    by_id = {n.get('id'): n for n in root.iter(GN + 'node')}
    is_comp = lambda n: realizer(n) is not None and realizer(n).tag == YN + 'GroupNode'   # a group with no SBGN kind: a compartment

    def own_props(n, gn, data):
        out, up = [], outer.get(n.get('id'))
        while up and not is_comp(by_id[up]):
            up = outer.get(up)
        if up and label.get(up):
            out.append(['Compartment', label[up]])
        marks = [icons.get(l.get('iconData'), ('', '')) for l in gn.findall(YN + 'NodeLabel') if l.get('iconData')]
        for kind, name in (('StateVariable', 'States'), ('UnitOfInformation', 'Units')):
            vs = [t for k, t in marks if k == kind and t]
            if vs:
                out.append([name, ', '.join(vs)])
        notes = data.get('Description') or data.get('description') or data.get('Notes') or ''
        if notes.strip():
            out.append(['Notes', notes.strip()])
        return out
    nodes, procs = [], set()
    for n in root.iter(GN + 'node'):
        data = {keys.get(d.get('key')): (d.text or '').strip() for d in n.findall(GN + 'data') if d.get('key') in keys}
        gn = realizer(n)
        if gn is None:
            continue
        kind = (gn.get('configuration') or '').replace('com.yworks.sbgn.', '') or ('Compartment' if is_comp(n) else '')
        geo = gn.find(YN + 'Geometry')
        x, y, w, h = (float(geo.get(a)) for a in ('x', 'y', 'width', 'height'))
        if kind in PROCESSES:   # every process clickable, its lines lit; with references also cited in the panel
            nid = n.get('id')
            procs.add(nid)
            nodes.append(process(kind, [x + tx + w / 2, y + ty + h / 2],
                                 [label[s] for s, t, a in arcs if t == nid and a == 'none' and named(s)],
                                 [label[t] for s, t, a in arcs if s == nid and named(t)],
                                 [label[s] for s, t, a in arcs if t == nid and a != 'none' and named(s)],
                                 db.references(data['References']) if data.get('References') else [], nid,
                                 [round(w, 1), round(h, 1), turns.get(nid, 0)], data.get('Evidence', '')))
            continue
        own = {f: data[f] for f in FIELDS if data.get(f)}
        if not own:   # no identifiers: its kind, its name and what the file holds, nothing looked up
            if label.get(n.get('id')) and kind not in ('EmptySet', 'SourceAndSink', 'Operator', 'StateVariable', 'UnitOfInformation'):
                nodes.append({'label': label[n.get('id')], 'class': kind, 'box': [round(x + tx, 1), round(y + ty, 1), round(w, 1), round(h, 1)],
                              'props': own_props(n, gn, data)})
            continue
        node = {'label': first_label(gn), 'class': kind, 'box': [round(x + tx, 1), round(y + ty, 1), round(w, 1), round(h, 1)],
                'props': record(own)}
        # a family's members, by their HGNC symbols in Members; a member's sites (PTM) from Member annotation
        old = {m['symbol']: dict(m['props']) for m in json.loads(data.get('Member annotation') or '[]')}
        symbols = [x.strip() for x in data.get('Members', '').split(';') if x.strip()] or list(old)
        members = [{'symbol': sym, 'props': record(dict({k: v for k, v in old.get(sym, {}).items() if k in FIELDS}, **{'HGNC symbol': sym}))}
                   for sym in symbols]
        if members:
            node['members'] = members
        nodes.append(node)
    # a line's process: the one at either end, or for a gate's input the process the gate leads to
    ends = {e.get('id'): (e.get('source'), e.get('target')) for e in root.iter(GN + 'edge')}
    gate_to = {s: t for s, t, a in arcs if kind_of.get(s) == 'Operator' and t in procs}
    LINES[out_svg] = lines_of(r['svg'],
                              lambda e: next((gate_to.get(p, p) for p in ends.get(e, ()) if p in procs or p in gate_to), None))
    return nodes


def record(own):
    # the panel's fields: fetched where every identifier is single, else only what the file holds
    if any(',' in own.get(k, '') for k in ('HGNC', 'HGNC symbol', 'UniProt', 'ChEBI')):
        return [[f, own[f]] for f in FIELDS if own.get(f)]
    return db.record(own)


def process(kind, at, ins, outs, by, refs, key, sq, ev=''):
    # a process glyph is small: a click a little outside it still finds it; key: its lines' 'r' (LINES); sq: the square
    # as drawn, width, height and turn in degrees round its centre (the band of a selected process outlines it);
    # ev: the node's Evidence property, where its file carries one (the panel shows it under the reaction)
    d = {'label': '', 'class': kind, 'box': [round(at[0] - 12, 1), round(at[1] - 12, 1), 24, 24], 'props': [],
         'reaction': {'in': ins, 'out': outs, 'by': by}, 'references': refs, 'r': key, 'sq': sq}
    if ev.strip():
        d['evidence'] = ev.strip()
    return d


# ---------- CellDesigner ----------
C = '{http://www.sbml.org/2001/ns/celldesigner}'
S = '{http://www.sbml.org/sbml/level2/version4}'
RDF = '{http://www.w3.org/1999/02/22-rdf-syntax-ns#}'
# MIRIAM namespaces to the viewer's fields (others are kept under their own name; the panel shows the ones it knows)
FIELD = {'uniprot': 'UniProt', 'hgnc': 'HGNC', 'hgnc.symbol': 'HGNC symbol', 'obo.chebi': 'ChEBI', 'chebi': 'ChEBI',
         'ncbigene': 'Entrez', 'entrez.gene': 'Entrez', 'ensembl': 'Ensembl', 'refseq': 'RefSeq', 'kegg.compound': 'KEGG',
         'hmdb': 'HMDB', 'lipidmaps': 'LIPID MAPS'}
CLASS = {'PROTEIN': 'Macromolecule', 'RECEPTOR': 'Macromolecule', 'ION_CHANNEL': 'Macromolecule',
         'TRUNCATED': 'Macromolecule', 'SIMPLE_MOLECULE': 'SimpleChemical', 'ION': 'SimpleChemical',
         'DRUG': 'SimpleChemical', 'GENE': 'NucleicAcidFeature', 'RNA': 'NucleicAcidFeature',
         'ANTISENSE_RNA': 'NucleicAcidFeature', 'COMPLEX': 'Complex', 'PHENOTYPE': 'Phenotype',
         'UNKNOWN': 'UnspecifiedEntity', 'DEGRADED': 'SourceAndSink'}
# a protein's types CellDesigner names apart from a protein (the heading names every species by its CellDesigner code)
PROTEIN_TYPES = ('RECEPTOR', 'ION_CHANNEL', 'TRUNCATED')


COMPOUND = re.compile(r'(?:urn:miriam:|identifiers\.org/)(?:obo\.chebi|chebi|pubchem\.compound|kegg\.compound|drugbank)[:/]', re.I)


def miriam(e):
    out = []
    for li in e.iter(RDF + 'li'):
        m = re.match(r'urn:miriam:([^:]+):(.+)$', li.get(RDF + 'resource') or '')
        if m and (m.group(1), unquote(m.group(2)).strip()) not in out:
            out.append((m.group(1), unquote(m.group(2)).strip()))
    return out


_names = None


def name(n):   # a CellDesigner name as text: _space_, _alpha_, _sub_..._endsub_ and the rest back (cdrender.js plainName, the master)
    global _names
    if _names is None:
        _names = render('names', None)

    def named(s):
        for text, written in _names['names']:
            s = s.replace(written, text)
        return s

    def scripted(t, k):
        w = named('_' + t + '_')
        t = w if len(w) == 1 else named(t)
        return ''.join(k['marks'][k['chars'].index(c)] for c in t) if all(c in k['chars'] for c in t) else t
    s = re.sub(r'_sub_(.*?)_endsub_', lambda m: scripted(m.group(1), _names['sub']), n or '')
    s = named(re.sub(r'_super_(.*?)_endsuper_', lambda m: scripted(m.group(1), _names['sup']), s))
    return ' '.join(s.replace('_br_', ' ').split())


def celldesigner(src, out_svg):
    r = render('cd', src, groups=True)   # the picture is the editor's drawing (render.js), the lines below read from it
    svg, hits = r['svg'], r['hits']
    for a in hits['aliases']:
        a['box'] = floats(a['box'])
    for h in hits['reactions'].values():
        h['lines'] = floats(h['lines'])
        if h['at'] is not None:
            h['at'] = floats(h['at'])
    open(out_svg, 'w', encoding='utf-8').write(svg)
    model = etree.parse(src).getroot().find(S + 'model')
    species = {}
    ptype = {p.get('id'): p.get('type') for p in model.iter(C + 'protein')}   # a receptor is class PROTEIN with type RECEPTOR
    for s in list(model.iter(S + 'species')) + list(model.iter(C + 'species')):
        cls = s.findtext('.//' + C + 'class') or ''
        if cls == 'PROTEIN' and ptype.get(s.findtext('.//' + C + 'proteinReference') or '') in PROTEIN_TYPES:
            cls = ptype[s.findtext('.//' + C + 'proteinReference')]
        props = collections.defaultdict(list)
        for ns, i in miriam(s):
            if ns in ('obo.chebi', 'chebi') and not i.upper().startswith('CHEBI:'):
                i = 'CHEBI:' + i
            if ns == 'hgnc' and not i.upper().startswith('HGNC:'):
                i = 'HGNC:' + i
            props[FIELD.get(ns, ns)].append(i)
        if cls == 'DRUG' and not any(COMPOUND.search(li.get(RDF + 'resource') or '') for li in s.iter(RDF + 'li')):
            cls = 'UNKNOWN'   # a drug with no compound identifier, as cdrender draws it (drawnAs, the master)
        species[s.get('id')] = {'label': name(s.get('name')), 'class': CLASS.get(cls, cls),
                                'props': record({f: ', '.join(props[f]) for f in FIELDS if f in props}) if props else []}
        if cls:
            species[s.get('id')]['kind'] = cls   # CellDesigner's own kind, named in the heading (atlas-app.html kindHead)
    # what the file itself holds for a species with no identifiers (own_cd): its compartment (a member's: its complex's),
    # its sites' states with the residues' names, its structural state, its notes; nothing looked up
    comp_name = {c.get('id'): name(c.get('name')) for c in model.iter(S + 'compartment')}
    elems = {s.get('id'): s for s in list(model.iter(S + 'species')) + list(model.iter(C + 'species'))}
    residues = {(p.get('id'), r.get('id')): name(r.get('name')) for p in model.iter(C + 'protein') for r in p.iter(C + 'modificationResidue')}

    def comp_of(sid, depth=0):
        s = elems.get(sid)
        if s is None or depth > 20:
            return ''
        if s.get('compartment'):
            return comp_name.get(s.get('compartment'), '')
        return comp_of((s.findtext('.//' + C + 'complexSpecies') or '').strip(), depth + 1)

    def notes_of(e):
        n = e.find(S + 'notes')
        if n is None:
            n = e.find('.//' + C + 'notes')
        lines = [' '.join(t.split()) for t in ('\n'.join(n.itertext()) if n is not None else '').splitlines()]
        return ' '.join(t for t in lines if t and not re.match(r'(Glyph|Z-Index):', t))   # MINERVA's drawing keys are no notes

    def own_cd(sid):
        s, out = elems[sid], []
        if comp_of(sid) and comp_of(sid) != 'default':
            out.append(['Compartment', comp_of(sid)])
        ident = s.find('.//' + C + 'speciesIdentity')
        if ident is not None:
            ref = (ident.findtext(C + 'proteinReference') or '').strip()
            sites = [' '.join(x for x in (residues.get((ref, m.get('residue')), ''), m.get('state') or '') if x)
                     for m in ident.iter(C + 'modification')]
            if [x for x in sites if x]:
                out.append(['States', ', '.join(x for x in sites if x)])
            st = ident.find(C + 'state/' + C + 'structuralState')
            if st is not None and st.get('structuralState'):
                out.append(['Structural state', st.get('structuralState')])
        if notes_of(s):
            out.append(['Notes', notes_of(s)])
        return out
    nodes = [dict({'label': species[a['species']]['label'], 'class': species[a['species']]['class'], 'box': a['box'],
                   'props': species[a['species']]['props'] or own_cd(a['species'])},
                  **({'kind': species[a['species']]['kind']} if 'kind' in species[a['species']] else {}))
             for a in hits['aliases'] if a['species'] in species and (species[a['species']]['props'] or
                                                                     (species[a['species']]['label'] and species[a['species']]['class'] != 'SourceAndSink'))]
    # compartments, clicked on their outline (the viewer's pick): their name and notes
    for ca in model.iter(C + 'compartmentAlias'):
        b, cid = ca.find(C + 'bounds'), ca.get('compartment')
        if b is None or not comp_name.get(cid) or comp_name.get(cid) == 'default':
            continue
        c = next((c for c in model.iter(S + 'compartment') if c.get('id') == cid), None)
        nodes.append({'label': comp_name[cid], 'class': 'Compartment',
                      'box': [round(float(b.get(k)), 1) for k in ('x', 'y', 'w', 'h')],
                      'props': [['Notes', notes_of(c)]] if c is not None and notes_of(c) else []})
    alias_name = {a['id']: species.get(a['species'], {}).get('label', '') for a in hits['aliases']}
    sinks = {sp['label'] for sp in species.values() if sp['class'] == 'SourceAndSink'}
    sp_name = lambda e: species.get(e.get('species') or e.get('reactant') or e.get('product') or '', {}).get('label') \
        or alias_name.get(e.get('alias'), '')
    for rx in model.iter(S + 'reaction'):
        x = rx.find(S + 'annotation/' + C + 'extension')
        refs = db.references(' '.join(ns + ':' + i for ns, i in miriam(rx) if ns in ('pubmed', 'doi')))
        hr = hits['reactions'].get(rx.get('id'), {})
        at = hr.get('at')
        if x is None or not at:
            continue
        ins = [sp_name(e) for e in x.iterfind(C + 'baseReactants/' + C + 'baseReactant')] + \
              [sp_name(e) for e in x.iterfind(C + 'listOfReactantLinks/' + C + 'reactantLink')]
        outs = [sp_name(e) for e in x.iterfind(C + 'baseProducts/' + C + 'baseProduct')] + \
               [sp_name(e) for e in x.iterfind(C + 'listOfProductLinks/' + C + 'productLink')]
        ins, outs = [v for v in ins if v not in sinks], [v for v in outs if v not in sinks]   # a degraded species has no name
        by = [' and '.join(alias_name.get(a, '') for a in (m.get('aliases') or '').split(','))
              for m in x.iterfind(C + 'listOfModification/' + C + 'modification')
              if not (m.get('type') or '').startswith('BOOLEAN_LOGIC_GATE')]
        nodes.append(process('Process', at, ins, outs, by, refs, rx.get('id'), [10, 10, hr.get('ang') or 0]))
    LINES[out_svg] = lines_of(svg, lambda e: e.split('|')[0])
    return nodes


# ---------- SBGN-ML ----------


def blob_sha(path):
    # a file's git blob sha, as GitHub gives it on a save
    data = open(path, 'rb').read()
    return hashlib.sha1(b'blob %d\0' % len(data) + data).hexdigest()


def drawn(name, nodes, extra=b''):
    # the click data of a drawing written beside its SVG; its size and its version (picture, click data and extra)
    svg = os.path.join(ROOT, 'downloads', name + '.svg')
    ann = os.path.join(ROOT, 'atlas-data', name + '.json')
    json.dump({'nodes': nodes, 'lines': LINES.pop(svg, [])}, open(ann, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    text = open(svg, encoding='utf-8').read()
    w, h = (int(float(v)) for v in re.search(r'<svg[^>]* width="([\d.]+)" height="([\d.]+)"', text).groups())
    v = hashlib.sha1(open(svg, 'rb').read() + open(ann, 'rb').read() + extra).hexdigest()[:10]
    return dict({'image': '/downloads/%s.svg' % name, 'annotation': '/atlas-data/%s.json' % name, 'width': w, 'height': h, 'v': v},
                **({'shapes': True} if 'class="sbgn-generic"' in text else {}),   # association or dissociation drawn
                **({'clones': True} if 'class="sbgn-clone"' in text else {}))   # clone markers drawn


def converted(src, name, body, keep=False, reader=None):
    # an SBGN-ML file read into GraphML (renderers/converter/sbgnml_read.js, the editor's reader, run by
    # render.js; reader 'sbml': an SBML model read by renderers/converter/sbml_read.js, with the editor's first layout
    # where it has none), then drawn and read as a GraphML map
    # into downloads/<name>.svg: the drawing (drawn()) and its click data. A file the reader or the renderer cannot
    # take is said and left out, never stopping the build of the other maps. keep: the GraphML kept as
    # atlas-data/<name>.graphml, the file the editor edits the map as (renderers/converter/sbgn_edit.js)
    import contextlib, io, tempfile
    tmp = None
    try:
        text = render(reader or 'sbgnml', src)['graphml']
        with tempfile.NamedTemporaryFile('w', suffix='.graphml', delete=False, encoding='utf-8') as f:
            f.write(text)
        tmp = f.name
        nodes = graphml(tmp, os.path.join(ROOT, 'downloads', name + '.svg'), sbgn=True, images=None if reader else src)
        if keep:
            shutil.copy(tmp, os.path.join(ROOT, 'atlas-data', name + '.graphml'))
    except (Exception, SystemExit) as e:
        said = str(e).splitlines()[0] if str(e) else type(e).__name__
        print('warning: %s not drawn, left out: %s' % (os.path.relpath(src, ROOT), said[len(src) + 2:] if said.startswith(src + ': ') else said))
        return None, []
    finally:
        if tmp:
            os.unlink(tmp)
    return drawn(name, nodes, body.encode()), nodes   # the text in its version too: the map's text is fetched with it


def sbgn_map(src, mid, fm, body):
    # the group SBGN-ML (header): the GraphML map src's twin, drawn from its file maps/sbgn-ml/<id>.sbgn; its (id, entry,
    # text) and search entries, or none when it has no file or cannot be drawn (said, the build goes on). An id taken by
    # a map of its own (maps/<id>.sbgn or .sbml, drawn after and shown in its place) needs no twin file
    sid = re.sub(r'-graphml$', '', mid) + '-sbgn'
    path = os.path.join(ROOT, 'downloads', sid + '.sbgn')
    mine = os.path.join(ROOT, 'maps', 'sbgn-ml', sid + '.sbgn')
    if not os.path.exists(mine):
        if not any(os.path.exists(os.path.join(ROOT, 'maps', sid + e)) for e in ('.sbgn', '.sbml')):
            print('warning: %s has no SBGN-ML twin, left out: no maps/sbgn-ml/%s.sbgn' % (mid, sid))
        return None, []
    d, nodes = converted(mine, sid, body, keep=True)
    if not d:
        return None, []
    shutil.copy(mine, path)
    d['file'] = '/downloads/' + os.path.basename(path)
    d['src'] = blob_sha(path)   # the kept drawing waits for the build of its save
    d['edit_path'], d['edit_base'] = 'maps/sbgn-ml/%s.sbgn' % sid, '/atlas-data/%s.graphml' % sid
    more = {k: fm[k] for k in ('deleted', 'example', 'tag') if fm.get(k)}   # in Deleted, an example, public, with its GraphML map
    group = TESTS if fm['group'] == TESTS else 'SBGN-ML'   # a Tests map's twin stays in Tests
    return (sid, entry_of(fm['title'], group, fm['order'] + 100, d, topic=fm['topic'], **more), body), search_entries(sid, nodes)


def examples(lang='pd'):
    # the group SBGN-ML external (header), or with lang 'af' SBGN-ML external AF (the Activity Flow
    # examples, CaMKII among them, for the editor's AF palette and views): [(id, entry, search entries, text)]
    import csv
    base = os.path.join(ROOT, 'test-maps', 'sbgn-ml', lang)
    if not os.path.exists(os.path.join(ROOT, 'test-maps', 'sbgn-ml', 'sources.tsv')):
        print('note: no test-maps/sbgn-ml/sources.tsv, the group SBGN-ML external is left out')
        return []   # a site built from this file without the demo's test maps
    src = {r['file']: r for r in csv.DictReader(open(os.path.join(ROOT, 'test-maps', 'sbgn-ml', 'sources.tsv'), encoding='utf-8'), delimiter='\t')}
    rels = sorted(os.path.relpath(f, base) for f in glob.glob(os.path.join(base, '**', '*'), recursive=True) if f.endswith(('.sbgn', '.nwt')))
    rels = [r for r in rels if 'validation' not in r.split(os.sep)]   # libsbgn's error tests left out
    name = lambda r: os.path.splitext(os.path.basename(r))[0].replace('_', ' ') + (' (Newt file)' if r.endswith('.nwt') else '')
    short = collections.Counter(name(r) for r in rels)
    out = []
    for k, rel in enumerate(rels):
        key = rel.replace(os.sep, '/')
        r = src[lang + '/' + key]
        sid = 'external-' + ('af-' if lang == 'af' else '') + re.sub(r'[^a-z0-9]+', '-', key.lower()).strip('-')   # with its ending: a Newt .nwt beside its .sbgn
        db.current = sid
        # edited in the viewer: the edited copy in maps/sbgn-ml/pd/<the same path> is drawn in place of
        # the file, which stays unchanged in test-maps/; the editor saves there (edit_path) and edits the map as the
        # converter's GraphML of the file drawn (edit_base)
        mine = os.path.join(ROOT, 'maps', 'sbgn-ml', lang, rel)
        edited = os.path.exists(mine)
        body = 'From %s (%s), `%s`, %s. %s' % (r['source'], r['repository'], r['path_in_source'], r['licence'],
                                               'Edited in the viewer; the original is in test-maps/.' if edited else 'Unchanged, drawn from its own file.')
        src_file = mine if edited else os.path.join(base, rel)
        d, nodes = converted(src_file, sid, body, keep=True)
        if not d and edited:   # an edited copy that cannot be drawn: the file drawn instead, so the map stays (and can be edited again)
            print('warning: %s not drawn, the file in test-maps/ shown instead' % os.path.relpath(mine, ROOT))
            edited, src_file = False, os.path.join(base, rel)
            body = body.replace('Edited in the viewer; the original is in test-maps/.', 'Unchanged, drawn from its own file.')
            d, nodes = converted(src_file, sid, body, keep=True)
        if not d:
            continue
        if edited:
            shutil.copy(mine, os.path.join(ROOT, 'downloads', sid + os.path.splitext(rel)[1]))
            d['file'] = '/downloads/' + sid + os.path.splitext(rel)[1]
        else:
            d['file'] = '/test-maps/sbgn-ml/%s/' % lang + key   # published as it is (test-maps/sbgn-ml/README.md)
        d['src'] = blob_sha(src_file)   # as for a map of maps/: the kept drawing waits for its build
        d['edit_path'], d['edit_base'] = 'maps/sbgn-ml/%s/' % lang + key, '/atlas-data/%s.graphml' % sid
        title = '%s: %s' % (key.split('/')[0], name(rel) if short[name(rel)] == 1 else '/'.join(key.split('/')[1:-1] + [name(rel)]))
        out.append((sid, entry_of(title, 'SBGN-ML external AF' if lang == 'af' else 'SBGN-ML external', (1500 if lang == 'af' else 1000) + k, d), search_entries(sid, nodes), body))
    return out


def optional(module, part='maps'):
    # an optional group's maps: [(id, entry, search entries, text)], none when its module is not there; part: the
    # module's function to call (sbml_group's examples alone where the data repository's maps are not all published)
    import importlib
    try:
        group = importlib.import_module(module)
    except ModuleNotFoundError as e:
        if e.name != module:
            raise
        return []
    return getattr(group, part)(sys.modules[__name__])


def entry_of(title, group, order, d, **more):
    # a map's entry (_maps/<id>.md front matter) from its drawing (drawn() and its file): its first download the file;
    # Open in Newt on every SBGN-ML map, Newt's own format, as the converted maps have it
    return dict({'title': title, 'topic': title, 'tab': '', 'page': '', 'group': group, 'order': order, 'kind': 'map',
                 'draft': False, 'tag': '', 'image': d['image'], 'width': d['width'], 'height': d['height'], 'scale': 1,
                 'annotation': d['annotation'], 'image_error': '', 'v': d['v'], 'colours': True, 'legend': 'sbgn',
                 'downloads': [{'label': 'SBGN-ML', 'url': d['file']}, {'label': 'SVG', 'url': d['image']},
                               {'label': 'Newt', 'url': 'http://web.newteditor.org/?URL=' + SITE + d['file']}]},
                **({'shapes': True} if d.get('shapes') else {}), **({'clones': True} if d.get('clones') else {}), **{k: d[k] for k in ('src', 'edit_path', 'edit_base', 'made_here') if k in d}, **more)


def sbml_entry(e):
    # an SBML map's entry: edited for its layout alone, its file downloaded as SBML, no Newt row (Newt opens SBGN-ML)
    e['layout_only'] = True
    e['downloads'] = [dict(e['downloads'][0], label='SBML'), e['downloads'][1]]
    return e


BINNED = None


def binned(eid, e):
    # maps/deleted.json's word on a map with no page of its own (every such entry passes here, marked pageless): its
    # entry in Deleted (deleted, written), or None when deleted forever; places.tsv's deleted column where the file has
    # the map's row (deleted_of)
    global BINNED
    e = dict(e, pageless=True)
    d = deleted_of(eid)
    if d is not None:
        e.pop('deleted', None)
        if d == 'forever':
            return None
        if d:
            e['deleted'] = d
        return e
    if BINNED is None:
        try:
            BINNED = json.load(open(os.path.join(ROOT, 'maps', 'deleted.json'), encoding='utf-8'))
        except (OSError, ValueError):
            BINNED = {}
    r = BINNED.get(eid) if isinstance(BINNED, dict) else None   # the viewer keeps its Deleted state in maps/deleted.json, not in a page
    if not isinstance(r, dict):
        return e
    if r.get('deleted') == 'forever':
        return None
    if r.get('written'):
        e['written'] = r['written']
    if r.get('deleted'):   # deleted on its own: its own date, so it stays in Deleted when its GraphML map is restored
        e['deleted'] = r['deleted']
    return e


# ---------- places.tsv: where every folder and map sits (book/map-places.md) ----------
# The data repository's places.tsv (copied beside this file by the workflow, as maps/ is), read through places.js, the
# one reader and writer of the file (the viewer's too). Each tab moves over to it whole (the map list chain, pieces 2c
# and 2d); PLACES_SPACES names the spaces whose folders and order the build takes from the file (github: a publish: all
# site's list; website: the website's; VIEWER_PLACES='' turns the order off, never Deleted nor the folders deleted_of and
# group_of read, as the pages no longer hold them). Taken: every entry's group and order from its row in the space this
# site shows (website, or github where publish: all draws the whole data repository); a map with no row there stays in
# its usual folder, after that folder's maps, said by count. Deleted and Delete forever: the github rows' deleted column
# (deleted_of). A site without the file keeps the pages' group:, order:, deleted: and maps/deleted.json. The log says
# counts only: the run's log is public
PLACES_SPACES = tuple(x for x in os.environ.get('VIEWER_PLACES', 'github,website').split(',') if x)
PLACES = None
PLACE_OF = {}   # a public version's entry id -> its map's id (stage_public's source:), the row it is placed by


def places():
    global PLACES
    if PLACES is None:
        f = os.path.join(ROOT, 'places.tsv')
        PLACES = {}
        if os.path.exists(f):
            r = subprocess.run(['node', os.path.join(ROOT, 'places.js'), 'read', f], capture_output=True, text=True, encoding='utf-8')
            if r.returncode:
                print('warning: places.tsv not read (places.js exit %d)' % r.returncode)
            else:
                PLACES = json.loads(r.stdout)
                if PLACES.get('form') == 'id':   # the newer form, keyed by map ID: an ID in two rows, a map in both tabs or a map row with no ID refuse the build
                    bad = [p for p in PLACES['problems'] if re.search(r'in two rows|in both tabs|no ID of', p)]
                    if bad:
                        raise SystemExit('places.tsv refused: %d problem(s) of map IDs (node .github/map-ids/places.js read places.tsv names each; the editor and the Map IDs Action, .github/workflows/ids.yml, write the table without them)' % len(bad))
                if PLACES['problems']:
                    print('warning: places.tsv: %d problem(s) (node .github/map-ids/places.js read places.tsv names each; the editor and the Map IDs Action, .github/workflows/ids.yml, write the table without them)' % len(PLACES['problems']))
                if PLACES.get('warnings'):   # what the older form still allows (a map with a row in both tabs), refused once the table is in the newer form
                    print('warning: places.tsv: %d map(s) with a row in both tabs' % len(PLACES['warnings']))
    return PLACES


def entries_written():
    # the entries in _maps/ as write_entry wrote them: {id: (fields, text)} (---, key: JSON lines, ---, the text)
    out = {}
    for f in glob.glob(os.path.join(ROOT, '_maps', '*.md')):
        head, body = open(f, encoding='utf-8').read()[4:].split('\n---\n', 1)
        out[os.path.basename(f)[:-3]] = (collections.OrderedDict((k, json.loads(v)) for k, _, v in (l.partition(': ') for l in head.split('\n') if l)), body)
    return out


def entry_rewrite(eid, e, body):
    with open(os.path.join(ROOT, '_maps', eid + '.md'), 'w', encoding='utf-8') as f:
        f.write('---\n' + ''.join('%s: %s\n' % (k, json.dumps(v, ensure_ascii=False)) for k, v in e.items()) + '---\n' + body)


NO_ROW_ID = set()   # entries that show no ID by design (shown_ids: a published Tests map's own entry on a site of published maps)


def row_map_id(fid):
    # the ID places.tsv's newer form holds in the row of the map of file name fid (book/map-ids-book/build.md, piece 4a:
    # the table the only home of a map's ID); None in the older form, or where the row has none
    got = places()
    if not got or got.get('form') != 'id':
        return None
    if 'row_id' not in got:
        got['row_id'] = {r['id']: r.get('mapId') for r in got['rows'] if r['kind'] == 'map' and r.get('mapId') and r.get('deleted') != 'forever'}
    return got['row_id'].get(fid)


def ids_from_places():
    # places.tsv in the newer form holds every map's ID in its row (book/map-ids-book/build.md, piece 4a): every entry
    # takes its row's ID; a page that still holds a map-id (data written before piece 4a) is read for one release: where
    # it differs from its row the row's is kept and the build warns by count. A public version is matched by its map's
    # row (PLACE_OF). The older form: nothing done, the pages' IDs as they are
    got = places()
    if not got or got.get('form') != 'id':
        return
    differ = 0
    for eid, (e, body) in entries_written().items():
        m = row_map_id(PLACE_OF.get(eid, eid))
        if not m or eid in NO_ROW_ID:
            continue
        if e.get('map_id') != m:
            differ += 1 if e.get('map_id') else 0
            e['map_id'] = m
            entry_rewrite(eid, e, body)
    if differ:
        print('warning: places.tsv: %d page(s) whose map-id differs from their row, the row\'s kept (the row holds the ID: the page\'s map-id line can be taken out)' % differ)


def every_id():
    # places.tsv in the newer form: every map shown anywhere has one ID, in its row, given the moment it enters (the
    # editor's mapIdNew, tools/map-ids/give.py, a group the build makes from its rows): an entry any build makes with no
    # ID (built groups, examples, twins, pages, published versions) is refused, by name. Kept out: a published Tests
    # map's own entry on a site of published maps, whose ID goes with its public version (NO_ROW_ID)
    got = places()
    if not got or got.get('form') != 'id':
        return
    bare = sorted(eid for eid, (e, body) in entries_written().items() if not e.get('map_id') and eid not in NO_ROW_ID)
    if bare:
        raise SystemExit('places.tsv: %d map(s) shown with no ID, refused: %s (python3 .github/map-ids/give.py . gives each its row and ID; the Map IDs Action, .github/workflows/ids.yml, does so on each push, and the editor for the maps it saves)' % (len(bare), ', '.join(bare[:20]) + (' ...' if len(bare) > 20 else '')))


def moved():
    # map-ids/moved.tsv of the data repository (two columns, old and new; book/map-ids-book/build.md, piece 4c): the IDs
    # maps and folders had before (an old ID, or an old address of a map's file name: small letters, digits, hyphens),
    # each to the ID it has now, a list no line is ever taken out of; each line points at today's ID and is pointed again by script when that ID moves. Published
    # as atlas-data/moved.json ({old: new}), which the page reads only for an address whose ID no map or folder has.
    # Refused: an old ID that a row of places.tsv holds now (it would name two things), a new ID no row holds (each
    # line points straight at today's ID, no chains), an old ID given twice. A row deleted forever still counts as
    # holding its ID, so Delete forever never refuses the build; its old links then say the ID has no map
    f = os.path.join(ROOT, 'map-ids', 'moved.tsv')
    if not os.path.exists(f):
        return
    got = places()
    live = {r.get('mapId') if r['kind'] == 'map' else r['id'] for r in (got or {}).get('rows', [])} - {None, ''}
    out, bad = {}, []
    for k, l in enumerate(open(f, encoding='utf-8').read().splitlines()[1:], 2):
        if not l.strip():
            continue
        c = l.split('\t')
        if len(c) < 2 or not re.match(r'^[0-9a-z][0-9a-z-]*$', c[0]) or not re.match(ID_FORM, c[1]):
            bad.append('line %d: not an old and a new ID' % k)
        elif c[0] in live:
            bad.append('line %d: %s is a map or folder ID today' % (k, c[0]))
        elif live and c[1] not in live:
            bad.append('line %d: %s is held by no row of places.tsv (point it at the ID that map has now)' % (k, c[1]))
        elif c[0] in out and out[c[0]] != c[1]:
            bad.append('line %d: %s given twice' % (k, c[0]))
        else:
            out[c[0]] = c[1]
    if bad:
        raise SystemExit('map-ids/moved.tsv refused: ' + '; '.join(bad[:5]) + (' and %d more' % (len(bad) - 5) if len(bad) > 5 else ''))
    json.dump(out, open(os.path.join(ROOT, 'atlas-data', 'moved.json'), 'w', encoding='utf-8'), separators=(',', ':'), sort_keys=True)
    print('map-ids/moved.tsv: %d old ID(s) published' % len(out))


def gone():
    # the IDs of maps deleted forever (book/map-ids-book/review.md, point 4: a tombstone, as DataCite keeps one for an
    # identifier withdrawn): places.tsv's rows with deleted forever whose ID no other row holds, published as
    # atlas-data/gone.json ({ID: date}), which the page reads beside moved.json, only for an address whose ID no map or
    # folder has, to say the map was deleted. An old ID of moved.tsv that points at one is looked up by its target, so
    # nothing of moved.tsv is repeated here. No titles: a deleted map's title may be private. The date where the row
    # keeps one (deleted forever on <date>), else '' (the deletion's date is not in the row, and the build reads no history)
    got = places()
    if not got or got.get('form') != 'id':
        return
    ms = [r for r in got.get('rows', []) if r['kind'] == 'map' and r.get('mapId')]
    held = {r['mapId'] for r in ms if not str(r.get('deleted') or '').startswith('forever')}
    out = {}
    for r in ms:
        d = str(r.get('deleted') or '')
        if d.startswith('forever') and r['mapId'] not in held:
            x = re.search(r'\d{4}-\d{2}-\d{2}', d)
            out[r['mapId']] = max(out.get(r['mapId'], ''), x.group(0) if x else '')
    json.dump(out, open(os.path.join(ROOT, 'atlas-data', 'gone.json'), 'w', encoding='utf-8'), separators=(',', ':'), sort_keys=True)
    print('places.tsv: %d map ID(s) deleted forever published' % len(out))


def by_tab(rows):
    # the map rows, the website's first, so a map with a row in both tabs reads as its github one in a dict made of them
    return sorted((r for r in rows if r['kind'] == 'map'), key=lambda r: r['space'] == 'github')


def deleted_of(mid, meta=None):
    # a map's Deleted state: places.tsv's deleted column of its row ('' not deleted, a date, or forever; the github row's
    # where it has one in both tabs), where the file has the row; else its page's deleted: (meta given), else None
    got = places()
    if got:
        if 'deleted' not in got:
            got['deleted'] = {r['id']: r.get('deleted') or '' for r in by_tab(got['rows'])}
        if mid in got['deleted']:
            return got['deleted'][mid]
    return meta.get('deleted', '') if meta is not None else None


def group_of(mid, meta):
    # a map's folder path: its row's in places.tsv where the file has one, the github one where it has both (the pages
    # hold no group: there), else its page's group:; what the build decides by folder (Tests, the group GraphML's twins) reads it here
    got = places()
    if got:
        if 'gpath' not in got:   # from the rows themselves, so a map in a folder that is in Deleted keeps its folder (the tree leaves those out)
            fold = {r['id']: r for r in got['rows'] if r['kind'] == 'folder'}

            def path(fid, n=0):
                f = fold.get(fid)
                if not f or n > 64:
                    return ''
                up = path(f.get('folder') or '', n + 1)
                return (up + '/' if up else '') + f['name'].replace('/', '-')
            got['gpath'] = {r['id']: path(r.get('folder') or '') for r in by_tab(got['rows'])}
        if mid in got['gpath']:
            return got['gpath'][mid]
    return meta.get('group', '')


def place_all(data):
    # every entry written in _maps/ given its folder and order from places.tsv (above), where this site's space is taken
    space = 'github' if data else 'website'
    got = places()
    if not got:
        if PLACES_SPACES:
            print('note: no places.tsv, the folders and order of the pages kept')
        return
    if space not in PLACES_SPACES:
        return
    tree = got['trees'][space]
    row = {m['id']: m for m in tree['maps']}
    rank = {m['id']: k for k, m in enumerate(tree['maps'])}
    entries = entries_written()
    mid = lambda eid: PLACE_OF.get(eid, eid)
    shown = {mid(eid) for eid in entries}
    gone = [m for m in row if m not in shown and not glob.glob(os.path.join(ROOT, 'maps', glob.escape(m) + '.*'))]   # a row of this tab whose map is neither built nor a file in maps/
    if gone:
        say = 'places.tsv: %d row(s) of %s whose map is gone' % (len(gone), space)
        if got.get('form') == 'id':
            raise SystemExit(say + ', refused (node .github/map-ids/places.js read places.tsv names each; the editor and the Map IDs Action, .github/workflows/ids.yml, write the table without them)')
        print('warning: ' + say)
    seq = sorted((eid for eid in entries if mid(eid) in row), key=lambda eid: rank[mid(eid)])
    pid = {p: i for i, p in tree['path'].items()}   # a folder's path -> its ID
    for eid in seq:   # each placed map in its row's folder, with the IDs of its folder and those above it (folder links by ID)
        p = row[mid(eid)]['path']
        entries[eid][0]['group'] = p
        parts = p.split('/') if p else []
        entries[eid][0]['folder_ids'] = [pid.get('/'.join(parts[:k + 1]), '') for k in range(len(parts))]
    left = sorted((eid for eid in entries if mid(eid) not in row), key=lambda i: (entries[i][0].get('order', 0), i))
    fat = {p: k for k, p in enumerate(tree['folders'])}   # each folder's place in the tree ('' the top, first)
    fat[''] = -1
    for eid in left:   # after its usual folder's own maps (before the folders inside it), also when none of them is placed; a folder not in the file: the end
        g = entries[eid][0].get('group', '')
        if g in fat:
            at = max([k for k, x in enumerate(seq) if fat.get(entries[x][0]['group'], len(fat)) <= fat[g]] or [-1])
        else:
            at = len(seq) - 1
        seq.insert(at + 1, eid)
    if left:
        print('warning: %d map(s) not in places.tsv (%s), each shown at its folder\'s end' % (len(left), space))
    for k, eid in enumerate(seq):
        e, body = entries[eid]
        e['order'] = k
        entry_rewrite(eid, e, body)
    print('places.tsv: %d map(s) placed (%s)' % (len(seq) - len(left), space))


def size_of(e):
    # the bytes a reader keeps for offline: the map's own file, its picture and click data (the page keeps a group or
    # the whole list ahead while they total 10 MB or less)
    n = 0
    for u in [e.get('image'), e.get('annotation')] + [(e.get('downloads') or [{}])[0].get('url')]:
        f = os.path.join(ROOT, u.split('?')[0].lstrip('/')) if isinstance(u, str) and u.startswith('/') else None
        if f and os.path.isfile(f):
            n += os.path.getsize(f)
    return n


def write_entry(eid, e, body):
    e = dict(e, size=size_of(e))
    with open(os.path.join(ROOT, '_maps', eid + '.md'), 'w', encoding='utf-8') as f:
        f.write('---\n' + ''.join('%s: %s\n' % (k, json.dumps(v, ensure_ascii=False)) for k, v in e.items()) + '---\n' + body + '\n')


# ---------- the atlas ----------


def entry(mid, folder='maps'):
    # maps/<id>.md (published/<id>.md for a map kept in published/): front matter (simple "key: value" lines) and the text
    path = os.path.join(ROOT, folder, mid + '.md')
    return front(open(path, encoding='utf-8').read()) if os.path.exists(path) else ({}, '')


def site_url():   # the site's own address (url and baseurl in _config.yml), for links another tool opens (Newt)
    try:
        text = open(os.path.join(ROOT, '_config.yml'), encoding='utf-8').read()
    except OSError:
        text = ''
    get = lambda k: (re.search(r'^%s:\s*["\']?([^"\'#\s]*)' % k, text, re.M) or [None, ''])[1]
    return (get('url') or 'https://viewer-source.github.io').rstrip('/') + get('baseurl').rstrip('/')


SITE = site_url()
ENDINGS = (('-sbml.xml', 'SBML'), ('.xml', 'CellDesigner'), ('.graphml', 'GraphML'), ('.sbgn', 'SBGN-ML'), ('.png', 'PNG'),
           ('.csv', 'Annotation'))


QUAL = re.compile(rb'sbml/level3/version\d+/qual/')   # the namespace of SBML-qual (own.js EXTRA_QUAL)


def extra(mid, meta):
    # maps/extra/<id>/: more downloads for one map, and its Newt and MINERVA links
    out = []
    for f in sorted(glob.glob(os.path.join(ROOT, 'maps', 'extra', mid, '*'))):
        name = os.path.basename(f)
        label = next((l for e, l in ENDINGS if name.lower().endswith(e)), None)
        if not label:
            continue
        if label == 'SBML' and QUAL.search(open(f, 'rb').read(4000)):   # SBML-qual: a Boolean model, never a conversion of the map
            label = 'Boolean model'
        shutil.copy(f, os.path.join(ROOT, 'downloads', name))
        out.append({'label': label, 'url': '/downloads/' + name})
    sbgn = [d['url'] for d in out if d['label'] == 'SBGN-ML']
    if meta.get('newt') == 'true' and sbgn:
        out.append({'label': 'Newt', 'url': 'http://web.newteditor.org/?URL=' + SITE + sbgn[0]})
    if meta.get('minerva'):
        out.append({'label': 'MINERVA', 'url': meta['minerva']})
    return out


def config_is(key, value):   # a top-level line "key: value" of _config.yml, quoted or not, a comment after it
    try:
        text = open(os.path.join(ROOT, '_config.yml'), encoding='utf-8').read()
    except OSError:
        return False
    return bool(re.search(r'^%s:\s*["\']?%s["\']?\s*(#.*)?$' % (re.escape(key), re.escape(value)), text, re.M))


def one_repo():
    # setup 1 (repositories: one in _config.yml): no data repository, the maps are in the site repository's own maps/, every
    # one public as it is saved; the workflow then reads no data repository
    return config_is('repositories', 'one')


def publish_all():
    # setup 3 (publish: all in _config.yml): every map of the data repository is drawn onto the site, as the sites
    # made before Publish work; setup 1 the same with the maps in the site repository. Without either only the
    # published maps are (setup 2): a map of the data repository stays unseen unless its owner publishes it, so a
    # mistake leaves a map unseen, never exposed
    return one_repo() or config_is('publish', 'all')


TESTS = 'Tests'


def tests_only(files, data):
    # every map file where publish: all is set; else the maps of the group Tests alone (maps/<id>.md group: "Tests"):
    # public as they are saved, so the viewer's browser tests open them by address on a site whose other maps stay
    # private (setup 2). Where tests/public-maps.txt exists (the viewer's own demo; a site made from the template has
    # none), a map of the group Tests is drawn only when listed there, so a map not public where it comes from is never
    # shown by being put in the group; the log says how many were left off, never their names (the run's log is public)
    if data:
        return files
    tests = [f for f in files if group_of(os.path.splitext(os.path.basename(f))[0], entry(os.path.splitext(os.path.basename(f))[0])[0]) == TESTS]
    listed = public_tests()
    if listed is None:
        return tests
    kept = [f for f in tests if os.path.splitext(os.path.basename(f))[0] in listed]
    if len(kept) < len(tests):
        print('warning: %d map(s) of the group Tests not in tests/public-maps.txt, left off the site' % (len(tests) - len(kept)))
    return kept


def public_tests():
    # the ids tests/public-maps.txt lists (one a line, # for a comment), or None where there is no such file
    p = os.path.join(ROOT, 'tests', 'public-maps.txt')
    if not os.path.exists(p):
        return None
    return {l.split('#')[0].strip() for l in open(p, encoding='utf-8')} - {''}


MAP_ENDINGS = ('.sbgn', '.xml', '.graphml', '.sbml')   # a map's file in maps/: of two files of one id the first here, the one the viewer's list takes (own.js rank); a drawing before a model of its id


def a_map(f):   # a map's file of maps/ (or published/): never a model named -sbml.xml, which is an extra download (ENDINGS)
    return f.endswith(MAP_ENDINGS) and not f.endswith('-sbml.xml')


def drawn_beside(f):   # a model (<id>.sbml) beside a drawing of its id (<id>.sbgn, .xml, .graphml): the drawing is the map
    stem = os.path.splitext(f)[0]
    return f.endswith('.sbml') and any(os.path.exists(stem + e) and a_map(stem + e) for e in MAP_ENDINGS if e != '.sbml')
PUBLIC = 'public-maps'   # the public versions staged by --stage-public, never committed (.gitignore, _config.yml exclude)


def stage_public(data):
    # python3 build.py --stage-public DATA (the book's Publishing, one public version per map): DATA a clone of the data
    # repository. A map whose page (maps/<id>.md) says public: <name> and published: <commit>, and is not deleted, is
    # public as it was at that commit: its file and page there are written into public-maps/<name><ext> and
    # public-maps/<name>.md (title, topic and text of the page at the commit; its group and order as the page says now,
    # a place in the list and not a version of the map), drawn by published() as the site repository's published/ is. A
    # commit not in the clone is fetched alone (the clone is shallow); one not found leaves the map off the site, said
    # as a warning. published: live (the map edited on the website directly) is public as it is now, from the clone.
    # Says only counts and public names: the run's log is public
    out = os.path.join(ROOT, PUBLIC)
    shutil.rmtree(out, ignore_errors=True)
    os.makedirs(out)
    git = lambda *a: subprocess.run(['git', '-C', data] + list(a), capture_output=True)
    n, names = 0, set()
    for page in sorted(glob.glob(os.path.join(data, 'maps', '*.md'))):
        mid = os.path.basename(page)[:-3]
        meta = front(open(page, encoding='utf-8', errors='replace').read())[0]
        name, at = meta.get('public', ''), meta.get('published', '')
        if not name or not at or deleted_of(mid, meta):
            continue
        if not re.match(r'^[a-z0-9][a-z0-9-]*$', name) or not (at == 'live' or re.match(r'^[0-9a-f]{40}$', at)):
            print('warning: a map with a public line not read as a name and a commit, left off the site')
            continue
        if name in names:   # two maps of one public name (the viewer never writes it): the first kept
            print('warning: %s: a second map of this public name left off the site' % name)
            continue
        if at == 'live':   # edited on the website directly: public as it is now, each save on the site after its build
            src = next((f for f in ('maps/%s%s' % (mid, e) for e in MAP_ENDINGS) if os.path.exists(os.path.join(data, f))), None)
            if not src:
                print('warning: %s: no map file of it; left off the site' % name)
                continue
            text = open(os.path.join(data, src), 'rb').read()
            then, body = meta, front(open(page, encoding='utf-8', errors='replace').read())[1]
        else:
            if git('cat-file', '-e', at + '^{commit}').returncode:
                git('fetch', '-q', '--depth', '1', 'origin', at)
            files = git('ls-tree', '--name-only', at, 'maps/').stdout.decode().split()
            src = next((f for f in ('maps/%s%s' % (mid, e) for e in MAP_ENDINGS) if f in files), None)   # of two files of one id the first of MAP_ENDINGS, as the viewer's list takes it
            if not src:
                print('warning: %s: its published commit was not found, or holds no map file of it; left off the site' % name)
                continue
            text = git('show', '%s:%s' % (at, src)).stdout
            md = git('show', '%s:maps/%s.md' % (at, mid))
            then, body = front(md.stdout.decode('utf-8', errors='replace')) if not md.returncode else ({}, '')
        title = then.get('title', mid)   # the name it had at the commit, never a later one
        q = lambda v: json.dumps(str(v).replace('"', '').replace('\\', ''), ensure_ascii=False)
        # its short ID (map_ids: yes; book File names and map IDs), read from the page as it is
        # now
        ids, i = '', row_map_id(mid) or meta.get('map-id', '')   # its row's in places.tsv's newer form, else its page's
        if re.match(ID_FORM, i):
            ids = 'map-id: %s\n' % q(i)
        open(os.path.join(out, name + os.path.splitext(src)[1]), 'wb').write(text)
        # the pictures a CellDesigner map names in its notes ('Glyph: glyphs/x.png', render.js glyphs()), each with the SVG
        # kept beside it, from the same commit, so the public version is drawn with them
        for pic in sorted(set(re.findall(rb'Glyph: (glyphs/[A-Za-z0-9._-]+)\.png', text) + re.findall(rb'<(?:[\w.-]+:)?(?:image|background)\b[^>]*\s(?:[\w.-]+:)?href="(glyphs/[A-Za-z0-9._-]+)\.(?:png|svg)"', text))):   # an SBGN-ML map's render images and background too
            for ext in ('.png', '.svg'):
                rel = 'maps/' + pic.decode() + ext
                data_ = open(os.path.join(data, rel), 'rb').read() if at == 'live' and os.path.exists(os.path.join(data, rel)) else \
                    (lambda r: r.stdout if not r.returncode else None)(git('show', '%s:%s' % (at, rel))) if at != 'live' else None
                if data_:
                    os.makedirs(os.path.join(out, 'glyphs'), exist_ok=True)
                    open(os.path.join(out, pic.decode() + ext), 'wb').write(data_)
        open(os.path.join(out, name + '.md'), 'w', encoding='utf-8').write(
            '---\ntitle: %s\ntopic: %s\ngroup: %s\norder: %d\npublished: %s\nsource: %s\n%s---\n%s' % (
                q(title), q(then.get('topic', title)), q(group_of(mid, meta) or then.get('group', '')), number(meta.get('order', then.get('order'))), q(at), q(mid), ids, body.strip() + '\n'))
        names.add(name)
        n += 1
    print('public versions: %d staged' % n)


def front(text):
    # a page's front matter (simple "key: value" lines, quotes taken off) and its text, as entry() reads them; line ends
    # of either kind; none: nothing
    text = text.replace('\r\n', '\n')
    if not text.startswith('---\n') or text.count('---\n') < 2:
        return {}, text.strip()
    _, head, body = text.split('---\n', 2)
    return {k.strip(): v.strip().strip('"') for k, _, v in (l.partition(':') for l in head.splitlines() if ':' in l)}, body.strip()


def number(v):
    try:
        return int(v or 0)
    except ValueError:
        return 0


ID_FORM = r'^[0-9a-hjkmnp-tv-z]{6,}$'   # six or more characters of Crockford's base32, small letters (eight given, places.js newId)


def ids_of(meta):
    # a map's short ID from its page (map-id), as an entry field; nothing where it has none. In places.tsv's newer form
    # the pages hold none: ids_from_places gives every entry its row's (piece 4a). Every map shown on a site with
    # map_ids: yes has one, given when it is first shown there (places.js newId, through the editor or give.py)
    if not re.match(ID_FORM, meta.get('map-id') or ''):   # a table row's empty cell reads as None
        return {}
    return {'map_id': meta['map-id']}


def shown_ids(meta, data, mid=None):
    # the ID of a map drawn from its page in maps/: on a site that shows only published maps and the group Tests, a
    # published Tests map's ID goes with its public version (stage_public), so one ID never names two entries (its own
    # entry kept out of ids_from_places too: NO_ROW_ID)
    if not data and meta.get('public') and meta.get('published'):
        if mid:
            NO_ROW_ID.add(mid)
        return {}
    return ids_of(meta)


def published(search, taken, folder='published'):
    pub = set()
    # published/ of the site repository: the maps kept there (the examples a new site starts with):
    # published/<id>.<ext> and its published/<id>.md (title, topic, group, order). Each a
    # map of its own, public, its entry marked published (the list's public tag) and edited in place (edit_path
    # published/<file>, saved into the site repository). folder public-maps: the public versions of maps of the data
    # repository (stage_public), the same entries with published: the commit and
    # no edit_path (the owner edits the map and publishes the changes)
    own = folder == PUBLIC
    rank = lambda f: (MAP_ENDINGS.index(os.path.splitext(f)[1]), f)   # of two files of one id a drawing first, so a model of its id is left out
    for f in sorted((f for f in glob.glob(os.path.join(ROOT, folder, '*')) if a_map(f)), key=rank):
        mid, ext = os.path.splitext(os.path.basename(f))
        if mid in taken:
            print('warning: %s/%s left out: %s' % (folder, os.path.basename(f), 'another published file has its id' if mid in pub else 'a map of maps/ has its id'))
            continue
        pub.add(mid)
        db.current = mid
        meta, body = entry(mid, folder)
        title = meta.get('title', mid)
        more = {'topic': meta.get('topic', title), 'published': True, 'tag': 'public', 'written': meta.get('written', '')}
        if own:   # its map's ID stays out of the public index: the owner's list knows it by its public name (this entry's id)
            more['public_at'] = meta.get('published', '')
            if meta.get('source'):   # its map's file name (stage_public), the row of places.tsv that places it
                PLACE_OF[mid] = meta['source']
            more.update(ids_of(meta))   # its short ID (stage_public), for the address and the line under its title
        if ext in ('.sbgn', '.sbml'):   # an SBML model: its layout alone edited, as the editor opens it (sbgn.js sbOwnEntry)
            d, nodes = converted(f, mid, body, keep=True, reader='sbml' if ext == '.sbml' else None)
            if not d:
                continue
            shutil.copy(f, os.path.join(ROOT, 'downloads', mid + ext))
            d['file'], d['src'] = '/downloads/%s%s' % (mid, ext), blob_sha(f)
            d['edit_base'] = '/atlas-data/%s.graphml' % mid   # a public version too: a visitor edits it in the browser
            if not own:
                d['edit_path'] = 'published/%s%s' % (mid, ext)
            e = sbml_entry(entry_of(title, meta.get('group', ''), int(meta.get('order', 0)), d, **more)) if ext == '.sbml' else \
                entry_of(title, meta.get('group', ''), int(meta.get('order', 0)), d, **more)
        else:
            svg = os.path.join(ROOT, 'downloads', mid + '.svg')
            nodes = (graphml if ext == '.graphml' else celldesigner)(f, svg)
            shutil.copy(f, os.path.join(ROOT, 'downloads', mid + ext))
            d = drawn(mid, nodes, body.encode())
            label = 'GraphML' if ext == '.graphml' else 'CellDesigner'
            e = dict({'title': title, 'tab': '', 'page': '', 'group': meta.get('group', ''), 'order': int(meta.get('order', 0)),
                      'kind': 'map', 'draft': False, 'image': '/downloads/%s.svg' % mid, 'width': d['width'], 'height': d['height'],
                      'scale': 1, 'annotation': '/atlas-data/%s.json' % mid, 'image_error': '', 'v': d['v'], 'src': blob_sha(f),
                      'colours': True, 'legend': 'sbgn' if ext == '.graphml' else 'celldesigner',
                      'downloads': [{'label': label, 'url': '/downloads/%s%s' % (mid, ext)}, {'label': 'SVG', 'url': '/downloads/%s.svg' % mid}]},
                     **({'shapes': True} if d.get('shapes') else {}), **({'clones': True} if d.get('clones') else {}), **({} if own else {'edit_path': 'published/%s%s' % (mid, ext)}), **more)
        search += search_entries(mid, nodes)
        taken.add(mid)
        write_entry(mid, e, body)
        print('%s: %s, %d clickable' % (mid, 'public version' if own else 'published', len(nodes)))


def private(out):
    # python3 build.py --private OUT (the book's Own sites, piece 4): on a site without publish: all, the click data of
    # the data repository's maps, which the build no longer draws onto the site, for the owner's view of them (own.js
    # privRead, which draws them in the browser and alone decides which file is a map). Every map file of maps/
    # (.graphml, .xml but -sbml.xml, .sbgn, .sbml) gets OUT/atlas-data/<id>.<sha>.json ({nodes, lines}, as drawn() writes
    # them; sha the file's git blob sha, so the page takes only the click data of the very file it drew; empty for a
    # file that cannot be drawn, so the page stops waiting for it). OUT is a clone of the data repository's branch
    # click-data (the workflow writes it back). A file already there for the same sha is kept, not drawn again, unless
    # the drawing code or the overrides changed since (OUT/stamp) or --refresh is given; one of a file gone or changed
    # is removed. OUT holds nothing of the site and the site nothing of OUT: the workflow runs this in a job of its own
    # after the site's, with VIEWER_CACHE in OUT/cache, so the entries fetched for private maps stay out of the site's
    # Actions cache. Says only counts: the run's log is public with the site repository
    if publish_all():
        return print('private maps: none, publish: all is in _config.yml')
    import contextlib, io, tempfile
    ad = os.path.join(out, 'atlas-data')
    code = sorted([os.path.join(ROOT, 'build.py'), os.path.join(ROOT, 'databases.py'), os.path.join(db.CACHE_DIR, 'overrides.json')]
                  + glob.glob(os.path.join(ROOT, 'renderers', '**', '*.js'), recursive=True))
    stamp = hashlib.sha1(b''.join(open(f, 'rb').read() for f in code if os.path.exists(f))).hexdigest()
    sp = os.path.join(out, 'stamp')
    if db.REFRESH or not os.path.exists(sp) or open(sp).read().strip() != stamp:
        shutil.rmtree(ad, ignore_errors=True)   # drawn again, all of them
    os.makedirs(ad, exist_ok=True)
    files = sorted(f for f in glob.glob(os.path.join(ROOT, 'maps', '*'))
                   if a_map(f) and not drawn_beside(f))
    want, drew, failed = set(), 0, 0
    tmp = tempfile.mkdtemp()
    try:
        for f in files:
            mid = os.path.splitext(os.path.basename(f))[0]
            name = '%s.%s.json' % (mid, blob_sha(f))
            want.add(name)
            if os.path.exists(os.path.join(ad, name)):
                continue
            db.current = mid
            svg, nodes = os.path.join(tmp, 'map.svg'), []
            try:
                with contextlib.redirect_stdout(io.StringIO()):   # nothing of a private map in the public log
                    if f.endswith(('.sbgn', '.sbml')):   # as converted() reads one
                        g = os.path.join(tmp, 'map.graphml')
                        open(g, 'w', encoding='utf-8').write(render('sbml' if f.endswith('.sbml') else 'sbgnml', f)['graphml'])
                        nodes = graphml(g, svg, sbgn=True, images=f if f.endswith('.sbgn') else None)
                    else:
                        nodes = (graphml if f.endswith('.graphml') else celldesigner)(f, svg)
                drew += 1
            except (Exception, SystemExit):   # not drawn: empty click data, the page shows the map without it
                LINES.pop(svg, None)
                failed += 1
            json.dump({'nodes': nodes, 'lines': LINES.pop(svg, [])}, open(os.path.join(ad, name), 'w', encoding='utf-8'),
                      ensure_ascii=False, separators=(',', ':'))
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    gone = [n for n in os.listdir(ad) if n not in want]
    for n in gone:
        os.unlink(os.path.join(ad, n))
    open(sp, 'w').write(stamp + '\n')
    db.stale.clear()   # its warnings name maps
    db.save()
    n, parts = pack(out, ad)
    print('private maps: %d files, click data made for %d, %d not drawn, %d removed; pack: %d files in %d parts' % (len(files), drew, failed, len(gone), n, parts))


PACK_PART = 20e6   # bytes of a pack part, at most about (GitHub gives a blob raw up to 100 MB)


def pack(out, ad):
    # The owner's first opening of the GitHub tab in bulk (own.js privPack): every file the page reads for the owner's
    # maps (maps/<id>.<map ending>, maps/<id>.md, maps/extra/<id>/<file>, the click data atlas-data/<id>.<sha>.json) in
    # a few JSON files of about PACK_PART bytes, OUT/pack/part-NN.json, {"t": {blob sha: text}, "b": {blob sha: base64}}
    # (text when the bytes are UTF-8 with no byte order mark, else base64), and OUT/pack/index.json {"parts": {name:
    # [blob shas]}}. Keyed by the git blob sha of each file, so a pack some saves old is still right for every file it
    # holds; the page reads a part only when it lacks many of its files (a first opening), and a file changed since is
    # read by itself. The click data kept in its own parts, then the pages and maps, then the extras, each in the order
    # of their paths, so a save changes one part; the pictures of maps/glyphs/ last, named in index.json's "glyphs" (a
    # first opening draws the maps that show them). Written again whole each time; the same files give the same bytes
    import base64
    pd = os.path.join(out, 'pack')
    shutil.rmtree(pd, ignore_errors=True)
    os.makedirs(pd)
    md = os.path.join(ROOT, 'maps')
    groups = [sorted(os.path.join(ad, f) for f in os.listdir(ad) if f.endswith('.json')),
              sorted(f for f in glob.glob(os.path.join(md, '*')) if os.path.isfile(f) and (a_map(f) or f.endswith('.md'))),
              sorted(f for f in glob.glob(os.path.join(md, 'extra', '*', '*')) if os.path.isfile(f)),
              sorted(f for f in glob.glob(os.path.join(md, 'glyphs', '*')) if os.path.isfile(f))]
    index, n, seen, glyphs = {}, 0, set(), []
    for gi, g in enumerate(groups):
        cur, size = None, 0
        for f in g:
            data = open(f, 'rb').read()
            sha = hashlib.sha1(b'blob %d\0' % len(data) + data).hexdigest()
            if sha in seen:
                continue
            seen.add(sha)
            if gi == 3:
                glyphs.append(sha)
            if cur is None or size + len(data) > PACK_PART:
                cur, size = {'t': {}, 'b': {}}, 0
                name = 'part-%02d.json' % (len(index) + 1)
                index[name] = cur
            try:
                t = data.decode('utf-8')
                if t.startswith('\ufeff'):
                    raise ValueError
                cur['t'][sha] = t
            except ValueError:
                cur['b'][sha] = base64.b64encode(data).decode()
            size += len(data)
            n += 1
    for name, cur in index.items():
        json.dump(cur, open(os.path.join(pd, name), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'), sort_keys=True)
    json.dump({'parts': {k: sorted(list(v['t']) + list(v['b'])) for k, v in index.items()}, 'glyphs': sorted(glyphs)}, open(os.path.join(pd, 'index.json'), 'w'),
              separators=(',', ':'), sort_keys=True)
    return n, len(index)


def code_versions():   # each script's own version (a hash of its bytes), so a release leaves the address of unchanged code as it was and the
    # browser and the service worker hand back their copy at a reload (book viewer/reload-blinks-14: every release changed every script's ?v=, a reload
    # after one fetched about 1 MB of code again, 30 s on a slow line); read by atlas-app.html as site.data.code_v (verOf), the build time where absent
    out = {}
    for f in sorted(glob.glob(os.path.join(ROOT, 'editor', '*.js')) + glob.glob(os.path.join(ROOT, 'renderers', '**', '*.js'), recursive=True)):
        out[os.path.relpath(f, ROOT).replace(os.sep, '/')] = hashlib.sha1(open(f, 'rb').read()).hexdigest()[:10]
    for f in sorted(glob.glob(os.path.join(ROOT, 'picker', '*.css'))):   # the styles' sheets, as the layout asks for them (_layouts/picker.html)
        out[os.path.relpath(f, ROOT).replace(os.sep, '/')] = hashlib.sha1(open(f, 'rb').read()).hexdigest()[:10]
    h = hashlib.sha1()   # style.css, which Jekyll makes from style.scss and _sass/: the hash of those, with the site's config it reads
    for f in [os.path.join(ROOT, 'style.scss'), os.path.join(ROOT, '_config.yml')] + sorted(glob.glob(os.path.join(ROOT, '_sass', '*.scss'))):
        if os.path.exists(f):
            h.update(open(f, 'rb').read())
    out['style.css'] = h.hexdigest()[:10]
    os.makedirs(os.path.join(ROOT, '_data'), exist_ok=True)
    json.dump(out, open(os.path.join(ROOT, '_data', 'code_v.json'), 'w'), sort_keys=True, separators=(',', ':'))


def main():
    if '--publish-all' in sys.argv:   # the workflow's one test of the line (exit 0 with it, 1 without)
        sys.exit(0 if publish_all() else 1)
    if '--one-repo' in sys.argv:   # the same for repositories: one (no data repository to read)
        sys.exit(0 if one_repo() else 1)
    if '--stage-public' in sys.argv:
        return stage_public(os.path.abspath(sys.argv[sys.argv.index('--stage-public') + 1]))
    if '--private' in sys.argv:
        return private(os.path.abspath(sys.argv[sys.argv.index('--private') + 1]))
    code_versions()
    for d in ('downloads', 'atlas-data', '_maps'):
        shutil.rmtree(os.path.join(ROOT, d), ignore_errors=True)
        os.makedirs(os.path.join(ROOT, d))
    search, sids = [], set()
    places()   # read first: a table that refuses the build stops it before any drawing
    moved()   # the old IDs, refused before any drawing too
    gone()   # the IDs of maps deleted forever, said as deleted by the page
    data = publish_all()
    if not data:
        print('note: publish: all is not in _config.yml, so only the published maps and the group Tests are drawn')
    sources = tests_only(sorted(f for f in glob.glob(os.path.join(ROOT, 'maps', '*.graphml')) + glob.glob(os.path.join(ROOT, 'maps', '*.xml')) if a_map(f)), data)
    for src in sources:
        mid, ext = os.path.splitext(os.path.basename(src))
        if deleted_of(mid) == 'forever':   # its files not yet gone (Delete forever's commit after the file's mark): left out
            continue
        db.current = mid
        svg = os.path.join(ROOT, 'downloads', mid + '.svg')
        try:
            nodes = (graphml if ext == '.graphml' else celldesigner)(src, svg)
        except (Exception, SystemExit) as e:   # a map that cannot be drawn is said and left out; the other maps are built
            said = str(e).splitlines()[0] if str(e) else type(e).__name__
            print('warning: %s not drawn, left out: %s' % (os.path.relpath(src, ROOT), said))
            continue
        shutil.copy(src, os.path.join(ROOT, 'downloads', mid + ext))
        search += search_entries(mid, nodes)
        meta, body = entry(mid)
        d = drawn(mid, nodes, body.encode())
        w, h, v = d['width'], d['height'], d['v']
        # the source's git blob sha, as GitHub gives it on a save: the editor keeps its own drawing until the site's
        # build is of the very file it saved last, not of an earlier save (builds of two saves can overlap)
        sha = blob_sha(src)
        fm = {'title': meta.get('title', mid), 'topic': meta.get('topic', meta.get('title', mid)), 'tab': '', 'page': '',
              'group': group_of(mid, meta), 'order': int(meta.get('order', 0)), 'kind': 'map', 'draft': False, 'tag': '' if data else 'public',
              'image': '/downloads/%s.svg' % mid, 'width': w, 'height': h, 'scale': 1,
              'annotation': '/atlas-data/%s.json' % mid, 'image_error': '', 'v': v, 'src': sha, 'written': meta.get('written', ''),   # written: when the viewer last wrote the page (it waits for a build that new)
              'colours': True,  # the picture has the role classes (yrender.js and cdrender.js with classes on)
              'legend': 'sbgn' if ext == '.graphml' else 'celldesigner',  # the legend the Legend window opens on
              'downloads': [{'label': 'GraphML' if ext == '.graphml' else 'CellDesigner', 'url': '/downloads/%s%s' % (mid, ext)},
                            {'label': 'SVG', 'url': '/downloads/%s.svg' % mid}]}
        if d.get('shapes'):
            fm['shapes'] = True
        if d.get('clones'):
            fm['clones'] = True
        dl = deleted_of(mid, meta)
        if dl:
            fm['deleted'] = dl
        if meta.get('example') == 'true':
            fm['example'] = True
        fm.update(shown_ids(meta, data, mid))
        fm['downloads'] += extra(mid, meta)
        sb = sorted(glob.glob(os.path.join(ROOT, 'maps', 'extra', mid, '*.sbgn')))
        if sb:
            fm['sbgn'], found = converted(sb[0], mid + '-sbgnml', body)
            search += [dict(e, s=1) for e in search_entries(mid, found)]
            if fm['sbgn']:
                fm['sbgn']['file'] = '/downloads/' + os.path.basename(sb[0])   # copied there by extra()
            else:
                del fm['sbgn']
        entries = [(mid, fm, body)]
        sid = re.sub(r'-graphml$', '', mid) + '-sbgn'
        twinned = ext == '.graphml' and (fm['group'] == 'GraphML' or meta.get('twin') == 'true')   # twin: true keeps it out of the group too
        if twinned and sid in sids:   # foo and foo-graphml: one SBGN-ML id, one edited copy
            print('warning: %s left out of the group SBGN-ML: %s is taken' % (mid, sid))
        elif twinned and binned(sid, {}) is None:   # its twin deleted forever: not written again
            sids.add(sid)
        elif twinned:
            sids.add(sid)
            own, found = sbgn_map(src, mid, fm, body)
            if own:
                own[1].update(ids_of({'map-id': meta.get('twin-map-id', '')}))   # the twin is a map of its own: its ID in its row (places.tsv's newer form, ids_from_places), in the older form in the GraphML map's page
                entries.append((own[0], binned(own[0], own[1]), own[2]))
                search += found
        for eid, e, text in entries:
            write_entry(eid, e, text)
        print('%s: %s, %d clickable' % (mid, 'yEd' if ext == '.graphml' else 'CellDesigner', len(nodes)))
    # an SBGN-ML map of its own: drawn from its file, edited in place; an SBML model the same, its layout alone. Of two
    # files of one id a drawing wins over a model (foo.sbgn, .xml or .graphml over foo.sbml), as in the viewer's list (own.js rank)
    for f in tests_only(sorted(glob.glob(os.path.join(ROOT, 'maps', '*.sbgn')) + glob.glob(os.path.join(ROOT, 'maps', '*.sbml'))), data):
        mid, ext = os.path.splitext(os.path.basename(f))
        if deleted_of(mid) == 'forever':
            continue
        if drawn_beside(f):
            print('note: maps/%s left out: a drawing of its id is the map' % os.path.basename(f))
            continue
        db.current = mid
        meta, body = entry(mid)
        d, nodes = converted(f, mid, body, keep=True, reader='sbml' if ext == '.sbml' else None)
        if not d:
            continue
        shutil.copy(f, os.path.join(ROOT, 'downloads', mid + ext))
        d['file'], d['src'] = '/downloads/%s%s' % (mid, ext), blob_sha(f)
        d['edit_path'], d['edit_base'] = 'maps/%s%s' % (mid, ext), '/atlas-data/%s.graphml' % mid
        if re.search(r'<map\s[^>]*id="viewer-new-map"', open(f, encoding='utf-8').read(3000)):   # made with New map: the list may copy it (a copy of editor/src/sbgn.js madeHere and NEW_ID, its master)
            d['made_here'] = True
        search += search_entries(mid, nodes)
        title = meta.get('title', mid)
        e = entry_of(title, group_of(mid, meta), int(meta.get('order', 0)), d, topic=meta.get('topic', title), written=meta.get('written', ''),
                     **({'deleted': dl} if (dl := deleted_of(mid, meta)) else {}), **({} if data else {'tag': 'public'}), **shown_ids(meta, data, mid))
        e = sbml_entry(e) if ext == '.sbml' else e
        e['downloads'] += [x for x in extra(mid, meta) if x['label'] != 'Newt' or not any(y['label'] == 'Newt' for y in e['downloads'])]
        write_entry(mid, e, body)
        print('%s: %s, %d clickable' % (mid, 'SBML' if ext == '.sbml' else 'SBGN-ML', len(nodes)))
    for f in sorted(glob.glob(os.path.join(ROOT, 'maps', 'sbgn-ml', '*.sbgn'))) if data else []:   # an edited copy whose GraphML map went
        if os.path.basename(f)[:-5] not in sids:
            print('warning: %s belongs to no map of the group GraphML, not drawn' % os.path.relpath(f, ROOT))
    for sid, e, found, body in (examples() + examples('af') + optional('sbml_group')) if data else optional('sbml_group', 'examples'):
        e = binned(sid, e)
        if e is None:
            continue
        search += found
        write_entry(sid, e, body)
        print('%s: %s' % (sid, e['group']))
    taken = {os.path.basename(f)[:-3] for f in glob.glob(os.path.join(ROOT, '_maps', '*.md'))}
    ids_from_places()   # places.tsv in the newer form: an entry with no ID of its own takes its row's
    if not (config_is('map_ids', 'no') or config_is('map_ids', 'false')):   # IDs on unless map_ids: no; every map shown has an ID: one without is said by count (the run's log is public); before the published maps, whose IDs are in their pages
        bare = [f for f in glob.glob(os.path.join(ROOT, '_maps', '*.md')) if '\nmap_id: ' not in open(f, encoding='utf-8').read().split('\n---\n')[0]]
        if bare:
            print('warning: %d map(s) shown with no ID; python3 .github/map-ids/give.py . gives them one, as the Map IDs Action, .github/workflows/ids.yml, does on each push' % len(bare))
    published(search, taken)
    if not data:
        published(search, taken, PUBLIC)
    ids_from_places()   # the public versions, by their maps' rows
    every_id()
    place_all(data)
    db.save()
    json.dump(search, open(os.path.join(ROOT, 'atlas-data', 'search.json'), 'w', encoding='utf-8'),
              ensure_ascii=False, separators=(',', ':'))


if __name__ == '__main__':
    main()
