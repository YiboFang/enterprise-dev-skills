"""Temporary reports only. No external HTTP, no user browser profile."""
from pathlib import Path
from tempfile import TemporaryDirectory
from subprocess import run, Popen, PIPE
from contextlib import contextmanager
import http.client, sys, re, json, os, time, shutil, select
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
base=Path(__file__).resolve().parent
skill=Path(sys.argv[1]) if len(sys.argv)>1 else base.parent/'skills/enterprise-antd-ui'
script=skill/'scripts/report.mjs'
def package(f,*args,good=True):
    r=run(['node',str(script),str(f),*args],capture_output=True,text=True,timeout=12)
    assert (r.returncode==0)==good,r.stderr
    if good:return json.loads(r.stdout)
@contextmanager
def session(f,history=None):
    proc=Popen(['node',str(script),'--serve',str(f),*(['--history',str(history)] if history else [])],stdout=PIPE,stderr=PIPE,text=True)
    try:
        assert select.select([proc.stdout],[],[],8)[0]
        url=proc.stdout.readline().strip()
        if not url:raise Exception(proc.stderr.readline())
        assert re.match(r'^http://127\.0\.0\.1:\d+/report/[a-f0-9]{64}/$',url)
        yield url
    finally:
        proc.terminate()
        proc.wait(timeout=5)
        assert not proc.stderr.read(),proc.returncode
def request(url,data=None,origin=None,sub=None):
    u=urlparse(url)
    conn=http.client.HTTPConnection(u.hostname,u.port,timeout=5)
    conn.request('POST' if data is not None else 'GET',sub if sub else u.path+('save' if data is not None else ''),body=json.dumps(data).encode() if data is not None else None,
        headers={'Origin':origin or 'http://'+u.netloc,'X-Report-Editor':'1','Content-Type':'application/json'})
    r=conn.getresponse()
    out=r.status,r.read()
    conn.close()
    return out
def page(c,url):
    p=c.new_page()
    p.set_default_timeout(3500)
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.add_init_script("window.showOpenFilePicker=undefined")
    p.goto(url)
    assert not p.locator('[contenteditable]').count()
    return p
def click(p,name):
    p.get_by_role('button',name=name,exact=True).click()
def save(p):
    click(p,'保存文件')
    p.locator('[data-report-tools] button[data-report-toggle]:enabled').wait_for()
    return p.locator('[data-report-tools] output').text_content()
with TemporaryDirectory(dir=base) as d,sync_playwright() as pl:
    t=Path(d); f=t/'报告.html'; other=t/'elsewhere'/f.name
    other.parent.mkdir()
    f.write_text("""<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>Test</title></head>
    <body class="biz"><main data-report><h1>原件</h1><p id="rich" data-report-rich>**重点** _斜体_ <span>内容</span></p>
    <span data-report-value="a" id="one">12.5</span><span data-report-value="b" id="two">2</span>
    <output data-report-calc="sum a b" id="sum"></output><span data-report-calc="ratio a b" id="ratio"></span>
    <strong data-report-calc="difference a b" id="diff"></strong><meter min="0" max="50" data-report-calc="sum a b"></meter>
    </main></body></html>""")
    package(f);package(f,'--check')
    src=f.read_bytes()
    other.write_bytes(src)
    errors=[]
    b=pl.chromium.launch(headless=True)
    c=b.new_context()
    c.route('**/*',lambda r:r.continue_() if r.request.url.startswith('http://127.0.0.1:') else r.abort())
    with session(f) as url:
        data={'id':re.search(rb'data-rpe-id="([^"]+)"',src)[1].decode(),'revision':re.search(rb'data-rpe-sha="([^"]+)"',src)[1].decode(),'edits':[['1','abc']]}
        assert request(url)==(200,src)
        assert request(url,sub='/')[0]==404
        assert request(url,data,origin='https://example.invalid')[0]==403
        assert request(url,{**data,'edits':[['9999','bad']]})[0]==400
        assert request(url,{**data,'path':'other'})[0]==400
        assert f.read_bytes()==src
        p=page(c,url)
        q=page(c,url)
        assert p.locator('#rich strong').text_content()=='重点'
        assert p.locator('#rich em').text_content()=='斜体'
        assert p.locator('#sum').text_content()=='14.5'
        assert p.locator('#ratio').text_content()=='6.25'
        click(p,'编辑报告')
        assert not p.locator('#sum report-text').count()
        p.locator('#two report-text').fill('0')
        assert p.locator('#ratio').text_content()=='—'
        p.locator('#two report-text').fill('7.5')
        assert p.locator('#sum').text_content()=='20'
        assert p.locator('#diff').text_content()=='5'
        assert p.locator('meter').evaluate('e=>e.value')==20
        p.locator('#rich report-text').first.fill('**修订** _A_ '+chr(96)+'code'+chr(96)+' <i>literal</i>')
        click(p,'阅读模式')
        assert p.locator('#rich strong').text_content()=='修订'
        assert p.locator('#rich code').text_content()=='code' and not p.locator('#rich i').count()
        assert src==f.read_bytes()
        click(p,'编辑报告')
        assert '已保存' in save(p)
        assert src!=f.read_bytes() and other.read_bytes()==src
        assert b'&lt;i&gt;literal&lt;/i&gt;' in f.read_bytes()
        assert not list(t.glob('*.tmp')) and set(t.iterdir())=={f,other.parent}
        package(f,'--check')
        p.reload()
        assert p.locator('#rich strong').text_content()=='修订' and p.locator('#sum').text_content()=='20'
        assert not p.locator('[contenteditable]').count()
        snap=f.read_bytes()
        click(q,'编辑报告')
        q.locator('h1 report-text').fill('旧版的修改')
        assert '不一致' in save(q) and f.read_bytes()==snap and q.locator('h1 report-text').text_content()=='旧版的修改'
        q.close()
        click(p,'编辑报告')
        p.locator('h1 report-text').fill('新标题')
        assert '已保存' in save(p) and '新标题' in f.read_text()
        p.close()
    print('PASS exact local path, no picker, no copy, transient modes, rich text + safe markup, sum/difference/ratio/meter, reload + stale-window conflict',flush=True)
    hist=t/'revisions';old=f.read_bytes()
    with session(f,hist) as url:
        p=page(c,url);click(p,'编辑报告')
        p.locator('h1 report-text').fill('有历史')
        assert '已保存' in save(p)
        assert len(list(hist.iterdir()))==1 and next(hist.iterdir()).read_bytes()==old
        p.locator('h1 report-text').fill('外部冲突')
        changed=f.read_bytes()+b' '
        f.write_bytes(changed)
        assert '不一致' in save(p) and f.read_bytes()==changed and len(list(hist.iterdir()))==1
        p.close()
    package(f,'--serve',good=False)
    assert not errors,errors
    c.close(); b.close()
    print('PASS opted-in history, external edit detection, inconsistent reports refused, no live listener retained',flush=True)
    if (base/'webtest.m').exists():
        exe=t/'app'
        run(['clang','-fobjc-arc','-framework','WebKit','-framework','Cocoa',str(base/'webtest.m'),'-o',str(exe)],check=True,timeout=45)
        with session(other) as url:
            r=run([str(exe),url],capture_output=True,text=True,timeout=20)
            assert r.returncode==0 and 'WebKit 42' in other.read_text(),(r.returncode,r.stdout,r.stderr[-400:])
            package(other,'--check')
        print('PASS Apple WebKit isolated WKWebView edit and save',flush=True)
