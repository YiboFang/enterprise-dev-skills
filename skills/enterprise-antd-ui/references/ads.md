# 海外 · Atlassian Design System

页面用 `app --overseas --page <类型>` 或 `html --overseas --page <类型> --css <新文件.css>`。依据 [Grid](https://atlassian.design/foundations/grid)、[Navigation System Layout](https://atlassian.design/components/navigation-system/layout/examples) 和 [Spacing](https://atlassian.design/foundations/spacing)。项目已有布局约定优先，不套用 Ant 的栅格、导航或 Pro 模板。

## 按任务选择

这些类型是本技能对官方网格用途和组件的映射。使用返回的 `layout`、`pattern` 确认本次值，不假定 Atlassian 有同名整页模板。

- 常规页面采用 fixed-wide，主区居中，含边距最大 1296px。角色首页 `workbench`，数据表 `table`，列表 `list`，检索 `search`，卡片目录 `cards`，指标大盘 `dashboard`，分析 `analysis`，监控 `monitor`。
- 录入选 `form`、`steps` 或 `grouped`，详情选 `detail`、`approval` 或 `advanced`，结果和异常选 `result` 或 `exception`。其余用 `layout`。
- 长文阅读 `article`、叙述报告 `report` 用 fixed-narrow，含边距最大 864px。数据型报表按主体选 analysis 或 table。仅有横向扩展需求的看板、白板等使用 `board` 的 fluid 网格。

## 布局和实现

断点按完整视口计算。主网格仅约束 Main 中的顶层内容容器，导航、侧面板和弹层独立。宽度不足时主区自然收缩，侧栏在 m 以下默认折叠并以浮层打开。按钮、图标和容器内部优先使用 space 令牌，避免强制对齐主网格。

- React 按目标版本使用 @atlaskit/navigation-system 的 Root、TopNav、SideNav、Main 等插槽，按需用 @atlaskit/primitives 的 Grid、Box、Stack、Inline，配合 @atlaskit/tokens 的 token()。按项目安装版本核实导入方式。不向组件注入静态样式，不复制 Jira 品牌。查询示例为 `node <技能目录>/scripts/ui.mjs query --local --overseas -- component "Dynamic table" --json`，也可按需查 icon、token、docs a11y、lint-rules。规则文档不能代替实际检查。
- 单文件 HTML 使用生成的浅色 ADS 样式。可选 `.ads-topnav`，`.ads-shell` 内依次放可选 `.ads-sidenav`、`.ads-main`、可选 `.ads-panel`。在 main 内使用 `.ads-grid`，默认按所选类型定宽。直接子元素默认占满，按需为并列容器设置 `style="--m:6"` 等跨度。支持 xxs、xs、s、m、l、xl。内部用 `.ads-stack` 和 `.ads-inline`。如有侧栏，窄屏以按钮切换 `data-open="true"` 并更新 aria-expanded，支持 Esc、焦点恢复和背景不可交互。
- 保留用户指定的语言、时区、币种和日期。检查复数、长文本、RTL、输入格式和窄屏。单位和统计范围写进字段或表头，附注仅限数据来源。
