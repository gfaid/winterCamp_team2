import type { ExpoConfig } from 'expo/config';

// `npx eas-cli init`이 알려 주는 프로젝트 ID. 비밀값이 아니다. 비어 있으면 푸시만 꺼진다.
const EAS_PROJECT_ID = '';

// FCM 설정 파일의 위치. 파일은 저장소에 올리지 않는다. (README "푸시 켜기" 참고)
const googleServicesFile = process.env.GOOGLE_SERVICES_JSON;

// expo-audio와 expo-image-picker가 같은 권한을 다루므로 문구를 함께 쓴다.
const microphonePermission =
  '진료 내용을 글로 옮기고 요약하기 위해 마이크를 사용해요. 허락하신 진료에서만 녹음해요.';

// 세 파트에 필요한 권한을 여기 한 번에 모아 둔다.
const config: ExpoConfig = {
  name: 'CareMate',
  slug: 'caremate',
  version: '0.1.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: 'caremate',
  userInterfaceStyle: 'light',
  ios: {
    bundleIdentifier: 'com.wintercamp.caremate',
    icon: './assets/expo.icon',
    infoPlist: { ITSAppUsesNonExemptEncryption: false },
  },
  android: {
    package: 'com.wintercamp.caremate',
    ...(googleServicesFile ? { googleServicesFile } : {}),
    adaptiveIcon: {
      backgroundColor: '#E6F2E8',
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
  },
  web: { output: 'single', favicon: './assets/images/favicon.png' },
  plugins: [
    'expo-router',
    'expo-status-bar',
    'expo-font',
    ['expo-secure-store', { faceIDPermission: false }],
    [
      'expo-splash-screen',
      { backgroundColor: '#2F7D5B', image: './assets/images/splash-icon.png', imageWidth: 76 },
    ],
    [
      'expo-audio',
      {
        microphonePermission,
        recordAudioAndroid: true,
        enableBackgroundRecording: true,
        enableBackgroundPlayback: false,
      },
    ],
    [
      'expo-location',
      {
        locationWhenInUsePermission:
          '병원 위치를 등록하고 도착을 알려 드리기 위해 위치를 사용해요.',
        locationAlwaysAndWhenInUsePermission:
          '앱을 닫아 두어도 병원 도착을 알려 드리기 위해 위치를 사용해요.',
        locationAlwaysPermission: '앱을 닫아 두어도 병원 도착을 알려 드리기 위해 위치를 사용해요.',
        motionUsagePermission: false,
        isIosBackgroundLocationEnabled: true,
        isAndroidBackgroundLocationEnabled: true,
      },
    ],
    'expo-notifications',
    [
      'expo-image-picker',
      {
        cameraPermission: '약에 적힌 성분을 읽기 위해 카메라를 사용해요.',
        photosPermission: '약에 적힌 성분을 읽을 사진을 고르기 위해 앨범을 사용해요.',
        microphonePermission,
      },
    ],
    // 글자 읽기 모델을 앱에 넣어 인터넷 없이도 읽는다.
    ['rn-mlkit-ocr', { ocrModels: ['korean'], ocrUseBundled: true }],
  ],
  experiments: { typedRoutes: true },
  ...(EAS_PROJECT_ID ? { extra: { eas: { projectId: EAS_PROJECT_ID } } } : {}),
};

export default config;
