import { useQuery } from '@tanstack/react-query';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { Pressable, View } from 'react-native';

import { store } from '@/adapters';
import { supabase } from '@/adapters/supabase';
import type { Prescription } from '@/core/types';
import { AppText, Button, Card, Icon, Loading, Notice, Pill, Screen } from '@/ui';
import { formatDate } from '@/ui/format';

export default function Home() {
  const router = useRouter();
  const { data, isError, refetch } = useQuery({ queryKey: ['prescriptions'], queryFn: store.list });
  useFocusEffect(useCallback(() => void refetch(), [refetch]));

  return (
    <Screen
      footer={
        <Button label="약봉투·처방전 찍기" icon="camera" onPress={() => router.push('/scan')} />
      }
    >
      <AppText variant="title">받은 약</AppText>
      {isError ? (
        <>
          <Notice tone="danger" title="약 목록을 열지 못했어요" />
          <Button label="다시 시도" variant="secondary" onPress={() => void refetch()} />
        </>
      ) : data === undefined ? (
        <Loading label="불러오는 중이에요" />
      ) : data.length === 0 ? (
        <Card>
          <Icon name="paper" size={56} />
          <AppText variant="key">아직 저장한 처방이 없어요</AppText>
          <AppText>약봉투나 처방전을 찍으면 약 이름을 찾아 이곳에 모아 드려요.</AppText>
        </Card>
      ) : (
        data.map((item) => (
          <PrescriptionRow
            key={item.id}
            item={item}
            onPress={() => router.push({ pathname: '/prescription/[id]', params: { id: item.id } })}
          />
        ))
      )}
      <Button
        label="로그아웃"
        variant="outline"
        onPress={() => void supabase.auth.signOut({ scope: 'local' })}
      />
    </Screen>
  );
}

function PrescriptionRow({ item, onPress }: { item: Prescription; onPress: () => void }) {
  const waiting = item.medicines.filter((medicine) => !medicine.confirmed).length;
  const names = item.medicines.map((medicine) => medicine.name).join(', ');
  const status = waiting > 0 ? `확인 안 됨 ${waiting}개` : '모두 확인함';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${formatDate(item.createdAt)}, 약 ${item.medicines.length}개, ${status}`}
      onPress={onPress}
    >
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <AppText variant="caption" tone="muted">
              {formatDate(item.createdAt)}
            </AppText>
            <AppText variant="key">약 {item.medicines.length}개</AppText>
          </View>
          <Icon name="right" />
        </View>
        <AppText numberOfLines={2}>{names}</AppText>
        <Pill tone={waiting > 0 ? 'warning' : 'success'} label={status} />
      </Card>
    </Pressable>
  );
}
