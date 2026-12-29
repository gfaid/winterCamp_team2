import { StyleSheet, View } from 'react-native';

import { AppText } from './AppText';
import { colors, fonts } from './theme';

/** 달과 날짜가 있는 작은 칸. 줄의 설명이 날짜를 다시 읽어 주므로 꾸밈으로만 쓴다. */
export function DateTile({ date, soft }: { date: Date; soft?: boolean }) {
  return (
    <View aria-hidden style={[styles.tile, soft && styles.soft]}>
      <AppText bold tone="primary" style={styles.month}>
        {date.getMonth() + 1}월
      </AppText>
      <AppText tone="primary" style={styles.day}>
        {date.getDate()}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    width: 56,
    height: 60,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  soft: { backgroundColor: colors.field },
  month: { fontSize: 13, lineHeight: 17 },
  day: { fontFamily: fonts.display, fontSize: 22, lineHeight: 26 },
});
