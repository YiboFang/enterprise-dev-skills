#!/usr/bin/env python3
"""Create and audit a single feature record. Never evaluates tests or evidence."""
import argparse
import json
from pathlib import Path
import re
import sys

HEADER = ['ID', '验收条件', '实现任务', '状态', '验证证据']
ALLOWED = {'待验', '待确认', '通过', '未通过', '受阻'}
TEMPLATE = Path(__file__).resolve().parents[1] / 'assets' / 'feature.md'


def empty(field):
    s = field.strip().lower()
    return (not s or s in {'无', '暂无', '待定', '通过', '待验', '无证据', '未验证',
                           '未执行', '未测试', '已完成', 'n/a', 'null', 'none', 'ok'}
            or re.search(r'〈[^〉]+〉|\{\{[^}]+\}\}|\b(todo|tbd|fixme)\b|待填写', s, re.I)
            or not re.search(r'\w', s))


def parse(line):
    return [s.strip() for s in re.split(r'(?<!\\)\|', line.strip()[1:-1])]


def inspect(text, final):
    rows = text.splitlines()
    seen, issues, passed = set(), [], 0
    active = False
    header = False
    fence = None
    for lineno, row in enumerate(rows, 1):
        line = row.strip()
        if line.startswith(('~~~', chr(96) * 3)):
            if fence is None:
                fence = line[:3]
            elif line.startswith(fence):
                fence = None
            continue
        if fence:
            continue
        if re.search(r'〈[^〉]+〉|\{\{TITLE\}\}', line):
            issues.append(f'L{lineno} 模板未填完')
        if line.startswith('|') and line.endswith('|') and parse(line) == HEADER:
            if header:
                issues.append(f'L{lineno} 验收表重复')
            active, header = True, True
            continue
        if not active:
            if re.match(r'^\|?\s*R\d+\s*\|', line):
                issues.append(f'L{lineno} 需求行不在验收表内')
            continue
        if not line or line.startswith('#'):
            active = False
            continue
        if not (line.startswith('|') and line.endswith('|')):
            issues.append(f'L{lineno} 缺少表格边界')
            continue
        values = parse(line)
        if len(values) == 5 and all(re.fullmatch(r':?-{2,}:?', v) for v in values):
            continue
        if len(values) != 5:
            issues.append(f'L{lineno} 应有五列，单元格内的竖线需转义')
            continue
        key, behavior, task, status, evidence = values
        if not re.fullmatch(r'R[1-9][0-9]*', key) or key in seen:
            issues.append(f'L{lineno} 编号无效或重复')
            continue
        seen.add(key)
        if empty(behavior):
            issues.append(key + ' 缺验收条件')
        if empty(task):
            issues.append(key + ' 缺实现任务')
        if status not in ALLOWED:
            issues.append(key + ' 状态无效')
        elif status == '通过':
            if empty(evidence):
                issues.append(key + ' 缺验证证据')
            else:
                passed += 1
        elif final or status in {'受阻', '待确认'}:
            issues.append(key + ' ' + status)
    if not header or not seen:
        issues.append('未找到有效的需求与验收表')
    return dict(structure='incomplete' if issues else 'complete', requirements=len(seen),
                recorded_pass=passed, issues=issues[:10], issue_count=len(issues))


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('mode', choices=['new', 'plan', 'verify'])
    p.add_argument('path', type=Path)
    p.add_argument('--title')
    a = p.parse_args()
    target = a.path
    if target.suffix.lower() != '.md':
        p.error('Choose a Markdown file (.md).')
    if a.mode == 'new':
        title = (a.title or target.stem).strip()
        if not title or len(title.splitlines()) != 1:
            p.error('Choose a single-line title.')
        content = TEMPLATE.read_text(encoding='utf-8').replace('{{TITLE}}', title)
        target.parent.mkdir(parents=True, exist_ok=True)
        with target.open('x', encoding='utf-8') as f:
            f.write(content)
        return {'created': str(target)}
    return inspect(target.read_text(encoding='utf-8-sig'), a.mode == 'verify')


if __name__ == '__main__':
    try:
        report = main()
        print(json.dumps(report, ensure_ascii=False))
        sys.exit(1 if report.get('issue_count') else 0)
    except (OSError, ValueError) as error:
        print(json.dumps({'error': str(error)}, ensure_ascii=False), file=sys.stderr)
        sys.exit(2)
