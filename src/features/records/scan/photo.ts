import { File } from 'expo-file-system';
import {
  launchCameraAsync,
  launchImageLibraryAsync,
  requestCameraPermissionsAsync,
} from 'expo-image-picker';

export class CameraDeniedError extends Error {}

/** 사진 한 장을 고른다. 그만두면 null */
export async function pickPhoto(from: 'camera' | 'library'): Promise<string | null> {
  if (from === 'camera' && !(await requestCameraPermissionsAsync()).granted) {
    throw new CameraDeniedError();
  }
  const launch = from === 'camera' ? launchCameraAsync : launchImageLibraryAsync;
  const result = await launch({ mediaTypes: 'images', quality: 1 });
  return result.canceled ? null : (result.assets[0]?.uri ?? null);
}

/** 앱이 임시로 복사해 둔 사진만 지운다. 앨범의 원본은 건드리지 않는다. */
export function discardPhoto(uri: string): void {
  if (!uri.includes('/ImagePicker/')) return; // expo-image-picker의 임시 폴더
  try {
    new File(uri).delete();
  } catch {
    // 이미 지워졌으면 할 일이 없다. 남아도 임시 폴더라 휴대폰이 정리한다.
  }
}
