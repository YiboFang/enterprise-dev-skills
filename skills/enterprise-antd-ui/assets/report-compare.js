(async()=>{
  // Construct the comparison UI only in response to an explicit request after a conflict.
  const dialog=document.createElement('dialog');
  dialog.setAttribute('aria-label',msg('比较修改','Compare changes'));
  dialog.style.cssText='color:inherit;background:var(--ui-surface,#fff);width:min(38rem,82vw);max-height:72vh;overflow:auto;overflow-wrap:anywhere;border:1px solid var(--ui-border,#ddd);border-radius:var(--ui-radius,6px);padding:20px';
  const add=(tag,text)=>{
    const node=document.createElement(tag);
    node.textContent=text;
    dialog.append(node);
    return node;
  };
  const changes=[],choices=[];
  let valid=false,stamp,actual;
  const label=r=>{
    const tr=r.el.closest('tr');
    const heading=tr?.querySelector('th[scope=row]')?.textContent;
    return [heading,r.el.closest('[data-report-key]')?.dataset.reportKey||r.el.parentElement.id||'#'+r.key]
      .filter(Boolean).join(' · ').slice(0,100);
  };
  try{
    let raw;
    if(local){
      const response=await fetch(location.origin+location.pathname+'review',{method:'POST',credentials:'omit',
        redirect:'error',headers:{'Content-Type':'application/json','X-Report-Editor':'1'},body:JSON.stringify({id})});
      if(!response.ok)throw Error();
      raw=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await response.arrayBuffer());
    }else raw=await read(file);
    const a=raw.indexOf('\x3c!--report-editor:v1-->'),b=raw.indexOf('\x3c!--/report-editor-->');
    if(a<0||b<a)throw Error();
    const block=raw.slice(a,b);
    stamp=block.match(/data-rpe-sha="([a-f0-9]{64})"/)?.[1];
    const marker=attr(stamp)+' data-rpe-shape="'+script.dataset.rpeShape+'">';
    if(!stamp||!block.startsWith('\x3c!--report-editor:v1-->'+marker)||
       block.slice(block.indexOf(marker)+marker.length).replace(/\r\n?/g,'\n')!==script.textContent+'\x3c/script>')throw Error();
    const text=raw.slice(0,a)+raw.slice(b+'\x3c!--/report-editor-->'.length);
    const decode=document.createElement('textarea');
    const incoming=[];
    const skeleton=text.replace(/\x3c!--rpe:(\d+)-->([^<]*?)\x3c!--\/rpe:\1-->/g,(_,key,value)=>{
      if(key!==fields[incoming.length]?.key)throw Error();
      // Marker payloads cannot include literal markup.
      decode.innerHTML=value;
      incoming.push(decode.value);
      return '\x3c!--rpe:'+key+'-->\x3c!--/rpe:'+key+'-->';
    });
    if(incoming.length!==fields.length||await digest(skeleton.trimEnd())!==script.dataset.rpeShape)throw Error();
    actual=await digest(raw.replace(attr(stamp),attr(blank)));
    if(actual===revision&&stamp!==revision)throw Error();
    // Avoid guessing which row an anonymous field belongs to, even when the table still has the same shape.
    const identity=node=>{
      const id=node?.dataset.reportKey||node?.dataset.reportValue||node?.id;
      return id?.trim();
    };
    const selector='[data-report-key],[data-report-value],[id]';
    const owners=new Map();
    for(const el of root.querySelectorAll(selector)){
      const key=identity(el);
      if(key)owners.set(key,owners.has(key)?null:el);
    }
    for(const [i,r] of fields.entries()){
      const disk=incoming[i];
      if(!dirty.has(r)&&disk===r.value)continue;
      const row=r.el.closest('tr,li');
      const owner=r.el.closest(selector);
      const keyed=owner&&owners.get(identity(owner))===owner&&(!row||row.contains(owner))&&
        (owner===row||owner===r.el.parentElement||owner.hasAttribute('data-report-key'));
      const ambiguous=!keyed&&(row||r.el.parentElement.parentElement?.children.length>1&&!r.el.closest('h1'));
      const manual=dirty.has(r)&&r.draft!==disk&&(r.value!==disk||ambiguous);
      changes.push({r,disk,manual});
    }
    valid=true;
  }catch{}
  if(!valid){
    add('strong',msg('无法确认字段对应关系，原件未改动。','Fields could not be matched. The original was left unchanged.'));
    const box=add('textarea','');
    box.style.cssText='width:100%;margin:12px 0;min-height:10rem';
    box.readOnly=true;
    box.value=[...dirty].map(r=>label(r)+'\n'+r.draft).join('\n\n');
    box.setAttribute('aria-label',msg('我的修改','My edits'));
    box.onclick=()=>box.select();
  }else{
    add('strong',msg('核对修改后，回到报告再保存。','Review changes, then save from the report.'));
    for(const row of changes){
      const {r,disk,manual}=row;
      add('p',label(r)).style.fontWeight='600';
      const line=(name,value)=>{add('div',name+' · '+value).style.whiteSpace='pre-wrap'};
      line(msg('原值','Original'),r.value);
      line(msg('文件','File'),disk);
      if(dirty.has(r))line(msg('我的修改','My edit'),r.draft);
      if(manual){
        const select=add('select','');
        select.setAttribute('aria-label',label(r));
        select.add(new Option(msg('请选择保留的内容','Choose a value'),''));
        select.add(new Option(msg('保留我的修改','Keep my edit'),'mine'));
        select.add(new Option(msg('采用文件内容','Use file value'),'file'));
        row.select=select;choices.push(select);
      }
    }
  }
  add('hr','');
  const close=add('button',msg('返回','Back'));
  close.type='button';
  ui.append(dialog);
  await new Promise(resolve=>{
    dialog.onclose=()=>{dialog.remove();resolve()};
    close.onclick=()=>dialog.close();
    if(valid){
      const apply=add('button',msg('应用到当前页','Apply to this page'));
      apply.type='button';
      const check=()=>{apply.disabled=choices.some(el=>!el.value)};
      for(const item of choices)item.onchange=check;
      check();
      apply.onclick=()=>{
        for(const {r,disk,select} of changes){
          const draft=dirty.has(r)&&select?.value!=='file'?r.draft:disk;
          r.value=disk;r.draft=draft;r.el.textContent=draft;
          if(draft===disk)dirty.delete(r);else dirty.add(r);
          r.el.toggleAttribute('data-dirty',dirty.has(r));
        }
        revision=stamp;baseHash=actual;conflicted=false;
        script.dataset.rpeSha=stamp;
        root.dispatchEvent(new Event('report-reconciled'));
        show(dirty.size?modified:msg('已与文件一致','Up to date'));
        dialog.close();
      };
    }
    dialog.showModal();
  });
})
