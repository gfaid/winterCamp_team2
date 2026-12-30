import { usePathname } from 'expo-router';
import { useState } from 'react';

import { useSession } from '@/contracts';
import { today } from '@/lib/format';
import { useNow } from '@b/lib/useNow';

import { DoseAlert } from './DoseAlert';
import { dueSlot } from './doses';
import { useMedicines } from './useMedicines';

const SNOOZE_MS = 10 * 60_000;
/** "10분 뒤 다시"를 누른 약 시간 → 다시 알릴 시각. 다시 로그인해도 남아야 해서 밖에 둔다. */
const snoozed = new Map<string, number>();

/** 약 시간이 되면 어느 화면에서든 띄운다. 진료를 녹음하는 동안에는 기다린다. */
export function DoseReminder() {
  const { userId } = useSession();
  const pathname = usePathname();
  const now = useNow();
  const { data } = useMedicines(userId);
  const [, redraw] = useState(0);

  const due = data ? dueSlot(data.slots, now) : null;
  if (!due || pathname.startsWith('/visit/')) return null;
  const key = `${userId} ${today(now)} ${due.time}`;
  if ((snoozed.get(key) ?? 0) > now.getTime()) return null;
  return (
    <DoseAlert
      slot={due}
      onLater={() => {
        snoozed.set(key, Date.now() + SNOOZE_MS);
        redraw((n) => n + 1);
      }}
      onDone={() => undefined}
    />
  );
}
