---
type: source
updated: 2026-12-31
sources: 1
---

# CareMate 구조도

- 원본: [careMate_structure.pdf](../../raw/careMate_structure.pdf) (2026-12-31)

## 요약

같은 앱을 세 가지 방식으로 실행하는 모습과 바깥 서비스를 한 장에 그렸다.

| 방식 | 화면 | 서버와 저장 |
| --- | --- | --- |
| [웹 데모](../projects/웹-데모.md) | 데모B | 브라우저 안에서 모두 돈다. 새로고침하면 처음으로 돌아간다 |
| [SQLite MVP](../projects/SQLite-MVP.md) | 데모B와 같은 화면 | 컴퓨터 한 대의 작은 서버, SQLite 파일과 녹음 폴더 |
| [본 앱](../projects/CareMate-본-앱.md) | 휴대폰 앱 | [Supabase](../entities/Supabase.md) |

바깥 서비스는 카카오맵, Claude, 휴대폰 푸시, Soniox이고 그림에서 실제, 준비, 가상으로 나눠 표시했다.

## 그린 뒤 달라진 것

그림에는 처방약 인식 앱과 서버 함수가 없다. 그림의 서버 함수는 7개지만 지금은 9개다. [처방약 인식](../projects/처방약-인식.md)을 본다.
