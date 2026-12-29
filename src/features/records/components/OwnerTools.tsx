// 본인에게만 보이는 기능: 대화 글로 보기, 녹음 삭제, 기록 삭제
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { AppText, Button, Card, ErrorState, Loading } from '@/ui';

import { deleteData } from '../api/recordActions';
import { fetchTranscript } from '../api/recordDetail';

const SPEAKERS: Record<string, string> = {
  doctor: '의사',
  patient: '나',
  unknown: '말한 사람 모름',
};

export function Transcript({ visitId }: { visitId: string }) {
  const [open, setOpen] = useState(false);
  const query = useQuery({
    queryKey: ['transcript', visitId],
    queryFn: () => fetchTranscript(visitId),
    enabled: open,
  });

  return (
    <>
      <Button
        variant="secondary"
        label={open ? '대화 접기' : '대화 글로 보기'}
        onPress={() => setOpen(!open)}
      />
      {open && query.isPending ? <Loading /> : null}
      {open && query.error ? (
        <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />
      ) : null}
      {open && query.data ? (
        <Card>
          {query.data.length === 0 ? <AppText>받아쓴 대화가 없어요.</AppText> : null}
          {query.data.map((line) => (
            <AppText key={line.seq}>
              <AppText bold>{SPEAKERS[line.speaker] ?? line.speaker}: </AppText>
              {line.text}
            </AppText>
          ))}
        </Card>
      ) : null}
    </>
  );
}

/** 되돌릴 수 없다고 알린 뒤에 지운다. */
export function DeleteButton({
  target,
  label,
  visitId,
  onDeleted,
}: {
  target: 'audio' | 'visit';
  label: string;
  visitId: string;
  onDeleted: () => void;
}) {
  const [asking, setAsking] = useState(false);
  const remove = useMutation({
    mutationFn: () => deleteData(target, visitId),
    onSuccess: () => {
      setAsking(false);
      onDeleted();
    },
  });

  if (!asking) return <Button variant="danger" label={label} onPress={() => setAsking(true)} />;
  return (
    <Card tone="danger">
      <AppText bold tone="danger">
        {label}: 지우면 되돌릴 수 없어요.
      </AppText>
      {remove.error ? <AppText tone="danger">{remove.error.message}</AppText> : null}
      <Button
        variant="danger"
        label="지우기"
        loading={remove.isPending}
        onPress={() => remove.mutate()}
      />
      <Button variant="secondary" label="취소" onPress={() => setAsking(false)} />
    </Card>
  );
}
