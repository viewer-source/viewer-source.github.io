#!/usr/bin/env python3
# Gives a map ID to every map of a data repository that has none, and a row in places.tsv to every map shown that has
# no row. An ID is eight characters of Crockford's base32, small letters, a letter first, free among every ID the data
# repository holds (maps and folders share one space of IDs, and the old IDs of map-ids/moved.tsv stay out of use). It
# only adds: a row that exists keeps every cell, its ID above all.
#   python3 .github/map-ids/give.py <data clone> [--dry] [--new-maps] [--github [--skip=a,b]]
# --new-maps (what the workflow .github/workflows/ids.yml runs): every map file in maps/ with no row gets one, with a
# new ID, at the end of the GitHub folder New maps (made once, at the GitHub tab's top level, with its own folder ID),
# its name its page's title. A data repository with no places.tsv yet gets one, in the register's form.
# --dry: says what it would give, writes nothing.
# In the register's form (places.tsv in eight columns, register.py) the row is the one home of a map's ID: a map row
# with no ID gets one in its cell, and the groups the site's build makes from examples/*/sources.tsv get their rows too.
# A table in the older form (seven columns) keeps its IDs in the map pages (maps/<file>.md, map-id) and in the examples'
# sources.tsv (the column map-id); there give.py writes those, line by line, the rest of each file byte for byte, and
# --new-maps gives nothing: register.py <data clone> --give writes the table in the register's form first.
# --github: every map kept in GitHub (maps/<file>.md beside its file, not deleted forever) is given its ID now, not when
# it is first shown; --skip=<file>,<file> leaves out maps that may be open in an editor, for a later run.
# Two guards: a map file in maps/ under the name of a map deleted forever is refused, naming it, nothing written (that
# name is never given again, so old links to the map deleted forever never open a new one; rename the file); and a map
# that gets a row, or a row that gets an ID, first gets back the ID its row held in places.tsv's history (git log -S on
# its file's name, the newest row found), where that ID is neither live nor in map-ids/moved.tsv: a row lost in a merge
# keeps its links.
import csv, glob, os, re, subprocess, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import register   # noqa: E402  table(), file_of(): the two forms of places.tsv

HERE = os.path.dirname(os.path.abspath(__file__))
VIEWER = os.path.join(HERE, '..', '..', 'viewer')   # run from a viewer's own tools: its tests/public-maps.txt, the maps
# its demo shows without Publish; absent beside a data repository's copy, so nothing is read from it there
FORM = re.compile(r'^[0-9a-hjkmnp-tv-z]{6,}$')   # six or more read; eight given, a letter first
EXAMPLES = ('sbml', 'sbml-no-layout', 'casq')
ENDINGS = ('.sbml', '.sbgn', '.xml', '.graphml')
NEW_MAPS = 'New maps'   # --new-maps: the GitHub folder the Action puts a map with no row in


def front(text):
    text = text.replace('\r\n', '\n')
    if not text.startswith('---\n') or text.count('---\n') < 2:
        return None
    head = text.split('---\n', 2)[1]
    return {k.strip(): v.strip().strip('"') for k, _, v in (l.partition(':') for l in head.splitlines() if ':' in l)}


def add_lines(text, lines):
    # the lines put last in the front matter, the rest of the page byte for byte (its own line ends kept); None where
    # the page has no front matter to put them in
    nl = '\r\n' if text.startswith('---\r\n') else '\n'
    m = re.match(r'---\r?\n.*?\r?\n(?=---(\r?\n|$))', text, re.S)
    if not m:
        return None
    return text[:m.end()] + ''.join('%s: "%s"%s' % (k, v, nl) for k, v in lines) + text[m.end():]


def add_column(text, ids):
    # a sources.tsv with the column map-id filled from ids (one per row, in order), every other cell as written
    nl = '\r\n' if '\r\n' in text else '\n'
    rows = text.split(nl)
    while rows and rows[-1] == '':
        rows.pop()
    head = rows[0].split('\t')
    k = head.index('map-id') if 'map-id' in head else None
    out = [rows[0] if k is not None else rows[0] + '\tmap-id']
    for r, v in zip(rows[1:], ids):
        cells = r.split('\t')
        if k is None:
            cells += [''] * (len(head) - len(cells)) + [v]
        else:
            cells += [''] * (k + 1 - len(cells))
            cells[k] = v
        out.append('\t'.join(cells))
    return nl.join(out) + nl


def back_id(data, file, taken):
    # the ID a file's row held before, from places.tsv's history (git log -S on the file's name: a row
    # lost in a merge gets its own ID back, never a new one silently): (ID, commit) from the newest commit
    # that had such a row, None when there is no history, no such row, or its ID is live or in moved.tsv today (taken)
    if not file or subprocess.run(['git', '-C', data, 'rev-parse', '--show-prefix'], capture_output=True, text=True).stdout.strip() != '':
        return None
    log = subprocess.run(['git', '-C', data, 'log', '--format=%H', '-S' + file, '--', 'places.tsv'], capture_output=True, text=True)
    if log.returncode:
        return None
    for c in log.stdout.split():
        for rev in (c, c + '^'):
            t = subprocess.run(['git', '-C', data, 'show', rev + ':places.tsv'], capture_output=True)
            if t.returncode:
                continue
            lines = t.stdout.decode('utf-8', 'replace').replace('\r\n', '\n').split('\n')
            if lines[0].split('\t') != register.NEW:
                continue
            had = [x[1] for x in (l.split('\t') for l in lines[1:]) if len(x) >= 8 and x[0] == 'map' and x[7] == file and FORM.match(x[1])]
            if had:
                return None if had[0] in taken else (had[0], rev)
    return None


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    if len(args) != 1:
        sys.exit('python3 %s <data clone> [--dry] [--new-maps] [--github [--skip=a,b]]' % sys.argv[0])
    data, dry = os.path.abspath(args[0]), '--dry' in sys.argv
    taken = set()
    pages = {}
    gh = '--github' in sys.argv
    skip = set(sum([a.split('=', 1)[1].split(',') for a in sys.argv if a.startswith('--skip=')], []))
    forever = set()
    row_id = {}   # in the register's form: a map's file -> the ID its row holds
    form, prow = register.table(data)
    for r in prow:
        if (r[0] == 'folder' or form == 'new') and FORM.match(r[1]):
            taken.add(r[1])
        if r[0] == 'map' and r[6] == 'forever':
            forever.add(register.file_of(form, r))
        if r[0] == 'map' and form == 'new':
            row_id[r[7]] = r[1]
    for p in glob.glob(os.path.join(data, '**', '*.md'), recursive=True):   # every page anywhere (parked/ too), so no ID is given twice
        meta = front(open(p, encoding='utf-8').read()) or {}
        if os.path.dirname(p) == os.path.join(data, 'maps'):
            pages[os.path.basename(p)[:-3]] = meta
        taken |= {meta[k] for k in ('map-id', 'twin-map-id') if FORM.match(meta.get(k) or '')}
    tables = {}
    for t in glob.glob(os.path.join(data, 'examples', '*', 'sources.tsv')) + glob.glob(os.path.join(data, 'test-maps', '*', 'sources.tsv')):
        rows = list(csv.DictReader(open(t, encoding='utf-8'), delimiter='\t'))
        tables[t] = rows
        taken |= {r['map-id'] for r in rows if FORM.match(r.get('map-id') or '')}   # csv only to read; written back as text (add_column)

    taken |= set(register.moved_ids(data)) | set(register.moved_ids(data).values())   # the IDs maps and folders had before (map-ids/moved.tsv) stay out of use

    def new(key=None):   # key: the map's file, as places.tsv names it; its row's ID where it has one
        if key in row_id:
            return row_id[key]
        return register.new_id(taken)   # the one ID maker (register.new_id)

    given = []
    if form == 'old' and '--new-maps' in sys.argv:
        print('places.tsv is in the older form (seven columns): nothing given. Write it in the register\'s form once with '
              'python3 .github/map-ids/register.py <data clone> --give, then push.')
        return
    if form == 'new' or (form is None and '--new-maps' in sys.argv):   # no places.tsv yet: one is started in the register's form
        return rows_only(data, prow, taken, new, dry, gh, skip, forever, pages, tables)
    if gh:
        for mid in sorted(pages):
            meta = pages[mid]
            if mid in skip or mid in forever or FORM.match(meta.get('map-id', '')):
                continue
            if not any(os.path.exists(os.path.join(data, 'maps', mid + e)) for e in ENDINGS):
                continue
            p = os.path.join(data, 'maps', mid + '.md')
            v = new(mid)
            text = add_lines(open(p, encoding='utf-8', newline='').read(), [('map-id', v)])
            if text is None:
                print('note: %s: its page has no front matter, no ID given' % mid)
                if v not in row_id.values():
                    taken.discard(v)
                continue
            if not dry:
                open(p, 'w', encoding='utf-8', newline='').write(text)
            given.append('%s map-id %s' % (mid, v))
        print('\n'.join(given) or 'every map in GitHub already has an ID')
        print('%d ID(s) %s; left out: %s' % (len(given), 'would be given' if dry else 'given', ', '.join(sorted(skip)) or 'none'))
        return
    pm = os.path.join(VIEWER, 'tests', 'public-maps.txt')
    listed = [l.split('#')[0].strip() for l in open(pm, encoding='utf-8')] if os.path.exists(pm) else []
    for mid in [l for l in listed if l]:
        meta = pages.get(mid)
        if meta is None:
            print('note: %s is listed but has no page in maps/' % mid)
            continue
        ext = next((e for e in ENDINGS if os.path.exists(os.path.join(data, 'maps', mid + e))), '')
        add = []
        if not FORM.match(meta.get('map-id', '')):
            add.append(('map-id', new(mid)))
        if ext == '.graphml' and (meta.get('group') == 'GraphML' or meta.get('twin') == 'true') and not FORM.match(meta.get('twin-map-id', '')):
            add.append(('twin-map-id', new(re.sub(r'-graphml$', '', mid) + '-sbgn')))
        if add:
            p = os.path.join(data, 'maps', mid + '.md')
            text = add_lines(open(p, encoding='utf-8', newline='').read(), add)
            if text is None:
                print('note: %s: its page has no front matter, no ID given' % mid)
                for _, v in add:
                    if v not in row_id.values():
                        taken.discard(v)
                continue
            if not dry:
                open(p, 'w', encoding='utf-8', newline='').write(text)
            given += ['%s %s %s' % (mid, k, v) for k, v in add]
    prefix = dict(register.EXAMPLES)
    for folder in EXAMPLES:
        t = os.path.join(data, 'examples', folder, 'sources.tsv')
        if t not in tables:
            continue
        rows, gave = tables[t], False
        for r in rows:
            if not FORM.match(r.get('map-id') or ''):
                r['map-id'] = new(prefix[folder] + register.slug(os.path.splitext(r['file'])[0]))
                given.append('examples/%s/%s map-id %s' % (folder, r['file'], r['map-id']))
                gave = True
        if gave and not dry:
            text = add_column(open(t, encoding='utf-8', newline='').read(), [r['map-id'] for r in rows])
            open(t, 'w', encoding='utf-8', newline='').write(text)
    print('\n'.join(given) or 'every map shown already has an ID')
    print('%d ID(s) %s' % (len(given), 'would be given' if dry else 'given'))


def rows_only(data, prow, taken, new, dry, gh, skip, forever, pages, tables):
    # the register's form: a map row with no ID gets one in its cell, every other byte of places.tsv kept; the maps shown
    # with no row are listed
    p = os.path.join(data, 'places.tsv')
    text = open(p, encoding='utf-8', newline='').read() if os.path.exists(p) else '\t'.join(register.NEW) + '\n'
    nl = '\r\n' if '\r\n' in text else '\n'
    lines = text.split(nl)
    given, files = [], set()
    for k in range(1, len(lines)):
        c = lines[k].split('\t')
        if len(c) < 8 or c[0] != 'map':
            continue
        files.add(c[7])
        if c[6] == 'forever' or FORM.match(c[1]):
            continue
        b = back_id(data, c[7], taken)
        if b:
            taken.add(b[0])
        c[1] = b[0] if b else new()
        lines[k] = '\t'.join(c)
        given.append('%s map-id %s (its row%s)' % (c[7], c[1], ', given back: the ID its row held at %s' % b[1][:12] if b else ''))
    has_file = lambda m: any(os.path.exists(os.path.join(data, 'maps', m + e)) for e in ENDINGS)
    wanted = []   # (file, space, where to look for its folder, its name): every map shown that has no row
    nm = '--new-maps' in sys.argv
    pm = os.path.join(VIEWER, 'tests', 'public-maps.txt')
    for m in [l.split('#')[0].strip() for l in open(pm, encoding='utf-8')] if os.path.exists(pm) and not nm else []:
        if m and has_file(m):   # a line whose map is gone (renamed or deleted) shows nothing
            wanted.append((m, 'website', ('group', (pages.get(m) or {}).get('group', '')), (pages.get(m) or {}).get('title') or m))
    if nm:   # every map file in maps/, page or not, into New maps
        stems = sorted({f.rsplit('.', 1)[0] for f in os.listdir(os.path.join(data, 'maps')) if f.endswith(ENDINGS) and os.path.isfile(os.path.join(data, 'maps', f))}) if os.path.isdir(os.path.join(data, 'maps')) else []
        wanted += [(m, 'github', ('new', ''), (pages.get(m) or {}).get('title') or m) for m in stems if m not in skip]
    elif gh:
        wanted += [(m, 'github', ('group', pages[m].get('group', '')), pages[m].get('title') or m) for m in sorted(pages) if m not in skip and has_file(m)]
    prefix = dict(register.EXAMPLES)
    for folder in EXAMPLES:
        t = os.path.join(data, 'examples', folder, 'sources.tsv')
        wanted += [(prefix[folder] + register.slug(os.path.splitext(r['file'])[0]), 'website', ('prefix', prefix[folder]), r.get('title') or r['file']) for r in tables.get(t, [])]
    t = os.path.join(data, 'examples', 'sbml-no-layout', 'sources.tsv')
    for n in range(5):   # the groups the build makes, First layout, stage 0 to 4 (the build's sbml_group.py no_layout)
        wanted += [('sbml-stage%d-' % n + re.sub(r'[^a-z0-9]+', '-', os.path.splitext(r['file'])[0].lower()).strip('-'), 'website', ('group', 'First layout, stage %d' % n), r.get('title') or r['file']) for r in tables.get(t, [])]
    live = {l.split('\t')[7] for l in lines[1:] if len(l.split('\t')) >= 8 and l.split('\t')[0] == 'map' and l.split('\t')[6] != 'forever'}
    reused = sorted({w[0] for w in wanted if w[0] in forever and w[0] not in live and has_file(w[0])})
    if reused:   # a map file in maps/ under the name of a map deleted forever: a new map, never given the old one's row
        # or ID; nothing written
        sys.exit('Refused: a file name a map deleted forever holds is never given again (its row keeps that map\'s ID, '
                 'for its old links). Rename the file and push again:\n' + '\n'.join(
                     '  maps/%s (deleted forever: %s)' % (m, ', '.join(l.split('\t')[1] for l in lines[1:] if len(l.split('\t')) >= 8 and l.split('\t')[0] == 'map' and l.split('\t')[7] == m)) for m in reused))
    if given and not dry:
        open(p, 'w', encoding='utf-8', newline='').write(nl.join(lines))
    rowless = [w for w in wanted if w[0] not in files and w[0] not in forever]
    made = []
    if rowless:   # each gets its row, with its ID, at the end of the folder the build would show it in (build.py place_all,
        # a map with no row: its group's folder, its end); every map shown has its ID from the moment it is shown
        rows = [l.split('\t') for l in lines[1:] if l]
        path = {}   # (space, folder ID) -> its path
        def path_of(sp, fid, seen=()):
            r = next((r for r in rows if r[0] == 'folder' and r[1] == fid and r[2] == sp), None)
            if not r or fid in seen:
                return ''
            up = path_of(sp, r[3], seen + (fid,)) if r[3] else ''
            return (up + '/' if up else '') + r[5]
        for r in rows:
            if r[0] == 'folder' and len(r) >= 8 and r[6] != 'forever':
                path[(r[2], r[1])] = path_of(r[2], r[1])
        for file, sp, (how, key), name in rowless:
            if file in files:
                continue
            fid = ''
            if how == 'group' and key:
                fid = next((f for (s2, f), pth in path.items() if s2 == sp and pth == key), '') or next((f for (s2, f), pth in path.items() if s2 == sp and pth.split('/')[-1] == key.split('/')[-1]), '')
            elif how == 'new':
                fid = next((r[1] for r in rows if r[0] == 'folder' and r[2] == 'github' and not r[3] and r[5] == NEW_MAPS and r[6] != 'forever'), '')
                if not fid:   # the folder New maps, made once, at the GitHub tab's top level's end
                    at = max([int(r[4] or 0) for r in rows if len(r) >= 8 and r[2] == 'github' and not r[3] and r[4].isdigit()] or [0]) + 1
                    fid = new()
                    rows.append(['folder', fid, 'github', '', str(at), NEW_MAPS, '', ''])
                    path[('github', fid)] = NEW_MAPS
                    made.append('folder %s %s (made, at the GitHub tab\'s top level)' % (NEW_MAPS, fid))
            elif how == 'prefix':
                fid = next((r[3] for r in rows if r[0] == 'map' and len(r) >= 8 and r[2] == sp and r[7].startswith(key) and r[6] != 'forever'), '')
            at = max([int(r[4] or 0) for r in rows if len(r) >= 8 and r[2] == sp and r[3] == fid and r[4].isdigit()] or [0]) + 1
            b = back_id(data, file, taken)
            if b:
                taken.add(b[0])
            r = ['map', b[0] if b else new(), sp, fid, str(at), name.replace('\t', ' '), '', file]
            rows.append(r)
            files.add(file)
            made.append('%s map-id %s (a new row in %s%s%s)' % (file, r[1], sp, ', ' + path.get((sp, fid), '') if fid else ', at the top',
                                                             ', given back: the ID its row held at %s' % b[1][:12] if b else ''))
        if not dry:
            open(p, 'w', encoding='utf-8', newline='').write(nl.join([lines[0]] + ['\t'.join(r) for r in rows]) + nl)
    print('\n'.join(given + made) or 'every map row already has an ID, every map shown a row')
    print('%d ID(s) %s, in rows' % (len(given) + len(made), 'would be given' if dry else 'given'))


if __name__ == '__main__':
    main()
