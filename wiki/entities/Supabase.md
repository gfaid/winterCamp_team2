---
type: entity
updated: 2026-12-31
sources: 7
---
# Supabase

로그인, PostgreSQL, 파일 저장, 실시간 알림, 서버 함수(Edge Functions)를 함께 주는 서비스다.

## 쓰는 곳

- [본 앱](../projects/CareMate-본-앱.md)의 데이터와 서버. [공통 계약](../sources/공통-계약.md)이 정한 저장소다.
- 앱은 [src/lib/supabase.ts](../../src/lib/supabase.ts)로 연결한다. 표와 권한은 `supabase/migrations`, 서버 함수는 `supabase/functions`에 있다.
- [웹 데모](../projects/웹-데모.md)와 [SQLite MVP](../projects/SQLite-MVP.md)는 Supabase에 접속하지 않고, 같은 주소 형식으로 답하는 자체 서버를 쓴다.

| 함수 | 하는 일 |
| --- | --- |
| `stt-token` | 받아쓰기용 임시 키 주기 |
| `generate-questions` | 진료 중 질문 만들기 |
| `summarize-visit` | 진료 요약 |
| `explain-sentence` | 문장을 쉽게 설명 |
| `analyze-prescription` | 가린 처방전 사진과 글자에서 약 목록 찾기 |
| `notify` | 알림 보내기 |
| `delete-data` | 녹음, 진료, 계정 지우기 |
| `purge-audio` | 30일 지난 녹음 지우기 |

## 상태 (2026-12-31)

- 서울 지역에 마이그레이션 6개와 함수 8개를 배포했다. 가상 진료로 질문, 요약, 쉬운 설명을 실제 [Claude](Claude-API.md) 응답으로 확인했다.
- 사용자와 데이터는 없다. 데모 데이터는 비밀번호가 공개되어 있어 넣지 않았다.
- [처방약 인식](../projects/처방약-인식.md) 앱은 로그인, 진료 읽기, `analyze-prescription`을 쓴다. 약 목록은 휴대폰에 저장한다.
- `[확정]` 나중을 위해 그대로 두고, MVP 단계는 SQLite를 쓴다.
- `SONIOX_API_KEY`와 `CRON_SECRET`이 없다. 그래서 실제 받아쓰기와 30일 지난 녹음 지우기가 돌지 않는다.

## 제약

- 배포한 함수는 커밋 `aa13105`의 코드다. `analyze-prescription`만 `bc24987`이다. `main`에 올려도 저절로 바뀌지 않으므로 다시 배포해야 한다.
- 비밀키는 Edge Function Secrets에만 둔다. 앱의 `EXPO_PUBLIC_` 변수에는 공개해도 되는 값만 넣는다.
- 녹음 자동 삭제에는 `CRON_SECRET`과 함께 Vault에 값 2개를 넣어야 한다([0304 마이그레이션](../../supabase/migrations/0304_purge_audio_schedule.sql)). 배포한 서버에서 실제로 지워지는지는 미확인이다.
- 요약은 뒤에서 도는 작업이다. 무료 요금제의 150초 제한 때문에 Claude 호출을 한 번에 30초로 묶었다([코드 주석](../../supabase/functions/summarize-visit/llm.ts) 기준).
- 녹음 파일은 분당 약 1.9MB라 27분쯤이면 50MB다. 배포한 서버의 업로드 한도는 미확인이다.

권한 규칙은 [가족과 보호자 권한](../concepts/가족과-보호자-권한.md)에서 다룬다.

## 근거

- [README의 "Edge Function"](../../README.md), [공통 계약 원문](../../docs/CONTRACT.md), [파트1 사전 조사](../../docs/part1-research.md)
- [공통 마이그레이션](../../supabase/migrations/0001_init.sql), [녹음 삭제 예약](../../supabase/migrations/0304_purge_audio_schedule.sql), [요약의 LLM 연결](../../supabase/functions/summarize-visit/llm.ts)
