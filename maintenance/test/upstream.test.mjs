import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fromCli} from '../../skills/enterprise-antd-ui/scripts/theme.mjs';
import {readLayout} from '../../skills/enterprise-antd-ui/scripts/layout.mjs';
import {parseGrid,lookupAds,readAdsLayout,pageGuide as adsGuide,validatePage as validAds} from '../../skills/enterprise-antd-ui/scripts/ads-layout.mjs';
import {pageGuide,validatePage as validAnt} from '../../skills/enterprise-antd-ui/scripts/pages.mjs';
import {commonPages} from '../../skills/enterprise-antd-ui/scripts/patterns.mjs';
const read=name=>readFileSync(new URL('./fixtures/'+name,import.meta.url),'utf8');
const json=id=>JSON.parse(read(id+'.json'));
const manifest=json('sources');
const header=json('theme-ant'), ads=json('theme-ads');
const antTheme=doc=>fromCli('ant',{doc});
test('check input origins and immutable samples',()=>{
 assert.equal(Object.keys(manifest.sources).length,19);
 for(const [file,m] of Object.entries(manifest.sources))assert.equal(createHash('sha256').update(read(file)).digest('hex'),m.sha256,file);
});
test('real themes match approved CSS byte for byte',()=>{
 for(const [system,data] of [['ant',header],['ads',ads]]){
   const out=fromCli(system,data);
   assert.deepEqual(out.missing,[]);
   assert.equal(out.root,readFileSync(new URL('../../skills/enterprise-antd-ui/assets/'+system+'.css',import.meta.url),'utf8'));
 }
});
test('unit arithmetic keeps units, rejects invalid and unsafe CSS',()=>{
 const value=x=>antTheme(header.doc.replace('unit: 4px','unit: '+x)).fields.md;
 assert.equal(value('4px'),'12px');
 assert.equal(value('0.25rem'),'0.75rem');
 assert.equal(value('.1rem'),'0.3rem');
 for(const bad of ['4invalid','4','0px','-2px','2em','1.0.2px','999px'])assert.throws(()=>value(bad));
 assert.throws(()=>antTheme(header.doc.replace("magenta: '#EB2F96'","magenta: 'url(bad)'")));
 assert.throws(()=>antTheme(header.doc.replace("magenta: '#EB2F96'","magenta: '{colors.magenta}'")),/Cyclic/);
});
test('missing optional values stay local and preserve new values',()=>{
 const theme=antTheme(header.doc.replace(/^\s*magenta:.*$/m,'').replaceAll('#1677FF','#010203'));
 assert.deepEqual(theme.missing,['series-6']);
 assert.equal(theme.fields['series-6'],'#EB2F96');
 assert.equal(theme.fields.primary,'#010203');
 const other=fromCli('ads',{...ads,data:ads.data.filter(x=>x.name!=='color.chart.categorical.6')});
 assert.deepEqual(other.missing,['series-6']);
 assert.equal(other.fields['series-6'],'#964AC0');
 assert.throws(()=>antTheme(header.doc.replace(/^\s*primary:.*$/m,'')));
 assert.throws(()=>fromCli('ads',{...ads,data:ads.data.filter(x=>x.name!=='color.text')}));
 for(const name of ['ant','ads'])assert.throws(()=>fromCli(name,{ok:true,data:{}}));
});
const serve=lang=>async(cli,args)=>{
 const part=({doc:{Layout:'layout',Grid:'grid'},info:{Layout:'sider'}})[args[0]]?.[args[1]]??args[2];
 assert.equal(args[args.indexOf('--lang')+1],lang);
 return read(part+'-'+lang+'.json');
};
for(const lang of ['zh','en'])test('CLI JSON to layout in '+lang,async()=>{
 const query=serve(lang);
 const v=await readLayout({},undefined,lang,query);
 assert.equal(v.warning,undefined);
 assert.deepEqual([v.px.top,v.px.displayTop,v.px.rail,v.px.md,v.px.xxxl,v.columns],[64,80,200,768,1920,24]);
 const changed=await readLayout({},undefined,lang,async(cli,args)=>(await query(cli,args)).replaceAll('大部分系统','新版').replaceAll('Top Navigation','Header'));
 assert.deepEqual(v.px,changed.px);
 const damaged=await readLayout({},undefined,lang,async(cli,args)=>args.includes('basic')?'{"code":null}':query(cli,args));
 assert.equal(damaged.sources.columns,'bundled');
 assert.notEqual(damaged.sources.rail,'bundled');
});
test('official ADS grid, layout batch, numeric spacing and failed envelopes',async()=>{
 const table=read('ads-grid.txt');
 const grid=parseGrid(table);
 assert.deepEqual(grid.xs,[480,6,12,16]);
 assert.deepEqual(grid.xl,[1768,12,16,32]);
 assert.throws(()=>parseGrid(table.replace('space.150','space.300')));
 const layout=await adsGuide('table',false,async()=>table);
 const tokens=fromCli('ads',ads).fields;
 const probe=async data=>readAdsLayout({},layout,tokens.sm,await lookupAds({},'table',async()=>JSON.stringify(data)));
 const result=await probe(json('ads-layout'));
 assert.deepEqual([result.layout.wide,result.layout.narrow,result.layout.base],[1296,864,8]);
 assert.equal(result.layout.warning,undefined);
 assert.equal(result.pattern.components.length,3);
 const err=await probe({ok:false,data:null});
 assert.ok(err.pattern.notice);
 assert.equal(err.layout.sources.widths,'bundled');
 assert.equal(err.layout.sources.base,'space.100');
});
test('real Pro list, columns and localized section extraction',async()=>{
 for(const lang of ['en','zh']){
   const guide=await pageGuide('cards',false,async p=>read(p.endsWith('.tsx')?'list.tsx.txt':'ant-list.'+lang+'.md'),lang);
   assert.equal(guide.source,'upstream',JSON.stringify(guide.issues));
   assert.ok(guide.officialExcerpt?.length>10);
   assert.ok(guide.proComponents.includes('List'));
   assert.equal(guide.proGridExample.listColumns.md,3);
   assert.equal(guide.proGridExample.listColumns.xl,4);
 }
 const details=await pageGuide('report',false,async p=>read(p.endsWith('.tsx')?'analysis.tsx.txt':'ant-article.en.md'),'en');
 assert.equal(details.source,'upstream');
 assert.equal(details.proGridExample.colSpans[0].xl,12);
 assert.match(details.officialExcerpt,/reports/);
});
test('live-looking but unparseable TSX is not marked as verified',async()=>{
 for(const tsx of ['<List grid={options} />','<Button />','<List grid={{md:3,xl:expression()}} />']){
  const v=await pageGuide('cards',false,async p=>p.endsWith('.tsx')?tsx:read('ant-list.zh.md'));
  assert.equal(v.source,'partial');
  assert.ok(v.issues.pro);
 }
});
test('all shared tasks keep intent and do not select system by language',async()=>{
 assert.equal(commonPages.length,18);
 for(const id of commonPages){
   validAnt(id);validAds(id);
   for(const lang of ['en','zh']){
     const ant=await pageGuide(id,true,undefined,lang),ads=await adsGuide(id,true,undefined,lang);
     assert.equal(ant.guide,ads.guide);assert.ok(ant.guide);
   }
 }
 for(const id of ['board','article']){validAds(id);assert.throws(()=>validAnt(id))}
});
