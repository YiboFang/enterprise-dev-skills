"""Regression tests on temporary files only. Browser has no network and no user profile.
Native OS picker is simulated. Exercise both a guarded on-disk bridge and Chromium's own
FileSystemFileHandle, writable streams and IndexedDB in a temporary private file system.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
from subprocess import run
from playwright.sync_api import sync_playwright
import json, re, sys
base=Path(__file__).resolve().parent
skill=Path(sys.argv[1]) if len(sys.argv)>1 else base.parent/'skills/enterprise-antd-ui'
def tool(script,*args,ok=True):
    r=run(['node',str(skill/'scripts'/script),*map(str,args)],capture_output=True,text=True,timeout=35)
    assert (r.returncode==0)==ok,(r.stderr,args,r.stdout)
    return json.loads(r.stdout) if ok else r.stderr
def package(f,check=False,ok=True):
    return tool('report.mjs',*(['--check'] if check else []),f,ok=ok)
def ui(*args):
    return tool('ui.mjs',*args,'--offline')
def status(p):
    p.wait_for_function("!document.querySelector('[data-report-tools]').shadowRoot.querySelector('button').disabled")
    return p.get_by_role('status').text_content()
def control(p,en=False):
    return p.get_by_role('button',name='Save file' if en else '保存文件',exact=True)
def reading(p,en=False):
    assert p.get_by_role('button',name='Edit report' if en else '编辑报告',exact=True).is_visible()
    assert p.locator('[data-report-tools] button:visible').count()==1
    assert not p.locator('report-text[contenteditable]').count()
    assert p.locator('report-text').evaluate_all("els=>els.length>0&&els.every(e=>!e.isContentEditable)")
    assert p.locator('[data-report-tools] button[aria-keyshortcuts]').is_hidden()
def start_edit(p,en=False):
    reading(p,en)
    p.get_by_role('button',name='Edit report' if en else '编辑报告',exact=True).click()
    assert control(p,en).is_visible()
    assert p.get_by_role('button',name='Read mode' if en else '阅读模式',exact=True).is_visible()
    assert p.locator('report-text').evaluate_all("els=>els.length>0&&els.every(e=>e.isContentEditable)")
def nooverflow(p):
    for width in [320,390,1440]:
        p.set_viewport_size({'width':width,'height':850})
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),width
        assert p.locator('[data-report-tools]').bounding_box()['height']<=195
    p.emulate_media(media='print')
    assert not p.locator('[data-report-tools]').is_visible()
    p.emulate_media(media='screen')
def ensure(p,sel,t):
    a=p.locator(sel+' report-text')
    assert a.count()==1 and a.text_content()==t and a.is_editable(),(sel,a.all_text_contents())
    return a
def load(context,f):
    p=context.new_page()
    p.set_default_timeout(4500)
    p.on('pageerror',lambda x:errors.append(str(x)))
    p.on('download',lambda x:errors.append('download '+x.suggested_filename))
    p.on('request',lambda x:errors.append(x.url) if not x.url.startswith('file:') else None)
    p.goto(f.as_uri())
    return p

# Simulate consent. The only Python write operation is pinned to a fixture in the temp directory.
bridge=r"""name=>{
    const events=window.events={mode:'ok',picks:0,reads:0,requests:0,streams:0,writes:0,aborts:0,granted:false};
    let buffer;
    const h={
       kind:'file',get name(){return events.mode==='wrongname'?'another.html':name},
       queryPermission:async({mode})=>mode==='read'||events.granted?'granted':'prompt',
       requestPermission:async()=>{events.requests++;if(events.mode==='denied')return 'denied';
            if(events.mode==='activation')throw new DOMException('lost activation','SecurityError');
            events.granted=true;return 'granted'},
       getFile:async()=>{
          let raw=await readOriginal();events.reads++;
          if(events.mode==='wrongid')raw=raw.replace(/data-rpe-id="[0-9a-f-]+"/,'data-rpe-id="other"');
          if(events.mode==='changed')raw+='<!--external-->';
          if(events.mode==='race'&&events.reads===2)raw+='OTHER';
          return new File([raw],name,{type:'text/html'});
       },
       createWritable:async opts=>{
          if(opts.mode!=='exclusive'||!events.granted)throw new Error('Expected exclusive authorized stream');
          events.streams++;
          return {
              write:async blob=>{
                  if(events.mode==='writefail')throw new Error('test failure');
                  buffer=await blob.text()
              },
              close:async()=>{await writeOriginal(buffer);events.writes++},
              abort:async()=>{buffer=null;events.aborts++}
          }
       }
    };
    window.showOpenFilePicker=async opts=>{
       events.picks++;
       if(events.mode==='cancel')throw new DOMException('canceled','AbortError');
       if(opts.multiple)throw new Error('multiple');
       return [h]
    }
}"""
def bind(c,f):
    p=load(c,f)
    def write_disk(s):
        assert f.parent==temp and not f.is_symlink()
        f.write_bytes(s.encode('utf8'))
    p.expose_function('readOriginal',lambda:f.read_bytes().decode('utf8'))
    p.expose_function('writeOriginal',write_disk)
    p.evaluate(bridge,f.name)
    return p
def fixture(lang,css,body=False):
    html="""<!doctype html><html lang="@LANG@"><head><meta charset="utf-8"><title>Test</title><style>@CSS@</style></head>
<body class="biz"><main data-report><h1>原始标题</h1><p id="para">数字 <strong>强调</strong> 说明</p>
<div class="table-scroll"><table class="data"><thead><tr><th>金额</th><th>原因</th></tr></thead>
<tbody><tr><td id="amount" class="num">123.45</td><td id="empty"></td></tr></tbody></table></div>
<p id="notes">说明 &amp; 注释</p><p id="erase">清空</p>
<div data-report-ignore><span id="filter">初始</span></div><nav>目录</nav><button id="run">操作</button>
<textarea>输入</textarea><code>代码</code><svg width="60" height="32"><text>图</text></svg>
<script>const demo='<p>图</p>';document.getElementById('run').onclick=()=>{document.getElementById('filter').textContent='运行中'};</script>
</main></body></html>"""
    if body:html=html.replace('class="biz"><main data-report>','class="biz" data-report><main>')
    return html.replace('@LANG@',lang).replace('@CSS@',css)
with TemporaryDirectory(dir=base) as d,sync_playwright() as pl:
    temp=Path(d)
    for args in [('app','--page','report'),('app','--overseas','--page','report'),('html','--page','analysis'),('html','--overseas','--page','table'),('html',)]:
        assert 'reportEditor' not in ui(*args)
    invalid=temp/'系统.html'
    for html in ['<meta charset="utf-8"><body><p>系统</p></body>','<meta charset="utf-8"><body data-report><main data-report>重复</main></body>',
        '<body data-report>没有编码</body>','<meta charset="utf-8"><body data-report><button>应用按钮</button></body>',
        '<meta charset="utf-8"><body data-report><p>测试</p>']:
        invalid.write_text(html)
        assert package(invalid,ok=False)
        assert invalid.read_text()==html
    files=[]
    for name,lang,overseas in [('例子 #1.html','zh-CN',False),('Report 2.htm','en-US',True)]:
        css=temp/(name+'.css')
        md=ui('html',*(['--overseas'] if overseas else []),'--page','report','--css',css)
        assert 'references/report.md' in md['reportEditor'] and md['system']==('ads' if overseas else 'ant')
        assert 'report-editor' not in css.read_text()
        f=temp/name
        raw=fixture(lang,css.read_text(),not overseas)
        if overseas:raw='\ufeff'+raw.replace('\n','\r\n')
        f.write_bytes(raw.encode())
        assert package(f,check=True,ok=False)
        installed=package(f)
        assert installed=={'status':'installed','fields':10},installed
        packed=f.read_bytes()
        assert package(f,check=True)['status']=='ready' and package(f)['status']=='ready'
        assert packed==f.read_bytes() and packed.count(b'<!--report-editor:v1-->')==1
        f.write_bytes(packed.replace(b'123.45',b'222.22'))
        assert package(f,check=True,ok=False)
        assert package(f)['fields']==10
        assert package(f,check=True)['status']=='ready'
        files.append(f)
        snapshot=f.read_bytes()
        scanned=tool('check-html.mjs',f,'--editable','--mobile')
        assert scanned['edited'] and len(scanned['views'])==2 and not scanned['issues'],scanned
        assert all(v['readReady'] and v['fields']==10 for v in scanned['views']),scanned
        assert f.read_bytes()==snapshot
        print('PASS',lang,'read on open in both viewports and edit on demand, no writes',flush=True)
    print('PASS scope, Ant and ADS, unmarked and invalid inputs, integrity, idempotence, re-packaging',flush=True)
    before=set(temp.iterdir())
    errors=[]
    b=pl.chromium.launch(headless=True)
    c=b.new_context(offline=True)
    f=files[0]
    p=bind(c,f)
    assert p.evaluate("window.isSecureContext&&typeof showOpenFilePicker==='function'")
    assert status(p)==''
    nooverflow(p)
    assert p.locator('report-text').count()==10
    assert p.locator('button report-text,nav report-text,svg report-text,code report-text,textarea report-text,[data-report-ignore] report-text').count()==0
    reading(p)
    p.locator('h1 report-text').click()
    p.keyboard.insert_text('不能写入')
    assert p.locator('h1 report-text').text_content()=='原始标题'
    p.locator('#run').click()
    assert p.locator('#filter').text_content()=='运行中'
    start_edit(p)
    nooverflow(p)
    assert control(p).is_disabled()
    src=f.read_text()
    value='已修订 <b> & </script> $1 $& 25% ✅'
    ensure(p,'h1','原始标题').fill(value)
    ensure(p,'strong','强调').fill('重点')
    ensure(p,'#amount','222.22').fill('5,028.90')
    ensure(p,'#notes','说明 & 注释').fill('一行\n二行')
    ensure(p,'#empty','').fill('非空')
    ensure(p,'#erase','清空').fill('')
    p.get_by_role('button',name='阅读模式').click()
    reading(p)
    p.keyboard.press('Meta+s')
    assert p.locator('h1 report-text').text_content()==value
    assert p.locator('#amount report-text').text_content()=='5,028.90'
    assert p.evaluate('events.picks')==0
    start_edit(p)
    assert control(p).is_enabled()
    assert f.read_text()==src and p.evaluate('events.picks')==0
    control(p).click()
    result=status(p)
    assert '已保存到原文件' in result,(result,p.evaluate('events'))
    assert p.evaluate('[events.picks,events.requests,events.writes]')==[1,1,1]
    assert control(p).is_disabled()
    a=f.read_text()
    assert '5,028.90' in a and '重点' in a and '&lt;b&gt; &amp; &lt;/script&gt; $1 $&' in a
    assert '<report-text' not in a and 'contenteditable="plaintext-only"' not in a and '<span id="filter">初始</span>' in a
    def skeleton(doc):
        doc=re.sub(r'<!--rpe:(\d+)-->[^<]*?<!--/rpe:\1-->','TEXT',doc)
        return re.sub(r'data-rpe-sha="[a-f0-9]{64}"','HASH',doc)
    assert skeleton(a)==skeleton(src)
    ensure(p,'#amount','5,028.90').fill('9,999.00')
    p.keyboard.press('Control+s')
    assert '已保存' in status(p) and '9,999.00' in f.read_text()
    ensure(p,'#amount','9,999.00').fill('8,000.00')
    p.keyboard.press('Meta+s')
    assert '已保存' in status(p) and '8,000.00' in f.read_text()
    assert p.evaluate('[events.picks,events.requests,events.writes]')==[1,1,3]
    assert package(f,check=True)['fields']==10
    p.close()
    q=load(c,f)
    reading(q)
    assert q.locator('h1 report-text').text_content()==value
    start_edit(q)
    q.reload()
    start_edit(q)
    ensure(q,'h1',value)
    ensure(q,'#amount','8,000.00')
    ensure(q,'#empty','非空')
    ensure(q,'#erase','')
    ensure(q,'#notes','一行\n二行')
    assert q.locator('#filter').text_content()=='初始'
    q.close()
    print('PASS isolated disk file: inline edits, escaping, read mode, save + Ctrl/S + Cmd/S, one selection, reopen, preserved scripts, print and narrow widths',flush=True)
    src=f.read_bytes()
    for case,txt in [('cancel','取消'),('denied','权限'),('wrongname','不匹配'),('wrongid','不匹配'),('changed','不一致'),('race','不一致'),('writefail','未能保存'),('activation','权限')]:
        p=bind(c,f)
        start_edit(p)
        p.evaluate("x=>{events.mode=x}",case)
        ensure(p,'h1',value).fill('保留的修改')
        control(p).click()
        note=status(p)
        stats=p.evaluate('events')
        assert txt in note,(case,note,stats)
        assert f.read_bytes()==src and not stats['writes'] and control(p).is_enabled()
        ensure(p,'h1','保留的修改')
        if case in ('wrongid','wrongname','changed','cancel'):assert not stats['requests']
        if case in ('race','writefail'):assert stats['aborts']==1
        else:assert not stats['streams']
        if case=='activation':
            p.evaluate("events.mode='ok'")
            control(p).click()
            assert '已保存' in status(p) and p.evaluate('events.picks')==1
            assert '保留的修改' in f.read_text()
        p.close()
    p=c.new_page()
    p.add_init_script('window.showOpenFilePicker=undefined')
    p.goto(f.as_uri())
    assert status(p)==''
    start_edit(p)
    src=f.read_bytes()
    p.locator('h1 report-text').fill('未保存')
    control(p).click()
    assert '无法写回' in status(p) and f.read_bytes()==src
    ensure(p,'h1','未保存')
    p.close()
    print('PASS cancel, permission denied, filename or ID mismatch, external conflict, race, abort, retry after activation, unsupported API',flush=True)

    # Verify IndexedDB can retain an actual (read-only) temporary local file handle on file://.
    f=files[1]
    p=load(c,f)
    reading(p,True)
    nooverflow(p)
    p.evaluate("""()=>{
      document.addEventListener('dragover',e=>e.preventDefault());
      document.addEventListener('drop',e=>{e.preventDefault();window.testHandle=e.dataTransfer.items[0].getAsFileSystemHandle()})
    }""")
    cdp=c.new_cdp_session(p)
    for t in ('dragEnter','dragOver','drop'):
        cdp.send('Input.dispatchDragEvent',{'type':t,'x':6,'y':6,'data':{'items':[],'files':[str(f)],'dragOperationsMask':1}})
    p.evaluate("""async()=>{
      const file=await window.testHandle;
      const key=document.querySelector('script[data-rpe-id]').dataset.rpeId+'|'+location.pathname;
      return await new Promise((res,rej)=>{
        const db=indexedDB.open('local-html-report-handles-v1',1);
        db.onupgradeneeded=()=>db.result.createObjectStore('files');
        db.onsuccess=()=>{const tx=db.result.transaction('files','readwrite');
          tx.oncomplete=()=>res(true);tx.onabort=()=>rej('aborted');
          try{tx.objectStore('files').put(file,key)}catch(e){rej(e)}
          db.result.close()};
        db.onerror=()=>rej('failed')
      })
    }""")
    p.close()
    p=load(c,f)
    p.evaluate("""()=>{window.pickCount=0;window.showOpenFilePicker=async()=>{window.pickCount++;throw Error('no selection expected')}}""")
    start_edit(p,True)
    ensure(p,'h1','原始标题').fill('Read only handle')
    control(p,True).click()
    note=status(p)
    assert 'Write access' in note and not p.evaluate('window.pickCount'),note
    p.close()
    print('PASS local Chromium file handle recalled on file:// with actual read-only grant and write denied',flush=True)
    # Chromium only exposes origin-private storage on web origins here. Use two isolated in-memory
    # test URLs, first to verify the delivered gate, then to unit-test native streams against OPFS.
    url='https://report.test/Report%202.htm'
    def serve(route):
        doc=f.read_bytes()
        if not route.request.url.endswith('gate'):
            doc=doc.replace(b"location.protocol==='file:'",b"location.hostname==='report.test'")
        route.fulfill(status=200,content_type='text/html;charset=utf-8',body=doc)
    c.route('https://report.test/**',serve)
    p=c.new_page()
    p.set_default_timeout(5000)
    p.on('pageerror',lambda x:errors.append(str(x)))
    p.goto(url+'?gate')
    assert status(p)==''
    start_edit(p,True)
    p.locator('h1 report-text').fill('Unsaved edit')
    assert 'original local file' in status(p)
    p.locator('h1 report-text').fill('原始标题')
    assert status(p)==''
    p.goto(url)
    assert p.evaluate("typeof showOpenFilePicker==='function' && !!navigator.storage.getDirectory")
    p.evaluate("""async ([name,src])=>{
        const dir=await navigator.storage.getDirectory();
        const h=await dir.getFileHandle(name,{create:true});
        const w=await h.createWritable();await w.write(src);await w.close();
        window.showOpenFilePicker=async()=>[h];window.testFile=h;
    }""",[f.name,f.read_bytes().decode('utf-8')])
    start_edit(p,True)
    ensure(p,'h1','原始标题').fill('Findings')
    control(p,True).click()
    result=status(p)
    assert 'Saved to the original' in result,result
    read_back="async n=>Array.from(new Uint8Array(await (await (await (await navigator.storage.getDirectory()).getFileHandle(n)).getFile()).arrayBuffer()))"
    updated=bytes(p.evaluate(read_back,f.name))
    assert updated.startswith(b'\xef\xbb\xbf') and b'Findings' in updated and b'\r\n' in updated
    f.write_bytes(updated) # mirror the browser-private file for the next test navigation
    assert package(f,check=True)['fields']==10
    p.wait_for_function("""async()=>new Promise(resolve=>{
      const db=indexedDB.open('local-html-report-handles-v1');
      db.onsuccess=()=>{const r=db.result.transaction('files').objectStore('files').getAll();
      r.onsuccess=()=>resolve(r.result.some(h=>h?.name===window.testFile.name));db.result.close()};
    })""")
    p.close()
    q=c.new_page()
    q.set_default_timeout(5000)
    q.on('pageerror',lambda x:errors.append(str(x)))
    q.goto(url)
    q.evaluate("()=>{window.pickerAgain=0;window.showOpenFilePicker=async()=>{window.pickerAgain++;throw Error('already granted')}}")
    start_edit(q,True)
    ensure(q,'h1','Findings').fill('Next review')
    control(q,True).click()
    note=status(q)
    assert 'Saved to the original' in note and q.evaluate('window.pickerAgain')==0,note
    assert b'Next review' in bytes(q.evaluate(read_back,f.name))
    q.close()
    c.close()
    b.close()
    assert set(temp.iterdir())==before and not errors,errors
    print('PASS native Chromium OPFS file handles, exclusive stream, cached handle in IndexedDB after reopening, English UI, BOM + CRLF, no downloads or extra reports',flush=True)
