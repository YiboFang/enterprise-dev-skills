import {mkdir,writeFile,access} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {parseArgs} from 'node:util';
const {values:v}=parseArgs({options:{record:{type:'boolean'},out:{type:'string'},skill:{type:'string'}}});
if(!v.record||!v.out)throw Error('Run node record.mjs --record --out NEW-DIR [--skill /path/to/skill]. Review changes before replacing fixtures.');
const root=v.skill?path.resolve(v.skill):fileURLToPath(new URL('../skills/enterprise-antd-ui/',import.meta.url));
const {prepare,command,readOfficial,adsGridUrl}=await import(pathToFileURL(path.join(root,'scripts/runtime.mjs')));
const dest=path.resolve(v.out);
await mkdir(dest,{recursive:false});
const meta={date:new Date().toISOString().slice(0,10),sources:{}};
async function save(name,source,data){
 const bytes=typeof data==='string'?data:JSON.stringify(data)+'\n';
 await writeFile(path.join(dest,name),bytes,{flag:'wx'});
 meta.sources[name]={source,sha256:createHash('sha256').update(bytes).digest('hex')};
}
for(const key of ['ant','ads']){
 const {cli}=await prepare(key,true);
 if(!cli)throw Error('Local audited CLI required: '+key);
 meta[key]=cli.version;
 const collect=async(name,args)=>{
  const output=command(cli,args);
  JSON.parse(output);
  await save(name+'.json',key+' '+args.join(' '),output);
 };
 if(key==='ant'){
   await collect('theme-ant',['design.md','--format','json']);
   for(const lang of ['zh','en'])for(const [id,...args] of [['layout','doc','Layout'],['grid','doc','Grid'],['sider','info','Layout'],['basic','demo','Grid','basic'],['gutter','demo','Grid','gutter']])
     await collect(id+'-'+lang,[...args,'--lang',lang,'--format','json']);
 }else{
   await collect('theme-ads',['token','--all','--json']);
   await collect('ads-layout',['batch','--json','--command','docs','layout','--command','component','Grid','--command','component','TopNav','--command','component','Dynamic table']);
 }
}
const endpoints={
 'ads-grid.txt':adsGridUrl,
 'ant-list.en.md':'ant-design/master/docs/spec/research-list.en-US.md',
 'ant-list.zh.md':'ant-design/master/docs/spec/research-list.zh-CN.md',
 'ant-article.en.md':'ant-design/master/docs/spec/visualization-page.en-US.md',
 'list.tsx.txt':'ant-design-pro/master/src/pages/list/card-list/index.tsx',
 'analysis.tsx.txt':'ant-design-pro/master/src/pages/dashboard/analysis/index.tsx'
};
for(const [name,ref] of Object.entries(endpoints)){
 const url=ref.startsWith('https:')?ref:'https://raw.githubusercontent.com/ant-design/'+ref;
 let src;
 for(let i=0;i<3;i++)try{src=await readOfficial(url);break}catch(e){if(i===2)throw e}
 if(name==='ads-grid.txt'){
   const candidates=src.match(/<table\b[^>]*>[\s\S]*?<\/table>/gi)?.filter(s=>s.includes('xxs'));
   if(candidates?.length!==1)throw Error('Review ADS grid');
   src=candidates[0].replace(/<(\/?\w+)\b[^>]*>/g,'<$1>');
 }
 await save(name,url,src);
 console.log(name,src.length);
}
await writeFile(path.join(dest,'sources.json'),JSON.stringify(meta,null,2)+'\n',{flag:'wx'});
console.log('Recorded',meta.ant,meta.ads,Object.keys(meta.sources).length);
