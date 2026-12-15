# 修改和发布

在本仓库的 [skills/enterprise-antd-ui](skills/enterprise-antd-ui/) 修改技能源文件。安装目录是使用副本。复制已审核的本机变更时，先核对差异，只纳入本次相关文件。

## 日常提交

1. 从干净的工作区执行 `git pull --ff-only` 并核对分支。修改后执行 `git diff`。若技能文件有改动，检查通过后执行 `python3 tools/package.py refresh` 更新文件摘要。仅改仓库文档时无需刷新。
2. 在仓库根目录运行以下离线检查。建议 Node 24 LTS、Python 3.9 或更高版本。无需安装 npm 依赖。
3. 用 `git add <变更路径>` 选择文件，核对 `git diff --cached` 后提交。不要提交本机设置、业务文档、凭据、测试输出或安装包。

```sh
node skills/enterprise-antd-ui/scripts/self-test.mjs
node --test maintenance/test/*.test.mjs
python3 tools/package.py build
python3 tools/test_install.py
```

### 主分支自动推送

只在需要此行为的本机仓库启用。GitHub 不会将本地 Git 钩子复制给克隆者。使用 HTTPS 克隆、配置好 GitHub CLI 和 Git 凭据后，检查 [post-commit](tools/post-commit) 并运行 `sh tools/enable-sync.sh`。脚本只写本仓库的 Git 配置与钩子。

启用后，在 main 上完成 `git commit` 时会核对远端地址、仓库编号、所有者、私有状态及写入权限，再推送 main 的已提交历史。不会扫描安装目录、提交草稿、同步其他分支或推送标签。其他分支可用于本地试验。推送不会强制覆盖远端。

断网、认证过期或历史分叉时，本地提交仍会保留。先用 `git fetch origin` 和 `git status -sb` 核实差异。处理后执行 `sh tools/post-commit` 重试。用 `git config --local enterpriseui.sync false` 暂停自动推送。更新钩子源码后需要重新启用，避免静默执行从远端下载的新钩子。

## 正式版本

正式版本由 `vX.Y.Z` 标签触发。一般提交仅运行测试。先用 `python3 tools/package.py prepare --version X.Y.Z` 指定更高版本，复核日期、文件清单及许可声明。核对 CLI 基线和快照仍然适用，避免把修改日期冒充上游核验日期。首个 GitHub 版本保留原始 v1.1.0 包及其本地发布清单，后续 prepare 会补入私有仓库地址。

完成日常检查，提交并确认 main 与 origin/main 一致。以下命令根据已提交清单读取版本。只对测试通过的正式版本打一次标签。

```sh
version=$(node -p "require('./skills/enterprise-antd-ui/release.json').version")
python3 tools/package.py check --tag "v$version"
git tag -a "v$version" -m "enterprise-antd-ui $version"
git push origin "refs/tags/v$version"
```

[GitHub Actions](.github/workflows/verify.yml) 在 Node 20、22、24 上运行离线测试和临时安装。标签必须指向 main 历史中的提交并匹配发布清单。通过后创建私有 Release，包含安装包和 SHA256SUMS。已发布的版本保留原件，修订时增长版本号。仓库提交不会自动覆盖任何设备上正在使用的技能。若要在本机启用最新提交，通过测试后从仓库根目录运行 `node skills/enterprise-antd-ui/scripts/install.mjs --replace`。

## 专项回归

- 修改报告编辑器后，有 Python Playwright 和 Chromium 的设备可执行 `python3 maintenance/test_report.py`、`python3 maintenance/test_local.py`、`python3 maintenance/test_conflict.py`。本机服务测试中的 WKWebView 检查需要 macOS 和 Xcode 命令行工具。
- 在安装过两套基线 CLI 的机器上，用 `python3 maintenance/test_policy.py` 验证锁定策略。环境差异导致依赖树变化时先排查，避免直接改写参考值。
- 更新官方基线时，在 `maintenance` 下运行 `node record.mjs --record --out recorded`。要求目标目录尚不存在。检查来源、授权和差异后再更新 `test/fixtures`，单独审阅预期值。录制需要本机两套工具和网络。
