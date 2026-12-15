# 独立 HTML 的 Ant 适配

将 `html --page <类型> --css <新文件.css>` 的结果原样内联，页面根元素使用 `.biz`。这些类将官方设计映射到静态 HTML。React 工程使用原生组件。按业务任务组合所需部分，避免给报告强加应用导航。

- 顶栏 `.ui-header`，二级 `.ui-subnav`，展示型页面可给两者的父容器加 `.ui-display`。左右布局用 `.ui-layout` 包含 `.ui-sider` 和 `.ui-main`，侧栏默认 200px，按官方公式可调整 `--ui-rail`。窄屏导航可收起，必须有可访问的展开入口。侧栏 `.ui-menu` 用 aria-current 标记当前页，页签 `.ui-tabs` 按实际选中项更新 aria-selected 并支持键盘切换。
- 主区用 `.ui-stack` 纵向排列。横向分栏使用 `.ui-row` 与直接子级 `.ui-col`，内容放在列内。每列用 `--xs` 至 `--xxxl` 指定 1 到 24 的跨度，默认占满，向上继承较小断点。例如 `<div class="ui-col" style="--md:12;--xl:8"><section class="panel">…</section></div>` 在小屏单列、中屏两列、宽屏三列。列间距由 `--ui-gutter` 控制，行应位于有内边距的容器中。
- 查询页把条件放在结果上方，复杂筛选且空间足够时才改为侧栏。工具区用 `.ui-toolbar`，输入框 `.field`、按钮 `.btn`、主操作 `.btn.primary`。一项决策只突出一个主操作。卡片用 `.panel` 和 `.panel-title`，避免每行和每项都包卡片。
- 表格用 `.table-scroll` 包裹 `table.data`。密度按需选 `data-size="middle"` 或 `"small"`。金额 `.num` 右对齐，状态 `.state` 配文字，时间、状态、操作完整显示。窄屏保留任务关键字段，其他可在详情查看，宽表局部滚动。
- 扩展样式复用 `--ui-*`，勿用另一套色值或覆盖统一状态。修改主题或交互样式时才复测受影响的状态、焦点与对比度。
