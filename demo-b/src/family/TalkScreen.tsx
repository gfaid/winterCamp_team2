import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useSession } from '@/contracts';
import { usePlan } from '@/features/family/api';
import { looksUrgent } from '@/features/records/model/urgent';
import { errorMessage } from '@/lib/errorMessage';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import {
  AppText,
  Art,
  Button,
  Card,
  colors,
  EmptyState,
  ErrorState,
  Field,
  Loading,
  Notice,
  Pill,
  Screen,
  Section,
  Segments,
} from '@/ui';
import { agoText } from '@b/lib/time';

import { type Post, postsKey, useDeletePost, usePosts, useSendPost } from './usePosts';

const KINDS = [
  { value: 'chat' as const, label: '대화' },
  { value: 'notice' as const, label: '공지' },
];

function Remove({ post }: { post: Post }) {
  const remove = useDeletePost();
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <Pill
        variant="link"
        label="지우기"
        accessibilityLabel={`지우기: ${post.body}`}
        onPress={() => setAsking(true)}
      />
    );
  }
  return (
    <View style={styles.ask}>
      <Pill label="취소" onPress={() => setAsking(false)} />
      <Pill
        variant="neutral"
        label="정말 지우기"
        disabled={remove.isPending}
        onPress={() => remove.mutate(post.id)}
      />
    </View>
  );
}

function Composer() {
  const [kind, setKind] = useState<Post['kind']>('chat');
  const [body, setBody] = useState('');
  const send = useSendPost();
  const submit = () =>
    body.trim() &&
    !send.isPending &&
    send.mutate({ kind, body: body.trim() }, { onSuccess: () => setBody('') });
  return (
    <>
      <Segments label="글 종류" options={KINDS} value={kind} onChange={setKind} />
      {looksUrgent(body) ? (
        <Notice tone="danger" message="급한 증상이면 먼저 119나 병원에 연락해 주세요." />
      ) : null}
      {send.error ? <Notice tone="danger" message={errorMessage(send.error)} /> : null}
      <View style={styles.write}>
        <View style={styles.fill}>
          <Field
            hideLabel
            label={kind === 'notice' ? '공지할 내용' : '하고 싶은 말'}
            placeholder={kind === 'notice' ? '모두에게 알릴 내용' : '하고 싶은 말'}
            value={body}
            maxLength={300}
            onChangeText={setBody}
            onSubmitEditing={submit}
          />
        </View>
        <Button
          label={kind === 'notice' ? '알리기' : '보내기'}
          disabled={!body.trim()}
          loading={send.isPending}
          onPress={submit}
        />
      </View>
    </>
  );
}

/** 가족 플랜에 있는 모두가 함께 보는 공지와 대화 */
export function TalkScreen() {
  const router = useRouter();
  const { userId } = useSession();
  useRefreshOnFocus(postsKey);
  const plan = usePlan();
  const posts = usePosts();

  const error = plan.error ?? posts.error;
  if (error && (plan.data === undefined || !posts.data)) {
    return (
      <ErrorState
        message={errorMessage(error)}
        onRetry={() => {
          void plan.refetch();
          void posts.refetch();
        }}
      />
    );
  }
  if (plan.data === undefined || !posts.data || !userId) return <Loading />;
  if (!plan.data) {
    return (
      <Screen
        footer={<Button label="요금제 보기" onPress={() => router.push('/family/pricing')} />}
      >
        <EmptyState
          title="아직 함께 쓰는 가족이 없어요"
          message="가족 플랜에 들어가면 쓸 수 있어요."
        />
      </Screen>
    );
  }

  const nameOf = (id: string) =>
    plan.data?.members.find((member) => member.userId === id)?.name ?? '나간 가족';
  const notices = posts.data.filter((post) => post.kind === 'notice').reverse();
  const chats = posts.data.filter((post) => post.kind === 'chat');
  return (
    <Screen footer={<Composer />} stickToEnd={chats.at(-1)?.id}>
      {notices.length > 0 ? (
        <Section title="공지" count={notices.length}>
          {notices.map((post) => (
            <Card key={post.id} tone="warning" style={styles.notice}>
              <AppText variant="caption" bold tone="warning">
                {nameOf(post.authorId)} · {agoText(post.createdAt)}
              </AppText>
              <AppText bold>{post.body}</AppText>
              {post.authorId === userId ? <Remove post={post} /> : null}
            </Card>
          ))}
        </Section>
      ) : null}
      {chats.length === 0 ? (
        <EmptyState title="아직 나눈 이야기가 없어요" message="먼저 안부를 남겨 보세요." />
      ) : null}
      {chats.map((post) => {
        const mine = post.authorId === userId;
        return (
          <View key={post.id} style={[styles.line, mine && styles.mineLine]}>
            {mine ? null : <Art name="person" size={44} />}
            <View style={[styles.message, mine && styles.mineMessage]}>
              <AppText variant="caption" tone="muted">
                {[mine ? null : nameOf(post.authorId), agoText(post.createdAt)]
                  .filter(Boolean)
                  .join(' · ')}
              </AppText>
              <View style={[styles.bubble, mine && styles.mine]}>
                <AppText>{post.body}</AppText>
              </View>
              {mine ? <Remove post={post} /> : null}
            </View>
          </View>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  notice: { gap: 2 },
  ask: { flexDirection: 'row', gap: 8 },
  write: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  line: { flexDirection: 'row', gap: 10 },
  mineLine: { justifyContent: 'flex-end' },
  message: { maxWidth: '80%', gap: 2, alignItems: 'flex-start' },
  mineMessage: { alignItems: 'flex-end' },
  bubble: {
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 20,
    borderTopLeftRadius: 6,
    backgroundColor: colors.surface,
  },
  mine: { borderTopLeftRadius: 20, borderTopRightRadius: 6, backgroundColor: colors.selected },
});
