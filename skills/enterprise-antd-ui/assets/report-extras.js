// Used only on reports with explicitly marked rich text or numeric bindings.
((root,fields)=>{
  const rich=fields.filter(({el})=>el.closest('[data-report-rich]'));
  const inputs=[...root.querySelectorAll('[data-report-value]')];
  const outputs=[...root.querySelectorAll('[data-report-calc]')];
  const formats=new Map();
  let locale;
  try{[locale]=Intl.getCanonicalLocales(document.documentElement.lang||'zh-CN')}catch{locale='zh-CN'}
  function refresh(){
    if(!outputs.length)return;
    const values=new Map();
    for(const el of inputs){
      const key=el.dataset.reportValue,raw=el.textContent.trim();
      values.set(key,!values.has(key)&&/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw)?Number(raw):NaN);
    }
    for(const el of outputs){
      const [op,...names]=el.dataset.reportCalc.trim().split(/\s+/);
      const args=names.map(name=>values.get(name));
      let n=NaN;
      if(args.length&&args.every(Number.isFinite)){
        if(op==='sum')n=args.reduce((a,b)=>a+b,0);
        else if(op==='difference'&&args.length===2)n=args[0]-args[1];
        else if(op==='ratio'&&args.length===2&&args[1]!==0)n=args[0]/args[1];
      }
      const digits=/^[0-6]$/.test(el.dataset.digits)?Number(el.dataset.digits):2;
      if(!formats.has(digits))formats.set(digits,new Intl.NumberFormat(locale,
        {maximumFractionDigits:digits}));
      const ok=Number.isFinite(n),text=ok?formats.get(digits).format(n):'—';
      if(el.matches('meter,progress')){
        el.hidden=!ok;
        if(ok)el.value=n;
        el.setAttribute('aria-valuetext',text);
      }else if(el.matches('output,span,td,strong'))el.textContent=text;
    }
  }
  if(outputs.length){
    refresh();
    root.addEventListener('report-reconciled',refresh);
    root.addEventListener('input',e=>{if(e.target.closest('[data-report-value]'))refresh()});
  }
  let wasEditing;
  return editing=>{
    if(wasEditing===editing)return;
    wasEditing=editing;
    for(const {el,draft} of rich){
      if(editing){el.textContent=draft;continue}
      const nodes=[];
      let last=0;
      for(const m of draft.matchAll(/(\*\*|_|\x60)([^\n*_\x60]+?)\1/g)){
        nodes.push(draft.slice(last,m.index));
        const tag=document.createElement(m[1]==='**'?'strong':m[1]==='_'?'em':'code');
        tag.textContent=m[2];
        nodes.push(tag);
        last=m.index+m[0].length;
      }
      nodes.push(draft.slice(last));
      el.replaceChildren(...nodes);
    }
  };
})
