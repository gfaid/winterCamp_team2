// 임시 화면. 본 앱의 진료 기록에 합치면 지운다. 지울 때는 이 파일, _layout의 registered 줄,
// scan.tsx의 이동 주소만 고치면 된다.
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';

import { store } from '@/adapters';
import type { SavedMedicine } from '@/core/types';
import { AppText, Button, Card, Icon, Loading, Notice, Pill, Screen } from '@/ui';
import { describeAmounts } from '@/ui/format';
import { colors } from '@/ui/theme';

export default function Registered() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, isError, refetch } = useQuery({
    queryKey: ['prescriptions', id],
    queryFn: () => store.get(id),
  });
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const unknown = data?.medicines.filter((medicine) => medicine.check === 'not_found').length ?? 0;

  return (
    <Screen footer={<Button label="처음으로" onPress={close} />}>
      <Card>
        <Icon name="check" size={56} color={colors.success} />
        <AppText variant="title">진료 기록에 약이 등록되었어요</AppText>
        {data && !data.visitId ? (
          <AppText>
            아직 이어진 진료가 없어요. &quot;받은 약&quot;에서 진료를 고를 수 있어요.
          </AppText>
        ) : null}
      </Card>
      {unknown > 0 ? (
        <Notice tone="warning" title={`인식되지 않은 약이 ${unknown}개 있어요`}>
          아래에 &quot;미확인&quot;으로 표시했어요. 약 이름은 약국이나 병원에 물어봐 주세요.
        </Notice>
      ) : null}
      {data ? (
        <Card>
          <AppText variant="heading">등록한 약 {data.medicines.length}개</AppText>
          <AppText tone="muted">AI가 정리했어요</AppText>
          {data.medicines.map((medicine) => (
            <MedicineLine key={medicine.id} medicine={medicine} />
          ))}
        </Card>
      ) : isError || data === null ? (
        <>
          <Notice tone="danger" title="등록한 약을 불러오지 못했어요" />
          <Button label="다시 불러오기" variant="outline" onPress={() => void refetch()} />
        </>
      ) : (
        <Loading label="불러오는 중이에요" />
      )}
    </Screen>
  );
}

function MedicineLine({ medicine }: { medicine: SavedMedicine }) {
  const amounts = describeAmounts(medicine);
  return (
    <View>
      <AppText bold>{medicine.name}</AppText>
      {amounts ? <AppText>{amounts}</AppText> : null}
      {medicine.check === 'not_found' ? (
        <Pill tone="danger" label="미확인" />
      ) : medicine.confirmed ? null : (
        <Pill tone="warning" label="확인 안 됨" />
      )}
    </View>
  );
}
