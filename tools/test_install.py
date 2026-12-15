"""Offline release smoke tests. No installed skills or project files are accessed."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
UI, FLOW, SUITE = 'enterprise-antd-ui', 'enterprise-dev-flow', 'enterprise-dev-skills'


def contents(base):
    return {p.relative_to(base): p.read_bytes() for p in base.rglob('*') if p.is_file() and p.name != '.DS_Store'}


def unpack(dist, prefix, name):
    folder = name + '-bundle' if name == FLOW else name
    with zipfile.ZipFile(dist / (name + '.zip')) as bundle:
        names = bundle.namelist()
        assert not bundle.testzip() and len(names) == len(set(names))
        assert all(p.startswith(folder + '/') and '..' not in Path(p).parts and '\\' not in p for p in names)
        bundle.extractall(prefix)
    return prefix / folder


def trial(dist, name, flow_only=False):
    with tempfile.TemporaryDirectory() as tmp:
        prefix = Path(tmp)
        home = prefix / 'clean home'
        config = home / '.codex'
        config.mkdir(parents=True)
        guards = [config / 'AGENTS.md', config / 'AGENTS.override.md', config / 'skills/other/SKILL.md']
        for guard in guards:
            guard.parent.mkdir(parents=True, exist_ok=True)
            guard.write_bytes(b'Leave unrelated instructions intact\n')
        env = dict(os.environ, HOME=str(home), USERPROFILE=str(home), CODEX_HOME=str(config),
                   ENTERPRISE_UI_CLI='disabled')
        src = unpack(dist, prefix, name)
        dest = config / 'skills'
        has_ui, has_flow = name != FLOW and not flow_only, name != UI
        expected = {s for s, present in [(UI, has_ui), (FLOW, has_flow)] if present}
        if name == FLOW:
            assert not (src / UI).exists() and not (src / 'ChatGPT-web.txt').exists()
        if name == SUITE:
            assert (src / 'ChatGPT-web.txt').read_bytes() == (ROOT / 'web/ChatGPT-dev-web.txt').read_bytes()
        if not has_ui:
            env['PATH'] = str(prefix / 'empty-bin')  # Prove Python alone suffices.
        py = [sys.executable, '-B']
        install = ['node', src / 'scripts/install.mjs'] if name == UI else [*py, src / 'install.py']
        if flow_only:
            install.append('--flow-only')

        def run(*cmd, status=0):
            r = subprocess.run(cmd, env=env, cwd=home, timeout=30, text=True, capture_output=True)
            assert r.returncode == status, (cmd, r.returncode, r.stdout, r.stderr)
            return r.stdout

        def verify():
            assert all(p.read_bytes() == b'Leave unrelated instructions intact\n' for p in guards)
            assert {p.name for p in dest.iterdir()} == expected | {'other'}
            for s in expected:
                assert contents(dest / s) == contents(ROOT / 'skills' / s), s
            assert not (home / '.agents').exists() and not (home / '.specify').exists()
            assert not (home / '.local/share').exists()
            if not has_ui:
                assert not (home / '.local/bin').exists()

        if name == SUITE and not flow_only:
            # Existing UI must not leave a partial workflow install after a failed upgrade.
            (dest / UI).mkdir()
            previous = dest / UI / 'SKILL.md'
            previous.write_bytes(b'existing UI')
            run(*install, status=1)
            assert previous.read_bytes() == b'existing UI' and not (dest / FLOW).exists()
            previous.unlink()
            previous.parent.rmdir()
        run(*install)
        verify()
        if not has_ui:
            run(*install)
            assert not (config / 'backups').exists()
        for s in expected:
            (dest / s / 'SKILL.md').write_bytes(('custom ' + s).encode())
        run(*install, status=1)
        for s in expected:
            assert (dest / s / 'SKILL.md').read_bytes() == ('custom ' + s).encode()
        if has_ui and has_flow:
            # Failed UI verification restores the previously installed workflow.
            target = src / UI / 'references/ant.md'
            original = target.read_bytes()
            target.write_bytes(b'modified')
            run(*install, '--replace', status=1)
            assert (dest / FLOW / 'SKILL.md').read_bytes() == ('custom ' + FLOW).encode()
            assert (dest / UI / 'SKILL.md').read_bytes() == ('custom ' + UI).encode()
            target.write_bytes(original)
        run(*install, '--replace')
        verify()
        for s in expected:
            assert any(p.read_bytes() == ('custom ' + s).encode() for p in (config / 'backups').rglob('SKILL.md'))
        if has_ui:
            scripts = dest / UI / 'scripts'
            meta = json.loads(run('node', scripts / 'audit.mjs'))
            assert meta['version'] == json.loads((ROOT / 'suite.json').read_bytes())['ui_version']
            for extra, system in [([], 'ant'), (['--overseas'], 'ads')]:
                result = json.loads(run('node', scripts / 'ui.mjs', 'app', '--offline', '--page', 'table', *extra))
                assert result['system'] == system and result['sync'] == 'disabled'
        if has_flow:
            scripts = dest / FLOW / 'scripts'
            feature = scripts / 'feature.py'
            sample = src / 'EXAMPLE.md'
            assert json.loads(run(*py, feature, 'plan', sample))['requirements'] == 5
            assert json.loads(run(*py, feature, 'verify', sample, status=1))['recorded_pass'] == 0
            project = home / 'sample'
            project.mkdir()
            kit = scripts / 'kit.py'
            assert json.loads(run(*py, kit, 'status', project))['state'] == 'absent'
            assert not list(project.iterdir())
            run(*py, feature, 'new', project / 'feature.md')
            assert not (project / '.agents').exists() and not (project / '.specify').exists()
            data = json.loads(run(*py, kit, 'init', project))
            assert data['state'] == 'ready' and data['skills'] == 9 and data['version'] == '1.5.0'
            assert json.loads(run(*py, kit, 'init', project))['installed'] is False
            assert not (project / 'AGENTS.md').exists()
            # Reject damaged workflow input even when a valid installation already exists.
            (src / FLOW / 'references/backend.md').write_bytes(b'changed')
            run(*install, '--replace', status=1)
        verify()
        print('Passed', name, 'flow-only' if flow_only else '', 'install, rollback, backup, upgrade and offline checks')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--dist', type=Path, default=ROOT / 'dist')
    dist = parser.parse_args().dist.resolve()
    sums = {name: sha for sha, name in (s.split() for s in (dist / 'SHA256SUMS').read_text().splitlines())}
    assert set(sums) == {n + '.zip' for n in (UI, FLOW, SUITE)}
    for name, sha in sums.items():
        assert hashlib.sha256((dist / name).read_bytes()).hexdigest() == sha, name
    for name in (UI, FLOW, SUITE):
        trial(dist, name)
    trial(dist, SUITE, flow_only=True)


if __name__ == '__main__':
    main()
