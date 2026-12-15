// Official source paths only. No project paths, page content or user text leave the machine.
import {readOfficial} from './runtime.mjs';

// Each record links a specific design-pattern section to a related Pro example.
// The local notes are task guidance. Example choices are not extra requirements.
import {guide as guidance} from './patterns.mjs';
const patterns={
  table:['research-list','template-query-table','table-list'],
  list:['research-list','template---standard-list','list/basic-list'],
  search:['research-list','template---search-list','list/search'],
  cards:['research-list','template-card-list','list/card-list'],
  workbench:['research-workbench','template---workbench','dashboard/workplace'],
  form:['research-form','template---basic-form','form/basic-form'],
  steps:['research-form','template---basic-step-form','form/step-form'],
  grouped:['research-form','template---grouped-form','form/advanced-form'],
  detail:['detail-page','basic-detail-template','profile/basic'],
  approval:['detail-page','document-detail-templates','profile/advanced'],
  advanced:['detail-page','advanced-detail-template','profile/advanced'],
  dashboard:['visualization-page','indicator-dashboards','dashboard/analysis'],
  analysis:['visualization-page','multi-dimension-analytics','dashboard/analysis'],
  monitor:['visualization-page','template-monitor','dashboard/monitor'],
  report:['visualization-page','data-details','dashboard/analysis'],
  result:['research-result','template---basic-result-page','result/success'],
  exception:['research-exception','error-page','exception/404'],
  layout:['layout','adaptation',null]
};

export function validatePage(id) {
  if(!Object.hasOwn(patterns,id))throw new Error('Choose --page '+Object.keys(patterns).join('|'));
}

const readPublic=path=>readOfficial('https://raw.githubusercontent.com/ant-design/'+path);

function excerpt(markdown,anchor,english) {
  if(typeof markdown!=='string')return '';
  // English Markdown often leaves IDs to the renderer. Accept an exact, unique auto-slug.
  const headings=Array.from(markdown.matchAll(/^(#{1,6})[ \t]+([^\r\n]+)/gm));
  const wanted=headings.filter(([,level,title])=>{
    const explicit=title.match(/\{#([^}]+)\}/);
    if(explicit)return explicit[1]===anchor;
    return english&&title.trim().toLowerCase().replace(/\s/g,'-')===anchor;
  });
  if(wanted.length!==1)return '';
  const h=wanted[0],next=headings.find(m=>m.index>h.index&&m[1].length<=h[1].length);
  const section=markdown.slice(h.index+h[0].length,next?.index);
  const start=english?/^(?:- )?[A-Za-z]/:/^(?:- )?[\u4e00-\u9fff]/;
  return section.split('\n').map(s=>s.trim()).filter(line=>start.test(line)&&!/[<>]|https?:/.test(line))
    .join(' ').slice(0,160);
}
function components(tsx) {
  const names=tsx.matchAll(/<(PageContainer|GridContent|ProLayout|ProTable|ProForm|StepsForm|Descriptions|Table|List|Card|Form|Row|Col|Statistic|Button|Drawer|Steps|Result|Input\.Search|FooterToolbar|Tabs|Space|Divider|Segmented|Alert|Badge)(?=[\s<>/])/g);
  return [...new Set(Array.from(names,m=>m[1]))].slice(0,12);
}
// Only literal numeric settings are examples. List counts are not Col spans.
function exampleGrid(tsx) {
  if(typeof tsx!=='string')return;
  const list=tsx.match(/\bgrid\s*=\s*\{\s*\{([^{}]{1,400})\}\s*\}/)?.[1];
  const values=matches=>Object.fromEntries(Array.from(matches,m=>[m[1],Number(m[2])])
    .filter(([,n])=>n>0&&n<=24));
  if(list&&list.trim().replace(/,$/,'').split(',').every(t=>/^\s*(?:gutter|xs|sm|md|lg|xl|xxl|xxxl)\s*:\s*\d{1,3}\s*$/.test(t))){
    const listColumns=values(list.matchAll(/\b(xs|sm|md|lg|xl|xxl|xxxl):\s*(\d{1,2})\b/g));
    if(Object.keys(listColumns).length)return {gutter:Number(list.match(/\bgutter:\s*(\d{1,3})\b/)?.[1])||undefined,listColumns};
  }
  const gutters=[...new Set(Array.from(tsx.matchAll(/<Row\b[^>]{0,260}\bgutter=\{(\d{1,3})\}/g),m=>Number(m[1])))];
  const examples=new Set();
  for(const [tag] of tsx.matchAll(/<Col\b[^>]{0,500}>/g)){
    const spans=values(tag.matchAll(/\b(span|xs|sm|md|lg|xl|xxl|xxxl)=\{(\d{1,2})\}/g));
    if(Object.keys(spans).length)examples.add(JSON.stringify(spans));
    if(examples.size===4)break;
  }
  if(gutters.length||examples.size)return {gutters:gutters.slice(0,3),colSpans:[...examples].map(x=>JSON.parse(x))};
}

export async function pageGuide(id,local,read=readPublic,lang='zh') {
  validatePage(id);
  const [doc,anchor,example]=patterns[id];
  const guide=guidance(id,lang);
  const english=lang==='en';
  const spec='ant-design/master/docs/spec/'+doc+(english?'.en-US.md':'.zh-CN.md');
  const pro=example&&'ant-design-pro/master/src/pages/'+example+'/index.tsx';
  const result={id,kind:doc.startsWith('research-')?'探索':doc==='layout'?'全局样式':'设计模式',guide,
    spec:'https://ant.design/docs/spec/'+doc+'-cn#'+anchor,
    pro:pro?'https://github.com/ant-design/'+pro.replace('/master/','/blob/master/'):undefined};
  if(english)Object.assign(result,{kind:doc.startsWith('research-')?'Exploration':doc==='layout'?'Global style':'Pattern',
    spec:'https://ant.design/docs/spec/'+doc+'#'+anchor});
  if(local)return {...result,source:'bundled'};
  const [article,code]=await Promise.allSettled([read(spec),pro?read(pro):null]);
  if(article.status==='fulfilled')result.officialExcerpt=excerpt(article.value,anchor,english)||undefined;
  if(code.status==='fulfilled'&&typeof code.value==='string'&&code.value){
    result.proComponents=components(code.value);
    result.proGridExample=exampleGrid(code.value);
  }
  const expected={table:['ProTable','Table'],cards:['List','Card'],list:['List','ProTable']}[id];
  const recognized=expected?expected.some(name=>result.proComponents?.includes(name)):result.proComponents?.some(x=>x!=='Button');
  const needGrid=id==='cards'||(typeof code.value==='string'&&/\bgrid\s*=\s*\{/.test(code.value));
  const gridOK=!needGrid||!!result.proGridExample?.listColumns;
  const ok=!!result.officialExcerpt, demo=!pro||(recognized&&gridOK);
  result.source=ok&&demo?'upstream':ok||result.proComponents?.length?'partial':'bundled';
  if(!ok||!demo){
    const why=(source,changed)=>source.status==='rejected'?
      (/timed out|timeout|\(28\)/i.test(source.reason?.message||'')?'timeout':'request failed'):changed;
    result.issues={};
    if(!ok)result.issues.spec=why(article,'missing or ambiguous section');
    if(!demo)result.issues.pro=why(code,recognized&&!gridOK?'grid values unavailable':'expected components not recognized');
  }
  return result;
}
