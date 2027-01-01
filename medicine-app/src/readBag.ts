// src/features/medicines/readBag.ts 대신 쓴다. 언제나 찍은 사진을 읽고, 시험용 예시는 없다.
import { type BagReading, parseBag, PASS_SCORE, READ_NOTE } from '@/features/medicines/parseBag';
import { readText } from '@/features/records/scan/readText';

export { PASS_SCORE };
export const canReadBag = true;
export const REVIEW_NOTE = READ_NOTE;

export const readBag = async (uri: string): Promise<BagReading> => parseBag(await readText(uri));
