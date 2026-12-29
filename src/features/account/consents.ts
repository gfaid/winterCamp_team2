/** 문구를 바꾸면 버전도 올린다. 어떤 문구에 동의했는지 서버에 남는다. */
export const CONSENT_VERSION = '2026-12-29';

export const CONSENTS = {
  privacy: {
    label: '[필수] 개인정보 수집에 동의해요',
    detail: '이름과 이메일을 로그인과 가족 연결에 써요. 계정을 지우면 함께 지워요.',
  },
  healthRecord: {
    label: '[필수] 진료 기록 수집에 동의해요',
    detail:
      '진료 대화와 요약을 저장하고, 글로 옮기고 요약하기 위해 외부 AI 서비스에 보내요. 녹음은 진료마다 다시 여쭤보고 30일 뒤 지워요.',
  },
  healthProfile: {
    label: '[선택] 건강 정보 수집에 동의해요',
    detail:
      '앓는 병, 먹는 약, 알레르기를 저장해 진료 질문을 만들 때 참고해요. 동의하지 않아도 앱을 쓸 수 있어요.',
  },
} as const;
