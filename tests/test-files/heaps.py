#!/usr/bin/env python3
"""Every test of the viewer put in one heap (C1 of the test files' plan, How the tests run): written to tests/heaps.tsv.

  windowless       runs in Node with no browser: reading, drawing, saving, undo, the edit actions on the model
  browser regular  needs a browser (a gesture, live drawing, a menu, the page's own state) and fits the quick check:
                   at most LIMIT seconds on GitHub, chosen for a change by its area (tools/tests-for.sh)
  extended         the rest: longer than LIMIT, a manual run, another browser, an outside server, the corpus

How each test is sorted: by script, from what it is and where it runs today (tests/browser-list.tsv, tests/run-all.sh)
and its time in the last full run on GitHub (seconds.tsv beside this file, from Compare renderers run 50828813073,
21 December 2026, read from its job logs); then by hand, the cases below (HAND), each read whole. Not tests (a runner,
a library) are listed in NOT_TESTS and kept out of the table.
  python3 tests/test-files/heaps.py            write tests/heaps.tsv and print the counts
  python3 tests/test-files/heaps.py --check    exit 1 if a test is in no heap or tests/heaps.tsv is not up to date
"""
import os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
TESTS = os.path.dirname(HERE)
LIMIT = 60   # seconds on GitHub for a browser test in the quick check (strategy: up to 10 minutes in all, about 5 aimed at)

NOT_TESTS = {
    'run-browser-list.js': 'the browser list\'s runner',
    'editor-now.js': 'a library: the editor bundled from its sources for a test',
    'compare.js': 'a library: the comparison with the previous release that cd-compare, layout-compare and yrender-compare use',
    'drag-preview-live.js': 'a wrapper: drag-preview.js on the page\'s own code, for the Other browsers run',
}
# where a test runs outside the two lists (its own job in Compare renderers, the release check)
RUNS = {'test-files/run.js': 'test files job', 'test-files/browser.js': 'test files job', 'routes.js': 'its own job', 'pairs.js': 'its own job', 'loading-order.js': 'its own job', 'browser-list.js': 'release check'}
# what C1 found running the windowless tests no list ran (21 December 2026), said beside their heap
FOUND = {
    'sv-colours.js': 'red when run: 2 wrong (a state variable\'s text not in its glyph\'s colour)',
    'file-form.js': 'red when run: 3 failed (circle-two-places and sample-lloret-fibril-organization not saved again byte for byte; 9 processes of the second not saved level or upright)',
    'combine-archive.js': 'not run: needs python-libcombine',
    'minerva-complexes.js': 'stale: reads test-maps/minerva/aux-units-2026-12-18/probes/aux-cx-unit-mt.cd.xml, no longer in the data repository',
    'minerva-open.js': 'not run: needs minerva_zip.py\'s read outputs (pathwayforge)',
    'minerva-pack.js': 'not run: needs reference packs and a pathwayforge clone',
    'minerva-draw.js': 'green, local only: reads pathwayforge sources/minerva/',
    'minerva-pictures.js': 'green, local only: reads pathwayforge sources/minerva/',
    'cd-sites.js': 'green, local only: reads the working repository\'s notes',
    'circle-graphml.js': 'green, local only: reads notes/check-files/',
    'curved-bends-yed.js': 'green, local only: reads notes/check-files/',
    'curved-bends.js': 'green, local only: reads notes/check-files/ and the converter',
    'graphml-sites.js': 'green, local only: reads the working repository\'s notes',
    'notation-table.js': 'green, local only: reads notes/notation-matrix/',
    'standard-sizes.js': 'green, local only: reads tools/maps/ (about 3.5 min)',
}
# read by hand: the heap and why, where the rules below would sort it otherwise or need saying
HAND = {
    'browser-list.js': ('windowless', 'checks the browser list against the tests\' usage lines; reads files only'),
    'first-layout-look.js': ('extended', 'screenshots for a look, no judgement; run by hand'),
    'routes.js': ('extended', 'every route between ways of working replayed; a job of its own in the full run'),
    'pairs.js': ('extended', 'the table of pairs; a job of its own in the full run'),
    'loading-order.js': ('extended', 'measures a reader waiting 15 s and more: time must pass'),
    'offline-firefox.js': ('extended', 'Firefox; the Other browsers run'),
    'outside-files.js': ('extended', 'the corpus of files other tools wrote'),
    'live-drag.js': ('extended', 'compares a commit with the working tree; run by hand'),
    'member-arcs-live.js': ('extended', 'needs the converter\'s repository; run by hand'),
    'combine-live.js': ('extended', 'needs python-libcombine; run by hand'),
    'minerva-draw-live.js': ('extended', 'a MINERVA project; run by hand'),
    'minerva-pack-live.js': ('extended', 'a MINERVA project; run by hand'),
    'minerva-zip-live.js': ('extended', 'a MINERVA project; run by hand'),
    'circle-random.js': ('extended', 'random tries until its 10 minute limit'),
    'test-files/run.js': ('windowless', 'the test files\' windowless part: every file read and drawn, the group files, the edit actions (--edits)'),
    'test-files/browser.js': ('browser regular', 'the test files\' browser part (group files, small files alone); the quick check\'s card part, trimmed by C5'),
}


def browser_list():
    out = {}
    for l in open(os.path.join(TESTS, 'browser-list.tsv'), encoding='utf8'):
        if l.startswith('#') or l.startswith('test\t') or not l.strip():
            continue
        f = l.rstrip('\n').split('\t')
        out[f[0]] = f[1] if len(f) > 1 else ''
    return out


def run_all():
    out = {}
    for l in open(os.path.join(TESTS, 'run-all.sh'), encoding='utf8'):
        m = re.match(r't (\w) node (?:--\S+ )*tests/([\w./-]+\.js)', l)
        if m:
            out.setdefault(m.group(2), m.group(1))
    return out


def seconds():
    out = {}
    p = os.path.join(HERE, 'seconds.tsv')
    if os.path.exists(p):
        for l in open(p, encoding='utf8'):
            f = l.rstrip('\n').split('\t')
            if len(f) >= 2 and f[0] != 'test' and f[1].isdigit():
                out[f[0]] = int(f[1])
    return out


def what(t):   # the test's own first line, cut: what it checks
    p = os.path.join(TESTS, t)
    for l in open(p, encoding='utf8'):
        if l.startswith('//'):
            s = l[2:].strip()
            return (s[:117] + '...') if len(s) > 120 else s
    return ''


def areas_table():   # area -> its words (areas.tsv)
    out = []
    for l in open(os.path.join(HERE, 'areas.tsv'), encoding='utf8'):
        if l.startswith('#') or l.startswith('area\t') or not l.strip():
            continue
        f = l.rstrip('\n').split('\t')
        out.append((f[0], re.compile(f[2], re.I | re.M)))
    return out


def areas_of(t, A):   # the areas a test belongs to: its file name or its header (the comment that opens it, what it checks) matches the area's words
    p = os.path.join(TESTS, t)
    head = []
    if os.path.exists(p):
        for l in open(p, encoding='utf8'):
            if not l.startswith('//') and not l.startswith('#!'):
                break
            head.append(l[2:])
    name, text = os.path.basename(t), ''.join(head)
    return ','.join(a for a, w in A if w.search(name) or w.search(text))


def table():
    bl, ra, secs, A = browser_list(), run_all(), seconds(), areas_table()
    tests = sorted(set([f for f in os.listdir(TESTS) if f.endswith('.js')] + list(bl) + ['test-files/run.js']))
    rows = []
    for t in tests:
        if t in NOT_TESTS:
            continue
        s = secs.get(t)
        if t in bl:
            runs = 'browser part ' + bl[t] if bl[t] != 'manual' else 'by hand'
        elif t in ra:
            runs = 'run-all part ' + ra[t]
        else:
            runs = 'no list'
        runs = RUNS.get(t, runs)
        if t in HAND:
            heap, why = HAND[t]
        elif t not in bl:
            heap = 'windowless'
            why = 'Node, no browser' + ('; over %d s on every demo map: on the concept files for the quick check (tests/test-files/quick-windowless.sh), the whole demo in the full run' % LIMIT if s and s > LIMIT else '')
        elif bl[t] == 'manual':
            heap, why = 'extended', 'run by hand (browser-list.tsv)'
        elif s is None:
            heap, why = 'browser regular', 'a browser test with no time in the last full run; regular until measured'
        elif s > LIMIT:
            heap, why = 'extended', 'a browser test, %d s on GitHub, over the quick check\'s %d s' % (s, LIMIT)
        else:
            heap, why = 'browser regular', 'drives the page (gestures, menus or its own state), %d s on GitHub' % s
        if t in FOUND:
            why += '; ' + FOUND[t]
        rows.append([t, heap, why, '' if s is None else str(s), runs, areas_of(t, A) if heap == 'browser regular' else '', what(t)])
    return rows


def write(rows):
    head = ('# Every test of the viewer in one heap (tests/test-files/heaps.py writes it; the test files\' notes/test-files-book/plan.md, C1).\n'
            '# heap: windowless, browser regular or extended; seconds: in the last full run on GitHub (tests/test-files/seconds.tsv);\n'
            '# runs: where it runs today (browser part, run-all part, by hand, or no list); areas: a browser regular test\'s areas\n'
            '# (tests/test-files/areas.tsv), for the quick check to run those a change touches.\n'
            'test\theap\twhy\tseconds\truns\tareas\twhat\n')
    return head + ''.join('\t'.join(r) + '\n' for r in rows)


if __name__ == '__main__':
    rows = table()
    text = write(rows)
    dest = os.path.join(TESTS, 'heaps.tsv')
    if '--check' in sys.argv:
        old = open(dest, encoding='utf8').read() if os.path.exists(dest) else ''
        if old != text:
            print('tests/heaps.tsv is not up to date: python3 tests/test-files/heaps.py')
            sys.exit(1)
        print('tests/heaps.tsv: %d tests, each in one heap' % len(rows))
        sys.exit(0)
    open(dest, 'w', encoding='utf8').write(text)
    by = {}
    for r in rows:
        by.setdefault(r[1], []).append(r)
    print('%d tests' % len(rows))
    for h in ('windowless', 'browser regular', 'extended'):
        rs = by.get(h, [])
        tot = sum(int(r[3]) for r in rs if r[3])
        print('  %s: %d (%d s on GitHub where measured)' % (h, len(rs), tot))
    nl = [r[0] for r in rows if r[4] == 'no list']
    print('  run by no list today: %d (%s)' % (len(nl), ', '.join(nl)))
