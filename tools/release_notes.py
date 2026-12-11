#!/usr/bin/env python3
"""Print one version's CHANGELOG.md section as release notes.

    python3 tools/release_notes.py 0.9.0 > notes.md

The section runs from its "## [x.y.z]" heading to the next heading. Any
"[#12]"-style PR links it uses get their definitions appended, so the notes
read the same on a GitHub release or an itch.io devlog.
"""
import re
import sys
from pathlib import Path

def notes(version, text):
    heads = list(re.finditer(r'^## \[([^\]]+)\][^\n]*$', text, re.M))
    for i, h in enumerate(heads):
        if h.group(1) != version:
            continue
        end = heads[i + 1].start() if i + 1 < len(heads) else len(text)
        body = text[h.end():end]
        # The last section ends where the link definitions start.
        cut = re.search(r'^\[[^\]]+\]: ', body, re.M)
        if cut:
            body = body[:cut.start()]
        body = body.strip()
        defs = dict(re.findall(r'^(\[[^\]]+\]): (\S+)$', text, re.M))
        used = [k for k in defs if k in body]
        if used:
            body += '\n\n' + '\n'.join(f'{k}: {defs[k]}' for k in used)
        return body + '\n'
    raise SystemExit(f'No "## [{version}]" section in CHANGELOG.md')

if __name__ == '__main__':
    if len(sys.argv) != 2:
        raise SystemExit('usage: release_notes.py VERSION')
    root = Path(__file__).resolve().parent.parent
    sys.stdout.write(notes(sys.argv[1].lstrip('v'), (root / 'CHANGELOG.md').read_text()))
