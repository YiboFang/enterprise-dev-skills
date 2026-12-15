# 正式项目按仓库使用 Spec Kit

先看仓库的 AGENTS.md、贡献说明、已有规格、测试和约束。已有其他正式流程时按原流程完成下述核对，除非用户要迁移。只咨询、评审、写计划或制作一次性演示不配置仓库。无明确项目根目录时先在会话或项目工作区做必要工作，不把技能写入公共目录。

## 项目接入

仅对已确认要实施完整流程的目标工程执行。用绝对路径指向技能脚本和项目根，避免对父目录操作。

```sh
python3 <技能目录>/scripts/kit.py status <项目根目录>
python3 <技能目录>/scripts/kit.py init <项目根目录>
```

- `ready` 复用当前版本，跳过 init。若为 `inherited`，先核对上级是否为目标仓库，确认后按该仓库规范处理。一次只处理当前功能，恢复时核对功能路径与本次目标。
- `absent` 且实施范围包含该项目时再 init。它从内置的官方 1.5.0 模板离线安装项目级核心技能与脚本，不下载依赖、不注册事件、不改全局设置、不提交 Git。无需运行全局 specify。
- `partial`、目录冲突或无写权限时不覆盖、不强制合并。先利用现有规范，必要时按[功能流程](feature.md)保留任务和证据，说明未启用的部分。已有旧版本的命令可能不同。
- 安装后只读取当前所需的项目技能。若当次会话尚未刷新技能目录，直接读项目 `.agents/skills/speckit-<步骤>/SKILL.md`，按文件执行。先检查项目脚本和扩展的作用范围。不要默认运行外部钩子、提交、部署、调用付费服务或再开一轮代理。

## 用原生步骤交付

1. 复用已有章程。仅在首次或项目原则改变时用 `$speckit-constitution`。提炼已确定的约束、依据和例外。生成的占位模板不算已确认章程。
2. 每个功能用 `$speckit-specify` 记录范围、用户故事、验收与排除项，已有规格则更新。关键歧义才用 `$speckit-clarify`。按需用 `$speckit-checklist` 检查高风险要求，尊重人工确认项。
3. `$speckit-plan`、`$speckit-tasks` 建立设计与任务。用 `$speckit-analyze` 对照章程、规格、方案和任务，先处理冲突。不要额外复制简版功能表。
4. 在授权范围内用 `$speckit-implement` 分阶段实现和验证。之后 `$speckit-converge` 对照实际实现追加遗漏任务，回到 implement 补齐。只要存在可修复的差距就处理，重复出现同一阻碍时查原因，不空转。核对真实测试证据，不把 Converged 当作业务方验收。
5. 跨会话只恢复当前规格、任务进度和必要代码，注明未验证、待业务确认或受阻项。已在项目文档中保留的内容用链接引用。

[官方 Codex 集成](https://github.com/github/spec-kit/blob/v1.5.0/docs/integrations/codex.md) · [工作流](https://github.com/github/spec-kit/blob/v1.5.0/docs/reference/agentic-sdd.md) · [已有工程](https://github.com/github/spec-kit/blob/v1.5.0/docs/how-to/existing-projects.md)
