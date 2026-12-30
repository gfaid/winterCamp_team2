import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { isValidDate } from '@/features/records/model/format';
import { errorMessage, unwrap } from '@/lib/errorMessage';
import { today } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import { AppText, Button, Chips, Field, Notice, Pill, Sheet } from '@/ui';
import { dayStart, dayText } from '@b/lib/time';

import {
  type DraftText,
  EMPTY_DRAFT,
  isReady,
  PrescriptionFields,
  toDraft,
} from './PrescriptionFields';
import { useRegisterVisit } from './usePrescriptions';

const NONE = 'none';

/** 녹음하지 않은 진료와 받은 약을 적는다. 저장하면 서버가 다른 약과 자동으로 비교한다. */
export function RegisterVisitSheet({
  patientId,
  onClose,
}: {
  patientId: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const register = useRegisterVisit(patientId);
  const hospitals = useQuery({
    queryKey: ['allHospitals'],
    queryFn: () => unwrap(supabase.from('hospitals').select('id, name').order('name')),
  });
  const [hospitalId, setHospitalId] = useState(NONE);
  const [department, setDepartment] = useState('');
  const [day, setDay] = useState(() => today());
  const [drafts, setDrafts] = useState<DraftText[]>([EMPTY_DRAFT]);
  const validDay = isValidDate(day) && day <= today();
  // 비워 둔 약은 저장하지 않는다.
  const filled = drafts.filter((draft) => Object.values(draft).some((value) => value.trim()));

  const save = () => {
    const at = day === today() ? new Date() : dayStart(day);
    if (day !== today()) at.setHours(12);
    register.mutate(
      {
        hospitalId: hospitalId === NONE ? null : hospitalId,
        department: department.trim(),
        at,
        medicines: filled.map(toDraft),
      },
      {
        onSuccess: (visitId) => {
          onClose();
          router.push({ pathname: '/records/[visitId]', params: { visitId } });
        },
      },
    );
  };

  return (
    <Sheet
      title="받은 진료 등록"
      onClose={onClose}
      footer={
        <>
          <Button flex label="취소" variant="secondary" onPress={onClose} />
          <Button
            flex
            label="등록"
            disabled={!validDay || !filled.every(isReady)}
            loading={register.isPending}
            onPress={save}
          />
        </>
      }
    >
      <View>
        <AppText bold>병원</AppText>
        <Chips
          label="병원"
          options={[
            { value: NONE, label: '정하지 않음' },
            ...(hospitals.data ?? []).map((hospital) => ({
              value: hospital.id,
              label: hospital.name,
            })),
          ]}
          value={hospitalId}
          onChange={setHospitalId}
        />
      </View>
      <Field
        label="진료과"
        placeholder="예: 정형외과"
        value={department}
        maxLength={20}
        onChangeText={setDepartment}
      />
      <Field
        label="진료받은 날"
        placeholder="예: 2026-06-20"
        value={day}
        onChangeText={setDay}
        error={validDay ? null : '오늘이나 지난 날짜를 2026-06-20처럼 적어 주세요.'}
      />
      {validDay ? (
        <AppText variant="caption" tone="muted">
          {dayText(day)}
        </AppText>
      ) : null}
      {drafts.map((draft, i) => (
        <View key={i} style={{ gap: 14 }}>
          <AppText variant="heading">받은 약{drafts.length > 1 ? ` ${i + 1}` : ''}</AppText>
          <PrescriptionFields
            value={draft}
            onChange={(value) => setDrafts(drafts.map((old, n) => (n === i ? value : old)))}
          />
          {drafts.length > 1 ? (
            <Pill
              label="이 약 빼기"
              accessibilityLabel={`받은 약 ${i + 1} 빼기`}
              onPress={() => setDrafts(drafts.filter((_, n) => n !== i))}
            />
          ) : null}
        </View>
      ))}
      <Button
        label="약 더 넣기"
        icon="plus"
        variant="secondary"
        onPress={() => setDrafts([...drafts, EMPTY_DRAFT])}
      />
      {register.error ? <Notice tone="danger" message={errorMessage(register.error)} /> : null}
    </Sheet>
  );
}
