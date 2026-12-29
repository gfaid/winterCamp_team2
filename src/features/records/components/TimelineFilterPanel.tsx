// 검색, 병원, 기간 고르기
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ChoiceGroup, Pill, SearchField, Section } from '@/ui';

import { PERIODS, type TimelineFilters } from '../model/filters';

const ALL = 'all';

type Props = {
  filters: TimelineFilters;
  hospitals: { id: string; name: string }[];
  onChange: (next: TimelineFilters) => void;
};

export function TimelineFilterPanel({ filters, hospitals, onChange }: Props) {
  const [text, setText] = useState(filters.search);
  const [open, setOpen] = useState(false);
  const search = () => onChange({ ...filters, search: text });

  return (
    <Section>
      <View style={styles.row}>
        <SearchField
          label="기록에서 찾기"
          placeholder="예: 혈압"
          value={text}
          onChangeText={setText}
          onSubmitEditing={search}
        />
        <Pill variant="neutral" label="찾기" onPress={search} />
        <Pill
          icon="filter"
          label={open ? '접기' : '필터'}
          accessibilityLabel={open ? '병원·기간 고르기 접기' : '병원·기간 고르기'}
          expanded={open}
          onPress={() => setOpen(!open)}
        />
      </View>
      {open ? (
        <>
          <ChoiceGroup
            label="병원"
            options={[
              { value: ALL, label: '모든 병원' },
              ...hospitals.map((hospital) => ({ value: hospital.id, label: hospital.name })),
            ]}
            value={filters.hospitalId ?? ALL}
            onChange={(id) => onChange({ ...filters, hospitalId: id === ALL ? null : id })}
          />
          <ChoiceGroup
            label="기간"
            options={PERIODS}
            value={filters.period}
            onChange={(period) => onChange({ ...filters, period })}
          />
        </>
      ) : null}
    </Section>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: 8 } });
