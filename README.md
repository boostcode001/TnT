# TnT (Thumb'n Title)

## 1. 프로젝트 소개

유튜브 영상을 올리면 AI가 **썸네일 후보 3장**과 **썸네일마다 어울리는 제목 5개**를 추천하는 웹 서비스입니다.
영상의 음성과 장면을 함께 분석하고, 왜 그 장면을 골랐는지 점수(내용·시각·글자)로 보여 줍니다.
분석은 시간이 걸리므로 버튼을 누르면 작업 번호를 바로 돌려주고, 실제 처리는 뒤에서 진행합니다.

| 항목 | 내용 |
|---|---|
| 입력 | MP4 영상 (비회원 500MB까지, 전체 업로드 한도 2GB) |
| 결과 | 썸네일 3장, 추천 점수(100점 만점), 썸네일별 제목 최대 5개 |
| 회원 기능 | 프로젝트 저장·이름 변경·즐겨찾기·삭제, 제목 확인, 썸네일 저장·복사, 완료 알림 |
| 비회원 기능 | 분석과 썸네일·점수 확인 (로그인하면 결과가 계정에 자동 연결) |

### 사용 기술

| 영역 | 기술 |
|---|---|
| 화면 | React 19, Vite 8, React Router 7, Zustand 5, Tailwind CSS 4, Axios |
| 서버 | FastAPI (Python 3.11), JWT(HS256), bcrypt |
| 비동기 처리 | Celery, Redis 7 |
| 저장 | MongoDB (FastAPI는 Motor, Worker는 PyMongo) |
| AI | Whisper medium, CLIP, EasyOCR, OpenCV, OpenAI `gpt-4o-mini` |
| 실행 환경 | Docker Compose, Nginx, NVIDIA GPU (CUDA 12.1) |

## 2. 실행 방법

### 2-1. 준비물
- Docker와 Docker Compose, Git (개발 환경: WSL2 Ubuntu 22.04)
- NVIDIA GPU와 NVIDIA Container Toolkit (`celery-worker`가 GPU 1개를 예약)
- OpenAI API 키
- AI 모델은 첫 분석 때 자동으로 내려받습니다. 개발 기록 기준 약 3.6GB, 5~10분이 걸립니다.

### 2-2. 환경변수
프로젝트 루트에 `.env` 파일을 만들고 값을 채웁니다. 이 파일은 Git에 올리지 않습니다.

| 이름 | 용도 | 필수 |
|---|---|---|
| `SECRET_KEY` | JWT 서명 키 | 필수 |
| `OPENAI_API_KEY` | 제목 생성 | 필수 |
| `MONGO_URI` | MongoDB 주소 | 기본값 있음 |
| `DB_NAME` | DB 이름 | 기본값 `tnt_capstone` |
| `REDIS_URL` | Redis 주소 | 기본값 있음 |
| `ACCESS_TOKEN_EXPIRE_HOURS` | 로그인 유지 시간 | 기본값 24 |

### 2-3. 실행
```bash
git clone https://github.com/boostcode001/TnT.git
cd TnT
docker compose up -d --build
docker compose ps    # frontend-builder는 빌드 후 종료되는 것이 정상
```

브라우저에서 http://localhost 로 접속합니다. 화면에서 바로 회원가입할 수 있습니다.

- 로그: `docker compose logs fastapi-app --tail 50`, `docker compose logs celery-worker --tail 50`
- 멈춤·재시작: `docker compose stop`, `docker compose restart`
- `docker compose down`을 쓰면 컨테이너 안의 AI 모델 캐시가 사라져 다시 내려받습니다.
- MongoDB 데이터는 `db/data/`에 있으므로 이 폴더를 지우지 않습니다.

## 3. 전체 아키텍처

![전체 아키텍처](docs/images/arch_system.png)

| # | 위치 | 하는 일 |
|---|---|---|
| ① | 브라우저 → Nginx | 영상과 프로젝트 번호를 FormData로 전송 |
| ② | Nginx → FastAPI | `/api/` 요청을 받는 대로 전달 |
| ③ | FastAPI → MongoDB · 공유 볼륨 · Redis | 작업을 `pending`으로 저장, 영상 저장, 큐 등록 후 `job_id` 응답 |
| ④ | Redis → Celery Worker | 작업을 꺼내 `processing`으로 변경 |
| ⑤ | Worker 안 · ML 엔진 | 음성·장면을 분석해 썸네일 후보 3장 선정 |
| ⑥ | Worker → OpenAI | 썸네일별 제목 요청 |
| ⑦ | Worker → 공유 볼륨 | 썸네일 보정 후 저장 |
| ⑧ | Worker → MongoDB | 결과 저장, `done` 또는 `failed` |
| ⑨⑩ | 브라우저 ⇄ FastAPI ⇄ MongoDB | 2초마다 상태 확인 |
| ⑪⑫ | 브라우저 ⇄ FastAPI ⇄ MongoDB | 완료되면 결과 요청 |
| ⑬ | 브라우저 | 썸네일·점수·제목 표시 |

### Nginx 경로

| 경로 | 처리 |
|---|---|
| `/` | React 빌드 파일 제공, 없는 경로는 `index.html`로 연결 |
| `/api/` | FastAPI로 전달 (업로드 2GB, 대기 600초) |
| `/static/` | FastAPI로 전달해 썸네일 제공 |

## 4. 분석 시작 버튼 구현 흐름

![분석 시작 버튼 구현 흐름](docs/images/flow_button.png)

| 순서 | 파일 · 함수 | 주고받는 데이터 |
|---|---|---|
| 1 | `frontend/src/components/upload/VideoPreview.jsx` · `handleAnalyze()` | → `POST /api/v1/projects`, `POST /api/v1/analysis/start` |
| 3 | `backend/app/api/v1/analysis.py` · `start_analysis()` | DB `pending`, 큐 등록, ← `{job_id, status}` |
| 4 | `backend/app/workers/tasks.py` · `run_analysis_pipeline()` | ← `job_id`, `video_path`, DB `processing` |
| 5 | `backend/app/tnt_engine/pipeline.py` · `process_video()` | → `thumbnail_candidates[]`, `titles[]` |
| 6 | `backend/app/tnt_engine/utils/title_generator.py` · `generate_title_candidates()` | → OpenAI, ← 제목 후보 |
| 7 | `backend/app/tnt_engine/processing/thumbnail_enhancer.py` · `enhance_thumbnail_with_text()` | `{job_id}_thumbnail_candidate_{1~3}.jpg` |
| 8 | `backend/app/workers/tasks.py` · `_map_candidates_to_frame_scores()` | DB `done`, `result`, `completed_at` |
| 9~10 | `WorkContent.jsx` · `poll()` ⇄ `analysis.py` · `get_job()` | ← `{id, status, pipeline_step}` |
| 11~12 | `WorkContent.jsx` ⇄ `analysis.py` · `get_job_result()` | ← `{frame_scores[], top_thumbnail_url, completed_at, …}` |
| 13 | `frontend/src/components/RealResultViewV3.jsx` | 결과 화면 |

### 추천 점수

| 항목 | 만점 | 계산 |
|---|---|---|
| 내용 적합성 | 50 | CLIP 점수 ÷ 30 |
| 시각적 임팩트 | 40 | 밝기·대비로 계산한 중요도 ÷ 2 |
| 글자 정보 | 10 | 화면 글자 수 ÷ 50 |

각 비율은 1을 넘지 않게 자른 뒤 만점을 곱합니다.

## 5. 사용자 흐름

![사용자 흐름](docs/images/flow_user.png)

## 6. 버전별 진행사항

| 버전 | 시점 | 핵심 변경 |
|---|---|---|
| v1~v3 | 2026-03 | 로그인·프로젝트·분석 API와 화면 골격, Nginx 로컬 배포, 비밀번호 해싱 |
| v4~v5 | 2026-04 | ML 파이프라인 연결, GPU 사용, 응답 속도 개선 |
| v6~v8 | 2026-04 | AI 제목 생성과 저장, ML 파일 교체 대응 |
| v9~v12 | 2026-04-29 ~ 05-12 | 결과 화면 재설계, 미사용 코드 정리, 완료 시각 저장 |
| v13 | 2026-05-13 | ML 엔진을 `process_video()` 한 번 호출로 통합 |
| v14~v15 | 2026-05-19 ~ 05-20 | 점수 3요소 통일, 카드별 제목, 썸네일 보정 |
| 이후 | 2026-05-25 ~ 06-01 | 업로드 2GB, 폴링 15분, 프로젝트 카드 메뉴, 즐겨찾기 저장 |

변경 이유와 되돌린 결정은 [버전별 진행사항](docs/VERSION_HISTORY.md)에 정리했습니다.

## 7. 현재 한계

- **진행 단계 표시:** 화면은 3단계를 그리지만 서버는 중간 단계를 기록하지 않아 첫 단계에서 완료로 바로 넘어갑니다.
- **중요도 계산:** `videomae_model.py`는 실제 VideoMAE가 아니라 밝기·대비를 쓰는 시제품 코드입니다.
- **비슷한 썸네일:** 점수 순으로만 3장을 고르므로 가까운 장면이 함께 뽑힐 수 있습니다.
- **업로드 메모리:** FastAPI가 영상 전체를 메모리에 올린 뒤 저장합니다.
- **결과 조회 권한:** 비회원 조회를 허용하므로 작업 번호를 알면 로그인 없이 상태와 결과를 볼 수 있습니다.
- **재업로드 버튼:** 실패 화면의 버튼이 v12에서 없앤 `/upload`로 연결됩니다.
- **배포 전 필요:** HTTPS, MongoDB 인증, MongoDB·Redis 포트 외부 노출 차단이 필요합니다.

## 프로젝트 구조

```
TnT/
├── docker-compose.yml          # 서비스 6개
├── nginx/conf.d/default.conf   # /, /api/, /static/ 분기
├── frontend/
│   ├── Dockerfile              # Vite 빌드
│   └── src/
│       ├── api/                # Axios 설정, API 함수
│       ├── components/         # layout · upload · result-v2 · ui
│       ├── pages/              # Landing · Dashboard · Result · Settings · Help
│       ├── router/
│       └── store/              # auth · project · theme · preference
├── backend/
│   ├── Dockerfile              # FastAPI와 Worker가 함께 사용
│   ├── main.py
│   └── app/
│       ├── api/v1/             # auth · projects · analysis · generate_titles
│       ├── core/               # 설정 · DB · 인증
│       ├── models/             # 요청 · 응답 형식
│       ├── workers/            # Celery 설정 · 분석 작업
│       └── tnt_engine/         # ML 엔진 (pipeline · models · processing · utils)
└── docs/
    ├── VERSION_HISTORY.md
    └── images/
```
