import type { ExpoConfig } from 'expo/config';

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
    adaptiveIcon: {
      backgroundColor: '#E6F4FE',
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
      { backgroundColor: '#1F5FBF', image: './assets/images/splash-icon.png', imageWidth: 76 },
    ],
    [
      'expo-audio',
      {
        microphonePermission:
          '진료 내용을 글로 옮기고 요약하기 위해 마이크를 사용해요. 허락하신 진료에서만 녹음해요.',
        recordAudioAndroid: true,
        enableBackgroundRecording: true,
        enableBackgroundPlayback: false,
      },
    ],
    [
      'expo-location',
      {
        locationWhenInUsePermission: '병원 위치를 등록하고 도착을 알려 드리기 위해 위치를 사용해요.',
        locationAlwaysAndWhenInUsePermission:
          '앱을 닫아 두어도 병원 도착을 알려 드리기 위해 위치를 사용해요.',
        locationAlwaysPermission:
          '앱을 닫아 두어도 병원 도착을 알려 드리기 위해 위치를 사용해요.',
        motionUsagePermission: false,
        isIosBackgroundLocationEnabled: true,
        isAndroidBackgroundLocationEnabled: true,
      },
    ],
    'expo-notifications',
  ],
  experiments: { typedRoutes: true },
};

export default config;
