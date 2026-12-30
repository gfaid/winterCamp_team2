import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { errorMessage } from '@/lib/errorMessage';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import {
  AppText,
  Block,
  Button,
  Checkbox,
  EmptyState,
  ErrorState,
  Loading,
  Pill,
  Screen,
  Section,
  Sheet,
} from '@/ui';
import { PersonPicker, usePerson } from '@b/family/PersonPicker';
import { shortDay } from '@b/lib/time';

import { FindingList } from './FindingList';
import { prescriptionsKey } from './keys';
import { PrescriptionLines } from './PrescriptionSection';
import { RegisterVisitSheet } from './RegisterVisitSheet';
import { checkTogether, unknownNames } from './safety';
import { type PrescribedVisit, usePrescriptions } from './usePrescriptions';

const titleOf = (visit: PrescribedVisit) =>
  `${shortDay(visit.day)} ${visit.hospitalName ?? '병원 이름 없음'}`;

/** 진료마다 받은 약. 진료를 둘 이상 골라 함께 먹어도 되는지 확인할 것을 찾는다. */
export function PrescriptionsScreen({ patientId }: { patientId?: string }) {
  const router = useRouter();
  const person = usePerson('summary', patientId);
  useRefreshOnFocus(prescriptionsKey);
  const { data, error, refetch } = usePrescriptions(person.id);
  const [chosen, setChosen] = useState<string[]>([]);
  const [comparing, setComparing] = useState(false);
  const [registering, setRegistering] = useState(false);

  if (!data || !person.id) {
    return error ? (
      <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />
    ) : (
      <Loading />
    );
  }
  const visits = data.visits.filter((visit) => visit.prescriptions.length > 0);
  const picked = visits.filter((visit) => chosen.includes(visit.visitId));
  const items = picked.flatMap((visit) => visit.prescriptions.map(({ item }) => item));
  return (
    <Screen
      footer={
        <Button
          label={
            picked.length < 2
              ? '진료를 2개 이상 골라 주세요'
              : `고른 진료 ${picked.length}개 함께 확인`
          }
          disabled={picked.length < 2}
          onPress={() => setComparing(true)}
        />
      }
    >
      {comparing ? (
        <Sheet
          title="고른 진료의 약 확인"
          onClose={() => setComparing(false)}
          footer={<Button flex label="닫기" onPress={() => setComparing(false)} />}
        >
          <AppText tone="muted">{picked.map(titleOf).join(', ')}</AppText>
          <FindingList
            findings={checkTogether(items)}
            unknown={unknownNames(items)}
            patientId={person.id}
          />
        </Sheet>
      ) : null}
      {registering ? (
        <RegisterVisitSheet patientId={person.id} onClose={() => setRegistering(false)} />
      ) : null}
      <PersonPicker
        label="누구의 처방인가요?"
        person={{
          ...person,
          pick: (id) => {
            setChosen([]);
            person.pick(id);
          },
        }}
      />
      {visits.length === 0 ? (
        <Section>
          <EmptyState title="받은 약이 없어요" message="진료를 등록하고 받은 약을 적어 보세요." />
        </Section>
      ) : (
        <Section flush title="진료마다 받은 약" count={visits.length}>
          {visits.map((visit) => (
            <Block key={visit.visitId}>
              <Checkbox
                label={titleOf(visit)}
                caption={visit.department || '함께 확인할 진료로 고르기'}
                checked={chosen.includes(visit.visitId)}
                onChange={(on) =>
                  setChosen(
                    on
                      ? [...chosen, visit.visitId]
                      : chosen.filter((visitId) => visitId !== visit.visitId),
                  )
                }
              />
              <View style={styles.lines}>
                {visit.prescriptions.map((prescription) => (
                  <PrescriptionLines key={prescription.item.id} prescription={prescription} />
                ))}
                <Pill
                  label="기록 보기"
                  accessibilityLabel={`${titleOf(visit)} 기록 보기`}
                  onPress={() =>
                    router.push({
                      pathname: '/records/[visitId]',
                      params: { visitId: visit.visitId },
                    })
                  }
                />
              </View>
            </Block>
          ))}
        </Section>
      )}
      <Section>
        <Button
          label="진료 등록"
          icon="plus"
          variant="secondary"
          onPress={() => setRegistering(true)}
        />
        <AppText variant="caption" tone="muted">
          진료를 등록하면 드시는 기간이 겹치는 약을 자동으로 확인하고, 확인할 것이 있으면 알려
          드려요.
        </AppText>
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({ lines: { marginLeft: 42, gap: 12, alignItems: 'flex-start' } });
