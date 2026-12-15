# 企业前端与 HTML 设计技能

**内部版本 1.1.0** · 2026-12-14 · [English installation and workflow](references/en.md)

先通过可信渠道核对 ZIP 的 SHA-256，再解压进入 enterprise-antd-ui 目录。包内提供技能源文件和[发布清单](release.json)。清单能检查文件差异，无法证明发布者身份。未指定公开仓库或签名，原创部分的授权范围待权利人确认，详见 [LICENSE](LICENSE)。无需另装其他前端技能或 MCP。

## 在新设备安装

准备 Node.js 和 npm，建议使用 Node.js 24 LTS，也支持 22.12+ 和 20.19+。首次获取官方工具需要访问 npm 官方源。可请本机 Codex 阅读本文件并执行安装，也可在本目录运行

```sh
node scripts/audit.mjs
node scripts/install.mjs
```

已有同名版本时运行 `node scripts/install.mjs --replace`。默认等到首次设计时才获取对应工具。需要预装两套 CLI 可加 `--warm`。CLI 和依赖按本机平台安装，不随 ZIP 分发。安装完成后新开一个会话。

- 技能默认位于用户目录的 `.codex/skills/enterprise-antd-ui`，支持 CODEX_HOME。依靠技能描述按需选择，不创建或修改 AGENTS.md 和 AGENTS.override.md。升级时，原技能与需更改的已有文件会备份到同级 backups 目录。
- CLI 缓存位于用户目录的 `.local/share`。终端入口 antd、ads-cli 在 `.local/bin`。已有的无关同名命令会保留。仅需手动使用命令时才需要将该目录加入 PATH。技能通过自身脚本直接调用工具。
- 适用于 Codex 及可访问相同本机技能目录的客户端。普通 ChatGPT 网页端可另贴配套指令，无法通过此 ZIP 访问电脑上的 CLI。

## 日常使用

“做一个英文理赔工作台”用 `--lang en`，默认使用 Ant Design。“给马来西亚客户做理赔工作台”或“设计国际版审批页”使用 Atlassian。仅提到马来西亚市场数据的研究报告仍默认 Ant Design。已确认的选择仅跟随同一交付物，项目原有约束优先。

新建或改版时只查所选工具的 npm latest 稳定版。校验通过后才切换，项目依赖不变。仅改文字或数据沿用现有设计，不启动 CLI。查看 `diagnostics` 区分核验失败和计划内离线。网络失败后短暂退避，`--refresh` 立即重查。严禁降级时加 `--strict`。默认 `ENTERPRISE_UI_CLI=latest` 会执行第三方代码。受限项目可将该环境变量设为 `pinned`，仅执行已匹配基线的本地工具，或 `disabled` 跳过外部 CLI。两者均跳过远端资料。详见[运行与审计](references/runtime.md)。

国内新页面默认按 [Ant Design 官方布局和页面模式](references/ant.md) 选型。只有指定页面类型时才读取相应的 Layout、Grid 与页面资料。联网还会读取官方 GitHub 公开文档及对应的 Pro 页面，仅提取小段说明和组件名。Pro 用作实现参考，无须额外安装。用 `--offline` 可完全离线运行。

明确面向海外的页面按 [Atlassian 布局规范](references/ads.md) 使用 `--overseas --page`，只查 ADS CLI 的布局、间距和组件资料，联网补查官方 Grid 断点表。离线可以使用内置布局数据。只改组件无需查询页面规范。

独立 HTML 报告每次打开都默认阅读。用桌面版 Chrome 或 Edge 打开本地文件，点“编辑报告”后可修改标题、正文和表格，点“保存文件”或按 Ctrl/Cmd+S [写回原文件](references/report.md)。首次保存选中原件并授权，后续尽量复用。切回阅读保留当前修改，不会自动保存。同名副本、浏览器无文件授权接口或需要保存历史时，可启动[单文件本机编辑](references/editing.md)。如保存时检测到冲突，点“比较并保留修改”，核对并应用后再保存。系统网页和原型不加这套编辑工具。

报告封装自带完整性校验。布局、交互和数据迁移的[合并检查](references/check.md)可复用设备已有的 Playwright 与 Chromium、Chrome 或 Edge。缺少它们时可用现有浏览器验收。安装及原件保存不依赖 Playwright。修改编辑器本身时再回归首次授权、连续保存、重开、拒绝、冲突和打印。

所有 HTML 仅以“数据来源”作附注，有出处才列。标题不加行数或解释，必要条件写入字段和表头。

## 可选验证

在本目录执行。第一条离线测试布局解析。第二条比对本机两套 CLI 和发布基线，未安装或有差异时返回 2。加 `--inventory` 可列依赖及其声明的许可。最后两条演示复用缓存，不访问远端。

```sh
node scripts/self-test.mjs
node scripts/audit.mjs --full
node scripts/ui.mjs app --local --page table
node scripts/ui.mjs html --local --overseas --page workbench
```

工具来源为 [Ant Design CLI](https://www.npmjs.com/package/@ant-design/cli) 与 [Atlassian Design System CLI](https://www.npmjs.com/package/@atlaskit/ads-cli)。[验收参考和署名](references/check.md) 随包提供。

从曾经写入全局指令的旧版本升级时，安装器会完整保留原有指令。如需切换为完全按需发现，仅移除旧版为该技能增加的专用行。
