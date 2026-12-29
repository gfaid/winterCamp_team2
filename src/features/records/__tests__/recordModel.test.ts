import { audioBlockedReason, type AudioInfo } from '../model/audioAvailability';
import { isValidDate } from '../model/format';
import { looksUrgent } from '../model/urgent';

const ok: AudioInfo = {
  consent: 'granted',
  audioPath: 'p/v.m4a',
  audioExpiresAt: '2030-01-01T00:00:00Z',
  canListen: true,
};

test('녹음을 못 듣는 이유를 알려 준다', () => {
  expect(audioBlockedReason(ok, 0)).toBeNull();
  expect(audioBlockedReason({ ...ok, canListen: false }, 0)).toContain('권한');
  expect(audioBlockedReason({ ...ok, consent: 'declined' }, 0)).toContain('녹음하지 않은');
  expect(audioBlockedReason({ ...ok, audioExpiresAt: '2020-01-01T00:00:00Z' }, 0)).toContain(
    '30일',
  );
  expect(audioBlockedReason({ ...ok, audioPath: null }, 0)).toContain('저장된 녹음');
  expect(audioBlockedReason(ok, null)).toContain('구간');
});

test('급한 증상을 알아챈다', () => {
  expect(looksUrgent('갑자기 숨쉬기가 힘들어요')).toBe(true);
  expect(looksUrgent('가슴이 조이듯 아파요')).toBe(true);
  expect(looksUrgent('입술이 부었어요')).toBe(true);
  expect(looksUrgent('혈당은 언제 다시 검사하나요?')).toBe(false);
});

test('없는 날짜는 받지 않는다', () => {
  expect(isValidDate('2026-06-20')).toBe(true);
  expect(isValidDate('2026-02-30')).toBe(false);
  expect(isValidDate('6월 20일')).toBe(false);
});
