// Prefer typed CLI fields. Numeric examples are read as data, never executed.
import {readFileSync} from 'node:fs';
import {commandAsync} from './runtime.mjs';
const bundled=()=>Object.fromEntries(Array.from(readFileSync(new URL('../assets/ant-layout.css',import.meta.url),'utf8')
  .matchAll(/\/\*(\w+)\*\/(\d+)px/g),m=>[m[1],Number(m[2])]));
const unique=values=>values.length&&new Set(values).size===1?values[0]:undefined;
const number=x=>/^\d{1,4}(?:px)?$/.test(String(x))?parseInt(x,10):undefined;
const pixels=line=>Array.from(line.matchAll(/(\d+)\s*px\b/gi),m=>Number(m[1]));
const formulas=s=>Array.from(s.matchAll(/(\d+)\s*\+\s*(\d+)\s*n\b/gi),m=>[+m[1],+m[2]]);
const rows=text=>text.split('\n').filter(l=>l.trim().startsWith('|')).map(l=>
  l.trim().replace(/\\\|/g,' ').split('|').slice(1).map(c=>c.replace(/[*\x60]/g,'').trim()));

export function parseAnt({doc='',grid='',info,basic='',gutter='',version}){
  const px=bundled(),sources={},warnings=[];
  const [major,minor]=(version||'').split('.').map(Number);
  if(version&&(major<6||major===6&&minor<3))delete px.xxxl;
  const fallback=(part,why)=>{sources[part]='bundled';warnings.push(part+': '+why)};
  // Two distinct pairs of header sizes in the size section. Reject extra or ambiguous pairs.
  const sizes=doc.split(/\{#size\}/)[1]?.split(/\n#{1,4}\s/)[0]||doc;
  const pairs=sizes.split('\n').filter(l=>/^\s*[-*+]\s/.test(l)).map(pixels)
    .filter(p=>p.length===2&&p[0]>=p[1]&&p[1]>=24&&p[0]<=256).sort((a,b)=>a[0]-b[0]);
  if(pairs.length===2&&pairs[1][0]>pairs[0][0]&&pairs[1][1]>pairs[0][1]){
    [[px.top,px.sub],[px.displayTop,px.displaySub]]=pairs;
    sources.headers='Layout size pairs';
  }else fallback('headers','ambiguous size pairs');

  const props=info?.subComponentProps?.['Layout.Sider'];
  const api=Array.isArray(props)?props.filter(p=>p?.name==='width').map(p=>number(p.default)):[];
  const table=rows(doc).filter(r=>r[0]==='width').map(r=>number(r[3]));
  const rail=unique([...api,...table].filter(n=>n!==undefined));
  if(rail>=64&&rail<=1024){
    px.rail=rail;
    sources.rail=api.includes(rail)?'Layout.Sider.width':'Layout width row';
  }else fallback('rail','missing or conflicting Sider width');
  const step=unique(formulas(sizes).filter(([n])=>n===px.rail).map(([,n])=>n));
  if(sources.rail!=='bundled'&&step>0&&step<=64)sources.sider='Layout formula';
  else fallback('sider','width increment unavailable');

  const tableRows=rows(grid);
  const map=Array.from(doc.matchAll(/^\s*['"]?(sm|md|lg|xl|xxl|xxxl)['"]?\s*:\s*['"]?(\d+)px['"]?/gm));
  const keys=['sm','md','lg','xl','xxl',...('xxxl' in px?['xxxl']:[])];
  const values=[],used=new Set();
  for(const k of keys){
    const nums=tableRows.filter(r=>r[0]===k).flatMap(r=>pixels(r[1]||''));
    const alt=map.filter(m=>m[1]===k).map(m=>+m[2]);
    if(nums.length)used.add('Grid rows');
    if(alt.length)used.add('Layout map');
    values.push(unique([...nums,...alt]));
  }
  if(values.every((n,i)=>Number.isSafeInteger(n)&&n>(i?values[i-1]:239)&&n<=4096)){
    keys.forEach((k,i)=>{px[k]=values[i]});
    sources.breakpoints=[...used].join(' + ');
  }else fallback('breakpoints','invalid, incomplete or conflicting thresholds');

  const sums=Array.from(basic.matchAll(/<Row\b[^>]*>([\s\S]*?)<\/Row>/g),m=>
    Array.from(m[1].matchAll(/<Col\b[^>]*\bspan\s*=\s*\{\s*(\d+)\s*\}/g),v=>+v[1]).reduce((a,b)=>a+b,0));
  if(sums.length>=2&&unique(sums)===24)sources.columns='Grid basic spans';
  else fallback('columns','24-column recipe not confirmed');
  const f=formulas(gutter);
  if(f.length===1&&f[0][0]===16&&f[0][1]===8)sources.gutter='Grid gutter formula';
  else fallback('gutter','recipe changed or missing');
  const count=Object.values(sources).filter(s=>s==='bundled').length;
  return {source:count===0?'antd doc Layout + Grid':count===Object.keys(sources).length?'bundled':'mixed',
    px,columns:24,sider:px.rail+'+'+(sources.sider==='bundled'?8:step)+'n',gutter:'16+8n',sources,
    warning:warnings.length?warnings.join('; '):undefined};
}

export async function readLayout(cli,version,lang='zh',query=commandAsync){
  if(!cli)return {...parseAnt({version}),warning:'No Ant CLI. Using the bundled layout.'};
  async function read(...args){
    try{return JSON.parse(await query(cli,[...args,'--lang',lang,'--format','json',...(version?['--version',version]:[])]))}
    catch{return {}}
  }
  const str=v=>typeof v==='string'?v:'';
  const [layout,grid,info,basic,gutter]=await Promise.all([read('doc','Layout'),read('doc','Grid'),
    read('info','Layout'),read('demo','Grid','basic'),read('demo','Grid','gutter')]);
  return parseAnt({version,doc:str(layout?.doc),grid:str(grid?.doc),info,basic:str(basic?.code),gutter:str(gutter?.description)});
}
