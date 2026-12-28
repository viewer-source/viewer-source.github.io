# A map's extra downloads (maps/extra/<id>/) and which file of an id is the map, on a copy of this folder built by
# build.py with publish: all, maps/ holding:
#   one.sbgn, maps/extra/one/one-sbml.xml (an SBGN-ML map with its Boolean model, SBML-qual, as the expo atlas keeps them);
#   two.sbgn and two.sbml (a drawing and a model of one id);
#   three.graphml, three-sbml.xml (a model kept at the top of maps/ by its old name, never a CellDesigner map);
#   maps/extra/one/four.sbgn (a file under maps/extra/, never a map).
#   1. one's download row lists one-sbml.xml as its Boolean model (an SBML-qual file), the file copied into downloads/;
#   2. two is drawn from two.sbgn: a drawing wins over a model of its id;
#   3. no entry for three-sbml or four: a file under maps/extra/ or named -sbml.xml is no map;
#   4. three, a GraphML map, keeps its extra downloads (the loop that had them), an SBML file not SBML-qual as SBML.
# The browser side (own.js privEntry, a map not yet published): tests/private-maps.js, part 11.
#   python3 tests/extra-downloads.py [the site's data folder, a clone of the data repository; default this folder]
import glob, os, re, shutil, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else HERE   # the site's data: its maps/ and examples/sbml/ (Compare renderers has them in place)
bad = 0


def ok(what, v, more=''):
    global bad
    bad += not v
    print(('ok    ' if v else 'WRONG ') + what + ('' if v or not more else '  ' + str(more)))


def front(p):
    t = open(p, encoding='utf-8').read().split('\n---\n')[0]
    return t


tmp = tempfile.mkdtemp()
site = os.path.join(tmp, 'site')
shutil.copytree(HERE, site, ignore=shutil.ignore_patterns('_site', '.git', 'downloads', 'atlas-data', '_maps', 'maps', 'cache',
                                                          'node_modules', 'versions', 'tests', 'test-maps', 'examples', 'published', 'public-maps'))
os.symlink(os.path.join(HERE, 'node_modules'), os.path.join(site, 'node_modules'))
conf = os.path.join(site, '_config.yml')
open(conf, 'w').write(re.sub(r'(?m)^publish:.*\n', '', open(conf).read()) + '\npublish: all\n')
m = os.path.join(site, 'maps')
os.makedirs(os.path.join(m, 'extra', 'one'))
sbgn = os.path.join(DATA, 'maps', 'test-annotate-sbgn.sbgn')
model = os.path.join(DATA, 'maps', 'w-sbml-sbmlnetwork-repressilator.sbml')   # in maps/, which Compare renderers copies (examples/ it does not)
if not os.path.exists(model): model = os.path.join(DATA, 'examples', 'sbml', 'sbmlnetwork-repressilator.xml')
graph = sorted(glob.glob(os.path.join(DATA, 'maps', '*.graphml')), key=os.path.getsize)[0]
shutil.copy(sbgn, os.path.join(m, 'one.sbgn'))
QUAL = ('<?xml version="1.0" encoding="UTF-8"?>\n<sbml xmlns="http://www.sbml.org/sbml/level3/version1/core" '
        'xmlns:qual="http://www.sbml.org/sbml/level3/version1/qual/version1" level="3" version="1" qual:required="true">\n'
        '<model id="m"><qual:listOfQualitativeSpecies/></model></sbml>\n')
open(os.path.join(m, 'extra', 'one', 'one-sbml.xml'), 'w').write(QUAL)
shutil.copy(sbgn, os.path.join(m, 'extra', 'one', 'four.sbgn'))
shutil.copy(sbgn, os.path.join(m, 'two.sbgn'))
shutil.copy(model, os.path.join(m, 'two.sbml'))
shutil.copy(graph, os.path.join(m, 'three.graphml'))
shutil.copy(model, os.path.join(m, 'three-sbml.xml'))
os.makedirs(os.path.join(m, 'extra', 'three'))
shutil.copy(model, os.path.join(m, 'extra', 'three', 'three-sbml.xml'))
try:
    r = subprocess.run([sys.executable, 'build.py'], cwd=site, capture_output=True, text=True,
                       env=dict(os.environ, VIEWER_CACHE=os.path.join(tmp, 'cache')))
    if r.returncode or os.environ.get('SHOW'):
        print(r.stdout[-2000:], r.stderr[-2000:])
    ok('the build ran', r.returncode == 0)
    made = sorted(os.path.basename(p)[:-3] for p in glob.glob(os.path.join(site, '_maps', '*.md')))
    one = front(os.path.join(site, '_maps', 'one.md')) if 'one' in made else ''
    ok('1. one (SBGN-ML) lists its Boolean model', '{"label": "Boolean model", "url": "/downloads/one-sbml.xml"}' in one, one[-600:])
    ok('1. the model copied into downloads/', os.path.exists(os.path.join(site, 'downloads', 'one-sbml.xml')))
    two = front(os.path.join(site, '_maps', 'two.md')) if 'two' in made else ''
    ok('2. two drawn from its SBGN-ML file, not its model', '/downloads/two.sbgn' in two and '/downloads/two.sbml' not in two, two[-600:])
    ok('3. no map of a file under maps/extra/ or named -sbml.xml', not ({'four', 'three-sbml', 'one-sbml'} & set(made)), made)
    ok('3. three-sbml.xml never read as a CellDesigner map', 'three-sbml.xml' not in r.stdout, [l for l in r.stdout.splitlines() if 'three-sbml' in l])
    three = front(os.path.join(site, '_maps', 'three.md')) if 'three' in made else ''
    ok('4. three (GraphML) keeps its extra download, as SBML', '{"label": "SBML", "url": "/downloads/three-sbml.xml"}' in three, three[-600:])
finally:
    shutil.rmtree(tmp, ignore_errors=True)
print('all ok' if not bad else '%d wrong' % bad)
sys.exit(1 if bad else 0)
