#!/usr/bin/env node
// One isolated browser per changed standalone page. No network, native file grants or downloads.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {parseArgs} from 'node:util';
import {pathToFileURL} from 'node:url';
const require=createRequire(import.meta.url);
const fail=message=>{throw Error(message)};
function browser(){
  for(const id of ['playwright',path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')]){
    try{return require(id).chromium}catch{}
  }
  fail('Playwright unavailable. Reuse the project browser or report the missing visual check.');
}
function launch(chromium){
  const installed=[chromium.executablePath(),'/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/chromium','/usr/bin/google-chrome',
    ...[process.env.ProgramFiles,process.env['ProgramFiles(x86)']].filter(Boolean).flatMap(dir=>[
      path.join(dir,'Microsoft/Edge/Application/msedge.exe'),path.join(dir,'Google/Chrome/Application/chrome.exe')])];
  const executablePath=installed.find(f=>fs.existsSync(f));
  return chromium.launch({headless:true,executablePath,timeout:12000});
}
function fileURL(f){
  if(!/\.html?$/i.test(f)||!fs.statSync(f).isFile())fail('Expected a local HTML file');
  return pathToFileURL(path.resolve(f)).href;
}
async function open(context,url,issues){
  const page=await context.newPage();
  page.setDefaultTimeout(3500);
  page.on('pageerror',e=>issues.push('JS: '+e.message.slice(0,120)));
  page.on('popup',p=>p.close().catch(()=>{}));
  page.on('dialog',d=>d.dismiss().catch(()=>{}));
  await page.route('**/*',r=>r.request().url()===url?r.continue():r.abort());
  await page.addInitScript(()=>{
    for(const name of ['showOpenFilePicker','showSaveFilePicker','showDirectoryPicker'])if(name in window){
      window[name]=async()=>{throw new DOMException('No file access during layout tests','AbortError')};
    }
  });
  await page.goto(url,{waitUntil:'load',timeout:10000});
  return page;
}
const settle=page=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
async function measure(p,w,editable,shots,issues){
  await p.setViewportSize({width:w,height:w>500?900:844});
  await settle(p);
  const state=await p.evaluate(()=>{
    const root=document.documentElement,tools=document.querySelector('[data-report-tools]');
    const fields=[...document.querySelectorAll('[data-report] report-text')];
    const visible=node=>!!node?.getClientRects().length&&getComputedStyle(node).visibility!=='hidden';
    // Flag likely editorial add-ons in the same pass. Never change the underlying content.
    const copy=new Set();
    const heads='h1,h2,h3,h4,h5,h6,[role="heading"],.panel-title,.section-title,.section-header,th[scope="rowgroup"],.row-count,.count,#count';
    const notes='footer,figcaption,caption,tfoot,small,aside,[role="note"],.note,.footnote,.disclaimer,.tip,.hint,.caption,.muted,p,[title*="分组说明"],[title*="模块说明"]';
    for(const el of document.querySelectorAll(heads+','+notes)){
      if(el.closest('nav,[role="navigation"],[role="status"],.pagination,.ant-pagination,[data-report-tools],pre,code')||!visible(el))continue;
      if(el.matches('[title*="分组说明"],[title*="模块说明"]'))copy.add('section annotation');
      const t=el.innerText?.replace(/\s+/g,' ').trim();
      if(!t)continue;
      if(el.matches(heads)&&/(?:\d+\s*(?:行|条(?:记录)?|(?:rows?|records?|entries|items?)\b)|\b(?:rows?|records?|entries|items?)\s*[:：]\s*\d+)\s*[）)】\]]?\s*$/i.test(t))
        copy.add('section row count');
      if(/^(?:注(?:释)?|备注|特别说明|阅读说明|口径说明|温馨提示|免责声明|(?:please\s+)?notes?|disclaimers?|how to read(?: this (?:report|chart|table))?|reading guide)\s*(?:[：:]|$)/i.test(t)||
          /仅供参考|以(?:官方|保险)?(?:合同|条款|实际[^。；]{0,12})为准|(?:横线|未列|待核|破折号)(?:表示|代表)|for (?:reference|illustrative purposes|information(?:al purposes)?) only|a dash (?:indicates|means|represents)/i.test(t))
        copy.add('extra note or disclaimer');
      if(/^(?:数据来源|sources?)\s*[：:]?\s*(?:待补充|暂无|待核实|TBD|N\/A|to be (?:confirmed|added)|[-—]+)?$/i.test(t)&&el.matches('footer,figcaption,p,.footnote,[role="note"]'))
        copy.add('empty source');
    }
    const save=tools?.shadowRoot?.querySelector('button[aria-keyshortcuts]');
    const toggle=tools?.shadowRoot?.querySelector('button[data-report-toggle]');
    const bounds=toggle?.getBoundingClientRect();
    // Compare to the selected CLI output, never to a fixed palette or another design system.
    const style=document.querySelector('style[data-ui-theme]');
    const scope=document.querySelector('[data-report]')||document.querySelector('.biz');
    let theme;
    if(style){
      const vars=[...(style.sheet?.cssRules||[])].find(rule=>rule.selectorText===':root')?.style;
      const actual=scope&&getComputedStyle(scope);
      const keys=['--ui-primary','--ui-action','--ui-text','--ui-surface','--ui-radius','--ui-font'];
      const changed=keys.filter(k=>{
        const expected=vars?.getPropertyValue(k).trim();
        return !expected||actual?.getPropertyValue(k).trim()!==expected;
      });
      theme={primary:actual?.getPropertyValue('--ui-primary').trim(),scoped:!!scope?.closest('.biz'),changed};
    }
    return {
      width:innerWidth,overflow:Math.max(0,root.scrollWidth-root.clientWidth),theme,copy:copy.size?[...copy]:undefined,
      tables:document.querySelectorAll('table').length,
      fields:fields.length,readReady:fields.length>0&&!fields.some(el=>el.isContentEditable)&&
        visible(toggle)&&!toggle.disabled&&!!save?.hidden&&save.disabled&&
        bounds.left>=-1&&bounds.right<=innerWidth+1&&bounds.top>=-1&&bounds.bottom<=innerHeight+1,
      missingImages:[...document.images].filter(img=>img.complete&&!img.naturalWidth&&visible(img)).length
    };
  });
  if(state.overflow>1)issues.push(w+'px: page overflows by '+state.overflow+'px');
  if(state.copy)issues.push('Review HTML copy: '+state.copy.join(', '));
  if(state.theme&&(!state.theme.scoped||state.theme.changed.length))issues.push(w+'px: check .biz and theme overrides');
  if(editable&&!state.readReady)issues.push(w+'px: open in reading mode with the edit action and no save button');
  if(state.missingImages)issues.push(w+'px: missing visible image');
  if(shots)fs.writeFileSync(path.join(shots,w+'.png'),await p.screenshot({animations:'disabled',timeout:5000}),{flag:'wx'});
  return state;
}
async function cells(p,selector){
  return p.locator(selector).evaluateAll(nodes=>{
    const rows=new Map();
    return nodes.map(node=>{
      const row=node.closest('tr');
      if(!rows.has(row))rows.set(row,rows.size);
      return rows.get(row)+'|'+node.textContent.trim().replace(/\s+/g,' ');
    });
  });
}
async function steps(p,actions){
  for(const [i,item] of actions.entries()){
    if(!Array.isArray(item)||typeof item[1]!=='string')fail('Expected an array of [action,selector,value?]');
    const [op,selector,arg]=item;
    const l=p.locator(selector);
    try{
      if(op==='click')await l.click();
      else if(op==='fill')await l.fill(String(arg));
      else if(op==='press')await l.press(String(arg));
      else if(op==='select')await l.selectOption(String(arg));
      else if(op==='visible'||op==='hidden')await l.waitFor({state:op});
      else if(op==='count'){if(await l.count()!==arg)fail('unexpected count')}
      else if(op==='text'){if(!(await l.innerText()).includes(String(arg)))fail('text mismatch')}
      else fail('Unknown operation');
      await settle(p);
    }catch(e){fail('Step '+(i+1)+' '+op+' '+selector.slice(0,80)+': '+e.message.split('\n')[0].slice(0,130))}
  }
}
async function main(){
  const str={type:'string'},flag={type:'boolean'};
  const {positionals,values:v}=parseArgs({allowPositionals:true,options:{
    mobile:flag,editable:flag,before:str,cells:str,steps:str,shots:str
  }});
  if(positionals.length!==1||v.cells&&!v.before)fail('node scripts/check-html.mjs <page.html> [--mobile] [--editable] [--shots newDir] [--steps JSON] [--before original.html [--cells selector]]');
  const url=fileURL(positionals[0]),before=v.before&&fileURL(v.before);
  if(before&&fs.realpathSync(v.before)===fs.realpathSync(positionals[0]))fail('Use a separate baseline captured before the changes');
  const actions=JSON.parse(v.steps||'[]');
  if(!Array.isArray(actions))fail('Steps must be an array');
  const issues=[],result={views:[]};
  const b=await launch(browser());
  try{
    const options={offline:true,acceptDownloads:false,serviceWorkers:'block',viewport:{width:1440,height:900}};
    const c=await b.newContext(options);
    const p=await open(c,url,issues);
    if(v.shots)fs.mkdirSync(v.shots);
    result.views.push(await measure(p,1440,v.editable,v.shots,issues));
    if(before){
      const selector=v.cells||'table :is(th,td)';
      const other=await b.newContext(options);
      const q=await open(other,before,issues);
      await settle(q);
      const [a,z]=await Promise.all([cells(q,selector),cells(p,selector)]);
      await other.close();
      let changed=0,first;
      for(let i=0;i<Math.max(a.length,z.length);i++){
        if(a[i]!==z[i]){changed++;first??=i+1}
      }
      result.comparison={before:a.length,after:z.length,changed,first};
      if(changed||!a.length)issues.push('Selected cells differ or none matched');
    }
    if(v.mobile)result.views.push(await measure(p,390,v.editable,v.shots,issues));
    if(actions.length){
      if(v.mobile){await p.setViewportSize(options.viewport);await settle(p)}
      await steps(p,actions);
      result.steps=actions.length;
    }
    if(v.editable){
      const field=p.locator('[data-report] report-text[contenteditable]:visible').first();
      const save=p.locator('[data-report-tools] button[aria-keyshortcuts]');
      const toggle=p.locator('[data-report-tools] button[data-report-toggle]');
      if(await toggle.isVisible()&&await save.isHidden())await toggle.click();
      if(await field.count()&&await save.isVisible()&&await save.isDisabled()){
        const old=await field.textContent();
        await field.fill(old+'X');
        result.edited=await save.isEnabled();
        if(!result.edited)issues.push('Save control did not respond to an edit');
        if(await toggle.isVisible()){
          await toggle.click();
          if(await field.count()||await save.isVisible())issues.push('Reading mode did not lock the report');
        }
      }else issues.push('Cannot isolate an edit after this flow');
    }
    await c.close();
    result.issues=[...new Set(issues)].slice(0,6);
    console.log(JSON.stringify(result));
    if(issues.length)process.exitCode=1;
  } finally {await b.close()}
}
main().catch(e=>{console.error(e.message.slice(0,400));process.exitCode=1});
