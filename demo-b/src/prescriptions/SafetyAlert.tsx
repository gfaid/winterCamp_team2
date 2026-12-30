import { usePathname, useRouter } from 'expo-router';
import { type ReactNode, useState } from 'react';

import { useSession } from '@/contracts';
import { markRead } from '@/features/notifications/api';
import { AppText, Button, Sheet } from '@/ui';

import { useSafetyAlert, type SafetyNotice } from './useSafetyAlert';
import { checkVisit, usePrescriptions } from './usePrescriptions';

function Alert({
  notice,
  onLater,
  children,
}: {
  notice: SafetyNotice;
  onLater: () => void;
  children: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { userId } = useSession();
  const { data } = usePrescriptions(notice.patientId);
  const result = data && checkVisit(data, notice.visitId);
  const findings = result?.findings.filter((finding) => finding.level === 'check') ?? [];
  // 그사이 처방을 고쳐 확인할 것이 없어졌으면 띄우지 않는다.
  if (!data) return null;
  if (findings.length === 0) return children;
  const path = `/records/${notice.visitId}`;
  return (
    <Sheet
      title="함께 드시는 약을 확인해 주세요"
      onClose={onLater}
      footer={
        <>
          <Button flex label="나중에" variant="secondary" onPress={onLater} />
          <Button
            flex
            label="자세히 보기"
            onPress={() => {
              void markRead(notice.id);
              onLater();
              if (pathname !== path) {
                router.push({
                  pathname: '/records/[visitId]',
                  params: { visitId: notice.visitId },
                });
              }
            }}
          />
        </>
      }
    >
      <AppText>
        {notice.patientId === userId ? '새로 등록한' : '가족이 새로 받은'} 진료의 약과 다른 약의
        드시는 기간이 겹쳐요.
      </AppText>
      {findings.map((finding) => (
        <AppText key={finding.key} bold variant="bodyLarge">
          ⚠ {finding.title}
        </AppText>
      ))}
      <AppText variant="caption" tone="muted">
        혼자 끊거나 줄이지 말고 의사나 약사에게 확인해 보세요.
      </AppText>
    </Sheet>
  );
}

/**
 * 처방 자동 확인에서 확인할 것이 나오면 어느 화면에서든 띄운다. 진료를 녹음하는 동안에는 기다린다.
 * 알림 창이 겹치지 않도록, 띄울 것이 없을 때만 children(약 시간 알림)을 보인다.
 */
export function SafetyAlert({ children }: { children: ReactNode }) {
  const { userId } = useSession();
  const notice = useSafetyAlert(userId);
  const pathname = usePathname();
  const [closed, setClosed] = useState<string[]>([]);
  // 피보호자 프로필에서 본 확인을 내 프로필로 돌아와 또 띄우지 않는다.
  const key = notice ? `${notice.visitId} ${notice.createdAt}` : '';
  if (pathname.startsWith('/visit/')) return null;
  if (!notice || closed.includes(key)) return children;
  return (
    <Alert notice={notice} onLater={() => setClosed([...closed, key])}>
      {children}
    </Alert>
  );
}
