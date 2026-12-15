import { readFileSync } from 'node:fs';

const read = name => readFileSync(new URL('../assets/'+name, import.meta.url), 'utf8');
const key = (s,dict) => {
  const value = Object.hasOwn(dict,s)?dict[s]:undefined;
  if (value==null) throw Object.assign(new Error('Missing token '+s),{missing:s});
  if(typeof value!=='string'||!value.trim())throw Error('Invalid token '+s);
  return value;
};
function spacing(unit) {
  const m=/^(\d*\.?\d+)(px|rem)$/.exec(unit);
  if(!m||!(+m[1]>0)||+m[1]*(m[2]==='rem'?16:1)>128)throw Error('Invalid spacing.unit, expected px or rem');
  const n=Number((+m[1]*3).toFixed(8));
  if(n<=0)throw Error('Invalid spacing.unit');
  return n+m[2];
}
function ant(header,optional) {
  // Only scalar fields from the official design.md front matter. No YAML execution.
  const doc = typeof header?.doc==='string'&&header.doc.split(/^---\s*$/m)[1];
  if (!doc) throw new Error('Unrecognized Ant Design header');
  const stack=[], map=Object.create(null);
  for (const line of doc.split('\n')) {
    const m=line.match(/^( *)([\w-]+):\s*(.*?)\s*$/);
    if (!m) continue;
    stack.length=Math.floor(m[1].length/2);
    stack.push(m[2]);
    if (m[3]) map[stack.join('.')]=m[3].replace(/^['"]|['"]$/g,'');
  }
  // Component roles reference other scalars, for example {colors.primary}.
  function get(t) {
    for(let depth=0;depth<8;depth++){
      const value=key(t,map), ref=/^\{([\w.-]+)\}$/.exec(value);
      if(!ref)return value;
      t=ref[1];
    }
    throw new Error('Cyclic token '+t);
  }
  const color = n => get('colors.'+n), prop=(n,k)=>get('components.'+n+'.'+k), bg = n => prop(n,'backgroundColor');
  const t={
    primary:color('primary'), 'primary-bg':bg('menu-item-selected'), 'ink-blue':color('primary'),
    'primary-line':bg('button-primary-hover'),'ink-blue-hover':bg('button-primary-hover'),
    action:bg('button-primary'),'action-hover':bg('button-primary-hover'),'action-active':bg('button-primary-active'),
    'on-action':prop('button-primary','textColor'),'default-hover':prop('button-default-hover','textColor'),
    'button-padding':prop('button-primary','padding'),'field-padding':prop('input-field','padding'),
    'select-padding':prop('select-field','padding'),'card-padding':prop('card','padding'),
    'cell-padding':prop('table-header','padding'),'dot':optional('dot',()=>prop('badge-status-error','width')),
    'menu-selected':optional('menu-selected',()=>prop('menu-item-selected','textColor')),'tab-active':optional('tab-active',()=>prop('tabs-tab-active','textColor')),
    bg:color('surface-layout'),surface:color('surface'),head:bg('table-header'),text:color('on-surface'),
    muted:color('on-surface-variant'), faint:color('on-surface-disabled'), border:color('outline'),divider:color('outline-variant'),
    'success-ink':color('on-surface'),'warning-ink':color('on-surface'),'error-ink':color('on-surface'),'info-ink':color('on-surface'),
    'series-1':color('primary'),'series-2':optional('series-2',()=>color('cyan')),'series-3':optional('series-3',()=>color('purple')),'series-4':optional('series-4',()=>color('orange')),
    'series-5':optional('series-5',()=>color('geekblue')),'series-6':optional('series-6',()=>color('magenta')),
    xs:get('spacing.xs'),sm:get('spacing.sm'),md:spacing(get('spacing.unit')),
    lg:get('spacing.md'),xl:get('spacing.lg'),xxl:get('spacing.xl'),height:get('spacing.control-height'),
    radius:prop('button-primary','rounded'),'radius-sm':prop('tag','rounded'),'radius-lg':prop('card','rounded'),
    base:get('typography.body-md.fontSize'),line:get('typography.body-md.lineHeight'),
    section:get('typography.title-lg.fontSize'),title:get('typography.headline-md.fontSize'),
    'title-line':get('typography.headline-md.lineHeight'),'section-line':get('typography.title-lg.lineHeight'),
    'subtitle':get('typography.headline-sm.fontSize'),'subtitle-line':get('typography.headline-sm.lineHeight'),
    'small':get('typography.body-sm.fontSize'),'small-line':get('typography.body-sm.lineHeight'),
    strong:get('typography.title-md.fontWeight'),
    'overlay-shadow':'0 6px 16px 0 rgba(0,0,0,.08),0 3px 6px -4px rgba(0,0,0,.12),0 9px 28px 8px rgba(0,0,0,.05)'
  };
  for (const name of ['success','warning','error','info']) {
    t[name]=color(name); t[name+'-bg']=bg('alert-'+name);
  }
  return t;
}
function ads(envelope,optional) {
  if (envelope?.ok!==true || !Array.isArray(envelope.data)||envelope.data.some(x=>!x||typeof x.name!=='string')) throw new Error('Unrecognized ADS tokens');
  const map=Object.fromEntries(envelope.data.map(x=>[x.name,x.exampleValue]));
  const g = name => key(name,map);
  const type = name => {
    const v=g(name).match(/(\d+(?:\.\d+)?(?:rem|px))\/(\d+(?:\.\d+)?(?:rem|px))/);
    if (!v) throw new Error('Unrecognized typography '+name);
    return v;
  };
  const t={
    primary:g('color.background.brand.bold'),'primary-bg':g('color.background.selected'),
    'primary-line':g('color.border.information.subtle'),'ink-blue':g('color.link'),
    'ink-blue-hover':g('color.background.brand.bold.hovered'),action:g('color.background.brand.bold'),
    'on-action':g('color.text.inverse'),bg:g('elevation.surface'),surface:g('elevation.surface.raised'),
    head:g('elevation.surface.sunken'),text:g('color.text'),muted:g('color.text.subtle'),
    faint:g('color.text.subtlest'),border:g('color.border.input'),divider:g('color.border'),
    xs:g('space.050'),sm:g('space.100'),md:g('space.150'),lg:g('space.200'),xl:g('space.300'),xxl:g('space.400'),
    height:g('space.400'),radius:g('radius.medium'),'radius-sm':g('radius.small'),'radius-lg':g('radius.large'),
    base:type('font.body')[1],line:type('font.body')[2],section:type('font.heading.small')[1],
    title:type('font.heading.large')[1],strong:g('font.weight.bold'),'overlay-shadow':g('elevation.shadow.overlay'),
  };
  for (const [name,token] of Object.entries({success:'success',warning:'warning',error:'danger',info:'information'})){
    t[name]=g('color.icon.'+token); t[name+'-bg']=g('color.background.'+token); t[name+'-ink']=g('color.text.'+token);
  }
  for(let i=1;i<=6;i++) t['series-'+i]=optional('series-'+i,()=>g('color.chart.categorical.'+i));
  return t;
}
export function fromCli(which, data) {
  let snapshot;
  const missing=[];
  const optional=(variable,get)=>{
    try{return get()}catch(error){
      if(!error.missing)throw error;
      snapshot??=Object.fromEntries([...read(which+'.css').matchAll(/--ui-([\w-]+):([^;]+);/g)].map(m=>[m[1],m[2].trim()]));
      if(!snapshot[variable])throw error;
      missing.push(variable);
      return snapshot[variable];
    }
  };
  const fields=which==='ads'?ads(data,optional):ant(data,optional);
  for(const [k,v] of Object.entries(fields)) {
    const css=String(v).trim();
    if (!css || css.length>180 || !/^[a-zA-Z0-9#.,() \-]+$/.test(css) || /(?:url|expression|image|var|import)\s*\(|nan/i.test(css)) throw new Error('Unsafe or invalid CSS token '+k);
  }
  const family=which==='ads'?'"Atlassian Sans",ui-sans-serif,-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",Arial,sans-serif':
    '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,"Noto Sans",sans-serif,"Apple Color Emoji","Segoe UI Emoji","Segoe UI Symbol","Noto Color Emoji"';
  const root=':root {\n  --ui-font:'+family+';\n'+Object.entries(fields).map(([k,v])=>'  --ui-'+k+':'+v+';').join('\n')+'\n}\n';
  return {fields,root,missing};
}
export function css(which,root,geometry,adsGrid) {
  const base=(root || read(which+'.css'))+read('shared.css');
  if(which==='ads')return base+read('ads-layout.css')+(adsGrid||read('ads-grid.css'));
  const layout=read('ant-layout.css');
  if(!geometry)return base+layout;
  // Only validated integers from CLI layout documentation enter the stylesheet.
  return base+layout.replace(/(\/\*(\w+)\*\/)\d+px/g, (original,tag,key)=>{
    const value=geometry[key];
    return Number.isSafeInteger(value)&&value>0&&value<=4096?tag+value+'px':original;
  });
}
