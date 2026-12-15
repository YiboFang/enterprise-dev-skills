(() => {
  'use strict';
  const script=document.currentScript, root=document.querySelector('[data-report]');
  if(!root||!script?.dataset.rpeId)return;
  const en=/^en\b/i.test(document.documentElement.lang);
  const msg=(zh,english)=>en?english:zh;
  const blank='0'.repeat(64), id=script.dataset.rpeId;
  let revision=script.dataset.rpeSha, file=null, busy=false, editing=false, conflicted=false;
  let baseHash=revision;
  const fields=[],dirty=new Set();
  const host=document.createElement('div');
  host.setAttribute('data-report-tools','');
  const ui=host.attachShadow({mode:'open'});
  ui.innerHTML='<style>'+
    ':host{display:block;position:sticky;top:0;z-index:1000;background:var(--ui-surface,#fff);color:var(--ui-text,#1f1f1f);border-block-end:1px solid var(--ui-divider,#eee);font:14px/1.5 var(--ui-font,system-ui,sans-serif)}'+
    'section{display:flex;align-items:center;justify-content:flex-end;gap:8px;flex-wrap:wrap;padding:8px clamp(12px,3vw,32px)}'+
    'output{flex:1 1 13em;min-width:0;overflow-wrap:anywhere;color:var(--ui-muted,#595959)}'+
    'output:empty{position:absolute}output[data-error]{color:var(--ui-error-ink,#a8071a);font-weight:600}'+
    'button{font:inherit;cursor:pointer;padding:4px 12px;border:1px solid var(--ui-border,#d9d9d9);border-radius:var(--ui-radius,6px);color:inherit;background:transparent;min-height:32px}'+
    'button:focus-visible{outline:2px solid var(--ui-primary,#1677ff);outline-offset:2px}'+
    'button:last-child{color:var(--ui-on-action,white);background:var(--ui-action,#1677ff);border-color:transparent}'+
    'button:last-child:hover:enabled{background:var(--ui-action-hover,var(--ui-ink-blue-hover,#4096ff))}'+
    'button:last-child:active:enabled{background:var(--ui-action-active,#0958d9)}'+
    'button:disabled{opacity:.55;cursor:default}@media(max-width:520px){output{flex-basis:100%}button{min-height:40px}}'+
    '@media print{:host{display:none!important}}</style>'+
    '<section><output role="status" aria-live="polite"></output><button type="button"></button><button type="button"></button></section>';
  const status=ui.querySelector('output'),[toggle,save]=ui.querySelectorAll('button');
  toggle.setAttribute('data-report-toggle','');
  save.textContent=msg('保存文件','Save file');
  save.setAttribute('aria-keyshortcuts','Control+s Meta+s');
  const style=document.createElement('style');
  style.textContent='[data-report] report-text{white-space:pre-wrap;overflow-wrap:anywhere}'+
    '@media screen{report-text[contenteditable]:empty{display:inline-block;min-width:1.2em;min-height:1em;vertical-align:middle;outline:1px dotted var(--ui-border,#ccc)}}'+
    '@media screen{report-text[contenteditable][data-dirty]{box-shadow:inset 0 -2px var(--ui-primary,#1677ff)}'+
    'report-text[contenteditable]:hover{outline:1px dashed var(--ui-primary,#1677ff);cursor:text}'+
    'report-text[contenteditable]:focus{outline:2px solid var(--ui-primary,#1677ff);outline-offset:2px;scroll-margin-block:6rem}}';
  document.head.append(style);
  const review=document.createElement('button');
  review.type='button';review.hidden=true;
  review.textContent=msg('比较并保留修改','Compare and keep edits');
  let clearStatus;
  const show=(s,error=false,brief=false)=>{
    clearTimeout(clearStatus);
    status.textContent=s;
    status.toggleAttribute('data-error',error);
    if(brief)clearStatus=setTimeout(()=>{status.textContent=''},3000);
  };
  const local=self===top&&location.protocol==='http:'&&location.hostname==='127.0.0.1'&&/^\/report\/[a-f0-9]{64}\/$/.test(location.pathname);
  const supported=local||location.protocol==='file:'&&self===top&&window.isSecureContext&&
    typeof window.showOpenFilePicker==='function'&&!!globalThis.crypto?.subtle;
  const unsupported=msg('请用桌面版 Chrome 或 Edge 打开本地原文件，当前环境无法写回。','Open the original local file in desktop Chrome or Edge to save changes.');
  const modified=msg('未保存','Unsaved');
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_COMMENT);
  const markers=[];
  for(let m=walker.nextNode();m;m=walker.nextNode())if(/^rpe:\d+$/.test(m.data))markers.push(m);
  for(const m of markers){
    const txt=m.nextSibling, empty=txt?.nodeType===8;
    const end=empty?txt:txt?.nextSibling;
    if(!end||end.nodeType!==8||end.data!=='/'+m.data||(!empty&&txt.nodeType!==3))continue;
    const el=document.createElement('report-text');
    el.textContent=empty?'':txt.data;
    const entry={key:m.data.slice(4),el,value:el.textContent,draft:el.textContent};
    fields.push(entry);
    if(empty)m.after(el);else txt.replaceWith(el);
    el.addEventListener('input',()=>{
      if(!editing||busy)return;
      // Chromium leaves a final caret placeholder in multiline plaintext-only nodes.
      entry.draft=el.textContent.replace(/\n$/,'');
      if(entry.draft!==entry.value)dirty.add(entry);else dirty.delete(entry);
      el.toggleAttribute('data-dirty',dirty.has(entry));
      review.hidden=!conflicted||!dirty.size;
      save.disabled=busy||!dirty.size;
      show(dirty.size?(supported?modified:unsupported):'',!!dirty.size&&!supported);
    });
    el.addEventListener('blur',()=>{
      if(el.textContent===entry.draft+'\n'||(!entry.draft&&el.firstChild))el.textContent=entry.draft;
    });
    el.addEventListener('drop',e=>e.preventDefault());
  }
  const enhancements=/*REPORT_EXTRAS*/null;
  const modeChanged=enhancements?.(root,fields);
  function controls(){
    modeChanged?.(editing);
    for(const {el} of fields){
      if(editing&&!busy)el.setAttribute('contenteditable','plaintext-only');
      else el.removeAttribute('contenteditable');
    }
    toggle.disabled=busy;
    toggle.textContent=editing?msg('阅读模式','Read mode'):msg('编辑报告','Edit report');
    review.hidden=!editing||!conflicted||!dirty.size;
    review.disabled=busy;
    save.hidden=!editing;
    save.disabled=!editing||busy||!dirty.size;
  }
  toggle.onclick=()=>{editing=!editing;controls()};
  document.body.prepend(host);
  controls();
  if(!fields.length)show(msg('未找到可编辑的正文。','No editable text found.'),true);

  // Only a handle is cached. The saved document never contains a device path or permission.
  const key=id+'|'+location.pathname;
  async function remember(op,value){
    try{
      return await new Promise((resolve,reject)=>{
        const open=indexedDB.open('local-html-report-handles-v1',1);
        open.onupgradeneeded=()=>open.result.createObjectStore('files');
        open.onblocked=open.onerror=()=>reject();
        open.onsuccess=()=>{
          const db=open.result;
          try{
            const tx=db.transaction('files',op==='get'?'readonly':'readwrite');
            const store=tx.objectStore('files');
            const req=op==='get'?store.get(key):op==='put'?store.put(value,key):store.delete(key);
            tx.oncomplete=()=>resolve(req.result);
            tx.onabort=tx.onerror=()=>reject();
          }catch{reject()}finally{db.close()}
        };
      });
    }catch{return null} // Private browsing can limit persistence to this tab.
  }
  if(supported&&!local)remember('get').then(handle=>{if(!file&&!busy&&handle?.kind==='file')file=handle});

  const digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),
    n=>n.toString(16).padStart(2,'0')).join('');
  const read=async h=>new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await (await h.getFile()).arrayBuffer());
  const conflict=msg('文件与打开时不一致。已停止保存，当前修改仍保留。','The file differs from the opened version. Changes remain here.');
  const denied=msg('未获得写入权限。修改已保留，请再次点击保存文件并授权。','Write access was not granted. Your changes remain here. Retry to authorize.');
  const wrong=msg('选中的文件不匹配。请重新选择当前打开的 HTML 原文件。','Wrong file. Choose the HTML file open in this tab.');
  const refuse=message=>{const error=new Error(message);error.userMessage=message;throw error};
  const escape=text=>text.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const attr=h=>'<script data-rpe-id="'+id+'" data-rpe-sha="'+h+'"';
  function accepted(next){
    conflicted=false;
    baseHash=revision=next;
    script.dataset.rpeSha=next;
    for(const r of dirty){r.value=r.draft;r.el.removeAttribute('data-dirty')}
    dirty.clear();
    show(msg('已保存到原文件','Saved to the original file'),false,true);
  }

  review.onclick=async()=>{
    if(!editing||busy||!dirty.size)return;
    busy=true;controls();
    try{
      const compare=/*REPORT_COMPARE*/null;
      await compare();
    }finally{busy=false;controls()}
  };

  async function writeBack(){
    if(!editing||busy||!dirty.size)return;
    if(!supported){show(unsupported,true);return}
    busy=true;
    const edits=new Map([...dirty].map(r=>[r.key,r.draft]));
    controls();
    let stream,committed=false,matched=false;
    try{
      if(local){
        const response=await fetch(location.origin+location.pathname+'save',{
          method:'POST',headers:{'Content-Type':'application/json','X-Report-Editor':'1'},
          credentials:'omit',redirect:'error',body:JSON.stringify({id,revision:baseHash,edits:[...edits]})
        });
        if(response.status===409)refuse(conflict);
        if(!response.ok)refuse(msg('保存失败，修改仍在当前页。','Save failed. Changes remain here.'));
        const data=await response.json();
        if(!/^[a-f0-9]{64}$/.test(data.revision)||data.id!==id)refuse(conflict);
        accepted(data.revision);
        return;
      }
      const name=decodeURIComponent(location.pathname.split('/').pop()).normalize('NFC');
      if(!file){
        show(msg('请选择当前原文件','Choose this original file')+' · '+name);
        [file]=await window.showOpenFilePicker({multiple:false,types:[{description:'HTML',accept:{'text/html':['.html','.htm']}}]});
      }
      if(!file||file.kind!=='file'||file.name.normalize('NFC')!==name)refuse(wrong);
      const access={mode:'readwrite'};
      // A new selection normally has read access. Check its identity before seeking write access.
      // A previously saved handle may require a new grant even to read it.
      if(await file.queryPermission({mode:'read'})!=='granted'&&await file.requestPermission(access)!=='granted')refuse(denied);
      show(msg('正在核对原文件…','Checking original file…'));
      const raw=await read(file);
      if(!raw.includes('<script data-rpe-id="'+id+'"'))refuse(wrong);
      if(!raw.includes(attr(revision))||await digest(raw.replace(attr(revision),attr(blank)))!==baseHash)refuse(conflict);
      matched=true;
      if(await file.queryPermission(access)!=='granted'&&await file.requestPermission(access)!=='granted')refuse(denied);
      let patched=raw.replace(/\x3c!--rpe:(\d+)-->([^<]*?)\x3c!--\/rpe:\1-->/g,(block,k)=>{
        if(!edits.has(k))return block;
        const value=edits.get(k);
        edits.delete(k);
        return block.slice(0,block.indexOf('-->')+3)+escape(value)+block.slice(block.lastIndexOf('<'));
      });
      if(edits.size)refuse(conflict);
      patched=patched.replace(attr(revision),attr(blank));
      const next=await digest(patched);
      const text=patched.replace(attr(blank),attr(next));
      stream=await file.createWritable({mode:'exclusive'});
      if(await read(file)!==raw)refuse(conflict);
      await stream.write(new Blob([text],{type:'text/html;charset=utf-8'}));
      await stream.close();
      stream=null;
      committed=true;
      if(await read(file)!==text)refuse(conflict);
      accepted(next);
      void remember('put',file);
    }catch(e){
      if(stream)try{await stream.abort()}catch{}
      const canceled=e.name==='AbortError';
      const blocked=['NotAllowedError','SecurityError'].includes(e.name);
      if(!committed&&e.userMessage===conflict){conflicted=true;if(!review.isConnected)save.before(review)}
      else if(!local&&!committed&&!(matched&&e.name==='SecurityError')){
        file=null;
        void remember('delete');
      }
      const retry=msg('未能保存，修改仍保留。请检查原文件和写入权限。','Could not save. Check the original file and write permission.');
      const check=msg('写入后未能核实，请检查原文件。','Write could not be verified. Check the original file.');
      show(committed?check:e.userMessage||(canceled?msg('已取消保存，修改仍保留。','Save canceled. Changes retained.'):blocked?denied:retry),true);
    }finally{busy=false;controls()}
  }
  save.onclick=writeBack;
  document.addEventListener('keydown',e=>{
    if((e.ctrlKey||e.metaKey)&&!e.altKey&&e.key.toLowerCase()==='s'){
      e.preventDefault();e.stopPropagation();
      if(!e.isComposing)void writeBack();
    }
  },true);
  window.addEventListener('beforeunload',event=>{
    if(!dirty.size)return;
    event.preventDefault();event.returnValue='';
  });
})();
