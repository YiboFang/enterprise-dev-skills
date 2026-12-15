#!/usr/bin/env python3
"""Inspect or deploy the bundled GitHub Spec Kit Codex core to one project."""
import argparse
import hashlib
import io
import json
import os
from pathlib import Path, PurePosixPath
import sys
import zipfile

VERSION = '1.5.0'
ARCHIVE = Path(__file__).resolve().parents[1] / 'assets' / ('spec-kit-' + VERSION + '.zip')
DIGEST = '84fbfe52a5bc97d584ce25b34610897326ec3638eb832cde086a1ca3a3de7896'
STEPS = ('constitution', 'specify', 'clarify', 'plan', 'checklist',
         'tasks', 'analyze', 'implement', 'converge')
SKILLS = Path('.agents/skills')


def location(path):
    dest = path.expanduser().resolve(strict=True)
    home = Path.home().resolve()
    codex = Path(os.getenv('CODEX_HOME') or home / '.codex').expanduser().resolve()
    if (not dest.is_dir() or dest == Path(dest.anchor) or dest == home or dest in home.parents
            or any(dest == x or x in dest.parents for x in (codex, home / '.agents'))
            or any(a in {'.git', '.codex', '.agents', '.specify'} for a in dest.parts)):
        raise ValueError('Choose a dedicated project directory, not a user or settings directory.')
    return dest


def detect(root):
    for rel in ('.specify', '.agents', SKILLS):
        p = root / rel
        if p.is_symlink() or (p.exists() and not p.is_dir()):
            return {'state':'partial', 'conflict':str(rel)}
    folder = root / SKILLS
    found = list(folder.glob('speckit-*'))
    if not found and not (root / '.specify').exists():
        for parent in root.parents:
            if (parent / '.specify').exists():
                return {'state':'inherited', 'root':str(parent)}
        return {'state':'absent'}
    missing = []
    for step in STEPS:
        path = folder / ('speckit-' + step) / 'SKILL.md'
        if path.parent.is_symlink() or path.is_symlink() or not path.is_file():
            missing.append(step)
    cfg = root / '.specify' / 'integration.json'
    version = None
    if cfg.is_file() and not cfg.is_symlink():
        try:
            data = json.loads(cfg.read_text(encoding='utf-8'))
            version = data.get('version') if isinstance(data, dict) else None
        except ValueError:
            return {'state':'partial','conflict':'integration.json'}
    base = root / '.specify'
    present = all((base / n).is_dir() and not (base / n).is_symlink()
                  for n in ('scripts', 'templates', 'memory'))
    return {'state':'ready' if not missing and present else 'partial',
            'version': version, 'skills':len(STEPS)-len(missing), 'missing':missing}


def materialize(root):
    data = ARCHIVE.read_bytes()
    if hashlib.sha256(data).hexdigest() != DIGEST:
        raise ValueError('Snapshot integrity check failed.')
    files = {}
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        for info in archive.infolist():
            n = info.filename
            p = PurePosixPath(n)
            if (p.is_absolute() or '..' in p.parts or '\\' in n or ':' in n or n in files
                    or not n.startswith(('.specify/', '.agents/skills/speckit-'))):
                raise ValueError('Unexpected snapshot path.')
            files[n] = archive.read(info)
    expect = {'.agents/skills/speckit-' + step + '/SKILL.md' for step in STEPS}
    if {fn for fn in files if fn.startswith('.agents/')} != expect:
        raise ValueError('Unexpected skill set.')
    for comp in ('speckit', 'codex'):
        path = '.specify/integrations/' + comp + '.manifest.json'
        manifest = json.loads(files[path])
        if manifest['version'] != VERSION or any(
                hashlib.sha256(files[n]).hexdigest() != h for n,h in manifest['files'].items()):
            raise ValueError('Template manifest mismatch.')
    dirs, created = [], []
    try:
        for name, data in files.items():
            current = root
            for part in PurePosixPath(name).parts[:-1]:
                current = current / part
                if current.is_symlink():
                    raise ValueError('Cannot install through a symlink.')
                if not current.exists():
                    current.mkdir()
                    dirs.append(current)
                elif current not in dirs and current not in (root / '.agents', root / SKILLS):
                    raise FileExistsError(current)
            dest = root / name
            with dest.open('xb') as out:
                created.append(dest)
                out.write(data)
            if name.endswith('.sh'):
                dest.chmod(0o755)
        result = detect(root)
        if result['state'] != 'ready':
            raise ValueError('Project bootstrap incomplete.')
        result.update(installed=True, files=len(created))
        return result
    except BaseException:
        for f in reversed(created):
            f.unlink(missing_ok=True)
        for d in reversed(dirs):
            try:
                d.rmdir()
            except OSError:
                pass
        raise


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=('status','init'))
    parser.add_argument('directory', type=Path)
    args = parser.parse_args()
    root = location(args.directory)
    state = detect(root)
    if args.action == 'init':
        if state['state'] == 'absent':
            state = materialize(root)
        else:
            state['installed'] = False
    print(json.dumps(state,ensure_ascii=False))
    return int(args.action == 'init' and state['state'] != 'ready')


if __name__ == '__main__':
    try:
        sys.exit(main())
    except (OSError, ValueError, KeyError, zipfile.BadZipFile) as exc:
        print(json.dumps({'error':str(exc)},ensure_ascii=False),file=sys.stderr)
        sys.exit(2)
