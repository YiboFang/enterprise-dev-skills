# enterprise-dev-skills

两套独立的 Codex 技能，分别负责企业前端与 HTML 报告、后端设计与研发交付。可以一起安装。每个任务只读取相关规范，安装器保留现有的全局指令和业务项目。

[下载最新版本](https://github.com/YiboFang/enterprise-dev-skills/releases/latest) · [安装和升级](distribution/INSTALL.md) · [前端英文指南](skills/enterprise-antd-ui/references/en.md) · [维护和发布](CONTRIBUTING.md)

## 选一个安装包

无需登录 GitHub。点击下表中的 ZIP 和[校验清单](https://github.com/YiboFang/enterprise-dev-skills/releases/latest/download/SHA256SUMS)即可下载。macOS 使用 `shasum -a 256 文件名.zip`，Linux 使用 `sha256sum 文件名.zip`。核对清单中对应的摘要后解压，进入解压出的目录运行下表命令。

| 需要的能力 | 下载文件 | 安装命令 |
| --- | --- | --- |
| 前端和后端都要 | [enterprise-dev-skills.zip](https://github.com/YiboFang/enterprise-dev-skills/releases/latest/download/enterprise-dev-skills.zip) | `python3 install.py` |
| 只做页面、组件、原型或 HTML 报告 | [enterprise-antd-ui.zip](https://github.com/YiboFang/enterprise-dev-skills/releases/latest/download/enterprise-antd-ui.zip) | `node scripts/install.mjs` |
| 只要后端规范和研发流程 | [enterprise-dev-flow.zip](https://github.com/YiboFang/enterprise-dev-skills/releases/latest/download/enterprise-dev-flow.zip) | `python3 install.py` |

后端需要 Python 3.9 或更高版本。前端建议使用 Node.js 24 LTS 和 npm。组合安装需要两者。已有同名技能时，在对应命令后加 `--replace` 备份后升级。安装后新开 Codex 会话。其他设备可独立选择版本。

## 按任务选择

| 任务 | 默认做法 |
| --- | --- |
| 做一页英文订单查询表 | [前端技能](skills/enterprise-antd-ui/SKILL.md)沿用项目主题。新项目默认使用 Ant Design 官方布局和组件 |
| 明确为海外客户做审批工作台 | 使用 Atlassian Design System 的导航与响应式网格 |
| 写一份可编辑的 HTML 报告 | 默认阅读，进入编辑模式后可保存到原件。冲突时保留草稿 |
| 调整已有网页中的数字 | 保留原有布局，跳过设计 CLI |
| 设计涉及权限或资金的接口 | [研发技能](skills/enterprise-dev-flow/SKILL.md)按需检查[模块边界、接口、权限、幂等、审计和恢复](skills/enterprise-dev-flow/references/backend.md) |
| 实现跨模块业务功能 | 复用需求和测试，按需用[一份记录](distribution/EXAMPLE.md)跟踪验收。涉及页面时再读前端规范 |
| 需要正式规格和协作流程 | 按[正式项目指引](skills/enterprise-dev-flow/references/formal.md)在目标项目启用 Spec Kit。全局安装不会展开这套模板 |
| 写普通文稿、分析资料或读取网页 | 两套技能都跳过 |

前端只在实际设计任务首次核对所选 CLI。详见[版本与审计](skills/enterprise-antd-ui/references/runtime.md)和[报告编辑](skills/enterprise-antd-ui/references/editing.md)。ChatGPT 网页端可复制[研发与前端指令](web/ChatGPT-dev-web.txt)或[仅前端指令](web/ChatGPT-web.txt)，二选一。网页端无法通过文字指令访问本机 CLI。

## 修改和分享

在 [skills](skills/) 下分别维护两套源码。[发布清单](suite.json)记录套件版本和文件摘要。前端保留自己的版本号。日常提交更新源码，正式版本通过标签发布三份安装包和校验文件。[维护测试](maintenance/test/)和[构建工具](tools/)留在仓库内。

仓库、提交历史和发行包均公开。可直接分享[最新版本链接](https://github.com/YiboFang/enterprise-dev-skills/releases/latest)。前端 1.1.0 保留了公开前的原始发布记录。使用范围和第三方署名见[前端权利声明](skills/enterprise-antd-ui/LICENSE)和[第三方资料说明](THIRD_PARTY.md)。
