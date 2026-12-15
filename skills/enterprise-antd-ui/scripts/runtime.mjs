// User-local CLI cache. Only stable versions of these two registry packages are eligible.
import fs from 'node:fs';
import {execFile,spawnSync} from 'node:child_process';
import {promisify} from 'node:util';
const exec=promisify(execFile);
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {fromCli,css} from './theme.mjs';
import {verifyLock,matchPin,releaseInfo,verifySkill} from './integrity.mjs';

const {join,dirname,resolve}=path;
const REG='https://registry.npmjs.org/';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const exists=fs.existsSync;
const home=os.homedir();
const local=join(home,'.local','share');
const stable=v=>typeof v==='string' && /^\d+\.\d+\.\d+$/.test(v);
export const binDir=join(home,'.local','bin');
export const skill=dirname(dirname(fileURLToPath(import.meta.url)));
export const systems={
 ant:{name:'@ant-design/cli',bin:'antd',base:join(local,'ant-design-cli'),args:['--cli-version']},
 ads:{name:'@atlaskit/ads-cli',bin:'ads-cli',base:join(local,'atlassian-design-cli'),args:['--version']}
};
export function runtime(){
 const [major,minor]=process.versions.node.split('.').map(Number);
 if(major>22 || (major===22&&minor>=12) || (major===20&&minor>=19))return process.execPath;
 const app='/Applications/ChatGPT.app/Contents/Resources/node';
 if(process.platform==='darwin'&&exists(app))return app;
 throw new Error('Use Node 22.12+ or Node 20.19+ with npm.');
}
function npmJS(){
 const dirs=[dirname(process.execPath),dirname(fs.realpathSync(process.execPath)),join(home,'.local','bin'),...process.env.PATH.split(path.delimiter)];
 for(const dir of dirs){
   if(!path.isAbsolute(dir))continue;
   for(const p of [join(dir,'npm'),join(dir,'node_modules/npm/bin/npm-cli.js'),join(dir,'../lib/node_modules/npm/bin/npm-cli.js')]){
     if(exists(p)&&path.basename(fs.realpathSync(p))==='npm-cli.js')return fs.realpathSync(p);
   }
 }
 throw new Error('npm-cli.js not found. Install Node with npm.');
}
export function policy(){
 const value=process.env.ENTERPRISE_UI_CLI??'latest';
 if(!['latest','pinned','disabled'].includes(value))throw Error('Invalid ENTERPRISE_UI_CLI. Choose latest, pinned or disabled.');
 return value;
}
const childEnv={...Object.fromEntries(Object.entries(process.env).filter(([k])=>
 /^(PATH|HOME|SYSTEMROOT|COMSPEC|LOCALAPPDATA|APPDATA|USERPROFILE|TMP|TEMP|TMPDIR|LANG|LC_ALL|TZ)$/i.test(k))),
 NO_UPDATE_CHECK:'1',NO_COLOR:'1'};
function run(file,args,cwd,timeout=16000,env=childEnv){
 const r=spawnSync(file,args,{cwd,encoding:'utf8',env,timeout,maxBuffer:12*1024*1024,windowsHide:true});
 if(r.error)throw r.error;
 if(r.status!==0)throw new Error(path.basename(file)+' exit '+r.status+' '+(r.stderr||r.stdout||'').trim().slice(-180));
 return r.stdout.trim();
}
// Only public npm metadata and allowlisted design resources. No redirects or credentials.
export const adsGridUrl='https://atlassian.design/foundations/grid';
export async function readOfficial(url) {
 if(policy()!=='latest')throw Error('Remote lookups disabled by CLI policy');
 if(url!==adsGridUrl&&!Object.values(systems).some(s=>url===REG+s.name.replace('/','%2f')+'/latest') &&
    !/^https:\/\/raw\.githubusercontent\.com\/ant-design\/(?:ant-design\/master\/docs\/spec\/[a-z-]+\.(?:zh-CN|en-US)\.md|ant-design-pro\/master\/src\/pages\/[a-z0-9/-]+\/index\.tsx)$/.test(url)){
   throw new Error('Invalid official resource');
 }
 const limit=url===adsGridUrl?1024*1024:256*1024;
 const until=Date.now()+5000;
 let response;
 try{
   response=await fetch(url,{redirect:'error',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(5000)});
 }catch(e){
   // curl also supports environments where network access requires the system proxy.
   const remaining=until-Date.now();
   if(remaining<200)throw Error('Official lookup timed out');
   const {stdout}=await exec(process.platform==='win32'?'curl.exe':'curl',
     ['-q','--fail','-sS','--proto','=https','--max-time',String(remaining/1000),'--max-filesize',String(limit),
      '--header','Cache-Control: no-cache',url],{cwd:skill,timeout:remaining,maxBuffer:limit,windowsHide:true});
   return stdout;
 }
 if(!response.ok)throw new Error('HTTP status '+response.status);
 const chunks=[];
 let size=0;
 for await (const part of response.body) {
   if((size+=part.length)>limit)throw new Error('Official response too large');
   chunks.push(part);
 }
 return Buffer.concat(chunks).toString('utf8');
}
export async function release(which){
 const sys=systems[which],url=REG+sys.name.replace('/','%2f')+'/latest';
 const raw=await readOfficial(url);
 const x=JSON.parse(raw);
 if(x.name!==sys.name||!stable(x.version)||!/^sha512-[A-Za-z0-9+/]{86}==$/.test(x.dist?.integrity)||!x.dist?.tarball?.startsWith(REG+sys.name+'/-/'))throw new Error('Unexpected npm release metadata.');
 return {version:x.version,integrity:x.dist.integrity};
}
function identify(which,folder){
 const {name,bin}=systems[which],pkg=join(folder,'node_modules',name);
 const info=read(join(pkg,'package.json'));
 const file=typeof info.bin==='string'?info.bin:info.bin?.[bin];
 if(!file||info.name!==name||!stable(info.version))throw new Error('CLI package metadata changed');
 const entry=resolve(pkg,file);
 if(!entry.startsWith(pkg+path.sep)||!exists(entry)||!fs.realpathSync(entry).startsWith(fs.realpathSync(pkg)+path.sep)||
    !fs.realpathSync(pkg).startsWith(fs.realpathSync(folder)+path.sep))throw new Error('No valid CLI entry');
 return {which,version:info.version,folder,pkg,entry};
}
export function current(which){
 const {base}=systems[which];
 if(exists(join(base,'active.json'))){
   const {version,integrity,lockSha256}=read(join(base,'active.json'));
   if(!stable(version)||!integrity)throw Error('Invalid active CLI record');
   const cli=identify(which,join(base,'releases',version));
   if(cli.version!==version)throw Error('Active CLI version mismatch');
   return {...cli,expected:integrity,lockSha256};
 }
 // Support earlier installations of this skill.
 for(const path of [join(base,'current'),base]){
   try{return identify(which,path)}catch{}
 }
 return null;
}
export function command(cli,args){
 return run(runtime(),[cli.entry,...args],cli.folder);
}
// Bound process fan-out for page work. Isolated CLI processes receive only the same small environment.
const waiting=[];
const parallel=Math.min(os.availableParallelism(),3);
let active=0;
export async function commandAsync(cli,args){
 if(active>=parallel)await new Promise(res=>waiting.push(res));
 else active++;
 try{
   const {stdout}=await exec(runtime(),[cli.entry,...args],{cwd:cli.folder,env:childEnv,encoding:'utf8',
     timeout:16000,maxBuffer:12*1024*1024,windowsHide:true});
   return stdout.trim();
 }catch(e){throw Error('Design CLI request failed: '+(e.code??'unknown'))}
 finally{if(waiting.length)waiting.shift()();else active--}
}
export function theme(cli,asyncMode=false){
 const args=cli.which==='ads'?['token','--all','--json']:['design.md','--format','json'];
 const parse=s=>fromCli(cli.which,JSON.parse(s));
 return asyncMode?commandAsync(cli,args).then(parse):parse(command(cli,args));
}
function validate(which,folder,meta){
 const sys=systems[which];
 const cli=identify(which,folder);
 verifyLock(cli,sys.name,meta.integrity);
 if(cli.version!==meta.version||command(cli,sys.args)!==meta.version)throw new Error('CLI version mismatch');
 const payload=theme(cli);
 css(which,payload.root);
 const x=JSON.parse(command(cli,which==='ads'?['component','Button','--json']:['info','Button','--format','json']));
 if(which==='ads'?x.data?.package!=='@atlaskit/button':!x.props?.length)throw new Error('Component test failed');
 return cli;
}

// Keep the active, preceding and pinned releases. Remove only caches marked by us.
function trimCaches(which,keep){
 const {base,name}=systems[which],parent=join(base,'releases');
 if(fs.lstatSync(parent).isSymbolicLink())return;
 for(const item of fs.readdirSync(parent,{withFileTypes:true})){
   if(!item.isDirectory()||!stable(item.name)||keep.includes(item.name))continue;
   const dir=join(parent,item.name);
   try{
     const stamp=read(join(dir,'.enterprise-ui-cache.json'));
     if(stamp.name!==name||stamp.version!==item.name||read(join(base,'active.json')).version!==keep[0])continue;
     if(fs.readdirSync(dir).some(f=>!['.enterprise-ui-cache.json','package.json','package-lock.json','node_modules'].includes(f)))continue;
     fs.rmSync(dir,{recursive:true,force:true});
   }catch{}
 }
}

// Do not scan on design calls. Only our own interrupted installers are eligible.
function cleanStages(base,name){
 for(const d of fs.readdirSync(base,{withFileTypes:true})){
   if(!d.isDirectory()||!/^stage-[a-zA-Z0-9]{6}$/.test(d.name))continue;
   const dir=join(base,d.name);
   try{
     const marker=join(dir,'.ui-stage.json'),m=read(marker);
     if(!fs.lstatSync(marker).isFile()||m.name!==name||m.stage!==d.name||
        !Number.isSafeInteger(m.pid)||m.pid<1||Date.now()-fs.statSync(marker).mtimeMs<86400000)continue;
     try{process.kill(m.pid,0);continue}catch(e){if(e.code!=='ESRCH')continue}
     if(fs.readdirSync(dir).some(x=>!['.ui-stage.json','package','active.json'].includes(x)))continue;
     fs.rmSync(dir,{recursive:true,force:true});
   }catch{}
 }
}
function install(which,meta){
 const {base,name}=systems[which];
 const parent=join(base,'releases'),dest=join(parent,meta.version);
 fs.mkdirSync(parent,{recursive:true});
 cleanStages(base,name);
 const stage=fs.mkdtempSync(join(base,'stage-'));
 try{
   fs.writeFileSync(join(stage,'.ui-stage.json'),JSON.stringify({name,stage:path.basename(stage),pid:process.pid}),{flag:'wx',mode:0o600});
   if(!exists(dest)){
     const candidate=join(stage,'package');
     fs.mkdirSync(candidate);
     fs.writeFileSync(join(candidate,'package.json'),'{"private":true}');
     const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>/^(PATH|HOME|SYSTEMROOT|COMSPEC|LOCALAPPDATA|APPDATA|USERPROFILE|TMP|TEMP|TMPDIR|HTTPS?_PROXY|NO_PROXY|LANG|NPM_CONFIG_CACHE|SSL_CERT_FILE|NODE_EXTRA_CA_CERTS)$/i.test(k)));
     const args=[npmJS(),'install','--prefix',candidate,'--registry='+REG,'--userconfig='+join(stage,'empty-npmrc'),
       '--ignore-scripts','--no-fund','--no-audit','--no-update-notifier','--package-lock=true','--save-exact',
       '--maxsockets=5','--prefer-offline','--fetch-retries=1','--fetch-timeout=120000',name+'@'+meta.version];
     try{run(runtime(),args,candidate,420000,env)}catch(e){
       if(!/ETIMEDOUT|EIDLETIMEOUT|ECONNRESET|timeout|EAI_AGAIN/i.test(e.message))throw e;
       run(runtime(),args,candidate,420000,env);
     }
     validate(which,candidate,meta);
     fs.writeFileSync(join(candidate,'.enterprise-ui-cache.json'),JSON.stringify({name,version:meta.version}),{flag:'wx'});
     try{fs.renameSync(candidate,dest)}catch(e){if(!exists(dest))throw e;validate(which,dest,meta)}
   }else validate(which,dest,meta);
   const live=identify(which,dest),previous=current(which)?.version;
   const ptr=join(stage,'active.json');
   const {lockSha256}=verifyLock(live,name,meta.integrity);
   fs.writeFileSync(ptr,JSON.stringify({...meta,lockSha256,activatedAt:new Date().toISOString(),skillVersion:releaseInfo().version}));
   fs.renameSync(ptr,join(base,'active.json'));
   if(previous&&previous!==meta.version)try{trimCaches(which,[meta.version,previous,releaseInfo().baseline[which].version])}catch{}
   return live;
 }finally{fs.rmSync(stage,{recursive:true,force:true})}
}
// Successful checks expire immediately by default. Only transport failures have a short retry delay.
function recent(base){
 try{return read(join(base,'last-check.json'))}catch{return {}}
}
function recordCheck(base,item){
 if(!exists(base))return;
 const file=join(base,'last-check.json'),tmp=file+'.'+process.pid+'.tmp';
 try{
   fs.writeFileSync(tmp,JSON.stringify({...item,at:Date.now()}),{mode:0o600,flag:'wx'});
   fs.renameSync(tmp,file);
 }catch{} // A read-only cache must not cause a second network attempt.
}
export async function prepare(which,localOnly=false,refresh=false){
 const mode=policy(),sys=systems[which];
 if(mode==='disabled')return {cli:null,sync:'disabled',reason:'External design CLIs disabled'};
 if(mode==='pinned'){
   const pin=verifySkill().baseline[which];
   if(!stable(pin?.version))throw Error('Invalid version pin');
   const dir=join(sys.base,'releases',pin.version);
   if(!exists(dir))throw Error('Pinned CLI unavailable: '+sys.name+'@'+pin.version);
   const cli=identify(which,dir);
   matchPin(cli,sys.name,pin);
   return {cli,sync:'pinned'};
 }
 const old=current(which);
 if(old)verifyLock(old,sys.name,old.expected);
 if(localOnly)return {cli:old,sync:old?'local':'missing'};
 const ttl=Number(process.env.ENTERPRISE_UI_TTL_HOURS??0);
 if(!Number.isFinite(ttl)||ttl<0||ttl>24)throw Error('ENTERPRISE_UI_TTL_HOURS must be 0..24');
 const last=old?recent(sys.base):{},age=Date.now()-last.at;
 const fallback=e=>({cli:old,sync:'unverified',reason:String(e.message).replace(/\s+/g,' ').slice(0,160)});
 if(!refresh&&old&&Number.isSafeInteger(last.at)&&age>=0){
   if(last.error&&age<30000)return fallback(Error('Recent network failure; retry with --refresh'));
   if(ttl&&age<ttl*3600000&&last.version===old.version&&old.expected&&last.integrity===old.expected)
     return {cli:old,sync:'cached',checkedAt:new Date(last.at).toISOString()};
 }
 let meta;
 try{meta=await release(which)}catch(e){
   if(old&&/timeout|timed out|fetch failed|connection|HTTP status (?:429|5\d\d)|curl:/i.test(e.message))
     recordCheck(sys.base,{error:true});
   return fallback(e)
 }
 if(old?.version===meta.version){
   verifyLock(old,sys.name,meta.integrity);
   if(ttl||last.error)recordCheck(sys.base,meta);
   return {cli:old,sync:'verified'};
 }
 try{
   const cli=install(which,meta);
   if(ttl||last.error)recordCheck(sys.base,meta);
   return {cli,sync:'updated'};
 }catch(e){return fallback(e)}
}
export function pass(cli,args){
 const child=spawnSync(runtime(),[cli.entry,...args],{stdio:'inherit',env:childEnv});
 if(child.error)throw child.error;
 process.exitCode=child.status??1;
}
export function snapshot(cli,version){
 try{
   const parse=v=>v.split('.').map(Number), versions=read(join(cli.pkg,'data','versions.json'));
   const [maj,min]=parse(version||'0.0.0');
   const list=Object.values(versions).flatMap(v=>Object.values(v)).filter(stable)
     .filter(v=>!maj||(parse(v)[0]===maj&&parse(v)[1]<=min));
   return list.sort((a,b)=>{const x=parse(a),y=parse(b);return y[0]-x[0]||y[1]-x[1]||y[2]-x[2]})[0]||null;
 }catch{return null}
}
export function projectVersion(name){
 let dir=process.cwd();
 while(true){
   const p=join(dir,'node_modules',name,'package.json');
   if(exists(p))return read(p).version;
   if(dir===dirname(dir))return null;
   dir=dirname(dir);
 }
}
