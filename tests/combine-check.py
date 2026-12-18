# A COMBINE archive read by libcombine (python-libcombine), as other tools read one: every entry of its manifest found,
# its master, its formats. Prints one line per entry, then OK or the reasons it is not one.
#   python3 -I tests/combine-check.py <archive>
import sys, libcombine
a = libcombine.CombineArchive()
if not a.initializeFromArchive(sys.argv[1]):
    print('NOT READ: libcombine refused the archive'); sys.exit(1)
m = a.getManifest()
bad = []
for i in range(m.getNumContents()):
    c = m.getContent(i)
    loc = c.getLocation()
    print(loc, c.getFormat(), 'master' if c.getMaster() else '')
    if loc not in ('.', './manifest.xml') and not a.extractEntryToString(loc):
        bad.append('no entry for ' + loc)
if not a.getMasterFile():
    bad.append('no master file')
print('OK' if not bad else 'WRONG ' + '; '.join(bad))
sys.exit(1 if bad else 0)
