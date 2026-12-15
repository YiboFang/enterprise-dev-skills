#!/usr/bin/env node
// Offline fixtures only. No third-party CLI, package installation, network or writes.
import assert from 'node:assert/strict';
import {parseAnt} from './layout.mjs';
import {pageGuide as antGuide} from './pages.mjs';
import {parseAdsDimensions,parseGrid,pageGuide as adsGuide} from './ads-layout.mjs';

const points={sm:590,md:780,lg:990,xl:1210,xxl:1650,xxxl:1970};
const grid=Object.entries(points).reverse().map(([k,n])=>'| '+k+' | ≥ '+n+' px |').join('\n');
const doc=['## Layout {#size}','* Label B 90px / 60px','- Label A 70 px / 50px','- 216 + 8 n',
  '## API','| width | custom | value | 216 |','md: "780px"'].join('\n');
const data={grid,doc,info:{subComponentProps:{'Layout.Sider':[{name:'width',default:216}]}},
  basic:'<Row><Col span={24}/></Row><Row><Col span={6}/><Col span={18}/></Row>',gutter:'(16+8n) px'};
const ant=parseAnt(data);
assert.equal(ant.warning,undefined);
assert.deepEqual(ant.px,{top:70,sub:50,displayTop:90,displaySub:60,rail:216,...points});
assert.equal(ant.sider,'216+8n');
assert.equal(parseAnt({...data,info:undefined}).sources.rail,'Layout width row');
assert.equal(parseAnt({...data,version:'5.27.0'}).px.xxxl,undefined);
assert.equal(parseAnt({...data,info:{subComponentProps:{'Layout.Sider':{}}}}).px.rail,216);
const degraded=options=>Object.entries(parseAnt({...data,...options}).sources)
  .filter(([,source])=>source==='bundled').map(([field])=>field);
assert.deepEqual(degraded({doc:doc.replace('780px','720px')}),['breakpoints']);
assert.deepEqual(degraded({grid:grid.replace('xxxl','new')}),['breakpoints']);
assert.deepEqual(degraded({doc:doc.replace('90px','?')}),['headers']);
assert.deepEqual(degraded({doc:doc.replace('| 216 |','| 224 |')}),['rail','sider']);
assert.deepEqual(degraded({basic:data.basic.replace('{18}','{17}')}),['columns']);
assert.deepEqual(degraded({gutter:'(32 + 4n)'}),['gutter']);
assert.equal(parseAnt({}).source,'bundled');

const widths='| X | Fixed narrow | 900 px |\n| Other | Fixed-wide | 1400px |';
const ads=parseAdsDimensions(widths,'0.5rem');
assert.equal(ads.warning,undefined);
assert.equal(ads.narrow,900);
assert.equal(ads.wide,1400);
assert.equal(parseAdsDimensions(widths+'\n| Fixed Wide | 1401px |','8px').sources.widths,'bundled');
assert.equal(parseAdsDimensions(widths,'1rem').sources.base,'bundled');
const rows=[['xxs','320–479px',2],['xs','480–767px',6],['s','768–1023px',6],
  ['m','1024–1439px',12],['l','1440–1767px',12],['xl','1768+px',12]];
const header='<tr><th>外边距</th><th>Key</th><th>Range</th><th>N</th><th>列间距</th></tr>';
const html=list=>'<table>'+header+list.map(([k,r,n])=>'<tr><td>'+(n===12?'space.400 (32px)':'space.200 (16px)')+
  '</td><td><code>'+k+'</code></td><td>'+r+'</td><td>'+n+'</td><td>'+
  (n===12?'space.200 (16px)':'space.150 (12px)')+'</td></tr>').join('')+'</table>';
const table=html([...rows].reverse());
assert.deepEqual(parseGrid(table).m,[1024,12,16,32]);
assert.deepEqual(parseGrid(table.replace('外边距','Margins').replace('列间距','Gaps')).xxs,[320,2,12,16]);
for(const bad of [html(rows.slice(1)),table+table,table.replace('1024','1028'),table.replace('400 (32','400 (24'),
    table.replace('>xl<','>l<'),table.replace('列间距','Changed')])assert.throws(()=>parseGrid(bad));
const failed=async()=>{throw Error('fixture failure')};
const plan=await adsGuide('table',false,failed);
assert.ok(plan.notice);
assert.equal(plan.gridSource,'bundled');
assert.equal((await adsGuide('layout',false,async()=>table)).gridSource,'atlassian.design');
const english=await antGuide('table',false,failed,'en');
assert.equal(english.source,'bundled');
assert.match(english.guide,/filters/i);
assert.doesNotMatch(english.spec,/-cn#/);
const englishLive=await antGuide('table',false,async url=>url.endsWith('.en-US.md')?
  '## Query {#template-query-table}\nUse multiple fields.':'<ProTable />','en');
assert.equal(englishLive.source,'upstream');
assert.deepEqual(englishLive.proComponents,['ProTable']);
assert.equal(english.issues.spec,'request failed');
const guide=s=>antGuide('report',false,async url=>url.endsWith('.en-US.md')?s:'<GridContent />','en');
const changes='#### Data Details\nReports in detail.\n### Next\nOther.';
assert.equal((await guide(changes)).officialExcerpt,'Reports in detail.');
assert.equal((await guide(changes+'\n'+changes)).issues.spec,'missing or ambiguous section');
assert.equal((await guide('#### Other\nOther.')).source,'partial');
console.log('PASS offline Ant/ADS data, changed labels, missing and conflicting fields, localized guides, fallback detection');
