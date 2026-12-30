import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { startVisitManually } from '@/contracts';
import { AppText, ArtTile, Button, Notice, Section } from '@/ui';
import { tabHref } from '@b/profile/profile';
import type { CalendarEvent } from '@b/calendar/events';
import { clock, dayText, distanceText, timeText } from '@b/lib/time';

/** 다가오는 병원 일정. 위치 보기와 진료 녹음으로 바로 이어진다. */
export function ScheduleCard({ event }: { event: CalendarEvent | null }) {
  const router = useRouter();
  const [starting, setStarting] = useState(false);
  const [failed, setFailed] = useState(false);

  const start = async () => {
    setStarting(true);
    setFailed(false);
    try {
      // 오늘 일정이면 그 병원의 진료로 시작한다.
      const today = event && distanceText(event.day) === '오늘';
      const { visitId } = await startVisitManually((today && event.hospitalId) || undefined);
      router.push({ pathname: '/visit/[visitId]', params: { visitId } });
    } catch {
      setFailed(true);
    } finally {
      setStarting(false);
    }
  };

  return (
    <Section>
      <View style={styles.line}>
        <ArtTile
          name={event ? (event.kind === 'test' ? 'clipboard' : 'stethoscope') : 'hospital'}
          tint={event ? 'mint' : 'blue'}
          size={56}
        />
        <View style={styles.fill}>
          {event ? (
            <>
              <AppText bold tone="primary">
                {[distanceText(event.day), event.at && timeText(clock(event.at))]
                  .filter(Boolean)
                  .join(' ')}
              </AppText>
              <AppText variant="heading">
                {[event.hospitalName, event.title].filter(Boolean).join(' · ')}
              </AppText>
              <AppText variant="caption" tone="muted">
                {event.confirmed ? dayText(event.day) : '확인 안 됨. AI가 대화에서 찾은 날짜예요.'}
              </AppText>
            </>
          ) : (
            <>
              <AppText variant="heading">병원에 도착하셨나요?</AppText>
              <AppText variant="caption" tone="muted">
                녹음해도 되는지 먼저 여쭤보고 시작해요.
              </AppText>
            </>
          )}
        </View>
      </View>
      {failed ? (
        <Notice tone="danger" message="진료를 시작하지 못했어요. 인터넷 연결을 확인해 주세요." />
      ) : null}
      <View style={styles.buttons}>
        {event && !event.confirmed ? (
          <Button
            flex
            label="날짜 확인하기"
            variant="secondary"
            onPress={() =>
              router.push({
                pathname: '/records/[visitId]',
                params: { visitId: event.visitId ?? '' },
              })
            }
          />
        ) : event ? (
          <Button
            flex
            label="위치 보기"
            icon="pin"
            variant="secondary"
            onPress={() =>
              router.push(
                event.hospitalId ? `/hospitals/h-${event.hospitalId}` : tabHref('/my-hospitals'),
              )
            }
          />
        ) : null}
        <Button flex label="진료 녹음" icon="mic" loading={starting} onPress={() => void start()} />
      </View>
    </Section>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  fill: { flex: 1 },
  buttons: { flexDirection: 'row', gap: 10 },
});
