import { StyleSheet, View } from 'react-native';

import { AppText, Button, Loading, Notice, Pill } from '@/ui';

import { backToSample, findMe, type LocationStatus, useMyLocation } from './location';

const PROBLEMS: Partial<Record<LocationStatus, string>> = {
  blocked:
    '위치를 볼 수 없게 되어 있어요. 브라우저 설정에서 이 사이트의 위치를 허용한 뒤 다시 눌러 주세요.',
  insecure: '이 주소에서는 위치를 볼 수 없어요. https로 시작하는 주소로 열어 주세요.',
  failed: '지금 위치를 찾지 못했어요. 잠시 후 다시 눌러 주세요.',
};

/** 실제 내 위치를 켜고 끈다. */
export function MyLocation() {
  const { real, status } = useMyLocation();
  const problem = PROBLEMS[status];
  return (
    <View style={styles.box}>
      {problem ? <Notice tone="danger" message={problem} /> : null}
      {status === 'finding' ? <Loading message="내 위치를 찾고 있어요" /> : null}
      {real ? (
        <View style={styles.line}>
          <AppText bold accessibilityLiveRegion="polite">
            지금 계신 곳을 기준으로 보여 드려요
          </AppText>
          <View style={styles.pills}>
            <Pill
              variant="neutral"
              icon="pin"
              label="내 위치 다시 찾기"
              disabled={status === 'finding'}
              onPress={findMe}
            />
            <Pill label="예시 위치로" onPress={backToSample} />
          </View>
        </View>
      ) : status === 'finding' ? null : (
        <>
          <Button label="지금 내 위치로 보기" icon="pin" variant="secondary" onPress={findMe} />
          <AppText variant="caption" tone="muted" style={styles.center}>
            위치는 저장하지 않아요. 병원을 찾을 때만 카카오맵으로 보내요.
          </AppText>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 8 },
  line: { gap: 2 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  center: { textAlign: 'center' },
});
