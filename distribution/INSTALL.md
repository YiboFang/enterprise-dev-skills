# 企业研发技能安装与升级

本说明适用于组合包 `enterprise-dev-skills.zip` 和单独的后端研发包 `enterprise-dev-flow.zip`。先与同一版本的 `SHA256SUMS` 核对压缩包摘要。解压后进入包含本文件和 `bundle.json` 的文件夹。

| 操作 | 命令 |
| --- | --- |
| 安装包内全部技能 | `python3 install.py` |
| 备份后升级包内技能 | `python3 install.py --replace` |
| 从组合包只装后端研发技能 | `python3 install.py --flow-only` |
| 从组合包只装前端技能 | `node enterprise-antd-ui/scripts/install.mjs` |

只升级其中一套时，在对应单装命令后加 `--replace`。安装完成后新开 Codex 会话。单独的前端 ZIP 直接在其目录运行 `node scripts/install.mjs`，详见包内前端安装指南。

- 研发技能使用 Python 3.9 及以上的标准库，Windows 可用 `py -3` 替代 `python3`。安装前端还需 Node.js 和 npm，建议 Node.js 24 LTS。默认首次设计时才联网获取相应 CLI。
- 安装位置为 `~/.codex/skills`，可用 `CODEX_HOME` 指定 Codex 目录。旧文件备份到该目录下的 `backups`。安装不改 AGENTS.md、AGENTS.override.md 和业务项目，也不会启用仓库同步。
- 组合包包含两套独立的技能，分别按任务发现。仅用普通 ChatGPT 网页端时可将组合包根目录的 `ChatGPT-web.txt` 替换原前端指令段落。只需前端时使用前端目录内的同名文件。网页端无法靠这段文字执行本机 CLI。
- 如需移除研发技能，移走用户技能目录中的 `enterprise-dev-flow`。项目中已有的规格和工作流仍由各项目管理。

## 日常使用

| 你提出的任务 | 默认做法 |
| --- | --- |
| 调整单页表格布局、做一次性 HTML 业务报告 | 已装前端技能时按其规范交付，不建立研发档案 |
| 做一个含列表、详情和提交的交互 Demo | 核对主流程、权限和异常。仅要单文件时不额外附带过程文档 |
| 给已有系统增设审核建议提交接口，需要跨会话交接 | 复用现有工单，或用一份记录对应需求、任务与验收证据。简例见 EXAMPLE.md，完整交接示例见 HANDOFF.md |
| 多团队共建正式理赔系统，要追溯需求与版本 | 优先沿用项目规则。有需要时只在目标项目中启用完整 Spec Kit 流程 |

按本次变更判断，用户明确要求优先。可直接说“只出方案”“按已有工单做”“给我一份交接记录”或“这个仓库启用完整 Spec Kit”。只有规划或评审时不自动初始化仓库。需要资金、权限或业务责任决策时，未确认的条件不会被当做既定授权。

## 正式项目

安装全局技能不会向任何业务仓库写入文件。要启用完整流程，请明确目标工程。可由 Codex 按技能说明处理，也可在本包目录执行。第一条只读，第二条才写入。

```sh
python3 enterprise-dev-flow/scripts/kit.py status /path/to/project
python3 enterprise-dev-flow/scripts/kit.py init /path/to/project
```

新工程增加 `.specify/` 和 `.agents/skills/speckit-*/`。已有配置保留，冲突时停止写入。没有全局 Spec Kit 命令、后台服务、自动提交和 Git 扩展。新开的项目会话可发现 9 个技能，普通目录不会出现这些入口。判断业务是否合格仍需检查实际实现、测试和授权。

离线资产为 [GitHub Spec Kit v1.5.0](https://github.com/github/spec-kit/tree/v1.5.0) 的官方 `specify-cli` 生成的 Codex 核心项目文件。用 Python 脚本模式，关闭事件处理，未安装可选扩展。内置压缩包及展开后的 `.specify/LICENSE` 保留 GitHub 的 MIT 许可证。本包固定模板版本，避免自动升级改变进行中的项目。可选的工作流编排、升级管理等完整 CLI 功能另见[官方说明](https://github.com/github/spec-kit/blob/v1.5.0/docs/installation.md)。

从曾经写入全局指令的旧版本升级时，安装器会完整保留原有指令。如需切换为完全按需发现，仅移除旧版为该技能增加的专用行。
