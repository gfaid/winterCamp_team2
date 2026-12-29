// 요약 상세 화면. 보호자는 읽기만 할 수 있다.
import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { useSession } from '@/contracts';
import { AppText, Block, ErrorState, Loading, Screen, Section } from '@/ui';

import { MedicationCard, NextVisitCard } from '../components/ConfirmCards';
import { DeleteButton, Transcript } from '../components/OwnerTools';
import { SentenceCard } from '../components/SentenceCard';
import { SummaryStatus } from '../components/SummaryStatus';
import { useRecordDetail } from '../hooks/useRecordDetail';
import { noRecordingReason } from '../model/audioAvailability';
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
  // 권한이 없는 보호자에게는 녹음이 있는지 없는지도 말하지 않는다.
  const noRecording =
    record.status === 'done' && record.canListen ? noRecordingReason(record) : null;
  return (
    <Screen
      header={
        isOwner ? undefined : <AppText variant="title">{record.patientName}님의 기록</AppText>
      }
    >
      <Section>
        <View>
          <AppText variant="title">{record.hospitalName ?? '병원 이름 없음'}</AppText>
          <AppText tone="muted">
            {[formatDate(record.date), record.department].filter(Boolean).join(', ')}
          </AppText>
          {noRecording ? <AppText tone="muted">{noRecording}</AppText> : null}
        </View>
      </Section>

      {record.status !== 'done' ? (
        <Section>
          <SummaryStatus
            visitId={visitId}
            status={record.status}
            isOwner={isOwner}
            onRetried={reload}
          />
        </Section>
      ) : (
        <>
          <Section flush title="들은 말" aside="누르면 쉽게 설명해요">
            {record.sentences.map((sentence) => (
              <SentenceCard key={sentence.id} sentence={sentence} record={record} userId={userId} />
            ))}
            <Block>
              <AppText variant="caption" tone="muted">
                AI가 정리했어요
              </AppText>
            </Block>
          </Section>

          {record.medications.length > 0 ? (
            <Section flush title="약" aside="처방전이나 약 봉투와 맞는지 봐 주세요">
              {record.medications.map((med) => (
                <MedicationCard key={med.id} med={med} isOwner={isOwner} onSaved={reload} />
              ))}
            </Section>
          ) : null}

          {record.nextVisit ? (
            <NextVisitCard
              visitId={visitId}
              {...record.nextVisit}
              isOwner={isOwner}
              onSaved={reload}
            />
          ) : null}

          {record.details.map((group) => (
            <Section key={group.title} title={group.title}>
              {group.items.map((item, i) => (
                <AppText key={i}>• {item}</AppText>
              ))}
            </Section>
          ))}
        </>
      )}

      {isOwner ? (
        <Section>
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
        </Section>
      ) : null}
    </Screen>
  );
}
