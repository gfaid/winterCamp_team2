// 약 상자의 글자를 얼마나 잘 읽는지 보는 개발용 화면. 읽은 내용은 저장하지 않는다.
import { useMutation } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Image, StyleSheet } from 'react-native';

import {
  AppText,
  Button,
  colors,
  EmptyState,
  Loading,
  Notice,
  radius,
  Row,
  Screen,
  Section,
} from '@/ui';

import { findIngredients } from '../scan/findIngredients';
import { CameraDeniedError, discardPhoto, pickPhoto } from '../scan/photo';
import { canReadText, readText } from '../scan/readText';

export function ScanTestScreen() {
  const [photo, setPhoto] = useState<string | null>(null);
  // 새 사진으로 바꾸거나 화면을 나가면 앞의 사진을 지운다.
  useEffect(() => (photo ? () => discardPhoto(photo) : undefined), [photo]);

  const read = useMutation({
    networkMode: 'always',
    gcTime: 0,
    mutationFn: async (uri: string) => {
      const start = Date.now();
      const lines = await readText(uri);
      return { lines, found: findIngredients(lines.map(({ text }) => text)), seconds: (Date.now() - start) / 1000 };
    },
  });
  const pick = useMutation({
    networkMode: 'always',
    gcTime: 0,
    mutationFn: pickPhoto,
    onSuccess: (uri) => {
      if (!uri) return;
      setPhoto(uri);
      read.mutate(uri);
    },
  });

  if (!canReadText) {
    return (
      <Screen>
        <EmptyState title="휴대폰 앱에서만 쓸 수 있어요" />
      </Screen>
    );
  }

  const busy = pick.isPending || read.isPending;
  const result = read.data;
  return (
    <Screen
      footer={
        <>
          <Button label="사진 찍기" disabled={busy} onPress={() => pick.mutate('camera')} />
          <Button
            variant="secondary"
            label="앨범에서 고르기"
            disabled={busy}
            onPress={() => pick.mutate('library')}
          />
        </>
      }
    >
      <Section title="성분이 적힌 면을 찍어 주세요">
        <AppText>밝은 곳에서 글자가 화면에 가득 차게, 똑바로 찍어 주세요.</AppText>
        <AppText tone="muted">사진은 휴대폰 안에서만 읽고 저장하지 않아요.</AppText>
        {photo ? (
          <Image
            source={{ uri: photo }}
            style={styles.photo}
            resizeMode="contain"
            accessibilityLabel="고른 사진"
          />
        ) : null}
        {pick.error ? (
          <Notice
            tone="danger"
            message={
              pick.error instanceof CameraDeniedError
                ? '카메라를 쓸 수 없어요. 휴대폰 설정에서 CareMate의 카메라를 허용해 주세요.'
                : '사진을 가져오지 못했어요. 다시 시도해 주세요.'
            }
          />
        ) : null}
        {read.error ? (
          <Notice tone="danger" message="글자를 읽지 못했어요. 다른 사진으로 해 보세요." />
        ) : null}
      </Section>

      {read.isPending ? <Loading message="글자를 읽고 있어요" /> : null}

      {result ? (
        <>
          <Section title="찾은 성분" count={result.found.length}>
            <Notice message="잘못 읽을 수 있어요. 특히 숫자를 사진과 꼭 비교해 주세요." />
            {result.found.length === 0 ? (
              <AppText>이름과 양이 한 줄에 적힌 성분을 찾지 못했어요.</AppText>
            ) : null}
          </Section>
          {result.found.length > 0 ? (
            <Section flush>
              {result.found.map((item, index) => (
                <Row key={index} title={item.name} badge="확인 안 됨">
                  <AppText variant="key">{item.amount}</AppText>
                </Row>
              ))}
            </Section>
          ) : null}
          <Section title="읽은 글자 전체" aside={`${result.seconds.toFixed(1)}초`}>
            <AppText selectable>
              {result.lines
                .map(({ text, score }) =>
                  score === null ? text : `${text} (${Math.round(score * 100)}%)`,
                )
                .join('\n') || '읽은 글자가 없어요.'}
            </AppText>
          </Section>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  photo: {
    width: '100%',
    height: 260,
    borderRadius: radius.md,
    backgroundColor: colors.background,
  },
});
