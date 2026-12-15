"""Install and upgrade from a fresh ZIP without using the developer's home or the network."""
from pathlib import Path
import json
import os
import subprocess
import tempfile
import zipfile

root = Path(__file__).resolve().parents[1]
skill = "enterprise-antd-ui"
with tempfile.TemporaryDirectory() as tmp:
    prefix = Path(tmp)
    home = prefix / "home"
    config = home / ".codex"
    config.mkdir(parents=True)
    guard = config / "AGENTS.md"
    guard.write_bytes(b"Leave unrelated instructions intact\n")
    env = dict(os.environ, HOME=str(home), USERPROFILE=str(home), CODEX_HOME=str(config),
               ENTERPRISE_UI_CLI="disabled")
    with zipfile.ZipFile(root / "dist" / (skill + ".zip")) as bundle:
        for name in bundle.namelist():
            assert name.startswith(skill + "/") and ".." not in Path(name).parts
        bundle.extractall(prefix)
    src = prefix / skill
    dest = config / "skills" / skill
    def node(*args):
        return subprocess.run(["node", *args], cwd=home, env=env, check=True, timeout=30,
                              text=True, capture_output=True).stdout

    node(src / "scripts/install.mjs")
    (dest / "SKILL.md").write_bytes(b"previous edition\n")
    node(src / "scripts/install.mjs", "--replace")
    assert any(p.read_bytes() == b"previous edition\n" for p in (config / "backups").rglob("SKILL.md"))
    assert guard.read_bytes() == b"Leave unrelated instructions intact\n"
    compare = lambda base: {p.relative_to(base): p.read_bytes() for p in base.rglob("*") if p.is_file()}
    assert compare(dest) == compare(root / "skills" / skill)
    meta = json.loads(node(dest / "scripts/audit.mjs"))
    assert meta["version"] == json.loads((src / "release.json").read_bytes())["version"]
    for extra, expected in [([], "ant"), (["--overseas"], "ads")]:
        result = json.loads(node(dest / "scripts/ui.mjs", "app", "--offline", "--page", "table", *extra))
        assert result["system"] == expected and result["sync"] == "disabled"
    print("Fresh install, backup, update, file checks and two offline routes passed")
