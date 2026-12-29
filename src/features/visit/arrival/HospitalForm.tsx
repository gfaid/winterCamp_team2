import * as Location from 'expo-location';
import { useState } from 'react';

import { AppText, Block, Button, Field, Notice, Section, SwitchRow } from '@/ui';

import { type DraftErrors, type HospitalDraft, type NewHospital, parseDraft } from './form';
import { RadiusStepper } from './RadiusStepper';
import { DEFAULT_RADIUS_M } from './regions';

type Props = {
  saving: boolean;
  onSubmit: (hospital: NewHospital) => void;
  onCancel: () => void;
};

/** 화면의 주요 버튼('병원 저장')을 이 폼이 가진다. */
export function HospitalForm({ saving, onSubmit, onCancel }: Props) {
  const [draft, setDraft] = useState<HospitalDraft>({ name: '', address: '', lat: '', lng: '' });
  const [radiusM, setRadiusM] = useState(DEFAULT_RADIUS_M);
  const [alertEnabled, setAlertEnabled] = useState(true);
  const [errors, setErrors] = useState<DraftErrors>({});
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  const set = (key: keyof HospitalDraft) => (value: string) =>
    setDraft((current) => ({ ...current, [key]: value }));

  const fillCurrentLocation = async () => {
    setLocating(true);
    setLocationError(null);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        setLocationError('위치를 허용하지 않으셨어요. 위도와 경도를 직접 적어 주세요.');
        return;
      }
      const { coords } = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      setDraft((current) => ({
        ...current,
        lat: coords.latitude.toFixed(6),
        lng: coords.longitude.toFixed(6),
      }));
    } catch {
      setLocationError('지금 위치를 찾지 못했어요. 다시 누르거나 직접 적어 주세요.');
    } finally {
      setLocating(false);
    }
  };

  const submit = () => {
    const parsed = parseDraft(draft);
    if ('errors' in parsed) {
      setErrors(parsed.errors);
      return;
    }
    setErrors({});
    onSubmit({ ...parsed.value, radiusM, alertEnabled });
  };

  return (
    <>
      <Section title="새 병원">
        <Field
          label="병원 이름"
          value={draft.name}
          onChangeText={set('name')}
          error={errors.name}
        />
        <Field
          label="주소 (안 적어도 돼요)"
          value={draft.address}
          onChangeText={set('address')}
          error={errors.address}
        />
        <AppText>병원에 계시다면 현재 위치를 병원 위치로 저장할 수 있어요.</AppText>
        <Button
          label="현재 위치 사용"
          variant="secondary"
          loading={locating}
          onPress={() => void fillCurrentLocation()}
        />
        {locationError ? <Notice message={locationError} /> : null}
        <Field
          label="위도"
          value={draft.lat}
          onChangeText={set('lat')}
          keyboardType="numbers-and-punctuation"
          error={errors.lat}
        />
        <Field
          label="경도"
          value={draft.lng}
          onChangeText={set('lng')}
          keyboardType="numbers-and-punctuation"
          error={errors.lng}
        />
      </Section>
      <Section flush>
        <SwitchRow
          label="도착 알림"
          caption="병원에 도착하면 알려 드려요"
          value={alertEnabled}
          onChange={setAlertEnabled}
        />
        <Block>
          <RadiusStepper value={radiusM} onChange={setRadiusM} />
        </Block>
      </Section>
      <Section>
        <Button label="병원 저장" loading={saving} onPress={submit} />
        <Button label="취소" variant="secondary" disabled={saving} onPress={onCancel} />
      </Section>
    </>
  );
}
