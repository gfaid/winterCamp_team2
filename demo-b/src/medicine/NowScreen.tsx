import { useRouter } from 'expo-router';

import { useSession } from '@/contracts';
import { coursesKey, useCourses } from '@/features/medicines/api';
import { errorMessage } from '@/lib/errorMessage';
import { today } from '@/lib/format';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import {
  AppText,
  ArtTile,
  EmptyState,
  ErrorState,
  Loading,
  Notice,
  Row,
  Screen,
  Section,
} from '@/ui';
import { useNow } from '@b/lib/useNow';
import { prescriptionsKey } from '@b/prescriptions/keys';
import { usePrescriptions } from '@b/prescriptions/usePrescriptions';

import { medicineHint, medicineHref } from './links';
import { nowTaking, type TakingMedicine } from './nowTaking';
import { otherMedicines } from './otherMedicines';
import { medicinesKey, useMedicineHistory } from './useMedicines';

function MedicineRow({ medicine }: { medicine: TakingMedicine }) {
  const router = useRouter();
  return (
    <Row
      left={<ArtTile name="pill" tint={medicine.mark ? 'coral' : 'mint'} />}
      title={medicine.name}
      badge={medicine.mark}
      caption={medicine.lines.join('\n')}
      accessibilityHint={medicineHint(medicine)}
      onPress={() => router.push(medicineHref(medicine))}
    />
  );
}

/** 지금 먹는 약을 적힌 곳에 상관없이 한 번에 본다. */
export function NowScreen({ places = '약 시간, 약 일정, 처방' }: { places?: string }) {
  const now = useNow();
  const { userId } = useSession();
  useRefreshOnFocus(medicinesKey);
  useRefreshOnFocus(prescriptionsKey);
  useRefreshOnFocus(coursesKey(userId));
  const history = useMedicineHistory(userId);
  const prescriptions = usePrescriptions(userId);
  const courses = useCourses(userId);

  if (!history.data || !prescriptions.data || !courses.data) {
    const error = history.error ?? prescriptions.error ?? courses.error;
    const retry = () =>
      void Promise.all([history.refetch(), prescriptions.refetch(), courses.refetch()]);
    return error ? <ErrorState message={errorMessage(error)} onRetry={retry} /> : <Loading />;
  }
  const all = nowTaking(
    today(now),
    history.data.schedule,
    courses.data,
    prescriptions.data.visits,
    otherMedicines(prescriptions.data),
  );
  const taking = all.filter((medicine) => !medicine.unsure);
  const unsure = all.filter((medicine) => medicine.unsure);
  const marked = taking.filter((medicine) => medicine.mark).length;
  return (
    <Screen>
      {marked > 0 ? (
        <Section>
          <Notice message={`확인이 필요한 약이 ${marked}개 있어요. 의사나 약사에게 확인하세요.`} />
        </Section>
      ) : null}
      {all.length === 0 ? (
        <Section>
          <EmptyState title="지금 먹는 약이 없어요" message="약을 넣으면 여기에 모두 모여요." />
        </Section>
      ) : (
        <Section flush title="지금 먹는 약" count={taking.length}>
          {taking.map((medicine) => (
            <MedicineRow key={medicine.key} medicine={medicine} />
          ))}
        </Section>
      )}
      {unsure.length > 0 ? (
        <Section flush title="지금도 먹는지 모르는 약" count={unsure.length}>
          {unsure.map((medicine) => (
            <MedicineRow key={medicine.key} medicine={medicine} />
          ))}
        </Section>
      ) : null}
      <Section>
        <AppText variant="caption" tone="muted">
          {`${places}에 있는 약을 모았어요. 성분이 같으면 한 줄로 보여요. 이 화면은 약끼리 함께 먹어도 되는지 새로 확인하지 않아요.`}
        </AppText>
      </Section>
    </Screen>
  );
}
