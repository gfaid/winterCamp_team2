import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { store, visits } from '@/adapters';
import type { Prescription, SavedMedicine } from '@/core/types';
import { AppText, Button, Card, Columns, Loading, Notice, Pill, Screen } from '@/ui';
import { describeAmounts, formatDate } from '@/ui/format';
import { fromDraft, MedicineForm, toDraft } from '@/ui/MedicineForm';

export default function PrescriptionDetail() {
  const router = useRouter();
  const { id, saved } = useLocalSearchParams<{ id: string; saved?: string }>();
  const { data, isError, refetch } = useQuery({
    queryKey: ['prescriptions', id],
    queryFn: () => store.get(id),
  });
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (isError || data === null) {
    return (
      <Screen title="받은 약" onBack={close}>
        <Notice
          tone="danger"
          title={isError ? '약 목록을 열지 못했어요' : '이 처방을 찾을 수 없어요'}
        />
        {isError ? <Button label="다시 시도" onPress={() => void refetch()} /> : null}
      </Screen>
    );
  }
  if (data === undefined) {
    return (
      <Screen centered>
        <Loading label="불러오는 중이에요" />
      </Screen>
    );
  }
  return <Detail item={data} justSaved={saved === '1'} onClose={close} />;
}

function Detail({
  item,
  justSaved,
  onClose,
}: {
  item: Prescription;
  justSaved: boolean;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['prescriptions'] });
  const update = useMutation({
    mutationFn: (medicine: SavedMedicine) => store.updateMedicine(item.id, medicine),
    onSuccess: refresh,
  });
  const link = useMutation({
    mutationFn: (visitId: string | null) => store.linkVisit(item.id, visitId),
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: () => store.remove(item.id),
    onSuccess: () => {
      onClose();
      return queryClient.invalidateQueries({ queryKey: ['prescriptions'], exact: true });
    },
  });
  const [deleting, setDeleting] = useState(false);
  const unknown = item.medicines.filter((medicine) => medicine.check === 'not_found');
  const waiting = item.medicines.some((medicine) => !medicine.confirmed);

  return (
    <Screen
      title="받은 약"
      onBack={onClose}
      footer={<Button label="다 봤어요" onPress={onClose} />}
    >
      {justSaved ? (
        <Notice tone="success" title={`약 ${item.medicines.length}개를 저장했어요`} />
      ) : null}
      {unknown.length > 0 ? (
        <Notice tone="warning" title={`인식되지 않은 약이 ${unknown.length}개 있어요`}>
          아래에 &quot;미확인&quot;으로 표시했어요. 약 이름은 약국이나 병원에 물어봐 주세요.
        </Notice>
      ) : null}
      {update.isError || link.isError || remove.isError ? (
        <Notice tone="danger" title="저장하지 못했어요. 다시 눌러 주세요." />
      ) : null}

      <AppText tone="muted">
        {formatDate(item.createdAt)} · AI가 정리했어요
        {waiting ? '. 처방전과 같은지 하나씩 확인해 주세요.' : ''}
      </AppText>
      {item.medicines.map((medicine, index) => (
        <MedicineCard
          key={medicine.id}
          position={index + 1}
          medicine={medicine}
          onSave={(next) => update.mutate(next)}
        />
      ))}

      <VisitLink visitId={item.visitId} onLink={(visitId) => link.mutate(visitId)} />

      {deleting ? (
        <Card>
          <AppText bold>이 처방을 지울까요? 되돌릴 수 없어요.</AppText>
          <Columns>
            <Button flex label="아니요" variant="outline" onPress={() => setDeleting(false)} />
            <Button
              flex
              label="지우기"
              variant="danger"
              loading={remove.isPending}
              onPress={() => remove.mutate()}
            />
          </Columns>
        </Card>
      ) : (
        <Button label="이 처방 지우기" variant="danger" onPress={() => setDeleting(true)} />
      )}
    </Screen>
  );
}

function MedicineCard({
  medicine,
  position,
  onSave,
}: {
  medicine: SavedMedicine;
  position: number;
  onSave: (medicine: SavedMedicine) => void;
}) {
  const [draft, setDraft] = useState<ReturnType<typeof toDraft> | null>(null);
  const label = (text: string) => `${medicine.name}, ${text}`;

  if (draft) {
    const values = fromDraft(draft);
    return (
      <Card>
        <MedicineForm position={position} draft={draft} onChange={setDraft} />
        <Columns>
          <Button flex label="취소" variant="outline" onPress={() => setDraft(null)} />
          <Button
            flex
            label="저장"
            variant="secondary"
            disabled={!values.name}
            onPress={() => {
              // 이름을 바꾸면 앞의 대조 결과는 더는 맞지 않는다.
              const check = values.name === medicine.name ? medicine.check : 'not_checked';
              onSave({ ...medicine, ...values, check, confirmed: true });
              setDraft(null);
            }}
          />
        </Columns>
      </Card>
    );
  }
  return (
    <Card>
      <AppText variant="key">{medicine.name}</AppText>
      {describeAmounts(medicine) ? <AppText>{describeAmounts(medicine)}</AppText> : null}
      {medicine.check === 'not_found' ? <Pill tone="danger" label="미확인" /> : null}
      <Pill
        tone={medicine.confirmed ? 'success' : 'warning'}
        label={medicine.confirmed ? '확인함' : '확인 안 됨'}
      />
      <Columns>
        <Button
          flex
          label="고치기"
          variant="outline"
          accessibilityLabel={label('고치기')}
          onPress={() => setDraft(toDraft(medicine))}
        />
        {medicine.confirmed ? null : (
          <Button
            flex
            label="맞아요"
            variant="secondary"
            accessibilityLabel={label('맞아요')}
            onPress={() => onSave({ ...medicine, confirmed: true })}
          />
        )}
      </Columns>
    </Card>
  );
}

function VisitLink({
  visitId,
  onLink,
}: {
  visitId: string | null;
  onLink: (visitId: string | null) => void;
}) {
  const { data, isError, refetch } = useQuery({ queryKey: ['visits'], queryFn: visits.recent });
  const linked = data?.find((visit) => visit.id === visitId);

  if (visitId) {
    return (
      <Card>
        <AppText variant="heading">이어진 진료</AppText>
        <AppText>
          {linked
            ? `${formatDate(linked.date)} ${linked.hospitalName}`
            : '진료 기록과 이어져 있어요.'}
        </AppText>
        <Button label="잇기 취소" variant="outline" onPress={() => onLink(null)} />
      </Card>
    );
  }
  return (
    <Card>
      <AppText variant="heading">어느 진료에서 받았나요?</AppText>
      {isError ? (
        <>
          <AppText>진료 기록을 불러오지 못했어요.</AppText>
          <Button label="다시 불러오기" variant="outline" onPress={() => void refetch()} />
        </>
      ) : data === undefined ? (
        <AppText>진료 기록을 불러오는 중이에요.</AppText>
      ) : data.length === 0 ? (
        <AppText>아직 진료 기록이 없어요. 나중에 이곳에서 이을 수 있어요.</AppText>
      ) : (
        data.map((visit) => (
          <Button
            key={visit.id}
            label={`${formatDate(visit.date)} ${visit.hospitalName}`}
            variant="outline"
            onPress={() => onLink(visit.id)}
          />
        ))
      )}
    </Card>
  );
}
