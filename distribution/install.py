#!/usr/bin/env python3
"""Install the workflow, plus the UI skill when included in the suite."""
import argparse
import datetime
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

NAME = 'enterprise-dev-flow'
UI = 'enterprise-antd-ui'
BASE = Path(__file__).resolve().parent
FILES = ('SKILL.md', 'agents/openai.yaml', 'assets/feature.md', 'assets/spec-kit-1.5.0.zip',
         'references/backend.md', 'references/feature.md', 'references/formal.md',
         'scripts/feature.py', 'scripts/kit.py')


def checked(path, expected):
    if (not path.is_file() or path.resolve() != path
            or hashlib.sha256(path.read_bytes()).hexdigest() != expected):
        raise ValueError('Unexpected, modified or missing packaged file: ' + str(path))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--replace', action='store_true', help='Back up and replace existing copies.')
    parser.add_argument('--flow-only', action='store_true', help='Skip the UI skill in a combined bundle.')
    args = parser.parse_args()
    package = json.loads((BASE / 'bundle.json').read_bytes())
    source = BASE / NAME
    if set(package[NAME]) != set(FILES):
        raise ValueError('Unexpected workflow file list.')
    for name in FILES:
        checked(source / name, package[NAME][name])

    ui = []
    if UI in package and not args.flow_only:
        entry = BASE / UI / 'scripts/install.mjs'
        checked(BASE / UI / 'release.json', package[UI])
        checked(entry, json.loads((BASE / UI / 'release.json').read_bytes())['files']['scripts/install.mjs'])
        if not shutil.which('node'):
            raise ValueError('Install Node.js with npm or use --flow-only.')
        ui = ['node', str(entry)] + (['--replace'] if args.replace else [])

    root = Path(os.getenv('CODEX_HOME') or Path.home()/'.codex').expanduser().resolve()
    repo = root / 'skills'
    dest = repo / NAME
    alt = Path.home()/'.agents/skills'/NAME
    if alt.exists() and alt.resolve() != dest.resolve():
        raise ValueError('Another copy is present in .agents/skills. Avoid duplicate installation.')
    if dest.is_symlink() or (dest.exists() and not dest.is_dir()):
        raise ValueError('Will not overwrite linked or invalid settings.')
    same = dest.is_dir() and all((dest/n).is_file() and (dest/n).read_bytes() == (source/n).read_bytes()
                                 for n in FILES)
    if same:
        if ui:
            subprocess.run(ui, check=True)
        print(NAME, 'already installed. No workflow changes.')
        return
    if dest.exists() and not args.replace:
        raise ValueError('An older or customized skill exists. Use --replace to back it up and upgrade.')
    repo.mkdir(parents=True, exist_ok=True)
    backup = None
    with tempfile.TemporaryDirectory(dir=root, prefix='.flow-install-') as stage:
        new = Path(stage)/NAME
        for name in FILES:
            (new/name).parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(source/name, new/name)
        if dest.exists():
            backup = root / 'backups' / (NAME + '-' + datetime.datetime.now().strftime('%Y%m%d-%H%M%S-%f'))
            backup.mkdir(mode=0o700, parents=True)
            dest.rename(backup/NAME)
        try:
            new.rename(dest)
            if ui:
                subprocess.run(ui, check=True)
        except BaseException:
            if not new.exists():
                dest.rename(new)
            if backup:
                (backup/NAME).rename(dest)
            raise
    print('Skill', dest)
    if backup:
        print('Backup', backup)


if __name__ == '__main__':
    try:
        main()
    except (KeyError, ValueError, OSError, subprocess.CalledProcessError) as exc:
        print(str(exc), file=sys.stderr)
        sys.exit(1)
