#!/usr/bin/env python3
# places.tsv as the register of maps: a table in the older form (seven columns, a map row's id its file name) written in
# the register's form, eight columns, a map row's id its map ID and its file name in the column file at the end:
#   kind  id  space  folder  position  name  deleted  file
# Each map row's ID is taken from where the older form kept it, by the build's own names for the maps it makes:
#   - a map with a page, maps/<file>.md (or parked/**/<file>.md, for a map deleted forever): its map-id
#   - an SBGN-ML twin, <name>-sbgn of a GraphML map <name>-graphml: twin-map-id in that map's page
#   - an example of examples/<folder>/sources.tsv, casq-, sbml- or sbml-first- and its file's name: the row's column
#     map-id
# A row whose ID is found nowhere is listed, never matched by a likeness of names; the table is then not written,
# unless --give, which gives each of them a new ID (eight characters of Crockford's base32, a letter first, free among
# every ID the data holds) and lists them apart. Refused, and listed, before anything is written: one file with two
# IDs (two homes that differ), one ID on two rows (maps and folders share one space of IDs), an ID not of the form, a
# folder ID not of the form (given a new one with --give, in its row and the folder column of every row in it, listed).
# Every other cell is kept as written. A table already in the register's form is left as it is.
#   python3 .github/map-ids/register.py <data clone> [--dry] [--give]
# --dry: says what it would write, writes nothing.
# The table is read, given IDs and written through places.js beside this file (node places.js read, newid, apply,
# write), the module the viewer's editor and the site's build use, so every channel shares one reader, one ID maker,
# one list of IDs not to give and one writer; give.py and new_map.py read the table and give IDs through table(),
# newids() and apply() here.
import csv, glob, json, os, re, subprocess, sys

OLD = ['kind', 'id', 'space', 'folder', 'position', 'name', 'deleted']
NEW = OLD + ['file']
FORM = re.compile(r'^[0-9a-hjkmnp-tv-z]{6,}$')   # six or more read (places.js, build.py ID_FORM); eight given, a letter first
EXAMPLES = (('casq', 'casq-'), ('sbml', 'sbml-'), ('sbml-no-layout', 'sbml-first-'))   # sbml_group.py: folder, prefix
PLACES = os.path.join(os.path.dirname(os.path.realpath(__file__)), 'places.js')   # beside this file, in the kit and in its copies


def node(args, given=None):
    # node places.js with args, given on stdin (a text as it is, anything else as JSON): (exit code, stdout, stderr)
    if not os.path.exists(PLACES):
        sys.exit('%s: missing; copy places.js beside this script (the viewer\'s data-repo/.github/map-ids/ has it)' % PLACES)
    try:
        r = subprocess.run(['node', PLACES] + list(args), input='' if given is None else given if isinstance(given, str) else json.dumps(given), capture_output=True, text=True, encoding='utf-8')
    except FileNotFoundError:
        sys.exit('node not found: these scripts read and write places.tsv through places.js, which runs on Node')
    return r.returncode, r.stdout, r.stderr


def num(p):   # a position as places.js writes it (six decimals at most, no trailing zeros)
    s = ('%.6f' % round(float(p), 6)).rstrip('0').rstrip('.')
    return '0' if s in ('-0', '') else s


def cells(form, r):   # a row as places.js read gives it, as the file's cells
    c = [r['kind'], r.get('mapId', '') if form == 'new' and r['kind'] == 'map' else r['id'], r['space'], r.get('folder') or '',
         num(r['position']), r.get('name') or '', r.get('deleted') or '']
    return c + [r['id'] if r['kind'] == 'map' else ''] if form == 'new' else c


def read(data):
    # places.tsv of a data clone through places.js: (form 'old', 'new' or None when there is none, the parsed table: rows,
    # problems, unread, ...). A line places.js cannot read stops the caller: what it cannot read it must not write back
    p = os.path.join(data, 'places.tsv')
    if not os.path.exists(p):
        return None, None
    code, out, err = node(['read', p])
    if code:
        sys.exit('places.tsv not read: ' + err.strip())
    t = json.loads(out)
    if t['unread']:
        sys.exit('places.tsv: ' + '; '.join(t['unread']) + '; nothing read')
    return ('new' if t['form'] == 'id' else 'old'), t


def rows_of_text(text):
    # a places.tsv's text (another commit's) read by places.js: its rows as cells in the register's form, or None for
    # the older form, a table not read whole or no text
    if text is None:
        return None
    code, out, err = node(['read', '-'], text)
    t = json.loads(out) if code == 0 else None
    if not t or t['form'] != 'id' or t['unread']:
        return None
    return [cells('new', r) for r in t['rows']]


def table(data):
    # places.tsv of a data clone: (form 'old', 'new' or None when there is none, its rows as lists of cells, as the file
    # has them)
    form, t = read(data)
    return (None, []) if form is None else (form, [cells(form, r) for r in t['rows']])


def newids(data, taken=(), n=1):
    # n new IDs (places.js newid), none of the table's rows, map-ids/moved.tsv's two columns and taken
    code, out, err = node(['newid', os.path.join(data, 'places.tsv'), str(n)], sorted(taken))
    if code:
        sys.exit('no new ID: ' + err.strip())
    return out.split()


def apply(data, acts, taken=(), dry=False):
    # the actions (as the editor's Places.apply: put, name, mark, id, drop) made on places.tsv by places.js and the table
    # written back, only when they leave no problem it had not; '@name' values one new ID each, a new map's row and an id
    # action without one given a new ID. (the result {given, form, rows}, None) or (None, the refusal in words)
    code, out, err = node(['apply', os.path.join(data, 'places.tsv')] + (['--dry'] if dry else []), {'acts': acts, 'taken': sorted(taken)})
    return (json.loads(out), None) if code == 0 else (None, err.strip())


def file_of(form, r):   # a map row's file name (the key the build and the list give it), in either form
    return r[7] if form == 'new' else r[1]


def row_ids(data):
    # in the new form, every map's ID by its file name ({file: ID}, rows deleted forever left out): the one home of a
    # map's ID in the register's form, its page, twin field and sources.tsv cell holding none. {} in the
    # old form or with no table
    form, rows = table(data)
    if form != 'new':
        return {}
    return {r[7]: r[1] for r in rows if r[0] == 'map' and r[6] != 'forever' and FORM.match(r[1])}


def front(text):
    text = text.replace('\r\n', '\n')
    if not text.startswith('---\n') or text.count('---\n') < 2:
        return {}
    return {k.strip(): v.strip().strip('"') for k, _, v in (l.partition(':') for l in text.split('---\n', 2)[1].splitlines() if ':' in l)}


def slug(name):
    return re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')


def homes(data):
    # (the older form's homes of the IDs; a data clone in the register's form holds none of them, its rows being the
    # IDs: row_ids)
    # every map ID the data holds outside places.tsv, by the file name the build gives its map: ({file: (ID, where)},
    # [clashes: a file with two IDs, an ID of two files, said in words]). A page of maps/ wins over a parked one of the
    # same name (parked: a map deleted forever, its page kept aside)
    got, clash, by_id = {}, [], {}

    def put(f, i, where):
        if not FORM.match(i or ''):
            if i:
                clash.append('%s: %s is not an ID (%s)' % (f, i, where))
            return
        if f in got and got[f][0] != i:
            clash.append('%s: two IDs, %s (%s) and %s (%s)' % (f, got[f][0], got[f][1], i, where))
            return
        if i in by_id and by_id[i] != f:
            clash.append('%s: ID of two maps, %s (%s) and %s (%s)' % (i, by_id[i], got[by_id[i]][1], f, where))
            return
        got[f], by_id[i] = (i, where), f

    pages = sorted(glob.glob(os.path.join(data, 'maps', '*.md')))
    parked = sorted(glob.glob(os.path.join(data, 'parked', '**', '*.md'), recursive=True))
    for p in pages + parked:
        b, rel = os.path.basename(p)[:-3], os.path.relpath(p, data)
        if p in parked and b in got:
            continue
        m = front(open(p, encoding='utf-8', errors='replace').read())
        if m.get('map-id'):
            put(b, m['map-id'], rel + ' map-id')
        if m.get('twin-map-id') and p in pages:
            put(re.sub(r'-graphml$', '', b) + '-sbgn', m['twin-map-id'], rel + ' twin-map-id')
    for folder, prefix in EXAMPLES:
        t = os.path.join(data, 'examples', folder, 'sources.tsv')
        if not os.path.exists(t):
            continue
        for r in csv.DictReader(open(t, encoding='utf-8'), delimiter='\t'):
            if r.get('map-id'):
                put(prefix + slug(os.path.splitext(r['file'])[0]), r['map-id'], 'examples/%s/sources.tsv %s' % (folder, r['file']))
    return got, clash


def all_ids(data, form, rows):   # every ID the data holds anywhere, for a new one to be free of
    got, _ = homes(data)
    out = {i for i, _ in got.values()}
    for p in glob.glob(os.path.join(data, '**', '*.md'), recursive=True):
        m = front(open(p, encoding='utf-8', errors='replace').read())
        out |= {m[k] for k in ('map-id', 'twin-map-id') if FORM.match(m.get(k) or '')}
    out |= {r[1] for r in rows if (r[0] == 'folder' or form == 'new') and FORM.match(r[1])}
    out |= set(moved_ids(data))   # an ID a map or folder had before stays out of use
    return out


def moved_ids(data):   # map-ids/moved.tsv: {old: new}, the IDs maps and folders had before (build.py moved)
    p = os.path.join(data, 'map-ids', 'moved.tsv')
    if not os.path.exists(p):
        return {}
    return {c[0]: c[1] for c in (l.split('\t') for l in open(p, encoding='utf-8').read().splitlines()[1:]) if len(c) >= 2}


def twice(form, rows):
    # one ID on two rows, or one map's file on two rows (a map is in one tab only), said in words
    out, ids, files = [], {}, {}
    for r in rows:
        k = r[0] + ' ' + (file_of(form, r) or r[1] if r[0] == 'map' else r[1])
        if r[0] == 'map' and form == 'old':
            pass   # the old form's map id is its file, checked below
        elif r[1] in ids:
            out.append('ID %s on two rows (%s, %s in %s and %s)' % (r[1], ids[r[1]][0], k, ids[r[1]][1], r[2]))
        else:
            ids[r[1]] = (k, r[2])
        if r[0] == 'map':
            f = file_of(form, r)
            if f in files:
                out.append('map %s on two rows (%s and %s)' % (f, files[f], r[2]))
            files[f] = r[2]
    return out


def convert(data, give=False):
    # (rows in the new form or None, report lines, ok): the table's rows with their IDs, or what stops it
    form, rows = table(data)
    if form is None:
        return None, ['no places.tsv'], False
    if form == 'new':
        return rows, ['places.tsv is in the new form already: nothing to do'], True
    got, clash = homes(data)
    report, missing = [], []
    stop = twice(form, rows)
    bad = [r for r in rows if r[0] == 'folder' and not FORM.match(r[1])]   # a folder ID not of the form (written by hand)
    taken = all_ids(data, form, rows)
    pool = []

    def new_id(taken):   # from places.js newid, a batch at a time
        if not pool:
            pool.extend(newids(data, taken, 32))
        i = pool.pop(0)
        taken.add(i)
        return i
    renamed = {}
    for r in bad:
        if give:
            renamed[r[1]] = new_id(taken)
        else:
            stop.append('folder %s (%s): not an ID of the form (--give gives it a new one)' % (r[1], r[5]))
    if renamed:   # the folder's row and the folder column of every row in it
        rows = [[x[0], renamed.get(x[1], x[1]) if x[0] == 'folder' else x[1], x[2], renamed.get(x[3], x[3])] + x[4:] for x in rows]
        report.append('%d folder ID(s) not of the form, given a new one: %s' % (len(renamed), ', '.join(
            '%s -> %s (%d rows in it)' % (o, n, sum(1 for x in rows if x[3] == n)) for o, n in sorted(renamed.items()))))
    for r in rows:
        if r[0] == 'map' and r[1] not in got:
            missing.append(r)
    out = []
    given = []
    for r in rows:
        if r[0] == 'folder':
            out.append(r + [''])
            continue
        if r[1] in got:
            out.append([r[0], got[r[1]][0]] + r[2:] + [r[1]])
        elif give:
            i = new_id(taken)
            given.append('%s (%s%s): %s given' % (r[1], r[2], ', deleted ' + r[6] if r[6] else '', i))
            out.append([r[0], i] + r[2:] + [r[1]])
        else:
            out.append(None)
    report += ['problem: ' + c for c in clash] + ['problem: ' + s for s in stop]
    if missing and not give:
        report.append('%d map row(s) whose ID is found nowhere (--give gives each a new one):' % len(missing))
        report += ['  %s (%s%s)' % (r[1], r[2], ', deleted ' + r[6] if r[6] else '') for r in missing]
    if given:
        report.append('%d map row(s) given a new ID, found nowhere before:' % len(given))
        report += ['  ' + g for g in given]
    ok = not clash and not stop and (give or not missing)
    if ok:
        stop2 = twice('new', out)   # the result: one row per ID, one row per file
        report += ['problem in the result: ' + s for s in stop2]
        ok = not stop2
    if ok:   # every row kept: the old table comes back from the new one, cell by cell
        back = [[r[0], r[7] if r[0] == 'map' else r[1]] + r[2:7] for r in out]
        if back != rows:   # rows with the folder IDs given above
            report.append('problem: the old table does not come back from the new one')
            ok = False
    n = sum(1 for r in rows if r[0] == 'map')
    report.append('%d rows (%d folders, %d maps): %d map IDs found, %d given, %d not found' % (
        len(rows), len(rows) - n, n, n - len(missing), len(given), 0 if give else len(missing)))
    return (out if ok else None), report, ok


def text_of(rows):   # the rows (cells in the register's form) as places.js writes them
    code, out, err = node(['write'], [dict(zip(['kind', 'mapId' if r[0] == 'map' else 'id', 'space', 'folder', 'position', 'name', 'deleted'], r[:7]),
                                           position=float(r[4]), id=r[7] if r[0] == 'map' else r[1], file='') for r in rows])
    if code:
        sys.exit('places.tsv not written: ' + err.strip())
    return out


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    if len(args) != 1:
        sys.exit('python3 %s <data clone> [--dry] [--give]' % sys.argv[0])
    data = os.path.abspath(args[0])
    rows, report, ok = convert(data, '--give' in sys.argv)
    print('\n'.join(report))
    if not ok:
        sys.exit('places.tsv not written')
    form, _ = table(data)
    if form == 'new':
        return
    if '--dry' in sys.argv:
        print('dry: places.tsv not written')
        return
    open(os.path.join(data, 'places.tsv'), 'w', encoding='utf-8', newline='').write(text_of(rows))
    print('places.tsv written in the new form')


if __name__ == '__main__':
    main()
