# The group SBML test files, an optional part of the build (build.py takes it when this file is there): the SBML files
# of test-maps/sbml/ with sources.tsv (other people's and tools' files, unchanged), each drawn from its file's own
# layout by the viewer's SBML reader (renderers/converter/sbml_read.js, the converter's reading copied, through render.js)
# and yrender, as SBGN-ML is drawn; its text the source, address and licence. Edited for its layout alone (layout_only; renderers/converter/sbml_edit.js): the
# editor saves its edited copy to maps/sbml/<the file's name>, which is then drawn in its place (downloaded from
# downloads/<id>.<ending>), the file in test-maps/ unchanged; atlas-data/<id>.graphml, the converter's GraphML of the
# file drawn, is what the editor edits it as. A file with nothing to draw is said and left out; one without a layout is
# drawn from the editor's first layout (render.js sbml).
# Files listed to compare with them (an SBGN-ML or CellDesigner file of the same map) are drawn beside them as their own
# format is drawn, view only.
# The group SBML with a layout (the demo's examples, drawn on every site the data repository is read for, publish: all or not): the
# models of examples/sbml/ with its sources.tsv (title, source, address, licence, the tool that drew it), real models
# carrying a layout of their own, unchanged, drawn and edited as above; the editor saves an edited copy to
# maps/sbml-examples/<the file's name>. Its files are downloaded from downloads/, examples/ itself never published.
# Removing this file removes these groups; the maps' own SBML files (maps/<id>.sbml) are build.py's.
import csv, os, re, shutil


def maps(build):
    return examples(build) + tests(build)


def examples(build):
    # the group SBML with a layout: models of examples/sbml/ with a layout of their own (sources.tsv: file, title, about, source, url,
    # licence, tool, map-id), drawn from it; edited copies in maps/sbml-examples/
    said = lambda r: '%s. From %s (%s), %s. Drawn in %s.' % (r['about'], r['source'], r['url'], r['licence'], r['tool'])
    return group(build, 'sbml', 'sbml-examples', 'SBML with a layout', 'sbml-', said, ' Unchanged, drawn from its own layout.') + no_layout(build) + no_layout(build, 0) + no_layout(build, 1) + no_layout(build, 2) + no_layout(build, 3) + no_layout(build, 4) + casq(build)


def casq(build):
    # the group CaSQ models: Boolean models CaSQ made from CellDesigner maps (examples/casq/, sources.tsv: file, title,
    # about, source, url, licence, tool, map-id, lines), each beside the CellDesigner map it was made from. lines says
    # what is drawn: file, the lines the file draws only (CaSQ's own file: its boxes alone, render.js sbml-boxes);
    # rules, the reader's lines from the transitions; a CellDesigner row (its file .xml with CellDesigner's
    # extension) drawn as a CellDesigner map, view only, to compare
    said = lambda r: '%s. From %s (%s), %s. Made by %s.' % (r['about'], r['source'], r['url'], r['licence'], r['tool'])
    return group(build, 'casq', 'casq', 'CaSQ models', 'casq-', said, '',
                 reader_of=lambda r: 'sbml-boxes' if r.get('lines') == 'file' else 'sbml', originals=True)


def no_layout(build, stage=None):
    # the group SBML without a layout: models of examples/sbml-no-layout/ (sources.tsv: file, title, about, source, url,
    # licence, map-id) with no drawing of their own, each given the editor's first layout (renderers/converter/sbml_first.js, run
    # by node) and drawn from it; what is downloaded and edited is the file with that layout, as the editor saves it.
    # The group is drawn by stage 4, the opening drawing. With a stage (book/first-layout-stages.md, 0 to 4), the same
    # models drawn by that stage of the first layout as a group of its own, to compare by eye; each map's ID in its row of
    # places.tsv's Website tab, as every map's (book/map-ids-book/build.md, piece 4c; tools/map-ids/done/stage_rows.py)
    import subprocess
    def laid(src, out):
        try:
            subprocess.run(['node', os.path.join(build.ROOT, 'renderers', 'converter', 'sbml_first.js'), src, out] + (['--stage=%d' % stage] if stage is not None else []), check=True, timeout=300)
            return out
        except (subprocess.SubprocessError, OSError) as e:
            print('warning: %s: no first layout (%s)' % (os.path.basename(src), e))
            return None
    said = lambda r: "%s. From %s (%s), %s. No layout of its own: laid out by the editor's first layout, as on opening the file, with nothing done by hand." % (r['about'], r['source'], r['url'], r['licence'])
    if stage is not None:
        what = {0: 'the free drawing the editor opened with before stage 4: stress majorisation from the network, no direction',
                1: 'direction: where the pathway starts at the top, layers downwards, feedbacks as lines back up',
                2: 'the direction of stage 1, and the longest chain of conversions as one straight column, branches to the side',
                3: 'the straight main line of stage 2, with common molecules and modifiers beside their process, off the layers',
                4: 'by kind: metabolic, signalling or logical, told from the model, each with its own settings; an enzyme acting on several reactions drawn beside each, sources and sinks beside where that crosses fewer lines'}[stage]
        said_s = lambda r: "%s. From %s (%s), %s. No layout of its own: laid out by stage %d of the first layout (%s), with nothing done by hand." % (r['about'], r['source'], r['url'], r['licence'], stage, what)
        return group(build, 'sbml-no-layout', 'sbml-no-layout-stage%d' % stage, 'First layout, stage %d' % stage, 'sbml-stage%d-' % stage, said_s, '', laid)
    return group(build, 'sbml-no-layout', 'sbml-no-layout', 'SBML without a layout', 'sbml-first-', said, '', laid)


def group(build, folder, edits, name_, prefix, said_of, unchanged, prepare=None, reader_of=lambda r: 'sbml', originals=False, ids=True):
    # a group of examples/<folder>/ drawn as SBML, layout only: each file (or its edited copy in maps/<edits>/, the file
    # itself when that copy cannot be drawn) given to prepare (the file drawn: written to downloads/), else copied there,
    # read by reader_of(its row) (render.js); with originals, a CellDesigner file among them drawn as CellDesigner draws it,
    # view only
    base = os.path.join(build.ROOT, 'examples', folder)
    if not os.path.exists(os.path.join(base, 'sources.tsv')):
        return []
    out = []
    for k, r in enumerate(csv.DictReader(open(os.path.join(base, 'sources.tsv'), encoding='utf-8'), delimiter='\t')):
        name, ext = os.path.splitext(r['file'])
        sid = prefix + re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')
        build.db.current = sid
        orig = os.path.join(base, r['file'])
        if originals and 'http://www.sbml.org/2001/ns/celldesigner' in open(orig, encoding='utf-8', errors='replace').read():
            got = original(build, orig, sid, said_of(r), r['title'], name_, k, r)
            out += [got] if got else []
            continue
        down = os.path.join(build.ROOT, 'downloads', sid + ext)
        def draw(src, body):
            got = prepare(src, down) if prepare else src
            return (build.converted(got, sid, body, keep=True, reader=reader_of(r)) if got else (None, None)), got
        mine = os.path.join(build.ROOT, 'maps', edits, r['file'])
        edited = os.path.exists(mine)
        (d, nodes), src = draw(mine if edited else orig, said_of(r) + (' Edited in the viewer.' if edited else unchanged))
        if not d and edited:   # an edited copy that cannot be drawn: the file itself, so the map stays
            print('warning: %s not drawn, the file in examples/ shown instead' % os.path.relpath(mine, build.ROOT))
            (d, nodes), src = draw(orig, said_of(r) + unchanged)
        if not d:
            continue
        if not prepare:
            shutil.copy(src, down)
        body = said_of(r) + (' Edited in the viewer.' if src == mine else unchanged)
        d['file'], d['src'] = '/downloads/' + sid + ext, build.blob_sha(down)
        d['edit_path'], d['edit_base'] = 'maps/%s/%s' % (edits, r['file']), '/atlas-data/%s.graphml' % sid
        e = build.entry_of(r['title'], name_, k, d, layout_only=True, **(build.ids_of(r) if ids else {}))   # its short ID: sources.tsv's column map-id, the row its page
        e['downloads'] = [dict(e['downloads'][0], label='SBML'), e['downloads'][1]]   # no Newt row: Newt opens SBGN-ML
        out.append((sid, e, build.search_entries(sid, nodes), body))
    return out


def original(build, f, sid, body, title, name_, order, r):
    # a CellDesigner map an example group's models were made from, drawn as CellDesigner draws it, view only; its file
    # downloaded from downloads/
    down = os.path.join(build.ROOT, 'downloads', sid + '.xml')
    try:
        nodes = build.celldesigner(f, os.path.join(build.ROOT, 'downloads', sid + '.svg'))
    except Exception as e:
        print('warning: %s not drawn, left out: %s' % (os.path.relpath(f, build.ROOT), e))
        return None
    shutil.copy(f, down)
    d = build.drawn(sid, nodes, body.encode())
    d['file'] = '/downloads/' + sid + '.xml'
    e = build.entry_of(title, name_, order, d, legend='celldesigner', **build.ids_of(r))
    e['downloads'] = [{'label': 'CellDesigner', 'url': d['file']}, e['downloads'][1]]
    return sid, e, build.search_entries(sid, nodes), body


def tests(build):
    base = os.path.join(build.ROOT, 'test-maps', 'sbml')
    if not os.path.exists(os.path.join(base, 'sources.tsv')):
        return []
    rows = [r for r in csv.DictReader(open(os.path.join(base, 'sources.tsv'), encoding='utf-8'), delimiter='\t')
            if r['file'].endswith(('.sbml', '.xml', '.sbgn'))]
    out, seen = [], {}
    def place(r, k):   # a pair to compare (sources.tsv's pair: its number and name) first in the group, named after it; the rest by the table
        pr = (r.get('pair') or '').strip()
        if not pr:
            return os.path.splitext(r['file'])[0], 2000 + k
        n, _, name = pr.partition(' ')
        seen[n] = seen.get(n, -1) + 1
        return 'Pair %s: %s' % (n, name), -100 + 10 * int(n) + seen[n]
    for k, r in enumerate(rows):
        title, order = place(r, k)
        sid = 'sbml-' + re.sub(r'[^a-z0-9]+', '-', os.path.splitext(r['file'])[0].lower()).strip('-')
        build.db.current = sid
        f = os.path.join(base, r['file'])
        if r['file'].endswith('.sbgn') or r['packages'] == 'celldesigner':   # a file to compare with, as sources.tsv says
            got = compare(build, f, sid + '-' + r['file'].rsplit('.', 1)[1], 'From %s (%s), %s. Unchanged, beside its SBML to compare.' % (r['source'], r['url'], r['licence']), title, order)
            out += [got] if got else []
            continue
        mine = os.path.join(build.ROOT, 'maps', 'sbml', r['file'])   # its edited copy, where the editor saved one
        edited = os.path.exists(mine)
        body = 'From %s (%s), %s. %s' % (r['source'], r['url'], r['licence'], 'Edited in the viewer; the original is in test-maps/.' if edited else 'Unchanged, drawn from its own layout.')
        src = mine if edited else os.path.join(base, r['file'])
        d, nodes = build.converted(src, sid, body, keep=True, reader='sbml')
        if not d and edited:   # an edited copy that cannot be drawn: the file itself, so the map stays
            print('warning: %s not drawn, the file in test-maps/ shown instead' % os.path.relpath(mine, build.ROOT))
            edited, src = False, os.path.join(base, r['file'])
            body = body.replace('Edited in the viewer; the original is in test-maps/.', 'Unchanged, drawn from its own layout.')
            d, nodes = build.converted(src, sid, body, keep=True, reader='sbml')
        if not d:
            continue
        if edited:
            shutil.copy(mine, os.path.join(build.ROOT, 'downloads', sid + os.path.splitext(r['file'])[1]))
            d['file'] = '/downloads/' + sid + os.path.splitext(r['file'])[1]
        else:
            d['file'] = '/test-maps/sbml/' + r['file']
        d['src'] = build.blob_sha(src)   # the kept drawing waits for the build of its save
        d['edit_path'], d['edit_base'] = 'maps/sbml/' + r['file'], '/atlas-data/%s.graphml' % sid
        e = build.entry_of(title, 'SBML test files', order, d, layout_only=True)
        e['downloads'][0]['label'] = 'SBML'
        out.append((sid, e, build.search_entries(sid, nodes), body))
    return out


def compare(build, f, sid, body, name, order):
    # an SBGN-ML or CellDesigner file listed beside an SBML one, drawn as its format is drawn on the site, view only
    if f.endswith('.sbgn'):
        d, nodes = build.converted(f, sid, body)
        if not d:
            return None
        label, legend = 'SBGN-ML', 'sbgn'
    else:
        try:
            nodes = build.celldesigner(f, os.path.join(build.ROOT, 'downloads', sid + '.svg'))
        except Exception as e:
            print('warning: %s not drawn, left out: %s' % (os.path.relpath(f, build.ROOT), e))
            return None
        d = build.drawn(sid, nodes, body.encode())
        label, legend = 'CellDesigner', 'celldesigner'
    d['file'] = '/test-maps/sbml/' + os.path.basename(f)
    e = build.entry_of(name, 'SBML test files', order, d, legend=legend)
    e['downloads'][0]['label'] = label
    return sid, e, build.search_entries(sid, nodes), body
