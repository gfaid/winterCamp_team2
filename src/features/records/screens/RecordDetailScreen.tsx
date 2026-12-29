// 요약 상세 화면. 보호자는 읽기만 할 수 있다.
import { useRouter } from 'expo-router';

import { useSession } from '@/contracts';
import { AppText, Card, ErrorState, Loading, Screen } from '@/ui';

import { MedicationCard, NextVisitCard } from '../components/ConfirmCards';
import { DeleteButton, Transcript } from '../components/OwnerTools';
import { SentenceCard } from '../components/SentenceCard';
import { SummaryStatus } from '../components/SummaryStatus';
import { useRecordDetail } from '../hooks/useRecordDetail';
import { formatDate } from '../model/format';

export function RecordDetailScreen({ visitId }: { visitId: string }) {
  const { userId } = useSession();
  const router = useRouter();
  const { data: record, error, refetch } = useRecordDetail(visitId, userId);
  const reload = () => void refetch();

  if (!record || userId === null) {
    return (
      <Screen>
        {error ? <ErrorState message={error.message} onRetry={reload} /> : <Loading />}
      </Screen>
    );
  }

  const { isOwner } = record;
  return (
    <Screen
      header={
        isOwner ? undefined : <AppText variant="title">{record.patientName}님의 기록</AppText>
      }
    >
      <AppText variant="bodyLarge" bold>
        {formatDate(record.date)}
        {'\n'}
        {[record.hospitalName, record.department].filter(Boolean).join(' · ')}
      </AppText>

      {record.status !== 'done' ? (
        <SummaryStatus
          visitId={visitId}
          status={record.status}
          isOwner={isOwner}
          onRetried={reload}
        />
      ) : (
        <>
          <AppText tone="muted">AI가 정리했어요</AppText>
          {record.sentences.map((sentence) => (
            <SentenceCard key={sentence.id} sentence={sentence} record={record} userId={userId} />
          ))}

          {record.medications.length > 0 ? <AppText variant="title">약</AppText> : null}
          {record.medications.map((med) => (
            <MedicationCard key={med.id} med={med} isOwner={isOwner} onSaved={reload} />
          ))}

          {record.nextVisit ? (
            <NextVisitCard
              visitId={visitId}
              {...record.nextVisit}
              isOwner={isOwner}
              onSaved={reload}
            />
          ) : null}

          {record.details.map((group) => (
            <Card key={group.title}>
              <AppText variant="bodyLarge" bold>
                {group.title}
              </AppText>
              {group.items.map((item, i) => (
                <AppText key={i}>• {item}</AppText>
              ))}
            </Card>
          ))}
        </>
      )}

      {isOwner ? (
        <>
          <Transcript visitId={visitId} />
          {record.audioPath ? (
            <DeleteButton target="audio" label="녹음 삭제" visitId={visitId} onDeleted={reload} />
          ) : null}
          <DeleteButton
            target="visit"
            label="기록 삭제"
            visitId={visitId}
            onDeleted={() => (router.canGoBack() ? router.back() : router.replace('/records'))}
          />
        </>
      ) : null}
    </Screen>
  );
}
