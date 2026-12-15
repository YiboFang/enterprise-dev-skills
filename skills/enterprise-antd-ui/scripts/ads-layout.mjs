import {guide} from './patterns.mjs';
import {commandAsync,adsGridUrl,readOfficial} from './runtime.mjs';

// Local task names select an ADS grid and relevant components. They are not Atlassian templates.
const topics={
  layout:'Grid', table:'Dynamic table', list:'Stack', search:'TextField', cards:'Box',
  workbench:'PageHeader', form:'Form', steps:'ProgressTracker', grouped:'FormSection',
  detail:'Heading', approval:'Lozenge', advanced:'Tabs', dashboard:'MetricText',
  analysis:'Dynamic table', monitor:'SectionMessage', report:'Heading', article:'Heading',
  board:'Inline', result:'SectionMessage', exception:'EmptyState'
};
export function validatePage(id) {
  if(!Object.hasOwn(topics,id))throw new Error('ADS --page '+Object.keys(topics).join('|'));
}
const keys=['xxs','xs','s','m','l','xl'];
// [minimum viewport px, column count, gutter px, margin px], 16px root.
// Official ADS Grid table. The current CLI prints <BreakpointsTable /> instead of its rows.
const snapshot={xxs:[320,2,12,16],xs:[480,6,12,16],s:[768,6,12,16],
  m:[1024,12,16,32],l:[1440,12,16,32],xl:[1768,12,16,32]};
const space={4:'xs',8:'sm',12:'md',16:'lg',24:'xl',32:'xxl'};

// Read table cells by their key and unit. Ignore unrelated markup and prose.
const clean=s=>s.replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/gi,' ').replace(/&ndash;|&#8211;|&mdash;/gi,'-').replace(/\s+/g,' ').trim();
const cells=(row,tag)=>Array.from(row.matchAll(new RegExp('<'+tag+'\\b[^>]*>([\\s\\S]*?)<\\/'+tag+'>','gi')),m=>clean(m[1]));
function spacePx(s){
  const m=s?.match(/^space\.(\d{3,4})\s*\(\s*(\d+)\s*px\s*\)$/i);
  if(!m||!space[m[2]]||+m[1]*8!==+m[2]*100)throw Error('Unknown ADS space token or value');
  return +m[2];
}
export function parseGrid(html){
  const text=html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,'');
  const candidates=[];
  for(const [table] of text.matchAll(/<table\b[^>]*>[\s\S]*?<\/table>/gi)){
    const rows=Array.from(table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi),m=>m[1]);
    const head=rows.map(row=>cells(row,'th')).find(h=>h.length>=5);
    if(!head)continue;
    const column=re=>{
      const indices=head.flatMap((t,i)=>re.test(t)?[i]:[]);
      return indices.length===1?indices[0]:-1;
    };
    const gutter=column(/\b(?:gutters?|gaps?)\b|列间距|槽宽/i);
    const margin=column(/\bmargins?\b|外边距|页边距/i);
    if(gutter<0||margin<0||gutter===margin)continue;
    const data=rows.map(row=>cells(row,'td')).filter(r=>r.length);
    if(!data.some(r=>r.includes('xxs')))continue;
    if(data.length!==keys.length)throw Error('Incomplete ADS grid table');
    const grid={};
    let next;
    for(const [i,key] of keys.entries()){
      const matches=data.filter(r=>r.includes(key));
      if(matches.length!==1)throw Error('Missing or duplicate ADS breakpoint');
      const row=matches[0];
      const ranges=row.map(t=>t.match(/^(\d{3,4})\s*(?:px)?\s*(?:[-–—]\s*(\d{3,4})|\+)\s*px$/i)).filter(Boolean);
      const cols=row.filter(t=>/^\d{1,2}$/.test(t));
      if(row.length!==head.length||ranges.length!==1||cols.length!==1)throw Error('Ambiguous ADS grid cells');
      const [,start,end]=ranges[0];
      if(+start<240||+start>4096||+cols[0]<1||+cols[0]>24||(next!==undefined&&next!==+start)||
          (i===keys.length-1?end!==undefined:end===undefined||+end<+start))throw Error('Invalid ADS grid ranges');
      next=+end+1;
      grid[key]=[+start,+cols[0],spacePx(row[gutter]),spacePx(row[margin])];
    }
    candidates.push(grid);
  }
  if(candidates.length!==1)throw Error('Expected one complete ADS grid table');
  return candidates[0];
}
export async function pageGuide(id,local,read=readOfficial,lang='zh'){
  validatePage(id);
  const mode=id==='board'?'fluid':['report','article'].includes(id)?'fixed-narrow':'fixed-wide';
  const plan={id,mode,grid:snapshot,gridSource:'bundled',guide:guide(id,lang)??(id==='board'?
    (lang==='en'?'Keep status lanes and item actions visible.':'按状态分列，保留条目和操作。'):
    (lang==='en'?'Lead with the topic and primary text.':'按主题与正文顺序阅读。'))};
  if(local)return plan;
  try{
    plan.grid=parseGrid(await read(adsGridUrl));
    plan.gridSource='atlassian.design';
  }catch(e){plan.notice='ADS grid unverified: '+e.message.split('\n')[0].slice(0,100)}
  return plan;
}
export function parseAdsDimensions(doc,token){
  const ws={wide:1296,narrow:864,base:8},sources={},warnings=[];
  const rows=String(doc||'').split('\n').filter(l=>l.trim().startsWith('|')).map(l=>
    l.split('|').map(t=>t.replace(/[*_\x60]/g,'').trim()));
  const widths=['wide','narrow'].map(k=>{
    const choices=rows.filter(r=>r.some(t=>new RegExp('^fixed[- ]'+k+'\\b','i').test(t)))
      .flatMap(r=>r.map(t=>t.match(/^(\d{3,4})\s*px$/i)).filter(Boolean));
    return choices.length===1?+choices[0][1]:0;
  });
  if(widths[0]>widths[1]&&widths[1]>=320&&widths[0]<=4096){
    [ws.wide,ws.narrow]=widths;sources.widths='ADS layout table';
  }else{sources.widths='bundled';warnings.push('missing or ambiguous fixed-width rows')}
  const base=String(token||'').match(/^(\d+(?:\.\d+)?)(rem|px)$/i);
  if(base&&+base[1]*(base[2].toLowerCase()==='rem'?16:1)===8)sources.base='space.100';
  else {sources.base='bundled';warnings.push('incompatible space.100 token')}
  return {...ws,sources,warning:warnings.length?warnings.join('; '):undefined};
}
export async function lookupAds(cli,id,query=commandAsync){
  if(!cli)return {};
  const names=[...new Set(['Grid','TopNav',topics[id]])];
  try{
    const result=JSON.parse(await query(cli,['batch','--json','--command','docs','layout',
      ...names.flatMap(name=>['--command','component',name])]));
    if(!result?.ok||!Array.isArray(result.data))throw Error('Unexpected ADS response');
    const [doc,...details]=result.data.map(item=>item.status==='success'&&item.response?.data);
    const components=details.map(c=>c?.name&&c.package?.startsWith('@atlaskit/')?c.name+' '+c.package:null).filter(Boolean);
    return {doc,components,notice:components.length===names.length?undefined:'Check available components for this version.'};
  }catch{return {notice:'CLI layout and component lookup failed.'}}
}
export function readAdsLayout(cli,plan,token,lookup){
  const {id,mode,grid,gridSource,notice}=plan;
  const pattern={id,guide:plan.guide,spec:adsGridUrl,nav:'https://atlassian.design/components/navigation-system/layout/examples',component:topics[id]};
  if(lookup?.components)pattern.components=lookup.components;
  if(lookup?.notice)pattern.notice=lookup.notice;
  const sizes=parseAdsDimensions(lookup?.doc,token);
  const layout={source:!cli?'bundled':sizes.warning?'mixed':'ads-cli layout + space.100',gridSource,mode,...sizes,
    viewport:'[min px, columns, gutter px, margin px]',grid,notice};
  layout.maxWidth=mode==='fluid'?null:mode==='fixed-narrow'?layout.narrow:layout.wide;
  return {layout,pattern};
}
// Emit scoped CSS using ADS space tokens, matching viewport changes even with the side nav open.
export function gridCss(layout) {
  const {wide,narrow,maxWidth,grid}=layout;
  const width=n=>n?n+'px':'none';
  const lines=['.biz .ads-grid { max-width:'+width(maxWidth)+' }',
    '.biz .ads-grid[data-width="fixed-wide"] { max-width:'+width(wide)+' }',
    '.biz .ads-grid[data-width="fixed-narrow"] { max-width:'+width(narrow)+' }',
    '.biz .ads-grid[data-width="fluid"] { max-width:none }'];
  let span='var(--ads-cols)';
  for (const key of keys) {
    const [start,cols,gap,margin]=grid[key];
    span='var(--'+key+','+span+')';
    const body='.biz .ads-grid { --ads-cols:'+cols+'; --ads-gap:var(--ui-'+space[gap]+'); --ads-margin:var(--ui-'+space[margin]+') } '+
      '.biz .ads-grid > * { --ads-span:'+span+' }';
    lines.push(key==='xxs'?body:'@media (min-width:'+start+'px) { '+body+' }');
  }
  lines.push('@media screen and (width < '+grid.m[0]+'px) {',
    '.biz .ads-shell > :is(.ads-sidenav,.ads-panel) { display:none }',
    '.biz .ads-shell > :is(.ads-sidenav,.ads-panel)[data-open="true"] { display:block; position:fixed; inset-block:var(--ads-top,56px) 0; max-width:100%; z-index:10; box-shadow:var(--ui-overlay-shadow) }',
    '.biz .ads-sidenav { inset-inline-start:0 } .biz .ads-panel { inset-inline-end:0 }','}',
    '@media screen and (width < '+grid.xs[0]+'px) {',
    '.biz { --ui-title:1.25rem } .biz :is(input,select,textarea).field { font-size:1rem }',
    '.biz :is(.field,.btn) { min-height:2.5rem }','}');
  return lines.join('\n')+'\n';
}
