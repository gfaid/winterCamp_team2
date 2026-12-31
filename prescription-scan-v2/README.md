# 처방약 인식 0.2

처방전을 찍으면 약 목록을 만들어 휴대폰에 저장하고 진료 기록과 잇는 Android 앱이다. 최종 앱에 넣기 전에 따로 만들어 보는 것이라 본 앱, 데모와 코드를 섞지 않는다. 본 앱과 나란히 설치된다.

결정과 남은 일은 [위키](../wiki/projects/처방약-인식.md)에 있다.

## 세 버전

인식 방법이 달라 서로 덮어쓰지 않고 따로 둔다. 휴대폰에도 나란히 설치된다. 저장한 약 목록과 로그인은 버전마다 따로다.

| | [0.1.1](../prescription-scan/README.md) | [0.2.1](../prescription-scan-v2/README.md) | [0.3.0](../prescription-scan-v3/README.md) |
| --- | --- | --- | --- |
| 폴더 | `prescription-scan` | `prescription-scan-v2` | `prescription-scan-v3` |
| 휴대폰에 보이는 이름 | 처방약 인식 | 처방약 인식 0.2 | 처방약 인식 0.3 |
| 주로 찍는 것 | 처방전 | 처방전 | 약봉투. 처방전도 읽는다 |
| 촬영 | Google 문서 스캐너, 찍은 뒤 버튼을 누른다 | 앱의 촬영 화면, 찍히면 바로 넘어간다 | 0.2.1과 같다 |
| Claude에 보내는 것 | 개인정보 행을 뺀 글자 | 약 표만 남기고 가린 사진과 표 안의 글자 | 개인정보를 가린 사진과 공통 용법("1일3회 3일분") |
| 이름을 읽는 곳 | 휴대폰(ML Kit) | Claude(사진) | Claude(사진) |
| 약을 세는 곳 | 휴대폰(행) | 휴대폰(행) | Claude(사진) |
| 서버 함수 | `analyze-prescription` | `analyze-prescription` | `analyze-medicine-photo` |

`analyze-prescription`은 0.1.1과 0.2.1이 함께 쓴다. 사진이 없으면 0.1.1의 방법으로 답하므로, 고칠 때는 두 방법을 모두 확인한다.

## 흐름

| 단계 | 하는 일 | 파일 |
| --- | --- | --- |
| A 촬영, 스캔 | 자동이나 수동으로 찍으면 바로 넘어가 휴대폰 안에서 글자를 읽는다. 약 표만 남기고 나머지를 검게 칠한 사진을 만든 뒤 원본을 지운다 | `modules/prescription-scanner`, `src/adapters/scanner.ts` |
| B 분석 | 가린 사진과 표 안의 글자를 서버로 보내 Claude가 약을 찾는다. 약 행을 찾지 못하면 아무것도 보내지 않는다 | `src/adapters/analyzer.ts`, [`analyze-prescription`](../supabase/functions/analyze-prescription/index.ts) |
| C 검증 | 약 행 수와 찾은 약 수를 맞춰 보고, Claude가 확실하지 않다고 한 약을 고른다. 의약품 DB는 자리만 있다 | `src/core/verify.ts`, `src/adapters/directory.ts` |
| 저장, 연동 | 오류가 없으면 묻지 않고 휴대폰의 SQLite에 등록한다. 위에 알림이 잠깐 나오고 임시 화면 "진료 기록에 약이 등록되었어요"로 넘어간다 | `src/adapters/store.ts`, `src/ui/Toast.tsx`, `app/registered.tsx`(임시) |

- 오류가 30% 이상이면 다시 찍는다. 촬영은 최대 2번이고, 그다음은 정정으로 간다.
- DB 대조는 최대 2번이다(첫 대조, 정정 뒤 재대조). 그래도 없으면 `미확인`으로 저장한다.
- 의약품 DB가 아직 없어 첫 대조는 모두 통과한다. 놓친 약이나 이름이 불확실한 약이 있을 때만 정정을 묻는다.
- 기준 값은 `src/core/verify.ts`의 `LIMITS`에 있다.

## 바꾸기

- 스캔 모델, 의약품 DB, 저장소: `src/core/types.ts`의 형식을 지키는 어댑터를 만들고 `src/adapters/index.ts`에서 고른다.
- 다른 앱에 넣기: `src/core`, `src/features`, `src/ui`를 옮기고 `<PrescriptionScan deps visitId onDone onClose />`를 연다. 이 앱에서는 `/scan?visitId=진료번호`로도 열린다.

## 실행

`.env.example`을 `.env.local`로 복사해 Supabase의 공개 주소와 publishable key를 적는다. Claude 키는 Supabase에만 있다. 로그인할 계정은 Supabase의 **Authentication > Users > Add user**에서 만들고 **Auto Confirm User**를 켠다.

```bash
npm install
npm run verify
```

설치 파일은 `scripts/build-apk.sh`가 만든다. Android SDK가 필요하다.

```bash
ANDROID_HOME=/path/to/sdk bash scripts/build-apk.sh
```

에뮬레이터에서 볼 때는 앞에 `ARCHS=x86_64`를 붙인다.

`npm run web`은 화면을 확인할 때만 쓴다. 가짜 스캐너가 가상의 처방전을 읽은 것처럼 답한다.

## 촬영이 안 될 때

| 오류 번호 | 막힌 곳 |
| --- | --- |
| C1 | 카메라를 열지 못함. 다른 앱이 쓰고 있거나 카메라가 없다 |
| C2 | 사진을 찍거나 저장하지 못함 |
| C0 | 그 밖의 오류 |

## 한계

- 약 표의 자리는 글자와 배치로 짐작한다. 표 안에 이름표 없이 적힌 이름이나 글자로 읽히지 않는 도장, 손글씨는 가리지 못할 수 있다.
- 갤러리에 있는 사진은 불러올 수 없다.
- 숫자 칸의 순서가 바뀌어 읽히면(횟수와 일수) 걸러 내지 못한다. 그래서 저장한 약은 사용자가 확인하기 전까지 "확인 안 됨"이다.
- 휴대폰을 바꾸거나 앱을 지우면 저장한 약 목록이 사라진다.
