---
type: source
updated: 2026-12-31
sources: 2
---

# 식약처 DUR 고시 자료

- 원본: 공공데이터포털의 [병용금기약물](https://www.data.go.kr/data/15089525/fileData.do), [효능군중복주의약물](https://www.data.go.kr/data/15089542/fileData.do). 원본 CSV는 저장소에 없고, 줄인 표 [dur.json](../../demo-b/src/prescriptions/dur.json)이 있다.

## 요약

- 함께 먹으면 안 되는 성분의 짝과, 효능이 겹쳐 주의할 약의 목록이다.
- 무료이고 키가 필요 없다. 공공누리 제1유형이라 출처를 표시해야 한다.
- [build.mjs](../../demo-b/dur/build.mjs)로 앱에서 쓰는 작은 표로 줄였다. 데모B와 MVP가 파일로 품고 있으며 실시간 조회가 아니다.
- 처방약 인식에서 쓸 의약품 DB와는 다른 자료다. 이 자료는 금기와 중복을 보는 것이고, 모든 약 이름을 담은 목록이 아니다.

## 반영한 페이지

- [웹 데모](../projects/웹-데모.md), [의약품 확인 표시](../concepts/의약품-확인-표시.md)
