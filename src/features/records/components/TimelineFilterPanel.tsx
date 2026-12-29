// 검색, 병원, 기간 고르기
import { useState } from 'react';

import { AppText, Button, Card, Field } from '@/ui';

import { PERIODS, type TimelineFilters } from '../model/filters';
import { Choice } from './Choice';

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
    <>
      <Field
        label="기록에서 찾기"
        placeholder="예: 혈압"
        value={text}
        onChangeText={setText}
        onSubmitEditing={search}
        returnKeyType="search"
      />
      <Button label="찾기" onPress={search} />
      <Button
        variant="secondary"
        label={open ? '고르기 접기' : '병원·기간 고르기'}
        onPress={() => setOpen(!open)}
      />
      {open ? (
        <Card>
          <AppText bold>병원</AppText>
          <Choice
            label="모든 병원"
            selected={filters.hospitalId === null}
            onPress={() => onChange({ ...filters, hospitalId: null })}
          />
          {hospitals.map((hospital) => (
            <Choice
              key={hospital.id}
              label={hospital.name}
              selected={filters.hospitalId === hospital.id}
              onPress={() => onChange({ ...filters, hospitalId: hospital.id })}
            />
          ))}
          <AppText bold>기간</AppText>
          {PERIODS.map((period) => (
            <Choice
              key={period.value}
              label={period.label}
              selected={filters.period === period.value}
              onPress={() => onChange({ ...filters, period: period.value })}
            />
          ))}
        </Card>
      ) : null}
    </>
  );
}
