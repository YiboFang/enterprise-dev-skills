# enterprise-antd-ui

面向企业系统和单文件 HTML 报告的 Codex 技能。国内项目默认使用 Ant Design，明确指定海外客户、国际版或 Atlassian 时切换到 Atlassian Design System。英文界面本身不会切换设计体系。

[下载最新发行版](https://github.com/YiboFang/enterprise-antd-ui/releases/latest) · [安装与升级](skills/enterprise-antd-ui/INSTALL.md) · [English guide](skills/enterprise-antd-ui/references/en.md) · [维护与发布](CONTRIBUTING.md)

## 在新设备安装

仓库为私有。受邀成员登录 GitHub 后，在 Releases 下载 `enterprise-antd-ui.zip` 和 `SHA256SUMS`。GitHub 自动生成的 Source code 包含整个维护工程，日常安装用前者。

准备 Node.js 24 LTS 和 npm。在 macOS 下载目录中执行下列命令，Linux 可用 `sha256sum -c SHA256SUMS`。

```sh
shasum -a 256 -c SHA256SUMS
unzip enterprise-antd-ui.zip
cd enterprise-antd-ui
node scripts/audit.mjs
node scripts/install.mjs
```

已安装旧版时，最后一条改为 `node scripts/install.mjs --replace`。安装器会备份原技能，保留全局指令和其他技能。安装完成后新开一个 Codex 会话。仅使用 ChatGPT 网页端时，可复制[网页端自定义指令](web/ChatGPT-web.txt)，网页端不能直接调用本机 CLI。

## 任务示例

| 需求 | 预期行为 |
| --- | --- |
| 为运营人员制作英文订单查询页 | 使用 Ant Design 的查询表格模式，按英文语言环境排版 |
| 为海外客户设计审批工作台 | 使用 Atlassian 的导航和响应式网格 |
| 生成一份可编辑的 HTML 分析报告 | 默认阅读，点击编辑后才允许写回原件。检测到冲突时保留草稿 |
| 只修改已有页面中的数字 | 沿用项目风格，跳过设计 CLI |

设计任务首次按需核对所选 CLI 的 npm 最新版。受限环境可选择锁定版本或完全禁用外部设计工具，详见[版本与审计](skills/enterprise-antd-ui/references/runtime.md)。独立报告的原件授权、指定路径编辑与冲突处理见[编辑说明](skills/enterprise-antd-ui/references/editing.md)。

## 项目结构

- [技能源码](skills/enterprise-antd-ui/)包含技能入口、按需加载的设计规范、脚本与内联资源。
- [维护测试](maintenance/test/)包含离线样本和回归测试，安装包不携带这些内容。
- [发布工具](tools/)负责文件清单、打包和试装。正式版本用 `vX.Y.Z` 标签标记，日常提交只更新源码。

使用和分发范围见[权利声明](skills/enterprise-antd-ui/LICENSE)及[第三方资料说明](THIRD_PARTY.md)。
