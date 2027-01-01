import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useCourses } from '@/features/medicines/api';
import { lastDay } from '@/features/medicines/course';
import { errorMessage } from '@/lib/errorMessage';
import { today } from '@/lib/format';
import {
  AppText,
  Button,
  ChoiceGroup,
  colors,
  ConfirmButton,
  ErrorState,
  Field,
  Loading,
  Notice,
  Pill,
  Sheet,
  SwitchRow,
} from '@/ui';
import { shortDay, timeText } from '@b/lib/time';

import { type Medicine, parseTime } from './doses';
import { useDeleteMedicine, useSaveMedicine } from './useMedicines';

/** DB의 times 제한과 같다. */
const MAX_TIMES = 6;

export function MedicineSheet({
  medicine,
  patientId,
  draft,
  timed = [],
  onClose,
}: {
  medicine: Medicine | null;
  /** 약을 먹는 사람 */
  patientId: string;
  /** 처방에서 옮겨 올 때 미리 채울 값. 없으면 약 일정에 등록한 약에서 고른다. */
  draft?: { name: string; memo: string };
  /** 이미 시간을 정한 약 일정의 약 */
  timed?: string[];
  onClose: () => void;
}) {
  const router = useRouter();
  const fixedName = medicine?.name ?? draft?.name;
  const [courseId, setCourseId] = useState<string | null>(null);
  const [memo, setMemo] = useState(medicine?.memo ?? draft?.memo ?? '');
  const [times, setTimes] = useState(medicine?.times ?? []);
  const [remind, setRemind] = useState(medicine?.remind ?? true);
  const [custom, setCustom] = useState('');
  const [customError, setCustomError] = useState<string | null>(null);
  const save = useSaveMedicine(patientId);
  const remove = useDeleteMedicine();
  const courses = useCourses(fixedName === undefined ? patientId : null);
  const choices = courses.data?.filter(
    (course) => lastDay(course) >= today() && !timed.includes(course.id),
  );
  const course = choices?.find(({ id }) => id === courseId);
  const name = fixedName ?? course?.name;

  const typed = parseTime(custom);
  /** 적고 있던 시간까지 넣는다. 읽을 수 없으면 알리고 null */
  const withTyped = () => {
    if (!custom.trim()) return times;
    if (!typed) {
      setCustomError('오후 3시 30분처럼 적어 주세요.');
      return null;
    }
    const all = [...new Set([...times, typed])].sort();
    if (all.length > MAX_TIMES) {
      setCustomError(`하루에 ${MAX_TIMES}번까지 적을 수 있어요.`);
      return null;
    }
    setTimes(all);
    setCustom('');
    setCustomError(null);
    return all;
  };
  const submit = () => {
    const all = withTyped();
    if (!all || !name) return;
    save.mutate(
      {
        id: medicine?.id,
        name,
        memo: memo.trim(),
        times: all,
        remind,
        ...(course && {
          course_id: course.id,
          starts_on: course.dispensedOn,
          ends_on: lastDay(course),
        }),
      },
      { onSuccess: onClose },
    );
  };
  const failed = save.error ?? remove.error;

  return (
    <Sheet
      title={medicine ? '약 시간 고치기' : '약 시간 추가'}
      onClose={onClose}
      footer={
        <>
          <Button flex label="취소" variant="secondary" onPress={onClose} />
          <Button
            flex
            label="저장"
            disabled={!name || (times.length === 0 && !custom.trim())}
            loading={save.isPending}
            onPress={submit}
          />
        </>
      }
    >
      {fixedName !== undefined ? (
        <AppText variant="heading">{fixedName}</AppText>
      ) : (
        <View style={styles.pick}>
          {courses.error ? (
            <ErrorState
              message={errorMessage(courses.error)}
              onRetry={() => void courses.refetch()}
            />
          ) : !choices ? (
            <Loading />
          ) : choices.length > 0 ? (
            <ChoiceGroup
              label="등록한 약에서 고르기"
              options={choices.map((item) => ({
                value: item.id,
                label: `${item.name} · ${shortDay(lastDay(item))}까지`,
              }))}
              value={courseId}
              onChange={setCourseId}
            />
          ) : (
            <AppText>시간을 정할 약이 없어요. 먼저 약을 등록해 주세요.</AppText>
          )}
          {course?.status === 'needs_check' ? (
            <Notice
              tone="danger"
              message={`${course.warning}\n먹기 전에 의사나 약사에게 확인하세요.`}
            />
          ) : null}
          <Button
            label="새 약 등록하기"
            icon="plus"
            variant="secondary"
            onPress={() => {
              onClose();
              router.push('/medicines/add');
            }}
          />
        </View>
      )}
      <Field
        label="먹는 법"
        placeholder="약 봉투에 적힌 대로 적어 주세요"
        value={memo}
        onChangeText={setMemo}
        maxLength={60}
      />
      <View style={styles.group}>
        <AppText bold>먹는 시간</AppText>
        <AppText tone="muted">하루에 여러 번 먹으면 하나씩 적고 [넣기]를 눌러요.</AppText>
        <View style={styles.wrap}>
          {times.map((time) => (
            <Pill
              key={time}
              label={`${timeText(time)} ✕`}
              variant="neutral"
              accessibilityLabel={`${timeText(time)} 빼기`}
              onPress={() => setTimes((now) => now.filter((t) => t !== time))}
            />
          ))}
        </View>
        <View style={styles.custom}>
          <View style={styles.fill}>
            <Field
              label="먹는 시간"
              hideLabel
              placeholder="예: 오전 8시"
              value={custom}
              error={customError}
              onChangeText={(value) => {
                setCustom(value);
                setCustomError(null);
              }}
              onSubmitEditing={withTyped}
            />
          </View>
          <Button label="넣기" variant="secondary" disabled={!custom.trim()} onPress={withTyped} />
        </View>
        {typed ? <AppText tone="primary">{`넣을 시간: ${timeText(typed)}`}</AppText> : null}
      </View>
      <View style={styles.switch}>
        <SwitchRow
          label="시간이 되면 알림"
          caption="앱을 열어 두었을 때 알려 드려요"
          value={remind}
          onChange={setRemind}
        />
      </View>
      {failed ? <Notice tone="danger" message={errorMessage(failed)} /> : null}
      {medicine ? (
        <ConfirmButton
          label="이 약 지우기"
          question={`${medicine.name}을(를) 시간표에서 지울까요?`}
          confirmLabel="네, 지울게요"
          loading={remove.isPending}
          onConfirm={() => remove.mutate(medicine.id, { onSuccess: onClose })}
        />
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  pick: { gap: 12 },
  group: { gap: 4 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 8 },
  custom: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  fill: { flex: 1 },
  switch: { marginHorizontal: -20, borderTopWidth: 1, borderTopColor: colors.divider },
});
