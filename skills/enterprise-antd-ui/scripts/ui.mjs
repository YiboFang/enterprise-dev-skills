#!/usr/bin/env node
// Default route is Ant Design. Only an explicit --overseas selects ADS.
import fs from 'node:fs';
import path from 'node:path';
import {systems,prepare,theme,snapshot,projectVersion,pass,policy} from './runtime.mjs';
import {releaseInfo} from './integrity.mjs';
import {css} from './theme.mjs';
import {parseArgs} from 'node:util';

async function main() {
 const [mode,...args]=process.argv.slice(2);
 const i=args.indexOf('--');
 const tail=i<0?[]:args.slice(i+1);
 const {values:v}=parseArgs({args:i<0?args:args.slice(0,i),options:{
   overseas:{type:'boolean'},local:{type:'boolean'},offline:{type:'boolean'},css:{type:'string'},version:{type:'string'},page:{type:'string'},
   lang:{type:'string'},strict:{type:'boolean'},refresh:{type:'boolean'}
 }});
 if(v.refresh&&(v.local||v.offline||policy()!=='latest')||!['app','html','query','sync'].includes(mode)||v.css&&mode!=='html'||v.version&&(mode!=='app'||v.overseas)||i>=0&&mode!=='query'||
    (v.page!==undefined||v.lang!==undefined||v.strict)&&!['app','html'].includes(mode)||!['en','zh',undefined].includes(v.lang)){
   throw new Error('ui.mjs app|html|sync|query [--overseas] [--page pattern] [--lang zh|en] [--strict] [--local|--offline|--refresh] [--css file.css] [--version projectVersion] [-- args]');
 }
 const which=v.overseas?'ads':'ant';
 const local=!!(v.local||v.offline||policy()!=='latest');
 const pages=v.page===undefined?null:await import(v.overseas?'./ads-layout.mjs':'./pages.mjs');
 if(pages)pages.validatePage(v.page);
 const project=mode==='app'&&which==='ant'?(v.version||projectVersion('antd')):null;
 if(project&&!/^\d+\.\d+\.\d+(?:[-+][\w.+-]+)?$/.test(project))throw new Error('Pass an exact project antd version');
 // Start native layout and theme requests as soon as the CLI is ready, even while docs are in flight.
 const prep=prepare(which,local,!!v.refresh);
 const docs=pages?.pageGuide(v.page,local,undefined,v.lang);
 const lookup=pages&&!v.overseas?import('./layout.mjs'):null;
 const design=pages?prep.then(async({cli})=>{
   const [tokens,geometry]=await Promise.all([
     cli?theme(cli,true).catch(error=>({error})):null,
     v.overseas?pages.lookupAds(cli,v.page):(await lookup).readLayout(cli,project,v.lang)
   ]);
   return {tokens,geometry};
 }):null;
 const [{cli,sync,reason,checkedAt},pattern,work]=await Promise.all([prep,docs,design]);
 const release=releaseInfo();
 const diagnostics=[],fallback=[];
 const result={schema:1,skillVersion:release.version,system:which,package:systems[which].name,version:cli?.version||null,sync,reason,checkedAt,diagnostics};
 function issue(code,level,detail,isFallback=true){
   diagnostics.push({code,level,detail});
   if(isFallback)fallback.push(code);
 }
 if(sync==='unverified')issue('npm.latest','warning',reason);
 if(sync==='missing')issue('cli.missing','warning','No CLI in the local cache');
 if(sync==='disabled')issue('cli.disabled','info','CLI disabled by policy',false);
 if(sync==='cached')issue('npm.cached','info',checkedAt,false);
 if(mode==='query'){
   if(!cli)throw new Error('No local '+result.package+' available. '+(reason||''));
   if(sync==='unverified')console.error('Latest version not verified; using local '+cli.version+'. '+reason);
   pass(cli,tail);
   return;
 }
 if(mode==='sync'){
   if(fallback.length)result.fallbacks=fallback;
   console.log(JSON.stringify(result));
   if(!cli||sync==='unverified')process.exitCode=2;
   return;
 }
 let root,space100;
 if(cli)try{
   const values=work?work.tokens:theme(cli);
   if(values.error)throw values.error;
   const t=values.fields;
   if(values.missing.length)issue('theme.optional','warning',values.missing.join(', '));
   root=values.root;
   if(v.overseas)space100=t.sm;
   result.source=which==='ant'?'antd design.md':'ads-cli token --all';
   result.defaults={primary:t.primary,background:t.bg,text:t.text,fontSize:t.base,radius:t.radius};
 }catch(e){result.warning=String(e.message).slice(0,150)}
 let adsGrid;
 if(pattern&&v.overseas){
   const info=pages.readAdsLayout(cli,pattern,space100,work.geometry);
   result.layout=info.layout;
   result.pattern=info.pattern;
   if(v.css)adsGrid=pages.gridCss(info.layout);
 }else if(pattern){
   result.pattern=pattern;
   result.layout=work.geometry;
 }else{
   result.layoutHint='For page layout use --page (see references/'+(v.lang==='en'?'en':which)+'.md). Skip for component-only work.';
 }
 const expected=local?'info':'warning';
 if(!root)issue('theme',cli?'warning':expected,result.warning||'Bundled theme');
 if(result.layout){
   const parts=Object.entries(result.layout.sources).filter(([,src])=>src==='bundled').map(([k])=>'layout.'+k);
   if(parts.length){
     fallback.push(...parts);
     issue('layout.fallback',cli?'warning':expected,result.layout.warning||parts.join(', '),false);
   }
   if(result.layout.gridSource==='bundled')issue('layout.grid',expected,result.layout.notice||'Bundled grid');
 }
 if(pattern&&which==='ant'&&pattern.source!=='upstream'){
   const issues=pattern.issues;
   issue('pattern.'+pattern.source,expected,issues?Object.entries(issues).map(([k,v])=>k+': '+v).join(', '):'Bundled page guide');
 }
 if(result.pattern?.notice)issue('components','warning',result.pattern.notice);
 if(fallback.length){
   result.fallbacks=fallback;
   result.snapshotDate=release.snapshotDate;
   const msg='Unverified or bundled: '+fallback.join(', ');
   if(v.strict){
     issue('strict.fallback','error','No CSS written',false);
     console.log(JSON.stringify(result));console.error(msg+' (strict, no CSS written)');process.exitCode=1;return;
   }
   if(diagnostics.some(d=>d.level==='warning'))console.error(msg+' (snapshot '+result.snapshotDate+')');
 }
 if(mode==='html'){
   if(v.page==='report')result.reportEditor=v.lang==='en'?'See references/en.md. Use data-ui-theme and data-report for standalone editable reports. Skip for apps, read-only files and review.':'独立报告按 references/report.md 预留 data-ui-theme 和 data-report。report.mjs 已内置校验。系统网页、只读和仅评审跳过。';
   if(!root)result.source='bundled '+which+' fallback';
   if(v.css){
     if(path.extname(v.css)!=='.css')throw new Error('Use a fresh .css file');
     fs.writeFileSync(v.css,css(which,root,result.layout?.px,adsGrid),{flag:'wx'});
     result.css=v.css;
   }
 }else if(which==='ant'){
   result.project=project;
   result.reference=cli?snapshot(cli,result.project):null;
   if(result.project&&result.project!==result.reference)result.notice='Check installed types. CLI snapshot differs.';
 }else{
   result.projectTokens=projectVersion('@atlaskit/tokens');
   result.referenceTokens=null;
   if(cli)try{
     result.referenceTokens=JSON.parse(fs.readFileSync(path.join(cli.folder,'node_modules/@atlaskit/tokens/package.json'),'utf8')).version;
   }catch{}
   if(result.projectTokens&&result.projectTokens!==result.referenceTokens)result.notice='Check installed Atlaskit types and tokens.';
 }
 if(result.notice)issue('project.version','warning',result.notice,false);
 console.log(JSON.stringify(result));
}
main().catch(e=>{
 if(['html','app','sync'].includes(process.argv[2]))console.log(JSON.stringify({schema:1,diagnostics:[{code:'request.failed',level:'error',detail:e.message}]}));
 console.error(e.message);process.exitCode=1;
});
