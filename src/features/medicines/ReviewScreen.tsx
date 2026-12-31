// 내용 확인. 사진에서 읽은 내용을 고치거나, 빈 칸에 직접 적는다.
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';

import { useSession } from '@/contracts';
import { errorMessage } from '@/lib/errorMessage';
import { formatDate, today } from '@/lib/format';
import { AppText, Button, Field, Notice, Screen, Section } from '@/ui';

import { addCourses, coursesKey, fetchCourses } from './api';
import { checkBag, type Checked } from './checkBag';
import {
  type CourseInput,
  dateError,
  daysError,
  type Draft,
  EMPTY_DRAFT,
  lastDay,
  type MedicineDraft,
  toCourse,
} from './course';
import { canCheck, SAMPLE_NOTE } from './drugData';

type Props = { initial?: Draft; onChecked: (results: Checked[]) => void };

export function ReviewScreen({ initial = EMPTY_DRAFT, onChecked }: Props) {
  const { userId } = useSession();
  const router = useRouter();
  const client = useQueryClient();
  const [dispensedOn, setDispensedOn] = useState(initial.dispensedOn);
  // key: 가운데 약을 빼도 다른 칸이 섞이지 않게 한다.
  const [medicines, setMedicines] = useState(() =>
    initial.medicines.map((medicine, key) => ({ ...medicine, key })),
  );
  /** 자료에서 못 찾아 이름을 고쳐 달라고 한 약. 요청하기 전에는 null */
  const [missing, setMissing] = useState<number[] | null>(null);
  const now = today();
  const courses = medicines.map((medicine) => toCourse(dispensedOn, medicine, now));
  const ready = courses.every((course): course is CourseInput => course !== null);

  const save = useMutation({
    // 인터넷이 끊기면 기다렸다 나중에 저장하지 않고 바로 알린다.
    networkMode: 'always',
    mutationFn: async (bag: CourseInput[]) => {
      if (!canCheck) {
        await addCourses(
          bag.map((course) => ({
            ...course,
            status: 'unchecked',
            unrecognized: false,
            warning: '',
          })),
        );
        return null;
      }
      // 빠진 약이 없도록 화면에 남은 값 대신 지금 저장된 약을 새로 읽어 비교한다.
      const check = await checkBag(bag, await fetchCourses(userId!), missing !== null);
      if (check.kind === 'checked') await addCourses(check.results.map(({ course }) => course));
      return check;
    },
    onSuccess: (check) => {
      if (check?.kind === 'missing') {
        setMissing(check.missing.map((index) => medicines[index]!.key));
        return;
      }
      void client.invalidateQueries({ queryKey: coursesKey(userId) });
      if (check) onChecked(check.results);
      else router.back();
    },
  });
  const change = (key: number, changes: Partial<MedicineDraft>) =>
    setMedicines(medicines.map((m) => (m.key === key ? { ...m, ...changes } : m)));
  const many = medicines.length > 1;

  return (
    <Screen
      footer={
        <>
          {missing?.length ? (
            <Notice message="찾지 못한 약이 있어요. 이름을 확인하고 다시 눌러 주세요. 그대로 눌러도 저장할 수 있어요." />
          ) : null}
          {save.error ? <Notice tone="danger" message={errorMessage(save.error)} /> : null}
          <Button
            label="맞아요"
            accessibilityHint="약을 일정에 넣어요"
            disabled={!ready || !userId}
            loading={save.isPending}
            onPress={() => ready && save.mutate(courses)}
          />
        </>
      }
    >
      <Section title="약봉투와 같은지 확인해 주세요">
        {canCheck ? <Notice message={SAMPLE_NOTE} /> : null}
        <Field
          label="조제일"
          placeholder="예: 2026-06-20"
          value={dispensedOn}
          onChangeText={setDispensedOn}
          error={dateError(dispensedOn, now)}
          maxLength={10}
        />
      </Section>
      {medicines.map((medicine, index) => {
        const course = courses[index];
        // 약이 여러 개면 어느 약의 칸인지 이름에 붙인다.
        const label = (text: string) => (many ? `${index + 1}번 약 ${text}` : text);
        return (
          <Section key={medicine.key} title={many ? `${index + 1}번 약` : '약'}>
            <Field
              label={label('이름')}
              value={medicine.name}
              onChangeText={(name) => change(medicine.key, { name })}
              error={
                missing?.includes(medicine.key)
                  ? '자료에서 찾지 못했어요. 약봉투와 같은지 봐 주세요.'
                  : null
              }
              maxLength={60}
            />
            <Field
              label={label('성분명 (없으면 비워 두세요)')}
              value={medicine.ingredient}
              onChangeText={(ingredient) => change(medicine.key, { ingredient })}
              maxLength={200}
            />
            <Field
              label={label('먹는 날 수')}
              placeholder="예: 7"
              value={medicine.days}
              onChangeText={(days) => change(medicine.key, { days })}
              error={daysError(medicine.days)}
              keyboardType="number-pad"
              maxLength={3}
            />
            {course ? (
              <AppText bold>
                {`${formatDate(course.dispensedOn)}부터 ${formatDate(lastDay(course))}까지 먹어요`}
              </AppText>
            ) : null}
            {many ? (
              <Button
                variant="secondary"
                label="이 약 빼기"
                accessibilityLabel={`${index + 1}번 약 빼기`}
                onPress={() => {
                  setMedicines(medicines.filter((m) => m.key !== medicine.key));
                  setMissing(missing && missing.filter((key) => key !== medicine.key));
                }}
              />
            ) : null}
          </Section>
        );
      })}
    </Screen>
  );
}
