# 运行与审计

设计任务首次直接运行所需的 `node scripts/ui.mjs app` 或 `html`。同任务后续加 `--local`。明确离线用 `--offline`。两者都跳过 npm 与远端设计资料，仍可运行缓存工具。只改文字和数据无需 CLI。只有单独同步才用 `sync`，仅海外加 `--overseas`。项目组件版本与工具分开管理。

## 版本检查与等待时间

默认每次新设计任务首次查所选 npm 包。页面资料与版本请求并行，工具可用后立刻读本机主题及布局，最多同时运行三个 CLI 进程。网络直连与 curl 共用单个资源 5 秒预算。已有本地版本时，临时网络失败后 30 秒内避免反复查 npm，状态仍为 unverified。用 `--refresh` 立即重试，仅在 latest 联网模式可用。失败不延长上次核验时间。

有明确需求才设环境变量 `ENTERPRISE_UI_TTL_HOURS` 为 0 到 24，默认 0。正值允许复用对应版本和完整性均一致的成功记录，输出 cached 和 checkedAt。只缓存 npm 版本检查，按页官方资料独立获取。安装器仅在安装时尝试清理自己标记的、进程已退出且超过 24 小时的暂存目录。

## 如何判断结果

`app`、`html`、`sync` 输出 `schema: 1` 与 `diagnostics`。正常为空数组。info 表示预期的离线或缓存，warning 需要在交付中简述影响，error 表示应停止并处理。原有 fallback 和来源字段保留。query 维持上游输出。sync 在无工具或联网核实失败时退出 2。普通生成允许带诊断继续，严格模式拒绝回退。

- `skillVersion` 为本技能版本。`version` 是 CLI 版本。`sync` 为 verified 或 updated 才表示本次核过 npm，local、pinned、disabled、missing 均未查最新。unverified 表示本次无法完成核对或切换。沿用可用工具时说明实际版本。
- `--page` 仅查询该页需要的资料。看 `layout.sources` 的各组来源、`pattern.source`、`layout.gridSource` 及 `fallbacks`。缺失、冲突或不兼容只回退受影响的组，`snapshotDate` 是内置参考日期。在线降级同时写标准错误。告知用户涉及的组别，禁止把提醒写入 HTML。官方网页变更结构时仍可能需要更新解析器。
- 可选图表色或装饰令牌缺失时仅替换同体系的缺失变量，并在 theme.optional 中标出。必需令牌、单位、安全性或引用链异常时停止使用该主题，严格模式拒绝输出。
- Ant 以 Layout.Sider.width、Layout 表格、数字对与公式、Grid 行、断点映射与示例跨度交叉核对。按语言查公开设计段落和对应 Pro 示例。upstream 为命中，partial 为部分，bundled 为快照。示例只提取名称和数值，不执行示例代码。
- ADS 的布局表给出宽度，令牌给出 space.100。CLI 未提供完整断点行，联网时只额外读取[官方 Grid 表](https://atlassian.design/foundations/grid)，按断点键、视口连续性、列数、间距令牌与单位核对。成功时 gridSource 为 atlassian.design。
- 禁止回退时对 app 或 html 加 `--strict`。发生回退时返回非零，保留 JSON 诊断，拒绝生成 CSS。指定页面且离线时必然缺少远端资料。严格校验不保证官方内容本身正确。不要把 CSS 或整份文档贴进对话。

## 选择第三方执行策略

在运行技能的进程环境设置 `ENTERPRISE_UI_CLI`。Unix 单次示例为 `ENTERPRISE_UI_CLI=pinned node scripts/ui.mjs app --page table`。持续生效需传给实际启动客户端的环境。两套命令入口采用同一策略。

| 值 | 实际行为 |
| --- | --- |
| latest（默认） | 设计任务首次核对所选 CLI 的 npm latest 稳定版，复用相同版本。新版本单独安装，禁用 npm 生命周期脚本，核对依赖锁、官方源和完整性后运行版本、令牌与组件测试。通过才切换，保留当前、上版和基线缓存。新切换记录含时间、技能版本及锁摘要。 |
| pinned | 不查远端。只执行本机与 release.json 的版本、主包完整性、锁和 node_modules 内容摘要均匹配的工具。每次按需全量核验，较慢。缺缓存或不一致时停止，不自动放宽。 |
| disabled | 不下载、不执行设计 CLI，也不查远端页面。HTML 可用内置样式，query 无法运行。 |

子进程只传必要环境变量。来源与哈希校验不能保证代码可信，CLI 仍有当前用户权限。对未知新版需隔离或审查时选 disabled，审核过本机基线后再用 pinned。不要把自定义配置、项目源码或机密传给第三方。版本核对与官方资料请求只使用公开标识。权限受限按宿主授权流程处理。

## 离线复核

先单独核对可信渠道提供的 ZIP 摘要。`node scripts/audit.mjs` 检查技能文件清单和当前缓存锁，`--inventory` 列出各包版本、来源、完整性和声明的许可，`--full` 再逐文件比较两套活动缓存。缺失或偏离基线时 full 返回 2，校验错误返回 1。活动版本升级后即便旧基线仍能通过 pinned，full 也会报告活动版本的差异。不同平台或 npm 生成的依赖树可能不同。清单和依赖自报的许可均不能替代签名、漏洞扫描或法务审核。

`node scripts/self-test.mjs` 只用合成数据检查解析器。日常设计不跑全量审计和自测。升级时重新核对来源、差异和授权，留存原始包和校验记录，不要为通过检查直接改写清单。
