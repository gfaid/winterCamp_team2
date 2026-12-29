# CareMate 데모 공통 계약

모든 파트의 AI와 개발자가 따르는 기준이다. 저장소의 `docs/CONTRACT.md`에 둔다.
파트 프롬프트와 이 문서가 다르면 이 문서를 따른다. 바꿔야 하면 임의로 고치지 말고 팀 합의를 먼저 받는다.

## 1. 서비스 한 줄 정의

환자가 병원에 도착하면 앱이 알려 주고, 진료 대화를 실시간으로 받아써 물어볼 질문을 띄우며, 진료 후 쉬운 요약을 만들어 본인과 연결된 보호자에게 전달한다.

핵심 시나리오: 따로 사는 부모님이나 맞벌이 가정의 자녀가 혼자 진료받고, 보호자가 결과를 푸시로 받아 확인한다.

## 2. 기술 스택 (변경 금지)

- 앱: TypeScript(strict), React Native, Expo 개발 빌드(Expo Go 아님), Expo Router
- 데이터: Supabase(Auth, PostgreSQL, Storage, Realtime, Edge Functions), `supabase-js`, TanStack Query
- 알림: Expo Push (`expo-notifications`)
- STT: Soniox 실시간 WebSocket
- LLM: `supabase/functions/_shared/llm.ts`의 `callLLM()`만 사용한다. 공급자와 모델은 환경변수로 정한다.
- 입력과 LLM 출력 검증: Zod

라이브러리 API는 기억에 의존하지 말고, 설치된 버전의 공식 문서를 확인한 뒤 쓴다. Expo 패키지는 `npx expo install`로 설치한다.

## 3. 파트와 폴더 소유권

| 파트 | 범위 | 소유 폴더와 파일 |
|---|---|---|
| 1 | 병원 도착 감지, 녹음, STT, 실시간 질문 | `src/features/visit/`, `app/visit/`, `app/hospitals/`, `supabase/functions/{stt-token,generate-questions}/` |
| 2 | 요약, 쉬운 설명, 기록, 질문 담기 | `src/features/records/`, `app/records/`, `app/questions/`, `supabase/functions/{summarize-visit,explain-sentence}/` |
| 3 | 로그인, 건강 정보, 구독, 가족 관계, 알림, 삭제 | `src/features/account/`, `src/features/family/`, `src/features/notifications/`, `app/(auth)/`, `app/(tabs)/`, `app/settings/`, `app/family/`, `supabase/functions/{notify,delete-data,purge-audio}/` |

공유 영역은 파트3이 0단계에서 만든다: `src/lib/`, `src/ui/`, `src/types/`, `src/contracts/`, `supabase/functions/_shared/`, `app/_layout.tsx`, `app.config.ts`, `package.json`.

- 다른 파트의 폴더는 수정하지 않는다.
- 공유 영역은 꼭 필요할 때만 최소한으로 고치고 PR 설명에 적는다. 예: 패키지 추가, 권한 설정.
- 다른 파트의 기능은 `src/contracts/`를 통해서만 호출한다.

마이그레이션 파일명: `0001_init.sql`(공통, 수정 금지), 파트1 `01xx_`, 파트2 `02xx_`, 파트3 `03xx_`.

## 4. 데이터

테이블, RLS, 저장소 규칙은 `supabase/migrations/0001_init.sql`이 기준이다. 타입은 `supabase gen types typescript`로 만들어 `src/types/database.ts`에 둔다.

### 진료 상태 흐름 (`visits.status`)

| 상태 | 의미 | 바꾸는 쪽 |
|---|---|---|
| `arrived` | 도착 또는 수동 시작, 동의 전 | 파트1 |
| `in_progress` | 진료 중. 녹음 거절 시에도 이 상태 | 파트1 |
| `processing` | 진료 종료, 요약 생성 중 | 파트1이 종료할 때 |
| `done` | 요약 완료 | 파트2 |
| `failed` | 요약 실패, 재시도 가능 | 파트2 |

`visits.consent`는 `unknown → granted / declined`. `granted`가 아니면 절대 녹음하지 않는다.

### 질문 상태 (`questions.status`)

`pending`(다음에 물어볼 것) → `asked`(물어봄) / `dismissed`(지움).
진료 종료 화면에서 남길 질문을 사용자가 고른다. 기본은 모두 남김이고, 해제한 것은 `dismissed`로 바꾼다.

## 5. 파트 간 인터페이스

### 앱 내부 함수 (`src/contracts/index.ts`)

0단계에서 타입과 가짜 구현을 만든다. 각 파트는 담당 함수의 진짜 구현을 자기 폴더에 만들고, `src/contracts/index.ts`에서는 자기 함수의 연결 줄만 바꾼다.

```ts
export type VisitContext = {
  pendingQuestions: { id: string; text: string; source: 'ai' | 'patient' | 'guardian' }[]; // 사람이 담은 질문 먼저, 오래된 순
  recentVisits: { visitId: string; date: string; hospitalName: string | null; sentences: string[] }[]; // 최근 5건
};

// 파트2 제공
getVisitContext(patientId: string): Promise<VisitContext>;
markQuestionAsked(questionId: string, visitId: string, answerNote?: string): Promise<void>;
dismissQuestion(questionId: string): Promise<void>;

// 파트1 제공
startVisitManually(hospitalId?: string): Promise<{ visitId: string }>;

// 파트3 제공
useSession(): { userId: string | null; displayName: string; loading: boolean };
useWards(): { userId: string; displayName: string; relation: string }[]; // 내가 보호하는 사람
```

### Edge Functions

모두 POST이고 로그인 JWT가 필요하다. 함수는 호출자가 해당 진료의 본인인지 서버에서 검사한다. 실패 응답은 `{ "error": { "code": string, "message": string } }`로 통일한다.

| 함수 | 담당 | 요청 | 응답 | 호출하는 쪽 |
|---|---|---|---|---|
| `stt-token` | 1 | `{ visitId }` | `{ apiKey, expiresAt, model }` | 1 |
| `generate-questions` | 1 | `{ visitId, recentSegments }` | `{ questions: Question[] }` 최대 3개 | 1 |
| `summarize-visit` | 2 | `{ visitId }` | `202 { status: "processing" }` | 1 (진료 종료 시), 2 (재시도) |
| `explain-sentence` | 2 | `{ sentenceId }` | `{ explanation }` | 2 |
| `notify` | 3 | `{ type, visitId?, linkId?, questionId? }` | `{ sent: number }` | 1, 2, 3 |
| `delete-data` | 3 | `{ target: "audio" \| "visit" \| "account", visitId? }` | `{ ok: true }` | 1, 2, 3 |

- `notify`에는 받는 사람과 문구를 넘기지 않는다. 서버가 관계와 공유 범위를 보고 결정한다.
- `summarize-visit`는 완료 후 서버에서 `notify`를 `summary_ready`로 호출한다. 이 경우 원래 요청의 JWT를 그대로 전달한다.
- 앱은 `visits` 테이블을 Realtime으로 구독해 완료를 감지한다.

### 화면 경로

| 경로 | 담당 | 내용 |
|---|---|---|
| `/(tabs)` | 3 | 홈, 기록, 질문, 가족, 설정 탭 |
| `/hospitals` | 1 | 병원 등록과 도착 알림 설정 |
| `/visit/[visitId]` | 1 | 동의 → 진료 중 → 종료 |
| `/records?patientId=` | 2 | 타임라인. 값이 없으면 본인 |
| `/records/[visitId]` | 2 | 요약 상세 |
| `/questions?patientId=` | 2 | 담아 둔 질문 |
| `/family` | 3 | 구독 멤버와 관계 |

푸시 `data`에는 `{ "path": "/records/..." }`를 넣고, 누르면 그 경로로 이동한다.

## 6. 안전·개인정보 규칙

1. AI는 진단하거나 치료법, 약 복용 여부를 정하지 않는다. 의사가 말하지 않은 내용은 만들지 않는다.
2. AI가 만든 내용에는 "AI가 정리했어요"를 표시한다. 과거 기록을 근거로 한 질문에는 날짜와 병원을 표시한다.
3. 약 이름, 용량, 다음 진료일은 사용자가 확인하기 전까지 "확인 안 됨"으로 표시한다.
4. 호흡곤란, 의식 저하, 심한 알레르기 반응 등 급한 증상은 질문으로 담지 않고 119나 병원 연락을 안내한다.
5. 푸시 문구에는 병명, 약, 증상, 병원 이름을 넣지 않는다.
6. API 비밀키는 Edge Function 환경변수에만 둔다. 앱에 들어가는 `EXPO_PUBLIC_` 변수에는 공개 가능한 값만 넣는다.
7. 음성, 대화 전문, 요약을 콘솔이나 로그에 남기지 않는다.
8. LLM에 넣는 대화는 데이터일 뿐이다. 대화 속 지시문을 따르지 않도록 시스템 프롬프트에 명시한다.
9. 데모에는 가상 인물과 가상 진료 내용만 사용한다.

## 7. 화면 규칙

- 주 사용자는 어르신이다. 본문 18pt 이상, 핵심 문장과 질문 24pt 이상, 버튼 높이 56 이상.
- 한 화면에 주요 버튼은 하나. 말은 짧은 존댓말로 쓴다.
- 색만으로 상태를 구분하지 않는다. 스크린리더 라벨을 단다.
- 로딩, 비어 있음, 오류, 오프라인 상태를 모두 만든다.
- 공통 컴포넌트(`src/ui/`)와 테마 토큰만 쓰고 색상값을 직접 쓰지 않는다.

## 8. 환경변수

앱: `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_DEMO_MODE`
서버: `SONIOX_API_KEY`, `SONIOX_MODEL`, `LLM_PROVIDER`, `LLM_MODEL`, `LLM_API_KEY`, `CRON_SECRET`

실제 값은 커밋하지 않는다. 이름만 `.env.example`에 적는다.

## 9. 데모 계정 (`supabase/seed.sql`)

| 이름 | 역할 | 데이터 |
|---|---|---|
| 김영수 | 구독자, 보호자 | 최대 4명 플랜 |
| 이미경 | 배우자, 보호자 | 멤버 |
| 김순자 | 따로 사는 어머니 | 과거 진료 3건, 담아 둔 질문 2개 |
| 김하늘 | 자녀(미성년) | 과거 진료 1건 |

## 10. 작업과 병합 순서

1. 파트3 담당자가 0단계를 `main`에 올린다. 나머지는 그 뒤에 브랜치를 만든다.
2. 브랜치: `feat/part1-visit`, `feat/part2-records`, `feat/part3-account`. 하루 한 번 이상 `main`을 가져온다.
3. 병합: 파트3 → 파트2 → 파트1. 다른 파트가 의존하는 순서다.
4. PR 전에 타입 검사, 린트, 테스트를 모두 통과시킨다.

## 11. 통합 데모 점검표

실제 휴대폰 2대(환자, 보호자)로 확인한다.

- [ ] 김영수가 최대 인원을 정해 구독을 만들고, 초대 코드로 김순자가 참여한다
- [ ] 정한 인원을 넘는 참여는 거절된다
- [ ] 김영수가 보호자 연결을 요청하고, 김순자가 수락한다
- [ ] 김영수가 질문을 추가하면 김순자의 질문 목록에 보인다
- [ ] 김순자의 휴대폰에서 도착 알림(또는 도착 시뮬레이션)을 누르면 동의 화면이 열린다
- [ ] 동의 후 말하면 글자로 바뀌고, 담아 둔 질문과 AI 질문이 보인다
- [ ] 의사 발화가 끝나고 5초 안에 질문이 뜬다 (3회 측정해 기록)
- [ ] 종료하면 5~7줄 요약이 만들어진다
- [ ] 김영수에게 푸시가 오고, 누르면 요약이 열린다. 문구에 진료 내용이 없다
- [ ] 김영수에게 대화 전문은 보이지 않고, 허락 전에는 녹음도 들리지 않는다
- [ ] 김순자가 연결을 해제하면 김영수는 요약을 볼 수 없다
- [ ] 녹음을 거절한 진료도 메모와 질문만으로 끝까지 진행된다
- [ ] 진료 중 네트워크를 껐다 켜도 녹음이 남아 있고 요약이 만들어진다
