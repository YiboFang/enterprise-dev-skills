import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
const root=fileURLToPath(new URL('../../skills/enterprise-antd-ui/',import.meta.url));
const fx=fileURLToPath(new URL('fixtures/',import.meta.url));
const metadata=JSON.parse(fs.readFileSync(path.join(root,'release.json'))).baseline.ant;
function setup(t){
 const d=fs.mkdtempSync(path.join(tmpdir(),'ui-local-'));
 t.after(()=>fs.rmSync(d,{recursive:true,force:true}));
 const sys=path.join(d,'.local/share/ant-design-cli');
 const dir=path.join(sys,'releases',metadata.version),pkg=path.join(dir,'node_modules',metadata.name);
 fs.mkdirSync(pkg,{recursive:true});
 const save=(p,obj)=>fs.writeFileSync(p,JSON.stringify(obj));
 const top={version:metadata.version,integrity:metadata.integrity};
 save(path.join(sys,'active.json'),top);
 save(path.join(dir,'package-lock.json'),{packages:{['node_modules/'+metadata.name]:{...top,resolved:'https://registry.npmjs.org/'+metadata.name+'/-/local-fixture.tgz'}}});
 save(path.join(pkg,'package.json'),{name:metadata.name,version:metadata.version,bin:'cli.mjs'});
 const file=path.join(pkg,'cli.mjs');
 const config=path.join(d,'theme');
 fs.writeFileSync(config,fs.readFileSync(path.join(fx,'theme-ant.json')));
 fs.writeFileSync(file,"import fs from 'node:fs'; const [cmd,what,demo]=process.argv.slice(2);const key=cmd==='demo'?demo:cmd==='info'?'sider':what.toLowerCase();console.log(fs.readFileSync(cmd==='design.md'?"+JSON.stringify(config)+":"+JSON.stringify(fx)+"+key+'-zh.json','utf8'))");
 const runner=path.join(d,'wrapper.mjs');
 fs.writeFileSync(runner,[
  'import fs from "node:fs";const metadata='+JSON.stringify(metadata)+';',
  'globalThis.fetch=async url=>{const npm=url.includes("npmjs.org");console.error(npm?"[npm]":"[guide]");',
  'if(process.env.OUTAGE==="all"||!npm&&process.env.OUTAGE==="docs")return new Response("",{status:503});',
  'if(npm)return Response.json({...metadata,dist:{integrity:metadata.integrity,tarball:"https://registry.npmjs.org/"+metadata.name+"/-/fixture.tgz"}});',
  'return new Response(fs.readFileSync('+JSON.stringify(fx)+'+(url.endsWith(".tsx")?"list.tsx.txt":"ant-list.zh.md")));};',
  'await import('+JSON.stringify(new URL('../../skills/enterprise-antd-ui/scripts/ui.mjs',import.meta.url).href)+')'
 ].join('\n'));
 function call(args,env={},exit=0){
   const r=spawnSync(process.execPath,[runner,...args.split(' ')],{cwd:d,timeout:12000,encoding:'utf8',env:{...process.env,HOME:d,USERPROFILE:d,ENTERPRISE_UI_CLI:'latest',ENTERPRISE_UI_TTL_HOURS:'0',...env}});
   assert.equal(r.status,exit,r.stderr);
   const output=JSON.parse(r.stdout);
   assert.equal(output.schema,1);
   assert.ok(Array.isArray(output.diagnostics));
   return {...output,requests:(r.stderr.match(/\[npm\]/g)||[]).length,docs:(r.stderr.match(/\[guide\]/g)||[]).length};
 }
 return {call,d,config};
}
test('default checks each task, opt-in TTL and force refresh',t=>{
 const {call}=setup(t);
 for(let i=0;i<2;i++)assert.equal(call('sync').requests,1);
 const ttl={ENTERPRISE_UI_TTL_HOURS:'24'};
 assert.equal(call('sync',ttl).sync,'verified');
 const cached=call('sync',ttl);
 assert.equal(cached.sync,'cached');assert.ok(cached.checkedAt);assert.equal(cached.requests,0);
 assert.equal(call('sync --refresh',ttl).requests,1);
 assert.equal(call('sync').requests,1);
 assert.equal(call('sync --offline').requests,0);
 assert.equal(call('sync --offline --refresh',{},1).requests,0);
});
test('503 returns 2 on sync, short retry delay can be bypassed, no fallback treated as verified',t=>{
 const {call}=setup(t);
 const x=call('sync',{OUTAGE:'all'},2);
 assert.equal(x.sync,'unverified');
 assert.equal(x.diagnostics[0].code,'npm.latest');
 const retry=call('sync',{},2);
 assert.equal(retry.requests,0);assert.equal(retry.sync,'unverified');
 assert.equal(call('sync --refresh').sync,'verified');
 assert.equal(call('sync').requests,1);
});
test('online, failed and explicitly offline guidance are distinct',t=>{
 const {call,d}=setup(t);
 const base='html --page cards';
 const good=call(base+' --strict');
 assert.equal(good.requests,1);assert.equal(good.docs,2);
 assert.equal(good.pattern.source,'upstream');
 assert.deepEqual(good.diagnostics,[]);
 const bad=call(base,{OUTAGE:'docs'});
 assert.equal(bad.sync,'verified');
 assert.equal(bad.diagnostics[0].level,'warning');
 assert.equal(bad.diagnostics[0].code,'pattern.bundled');
 const local=call(base+' --offline');
 assert.equal(local.diagnostics[0].level,'info');
 assert.equal(local.requests+local.docs,0);
 const strict=call(base+' --strict --css forbidden.css',{OUTAGE:'docs'},1);
 assert.equal(strict.diagnostics.at(-1).level,'error');
 assert.equal(fs.existsSync(path.join(d,'forbidden.css')),false);
});
test('an optional token issue keeps usable live theme, invalid units block strict output',t=>{
 const {call,config}=setup(t),data=JSON.parse(fs.readFileSync(config));
 fs.writeFileSync(config,JSON.stringify({doc:data.doc.replace(/^\s*magenta:.*$/m,'')}));
 const optional=call('app --local');
 assert.equal(optional.source,'antd design.md');
 assert.deepEqual(optional.fallbacks,['theme.optional']);
 assert.equal(optional.diagnostics[0].detail,'series-6');
 fs.writeFileSync(config,JSON.stringify({doc:data.doc.replace('unit: 4px','unit: 4invalid')}));
 const broken=call('html --local --strict',{},1);
 assert.equal(broken.diagnostics[0].code,'theme');
 assert.match(broken.diagnostics[0].detail,/Invalid spacing/);
});
