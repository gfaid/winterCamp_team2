# ML Kit은 이 클래스들을 이름으로 찾아 만든다. 라이브러리의 규칙은 클래스만 남겨서
# R8이 생성자를 지우고, 그러면 촬영과 글자 인식이 모두 실패한다.
-keep class * implements com.google.firebase.components.ComponentRegistrar { <init>(); }
