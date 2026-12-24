#!/usr/bin/env python3
# IDs stay with their maps from one commit to the next: places.tsv at a base commit and now compared row by row, map
# rows by their ID. Refused, each named with its row, when
#   - a map's ID disappears: its row gone (a row deleted forever included: the row keeps the ID out of use), unless
#     map-ids/moved.tsv gains the line old -> new for it in the same range and the new ID is on a row now;
#   - a map's file gets another ID (the same file, in either tab), unless moved.tsv gains exactly that old -> new line;
#   - an ID moves to another file, or from a map to a folder or back;
#   - a new row takes an ID that moved.tsv holds as an old one (an ID once given is never given again).
# What it lets through: rows added with new IDs, a row moved to another folder, tab or place, renamed, deleted or
# restored, marked forever; a folder's row dropped (the editor drops a folder deleted while empty: said, not refused).
# A base with no places.tsv, or one in the older form (seven columns), has nothing to compare: said, passes.
#   python3 .github/map-ids/keep_ids.py <data clone> <base commit> [--head <commit>]
# Now is the clone's places.tsv as it is on disk, or at --head. Exit 1 when refused. Run by the workflow
# .github/workflows/ids.yml on every push that changes places.tsv, maps/ or moved.tsv, before give.py gives anything,
# so a row lost in a merge is never silently given a new ID.
import os, subprocess, sys

NEW = ['kind', 'id', 'space', 'folder', 'position', 'name', 'deleted', 'file']


def show(data, commit, path):   # the file's text at a commit, None where it has none
    r = subprocess.run(['git', '-C', data, 'show', '%s:%s' % (commit, path)], capture_output=True)
    return r.stdout.decode('utf-8') if r.returncode == 0 else None


def rows_of(text):   # (the rows in the register's form, or None for another form or no table)
    if text is None:
        return None
    lines = text.replace('\r\n', '\n').split('\n')
    if lines[0].split('\t') != NEW:
        return None
    return [c + [''] * (8 - len(c)) for c in (l.split('\t') for l in lines[1:] if l.strip())]


def moved_of(text):
    if text is None:
        return set()
    return {(c[0], c[1]) for c in (l.split('\t') for l in text.replace('\r\n', '\n').split('\n')[1:]) if len(c) >= 2 and c[0]}


def compare(before, after, moved_before, moved_now):
    # the problems found, each a line naming the row; empty when every ID stayed with its map
    gained = moved_now - moved_before
    old_ids = {o for o, _ in moved_now}
    gained_from = {}
    for o, n in gained:
        gained_from.setdefault(o, set()).add(n)
    desc = lambda r: '%s %s (%s, %s%s)' % (r[0], r[1], r[2], r[7] or r[5], ', forever' if r[6] == 'forever' else '')
    b_id = {r[1]: r for r in before if r[1]}
    a_id = {}
    for r in after:
        if r[1]:
            a_id.setdefault(r[1], r)
    a_file = {}
    for r in after:
        if r[0] == 'map' and r[7]:
            a_file.setdefault(r[7], []).append(r)
    out, notes = [], []
    for i, r in b_id.items():
        now = a_id.get(i)
        if now is None:
            if r[0] == 'folder':
                notes.append('folder %s (%s, %s) dropped' % (i, r[2], r[5]))
                continue
            to = gained_from.get(i, set())
            if to and any(n in a_id for n in to):
                continue
            if to:
                out.append('%s: moved.tsv gains %s -> %s, but no row holds %s' % (desc(r), i, ', '.join(sorted(to)), ', '.join(sorted(to))))
                continue
            held = [x for x in a_file.get(r[7], [])]
            out.append('%s: its row is gone%s, and moved.tsv has no line %s -> new for it' % (
                desc(r), (' and its file now has the ID ' + ', '.join(x[1] for x in held)) if held else '', i))
            continue
        if now[0] != r[0]:
            out.append('%s: the ID is now on a %s row (%s)' % (desc(r), now[0], now[5]))
            continue
        if r[0] == 'map' and now[7] != r[7]:
            out.append('%s: the ID is now on the file %s' % (desc(r), now[7] or '(none)'))
    for r in before:   # a file whose ID changed while both IDs are on rows (a swap, a retyped ID) is caught above when the
        # old ID went; here the file kept a row but under another ID, with the old ID still on some other row
        if r[0] != 'map' or not r[1] or not r[7]:
            continue
        for x in a_file.get(r[7], []):
            if x[2] == r[2] and x[1] != r[1] and r[1] in a_id and (r[1], x[1]) not in gained:
                out.append('%s: its file now has the ID %s' % (desc(r), x[1]))
    for i, r in a_id.items():
        if i not in b_id and i in old_ids:
            out.append('%s: a new row with an ID moved.tsv holds as an old one, never given again' % desc(r))
    return sorted(set(out)), notes


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    head = next((sys.argv[k + 1] for k, a in enumerate(sys.argv) if a == '--head' and k + 1 < len(sys.argv)), None)
    if head:
        args.remove(head)
    if len(args) != 2:
        sys.exit('python3 %s <data clone> <base commit> [--head <commit>]' % sys.argv[0])
    data, base = os.path.abspath(args[0]), args[1]
    if subprocess.run(['git', '-C', data, 'cat-file', '-e', base + '^{commit}'], capture_output=True).returncode:
        sys.exit('keep_ids: no commit %s in %s (fetch its history first)' % (base, data))
    read_now = (lambda p: show(data, head, p)) if head else (lambda p: open(os.path.join(data, p), encoding='utf-8', newline='').read() if os.path.exists(os.path.join(data, p)) else None)
    before = rows_of(show(data, base, 'places.tsv'))
    if before is None:
        print('keep_ids: places.tsv at %s is not in the register\'s form, or absent: nothing to compare' % base[:12])
        return
    after = rows_of(read_now('places.tsv'))
    if after is None:
        sys.exit('keep_ids: places.tsv now is not in the register\'s form (eight columns), or gone: refused')
    out, notes = compare(before, after, moved_of(show(data, base, 'map-ids/moved.tsv')), moved_of(read_now('map-ids/moved.tsv')))
    for n in notes:
        print('note: ' + n)
    if out:
        print('Refused: an ID did not stay with its map since %s:' % base[:12])
        print('\n'.join('  ' + l for l in out))
        print('Put the row back with its ID (git show %s:places.tsv has it), or add the line old<TAB>new to map-ids/moved.tsv '
              'when the ID was changed on purpose.' % base[:12])
        sys.exit(1)
    print('keep_ids: every map ID of %s is still with its map (%d rows then, %d now)' % (base[:12], len(before), len(after)))


if __name__ == '__main__':
    main()
