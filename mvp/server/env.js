// 다른 파일보다 먼저 읽는다. 설정은 mvp/.env에 적는다 (mvp/.env.example 참고).
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** 묶은 파일(mvp/dist/server.mjs)이 있는 폴더 */
export const DIST = path.dirname(fileURLToPath(import.meta.url));

const file = path.join(DIST, '../.env');
if (existsSync(file)) process.loadEnvFile(file);
// 약 먹는 날과 진료일은 한국 날짜로 센다.
process.env.TZ ||= 'Asia/Seoul';

export const DATA = path.resolve(process.env.DATA_DIR || path.join(DIST, '../data'));
export const PORT = Number(process.env.PORT || 8787);
export const HOST = process.env.HOST || '0.0.0.0';
export const SAMPLE = process.env.SAMPLE !== 'off';
