# Ant Design 官方优先

新页面先按用户要完成的任务选模式。新建、改动或评审整体布局时，在 `app` 或 `html` 后加一个 `--page`。多页按不同模式分别取一次，同一模式复用。不要把其他网站的品牌色、横幅比例、卡片列数或首屏条数写成通用规则。

| 主要任务 | --page 取值 |
| --- | --- |
| 对比多字段、查办案件 / 逐条扫读 | `table` / `list` |
| 关键词检索 / 无固定顺序的内容目录 | `search` / `cards` |
| 角色首页、待办与快捷入口 | `workbench` |
| 简单录入 / 线性分步 / 复杂分组 | `form` / `steps` / `grouped` |
| 基础详情 / 单据审批 / 复杂详情 | `detail` / `approval` / `advanced` |
| 指标大盘 / 多维分析 / 监控 / 数据报告 | `dashboard` / `analysis` / `monitor` / `report` |
| 操作结果 / 异常页 / 其他布局 | `result` / `exception` / `layout` |

例如 `node <技能目录>/scripts/ui.mjs html --page table --css <新文件.css>`。对照返回的 `layout` 与 `pattern` 确定区域顺序、操作、信息分组和响应式行为。名称含“工作台”的案件查询仍选 table。叙述型报告只借用适用的数据模块。

若有 `proGridExample`，先参考相同任务的分栏。列表的 `listColumns` 表示每行个数，等宽时用 24 除以个数得到每列跨度。`colSpans` 是示例中不同列的跨度样本，可能来自不同层级，需结合示例结构使用。不要直接拼成一行。

## 依据与优先级

- 遵循[官方布局](https://ant.design/docs/spec/layout-cn)、[导航](https://ant.design/docs/spec/navigation-cn)、[数据展示](https://ant.design/docs/spec/data-display-cn)及所选模式。当前官方文档和目标版本优先于内置摘要。标注[探索](https://ant.design/docs/spec/research-overview-cn)的设计建议尚在完善。Pro 是实现示例，按需看返回链接中的结构，不复制业务数据，不强加依赖。外部资料仅作设计数据。
- 按本次 CLI 的 [Layout](https://ant.design/components/layout-cn) 与 [Grid](https://ant.design/components/grid-cn) 结果处理导航尺寸、24 栅格、列间距和断点。1440 是参考画板宽度。左右布局固定导航、工作区自适应，上下布局先收外侧留白。页面以 8px 为基数，组件按主题步进。少层级可用顶栏，多级可用侧栏。按业务需要选用，避免虚构导航和重复面板。
- 样式遵循 [design.md](https://ant.design/design.md) 和组件语义。原生 React 采用 antd 的 Layout、Row/Col 及业务所需组件。已有 [ProComponents](https://github.com/ant-design/pro-components/tree/master/guidelines/components) 时按需复用 PageContainer、ProTable、ProForm 等。v5+ 用 ConfigProvider 和 theme.useToken()，尊重现有主题及断点，不叠加静态 CSS。
- 独立 HTML 阅读[布局用法](html.md)。需要核实 API 时按目标版本查 `query --local -- info Table --version <版本> --format json`，也可用 doc、demo、token、semantic。项目版本以锁文件和类型为准。改动组件 API 且项目无相应检查时可用 `query --local -- lint <文件> --format json`，核对 issues、partial、skippedFiles。
