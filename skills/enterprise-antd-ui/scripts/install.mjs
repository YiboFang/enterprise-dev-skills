#!/usr/bin/env node
// Local install only. No Git changes. Dependencies are fetched separately on first use.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {binDir,skill,runtime,systems} from './runtime.mjs';
import {verifySkill} from './integrity.mjs';

const win=process.platform==='win32',id='enterprise-antd-ui';
const root=path.resolve(process.env.CODEX_HOME||path.join(os.homedir(),'.codex'));
const repo=path.join(root,'skills'), dest=path.join(repo,id);
const read=f=>fs.existsSync(f)?fs.readFileSync(f,'utf8'):'';
const marker='Managed by enterprise-antd-ui';
const args=process.argv.slice(2);
const quote=s=>"'"+s.split("'").join("'\\''")+"'";
const message=x=>process.stdout.write(x+'\n');
function verify(f){
 if(fs.lstatSync(f,{throwIfNoEntry:false})?.isSymbolicLink())throw new Error('Will not replace a symlink: '+f);
}
function update(p,data,mode){
 const tmp=p+'.tmp-'+process.pid;
 fs.writeFileSync(tmp,data,{flag:'wx',mode});
 fs.renameSync(tmp,p);
}
function run(){
 if(args.some(a=>!['--replace','--warm'].includes(a)))throw new Error('Usage: node scripts/install.mjs [--replace] [--warm]');
 const release=verifySkill(),node=runtime();
 const already=path.resolve(skill)===path.resolve(dest);
 const secondary=path.join(os.homedir(),'.agents','skills',id);
 if(!already&&fs.existsSync(secondary)&&path.resolve(secondary)!==path.resolve(dest))throw new Error('A second skill with this name already exists in .agents/skills.');
 if(!already&&fs.existsSync(dest)&&!args.includes('--replace'))throw new Error('Existing skill found. Use --replace to back it up and replace it.');
 if(!read(path.join(skill,'SKILL.md')).includes('name: '+id))throw new Error('Invalid skill');
 verify(dest);
 fs.mkdirSync(repo,{recursive:true});fs.mkdirSync(binDir,{recursive:true});
 const files=[];
 const entry=path.join(dest,'scripts','ui.mjs');
 for(const [name,s] of Object.entries(systems)){
   const bin=path.join(binDir,s.bin+(win?'.cmd':''));
   const prior=read(bin);
   if(prior&&!prior.includes(marker)&&!(name==='ant'&&prior.includes('base="$HOME/.local/share/ant-design-cli"')&&prior.includes('export NO_UPDATE_CHECK=1')&&args.includes('--replace'))){
     message('Unrelated command left untouched: '+bin);continue;
   }
   verify(bin);
   const flags=' query '+(name==='ads'?'--overseas ':'')+'-- ';
   const data=win?'@echo off\r\nrem '+marker+'\r\nnode "'+entry+'"'+flags+'%*\r\n':
     '#!/bin/sh\n# '+marker+'\nexec node '+quote(entry)+flags+'"$@"\n';
   if(data!==prior)files.push([bin,data,0o755]);
 }
 const needBackup=(!already&&fs.existsSync(dest))||files.some(([p])=>fs.existsSync(p));
 const backup=path.join(root,'backups',id+'-'+Date.now());
 if(needBackup)fs.mkdirSync(backup,{recursive:true,mode:0o700});
 const stage=path.join(root,'.'+id+'-install-'+process.pid);
 const journal=[];
 try{
   if(!already){
     fs.cpSync(skill,stage,{recursive:true,errorOnExist:true,force:false,filter:p=>{
       const rel=path.relative(skill,p);
       if(fs.lstatSync(p).isSymbolicLink())throw new Error('Unexpected symlink in package.');
       return !rel||['SKILL.md','INSTALL.md','LICENSE','release.json','references','agents','scripts','assets'].includes(rel.split(path.sep)[0]);
     }});
     if(fs.existsSync(dest)){
       const saved=path.join(backup,id);
       fs.renameSync(dest,saved);journal.push(()=>fs.renameSync(saved,dest));
     }
     fs.renameSync(stage,dest);journal.push(()=>fs.renameSync(dest,stage));
   }
   for(const [f,data,mode] of files){
     const before=fs.existsSync(f),saved=path.join(backup,path.basename(f));
     if(before)fs.copyFileSync(f,saved);
     update(f,data,mode);
     journal.push(()=>before?fs.copyFileSync(saved,f):fs.unlinkSync(f));
   }
 }catch(e){for(const revert of journal.reverse())revert();throw e}
 message('Skill '+release.version+': '+dest+'\nCLI directory: '+binDir+'\nNode: '+node);
 if(needBackup)message('Backup: '+backup);
}
try{
 run();
 if(args.includes('--warm')){
   const {prepare}=await import('./runtime.mjs');
   for(const which of ['ant','ads']){
     const {cli,sync,reason}=await prepare(which);
     message(JSON.stringify({which,sync,version:cli?.version,reason}));
     if(sync==='unverified')process.exitCode=2;
   }
 }
}catch(e){console.error(e.message);process.exitCode=1}
