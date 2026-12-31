---
type: source
updated: 2026-12-31
sources: 4
---

# ML Kit 공식 문서

- 원본: [문서 스캐너](https://developers.google.com/ml-kit/vision/doc-scanner), [문서 스캐너 Android](https://developers.google.com/ml-kit/vision/doc-scanner/android), [글자 인식 v2](https://developers.google.com/ml-kit/vision/text-recognition/v2), [글자 인식 v2 Android](https://developers.google.com/ml-kit/vision/text-recognition/v2/android) (모두 2026-12-31 확인). 원문은 저장하지 않았다.

## 요약

| | 문서 스캐너 | 글자 인식 v2 |
| --- | --- | --- |
| 하는 일 | 문서를 찾아 자동 촬영하고 가장자리를 잘라 편다 | 이미지의 글자를 읽는다. 한글을 지원한다 |
| 화면 | Google이 제공하는 전체 화면. 앱 안에 끼워 넣을 수 없다 | 없음 |
| 결과 | JPEG, PDF | 블록, 줄, 단어, 글자와 위치, 회전, 신뢰도 |
| 처리 위치 | 기기 안 | 기기 안 |
| 조건 | Android 5.0(API 21) 이상, 메모리 1.7GB 이상, Google Play 서비스 | API 23 이상 |
| 카메라 권한 | 앱에 필요 없음 | 해당 없음 |

- 스캐너는 처음 쓸 때 모델과 화면을 내려받느라 기다릴 수 있다.
- 한글 모델은 앱에 넣는 방식(구조당 약 4MB)과 Play 서비스가 내려받는 방식(약 260KB)이 있다.
- 글자 하나는 16×16픽셀 이상이 좋고, 24×24를 넘으면 정확도 이득이 거의 없다.
- 표를 알아보는 기능은 문서에 없다. 처방전의 행은 줄의 위치로 직접 나눠야 한다.
- 에뮬레이터 지원 여부는 문서에 없다(미확인).

## 반영한 페이지

- [ML Kit](../entities/ML-Kit.md), [스캔 모델 비교](../analyses/스캔-모델-비교.md)
