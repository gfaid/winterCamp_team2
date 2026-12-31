// 브라우저에서는 글자를 읽지 못한다. 데모B를 휴대폰 앱에 담았을 때만 그 앱의 ML Kit로 읽는다.
// (demo-b/phone의 MainActivity가 CareMatePhone을 넣어 준다)
import type { ReadLine } from './readLine';

type Page = {
  CareMatePhone?: { readText: (id: string, base64: string) => void };
  careMateRead?: (id: string, lines: ReadLine[] | null) => void;
};
const page = globalThis as Page;

export const canReadText = page.CareMatePhone !== undefined;

const waiting = new Map<string, (lines: ReadLine[] | null) => void>();
let count = 0;

async function toBase64(uri: string): Promise<string> {
  const blob = await (await fetch(uri)).blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export async function readText(uri: string): Promise<ReadLine[]> {
  const phone = page.CareMatePhone;
  if (!phone) throw new Error('휴대폰 앱에서만 쓸 수 있어요');
  const base64 = await toBase64(uri);
  const id = String(++count);
  page.careMateRead = (key, lines) => {
    waiting.get(key)?.(lines);
    waiting.delete(key);
  };
  const lines = await new Promise<ReadLine[] | null>((resolve) => {
    waiting.set(id, resolve);
    phone.readText(id, base64);
  });
  if (!lines) throw new Error('글자를 읽지 못했어요');
  return lines;
}
