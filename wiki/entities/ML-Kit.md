---
type: entity
updated: 2026-12-31
sources: 2
---

# ML Kit

Google의 기기용 인식 라이브러리. [처방약 인식](../projects/처방약-인식.md)의 촬영과 글자 읽기(A 단계)에 쓰기로 했다.

- 상태: Kotlin 모듈로 넣었다([코드](../../prescription-scan/modules/prescription-scanner/index.ts)). 실제 휴대폰에서는 미확인이다.
- 쓰는 기능: 문서 스캐너(자동 촬영, `16.0.0`), 한글 글자 인식(`16.0.1`)
- 바꾸기 쉽게: 나중에 다른 모델로 바꿀 예정이라 어댑터 뒤에 둔다.

## 제약

- 촬영 화면은 Google이 만든 것이라 디자인과 글자 크기를 바꿀 수 없다.
- 메모리 1.7GB 미만이거나 Google Play 서비스가 없는 기기에서는 스캐너가 돌지 않는다.
- 공개된 React Native 패키지 `@react-native-ml-kit/text-recognition` 2.0.0은 한글을 읽지만 신뢰도를 넘겨주지 않는다. 인식률을 보려면 작은 Kotlin 모듈을 직접 만들었다. (패키지 코드로 2026-12-31 확인)

## 근거

- [ML Kit 공식 문서](../sources/ML-Kit-문서.md), [스캔 모델 비교](../analyses/스캔-모델-비교.md)
