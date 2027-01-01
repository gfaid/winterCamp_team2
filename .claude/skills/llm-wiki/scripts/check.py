"""llm-wiki 점검. 파일을 읽기만 하고 고치지 않는다. 문제가 있으면 1로 끝난다.

실행: python3 .claude/skills/llm-wiki/scripts/check.py
"""
import re
import sys
from pathlib import Path
from urllib.parse import unquote

ROOT = Path(__file__).resolve().parents[4]
WIKI = ROOT / "llm-wiki"
INDEX = WIKI / "index.md"
PRIVATE = re.compile(
    r"[\w.+-]+@[\w-]+\.[\w.]+"  # 이메일
    r"|\b(?:sk-|sb_|AIza|ghp_|github_pat_|AKIA)[\w-]{10,}"  # 키
    r"|\beyJ[\w-]{10,}\.[\w-]{10,}"  # 토큰
    r"|[a-z0-9]{20}\.supabase\.co"  # 서버 주소
)


def links(path):
    text = re.sub(r"```.*?```", "", path.read_text(encoding="utf-8"), flags=re.S)
    for target in re.findall(r"\]\(([^)\s]+)\)", text):
        if not re.match(r"[a-z]+:|#", target):
            yield target, (path.parent / unquote(target.split("#")[0])).resolve()


def check():
    if not INDEX.exists():
        return 0, ["llm-wiki/index.md가 없음"]
    pages = [p for p in sorted(WIKI.rglob("*.md")) if p != INDEX]
    records = [p for p in (ROOT / n for n in ("CLAUDE.md", "history.md", "stats.md")) if p.exists()]
    problems, inbound = [], {p: set() for p in pages}
    for path in [INDEX, *pages, *records]:
        name = path.relative_to(ROOT)
        for raw, target in links(path):
            if not target.exists():
                problems.append(f"끊긴 링크: {name} -> {raw}")
            elif target in inbound and target != path:
                inbound[target].add(path)
        for number, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
            if PRIVATE.search(line):
                problems.append(f"키나 개인정보로 보임: {name}:{number}")
    for page in pages:
        name, text = page.relative_to(ROOT), page.read_text(encoding="utf-8")
        if INDEX not in inbound[page]:
            problems.append(f"index.md에 없음: {name}")
        if len(pages) > 1 and not inbound[page] - {INDEX}:
            problems.append(f"다른 페이지와 이어지지 않음: {name}")
        if not re.match(r"---\nupdated: \d{4}-\d{2}-\d{2}\n---\n", text):
            problems.append(f"날짜 머리말 없음: {name}")
        if not re.search(r"^## 출처\n+- \S", text, re.M):
            problems.append(f"출처 없음: {name}")
    return len(pages), problems


if __name__ == "__main__":
    count, found = check()
    print(*found, f"페이지 {count}개, 문제 {len(found)}개", sep="\n")
    sys.exit(bool(found))
