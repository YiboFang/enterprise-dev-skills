// Business intent only. Layout, widths, tokens and components remain system-specific.
const zh={
  "table": "查询表格。上方查询区，结果工具栏、表格、分页。字段多且需逐列比较时使用。筛选条件多且宽度足够时可用侧栏。",
  "list": "标准列表。逐项展示对象概览、状态、操作和详情入口。同类条目保持相同层级。",
  "search": "搜索列表。关键词入口优先，按需要接结果分类、筛选和列表。保留条件和返回位置。",
  "cards": "卡片列表。适合无固定顺序的条目，按内容宽度分栏，同级信息对齐。需要逐列比较时用 table。",
  "workbench": "工作台。按角色和频率放置待办、常用入口和核心数据，最常用任务在首屏。单一案件队列优先 table。",
  "form": "基础表单。简单任务平铺，标签和输入对齐，提示、校验贴近字段。",
  "steps": "分步表单。按线性任务安排进度、当前步骤、确认与结果，返回保留已填值。",
  "grouped": "分组表单。按语义拆组，组内按阅读顺序排布。整体提交时统一操作区和错误定位。",
  "detail": "基础详情。关联字段在一张卡片内分组，描述列表、分隔线和必要的明细表。",
  "approval": "单据详情。摘要、状态和操作集中，业务信息、审批流程和记录分区。高级详情示例只借鉴结构。",
  "advanced": "高级详情。以对象及关键状态为中心，复杂且相对独立的内容按主题分区或分签。",
  "dashboard": "指标大盘。最重要数据放首屏，按分析目的组织相关指标和图表，避免堆叠同义指标。",
  "analysis": "多维分析。先总览再分解，统一筛选范围，关键指标、维度对比与下钻明细相互对应。",
  "monitor": "监控。围绕同一主题，优先显示异常及关键指标，标注数据时间和状态。",
  "report": "数据报告。结论与口径在前，数据概览、图表、明细互相印证。文字报告仅借用相关数据模块。",
  "result": "结果页。明确说明结果、必要信息和下一步动作，避免重复提交。",
  "exception": "异常页。呈现准确状态、可理解的原因和可执行的恢复入口。按实际情况选状态。",
  "layout": "普通页面。按导航层级和内容宽度选左右或上下布局。优先采用已有项目外壳。"
};
const en={
  table:'Put filters above a comparison table. Keep row actions and pagination close to their records.',
  list:'Use a consistent order for the summary, status, actions and links in each list item.',
  search:'Lead with search. Keep filters and the return position when navigating to a result.',
  cards:'Use responsive cards for browsing. Use a table to compare many attributes.',
  workbench:'Prioritize frequent actions, important metrics and assigned tasks. Use a table for a single queue.',
  form:'Align labels and inputs. Keep validation close to the affected field.',
  steps:'Show progress, input, confirmation and outcome. Keep values when going back.',
  grouped:'Group related inputs and provide a way to jump to validation errors.',
  detail:'Group related attributes. Use descriptions and a table for line items.',
  approval:'Keep status and primary actions together. Separate the summary, review steps and history.',
  advanced:'Lead with the object and its status. Use sections or tabs for related sub-tasks.',
  dashboard:'Prioritize metrics that drive decisions. Avoid duplicating signals.',
  analysis:'Connect summary metrics, filters, breakdowns and drill-down views.',
  monitor:'Lead with exceptions, impact, actions and the timestamp of the data.',
  report:'Start with the finding and evidence. Align summary, charts and detail by period and unit.',
  result:'State the result, relevant details and next action. Prevent duplicate submission.',
  exception:'Give the actual status, a clear reason and an actionable way to recover.',
  layout:'Choose top or side navigation by depth and content width. Preserve the existing shell.'
};
export function guide(id,lang='zh'){
  return (lang==='en'?en:zh)[id];
}
export const commonPages=Object.freeze(Object.keys(zh));
