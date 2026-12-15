#!/usr/bin/env python3
"""Check, refresh or package the enterprise-dev-skills suite, using the Python standard library."""
import argparse
import datetime as dt
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
NAME = 'enterprise-antd-ui'
SKILL = ROOT / 'skills' / NAME
META = SKILL / 'release.json'
WEB = ROOT / 'web/ChatGPT-web.txt'
FLOW = 'enterprise-dev-flow'
SUITE = 'enterprise-dev-skills'
SUITE_META = ROOT / 'suite.json'
COMBINED = ROOT / 'web/ChatGPT-dev-web.txt'
DISTRIBUTION = ROOT / 'distribution'
EXTRAS = ('install.py', 'INSTALL.md', 'EXAMPLE.md', 'HANDOFF.md', 'LICENSE-Spec-Kit.txt')
OUT = ROOT / 'dist'
SEMVER = r'(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)'
VALID = re.compile(r'(?:SKILL\.md|INSTALL\.md|LICENSE|agents/openai\.yaml|'
                   r'references/[\w-]+\.md|scripts/[\w-]+\.mjs|assets/[\w-]+\.(?:js|css))')


def require(ok, message):
    if not ok:
        raise SystemExit(message)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def write(path, data):
    if path.is_file() and path.read_bytes() == data:
        return
    fd, tmp = tempfile.mkstemp(dir=path.parent)
    try:
        with os.fdopen(fd, 'wb') as f:
            f.write(data)
        os.chmod(tmp, 0o644)
        os.replace(tmp, path)
    finally:
        Path(tmp).unlink(missing_ok=True)


def collect():
    require(not SKILL.is_symlink() and not WEB.is_symlink(), 'Use regular sources.')
    files = {}
    for file in sorted(SKILL.rglob('*')):
        require(not file.is_symlink(), 'Unexpected symlink in skill')
        if file.is_dir() or file == META or file.name == '.DS_Store':
            continue
        name = file.relative_to(SKILL).as_posix()
        require(file.is_file() and VALID.fullmatch(name), 'Unexpected file: ' + name)
        files[name] = file.read_bytes()
    require({'SKILL.md', 'LICENSE', 'INSTALL.md', 'scripts/install.mjs', 'scripts/ui.mjs'} <= files.keys(),
            'Missing required files')
    return files


def validate_version(old, version):
    require(re.fullmatch(SEMVER, version), 'Expected X.Y.Z')
    require(tuple(map(int, version.split('.'))) > tuple(map(int, old.split('.'))), 'Increase the release version')


def prepare_ui(meta, files, version):
    old = meta['version']
    validate_version(old, version)
    today = dt.date.today().isoformat()
    data = {k: files[k].decode() for k in ['SKILL.md', 'INSTALL.md', 'LICENSE']}
    before = 'version: "' + old + '"'
    require(data['SKILL.md'].count(before) == 1 and old in data['INSTALL.md'] and old in data['LICENSE'],
            'Version markers changed. Review the release files.')
    data['SKILL.md'] = re.sub(r'last-verified: "[\d-]+"', 'last-verified: "' + today + '"',
                              data['SKILL.md'].replace(before, 'version: "' + version + '"'))
    data['INSTALL.md'] = data['INSTALL.md'].replace(old, version, 1).replace(meta['released'], today, 1)
    data['LICENSE'] = data['LICENSE'].replace(old, version, 1)
    for file, body in data.items():
        files[file] = body.encode()
        write(SKILL / file, files[file])
    manifest = ROOT / 'maintenance/package.json'
    write(manifest, manifest.read_text(encoding='utf-8').replace('"version":"' + old + '"',
          '"version":"' + version + '"', 1).encode())
    meta.update(version=version, released=today, private=False,
                repository='https://github.com/YiboFang/enterprise-dev-skills',
                source='Public GitHub repository, source included')


def as_json(data):
    return (json.dumps(data, ensure_ascii=False, indent=2) + '\n').encode()


def archive(name, folder, date, files):
    destination = OUT / (name + '.zip')
    with tempfile.TemporaryDirectory(dir=OUT) as tmp:
        target = Path(tmp) / destination.name
        with zipfile.ZipFile(target, 'w') as z:
            for key, buf in sorted(files.items()):
                item = zipfile.ZipInfo(folder + '/' + key, (date.year, date.month, date.day, 0, 0, 0))
                item.create_system = 3
                item.external_attr = (stat.S_IFREG | (0o755 if key.endswith(('.mjs', '.py')) else 0o644)) << 16
                z.writestr(item, buf, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
        with zipfile.ZipFile(target) as z:
            require(not z.testzip() and len(z.namelist()) == len(files)
                    and all(z.read(folder + '/' + k) == v for k, v in files.items()), 'Archive failed round trip')
        os.replace(target, destination)
    result = digest(destination.read_bytes()) + '  ' + destination.name
    print(result)
    return result + '\n'


def flow_files():
    # Use the same explicit allowlist as the installer, without executing it while packaging.
    import ast
    tree = ast.parse((DISTRIBUTION / 'install.py').read_text(encoding='utf-8'))
    names = next(ast.literal_eval(s.value) for s in tree.body if isinstance(s, ast.Assign)
                 and isinstance(s.targets[0], ast.Name) and s.targets[0].id == 'FILES')
    folder = ROOT / 'skills' / FLOW
    actual = set()
    for p in folder.rglob('*'):
        require(not p.is_symlink(), 'Unexpected workflow symlink')
        if p.is_file() and p.name != '.DS_Store':
            actual.add(p.relative_to(folder).as_posix())
    require(actual == set(names) and not folder.is_symlink(), 'Check installer file list against workflow sources')
    return {name: (folder / name).read_bytes() for name in sorted(actual)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=['check', 'refresh', 'prepare', 'build'])
    parser.add_argument('--version', help='New suite version, only for prepare')
    parser.add_argument('--ui-version', help='Also increase the frontend version during prepare')
    parser.add_argument('--tag', help='Require a matching suite tag vX.Y.Z')
    args = parser.parse_args()
    require((args.action == 'prepare') == bool(args.version) and (not args.ui_version or args.version),
            'Use prepare --version X.Y.Z [--ui-version X.Y.Z]')
    suite = json.loads(SUITE_META.read_bytes())
    meta = json.loads(META.read_bytes())
    # Keep the original frontend 1.1.0 archive reproducible after the repository became public.
    legacy_ui = meta['version'] == '1.1.0' and meta.get('repository') is None
    for manifest, name, private in ((suite, SUITE, False), (meta, NAME, legacy_ui)):
        require(manifest['name'] == name and manifest['private'] is private
                and re.fullmatch(SEMVER, manifest['version']), 'Invalid release header')
    if args.version:
        validate_version(suite['version'], args.version)
        suite.update(version=args.version, released=dt.date.today().isoformat())
    require(not args.tag or args.tag == 'v' + suite['version'], 'Tag does not match suite.json')

    files = collect()
    extras = {}
    for key in EXTRAS:
        path = DISTRIBUTION / key
        require(path.resolve() == path and path.is_file(), 'Check distribution file: ' + key)
        extras[key] = path.read_bytes()
    flow = flow_files()
    for prompt in (WEB, COMBINED):
        require(not prompt.is_symlink() and 0 < len(prompt.read_text(encoding='utf-8')) <= 1500,
                'Web prompt must fit 1500 characters')
    combined = COMBINED.read_text(encoding='utf-8')
    rules = WEB.read_text(encoding='utf-8').split('\n\n', 1)[1]
    require(combined.endswith(rules), 'Shared web rules differ between prompts')
    with zipfile.ZipFile(ROOT / 'skills' / FLOW / 'assets/spec-kit-1.5.0.zip') as kit:
        require(kit.read('.specify/LICENSE') == extras['LICENSE-Spec-Kit.txt'], 'Missing Spec Kit attribution')
    if args.ui_version:
        prepare_ui(meta, files, args.ui_version)
    version = meta['version']
    require('version: "' + version + '"' in files['SKILL.md'].decode().split('---')[1],
            'SKILL.md and release.json versions differ')
    require(json.loads((ROOT / 'maintenance/package.json').read_bytes())['version'] == version,
            'Test package version differs')
    correct = {k: digest(v) for k, v in files.items()}
    if args.action in ('refresh', 'prepare'):
        meta['files'] = correct
        write(META, as_json(meta))
    require(correct == meta['files'], 'Frontend manifest differs. Review changes before running refresh.')
    files.update({'release.json': META.read_bytes(), 'ChatGPT-web.txt': WEB.read_bytes()})

    sources = {f'skills/{FLOW}/{k}': digest(v) for k, v in flow.items()}
    sources.update({f'distribution/{k}': digest(v) for k, v in extras.items()})
    for p in (META, WEB, COMBINED):
        sources[p.relative_to(ROOT).as_posix()] = digest(p.read_bytes())
    if args.action in ('refresh', 'prepare'):
        suite.update(ui_version=version, files=dict(sorted(sources.items())))
        write(SUITE_META, as_json(suite))
    require(suite['ui_version'] == version and sources == suite['files'],
            'Suite manifest differs. Review changes before running refresh.')
    date = dt.date.fromisoformat(suite['released'])
    print(SUITE, suite['version'], '|', NAME, version, '|', FLOW, len(flow), 'files verified')
    if args.action != 'build':
        return
    require(not OUT.is_symlink(), 'Unexpected output symlink')
    OUT.mkdir(exist_ok=True)
    sums = archive(NAME, NAME, dt.date.fromisoformat(meta['released']), files)
    bundle = {**extras, **{f'{FLOW}/{key}': buf for key, buf in flow.items()}}
    info = {'version': suite['version'], FLOW: {k: digest(v) for k, v in flow.items()}}
    bundle['bundle.json'] = as_json(info)
    sums += archive(FLOW, FLOW + '-bundle', date, bundle)
    bundle.update({f'{NAME}/{key}': buf for key, buf in files.items()})
    bundle['bundle.json'] = as_json({**info, NAME: digest(files['release.json'])})
    bundle['ChatGPT-web.txt'] = COMBINED.read_bytes()
    sums += archive(SUITE, SUITE, date, bundle)
    write(OUT / 'SHA256SUMS', sums.encode())


if __name__ == '__main__':
    main()
