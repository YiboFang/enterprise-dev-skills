# 第三方资料与测试样本

前端原创部分的授权状态及 unslop 改编署名见[技能权利声明](skills/enterprise-antd-ui/LICENSE)。GitHub 仓库访问权限与对外分发许可分别管理。

## GitHub Spec Kit

[研发技能](skills/enterprise-dev-flow/)包含 [GitHub Spec Kit v1.5.0](https://github.com/github/spec-kit/tree/v1.5.0) 由官方工具生成的 Codex 核心模板，使用 Python 脚本模式。保留[MIT 许可证](distribution/LICENSE-Spec-Kit.txt)及模板内的原件。校验摘要见[套件清单](suite.json)，仅在明确初始化目标项目时展开。第三方许可只适用于相应材料。

## 运行时工具

- [Ant Design CLI](https://github.com/ant-design/ant-design-cli) 的基线包元数据声明 MIT。
- [Atlassian Design System CLI](https://atlaskit.atlassian.com/packages/design-system/ads-cli) 的基线包元数据声明 Apache-2.0。

工具和依赖在用户设备独立获取。各版本、完整性和本机依赖树参考值见[发布清单](skills/enterprise-antd-ui/release.json)。依赖包以各自条款为准。

## 维护样本

[样本索引](maintenance/test/fixtures/sources.json) 记录来源命令或 URL、版本、日期及文件 SHA-256。样本用于离线测试，不打入正式安装包。

| 样本 | 资料来源 |
| --- | --- |
| 组件 API、布局、示例、主题与设计章节 | [Ant Design](https://github.com/ant-design/ant-design) 及其 CLI |
| 列表、分析页 TSX 片段 | [Ant Design Pro](https://github.com/ant-design/ant-design-pro) |
| 网格表格、布局响应和令牌 | [Atlassian Design System](https://atlassian.design/foundations/grid) 及其 CLI |

上游文档、示例、商标和数据保留各自的权利。刷新样本时核对来源及适用条款，勿加入业务项目、客户文档、访问令牌或本机配置。
