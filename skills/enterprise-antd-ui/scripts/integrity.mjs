// Local verification only. Compare the archive digest through a trusted channel first.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
export const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
export const releaseInfo=()=>read(path.join(root,'release.json'));
export function verifySkill(){
  const meta=releaseInfo(),pending=new Set(Object.keys(meta.files));
  function visit(dir){
    for(const item of fs.readdirSync(dir,{withFileTypes:true})){
      const file=path.join(dir,item.name),key=path.relative(root,file).split(path.sep).join('/');
      if(item.isSymbolicLink())throw Error('Unexpected skill link: '+key);
      if(item.name==='.DS_Store'&&item.isFile())continue;
      if(item.isDirectory()){visit(file);continue}
      if(!item.isFile())throw Error('Unexpected skill entry: '+key);
      if(key==='release.json'||key==='ChatGPT-web.txt')continue;
      if(!pending.delete(key)||hash(fs.readFileSync(file))!==meta.files[key])throw Error('Skill file mismatch: '+key);
    }
  }
  visit(root);
  if(pending.size)throw Error('Missing skill file: '+[...pending][0]);
  return meta;
}
export function treeHash(dir){
  const top=fs.realpathSync(dir),sum=createHash('sha256');
  function scan(parent){
    for(const name of fs.readdirSync(parent).sort()){
      const f=path.join(parent,name),key=path.relative(top,f).split(path.sep).join('/');
      const stat=fs.lstatSync(f);
      if(stat.isDirectory()){scan(f);continue}
      let record;
      if(stat.isSymbolicLink()){
        if(!fs.realpathSync(f).startsWith(top+path.sep))throw Error('External CLI link: '+key);
        record=['link',key,fs.readlinkSync(f)];
      }else if(stat.isFile())record=['file',key,hash(fs.readFileSync(f))];
      else throw Error('Invalid CLI cache entry');
      sum.update(JSON.stringify(record)+'\n');
    }
  }
  scan(top);
  return sum.digest('hex');
}
export function verifyLock(cli,name,expected){
  const bytes=fs.readFileSync(path.join(cli.folder,'package-lock.json'));
  const lockSha256=hash(bytes);
  if(cli.lockSha256&&cli.lockSha256!==lockSha256)throw Error('Active lockfile changed: '+name);
  const lock=JSON.parse(bytes).packages,main=lock['node_modules/'+name];
  if(main?.version!==cli.version||!main?.integrity||expected&&main.integrity!==expected)
    throw Error('CLI version or integrity mismatch: '+name);
  const deps=[];
  for(const [key,r] of Object.entries(lock)){
    if(!key)continue;
    if(!key.startsWith('node_modules/')||!r.resolved?.startsWith('https://registry.npmjs.org/')||
       !/^sha512-[A-Za-z0-9+/]{86}==$/.test(r.integrity)||!r.version)
      throw Error('Unverified npm package: '+key);
    deps.push({name:r.name||key.split('node_modules/').at(-1),version:r.version,license:r.license||'NOASSERTION',
      integrity:r.integrity,url:r.resolved});
  }
  return {name,version:cli.version,integrity:main.integrity,lockSha256,dependencies:deps.length,deps};
}
export function matchPin(cli,name,pin){
  if(!cli||pin.name!==name||cli.version!==pin.version)throw Error('Pinned CLI unavailable: '+name+'@'+pin.version);
  const info=verifyLock(cli,name,pin.integrity);
  if(info.lockSha256!==pin.lockSha256||treeHash(path.join(cli.folder,'node_modules'))!==pin.treeSha256)
    throw Error('CLI files differ from the recorded baseline: '+name);
  return info;
}
