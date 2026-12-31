---
type: overview
updated: 2026-12-31
sources: 9
---

# 전체 개요

이 위키가 지금까지 알고 있는 것을 한 장으로 모은 페이지. 새 자료로 결론이 바뀌면 이 페이지부터 고친다.

## 현재 결론

- CareMate는 진료 대화를 받아써 물어볼 질문을 띄우고, 쉬운 요약을 본인과 보호자에게 전하는 앱이다. [공통 계약](sources/공통-계약.md)
- 같은 기능을 세 가지로 돌린다. 공개된 [웹 데모](projects/웹-데모.md), 기록이 남는 [SQLite MVP](projects/SQLite-MVP.md), 휴대폰용 [본 앱](projects/CareMate-본-앱.md)이다.
- 지금은 MVP 단계라 SQLite를 쓰고, [Supabase](entities/Supabase.md)는 나중을 위해 준비해 두었다.
- AI는 [Claude](entities/Claude-API.md)를 쓴다. 가상 진료로 실제 응답을 확인했다. 받아쓰기([Soniox](entities/Soniox.md))는 키가 없어 아직 연결하지 않았고, 데모와 MVP는 예시 대화로 대신한다.
- 다음에 만들 것은 [처방약 인식](projects/처방약-인식.md)이다. 데모와 따로 만들고, 의약품 DB 대조는 자리만 둔다.
- 실제 휴대폰에서 확인한 것은 아직 없다.

## 열린 질문

- 처방약 인식에서 Claude를 부를 서버를 어디에 둘까? [비교](analyses/Claude-호출-서버-선택.md)
- 의약품 DB는 무엇으로 만들까? DUR 자료는 금기와 중복만 담고 있어 약 이름 전체를 대조하기에 맞지 않는다. [DUR 고시 자료](sources/DUR-고시-자료.md)
- ML Kit이 실제 처방전의 표를 얼마나 잘 읽을까? 아직 재지 않았다. [스캔 모델 비교](analyses/스캔-모델-비교.md)
- 본 앱과 데모B의 보호자 권한이 다르다. 최종 앱은 어느 쪽을 따를까? [가족과 보호자 권한](concepts/가족과-보호자-권한.md)
- 계약은 저장소를 Supabase로 정해 두었다. MVP의 SQLite를 팀이 합의했는가? [SQLite MVP](projects/SQLite-MVP.md)
