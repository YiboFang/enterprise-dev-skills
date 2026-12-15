from pathlib import Path
from contextlib import nullcontext
base=Path(__file__).resolve().parent
exec((base/'test_local.py').read_text().split('with TemporaryDirectory(dir=base) as d,')[0])
direct=(base/'test_report.py').read_text()
exec(direct[direct.index('def load(context,f):'):direct.index('def fixture(lang')])
def init(f):
    f.write_text('<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"></head><body><main data-report><h1>标题</h1><p id="a" data-report-value="a">12.5</p><p id="b" data-report-value="b">2</p><output data-report-calc="sum a b"></output><table><tr data-report-key="A"><td>甲</td><td>1</td></tr><tr data-report-key="B"><td>乙</td><td>2</td></tr></table></main></body></html>')
    package(f)
def compare(p,ok=True):
    click(p,'比较并保留修改')
    p.get_by_role('dialog').wait_for(timeout=3000)
    if ok:
        assert p.get_by_role('button',name='应用到当前页').is_visible(),(errors,p.get_by_role('dialog').inner_text())
    else:
        assert p.get_by_role('textbox',name='我的修改').input_value().endswith('保留草稿')
        click(p,'返回')
def apply(p):
    click(p,'应用到当前页')
    p.locator('[data-report-tools] button[data-report-toggle]:enabled').wait_for()
def edit(p,key,value):
    if p.get_by_role('button',name='编辑报告').is_visible():click(p,'编辑报告')
    p.locator(key+' report-text').fill(value)
    assert p.locator(key+' report-text[data-dirty]').count()
with TemporaryDirectory(dir=base) as d,sync_playwright() as pl:
    temp=Path(d);errors=[]
    browser=pl.chromium.launch(headless=True)
    for local in [True,False]:
      f=temp/('server.html' if local else 'file.html');init(f)
      c=browser.new_context()
      with (session(f) if local else nullcontext()) as url:
        start=lambda:page(c,url) if local else bind(c,f)
        p=start(); q=start()
        edit(q,'#a','19')
        edit(p,'#b','7.5')
        assert '已保存' in save(p)
        snap=f.read_bytes()
        assert '不一致' in save(q)
        compare(q);apply(q)
        assert f.read_bytes()==snap
        assert q.locator('main output').text_content()=='26.5'
        assert q.locator('#a report-text').text_content()=='19'
        assert q.locator('#b report-text').text_content()=='7.5'
        assert q.locator('report-text[data-dirty]').count()==1
        assert '已保存' in save(q)
        assert q.locator('report-text[data-dirty]').count()==0
        package(f,'--check')
        p.close();q.close()
        p=start();q=start()
        assert p.locator('main output').text_content()=='26.5' and not p.locator('[contenteditable]').count()
        edit(q,'h1','我的标题')
        edit(p,'h1','文件新标题')
        assert '已保存' in save(p)
        assert '不一致' in save(q)
        snap=f.read_bytes()
        compare(q)
        assert q.get_by_role('button',name='应用到当前页').is_disabled()
        q.get_by_role('combobox').select_option('mine')
        apply(q)
        assert snap==f.read_bytes()
        edit(p,'#b','4')
        assert '已保存' in save(p) and '不一致' in save(q)
        compare(q);apply(q)
        assert '已保存' in save(q)
        assert '我的标题' in f.read_text() and '>4<!--' in f.read_text()
        package(f,'--check')
        p.close();q.close()
        p=start();q=start()
        edit(q,'h1','本地未保存')
        edit(p,'h1','同字段采用文件值')
        assert '已保存' in save(p)
        assert '不一致' in save(q)
        snap=f.read_bytes()
        compare(q)
        q.get_by_role('combobox').select_option('file')
        apply(q)
        assert q.locator('h1 report-text').text_content()=='同字段采用文件值'
        assert snap==f.read_bytes() and not q.locator('[data-dirty]').count()
        p.close();q.close()
        p=start()
        edit(p,'h1','空格后恢复')
        f.write_bytes(f.read_bytes()+b' ')
        assert '不一致' in save(p)
        compare(p);apply(p)
        assert '已保存' in save(p)
        package(f,'--check')
        p.close()
        print('PASS',local,'different fields, same-field choice, repeated conflict, dirty flags, computed display, whitespace conflict, explicit save, reopen')
        for case in ['insert','delete','reorder','script','replace']:
          p=start()
          edit(p,'h1','保留草稿')
          old=f.read_text()
          a,b=re.findall(r'<tr [^>]*>.*?</tr>',old)
          if case=='insert':changed=old.replace(b,'<tr><td>新增</td></tr>'+b)
          if case=='delete':changed=old.replace(b,'')
          if case=='reorder':changed=old.replace(a+b,b+a)
          if case=='script':changed=old.replace('<main data-report>','<script>throw Error()</script><main data-report>')
          if case=='replace':
            replacement=temp/'replacement.html'
            init(replacement)
            replacement.replace(f)
          else:f.write_text(changed)
          assert '不一致' in save(p) or case=='replace'
          if case!='replace' or local:compare(p,False)
          assert p.locator('h1 report-text').text_content()=='保留草稿'
          assert '保留草稿' not in f.read_text()
          p.close()
          f.write_text(old)
      c.close()
      f.write_text(f.read_text().replace('空格后恢复','外部修改'))
      package(f,'--check',good=False)
      package(f,'--rebaseline')
      package(f,'--check')
      f.write_text(f.read_text().replace('<h1>','<h1 style="color:red">'))
      package(f,'--rebaseline',good=False)
      print('PASS',local,'insert/delete/reorder/replacement and script changes blocked, guarded text rebaseline')
    f=temp/'dup.html'
    init(f)
    f.write_text(f.read_text().replace('data-report-key="B"','data-report-key="A"'))
    package(f)
    c=browser.new_context()
    with session(f) as url:
        p=page(c,url);q=page(c,url)
        edit(q,'tr:first-child td:last-child','99')
        edit(p,'h1','共同修改测试')
        assert '已保存' in save(p)
        assert '不一致' in save(q)
        compare(q)
        assert q.get_by_role('button',name='应用到当前页').is_disabled()
        click(q,'返回')
        assert q.locator('tr:first-child td:last-child report-text').text_content()=='99'
        assert '>99<!--' not in f.read_text()
    c.close()
    print('PASS duplicate row identity requires explicit choice and cancellation keeps draft')
    browser.close()
    assert not errors,errors
