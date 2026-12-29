import { z } from 'zod';

const coordinate = (limit: number, message: string) =>
  z
    .string()
    .trim()
    .min(1, message)
    .transform(Number)
    .pipe(z.number(message).min(-limit, message).max(limit, message));

const schema = z.object({
  name: z.string().trim().min(1, '병원 이름을 적어 주세요.').max(100, '이름이 너무 길어요.'),
  address: z.string().trim().max(200, '주소가 너무 길어요.'),
  lat: coordinate(90, '위도는 -90에서 90 사이의 숫자예요.'),
  lng: coordinate(180, '경도는 -180에서 180 사이의 숫자예요.'),
});

export type HospitalDraft = { name: string; address: string; lat: string; lng: string };
export type NewHospital = z.output<typeof schema> & { radiusM: number; alertEnabled: boolean };
export type DraftErrors = Partial<Record<keyof HospitalDraft, string>>;

export function parseDraft(
  draft: HospitalDraft,
): { value: z.output<typeof schema> } | { errors: DraftErrors } {
  const result = schema.safeParse(draft);
  if (result.success) return { value: result.data };
  const errors: DraftErrors = {};
  for (const issue of result.error.issues) {
    const key = issue.path[0] as keyof HospitalDraft;
    errors[key] ??= issue.message;
  }
  return { errors };
}
