import * as SecureStore from 'expo-secure-store';

// SecureStore는 한 값이 2048바이트를 넘으면 저장하지 못할 수 있다.
// 한글은 글자당 3바이트이므로 600자씩 나눠 저장한다.
const CHUNK_CHARS = 600;
const countKey = (key: string) => `${key}.count`;
const chunkKey = (key: string, index: number) => `${key}.${index}`;

async function readCount(key: string): Promise<number> {
  return Number((await SecureStore.getItemAsync(countKey(key))) ?? 0);
}

/** 로그인 세션을 기기의 안전 저장소(Keychain/Keystore)에 보관한다. */
export const sessionStorage = {
  async getItem(key: string): Promise<string | null> {
    const count = await readCount(key);
    if (count === 0) return null;
    const chunks = await Promise.all(
      Array.from({ length: count }, (_, i) => SecureStore.getItemAsync(chunkKey(key, i))),
    );
    return chunks.some((chunk) => chunk === null) ? null : chunks.join('');
  },
  async setItem(key: string, value: string): Promise<void> {
    const previous = await readCount(key);
    const count = Math.ceil(value.length / CHUNK_CHARS);
    for (let i = 0; i < count; i++) {
      await SecureStore.setItemAsync(
        chunkKey(key, i),
        value.slice(i * CHUNK_CHARS, (i + 1) * CHUNK_CHARS),
      );
    }
    await SecureStore.setItemAsync(countKey(key), String(count));
    for (let i = count; i < previous; i++) await SecureStore.deleteItemAsync(chunkKey(key, i));
  },
  async removeItem(key: string): Promise<void> {
    const count = await readCount(key);
    await SecureStore.deleteItemAsync(countKey(key));
    for (let i = 0; i < count; i++) await SecureStore.deleteItemAsync(chunkKey(key, i));
  },
};
