#!/usr/bin/env python3
"""Check, refresh or package the enterprise-antd-ui skill, using the Python standard library."""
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


def prepare(meta, files, version):
    old = meta['version']
    require(re.fullmatch(SEMVER, version), 'Expected X.Y.Z')
    require(tuple(map(int, version.split('.'))) > tuple(map(int, old.split('.'))), 'Increase the release version')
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
    meta.update(version=version, released=today, repository='https://github.com/YiboFang/enterprise-antd-ui',
                source='Private GitHub repository, source included')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=['check', 'refresh', 'prepare', 'build'])
    parser.add_argument('--version', help='New release version, only for prepare')
    parser.add_argument('--tag', help='Require a matching vX.Y.Z tag')
    args = parser.parse_args()
    require((args.action == 'prepare') == bool(args.version), 'Use prepare --version X.Y.Z')
    files = collect()
    meta = json.loads(META.read_bytes())
    require(meta['name'] == NAME and meta['private'] is True and re.fullmatch(SEMVER, meta['version']),
            'Invalid release header')
    if args.action == 'prepare':
        prepare(meta, files, args.version)
    version = meta['version']
    require(not args.tag or args.tag == 'v' + version, 'Tag does not match release.json')
    require('version: "' + version + '"' in files['SKILL.md'].decode().split('---')[1],
            'SKILL.md and release.json versions differ')
    require(json.loads((ROOT / 'maintenance/package.json').read_bytes())['version'] == version,
            'Test package version differs')
    require(0 < len(WEB.read_text(encoding='utf-8')) <= 1500, 'Web prompt must fit 1500 characters')
    correct = {k: digest(v) for k, v in files.items()}
    if args.action in ('refresh', 'prepare'):
        meta['files'] = correct
        write(META, (json.dumps(meta, ensure_ascii=False, indent=2) + '\n').encode())
    require(correct == meta['files'], 'Manifest differs. Inspect git diff before running refresh.')
    date = dt.date.fromisoformat(meta['released'])
    print(NAME, version, len(files), 'files verified')
    if args.action != 'build':
        return

    files['release.json'] = META.read_bytes()
    files['ChatGPT-web.txt'] = WEB.read_bytes()
    out = ROOT / 'dist'
    require(not out.is_symlink(), 'Unexpected output symlink')
    out.mkdir(exist_ok=True)
    destination = out / (NAME + '.zip')
    with tempfile.TemporaryDirectory(dir=out) as tmp:
        archive = Path(tmp) / destination.name
        with zipfile.ZipFile(archive, 'w') as z:
            for key, buf in sorted(files.items()):
                item = zipfile.ZipInfo(NAME + '/' + key, (date.year, date.month, date.day, 0, 0, 0))
                item.create_system = 3
                item.external_attr = (stat.S_IFREG | (0o755 if key.endswith('.mjs') else 0o644)) << 16
                z.writestr(item, buf, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
        with zipfile.ZipFile(archive) as z:
            require(not z.testzip() and len(z.namelist()) == len(files)
                    and all(z.read(NAME + '/' + k) == v for k, v in files.items()), 'Archive failed round trip')
        os.replace(archive, destination)
    sha = digest(destination.read_bytes())
    write(out / 'SHA256SUMS', (sha + '  ' + destination.name + '\n').encode())
    print(sha, destination.name)


if __name__ == '__main__':
    main()
