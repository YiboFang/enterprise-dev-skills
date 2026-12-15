// Explicit, foreground-only editing of ONE trusted, already packaged HTML file.
// The browser sends numbered text changes. It cannot choose a path or send a replacement document.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {randomBytes,randomUUID} from 'node:crypto';

const escape=value=>value.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const invalid=code=>{throw Object.assign(new Error('Request refused'),{status:code})};
const capacity=2*1024*1024;
export function serve({file,info,source,stamp,id,re,digest,history}){
  const folder=fs.realpathSync(path.dirname(file));
  const target=path.join(folder,path.basename(file));
  const route='/report/'+randomBytes(32).toString('hex')+'/';
  const host='127.0.0.1';
  let address,deadline;
  if(history){
    const dir=path.resolve(history);
    if(!fs.existsSync(dir))fs.mkdirSync(dir,{mode:0o700});
    if(!fs.lstatSync(dir).isDirectory())throw Error('History must be a dedicated directory, not a link.');
    history=fs.realpathSync(dir);
    if(history===folder)throw Error('Keep history separate from the report directory.');
  }
  // A comparison reads the same inode. Only changes to marked text or final whitespace are eligible.
  let reviewed;
  const mask=s=>s.replace(re,(_,k)=>'<!--rpe:'+k+'--><!--/rpe:'+k+'-->')
    .replace(/(data-rpe-id="[a-f0-9-]{36}" data-rpe-sha=")[a-f0-9]{64}"/,'$1"').trimEnd();
  function disk(){
    try{
      const s=fs.lstatSync(target);
      if(!s.isFile()||s.nlink!==1||s.dev!==info.dev||s.ino!==info.ino)invalid(409);
      const raw=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(fs.readFileSync(target));
      if(raw!==source&&mask(raw)!==mask(source))invalid(409);
      return raw;
    }catch{invalid(409)}
  }
  function current(expected=source){
    try{
      const s=fs.lstatSync(target);
      if(!s.isFile()||s.nlink!==1||s.dev!==info.dev||s.ino!==info.ino||
        !fs.readFileSync(target).equals(Buffer.from(expected)))invalid(409);
    }catch{invalid(409)}
  }
  function commit(data){
    if(data?.id!==id||typeof data.revision!=='string'||(data.revision!==stamp&&data.revision!==reviewed))invalid(409);
    const base=data.revision===stamp?source:disk();
    if(base!==source&&digest(base)!==data.revision)invalid(409);
    if(!Array.isArray(data.edits)||!data.edits.length||Object.keys(data).length!==3)invalid(400);
    const changes=new Map();
    for(const pair of data.edits){
      if(!Array.isArray(pair)||pair.length!==2||typeof pair[0]!=='string'||!/^[1-9]\d*$/.test(pair[0])||
        typeof pair[1]!=='string'||changes.has(pair[0])||pair[1].includes('\0'))invalid(400);
      changes.set(pair[0],pair[1]);
    }
    current(base);
    const patched=base.replace(re,(block,k)=>{
      if(!changes.has(k))return block;
      const text=escape(changes.get(k));
      changes.delete(k);
      return '<!--rpe:'+k+'-->'+text+'<!--/rpe:'+k+'-->';
    });
    if(changes.size)invalid(400);
    const next=digest(patched);
    const attr='<script data-rpe-id="'+id+'" data-rpe-sha="';
    const prev=base.match(/<script data-rpe-id="[a-f0-9-]{36}" data-rpe-sha="([a-f0-9]{64})"/)?.[1];
    const html=patched.replace(attr+prev+'"',attr+next+'"');
    if(digest(html)!==next||!html.includes(attr+next+'"'))invalid(500);
    const tmp=path.join(folder,'.report-'+randomUUID()+'.tmp');
    fs.writeFileSync(tmp,html,{encoding:'utf8',flag:'wx',mode:0o600});
    try{
      if(!fs.readFileSync(tmp).equals(Buffer.from(html)))invalid(500);
      if(history){
        if(fs.realpathSync(history)!==history)invalid(409);
        const name=Date.now()+'-'+id+'-'+stamp.slice(0,12)+'.html';
        fs.writeFileSync(path.join(history,name),base,{flag:'wx',mode:0o600});
      }
      fs.chmodSync(tmp,info.mode&0o777);
      current(base);
      fs.renameSync(tmp,target);
      reviewed=undefined;source=html;stamp=next;info=fs.lstatSync(target);
      current();
    }finally{if(fs.existsSync(tmp))fs.unlinkSync(tmp)}
    return {revision:stamp,id};
  }
  const stop=()=>{clearTimeout(deadline);server.close();server.closeAllConnections()};
  const renew=()=>{clearTimeout(deadline);deadline=setTimeout(stop,20*60*1000);deadline.unref()};
  const server=http.createServer({requestTimeout:15000,headersTimeout:10000},async(req,res)=>{
    const reply=(code,content='',type='text/plain')=>{
      res.writeHead(code,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store',
        'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cross-Origin-Resource-Policy':'same-origin',
        'Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"});
      res.end(content);
    };
    try{
      if(req.headers.host!==address||req.socket.remoteAddress!==host)invalid(403);
      if(req.method==='GET'&&req.url===route){current();renew();return reply(200,source,'text/html')}
      if(req.method!=='POST'||![route+'save',route+'review'].includes(req.url))invalid(404);
      if(req.headers.origin!=='http://'+address||req.headers['x-report-editor']!=='1'||
        req.headers['content-type']!=='application/json')invalid(403);
      if(!req.headers['content-length']||+req.headers['content-length']>capacity)invalid(413);
      const chunks=[];let length=0;
      for await(const chunk of req){
        length+=chunk.length;
        if(length>capacity)invalid(413);
        chunks.push(chunk);
      }
      let data;
      try{data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)))}catch{invalid(400)}
      if(req.url===route+'review'){
        if(data?.id!==id||Object.keys(data).length!==1)invalid(400);
        const raw=disk();
        reviewed=digest(raw);
        renew();return reply(200,raw);
      }
      const result=commit(data);
      renew();reply(200,JSON.stringify(result),'application/json');
    }catch(e){reply(e.status||500)}
  });
  server.on('error',err=>{console.error('Local report session: '+err.code);stop();process.exitCode=1});
  for(const signal of ['SIGINT','SIGTERM'])process.once(signal,stop);
  server.listen(0,host,()=>{
    address=host+':'+server.address().port;
    renew();
    console.log('http://'+address+route);
  });
}
