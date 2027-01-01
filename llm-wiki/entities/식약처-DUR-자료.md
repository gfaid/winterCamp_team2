---
updated: 2027-01-01
---

# 식약처 DUR 자료

DUR(의약품안전사용서비스)은 함께 먹으면 안 되는 약(병용금기) 같은 정보를 알려 주는 공공자료다.

## 지금 쓰는 방법

- 공공데이터포털에서 받은 파일을 `src/features/medicines/dur.json`으로 만들어 앱에 넣었다. 기준일은 2026-12-10이다.
- 실시간 자료가 아니다. 결과 화면에 기준일과 출처를 보여 준다.
- 본 앱의 약 일정과 데모B가 같은 파일을 쓴다.
- 바르거나 넣는 약은 비교하지 않고 미인식으로 둔다.
- 나이, 임신, 용량, 투여 기간 주의는 넣지 않았다.
- 자료에 없는 약은 안전하다는 뜻이 아니다. "확인하지 못했다"고 알린다.

## API로 바꿀 때의 후보

연결은 아직 시험하지 않았다.

- [DUR 품목정보](https://www.data.go.kr/data/15059486/openapi.do): 제품별 병용금기
- [DUR 성분정보](https://www.data.go.kr/data/15056780/openapi.do): 성분별 병용금기
- [의약품 제품 허가정보](https://www.data.go.kr/data/15095677/openapi.do): 약 이름으로 주성분 찾기

## 관련 페이지

- [약봉투 읽기 규칙](../concepts/약봉투-읽기-규칙.md): 제형이 없는 약 이름을 이 자료로 확인한다

## 출처

- [README](../../README.md)의 "DUR 자료", `src/features/medicines/dur.ts`, `src/features/medicines/drugData.ts`, 약 관리 기획서(2026-12-31)
