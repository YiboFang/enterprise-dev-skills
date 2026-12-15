#!/usr/bin/env node
// No package code or network access is needed to inspect the local release.
import {parseArgs} from 'node:util';
import path from 'node:path';
import {verifySkill,verifyLock,treeHash} from './integrity.mjs';
import {systems,current} from './runtime.mjs';
try{
  const {values:v}=parseArgs({options:{inventory:{type:'boolean'},full:{type:'boolean'}}});
  const r=verifySkill();
  const result={name:r.name,version:r.version,license:r.license,repository:r.repository,files:Object.keys(r.files).length,cli:{}};
  for(const [key,s] of Object.entries(systems)){
    const cli=current(key),pin=r.baseline[key];
    if(!cli){result.cli[key]={state:'missing',baseline:pin.version};if(v.full)process.exitCode=2;continue}
    const {deps,...meta}=verifyLock(cli,s.name,cli.expected);
    const exact=pin.name===s.name&&cli.version===pin.version&&meta.integrity===pin.integrity&&meta.lockSha256===pin.lockSha256;
    const tree=v.full?treeHash(path.join(cli.folder,'node_modules')):undefined;
    const state=!exact?'different-lock':v.full?tree===pin.treeSha256?'tree-match':'different-files':'lock-match';
    result.cli[key]={...meta,state,treeSha256:tree,packages:v.inventory?deps:undefined};
    if(v.full&&state!=='tree-match')process.exitCode=2;
  }
  console.log(JSON.stringify(result,null,2));
}catch(e){console.error(e.message);process.exitCode=1}
