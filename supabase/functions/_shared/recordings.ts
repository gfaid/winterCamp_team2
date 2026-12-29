import type { SupabaseClient } from "./deps.ts";
import { AppError } from "./errors.ts";

const BUCKET = "recordings";
const PAGE = 1000;

const fileError = () =>
  new AppError(502, "file_delete_failed", "녹음 파일을 지우지 못했어요. 잠시 후 다시 시도해 주세요");

async function listFiles(service: SupabaseClient, folder: string): Promise<string[]> {
  const files: string[] = [];
  for (let offset = 0;; offset += PAGE) {
    const { data, error } = await service.storage.from(BUCKET).list(folder, { limit: PAGE, offset });
    if (error || !data) throw fileError();
    for (const entry of data) {
      const path = `${folder}/${entry.name}`;
      // id가 없으면 파일이 아니라 폴더다.
      if (entry.id === null) files.push(...await listFiles(service, path));
      else files.push(path);
    }
    if (data.length < PAGE) return files;
  }
}

/**
 * 환자의 녹음 파일을 Storage API로 지운다. visitId가 없으면 모두 지운다.
 * visits.audio_path는 앱이 바꿀 수 있는 값이라 믿지 않고, 환자 폴더 안에서 직접 찾는다.
 * 지운 뒤 남은 파일이 있으면 오류를 낸다.
 */
export async function deleteRecordings(
  service: SupabaseClient,
  patientId: string,
  visitId?: string,
): Promise<void> {
  const find = async () => {
    const files = await listFiles(service, patientId);
    return visitId ? files.filter((path) => path.startsWith(`${patientId}/${visitId}.`)) : files;
  };
  const files = await find();
  if (files.length === 0) return;
  for (let i = 0; i < files.length; i += PAGE) {
    const { error } = await service.storage.from(BUCKET).remove(files.slice(i, i + PAGE));
    if (error) throw fileError();
  }
  if ((await find()).length > 0) throw fileError();
}
