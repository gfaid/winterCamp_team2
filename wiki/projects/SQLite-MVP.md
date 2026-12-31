---
type: project
updated: 2026-12-31
sources: 10
---
# SQLite MVP

Node 서버 하나와 SQLite 파일 하나로 도는 가벼운 판이다. 화면은 [데모B](웹-데모.md)와 같지만 기록이 남고, 가족이 각자 기기에서 같은 기록을 본다. ([mvp/README.md](../../mvp/README.md))

## 상태

- 2026-12-31에 만들었다. 서버 시험 12개를 통과했다.
- 같은 날 실제 [Claude](../entities/Claude-API.md)로 가상 진료 하나를 시험했다. 질문 2.3~2.8초(3회), 요약 5.6초, 쉬운 설명 2.3초였다.
- 실제 휴대폰에서는 시험하지 않았다(미확인).
- **`main`에는 없다.** `main`에 올렸다가 사용자의 요청으로 되돌렸고(커밋 `ab55717`), 작업 브랜치 `claude/affectionate-brown-y8hms3`에 있다. 다시 올리려면 되돌린 커밋을 먼저 되돌려야 한다. 그냥 병합하면 들어가지 않는다.

## 켜기

Node 22가 있는 컴퓨터에서 실행한다.

```bash
npm install
npm run mvp
```

화면에 나오는 주소를 연다. 같은 와이파이의 휴대폰은 "같은 와이파이" 주소로 연다. 다음부터는 `npm run mvp:start`면 된다. 시험은 `npm run mvp:build` 뒤에 `npm run test:mvp`로 한다.

- 설정은 [mvp/.env.example](../../mvp/.env.example)을 `mvp/.env`로 복사해 쓴다. 비워 두어도 켜진다.
- `LLM_API_KEY`가 없으면 예시 답을 쓴다. 있으면 실제 Claude를 하루 300번까지 부른다(`AI_DAILY_LIMIT`).
- 인터넷에 올릴 때는 `SAMPLE=off`로 연습용 계정을 없앤다.
- 기록은 `mvp/data`에 있다. 서버를 끄고 이 폴더를 복사하면 백업이 된다.

## 구조

- 서버가 Supabase와 같은 주소 형식으로 답하므로 앱 코드는 그대로다. 옮길 때는 앱에 적힌 주소만 바꾼다.
- 요약, 질문, 설명, 알림, 삭제는 `supabase/functions`의 코드를 고치지 않고 돌린다. 받아쓰기 키를 주는 함수만 [연습용](../../mvp/server/practiceStt.ts)이다.
- 표는 [schema.sql](../../mvp/server/schema.sql), 권한은 [access.js](../../mvp/server/access.js)에 있다. `supabase/migrations`나 데모B의 표를 바꾸면 이 두 파일도 맞춘다.

## 결정

- `[확정]` MVP 단계는 SQLite를 쓰고, [Supabase](../entities/Supabase.md) 서버는 나중을 위해 둔다.
- `[제안]` [공통 계약](../sources/공통-계약.md)은 아직 데이터 저장소를 Supabase로 정해 두었다. SQLite로 하는 것은 팀 확인이 필요하다.

## 남은 일

- 실제 받아쓰기: 지금은 마이크를 켜지 않고 가상 대화를 들려준다. [Soniox](../entities/Soniox.md) 키가 필요하고, 연습용으로 바꿔 둔 [녹음](../../mvp/web/recorder.js)과 키 함수도 진짜로 되돌려야 한다.
- 앱을 닫은 휴대폰의 푸시: 지금은 열어 둔 동안만 바로 뜨고, 나머지는 "받은 알림"에 쌓인다.
- 휴대폰의 내 위치: 와이파이 주소(`http`)에서는 브라우저가 위치를 주지 않는다. `https` 주소가 필요하다.
- 실제 지도: 이 서버의 주소를 [카카오](../entities/카카오맵.md)에 등록하기 전에는 그린 지도가 나온다.
- "기록에 물어보기"는 AI가 아니라 맞는 문장을 찾아 준다.
- 비밀번호 찾기와 자동 백업이 없다.

## 근거

- [mvp/README.md](../../mvp/README.md), [mvp/.env.example](../../mvp/.env.example), [package.json](../../package.json)
- [서버 함수 연결](../../mvp/server/functions.js), [시험](../../mvp/test/server.test.mjs), [공통 계약 원문](../../docs/CONTRACT.md)
- 시험 통과와 실제 Claude 시간은 2026-12-31 작업에서 쟀고, 따로 적은 문서는 없다.
