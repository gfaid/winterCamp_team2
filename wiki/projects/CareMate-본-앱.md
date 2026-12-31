---
type: project
updated: 2026-12-31
sources: 11
---
# CareMate 본 앱

병원 도착을 알리고, 진료 대화를 받아써 질문을 띄우고, 쉬운 요약을 본인과 보호자에게 전하는 휴대폰 앱이다. 화면은 `app/`, 기능은 `src/`, 서버와 DB는 `supabase/`에 있다. ([README](../../README.md))

Expo SDK 58, React Native 0.88을 쓴다. 푸시, 도착 감지, 백그라운드 녹음 때문에 Expo Go로는 실행할 수 없고 개발 빌드가 필요하다.

## 상태

세 파트를 작업 브랜치 `claude/affectionate-brown-y8hms3`에 합쳐 이어서 작업한다.

| 파트 | 범위 | 상태 (2026-12-31) |
| --- | --- | --- |
| 0단계 | 공통 뼈대 | 완료 |
| 1 | 도착 감지, 녹음, 받아쓰기, 실시간 질문 | 구현됨. 실제 휴대폰 확인이 남음 |
| 2 | 요약, 쉬운 설명, 기록, 질문 담기 | 구현됨. [질문 화면](../../src/features/records/screens/QuestionsScreen.tsx)도 합쳐져 있다 |
| 3 | 로그인, 구독, 가족, 알림, 삭제 | 구현됨. 실제 휴대폰 푸시 확인이 남음 |

- README의 진행표는 질문 화면을 아직 "진행 중"과 "빈 화면"으로 적고 있다. 코드와 다르다.
- 파트 사이의 함수는 [src/contracts/index.ts](../../src/contracts/index.ts)로만 부르고, 모두 진짜 구현이다.
- 서버는 [Supabase](../entities/Supabase.md)에 배포했다. 이 앱을 배포한 서버에 연결해 실행한 기록은 찾지 못했다(미확인).
- [Soniox](../entities/Soniox.md) 키가 없어 실제 받아쓰기는 아직 되지 않는다.
- 푸시는 [app.config.ts](../../app.config.ts)의 EAS 프로젝트 번호가 비어 있어 꺼져 있다. 알림은 앱 안의 목록에만 쌓인다.

## 결정

- `[확정]` 기술 스택, 폴더 소유권, 파트 간 인터페이스는 [공통 계약](../sources/공통-계약.md)을 따른다. 바꾸려면 팀 합의가 먼저다.
- `[확정]` LLM은 [Claude](../entities/Claude-API.md)이고 `callLLM()`으로만 부른다.
- `[확정]` 녹음은 `expo-audio`로 하고, 바꿀 수 있게 [어댑터](../../src/features/visit/recorder.ts) 뒤에 둔다.
- `[확정]` 예약, 지도, 약 시간처럼 시안에만 있는 기능은 넣지 않았다. [데모B](웹-데모.md)에만 있는 기능을 앱에 넣으려면 팀이 먼저 정해야 한다.

규칙은 [진료 상태 흐름](../concepts/진료-상태-흐름.md), [안전과 개인정보 규칙](../concepts/안전과-개인정보-규칙.md), [가족과 보호자 권한](../concepts/가족과-보호자-권한.md)에 정리한다.

## 남은 일

- Android와 iOS 개발 빌드를 실제 휴대폰에 설치해 실행하기. 지금까지 화면은 웹에서만 확인했다.
- 도착, 동의, 녹음, 질문, 종료를 실제 휴대폰에서 확인하고, 말이 끝난 뒤 5초 안에 질문이 뜨는지 재기([파트1 스파이크](../sources/파트1-스파이크.md)).
- 연결이 끊긴 구간을 종료 뒤 다시 받아쓰기. 계약에 맡을 서버 함수가 없어 팀 합의가 필요하다.
- Android 화면이 잠긴 동안의 녹음 확인하기.
- 실제 푸시를 받고 눌러 요약을 여는 것 확인하기(README의 "푸시 켜기" 설정이 먼저다).
- 실제 Claude로 요약 품질을 다시 평가하기([파트2 요약 평가](../sources/파트2-요약-평가.md)).
- [처방약 인식](처방약-인식.md)은 따로 만드는 중이고 앱에 연결되어 있지 않다.

## 근거

- [README](../../README.md), [공통 계약 원문](../../docs/CONTRACT.md)
- [파트1 사전 조사](../../docs/part1-research.md), [파트1 위험 검증](../../docs/part1-spike.md), [파트2 평가](../../docs/part2-eval.md)
- [질문 화면 경로](../../app/questions/index.tsx), [앱 설정](../../app.config.ts), [package.json](../../package.json)
