# CareMate

환자가 병원에 도착하면 앱이 알려 주고, 진료 대화를 실시간으로 받아써 물어볼 질문을 띄우며, 진료 후 쉬운 요약을 본인과 연결된 보호자에게 전달하는 앱입니다.

## 📌 진행 상태

| 단계 | 상태 | 브랜치 |
|---|---|---|
| **0단계 공통 뼈대** | ✅ **완료 (2026-12-29). 파트1과 파트2는 이제 시작할 수 있어요** | 아래 "다른 파트 시작하기" 참고 |
| 파트1 도착 감지, 녹음, 실시간 질문 | 다른 컴퓨터에서 진행 | `feat/part1-visit` |
| 파트2 요약, 기록, 질문 담기 | 다른 컴퓨터에서 진행 | `claude/quirky-edison-k193r4` (계약 이름: `feat/part2-records`) |
| 파트3 로그인, 구독, 가족, 알림 | 0단계 다음에 진행 | `claude/affectionate-brown-y8hms3` |

병합 순서는 파트3 → 파트2 → 파트1입니다. 이 저장소에 있던 예전 프로젝트는 `legacy` 브랜치에 있습니다.

## 다른 파트 시작하기

1. `main`에 `package.json`이 있으면 `main`에서, 아직 없으면 `claude/affectionate-brown-y8hms3`에서 브랜치를 만듭니다. 이미 작업 중인 브랜치라면 그 브랜치를 병합해 가져옵니다.
2. [`docs/CONTRACT.md`](docs/CONTRACT.md)와 [`0001_init.sql`](supabase/migrations/0001_init.sql)을 먼저 읽습니다. 이 둘이 최우선 기준이고, 고치지 않습니다.
3. 자기 폴더만 고칩니다. 다른 파트의 기능은 `src/contracts/`로만 부릅니다.
4. `src/contracts/index.ts`에서는 자기 함수의 연결 줄만 진짜 구현으로 바꿉니다.
5. 자기 화면은 이미 빈 화면으로 있습니다. 그 파일을 채우면 됩니다.

파트1은 [`docs/part1-research.md`](docs/part1-research.md)에 녹음과 Soniox를 미리 조사한 내용이 있습니다.

### 이미 정한 것

- Expo SDK 58, React Native 0.88. 패키지는 `npx expo install`로 추가합니다.
- LLM 공급자는 Anthropic(Claude)입니다. `callLLM()`만 쓰고, 모델은 `LLM_MODEL`로 바꿉니다.
- 녹음은 공식 `expo-audio`로 하고, 나중에 바꿀 수 있게 어댑터 뒤에 둡니다.
- 세 파트의 권한(위치, 마이크, 백그라운드, 알림)은 `app.config.ts`에 모두 들어 있습니다.
- 콘솔 출력은 린트 오류입니다. 진료 내용이 로그에 남지 않게 하기 위해서입니다.

## 실행하기

필요한 것: Node 22 이상, Docker, 그리고 Android Studio 또는 Xcode. 푸시, 지오펜스, 백그라운드 녹음 때문에 Expo Go로는 실행할 수 없습니다.

```bash
npm install
```

```bash
npx supabase start
```

DB가 만들어지고 데모 데이터가 들어갑니다. 끝에 나오는 `API_URL`과 `ANON_KEY`를 다음 파일에 넣습니다.

```bash
cp .env.example .env.local
```

```
EXPO_PUBLIC_SUPABASE_URL=<API_URL>
EXPO_PUBLIC_SUPABASE_ANON_KEY=<ANON_KEY>
EXPO_PUBLIC_DEMO_MODE=true
```

`.env.local`에는 `EXPO_PUBLIC_` 값만 둡니다. 휴대폰에서는 `127.0.0.1`로 컴퓨터에 닿지 않으므로 컴퓨터의 내부 IP로 바꿉니다(Android 에뮬레이터는 `10.0.2.2`).

```bash
npm run android
```

iPhone은 `npm run ios`입니다. 한 번 설치한 뒤에는 `npm start`만으로 됩니다. 화면만 빠르게 볼 때는 `npm run web`도 됩니다.

### 데모 계정

비밀번호는 모두 `caremate-demo`입니다. 로컬과 데모 전용이며 모두 가상 인물입니다.

| 이름 | 이메일 | 역할 |
|---|---|---|
| 김영수 | youngsu@demo.caremate.test | 구독자, 보호자 |
| 이미경 | mikyung@demo.caremate.test | 배우자, 보호자 |
| 김순자 | soonja@demo.caremate.test | 어머니, 환자 |
| 김하늘 | haneul@demo.caremate.test | 자녀(미성년) |

### Edge Function

서버 비밀값은 `supabase/functions/.env`에 둡니다. 이름은 `.env.example`의 서버 부분과 같습니다. 앱의 `EXPO_PUBLIC_` 변수에는 비밀키를 절대 넣지 않습니다.

```bash
npx supabase functions serve
```

새 함수는 이렇게 시작합니다. 입력 검증, CORS, 오류 형식은 `createHandler`가 처리합니다.

```ts
import { requireUser } from "../_shared/auth.ts";
import { z } from "../_shared/deps.ts";
import { createHandler, json } from "../_shared/http.ts";

Deno.serve(createHandler("my-function", z.object({ visitId: z.uuid() }), async ({ visitId }, req) => {
  const { userId, db } = await requireUser(req); // db는 호출자의 RLS로 동작
  return json({ ok: true });
}));
```

## PR 전 확인

```bash
npm run verify
```

타입 검사, 린트, 앱 테스트, 함수 타입 검사와 테스트를 모두 실행합니다. DB 권한 테스트는 로컬 Supabase를 켠 상태에서 따로 실행합니다.

```bash
npm run test:db
```

마이그레이션을 추가했으면 `npx supabase db reset` 후 `npm run gen:types`로 타입을 다시 만듭니다.

## 0단계에서 확인하지 못한 것

- Android와 iOS **개발 빌드를 실제로 설치해 실행**해 보지 못했습니다. 네이티브 설정 생성과 Android JS 번들까지만 확인했습니다. 화면 이동은 웹에서 확인했습니다.
- 실제 Anthropic API 호출은 해 보지 않았습니다. `callLLM()`은 가짜 응답으로만 테스트했습니다.

- 로컬 `supabase functions serve` 컨테이너는 작업 환경의 인증서 문제로 켜 보지 못했습니다. 같은 함수를 Deno로 직접 띄워 로컬 로그인 토큰으로 확인했습니다.

## 임시로 만든 것

파트3이 진짜 구현으로 바꿉니다: 데모 로그인 화면(`app/(auth)/login.tsx`), 탭 화면(`app/(tabs)/`), 알림 이동(`src/lib/notificationNavigation.ts`), `src/contracts/fakes.ts`의 `useSession`과 `useWards`.
