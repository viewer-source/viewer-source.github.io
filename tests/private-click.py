# The private maps' click data made by the build (build.py private; the book's Own sites, piece 4), on a copy of this
# folder made a site without publish: all, with three maps of the live demo in maps/ (GraphML, CellDesigner, SBGN-ML):
#   1. each file gets atlas-data/<id>.<its git blob sha>.json, equal to the live site's click data of the same file;
#   2. a second run draws nothing, keeps every file;
#   3. a changed map is drawn alone, its old file removed;
#   4. a map that cannot be drawn gets empty click data (the page stops waiting for it);
#   5. a change to the drawing code (the stamp) draws every map again;
#   6. with publish: all nothing is made;
#   7. the output says only counts, no map's name.
#   python3 tests/private-click.py [base address]
import glob, hashlib, json, os, re, shutil, subprocess, sys, tempfile, urllib.request

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
base = (sys.argv[1] if len(sys.argv) > 1 else 'https://viewer-source.github.io/').rstrip('/')
bad = 0


def ok(what, v, more=''):
    global bad
    bad += not v
    print(('ok    ' if v else 'WRONG ') + what + ('' if v or not more else '  ' + str(more)))


def get(path):
    return urllib.request.urlopen(base + path, timeout=60).read()


def sha(b):
    return hashlib.sha1(b'blob %d\0' % len(b) + b).hexdigest()


tmp = tempfile.mkdtemp()
site, out = os.path.join(tmp, 'site'), os.path.join(tmp, 'click')
shutil.copytree(HERE, site, ignore=shutil.ignore_patterns('_site', '.git', 'downloads', 'atlas-data', '_maps', 'maps', 'cache'))
conf = os.path.join(site, '_config.yml')
open(conf, 'w').write(re.sub(r'(?m)^publish:.*\n', '', open(conf).read()))
os.makedirs(os.path.join(site, 'maps'))
MAPS = {'priv-one.graphml': 'test-acly-graphml', 'priv-two.xml': 'test-aspirin-celldesigner', 'priv-three.sbgn': 'test-colour-glycolysis-sbgn'}
files = {}
for f, live in MAPS.items():
    files[f] = get('/downloads/%s%s' % (live, os.path.splitext(f)[1]))
    open(os.path.join(site, 'maps', f), 'wb').write(files[f])


def run(*more):
    r = subprocess.run([sys.executable, 'build.py', '--private', out] + list(more), cwd=site, capture_output=True, text=True,
                       env=dict(os.environ, VIEWER_CACHE=os.path.join(out, 'cache')))
    return r.stdout.strip()


def made():
    return sorted(os.path.basename(p) for p in glob.glob(os.path.join(out, 'atlas-data', '*.json')))


try:
    said = run()
    want = sorted('%s.%s.json' % (os.path.splitext(f)[0], sha(b)) for f, b in files.items())
    ok('1. one file per map, named by its blob sha', made() == want, made())
    for f, live in MAPS.items():
        mine = json.load(open(os.path.join(out, 'atlas-data', '%s.%s.json' % (os.path.splitext(f)[0], sha(files[f])))))
        ok('1. %s equal to the live click data of the same file' % os.path.splitext(f)[1], mine == json.loads(get('/atlas-data/%s.json' % live)))
    ok('7. only counts said', said == 'private maps: 3 files, click data made for 3, 0 not drawn, 0 removed', said)
    said = run()
    ok('2. a second run draws nothing', said.endswith('made for 0, 0 not drawn, 0 removed') and made() == want, said)
    p1 = os.path.join(site, 'maps', 'priv-one.graphml')
    changed = files['priv-one.graphml'].replace(b'citrate', b'citrate ', 1)
    open(p1, 'wb').write(changed)
    said = run()
    ok('3. a changed map drawn alone, its old file removed', said.endswith('made for 1, 0 not drawn, 1 removed') and 'priv-one.%s.json' % sha(changed) in made(), said)
    open(os.path.join(site, 'maps', 'priv-bad.graphml'), 'w').write('<graphml>not closed')
    said = run()
    nb = [n for n in made() if n.startswith('priv-bad.')]
    ok('4. a map not drawn: empty click data', said.endswith('made for 0, 1 not drawn, 0 removed') and nb and json.load(open(os.path.join(out, 'atlas-data', nb[0]))) == {'nodes': [], 'lines': []}, said)
    open(os.path.join(site, 'renderers', 'yrender', 'yrender.js'), 'a').write('\n')
    said = run()
    ok('5. the drawing code changed: every map drawn again', 'made for 3, 1 not drawn' in said, said)
    ok('7. no map named in what was said', 'priv-' not in said and 'citrate' not in said, said)
    open(conf, 'a').write('publish: all\n')
    shutil.rmtree(out)
    said = run()
    ok('6. with publish: all nothing made', not os.path.exists(os.path.join(out, 'atlas-data')), said)
    r = subprocess.run([sys.executable, 'build.py', '--publish-all'], cwd=site)
    ok('6. --publish-all says so', r.returncode == 0)
finally:
    shutil.rmtree(tmp, ignore_errors=True)
print('%d wrong' % bad if bad else 'all ok')
sys.exit(1 if bad else 0)
