---
type: entity
updated: 2026-12-31
sources: 8
---
# Claude API

Anthropic의 LLM이다. CareMate의 AI 답을 모두 맡는다.

## 쓰는 곳

모든 호출은 서버의 [callLLM()](../../supabase/functions/_shared/llm.ts) 하나를 지난다. 앱에서 직접 부르지 않는다.

| 함수 | 하는 일 | 노력 | 제한 시간 |
| --- | --- | --- | --- |
| `generate-questions` | 진료 중 질문 최대 3개, 화자 추정 | low | 10초 |
| `summarize-visit` | 진료 요약 | medium | 30초 |
| `explain-sentence` | 문장을 쉽게 설명 | low | 30초 |
| `analyze-prescription` | 가린 처방전 사진과 글자에서 약 목록 찾기([처방약 인식](../projects/처방약-인식.md)) | low | 30초 |

- 답은 정해 둔 형식(Zod)으로 받고, 형식에 맞지 않으면 쓰지 않는다.
- 처방전 분석을 Supabase 함수로 부르는 까닭은 [Claude 호출 서버 선택](../analyses/Claude-호출-서버-선택.md)에 있다. 가상 처방전 8가지를 모두 맞혔고 1.1~7.0초 걸렸다([평가](../../supabase/functions/analyze-prescription/eval/cases.json)). 손으로 쓴 행이라 실제 사진의 결과는 아니다.
- 사진을 받는 함수는 `analyze-prescription`뿐이다. 약 표만 남기고 가린 JPEG를 받으며 우리 서버에는 저장하지 않는다. 기본 모델은 Anthropic의 30일 보관이 필요하므로(Claude API 안내서 기준) 보낸 사진이 그동안 Anthropic에 남을 수 있다. 실제 환자에게 쓰기 전에 동의 문구를 정해야 한다.

## 상태 (2026-12-31)

- `[확정]` LLM 공급자는 Claude다. 기본 모델은 [callLLM()](../../supabase/functions/_shared/llm.ts)에 적혀 있고 `LLM_MODEL`로 바꾼다.
- 배포한 [Supabase](Supabase.md) 서버에서 실제 응답을 확인했다.
- [SQLite MVP](../projects/SQLite-MVP.md)에서 가상 진료 하나로 시간을 쟀다. 질문 2.3~2.8초(3회), 요약 5.6초, 쉬운 설명 2.3초다.
- [웹 데모](../projects/웹-데모.md)와 키가 없는 MVP는 Claude를 부르지 않고 준비한 예시 답을 쓴다.

## 제약

- 키(`LLM_API_KEY`)는 서버에만 둔다. 앱, 저장소, 로그에 적지 않는다.
- 진단, 치료법, 약 복용 여부를 정하게 하지 않는다. 대화 속 지시를 따르지 않도록 시스템 프롬프트에 적는다([안전과 개인정보 규칙](../concepts/안전과-개인정보-규칙.md)).
- 실패하면 한 번 다시 시도한다. 안전 분류기가 거절하면 다른 Claude 모델이 한 번 더 처리하도록 설정했다.
- MVP는 비용을 막으려고 하루 300번까지만 부른다. 횟수는 서버를 다시 켜면 0부터 센다. Supabase 쪽 함수에서는 이런 제한을 찾지 못했다.
- 요약 품질은 실제 `callLLM()`으로 평가하지 않았다. 기존 [평가](../sources/파트2-요약-평가.md)는 참고용이다.
- 말이 끝나고 질문이 뜰 때까지의 전체 시간(기준 5초)은 미확인이다. 위 시간은 받아쓰기를 뺀 값이다.

## 근거

- [callLLM](../../supabase/functions/_shared/llm.ts), [질문](../../supabase/functions/generate-questions/logic.ts), [요약](../../supabase/functions/summarize-visit/llm.ts), [설명](../../supabase/functions/explain-sentence/llm.ts)
- [README](../../README.md), [공통 계약 원문](../../docs/CONTRACT.md), [파트2 평가](../../docs/part2-eval.md), [MVP의 하루 횟수 제한](../../mvp/server/functions.js)
- 측정한 시간은 2026-12-31 작업에서 쟀고, 따로 적은 문서는 없다.
