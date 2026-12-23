# REVIEW INSIGHT AI

제조사·브랜드·판매기업용 제품 리뷰 분석 플랫폼. 리뷰를 올리면 감성, 불만 요인, 키워드, 경쟁사 차이를 분석하고 개선 우선순위와 신제품 방향을 근거 리뷰와 함께 제안합니다.

## 실행 (Docker)

1. [Docker Desktop](https://www.docker.com/products/docker-desktop/)을 설치합니다.
2. `.env.example`을 `.env`로 복사하고 `DB_PASSWORD`, `SECRET_KEY`를 채웁니다.
3. 이 폴더에서 `docker compose up --build`를 실행합니다.
4. http://localhost:8000 에서 "기업 회원가입"을 누릅니다. 가입한 사람이 그 기업의 관리자가 됩니다.

인터넷에 공개하려면 앞단에 HTTPS 프록시를 두고 `COOKIE_SECURE=true`로 바꾸세요.

## 구조

| 위치 | 역할 |
|---|---|
| `shared/lexicon.json` | 분석 사전. 불만·만족 표현, 고객 요청, 개선 방향. 웹과 서버가 함께 사용 |
| `frontend/src/engine.js` | 한국어 감성·특성·키워드 분석(웹) |
| `frontend/src/metrics.js` | KPI, 추이, 불만 순위, 경쟁사 비교, 유사 불만 묶기 |
| `frontend/src/ai.js` | 개선·신제품 제안(규칙 초안 + LLM), 근거 연결 |
| `frontend/src/report.js` | 보고서 내용, PDF, Excel |
| `frontend/src/store.js` | 저장소 어댑터: 샘플 / 게시 버전 / 서버 |
| `backend/app/auth.py` | 회원가입, 로그인, 팀 계정, 권한 |
| `backend/app/ingest.py` | 파일 검증, Pandas 정리, 비식별, 중복 제거, 저장 |
| `backend/app/nlp.py` | 한국어 분석 엔진(서버) |
| `backend/app/connectors/` | 외부 쇼핑몰 연동 자리(아직 미구현) |
| `backend/app/main.py` | API |

기술: React, Tailwind CSS, Recharts, FastAPI, PostgreSQL, Pandas, LLM API.

## 분석 방식

- 리뷰를 문장으로 나누고 사전으로 표현을 찾습니다. "자극이 없어요", "촉촉하지 않아요" 같은 부정 표현을 뒤집어 읽습니다.
- 만족도 = 내용 60% + 별점 40%를 0~100점으로 환산한 값입니다.
- 영향도 = 언급 비중과 별점 하락 폭. 신뢰 수준 = 근거 리뷰 수와 전체 표본 수.
- 경쟁사 우수·부족은 두 비율 z 검정(95%)을 통과한 항목만 표시합니다. 항목이 10개라 우연히 걸리는 경우도 있으니 원문을 함께 확인하세요.
- LLM은 문장을 작성할 뿐, 빈도·영향도·신뢰 수준은 코드가 실제 리뷰로 계산합니다.
- 규칙 엔진은 반어, 비꼼, 사전에 없는 표현을 놓칠 수 있습니다. 정확도를 사람이 라벨링한 데이터로 검증하지 않았습니다. 업무에 쓰기 전에 실제 리뷰 100~200건으로 확인하고 사전을 보강하세요.

## 수집 API

연동·계정 설정에서 키를 발급한 뒤:

```bash
curl -X POST https://주소/api/ingest/reviews \
  -H "Authorization: Bearer ria_..." -H "Content-Type: application/json" \
  -d '{"source":"사내 ERP","reviews":[{"product":"수분 크림","date":"2026-12-01 21:10","rating":5,"content":"촉촉해요","author":"user1","channel":"자사몰"}]}'
```

쇼핑몰 연동을 추가하려면 `ReviewConnector`를 상속해 `fetch()`를 구현하고 정기 실행 작업을 붙입니다. 공식 API나 제휴 데이터만 사용하세요.

## 개발과 테스트

```bash
cd frontend && npm install && npm run build
cd ../backend && pip install -r requirements.txt -r requirements-dev.txt
createdb ria_test   # 기본 접속 정보: ria / ria @ localhost
python -m pytest
```

테스트는 `ria_test`의 테이블을 지우고 다시 만듭니다. 운영 DB 주소로 실행하지 마세요.

## 공개 운영 전에 더 필요한 것

- 이메일 인증, 비밀번호 재설정, 2단계 인증
- DB 백업과 마이그레이션 도구(Alembic), 접속 기록
- 서버를 여러 대로 늘릴 때 Redis 기반 호출 제한
- 리뷰가 수만 건을 넘으면 집계를 서버 SQL로 이전(지금은 화면에서 계산)
- 개인정보 처리방침과 이름·주소까지 찾는 비식별 검토
