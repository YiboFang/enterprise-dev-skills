#!/usr/bin/env node
// Package in place without dependencies. Start a loopback session only with --serve.
import fs from 'node:fs';
import {createHash, randomUUID} from 'node:crypto';
import {parseArgs} from 'node:util';
import {resolve} from 'node:path';

const begin='<!--report-editor:v1-->', end='<!--/report-editor-->';
const blank='0'.repeat(64);
const sha=s=>createHash('sha256').update(s,'utf8').digest('hex');
function editor(html){
  const base=fs.readFileSync(new URL('../assets/report-editor.js',import.meta.url),'utf8')
    .replace('/*REPORT_COMPARE*/null',()=>fs.readFileSync(new URL('../assets/report-compare.js',import.meta.url),'utf8'));
  const useExtra=/<[a-z][^<>]*\sdata-report-(?:rich|calc|value)(?=[\s=>])/i.test(html);
  const asset=useExtra?base.replace('/*REPORT_EXTRAS*/null',()=>'\n'+fs.readFileSync(new URL('../assets/report-extras.js',import.meta.url),'utf8')):base;
  if(/<\/script/i.test(asset))fail('Unsafe inline script terminator');
  return asset;
}
const prefix='data-rpe-sha="';
const digest=s=>sha(s.replace(/(<script data-rpe-id="[a-f0-9-]{36}" )data-rpe-sha="[0-9a-f]{64}"/,'$1'+prefix+blank+'"'));
const fail=s=>{throw new Error(s)};

// Lex only explicit, well-formed HTML. Skip raw text, controls, scripts, shapes and opt-out regions.
// Paired comments let the editor patch the original UTF-8 file without serializing the live DOM.
function annotate(html) {
  const tags=/<!--[\s\S]*?-->|<![^>]*>|<\/?([a-z][\w:.-]*)(?:[^"'<>\s]|"[^"]*"|'[^']*'|\s)*>/gi;
  const raw=new Set('script style title textarea iframe noscript noembed'.split(' '));
  const skip=new Set('svg math canvas template button select option nav audio video object datalist pre code kbd samp'.split(' '));
  const empty=new Set('area base br col embed hr img input link meta param source track wbr'.split(' '));
  const stack=[];
  const result=[];
  let last=0,count=0,roots=0,tag;
  while((tag=tags.exec(html))){
    const token=tag[0], name=tag[1]?.toLowerCase(), parent=stack.at(-1);
    const value=html.slice(last,tag.index);
    if(parent?.edit && !value && tag.index===parent.start && /^(td|th|p)$/.test(parent.name) && token.toLowerCase()==='</'+parent.name+'>'){
      const k=++count;
      result.push('<!--rpe:'+k+'--><!--/rpe:'+k+'-->');
    } else if(parent?.edit && value.trim() && !value.includes('<')){
      result.push(value.replace(/^(\s*)([\s\S]*?)(\s*)$/,(_,left,text,right)=>{
        const k=++count;
        return left+'<!--rpe:'+k+'-->'+text+'<!--/rpe:'+k+'-->'+right;
      }));
    } else result.push(value);
    result.push(token);
    last=tags.lastIndex;
    if(!name)continue;
    if(token.startsWith('</')){
      const i=stack.map(x=>x.name).lastIndexOf(name);
      if(i>=0)stack.length=i;
      continue;
    }
    if(raw.has(name)){
      const close=new RegExp('</'+name+'\\s*>','ig');
      close.lastIndex=last;
      if(!close.exec(html))fail('Unclosed '+name);
      result.push(html.slice(last,close.lastIndex));
      last=tags.lastIndex=close.lastIndex;
      continue;
    }
    if(empty.has(name)||/\/\s*>$/.test(token))continue;
    const attrs=token.replace(/"[^"]*"|'[^']*'/g,'""');
    const root=/\sdata-report(?=[\s=>])/i.test(attrs);
    const block=parent?.block||skip.has(name)||/\s(?:data-report-ignore|data-report-calc|contenteditable|inert)(?=[\s=>])/i.test(attrs);
    if(root){
      if(!['body','main','article','section','div'].includes(name)||block)fail('Use data-report on a static report root');
      roots++;
    }
    stack.push({name,block,edit:!block&&(root||parent?.edit),start:last});
  }
  if(roots!==1)fail('Add data-report to exactly one report root (body, main or article)');
  if(!count)fail('No editable report text. Render the report as static HTML first.');
  result.push(html.slice(last));
  return {html:result.join(''),count};
}

// Read-only map for targeted edits. Never echo the document, inline assets or business data.
function inspect(src,editor,fields,bytes){
  const parts=[];
  const html=src.replace(/<!--[\s\S]*?-->|<(style|script)\b([^>]*)>([\s\S]*?)<\/\1\s*>/gi,(raw,tag,attrs,body,start)=>{
    if(tag&&parts.length<10)parts.push({tag,id:attrs.match(/\bid=["']([\w.-]{1,50})["']/i)?.[1],
      type:attrs.includes('data-ui-theme')?'theme':attrs.includes('application/json')?'json':undefined,
      line:src.slice(0,start).split('\n').length,chars:body.length});
    return ' ';
  });
  const count=re=>(html.match(re)||[]).length;
  return {bytes,editor,fields,roots:count(/\sdata-report(?=[\s=>])/gi),
    tables:count(/<table\b/gi),rows:count(/<tr\b/gi),cells:count(/<td\b/gi),controls:count(/<(?:button|input|select)\b/gi),
    ids:Array.from(html.matchAll(/<(?:main|article|section|button|input|select|table|nav)\b[^>]*?\sid=["']([\w.-]{1,40})["']/gi),m=>m[1]).slice(0,20),parts};
}
function applyTheme(html,file){
  const headEnd=html.search(/<\/head\s*>/i);
  const slot=/<style data-ui-theme>[\s\S]*?<\/style>/g;
  const head=html.slice(0,headEnd);
  if(headEnd<0||head.match(slot)?.length!==1||head.match(/<style data-ui-theme>/g)?.length!==1||
     /<style\b/i.test(head.match(slot)[0].slice(1)))fail('Use one <style data-ui-theme></style> inside head, before custom CSS');
  const css=fs.readFileSync(file,'utf8');
  if(!/\.css$/i.test(file)||!css.includes('--ui-primary:')||!css.includes('.biz')||/<\/style/i.test(css))fail('Pass CSS from ui.mjs html');
  const extras=fs.readFileSync(new URL('../assets/report.css',import.meta.url),'utf8');
  return head.replace(slot,()=>'<style data-ui-theme>'+css+'\n'+extras+'</style>')+html.slice(headEnd);
}

async function main(){
  const {values,positionals}=parseArgs({allowPositionals:true,options:{check:{type:'boolean'},inspect:{type:'boolean'},rebaseline:{type:'boolean'},css:{type:'string'},serve:{type:'boolean'},history:{type:'string'}}});
  if(positionals.length!==1||!/\.(?:html|htm)$/i.test(positionals[0])||Object.keys(values).filter(k=>k!=='history').length>1||
     values.css===''||values.history!==undefined&&(!values.serve||!values.history))fail('node scripts/report.mjs [--check | --inspect | --rebaseline | --css theme.css | --serve [--history directory]] <existing-report.html>');
  const file=resolve(positionals[0]),info=fs.lstatSync(file);
  if(!info.isFile()||info.nlink!==1)fail('Use a regular, unlinked report file');
  const bytes=fs.readFileSync(file);
  const source=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes);
  const original=values.css?applyTheme(source,values.css):source;
  const a=original.indexOf(begin),b=original.indexOf(end);
  if((a>=0||b>=0)&&(a<0||b<a||original.lastIndexOf(begin)!==a||original.lastIndexOf(end)!==b))fail('Ambiguous report editor markers');
  const old=a>=0?original.slice(a,b+end.length):'';
  const asset=editor(original.replace(old,''));
  const stamp=old.match(/data-rpe-sha="([a-f0-9]{64})"/)?.[1];
  const id=old.match(/data-rpe-id="([a-f0-9-]{36})"/)?.[1]||randomUUID();
  let shape=old.match(/data-rpe-shape="([a-f0-9]{64})"/)?.[1];
  const embed=hash=>begin+'<script data-rpe-id="'+id+'" '+prefix+hash+'" data-rpe-shape="'+shape+'">'+asset+'</script>'+end;
  const re=/<!--rpe:(\d+)-->([^<]*?)<!--\/rpe:\1-->/g;
  const chunks=Array.from(original.matchAll(re));
  const numbered=list=>list.length&&list.every((m,i)=>Number(m[1])===i+1);
  const template=s=>sha(s.replace(re,(_,k)=>'<!--rpe:'+k+'--><!--/rpe:'+k+'-->').trimEnd());
  const valid=shape&&stamp&&stamp===digest(original)&&old===embed(stamp)&&numbered(chunks);
  if(values.rebaseline&&(!shape||!stamp||old!==embed(stamp)||!numbered(chunks)||template(original.replace(old,''))!==shape))
    fail('Only text changes to the same packaged report can be rebaselined');
  if(values.inspect){console.log(JSON.stringify(inspect(original.replace(old,''),valid?'ready':old?'stale':'none',chunks.length,bytes.length)));return}
  if(/<style data-ui-theme>\s*<\/style>/i.test(original))fail('Empty data-ui-theme. Pass --css from ui.mjs html');
  if(values.serve){
    if(!valid)fail('Expected a report packaged by this release. Check or repackage the original first.');
    const {serve}=await import('./report-server.mjs');
    return serve({file,info,source,stamp,id,re,digest,history:values.history});
  }
  if(valid){console.log(JSON.stringify({status:'ready',fields:chunks.length}));return}
  if(values.check)fail('Report editor is missing, outdated, or does not match the current file');
  let src=original;
  if(old)src=(src.slice(0,a)+src.slice(b+end.length)).replace(re,'$2');
  if(/<script\b[^>]*\bdata-rpe-id=|<!--\/?rpe:\d+-->/i.test(src))fail('Conflicting editor markers');
  if(!/<meta\b[^>]*charset\s*=\s*["']?utf-8\b/i.test(src))fail('Declare UTF-8 in the HTML head');
  const report=values.rebaseline?{html:original.replace(old,''),count:chunks.length}:annotate(src);
  shape=template(report.html);
  const closing=/<\/body\s*>\s*(?:<\/html\s*>\s*)?$/i;
  if(!closing.test(report.html))fail('Use an explicit closing body tag');
  const staged=report.html.replace(closing,t=>embed(blank)+t);
  const next=staged.replace(embed(blank),()=>embed(digest(staged)));
  const result=Array.from(next.matchAll(re));
  if(!next.includes(embed(digest(next)))||result.length!==report.count||!numbered(result))fail('Editor integrity check failed');
  const tmp=file+'.'+randomUUID()+'.tmp';
  fs.writeFileSync(tmp,next,{encoding:'utf8',flag:'wx',mode:info.mode&0o777});
  try{
    if(fs.readFileSync(tmp,'utf8')!==next)fail('Report did not round-trip');
    if(!bytes.equals(fs.readFileSync(file)))fail('Report changed during preparation');
    fs.renameSync(tmp,file);
  }finally{if(fs.existsSync(tmp))fs.unlinkSync(tmp)}
  console.log(JSON.stringify({status:'installed',fields:report.count}));
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
