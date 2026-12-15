---
name: enterprise-antd-ui
description: "仅设计、生成、修改或评审 Web 界面、组件、原型和独立 HTML 报告（含对比表）时使用。浏览、解析网页、业务分析、普通文稿及纯后端不触发。 Build, edit or review web UIs, prototypes and standalone HTML reports. Exclude research and scraping."
license: See LICENSE for rights status and attribution
metadata:
  version: "1.1.0"
  last-verified: "2026-12-14"
---

# 企业前端与 HTML

| 任务 | 最短路径 |
| --- | --- |
| 只改文案或数据 | 保留样式与交互，跳过 CLI。核对变更和关联计算。已封装报告修改源码后运行 `node scripts/report.mjs <文件>` |
| 独立 HTML 报告 | 新建、改版或补编辑器只读[报告](references/report.md)。每次打开默认阅读，点“编辑报告”才可修改，手动保存写回原件。明确只读时跳过编辑器 |
| 页面、组件、原型 | 只读 [Ant](references/ant.md) 或 [ADS](references/ads.md)。`node scripts/ui.mjs app`，单文件网页改用 `html --css <新临时.css>`。布局加 `--page <类型>`，组件省略。应用内报表不加报告编辑器 |
| 验收或评审 | 按[实际风险](references/check.md)合并检查，只复测变更。仅评审不改文件 |

For English work, use [English guidance](references/en.md) directly. Language alone never selects ADS.

默认 Ant Design。仅明确海外用户、国际版或指定 Atlassian 加 `--overseas`。英文加 `--lang en`。保留项目技术栈、主题与本次明确要求，同一交付物不混搭体系。

每个新设计任务首次直接运行所选体系，默认核对 latest。后续用 `--local`，明确离线用 `--offline`。只取当页摘要，脚本与大文件局部处理。仅异常或审计看[运行说明](references/runtime.md)。`diagnostics` 有 warning 或 error 时在交付对话简述影响，不把缓存称为最新。禁止降级加 `--strict`。

所有 HTML 只写结论和业务事实。附注仅限可核实的“数据来源”，无出处就省略。标题不附行数、条数或解释。禁加注释、读法、制作说明、免责声明和防御性文字，页尾与浮层同样遵守。条件、单位和范围写入对应字段或表头。交付前核对新旧文案。命令相对技能目录，业务文件用绝对路径。
