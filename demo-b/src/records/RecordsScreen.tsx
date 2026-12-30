import { type Href, useRouter } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { PERIODS } from '@/features/records/model/filters';
import { formatDate } from '@/features/records/model/format';
import { errorMessage } from '@/lib/errorMessage';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import {
  AppText,
  ArtTile,
  Button,
  ChoiceGroup,
  DateTile,
  EmptyState,
  ErrorState,
  Icon,
  Loading,
  Pill,
  Row,
  Screen,
  SearchField,
  Section,
  Segments,
  Sheet,
} from '@/ui';
import { PersonPicker, usePerson } from '@b/family/PersonPicker';
import { RegisterVisitSheet } from '@b/prescriptions/RegisterVisitSheet';

import {
  activeCount,
  filterRecords,
  NO_FILTERS,
  type RecordFilters,
  type RecordItem,
  type RecordView,
  searchMedicines,
  searchTests,
  searchVisits,
} from './records';
import { recordsKey, useRecords } from './useRecords';

const VIEWS: { value: RecordView; label: string }[] = [
  { value: 'visit', label: '진료' },
  { value: 'test', label: '검사' },
  { value: 'medicine', label: '약' },
];
const STATUS_TEXT: Record<string, string> = {
  processing: '내용을 정리하고 있어요',
  failed: '정리하지 못했어요. 눌러서 다시 시도해 주세요.',
};
const ALL = 'all';

const placeOf = (record: RecordItem) =>
  [record.hospitalName, record.department].filter(Boolean).join(' · ') || '병원 이름 없음';

/** 요약이 없는 진료는 받은 약으로 알아보게 한다. */
const receivedText = ({ medications }: RecordItem) =>
  medications.length > 0
    ? `받은 약: ${medications.map((m) => m.name).join(', ')}`
    : '요약이 없어요';

function FilterSheet({
  records,
  filters,
  onChange,
  onClose,
}: {
  records: RecordItem[];
  filters: RecordFilters;
  onChange: (filters: RecordFilters) => void;
  onClose: () => void;
}) {
  const hospitals = new Map<string, string>();
  for (const r of records) if (r.hospitalId) hospitals.set(r.hospitalId, r.hospitalName ?? '');
  const departments = [...new Set(records.map((r) => r.department).filter(Boolean))];
  return (
    <Sheet
      title="조건 고르기"
      onClose={onClose}
      footer={
        <>
          <Button
            flex
            label="조건 지우기"
            variant="secondary"
            onPress={() => onChange({ ...NO_FILTERS, search: filters.search })}
          />
          <Button flex label="보기" onPress={onClose} />
        </>
      }
    >
      <ChoiceGroup
        label="병원"
        options={[
          { value: ALL, label: '모든 병원' },
          ...[...hospitals].map(([value, label]) => ({ value, label })),
        ]}
        value={filters.hospitalId ?? ALL}
        onChange={(id) => onChange({ ...filters, hospitalId: id === ALL ? null : id })}
      />
      <ChoiceGroup
        label="진료과"
        options={[
          { value: ALL, label: '모든 과' },
          ...departments.map((name) => ({ value: name, label: name })),
        ]}
        value={filters.department ?? ALL}
        onChange={(name) => onChange({ ...filters, department: name === ALL ? null : name })}
      />
      <ChoiceGroup
        label="기간"
        options={PERIODS}
        value={filters.period}
        onChange={(period) => onChange({ ...filters, period })}
      />
    </Sheet>
  );
}

/** 진료 기록. patientId가 없으면 내 기록, 있으면 그 사람의 기록을 보인다. */
export function RecordsScreen({ patientId }: { patientId?: string }) {
  const router = useRouter();
  const person = usePerson('summary', patientId);
  const target = person.id;
  useRefreshOnFocus([...recordsKey, target]);
  const { data, error, refetch } = useRecords(target);
  const [view, setView] = useState<RecordView>('visit');
  const [filters, setFilters] = useState<RecordFilters>(NO_FILTERS);
  const [choosing, setChoosing] = useState(false);
  const [registering, setRegistering] = useState(false);
  const { isOther } = person;

  const open = (record: RecordItem) =>
    router.push({ pathname: '/records/[visitId]', params: { visitId: record.visitId } });
  const count = activeCount(filters);

  const list = (): ReactNode[] => {
    const records = filterRecords(data?.records ?? [], filters);
    if (view === 'visit') {
      return searchVisits(records, filters.search).map((record) => {
        const summary = STATUS_TEXT[record.status] ?? record.sentences[0] ?? receivedText(record);
        return (
          <Row
            key={record.visitId}
            left={<DateTile date={new Date(record.date)} />}
            title={placeOf(record)}
            accessibilityLabel={[
              formatDate(record.date),
              placeOf(record),
              summary,
              record.hasRecording ? '녹음 있음' : '',
            ]
              .filter(Boolean)
              .join(', ')}
            accessibilityHint="누르면 진료 요약을 열어요"
            onPress={() => open(record)}
          >
            <AppText>{summary}</AppText>
            {record.hasRecording ? (
              <View style={styles.recording}>
                <Icon name="mic" size={18} />
                <AppText variant="caption" bold>
                  녹음 있음
                </AppText>
              </View>
            ) : null}
          </Row>
        );
      });
    }
    if (view === 'test') {
      return searchTests(records, filters.search).map(({ record, test }, i) => (
        <Row
          key={`${record.visitId}${i}`}
          left={<ArtTile name="clipboard" tint="orange" />}
          title={test}
          caption={`${formatDate(record.date)} · ${placeOf(record)}`}
          onPress={() => open(record)}
        />
      ));
    }
    return searchMedicines(records, filters.search).map(({ record, medicine }, i) => (
      <Row
        key={`${record.visitId}${i}`}
        left={<ArtTile name="pill" tint="sun" />}
        title={medicine.name}
        badge={medicine.confirmed ? undefined : '확인 안 됨'}
        caption={[
          [medicine.dosage, medicine.instruction].filter(Boolean).join(', '),
          `${formatDate(record.date)} · ${placeOf(record)}`,
        ]
          .filter(Boolean)
          .join('\n')}
        onPress={() => open(record)}
      />
    ));
  };

  const items = list();
  return (
    <Screen
      header={
        isOther && data ? (
          <AppText variant="heading">{data.name || '가족'}님의 기록</AppText>
        ) : undefined
      }
    >
      {choosing && data ? (
        <FilterSheet
          records={data.records}
          filters={filters}
          onChange={setFilters}
          onClose={() => setChoosing(false)}
        />
      ) : null}
      {registering && target ? (
        <RegisterVisitSheet patientId={target} onClose={() => setRegistering(false)} />
      ) : null}
      <PersonPicker
        label="누구의 기록인가요?"
        person={{
          ...person,
          pick: (id) => {
            // 다른 사람으로 바꾸면 검색 조건을 처음부터 다시 시작한다.
            setFilters(NO_FILTERS);
            person.pick(id);
          },
        }}
      />
      <View style={styles.line}>
        <SearchField
          label="병원, 증상, 약 이름"
          value={filters.search}
          onChangeText={(search) => setFilters({ ...filters, search })}
        />
        <Pill
          icon="filter"
          label={count > 0 ? `조건 ${count}` : '조건'}
          variant={count > 0 ? 'neutral' : 'outline'}
          accessibilityLabel={count > 0 ? `조건 고르기, ${count}개 켜짐` : '조건 고르기'}
          onPress={() => setChoosing(true)}
        />
      </View>
      <Segments label="기록 종류" options={VIEWS} value={view} onChange={setView} />

      {!data && error ? (
        <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />
      ) : !data ? (
        <Loading />
      ) : items.length > 0 ? (
        <Section
          flush
          title={`${VIEWS.find((v) => v.value === view)?.label} 기록`}
          count={items.length}
        >
          {items}
        </Section>
      ) : (
        <Section>
          <EmptyState
            title={filters.search || count > 0 ? '찾는 기록이 없어요' : '아직 기록이 없어요'}
            message={
              filters.search || count > 0
                ? '다른 말로 찾거나 조건을 지워 보세요.'
                : isOther
                  ? '볼 수 있는 기록이 없어요.'
                  : '진료를 받으면 여기에 쌓여요.'
            }
          />
          {filters.search || count > 0 ? (
            <Button
              variant="secondary"
              label="모두 지우기"
              onPress={() => setFilters(NO_FILTERS)}
            />
          ) : null}
        </Section>
      )}
      {data ? (
        <Button
          label="진료 등록"
          icon="plus"
          variant="secondary"
          onPress={() => setRegistering(true)}
        />
      ) : null}
      {data && data.records.length > 0 ? (
        <Section flush>
          <Row
            left={<ArtTile name="pill" tint="sun" />}
            title="처방 내역과 함께 먹는 약 확인"
            caption="진료를 골라 받은 약을 비교해요"
            onPress={() =>
              router.push({
                pathname: '/prescriptions',
                params: isOther ? { patientId: target! } : {},
              } as unknown as Href)
            }
          />
          <Row
            left={<ArtTile name="question" tint="orange" />}
            title="기록에 물어보기"
            caption="AI가 지난 진료에서 찾아 드려요"
            onPress={() =>
              router.push({
                pathname: '/ask',
                params: isOther ? { patientId: target! } : {},
              } as Href)
            }
          />
        </Section>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  recording: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
});
