---
type: source
updated: 2026-12-31
sources: 1
---

# llm-wiki (Andrej Karpathy)

- 원본: [gist](https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f) (2026-12-31 확인). 원문은 `raw/`에 저장하지 않았다.

## 요약

질문할 때마다 원본을 다시 뒤지는 대신, LLM이 지식을 위키로 한 번 정리하고 계속 최신으로 유지하는 방식이다.

- 3계층: 수정하지 않는 원본, LLM이 쓰는 위키, 규칙을 정한 문서(`CLAUDE.md`)
- 3작업: 수집(ingest), 질의(query), 점검(lint). 좋은 답변은 위키 페이지로 되돌려 쌓는다.
- 길찾기: 내용 목록인 `index.md`와 시간순 기록인 `log.md`
- 폴더 구조와 페이지 형식은 정해 두지 않았다. 쓰는 사람이 맞춰 정한다.

## 이 저장소에서 바꾼 점

- `log.md` 대신 `history.md`를 로그로 쓰고, 현재 상태만 담는 `stats.md`를 더했다.
- 점검에 [wiki_lint.py](../../tools/wiki_lint.py)를 쓴다.
- 코드 저장소 안에 두므로 `docs/`의 기존 문서도 원본으로 친다.

## 반영한 페이지

- [작업 기록 체계](../projects/작업-기록-체계.md)
