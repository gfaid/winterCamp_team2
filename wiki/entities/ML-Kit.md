---
type: entity
updated: 2026-12-31
sources: 2
---

# ML Kit

Google의 기기용 인식 라이브러리. [처방약 인식](../projects/처방약-인식.md)의 촬영과 글자 읽기(A 단계)에 쓰기로 했다.

- 상태: Kotlin 모듈로 넣었다([0.1.1 코드](../../prescription-scan/modules/prescription-scanner/index.ts), [0.3.0 코드](../../prescription-scan-v3/modules/prescription-scanner/index.ts)). 0.1.1과 0.2.0은 사용자의 실제 휴대폰에서 돌았다.
- 쓰는 기능: 한글 글자 인식(`16.0.1`). 0.1.1은 문서 스캐너(`16.0.0`)도 쓴다. 0.2부터는 앱의 촬영 화면(CameraX)을 쓴다.
- 맡는 일: 0.1.1에서는 약 이름을 읽는다. 0.2에서는 약 표의 자리와 행을 찾는다. 0.3에서는 가릴 곳만 정한다. 약봉투의 작은 글자는 해상도가 낮으면 거의 읽지 못했다(가상 휴대폰 시험, 2026-12-31).
- 바꾸기 쉽게: 나중에 다른 모델로 바꿀 예정이라 어댑터 뒤에 둔다.

## 제약

- 코드 줄이기(R8)를 켜면 ML Kit을 시작하는 클래스의 생성자가 지워져 촬영과 글자 인식이 모두 실패한다. 2026-12-31 첫 설치 파일에서 실제로 일어났다. 모듈에 [지키는 규칙](../../prescription-scan/modules/prescription-scanner/android/consumer-rules.pro)을 넣고 설치 파일은 R8을 끄고 만든다. 본 앱에 합칠 때도 확인한다.
- (0.1.1) 문서 스캐너의 촬영 화면은 Google이 만든 것이라 디자인과 글자 크기를 바꿀 수 없다.
- 메모리 1.7GB 미만이거나 Google Play 서비스가 없는 기기에서는 스캐너가 돌지 않는다.
- 공개된 React Native 패키지 `@react-native-ml-kit/text-recognition` 2.0.0은 한글을 읽지만 신뢰도를 넘겨주지 않는다. 인식률을 보려면 작은 Kotlin 모듈을 직접 만들었다. (패키지 코드로 2026-12-31 확인)

## 근거

- [ML Kit 공식 문서](../sources/ML-Kit-문서.md), [스캔 모델 비교](../analyses/스캔-모델-비교.md)
