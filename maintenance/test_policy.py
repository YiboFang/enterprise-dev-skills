from pathlib import Path
import os, sys, tempfile, shutil, subprocess as sp, json, collections
base=Path(__file__).resolve().parent
stage=base.parent/'skills/enterprise-antd-ui'
def call(script,*args,mode=None,src=stage,home=None,code=0):
    env=dict(os.environ)
    if mode is not None:env['ENTERPRISE_UI_CLI']=mode
    else:env.pop('ENTERPRISE_UI_CLI',None)
    if home:env.update(HOME=str(home),CODEX_HOME=str(home/'.codex'))
    r=sp.run(['node',str(src/'scripts'/(script+'.mjs')),*map(str,args)],env=env,cwd=base,capture_output=True,text=True,timeout=40)
    assert r.returncode==code,(script,r.returncode,r.stderr[:350],r.stdout[:200])
    return (json.loads(r.stdout) if r.stdout else None),r.stderr

meta=json.loads((stage/'release.json').read_text())
inventory=call('audit','--full','--inventory')[0]
for key,v in inventory['cli'].items():
    pin=meta['baseline'][key]
    assert v['state']=='tree-match' and len(v['packages'])==pin['dependencies']
    assert all(p['integrity'].startswith('sha512-') and p['url'].startswith('https://registry.npmjs.org/') for p in v['packages'])
    counts=collections.Counter(p['license'] for p in v['packages'])
    print(key,v['version'],v['state'],v['dependencies'],'entries, declared types',len(counts),'NOASSERTION',counts['NOASSERTION'])
    flags=['--overseas'] if key=='ads' else []
    ui=call('ui','html','--page','report','--lang','en',*flags,mode='pinned')[0]
    assert ui['version']==pin['version'] and ui['system']==key and ui['sync']=='pinned' and 'references/en.md' in ui['reportEditor']
    assert ui['layout']['sources'] and 'bundled' not in ui['layout']['sources'].values()
    assert ui['fallbacks']==(['layout.grid'] if key=='ads' else ['pattern.bundled'])
    assert ui['snapshotDate']==meta['snapshotDate']
    ui=call('ui','html','--page','report','--lang','en',*flags,mode='disabled')[0]
    assert ui['system']==key and ui['sync']=='disabled' and ui['version'] is None and ui['layout']['source']=='bundled'
    assert 'theme' in ui['fallbacks'] and 'bundled' in ui['source']
    assert 'No local' in call('ui','query',*flags,'--','anything',mode='disabled',code=1)[1]
assert 'Invalid ENTERPRISE_UI_CLI' in call('ui','app',mode='unsafe',code=1)[1]
assert 'Usage' in call('install','--bad-flag',code=1)[1]
print('PASS both policies, English localization, separate routing, missing query, invalid policy')
with tempfile.TemporaryDirectory(dir=base) as folder:
    temp=Path(folder)
    css=temp/'no.css'
    for flags in ([],['--overseas']):
        diagnostic,reason=call('ui','html','--page','table','--offline','--strict','--css',css,*flags,code=1)
        assert diagnostic['fallbacks'] and 'strict' in reason and not css.exists()
    assert call('ui','app','--strict','--local')[0]['sync']=='local'
    assert 'Pinned CLI unavailable' in call('ui','app',home=temp,mode='pinned',code=1)[1]
    assert call('audit','--full',home=temp,code=2)[0]['cli']['ant']['state']=='missing'
    print('PASS strict mode refuses fallback without writing CSS, missing caches fail closed')
    src=temp/'copy'
    shutil.copytree(stage,src)
    (src/'assets/ant.css').write_text('changed')
    for entry in ('audit','install'):
        assert 'Skill file mismatch' in call(entry,src=src,home=temp,code=1)[1]
    assert not (temp/'.codex').exists() and not (temp/'.local').exists()
    print('PASS changed payload refused before install')
    pin=meta['baseline']['ant']
    cache=temp/'.local/share/ant-design-cli'
    folder=cache/'releases'/pin['version']
    pkg=folder/'node_modules'/pin['name']
    pkg.mkdir(parents=True)
    (pkg/'package.json').write_text(json.dumps(dict(name=pin['name'],version=pin['version'],bin='cli.mjs')))
    (pkg/'cli.mjs').write_text("throw Error('Should never run the fixture')")
    (cache/'active.json').write_text(json.dumps(dict(version=pin['version'],integrity=pin['integrity'])))
    lock=folder/'package-lock.json'
    real=Path.home()/'.local/share/ant-design-cli/releases'/pin['version']/'package-lock.json'
    shutil.copyfile(real,lock)
    assert 'CLI files differ' in call('ui','app',mode='pinned',home=temp,code=1)[1]
    lock.write_text(real.read_text().replace('https://registry.npmjs.org/','https://example.invalid/'))
    assert 'Unverified npm package' in call('ui','app','--local',home=temp,code=1)[1]
    lock.write_text(real.read_text().replace(pin['integrity'],'sha512-'+'A'*86+'=='))
    assert 'integrity mismatch' in call('ui','app','--local',home=temp,code=1)[1]
    print('PASS mismatched baseline files, unexpected package registry and wrong top integrity refused before execution')
