---
updated: 2027-01-01
---

# 데모B 안드로이드 앱

`demo-b/phone`은 `demo/index.html`을 WebView(앱 안의 브라우저)로 여는 작은 앱이다. 서버 없이 로그인되고, 약봉투만 휴대폰의 [ML Kit](../entities/ML-Kit.md)로 읽는다. 만드는 방법은 [README](../../README.md)의 "데모B 휴대폰 앱"에 있다.

## 알아둘 점

- 웹 화면과 앱은 `CareMatePhone`이라는 다리로 이어진다. 이 다리가 없으면(일반 브라우저) 예시를 보여 준다.
- 데모 화면을 고치면 `npm run demo`로 `demo/index.html`을 먼저 만들고 앱을 다시 만든다.
- 앱을 완전히 닫으면 넣은 자료가 사라진다.

## 에뮬레이터에서 겪은 문제 (2026-12-31)

- KVM(가상화 가속)이 없는 클라우드 환경에서는 매우 느리다.
- WebView가 한 단어만 적힌 페이지에서도 멈췄다. 우리 화면의 문제로 볼 근거는 없지만, 앱 화면이 열리는지도 확인하지 못했다.
- 웹 화면이 멈춰도 앱이 꺼지지 않도록 `onRenderProcessGone`에서 화면을 다시 만든다.

## 클라우드에서 만들 때

- JDK 17이 필요하다. 없으면 Gradle 빌드가 시작되지 않는다.
- Maven Central이 요청이 많다며(429) 거절하면 Google이 운영하는 공식 미러(`maven-central.storage-download.googleapis.com/maven2/`)를 쓴다.
- APK 파일은 저장소에 올리지 않는다.

## 미확인

- 실제 안드로이드 휴대폰에서 화면이 열리는지, 카메라로 찍은 사진이 읽히는지

## 출처

- `demo-b/phone/app/src/main/java/com/wintercamp/caremate/demo/MainActivity.java`, 커밋 dec75a8
