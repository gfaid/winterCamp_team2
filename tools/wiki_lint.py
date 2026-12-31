"""위키 구조 점검. 실행: python3 tools/wiki_lint.py

끊긴 링크, 고립된 페이지, index.md 누락, 머리말 오류를 찾는다. 문제가 있으면 1로 끝난다.
모순이나 낡은 정보는 사람이나 AI가 직접 읽고 확인해야 한다.
"""
import re
import sys
from pathlib import Path
from urllib.parse import unquote

TYPES = {"overview", "source", "entity", "concept", "project", "analysis"}


def links(path):
    text = re.sub(r"```.*?```", "", path.read_text(encoding="utf-8"), flags=re.S)
    for target in re.findall(r"\]\(([^)\s]+)\)", text):
        if not re.match(r"[a-z]+:|#", target):
            yield target, (path.parent / unquote(target.split("#")[0])).resolve()


def lint(root):
    root = Path(root).resolve()
    wiki = root / "wiki"
    index = wiki / "index.md"
    pages = [p for p in sorted(wiki.rglob("*.md")) if p != index]
    problems, inbound = [], {p: set() for p in pages}
    for p in [index, *pages, root / "CLAUDE.md", root / "stats.md", root / "history.md"]:
        for raw, target in links(p):
            if not target.exists():
                problems.append(f"끊긴 링크: {p.relative_to(root)} -> {raw}")
            elif target in inbound and target != p:
                inbound[target].add(p)
    for p in pages:
        name = p.relative_to(root)
        if index not in inbound[p]:
            problems.append(f"index.md에 없음: {name}")
        # 개요는 index.md에서 바로 들어가는 첫 페이지라 다른 연결이 없어도 된다
        if p.name != "overview.md" and not inbound[p] & set(pages):
            problems.append(f"고립된 페이지: {name}")
        head = re.match(r"---\n(.*?)\n---\n", p.read_text(encoding="utf-8"), re.S)
        meta = dict(re.findall(r"^(\w+): *(.+)$", head[1], re.M)) if head else {}
        if (
            meta.get("type") not in TYPES
            or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", meta.get("updated", ""))
            or not meta.get("sources", "").isdigit()
        ):
            problems.append(f"머리말 오류: {name}")
    return len(pages), problems


if __name__ == "__main__":
    count, problems = lint(Path(__file__).parents[1])
    print(*problems, f"페이지 {count}개, 문제 {len(problems)}개", sep="\n")
    sys.exit(bool(problems))
