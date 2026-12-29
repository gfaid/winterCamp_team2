import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useSession } from '@/contracts';
import { useFamilyAction, usePlan } from '@/features/family/api';
import { errorMessage, unwrap } from '@/lib/errorMessage';
import { supabase } from '@/lib/supabase';
import {
  AppText,
  Badge,
  Button,
  colors,
  ErrorState,
  Icon,
  Loading,
  Notice,
  radius,
  Screen,
  Section,
  shadow,
} from '@/ui';

import { currentSize, PRICE_PLANS, type PricePlan } from './plans';

/** 요금제를 견주어 보고 고른다. 데모라 결제하지 않는다. */
export function PricingScreen() {
  const { userId } = useSession();
  const plan = usePlan();
  const [picked, setPicked] = useState<PricePlan['size'] | null>(null);
  const change = useFamilyAction(async (size: PricePlan['size']) => {
    if (size === 1) await unwrap(supabase.rpc('leave_subscription'));
    else if (plan.data) await unwrap(supabase.rpc('update_max_members', { max_members: size }));
    else await unwrap(supabase.rpc('create_subscription', { max_members: size }));
  });

  if (plan.data === undefined) {
    return plan.error ? (
      <ErrorState message={errorMessage(plan.error)} onRetry={() => void plan.refetch()} />
    ) : (
      <Loading />
    );
  }
  const now = currentSize(plan.data);
  const members = plan.data?.members ?? [];
  const owner = members.find((member) => member.isOwner);
  const canChange = !plan.data || plan.data.ownerId === userId;
  const size = picked ?? now;
  const choice = PRICE_PLANS.find((item) => item.size === size);
  // 지금 함께 쓰는 사람보다 작은 요금제로는 바로 바꿀 수 없다.
  const tooSmall = members.length > size;
  return (
    <Screen
      footer={
        canChange ? (
          <>
            {change.isError ? <Notice tone="danger" message={errorMessage(change.error)} /> : null}
            {tooSmall ? (
              <AppText>
                지금 {members.length}명이 쓰고 있어요. 플랜 관리에서 먼저 인원을 줄여 주세요.
              </AppText>
            ) : null}
            <Button
              label={
                size === now ? '지금 쓰는 요금제예요' : `${choice?.name ?? ''} 요금제로 바꾸기`
              }
              disabled={size === now || tooSmall}
              loading={change.isPending}
              onPress={() => change.mutate(size as PricePlan['size'])}
            />
          </>
        ) : undefined
      }
    >
      <Notice tone="soft" message="값은 정해지기 전의 예시예요. 데모라 결제되지 않아요." />
      {canChange ? null : (
        <Section>
          <AppText>요금제는 플랜을 만든 {owner?.name ?? '가족'}님만 바꿀 수 있어요.</AppText>
        </Section>
      )}
      <View accessibilityRole="radiogroup" accessibilityLabel="요금제" style={styles.list}>
        {PRICE_PLANS.map((item) => {
          const on = item.size === size;
          return (
            <Pressable
              key={item.size}
              accessibilityRole="radio"
              accessibilityLabel={[
                `${item.name} 요금제`,
                item.price,
                item.about,
                ...item.features,
                item.size === now ? '지금 쓰는 요금제' : '',
              ]
                .filter(Boolean)
                .join(', ')}
              aria-checked={on}
              disabled={!canChange || change.isPending}
              onPress={() => {
                setPicked(item.size);
                change.reset();
              }}
              style={[styles.card, on && styles.on]}
            >
              <View style={styles.head}>
                <View style={[styles.radio, on && styles.radioOn]}>
                  {on ? <Icon name="check" size={20} strokeWidth={3} /> : null}
                </View>
                <AppText variant="heading" accessibilityRole="text" style={styles.fill}>
                  {item.name}
                </AppText>
                {item.size === now ? <Badge label="이용 중" /> : null}
              </View>
              <AppText variant="key">{item.price}</AppText>
              <AppText tone="muted">{item.about}</AppText>
              {item.features.map((feature) => (
                <View key={feature} style={styles.feature}>
                  <Icon name="check" size={20} color={colors.accent} strokeWidth={2.6} />
                  <AppText style={styles.fill}>{feature}</AppText>
                </View>
              ))}
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: 16 },
  fill: { flex: 1 },
  card: {
    padding: 20,
    gap: 6,
    borderRadius: radius.xl,
    borderWidth: 2,
    borderColor: colors.surface,
    backgroundColor: colors.surface,
    ...shadow.card,
  },
  on: { borderColor: colors.primary },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  radio: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    borderColor: colors.controlBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: { borderColor: colors.primary, backgroundColor: colors.primary },
  feature: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
