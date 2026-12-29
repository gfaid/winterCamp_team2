import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Share as ShareSheet, StyleSheet, View } from 'react-native';

import { errorMessage, unwrap } from '@/lib/errorMessage';
import { supabase } from '@/lib/supabase';
import {
  AppText,
  Art,
  Block,
  Button,
  Card,
  ChoiceGroup,
  ConfirmButton,
  Field,
  Notice,
  Section,
} from '@/ui';

import { type Plan, useFamilyAction } from './api';
import { type FamilyLink, openRoles } from './links';

const SIZES = [2, 3, 4].map((n) => ({ value: n, label: `${n}명` }));

function JoinOrCreate() {
  const [size, setSize] = useState<number | null>(null);
  const [code, setCode] = useState('');
  const create = useFamilyAction((max_members: number) =>
    unwrap(supabase.rpc('create_subscription', { max_members })),
  );
  const join = useFamilyAction((value: string) =>
    unwrap(supabase.rpc('join_subscription', { code: value })),
  );

  return (
    <>
      <Section title="초대 코드를 받으셨나요?">
        <Field
          label="초대 코드"
          value={code}
          onChangeText={setCode}
          autoCapitalize="characters"
          autoCorrect={false}
        />
        {join.isError ? <Notice tone="danger" message={errorMessage(join.error)} /> : null}
        <Button
          label="가족 플랜에 들어가기"
          disabled={code.trim() === ''}
          loading={join.isPending}
          onPress={() => join.mutate(code)}
        />
      </Section>
      <Section title="가족 플랜 만들기">
        <Notice tone="soft" message="데모 버전이라 결제되지 않아요" />
        <ChoiceGroup
          label="나를 포함해 몇 명이 쓰나요?"
          options={SIZES}
          value={size}
          onChange={setSize}
        />
        {create.isError ? <Notice tone="danger" message={errorMessage(create.error)} /> : null}
        <Button
          label="플랜 만들기"
          variant="secondary"
          disabled={size === null}
          loading={create.isPending}
          onPress={() => size !== null && create.mutate(size)}
        />
      </Section>
    </>
  );
}

function Invite({ full }: { full: boolean }) {
  const invite = useFamilyAction(async () => {
    const [row] = await unwrap(supabase.rpc('create_invite'));
    if (!row) throw new Error('empty');
    return row.code;
  });
  const code = invite.data;
  if (full)
    return <AppText tone="muted">자리가 모두 찼어요. 인원을 늘리면 더 초대할 수 있어요.</AppText>;
  return (
    <>
      {code ? (
        <Card tone="soft">
          <AppText>초대 코드 (24시간 동안 한 사람만 쓸 수 있어요)</AppText>
          <AppText
            variant="key"
            selectable
            accessibilityLabel={`초대 코드 ${code.split('').join(' ')}`}
          >
            {code.slice(0, 5)}-{code.slice(5)}
          </AppText>
          <Button
            label="코드 보내기"
            onPress={() =>
              void ShareSheet.share({
                message: `CareMate 가족 플랜 초대 코드: ${code}\n앱의 '가족' 화면에 적어 주세요.`,
              }).catch(() => undefined)
            }
          />
        </Card>
      ) : null}
      {invite.isError ? <Notice tone="danger" message={errorMessage(invite.error)} /> : null}
      <Button
        label={code ? '새 코드 만들기' : '가족 초대하기'}
        variant={code ? 'secondary' : 'outline'}
        loading={invite.isPending}
        onPress={() => invite.mutate()}
      />
    </>
  );
}

export function PlanSection({
  plan,
  links,
  me,
}: {
  plan: Plan | null;
  links: FamilyLink[];
  me: string;
}) {
  const router = useRouter();
  const [changing, setChanging] = useState(false);
  const resize = useFamilyAction((max_members: number) =>
    unwrap(supabase.rpc('update_max_members', { max_members })),
  );
  const remove = useFamilyAction((user_id: string) =>
    unwrap(supabase.rpc('remove_member', { user_id })),
  );
  const leave = useFamilyAction(() => unwrap(supabase.rpc('leave_subscription')));

  if (!plan) return <JoinOrCreate />;
  const isOwner = plan.ownerId === me;
  const failed = [resize, remove, leave].find((action) => action.isError);
  return (
    <>
      <Section>
        <AppText variant="title">{plan.members.length}명이 함께 써요</AppText>
        <AppText tone="muted">
          최대 {plan.maxMembers}명까지 쓸 수 있어요. 같은 플랜에 있어도, 가족 연결을 수락해야만
          기록이 보여요.
        </AppText>
        {failed ? <Notice tone="danger" message={errorMessage(failed.error)} /> : null}
      </Section>
      <Section flush title="함께 쓰는 사람">
        {plan.members.map((member) => (
          <Block key={member.userId}>
            <View style={styles.member}>
              <Art name="person" size={42} />
              <View style={styles.fill}>
                <AppText bold>
                  {member.name}
                  {member.userId === me ? ' (나)' : ''}
                </AppText>
                {member.isOwner ? (
                  <AppText variant="caption" tone="muted">
                    플랜을 만든 사람
                  </AppText>
                ) : null}
              </View>
            </View>
            {member.userId !== me && openRoles(links, me, member.userId).length > 0 ? (
              <Button
                label="가족 연결하기"
                accessibilityLabel={`${member.name}님과 가족 연결하기`}
                variant="outline"
                onPress={() =>
                  router.push({
                    pathname: '/family/connect/[userId]',
                    params: { userId: member.userId },
                  })
                }
              />
            ) : null}
            {isOwner && member.userId !== me ? (
              <ConfirmButton
                label="내보내기"
                accessibilityLabel={`${member.name}님 내보내기`}
                question={`${member.name}님을 플랜에서 내보낼까요? 가족 연결도 함께 끊겨요.`}
                confirmLabel="네, 내보낼게요"
                loading={remove.isPending && remove.variables === member.userId}
                onConfirm={() => remove.mutate(member.userId)}
              />
            ) : null}
          </Block>
        ))}
      </Section>
      {isOwner ? (
        <Section title="초대와 인원">
          <Invite full={plan.members.length >= plan.maxMembers} />
          {changing ? (
            <ChoiceGroup
              label="나를 포함한 최대 인원"
              options={SIZES}
              value={plan.maxMembers}
              onChange={(size) => resize.mutate(size, { onSuccess: () => setChanging(false) })}
            />
          ) : (
            <Button
              label="최대 인원 바꾸기"
              variant="secondary"
              onPress={() => setChanging(true)}
            />
          )}
        </Section>
      ) : null}
      {!isOwner || plan.members.length === 1 ? (
        <Section>
          <ConfirmButton
            label="가족 플랜에서 나가기"
            question={
              isOwner
                ? '혼자 남은 플랜이라 나가면 플랜이 없어져요. 나갈까요?'
                : '플랜에서 나가면 가족 연결도 함께 끊겨요. 나갈까요?'
            }
            confirmLabel="네, 나갈게요"
            loading={leave.isPending}
            onConfirm={() => leave.mutate()}
          />
        </Section>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  member: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  fill: { flex: 1 },
});
