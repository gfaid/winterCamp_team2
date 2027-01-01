# CareMate

환자가 병원에 도착하면 앱이 알려 주고, 진료 대화를 실시간으로 받아써 물어볼 질문을 띄우며, 진료 후 쉬운 요약을 본인과 연결된 보호자에게 전달하는 앱입니다.

## 📌 진행 상태

세 파트를 `claude/affectionate-brown-y8hms3`에 합쳐 이어서 작업합니다.

| 단계 | 상태 | 원래 브랜치 |
|---|---|---|
| 0단계 공통 뼈대 | ✅ 완료 | `main` |
| 파트1 도착 감지, 녹음, 실시간 질문 | 구현됨. 실제 휴대폰 확인과 **종료 후 빈 구간 전사**가 남음 | `feat/part1-visit` |
| 파트2 요약, 기록, 질문 담기 | 서버 함수, 요약 상세, 기록 목록까지 합침. 담아 둔 질문 화면은 파트2 컴퓨터에서 진행 중 | `claude/quirky-edison-k193r4` |
| 파트3 로그인, 구독, 가족, 알림 | 구현됨. 실제 휴대폰 푸시 확인이 남음 | `claude/affectionate-brown-y8hms3` |

이 저장소에 있던 예전 프로젝트는 `legacy` 브랜치에 있습니다.

## 다른 파트 시작하기

1. `claude/affectionate-brown-y8hms3`를 가져와 이어서 작업합니다. 이미 작업 중인 브랜치라면 병합해 가져옵니다.
2. [`docs/CONTRACT.md`](docs/CONTRACT.md)와 [`0001_init.sql`](supabase/migrations/0001_init.sql)을 먼저 읽습니다. 이 둘이 최우선 기준이고, 고치지 않습니다.
3. 자기 폴더만 고칩니다. 다른 파트의 기능은 `src/contracts/`로만 부릅니다.
4. `src/contracts/`의 함수는 모두 진짜 구현입니다. 로그인과 Supabase 연결이 필요합니다.
5. 파트2의 남은 화면은 `app/questions/index.tsx`에 빈 화면으로 있습니다. 홈의 "질문"과 "전체보기"에서 열립니다.
6. 화면은 `src/ui/`로만 만듭니다. `Screen` 안에 `Section`(흰 구역)을 쌓고, 목록은 `Section flush` 안에 `Row`나 `Block`을 넣습니다.

파트1은 [`docs/part1-research.md`](docs/part1-research.md)에 녹음과 Soniox를 미리 조사한 내용이 있습니다.

### 이미 정한 것

- Expo SDK 58, React Native 0.88. 패키지는 `npx expo install`로 추가합니다.
- LLM 공급자는 Anthropic(Claude)입니다. `callLLM()`만 쓰고, 모델은 `LLM_MODEL`로 바꿉니다.
- 녹음은 공식 `expo-audio`로 하고, 나중에 바꿀 수 있게 어댑터 뒤에 둡니다.
- 세 파트의 권한(위치, 마이크, 백그라운드, 알림)은 `app.config.ts`에 모두 들어 있습니다.
- 화면 디자인은 공유받은 시안을 따릅니다. 시안에만 있는 기능(예약, 지도, 약 시간 등)은 넣지 않았습니다.
- 그림에 쓰는 `react-native-svg`가 네이티브 모듈이라, **개발 빌드를 다시 설치**해야 합니다.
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

`.env.local`에는 `EXPO_PUBLIC_` 값과 푸시 설정 파일의 위치(`GOOGLE_SERVICES_JSON`)만 둡니다. 휴대폰에서는 `127.0.0.1`로 컴퓨터에 닿지 않으므로 컴퓨터의 내부 IP로 바꿉니다(Android 에뮬레이터는 `10.0.2.2`).

```bash
npm run android
```

iPhone은 `npm run ios`입니다. 한 번 설치한 뒤에는 `npm start`만으로 됩니다. 화면만 빠르게 볼 때는 `npm run web`도 됩니다.

### 약 글자 읽기 시험

약 상자의 성분 글자를 ML Kit가 얼마나 잘 읽는지 보는 개발용 화면입니다. **기록** 화면 맨 아래의 "약 글자 읽기 시험 (개발용)"으로 엽니다. 개발 빌드에서만 보이고 배포 앱에는 나오지 않습니다.

- 네이티브 패키지(`expo-image-picker`, `rn-mlkit-ocr`)를 더했으므로 **개발 빌드를 다시 설치**해야 합니다.
- ML Kit는 iOS 시뮬레이터를 지원하지 않습니다. 특히 Apple Silicon Mac에서는 **앱 전체가 시뮬레이터에서 켜지지 않을 수 있어** 실제 iPhone(`npm run ios -- --device`)이나 Android를 씁니다.
- 사진은 휴대폰 안에서만 읽고, 화면을 나가면 임시 사진을 지웁니다. 읽은 글자는 저장하지 않습니다.
- 실제 휴대폰에서의 정확도는 아직 재 보지 않았습니다.

### 약 일정과 약봉투 촬영 (시험용)

**진료기록** 화면 맨 위의 "약 일정"에서 엽니다. 약봉투 촬영은 `EXPO_PUBLIC_DEMO_MODE=true`일 때만 열리고, 아니면 바로 직접 적습니다.

- Android에서만 ML Kit로 사진을 읽습니다. 웹과 iPhone에서는 예시를 보입니다.
- 신뢰도 점수를 받으려고 `patches/`에서 `rn-mlkit-ocr`을 고쳤습니다. `npm install` 때 저절로 적용되고, **개발 빌드를 다시 설치**해야 합니다.
- 읽는 규칙(`src/features/medicines/parseBag.ts`)과 인식률 기준(`PASS_SCORE`)은 실제 약봉투로 시험하기 전의 임시 값입니다. "약 글자 읽기 시험" 화면에서 줄마다 점수를 볼 수 있습니다.

### 데모 계정

비밀번호는 모두 `test1234`입니다. 로컬과 데모 전용이며 모두 가상 인물입니다.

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

#### 배포한 서버

2026-12-31에 Supabase 프로젝트 `caremate`(서울)에 마이그레이션 6개와 함수 7개를 올렸습니다. 가상 진료로 질문 만들기, 요약, 쉬운 설명을 실제 Claude 응답으로 확인했습니다. 데모 데이터(`seed.sql`)는 비밀번호가 공개되어 있어 넣지 않았습니다.

배포한 함수는 이 저장소의 커밋 `aa13105`에 고정되어 있습니다. **`main`에 함수 코드를 올려도 서버는 저절로 바뀌지 않으므로** 다시 배포해야 합니다. 비밀값은 Supabase의 Edge Function Secrets에만 둡니다. `SONIOX_API_KEY`와 `CRON_SECRET`은 아직 없습니다.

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

## 웹 데모

최신 버전은 늘 <https://wintercampteam2.github.io/winterCamp_team2/demo/>에서, 지난 버전은 `/demo-{이름}/`에서 엽니다. `main`에 올린 것만 이 주소에 보입니다. 폴더 안의 `index.html` 파일 하나를 내려받아 브라우저로 열어도 됩니다. 서버, 키, 설치가 필요 없고 인터넷이 끊겨도 됩니다. 최신 Chrome, Edge, Safari, Firefox가 필요합니다.

| 이름 | 내용 | 주소 |
| --- | --- | --- |
| 데모A_2.0 | "진료 끝내기"를 누르면 녹음과 받아쓰기를 멈추고, 그때까지 남은 질문만 정리. 궁금증 화면 추가 | [`/demo-a/`](https://wintercampteam2.github.io/winterCamp_team2/demo-a/) |
| **데모B (최신)** | 새 디자인. 홈, 진료 기록, 병원 지도, 일정, 복약, 가족을 다시 만듦 | [`/demo/`](https://wintercampteam2.github.io/winterCamp_team2/demo/) |

새 버전을 낼 때는 `demo/index.html`을 먼저 `demo-{이름}/index.html`로 옮긴 뒤 새로 만듭니다. 지난 버전 파일은 고치지 않습니다. 그래서 데모A의 비밀번호는 예전 그대로 `caremate-demo`입니다. 최초 버전인 데모A_1.0은 주소를 없앴고, `git show 5219e4e:demo/index.html`로 꺼냅니다.

- 앱 화면, 서버 함수, 마이그레이션과 권한 규칙은 저장소의 것을 그대로 씁니다. DB는 브라우저 안에서 도는 Postgres(PGlite)입니다.
- **받아쓰기와 AI 답만 미리 준비한 예시**입니다(`demo/src/scenario.js`). 마이크를 켜지 않고, 입력한 내용을 밖으로 보내지 않습니다.
- 새로고침하면 처음 상태로 돌아갑니다.
- 녹음 듣기(데모A), 휴대폰 푸시, 위치로 도착 감지하기는 웹에서 볼 수 없습니다. 도착은 병원 화면의 "도착 시뮬레이션"으로 봅니다.

앱을 고친 뒤에는 다시 만들어 함께 커밋합니다. 파일이 약 10MB이므로 보여 줄 때만 갱신합니다.

```bash
npm run demo
```

최신 버전인 데모B를 `demo/index.html`에 만듭니다. 데모A는 본 앱의 화면으로 만든 것이고, `npm run demo:a`가 `demo-a/index.html`에 만듭니다. 다시 만들면 비밀번호도 `test1234`로 바뀝니다. `demo/`의 나머지 파일은 두 데모가 함께 쓰는 만드는 도구입니다.

### 데모B

`demo-b/`는 데모B의 소스이고, 앱과 따로 묶는 화면입니다. 로그인, DB, 진료 녹음 흐름은 `src/`의 것을 그대로 쓰고, 화면 부품(`@/ui`)만 `demo-b/ui`로 바꿉니다. 본 앱의 화면은 바뀌지 않습니다.

데모에만 있고 본 앱에는 아직 없는 것입니다. 앱에 넣으려면 팀이 먼저 정해야 합니다.

- **새 표 6개와 새 칸 2개** (`demo-b/server/schema.sql`): 약, 먹은 표시, 일정, 가족 공지와 대화, 약국, 처방 자동 확인 기록. `visit_medications`에는 며칠 치인지 적는 `days`를, `subscription_members`에는 `guardian`을 더했습니다.
- **가족 단위 보호자** (`subscription_members.guardian`): 플랜을 만든 사람이 보호자를 최대 2명 정하면, 보호자가 아닌 모든 가족이 그 보호자들의 피보호자가 됩니다. `family_links`는 여기에 맞춰 저절로 만들어집니다. 한 사람씩 연결하는 요청과 수락, 공유 범위를 고르거나 숨기는 기능은 없습니다. 플랜에서 나가거나 보호자가 바뀌면 바로 끊깁니다. 보호자가 2명이면 서로의 기록은 보지도 고치지도 못합니다. 데모는 김영수 한 명으로 시작하고, 김영수로 로그인해 **가족 > 보호자 2명 중 1명**에서 이미경을 추가해 볼 수 있습니다.
- **피보호자 프로필로 넘어가기** (`demo-b/server/profile.js`, `demo-b/src/profile/`): 보호자가 가족 탭에서 피보호자를 누르면 그 사람의 프로필이 열려 녹음, 대화 글, 건강 정보, 진료 삭제까지 모든 기능을 씁니다. 뒤로 가거나 "내 프로필로"를 누르면 돌아옵니다. 토큰의 `sub`는 피보호자, `act.sub`는 보호자이고, 요청마다 아직 보호자인지 다시 확인합니다. 보호자와 요금제 바꾸기, 동의, 계정 지우기, 알림 받을 휴대폰 등록은 본인만 합니다. 담은 질문과 가족 대화에는 보호자의 이름이 남습니다.
- **계약과 다른 점**: `docs/CONTRACT.md`는 대화 전문과 건강 정보를 본인만 보게 합니다. 본 앱에 넣으려면 팀이 계약을 바꾸고, 피보호자에게 받을 동의 문구를 정해야 합니다. 데모는 플랜에 들어오기 전에 보호자가 모두 볼 수 있다고 알립니다.
- **앱을 꺼 둔 사람의 푸시** (`demo-b/server/push.js`): 알림이 생기면 앱을 켜지 않은 관계자에게 푸시를 보냅니다. 브라우저 데모는 다른 휴대폰을 울릴 수 없어, 그 사람의 휴대폰에 온 푸시를 화면 위에 보여 줍니다. 누르면 그 사람의 앱으로 열립니다. 실제 휴대폰에는 [푸시 켜기](#푸시-켜기) 설정이 필요합니다.
- **처방 확인** (`demo-b/src/prescriptions/`): 진료마다 받은 약을 보고, 진료를 2개 이상 골라 비교하거나, 한 진료의 약을 최근 3개월 약과 자동으로 비교합니다. 식약처 DUR의 병용금기와 효능군 중복(`dur.ts`), 같은 성분과 달라진 양, 미국 FDA 허가 설명서에서 고른 몇 가지 예시(`drugs.ts`)를 봅니다. 약을 끊거나 바꾸라고 말하지 않습니다.
- **약 일정** (복약 탭): 본 앱의 `src/features/medicines/` 화면을 그대로 씁니다. 브라우저에서는 약봉투 사진을 읽지 않고 고른 예시를 보입니다. 새 약을 넣으면 약 일정, "약 시간", "처방"에 있는 기존 약 가운데 먹는 기간이 겹치는 약만 성분을 비교합니다(`demo-b/src/medicine/otherMedicines.ts`). "기능 확인하기 (시험용)"에서는 사진 없이 기간 비교, 경고창, 저장, 일정 표시, "확인"으로 바꾸기를 차례로 눌러 봅니다.
- **먹는 약** (복약 탭의 첫 화면, `demo-b/src/medicine/nowTaking.ts`): 약 시간, 약 일정, 처방에 있는 지금 먹는 약을 모읍니다. 성분이 모두 같으면 한 줄로 합칩니다. 약끼리 새로 비교하지는 않습니다.
- **처방 자동 확인 알림** (`demo-b/server/checkPrescriptions.js`): 진료가 등록되거나 처방이 바뀔 때마다 돌고, 먹는 기간이 겹치는 약에 확인할 것이 있으면 본인과 보호자에게 알립니다. 실제로는 데이터베이스 웹훅이 부르는 서버 함수가 필요합니다. 알림 문구에는 약과 병원 이름을 넣지 않습니다.
- **대기 인원**: 가상 병원에만 보이는 예시입니다. 실제로는 병원에서 받아야 합니다.
- **예약**: 내 일정에만 적습니다. 병원에 예약되지 않습니다.
- **기록에 물어보기** (`ask-records`): 데모는 기록에서 맞는 문장을 찾아 주는 예시 답입니다. 실제 앱에서는 Claude를 부르는 함수가 필요합니다. 진단이나 약을 끊어도 되는지는 답하지 않습니다.
- **요금제 이름, 값, 설명** (`demo-b/src/family/plans.ts`): 모두 예시이고 결제하지 않습니다.
- **복약 탭**: 약 시간표, 처방 내역, 함께 먹는 약 확인을 모았습니다.
- **일정의 약**: 약 시간표의 약, 약봉투로 넣은 약, 처방받은 기간의 약이 날짜마다 보입니다. 함께 먹으면 안 되는 약을 둘 다 먹는 날에만 `약 ⚠`로 나옵니다. 미인식인 약은 날짜를 누르면 이름 옆에 `미인식`으로 나옵니다. 시간표의 약을 모두 먹었다고 표시한 날은 `약 ✓`로 나옵니다. 며칠 치인지 적지 않은 처방은 받은 날에만 보입니다.
- **약 시간 알림**: 앱을 열어 두면 약 시간이 되는 순간 어느 화면에서든 뜹니다. 약 일정에 등록한 약을 목록에서 고르고 시간을 직접 적습니다. 1~2분 뒤로 적으면 바로 볼 수 있습니다. 고른 약의 먹는 기간이 끝나면 알리지 않습니다. 푸시로는 가지 않습니다.

데모에서 더하거나 지운 질문, 약, 진료는 그 브라우저 안에만 있고 새로 고치면 처음으로 돌아갑니다. 담은 질문은 다음 진료 녹음 화면에 뜹니다. 처음에는 먹는 약이 없습니다. 자동 알림은 **기록 > 진료 등록**에서 로사르탄을 며칠 치 넣고, 진료를 하나 더 등록해 나프록센을 며칠 치 넣어 보면 볼 수 있습니다. 병용금기는 약 일정에 심바스타틴을 등록하고 약 시간을 정한 뒤, **기록 > 진료 등록**에서 클래리트로마이신을 넣으면 볼 수 있습니다.

#### DUR 자료

`src/features/medicines/dur.json`은 본 앱의 약 일정과 데모B가 함께 쓰는 자료로, 공공데이터포털의 [병용금기약물](https://www.data.go.kr/data/15089525/fileData.do)과 [효능군중복주의약물](https://www.data.go.kr/data/15089542/fileData.do) 파일(한국의약품안전관리원, 2026-12-10, 공공누리 제1유형)을 줄인 것입니다. 병용금기 성분 짝 1,556개와 제품 이름 9,583개가 들어 있습니다. 고시에 적힌 제품 짝 298,488개를 다시 넣어 보니 298,455개를 찾았습니다.

실시간 연결이 아니라 받은 날의 자료입니다. 새 파일을 받으면 다시 만듭니다. 나이, 임신, 용량, 투여기간 주의는 넣지 않았고, 바르는 약은 비교하지 않습니다.

```bash
node demo-b/dur/build.mjs <병용금기.csv> <효능군중복.csv> <자료 날짜 YYYY-MM-DD>
```

#### 병원 탭의 지도

카카오맵 키가 없거나 열리지 않으면 직접 그린 지도를 보입니다. 내려받은 파일과 Claude 미리보기에서는 늘 그린 지도입니다. 지금은 키를 넣어 두어 <https://wintercampteam2.github.io/winterCamp_team2/demo/>에서 실제 카카오맵이 열립니다. 하루 30만 번까지 무료이고, 비즈월렛을 연결하지 않으면 유료로 넘어가지 않습니다. 다른 키로 바꾸는 순서입니다.

1. [카카오 디벨로퍼스](https://developers.kakao.com)에서 앱을 만들고 **[카카오맵] > [사용 설정]** 을 켭니다. 무료 사용량은 계정에서 처음 켠 앱에만 있습니다.
2. **[앱] > [플랫폼 키]** 의 JavaScript 키에 JavaScript SDK 도메인으로 `https://wintercampteam2.github.io`를 등록합니다.
3. `demo/index.html` 위쪽의 `kakao-map-key`에 그 JavaScript 키를 적습니다. 다시 만들어도 남습니다. `KAKAO_MAP_KEY=키 npm run demo`로 넣어도 됩니다.

JavaScript 키는 웹페이지에 그대로 보이는 공개 키이고, 등록한 도메인에서만 쓸 수 있습니다. REST API 키와 어드민 키는 넣지 않습니다. 카카오맵이 켜지면 병원 검색어를 카카오로 보냅니다. 처음의 "내 위치"는 정해진 예시 위치입니다. **지금 내 위치로 보기**를 누르고 브라우저에서 허락하면 실제 위치를 기준으로 거리를 셈하고 주변 병원과 약국을 찾습니다. 위치는 저장하지 않고, 병원을 찾거나 길찾기를 열 때만 카카오로 보냅니다. `https` 주소나 `localhost`에서만 됩니다. 도착 알림은 여전히 시뮬레이션입니다.

녹음은 컴퓨터가 만든 목소리(Supertonic 3)입니다. 글꼴은 Pretendard(SIL OFL 1.1)이고 쓰는 글자만 남겼습니다.

## PR 전 확인

```bash
npm run verify
```

타입 검사, 린트, 앱 테스트, 함수 타입 검사와 테스트를 모두 실행합니다. DB 권한 테스트와 통합 테스트는 로컬 Supabase를 켠 상태에서 따로 실행합니다.

```bash
npm run test:db
```

마이그레이션을 추가했으면 `npx supabase db reset` 후 `npm run gen:types`로 타입을 다시 만듭니다.

### 데모B 휴대폰 앱

`demo-b/phone/`은 `demo/index.html`을 담아 여는 Android 앱입니다. 서버 없이 데모 계정으로 로그인하고, 약봉투는 휴대폰의 ML Kit로 실제로 읽습니다. 본 앱과 이름과 패키지가 달라 나란히 설치됩니다.

```bash
npm run demo
cd demo-b/phone && ./gradlew :app:assembleRelease
```

- JDK 17과 Android SDK가 필요하고, 파일은 `app/build/outputs/apk/release/app-release.apk`에 생깁니다. 시험용 서명이라 배포에는 쓰지 않습니다.
- 자료는 앱이 켜져 있는 동안만 남습니다. 앱을 완전히 닫으면 처음 상태로 돌아갑니다.
- 위치는 쓰지 않습니다. 카카오맵 키는 등록한 주소에서만 되므로 그린 지도가 나올 수 있습니다.

### 약 관리 앱

`medicine-app/`은 약 관리 기능만 담은 Android 앱입니다. 로그인과 서버가 없고, 시험용 설정과 예시 약도 없습니다. 약봉투를 찍으면 휴대폰의 ML Kit로 읽고, 약 정보는 휴대폰 안에만 저장합니다. 앱을 지우면 함께 지워집니다.

화면은 `src/features/medicines/`와 `demo-b/`의 것을 그대로 씁니다. 서버에 저장하던 파일과 시험용 파일만 `medicine-app/src/`의 것으로 바꿉니다. 바꾸는 목록은 `medicine-app/metro.config.js`에 있습니다.

```bash
cd medicine-app
npx expo prebuild -p android --no-install
cd android && ./gradlew :app:assembleRelease -PreactNativeArchitectures=arm64-v8a
```

- JDK 17과 Android SDK가 필요하고, 파일은 `android/app/build/outputs/apk/release/app-release.apk`에 생깁니다. 시험용 서명이라 스토어에는 올리지 못합니다. APK는 저장소에 올리지 않습니다.
- 약 시간 알림은 앱을 열어 두었을 때만 뜹니다.
- 화면만 볼 때는 `npx expo start --web`을 씁니다. 브라우저에서는 사진을 읽지 못합니다.

## 0단계에서 확인하지 못한 것

- Android와 iOS **개발 빌드를 실제로 설치해 실행**해 보지 못했습니다. 네이티브 설정 생성과 Android JS 번들까지만 확인했습니다. 화면 이동은 웹에서 확인했습니다.

- 로컬 `supabase functions serve` 컨테이너는 작업 환경의 인증서 문제로 켜 보지 못했습니다. 같은 함수를 Deno로 직접 띄워 로컬 로그인 토큰으로 확인했습니다.

## 파트3 안내

### 다른 파트가 쓸 것

- `useSession()`과 `useWards()`는 진짜 구현으로 바뀌었습니다. 쓰는 방법은 같습니다.
- `notify` 호출: 파트1은 도착했을 때 `{ type: 'visit_arrived', visitId }`, 파트2는 요약을 저장하고 `visits.status`를 `done`으로 바꾼 **뒤** `{ type: 'summary_ready', visitId }`(원래 요청의 JWT 그대로), 보호자가 질문을 추가하면 `{ type: 'question_added', questionId }`를 보냅니다. 앱에서는 `src/lib/callFunction.ts`를 씁니다. 같은 사건은 여러 번 불러도 한 번만 갑니다.
- `delete-data` 호출: `{ target: 'audio' | 'visit', visitId }`. 파일을 못 지우면 `file_delete_failed` 오류가 오고 기록은 남습니다.
- 녹음은 계약대로 `recordings/{patient_id}/{visit_id}.<확장자>`에 올려야 지워집니다. 삭제는 `audio_path` 값이 아니라 이 경로로 파일을 찾습니다.
- 알림을 눌러 이동하는 처리는 앱 전체에서 한 번만 합니다. 로컬 알림도 `data: { path: '/visit/...' }`만 넣으면 같은 방식으로 이동합니다.
- 공통 컴포넌트 `Checkbox`, `SwitchRow`, `ChoiceGroup`, `ConfirmButton`을 추가했습니다.

### 푸시 켜기

설정하지 않아도 앱은 동작하고, 알림은 앱 안의 목록에만 쌓입니다.

1. Expo 계정으로 `npx eas-cli init`을 실행하고, 나온 프로젝트 ID를 `app.config.ts`의 `EAS_PROJECT_ID`에 적습니다.
2. **Android**: Firebase 프로젝트에 `com.wintercamp.caremate` 앱을 추가하고 `google-services.json`을 프로젝트 맨 위에 둡니다(커밋되지 않음). `.env.local`에 `GOOGLE_SERVICES_JSON=./google-services.json`을 적습니다. EAS에서 빌드하면 같은 이름의 파일 환경변수로 올립니다. 서비스 계정 키(FCM V1)는 `npx eas-cli credentials`로 Expo에 올립니다.
3. **iPhone**: Apple Developer 유료 계정이 필요합니다. `npx eas-cli credentials`에서 푸시 키를 만듭니다.
4. 네이티브 설정이 바뀌므로 개발 빌드를 다시 설치하고, 앱의 설정 화면에서 "알림 켜기"를 누릅니다.

### 30일 지난 녹음 지우기

`CRON_SECRET`을 Edge Function 비밀값에 넣고, Supabase SQL 편집기에서 같은 값을 Vault에 넣으면 매일 03:17(한국 시각)에 실행됩니다. 넣지 않으면 실행되지 않습니다.

```sql
select vault.create_secret('https://<프로젝트>.supabase.co', 'project_url');
select vault.create_secret('<CRON_SECRET과 같은 값>', 'cron_secret');
```

### 파트3 테스트

로컬 Supabase를 켠 상태에서 실행합니다. 동시 참여, 알림 중복, 파일 삭제를 실제 DB와 저장소로 확인합니다.

```bash
npm run test:integration
```

### 파트3에서 확인하지 못한 것

- **실제 휴대폰에서 푸시를 받고 눌러 요약을 여는 것.** Expo 서버 응답을 흉내 낸 테스트만 했습니다. 위 "푸시 켜기"가 끝나야 확인할 수 있습니다.
- 배포한 Supabase에서 예약 삭제가 실제로 실행되는 것.
- 화면은 웹 브라우저에서만 확인했습니다.
