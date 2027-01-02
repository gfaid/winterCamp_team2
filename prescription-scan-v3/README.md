# 처방약 인식 0.3

약봉투나 처방전을 찍으면 약 목록을 만들어 휴대폰에 저장하고 진료 기록과 잇는 Android 앱이다. 최종 앱에 넣기 전에 따로 만들어 보는 것이라 본 앱, 데모와 코드를 섞지 않는다. 본 앱과 나란히 설치된다.

결정과 남은 일은 [위키](../wiki/projects/처방약-인식.md)에 있다.

## 세 버전

인식 방법이 달라 서로 덮어쓰지 않고 따로 둔다. 휴대폰에도 나란히 설치된다. 저장한 약 목록과 로그인은 버전마다 따로다.

| | [0.1.1](../prescription-scan/README.md) | [0.2.1](../prescription-scan-v2/README.md) | [0.3.2](../prescription-scan-v3/README.md) |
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
| A 촬영, 가리기 | 자동이나 수동으로 찍으면 바로 넘어가 휴대폰 안에서 글자를 읽는다. 눕히거나 거꾸로 찍었으면 바로 세워 다시 읽는다. 읽은 글자로 개인정보의 자리를 찾아 검게 칠한 사진을 만든 뒤 원본을 지운다 | `modules/prescription-scanner`, `src/core/area.ts` |
| B 분석 | 가린 사진을 서버로 보내 Claude가 약을 찾는다. 시험에서 얻은 [참고 자료](../supabase/functions/analyze-medicine-photo/reference.md)를 함께 읽는다 | `src/adapters/analyzer.ts`, [`analyze-medicine-photo`](../supabase/functions/analyze-medicine-photo/index.ts) |
| C 검증 | Claude가 확실하지 않다고 한 약, 이름을 못 읽은 약, 휴대폰이 읽은 용량과 다른 약을 고른다. 의약품 DB는 자리만 있다 | `src/core/verify.ts`, `src/adapters/directory.ts` |
| 저장, 연동 | 오류가 없으면 묻지 않고 휴대폰의 SQLite에 등록한다. 위에 알림이 잠깐 나오고 임시 화면 "진료 기록에 약이 등록되었어요"로 넘어간다 | `src/adapters/store.ts`, `src/ui/Toast.tsx`, `app/registered.tsx`(임시) |

- 오류가 30% 이상이면 다시 찍는다. 촬영은 최대 2번이고, 그다음은 정정으로 간다.
- DB 대조는 최대 2번이다(첫 대조, 정정 뒤 재대조). 그래도 없으면 `미확인`으로 저장한다.
- 의약품 DB가 아직 없어 첫 대조는 모두 통과한다. 이름을 못 읽었거나 불확실한 약이 있을 때만 정정을 묻는다.
- 기준 값은 `src/core/verify.ts`의 `LIMITS`에 있다.

## 가리는 곳

휴대폰은 약을 고르지 않는다. 어디를 가릴지만 정한다.

1. 표 제목("약품명", "복약안내")의 위쪽을 모두 가린다. 종이가 휘었으면 제목 줄의 기울기를 따라 가린다. 제목을 못 읽으면 처음 나온 약 이름의 위쪽을 가린다.
2. 옆에 붙은 영수증 칸은 약과 횟수가 적힌 목록이 시작하는 곳까지 통째로 가린다. 왼쪽, 오른쪽 모두 된다. 영수증 제목이 잘려 안 보여도 금액이 세 줄 이상 모여 있으면 영수증으로 본다. 처방전은 "이하여백"이나 "주사제 처방"부터 아래를 모두 가린다.
3. 남긴 곳에서도 전화번호, 주민번호, 이름표("환자", "상호"), 병원과 약국 이름, 도로명 주소, 위에서 찾은 환자 이름이 있는 줄을 가린다.
4. 표 제목도 약 이름도 읽지 못하거나, 영수증이 있는데 그 안을 거의 읽지 못하거나, 돌려도 글이 바로 서지 않으면 개인정보의 자리를 알 수 없으므로 아무것도 보내지 않고 다시 찍게 한다.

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

`npm run web`은 화면을 확인할 때만 쓴다. 가짜 스캐너가 가상의 약봉투나 처방전을 읽은 것처럼 답한다.

## 촬영이 안 될 때

| 오류 번호 | 막힌 곳 |
| --- | --- |
| C1 | 카메라를 열지 못함. 다른 앱이 쓰고 있거나 카메라가 없다 |
| C2 | 사진을 찍거나 저장하지 못함 |
| C0 | 그 밖의 오류 |

## 한계

- 가릴 곳은 휴대폰이 읽은 글자로 정한다. 휴대폰이 읽지 못한 이름, 도장, 손글씨는 가리지 못할 수 있다.
- 횟수와 일수가 봉투의 가려지는 곳에만 적혀 있으면 "1일 3회"처럼 정해진 모양만 뽑아 보낸다. 다른 모양이면 비워 둔다.
- 갤러리에 있는 사진은 불러올 수 없다.
- 숫자 칸의 순서가 바뀌어 읽히면(횟수와 일수) 걸러 내지 못한다. 그래서 저장한 약은 사용자가 확인하기 전까지 "확인 안 됨"이다.
- 휴대폰을 바꾸거나 앱을 지우면 저장한 약 목록이 사라진다.
