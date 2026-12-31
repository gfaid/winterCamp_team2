export const formatDate = (iso: string): string => {
  const date = new Date(iso);
  return `${date.getFullYear()}년 ${date.getMonth() + 1}월 ${date.getDate()}일`;
};

type Amounts = {
  dosage: string;
  timesPerDay: number | null;
  days: number | null;
  instruction: string;
};

export const describeAmounts = ({ dosage, timesPerDay, days, instruction }: Amounts): string =>
  [
    dosage && `한 번에 ${dosage}`,
    timesPerDay && `하루 ${timesPerDay}번`,
    days && `${days}일 치`,
    instruction,
  ]
    .filter(Boolean)
    .join(' · ');
