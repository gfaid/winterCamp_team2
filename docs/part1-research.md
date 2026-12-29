# 파트1 사전 조사 (2026-12-29)

패키지 소스와 공식 문서를 읽은 결과다. **실제 기기에서 측정한 값은 없다.** 1단계 위험 검증에서 확인해야 한다.

## 녹음: `expo-audio` 58.0.12

- `AudioModule.AudioStream`(훅은 `useAudioStream`)이 PCM 조각을 이벤트로 준다. `startFileRecordingAsync()`로 **같은 음성을 WAV 파일로 동시에 저장**할 수 있다. `start()` 다음에 불러야 한다.
- Android에서 `AudioStream`은 녹음용 포그라운드 서비스에 **등록되지 않는다**(서비스는 `AudioRecorder`만 등록한다). 화면을 잠그면 마이크가 끊길 수 있으므로 진료 중 화면을 켜 둔다(`expo-keep-awake` 설치됨).
- 전화 등으로 끊겼을 때 스트림을 자동으로 되살리는 코드가 없다. 조각이 멈춘 것을 앱이 감지해 다시 시작해야 한다.
- 저장 형식은 WAV/PCM뿐이다. 16kHz 모노 16비트는 분당 약 1.9MB라서 약 27분이면 50MB다. Supabase 업로드 한도를 확인한다.
- 바꿀 경우의 후보는 `@siteed/audio-studio` 4.0.1이다. Android 백그라운드 서비스, 중단 처리, m4a 저장을 지원한다. 개인 개발자가 관리한다.

## Soniox

- 모델: 실시간 `stt-rt-v6`, 비동기 `stt-async-v6`. v5는 2027-02-01에 제거된다.
- **인증 방식이 바뀐다.** 시작 메시지의 `api_key`는 2027-01-15부터 거절된다. WebSocket 하위 프로토콜로 보낸다: `new WebSocket(url, ['soniox-api-key', key])`.
- 주소: `wss://stt-rt.soniox.com/transcribe-websocket`. 시작 메시지에 `model`, `audio_format: "pcm_s16le"`, `sample_rate`, `num_channels`, `language_hints: ["ko"]`, `enable_speaker_diarization`, `enable_endpoint_detection`을 넣는다.
- 약 이름과 병명은 `context.terms`(문자열 배열)로 준다. 전체 context는 8,000토큰까지다.
- 발화가 끝나면 텍스트가 `<end>`인 확정 토큰이 온다. `max_endpoint_delay_ms`는 500~3000(기본 2000)이다. 문서에 따르면 발화 종료 감지는 화자 구분 정확도를 낮춘다.
- 끝낼 때는 **빈 텍스트 프레임**을 보내고 `finished: true`를 기다린다. 빈 바이너리 프레임은 종료가 아니다.
- 임시 키: `POST https://api.soniox.com/v1/auth/temporary-api-key`, `usage_type: "transcribe_websocket"`, `expires_in_seconds`(1~3600), `single_use`, `max_session_duration_seconds`. 응답은 `api_key`, `expires_at`이다.
- 비동기 전사: `POST /v1/transcriptions`(`audio_url` 또는 `file_id`) → 상태 조회 → `GET /v1/transcriptions/{id}/transcript`. 원래 API 키가 필요하므로 앱이 아닌 서버에서 불러야 하는데, 계약의 Edge Function 목록에는 이 함수가 없다. **추가할지 팀 합의가 필요하다.**

문서: <https://docs.soniox.com/api-reference/stt/websocket-api>, <https://docs.soniox.com/stt/rt/endpoint-detection>, <https://docs.soniox.com/stt/models>

## 주의할 점

- 화자 번호는 연결마다 새로 매겨질 수 있다. 재연결 뒤의 1번과 이전의 1번을 같은 사람으로 보지 않는다.
- 빈 구간을 나중에 채우면 `seq` 순서와 시간 순서가 어긋날 수 있다. 파트2는 대화를 `start_ms` 순으로 읽는 편이 안전하다.
