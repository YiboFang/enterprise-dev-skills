#!/bin/sh
# Install an opt-in, repository-local hook. Never change Git's global settings.
set -eu
cd "$(git rev-parse --show-toplevel)"
if git config --get core.hooksPath >/dev/null; then
  echo 'Existing hooksPath detected. Leave it untouched and integrate the hook manually.' >&2
  exit 1
fi
[ "$(git remote get-url --push --all origin)" = "https://github.com/YiboFang/enterprise-dev-skills.git" ] || {
  echo 'Unexpected destination.' >&2
  exit 1
}
hook="$(git rev-parse --git-path hooks/post-commit)"
if [ -L "$hook" ] || { [ -e "$hook" ] && ! grep -Eq '^# (enterprise-antd-ui|enterprise-dev-skills): sync main$' "$hook"; }; then
  echo 'Existing post-commit hook left untouched.' >&2
  exit 1
fi
gh_path="$(command -v gh)"
git config --local enterpriseui.ghdir "$(dirname "$gh_path")"
mkdir -p "$(dirname "$hook")"
install -m 755 tools/post-commit "$hook"
git config --local enterpriseui.sync true
echo 'Local auto-push on main enabled. Disable with git config --local enterpriseui.sync false.'
