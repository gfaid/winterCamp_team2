import type { ExpoConfig } from 'expo/config';

// 본 앱(com.wintercamp.caremate), 0.1.1(…prescription), 0.2.1(…prescription2)과 나란히 설치되도록 이름과 패키지를 따로 쓴다.
const config: ExpoConfig = {
  name: '처방약 인식 0.3',
  slug: 'caremate-prescription-scan-v3',
  version: '0.3.1',
  orientation: 'portrait',
  icon: '../assets/images/icon.png',
  scheme: 'caremate-prescription-v3',
  userInterfaceStyle: 'light',
  platforms: ['android', 'web'],
  android: {
    package: 'com.wintercamp.caremate.prescription3',
    versionCode: 6,
    adaptiveIcon: {
      backgroundColor: '#FFF0DF',
      foregroundImage: '../assets/images/android-icon-foreground.png',
      monochromeImage: '../assets/images/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
    // 약 기록과 로그인 정보가 클라우드 백업에 올라가지 않게 한다.
    allowBackup: false,
  },
  web: { output: 'single' },
  plugins: [
    'expo-router',
    'expo-status-bar',
    'expo-font',
    ['expo-secure-store', { faceIDPermission: false }],
    [
      'expo-splash-screen',
      { backgroundColor: '#FFF9F2', image: '../assets/images/splash-icon.png', imageWidth: 76 },
    ],
  ],
  experiments: { typedRoutes: true },
};

export default config;
