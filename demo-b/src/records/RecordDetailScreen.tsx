// 진료 요약. 기존 화면의 부품을 그대로 쓰고 녹음 전체 듣기와 이어서 묻기를 더했다. 보호자는 약과 다음 진료일을 대신 고칠 수 있다.
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useSession } from '@/contracts';
import { NextVisitCard } from '@/features/records/components/ConfirmCards';
import { DeleteButton, Transcript } from '@/features/records/components/OwnerTools';
import { SentenceCard } from '@/features/records/components/SentenceCard';
import { SummaryStatus } from '@/features/records/components/SummaryStatus';
import { useRecordDetail } from '@/features/records/hooks/useRecordDetail';
import { noRecordingReason } from '@/features/records/model/audioAvailability';
import { formatDate } from '@/features/records/model/format';
import {
  AppText,
  type ArtName,
  ArtTile,
  Block,
  DateTile,
  ErrorState,
  Loading,
  Row,
  Screen,
  Section,
  type Tint,
} from '@/ui';
import { PrescriptionSection } from '@b/prescriptions/PrescriptionSection';

import { AskRecords } from './AskRecords';
import { RecordingPlayer } from './RecordingPlayer';

const DETAIL_ART: Record<string, { art: ArtName; tint: Tint }> = {
  증상: { art: 'health', tint: 'coral' },
  '의사 선생님 소견': { art: 'stethoscope', tint: 'orange' },
  검사: { art: 'clipboard', tint: 'orange' },
  '주의할 점': { art: 'shield', tint: 'mint' },
  '생활 습관': { art: 'leaf', tint: 'mint' },
};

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
  const done = record.status === 'done';
  // 권한이 없는 보호자에게는 녹음이 있는지 없는지도 말하지 않는다.
  const noRecording = done && record.canListen ? noRecordingReason(record) : null;
  const playable = done && record.canListen && !noRecording ? record.audioPath : null;
  return (
    <Screen
      header={
        isOwner ? undefined : <AppText variant="heading">{record.patientName}님의 기록</AppText>
      }
    >
      <Section>
        <View style={styles.head}>
          <DateTile date={new Date(record.date)} />
          <View style={styles.fill}>
            <AppText variant="heading">{record.hospitalName ?? '병원 이름 없음'}</AppText>
            <AppText tone="muted">
              {[formatDate(record.date), record.department].filter(Boolean).join(', ')}
            </AppText>
          </View>
        </View>
        {noRecording ? <AppText tone="muted">{noRecording}</AppText> : null}
      </Section>

      {playable ? (
        <RecordingPlayer audioPath={playable} visitId={visitId} isOwner={isOwner} />
      ) : null}

      {!done ? (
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
          {record.sentences.length > 0 ? (
            <Section flush title="들은 말" aside="누르면 쉽게 설명해요">
              {record.sentences.map((sentence) => (
                <SentenceCard
                  key={sentence.id}
                  sentence={sentence}
                  record={record}
                  userId={userId}
                />
              ))}
              <Block>
                <AppText variant="caption" tone="muted">
                  AI가 정리했어요
                </AppText>
              </Block>
            </Section>
          ) : null}

          <PrescriptionSection visitId={visitId} patientId={record.patientId} />

          {record.nextVisit ? (
            <NextVisitCard
              visitId={visitId}
              {...record.nextVisit}
              // 이 화면을 여는 사람은 본인이거나 요약을 함께 보는 보호자다. 둘 다 고칠 수 있다.
              isOwner
              onSaved={reload}
            />
          ) : null}

          {record.details.length > 0 ? (
            <Section flush title="진료 정보">
              {record.details.map((group) => {
                const { art, tint } = DETAIL_ART[group.title] ?? { art: 'folder', tint: 'sun' };
                return (
                  <Row
                    key={group.title}
                    left={<ArtTile name={art} tint={tint} />}
                    over={group.title}
                    title={group.items.join('\n')}
                  />
                );
              })}
            </Section>
          ) : null}

          <AskRecords patientId={record.patientId} userId={userId} visitId={visitId} />
        </>
      )}

      {isOwner ? (
        <Section>
          {/* 녹음이 있으면 위에서 대화 글을 함께 본다. */}
          {playable ? null : <Transcript visitId={visitId} />}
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

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  fill: { flex: 1 },
});
