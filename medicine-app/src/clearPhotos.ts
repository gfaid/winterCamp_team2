import { Directory, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

/** 사진을 찍는 중에 앱이 꺼지면 임시 사진이 남을 수 있다. 앱을 열 때 지운다. */
export function clearPhotos(): void {
  if (Platform.OS === 'web') return;
  try {
    const folder = new Directory(Paths.cache, 'ImagePicker');
    if (folder.exists) folder.delete();
  } catch {
    // 임시 폴더라 휴대폰이 나중에 정리한다.
  }
}
