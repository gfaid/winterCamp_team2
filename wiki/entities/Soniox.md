---
type: entity
updated: 2026-12-31
sources: 7
---
# Soniox

말을 실시간으로 글로 바꾸는 받아쓰기(STT) 서비스다. 화자도 구분한다.

## 쓰는 곳

- [본 앱](../projects/CareMate-본-앱.md) 파트1의 진료 중 받아쓰기. [공통 계약](../sources/공통-계약.md)이 정한 서비스다.
- 서버 함수 [stt-token](../../supabase/functions/stt-token/soniox.ts)이 10분짜리 임시 키를 받아 앱에 준다. 본인이 녹음에 동의한 진행 중인 진료일 때만 준다.
- 앱은 임시 키로 Soniox에 직접 연결한다([soniox.ts](../../src/features/visit/soniox.ts)). 16kHz 모노 음성을 보내고 한국어, 화자 구분, 발화 종료 감지를 켠다.
- 발화가 끝나면 [Claude](Claude-API.md)로 질문을 만드는 흐름이 이어진다.

## 상태 (2026-12-31)

- 코드는 있지만 `SONIOX_API_KEY`가 없어 **실제로 받아써 본 적이 없다**. 한국어 정확도, 화자 구분, 걸리는 시간은 모두 미확인이다.
- [웹 데모](../projects/웹-데모.md)와 [SQLite MVP](../projects/SQLite-MVP.md)는 연결을 가로채 준비한 가상 대화를 보여 준다.
- 기본 모델은 `stt-rt-v6`이고 `SONIOX_MODEL`로 바꾼다.

## 제약

- 2027-01-15부터 시작 메시지에 넣은 `api_key`는 거절된다고 조사했다. 앱은 이미 WebSocket 하위 프로토콜로 키를 보낸다. 실제 휴대폰에서 되는지는 미확인이다.
- v5 모델은 2027-02-01에 없어진다고 조사했다.
- 위 두 날짜의 출처는 문서마다 다르게 적혀 있다. [사전 조사](../../docs/part1-research.md)는 공식 문서를 읽었다고 하고, [위험 검증](../../docs/part1-spike.md)은 검색 요약만 보았고 원문은 미확인이라고 한다. 키를 받을 때 공식 문서로 다시 확인한다.
- 화자 번호와 시간은 연결할 때마다 새로 시작한다. 다시 연결한 뒤의 1번을 앞의 1번과 같은 사람으로 보지 않는다.
- 발화 종료 감지를 켜면 화자 구분 정확도가 낮아진다고 한다.
- 끊긴 동안의 음성은 최대 60초까지 모았다가 보낸다. 그보다 길면 빠질 수 있다. 빈 구간을 다시 받아쓰는 서버 함수는 아직 없고, 만들려면 팀 합의가 필요하다.
- 요금은 미확인이다.

## 근거

- [파트1 녹음·STT 조사](../sources/파트1-녹음-STT-조사.md)([원문](../../docs/part1-research.md)), [파트1 스파이크](../sources/파트1-스파이크.md)([원문](../../docs/part1-spike.md))
- [앱 연결 코드](../../src/features/visit/soniox.ts), [임시 키](../../supabase/functions/stt-token/soniox.ts), [진료 확인](../../supabase/functions/stt-token/access.ts)
- [MVP의 연습용 대화](../../mvp/web/practice.js), [README](../../README.md)
