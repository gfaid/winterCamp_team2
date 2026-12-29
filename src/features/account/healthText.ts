/** 한 줄에 하나씩 적은 글을 목록으로 바꾼다. 빈 줄과 같은 내용은 뺀다. */
export const fromLines = (text: string): string[] => [
  ...new Set(text.split('\n').map((line) => line.trim()).filter((line) => line !== '')),
];

export const toLines = (items: string[] | null | undefined): string => (items ?? []).join('\n');
