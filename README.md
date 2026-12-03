<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/logo-readme-dark.png">
  <img src="docs/assets/logo-readme.png" alt="ProCV" width="300">
</picture>

### Nền tảng tuyển dụng thông minh với AI đối sánh CV–JD chạy local

Kết nối ứng viên và nhà tuyển dụng trên một nền tảng: tạo CV, tìm việc, đăng tin,
quản lý chiến dịch và xếp hạng hồ sơ bằng mô hình ngôn ngữ tự huấn luyện,
không gửi dữ liệu ứng viên ra ngoài.

[![Backend CI](https://github.com/VanhauDAU/ai-recruitment-platform/actions/workflows/backend-ci.yml/badge.svg?branch=main)](https://github.com/VanhauDAU/ai-recruitment-platform/actions/workflows/backend-ci.yml)
[![Frontend CI](https://github.com/VanhauDAU/ai-recruitment-platform/actions/workflows/frontend-ci.yml/badge.svg?branch=main)](https://github.com/VanhauDAU/ai-recruitment-platform/actions/workflows/frontend-ci.yml)
[![Security CI](https://github.com/VanhauDAU/ai-recruitment-platform/actions/workflows/security-ci.yml/badge.svg?branch=main)](https://github.com/VanhauDAU/ai-recruitment-platform/actions/workflows/security-ci.yml)
[![Docs CI](https://github.com/VanhauDAU/ai-recruitment-platform/actions/workflows/docs-ci.yml/badge.svg?branch=main)](https://github.com/VanhauDAU/ai-recruitment-platform/actions/workflows/docs-ci.yml)

![Python](https://img.shields.io/badge/Python-3.11-3776AB?logo=python&logoColor=white)
![Django](https://img.shields.io/badge/Django-5.2-092E20?logo=django&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16%20%2B%20pgvector-4169E1?logo=postgresql&logoColor=white)
![PyTorch](https://img.shields.io/badge/PyTorch-sentence--transformers-EE4C2C?logo=pytorch&logoColor=white)
![Docker](https://img.shields.io/badge/Docker%20Compose-ready-2496ED?logo=docker&logoColor=white)

**[procv.site](https://procv.site)**

[Giới thiệu](#giới-thiệu) · [Tính năng](#tính-năng) · [AI đối sánh](#ai-đối-sánh-cvjd) ·
[Kiến trúc](#kiến-trúc) · [Bắt đầu nhanh](#bắt-đầu-nhanh) ·
[Kiểm thử](#kiểm-thử-và-chất-lượng) · [Tài liệu](#tài-liệu)

</div>

---

## Giới thiệu

**ProCV** là đồ án tốt nghiệp ngành Công nghệ thông tin. Hệ thống gồm ba cổng
chạy trên cùng một backend:

| Cổng | Địa chỉ (production · dev) | Dành cho |
| --- | --- | --- |
| 🎯 **Ứng viên** | `procv.site` · `/` | Tìm việc, tạo và quản lý CV, ứng tuyển, xem độ phù hợp với tin |
| 🏢 **Nhà tuyển dụng** | `tuyendung.procv.site` · `/tuyendung` | Xác thực doanh nghiệp, chiến dịch, tin tuyển dụng, xử lý và xếp hạng hồ sơ |
| 🛡️ **Quản trị** | `quantri.procv.site` · `/quan-tri` | Duyệt xác thực, hậu kiểm nội dung, quản lý tài khoản, cấu hình, bảo mật |

Mỗi cổng là một tài khoản riêng: cùng một email có thể có tài khoản ứng viên và
tài khoản nhà tuyển dụng với mật khẩu và phiên đăng nhập tách biệt.

<details>
<summary><b>Sơ đồ use case tổng quát</b></summary>
<br>
<img src="docs/01-phan-tich/so-do-use-case.png" alt="Sơ đồ use case tổng quát của ProCV">
</details>

## Tính năng

### 🎯 Ứng viên

- **Tài khoản**: đăng ký bằng email (có xác minh) hoặc Google, Facebook, LinkedIn;
  khai báo nhu cầu việc làm; quản lý phiên đăng nhập theo thiết bị.
- **Tìm việc**: tìm kiếm tiếng Việt không dấu, lọc theo ngành nghề, địa điểm
  (34 tỉnh/thành, 3.321 xã/phường), mức lương, cấp bậc, hình thức; bản đồ
  **việc làm gần tôi**; lưu tin, ẩn tin, nhận gợi ý việc làm theo ngữ nghĩa.
- **CV**: trình soạn CV trực quan theo mẫu (tự lưu, phiên bản, xuất PDF), nhập CV
  sẵn có từ PDF/DOCX; tệp tải lên được cách ly và quét mã độc trước khi dùng.
- **Ứng tuyển**: nộp bằng CV tạo trên hệ thống hoặc CV tải lên, theo dõi trạng
  thái, rút hồ sơ, xem lịch phỏng vấn.
- **Xem độ phù hợp (AI)**: điểm tổng và từng tiêu chí, kỹ năng khớp/thiếu kèm
  câu trích nguyên văn từ CV, gợi ý cải thiện.
- **ProCV Connect**: nhắn tin trực tiếp với nhà tuyển dụng, thông báo thời gian
  thực.

### 🏢 Nhà tuyển dụng

- **Xác thực doanh nghiệp**: xác minh email và số điện thoại (OTP), giấy tờ doanh
  nghiệp, thỏa thuận xử lý dữ liệu (DPA); công ty nhiều thành viên.
- **Chiến dịch tuyển dụng**: một đợt tuyển nhiều vị trí, theo dõi nguồn ứng viên,
  chỉ số sức khỏe chiến dịch; tự đăng tin lên Facebook Page, Instagram, Threads,
  LinkedIn.
- **Tin tuyển dụng**: nội dung có cấu trúc (lương, địa điểm, quyền lợi, kỹ năng,
  ngoại ngữ), AI soạn bản nháp.
- **Xử lý hồ sơ**: bảng Kanban theo pipeline cho mọi tin, **xếp hạng hồ sơ bằng
  AI**, mời người đánh giá kèm phiếu chấm, lịch phỏng vấn, kho ứng viên tiềm năng.
- **Song ngữ**: toàn bộ cổng có tiếng Việt và tiếng Anh; email, thông báo theo
  ngôn ngữ người nhận.

### 🛡️ Quản trị

- Bảng điều khiển với hàng chờ xử lý, KPI so kỳ trước và xu hướng.
- Duyệt xác thực nhà tuyển dụng, hậu kiểm tin và trang công ty, xử lý báo cáo vi
  phạm, quản lý danh mục dữ liệu (kỹ năng, ngành nghề, phúc lợi…).
- Quản lý tài khoản (khóa, cấm, thu hồi phiên), nhật ký kiểm toán mọi thao tác.
- **Trung tâm bảo mật**: xác thực hai lớp (TOTP) cho quản trị viên, theo dõi phiên,
  phát hiện bất thường và cảnh báo thời gian thực.
- Quản lý mẫu CV, blog, trung tâm trợ giúp, thông báo đa cổng và cấu hình website
  không cần sửa code.

## AI đối sánh CV–JD

Lõi AI của đồ án đánh giá mức độ phù hợp giữa CV và tin tuyển dụng. Mọi mô hình
được **huấn luyện và chạy hoàn toàn local**, không gọi API bên ngoài với dữ liệu
ứng viên.

```mermaid
flowchart LR
    CV[CV builder<br/>hoặc PDF/DOCX] --> X[Trích xuất hồ sơ<br/>extract-v6]
    JD[Tin tuyển dụng] --> X
    X --> E[Bi-encoder<br/>e5-base-wise-v1]
    E --> V[(pgvector<br/>768 chiều)]
    X --> R[Cross-encoder<br/>req-ce-v1]
    V --> S[Chấm điểm<br/>hybrid-v3]
    R --> S
    S --> O[Điểm 0–100<br/>+ giải thích]
```

**Hai tầng mô hình**

| Tầng | Mô hình | Vai trò |
| --- | --- | --- |
| Bi-encoder | `e5-base-wise-v1`, fine-tune từ [`multilingual-e5-base`](https://huggingface.co/intfloat/multilingual-e5-base) | Mã hóa CV và tin thành vector, tìm và gợi ý việc làm theo ngữ nghĩa |
| Cross-encoder | `req-ce-v1`, fine-tune từ `mmarco-mMiniLMv2-L12` | Đánh giá từng câu yêu cầu của tin so với nội dung CV |

**Công thức chấm `hybrid-v3`**: kỹ năng 0,40 · kinh nghiệm 0,30 · học vấn 0,10 ·
cấp bậc 0,10 · ngoại ngữ 0,10. Tiêu chí thiếu dữ liệu bị loại và trọng số được
chuẩn hóa lại. Kỹ năng khớp luôn kèm câu bằng chứng trong CV, không suy diễn kỹ
năng không có.

**Kết quả trên tập test** (200 cặp CV–tin, 20 tin, chạy một lần):

| Phương án | Spearman | NDCG@5 |
| --- | ---: | ---: |
| BM25 | 0,292 | 0,685 |
| Luật thủ công `profile-rule-v2` | 0,518 | 0,835 |
| `multilingual-e5-base` gốc (cosine) | 0,529 | 0,706 |
| **`hybrid-v3` + `e5-base-wise-v1` + `req-ce-v1` (production)** | **0,704** | **0,886** |

AI được dùng ở ba nơi: **Xem độ phù hợp** cho ứng viên, **gợi ý việc làm** theo
ngữ nghĩa và **xếp hạng hồ sơ** cho nhà tuyển dụng. Dữ liệu, script huấn luyện và
báo cáo đánh giá nằm trong [`ml/`](ml/README.md); thuật toán chi tiết ở
[`thuat-toan-ai.md`](docs/07-algorithms/thuat-toan-ai.md).

## Kiến trúc

```mermaid
flowchart LR
    U([Trình duyệt]) --> FE[Frontend SPA<br/>React 19 · Vite 8]
    FE -->|REST · JWT| BE[Backend API<br/>Django 5.2 · DRF]
    FE -->|WebSocket| RT[Realtime<br/>Django Channels]
    BE --> DB[(PostgreSQL 16<br/>+ pgvector)]
    BE --> R[(Redis<br/>cache · broker)]
    RT --> R
    subgraph CEL [Celery]
        W[worker<br/>email · SMS · xuất CV · quét file]
        AW[ai-worker<br/>AI soạn nội dung]
        MW[ml-worker<br/>đối sánh CV–JD]
        B[beat<br/>tác vụ định kỳ]
    end
    R --> CEL
    CEL --> DB
    W --> AV[ClamAV]
    MW -.-> M[[ml/models]]
```

- **Backend** chia theo app nghiệp vụ trong `backend/apps/`, mỗi app theo bố cục
  `api → services/selectors → models → domain`, ranh giới được `import-linter`
  kiểm tra ([ADR-0022](docs/adr/adr-0022-backend-structure.md)).
- **Frontend** theo Feature-Sliced Design rút gọn
  `app → pages → widgets → features → entities → shared`, tách theo cổng, dùng
  design system riêng trên Base UI + Tailwind
  ([`frontend/ARCHITECTURE.md`](frontend/ARCHITECTURE.md),
  [design system](docs/08-frontend/design-system.md)).
- **Tác vụ nền** chạy trên Celery với outbox lưu trong DB: request web không chờ
  dịch vụ bên ngoài. Thông báo và tin nhắn đẩy qua WebSocket
  ([ADR-0028](docs/adr/adr-0028-realtime-notifications.md)).

## Công nghệ

| Lớp | Công nghệ |
| --- | --- |
| Frontend | React 19, Vite 8, React Router 8, TanStack Query 5, Base UI, Tailwind CSS 4, Tiptap, MapLibre GL, Paraglide (i18n) |
| Backend | Python 3.11, Django 5.2, Django REST Framework, SimpleJWT, drf-spectacular (OpenAPI), Django Channels, Celery 5 |
| Dữ liệu | PostgreSQL 16 + pgvector, Redis 7, lưu file local hoặc Cloudflare R2 |
| AI / ML | PyTorch, sentence-transformers, multilingual-e5-base, cross-encoder mMiniLMv2; pypdfium2, python-docx; Google Gen AI cho soạn nội dung |
| Bảo mật | Upload qua vùng cách ly + ClamAV, TOTP, reCAPTCHA v3; CI quét bằng pip-audit, Bandit, Semgrep, Trivy |
| Kiểm thử | pytest, Vitest, Playwright E2E |
| Chất lượng | Ruff, import-linter, oxlint, dependency-cruiser, pre-commit |
| Hạ tầng | Docker Compose, Nginx, GitHub Actions, Cloudflare |

## Cấu trúc thư mục

```text
ai-recruitment-platform/
├── backend/            Django API
│   ├── config/         settings, urls, Celery, ASGI
│   ├── common/         hạ tầng dùng chung, không biết nghiệp vụ
│   └── apps/           accounts, candidates, employers, campaigns, jobs,
│                       applications, cvs, cv_templates, matching, ai_core,
│                       uploads, privacy, security, sitecontent, knowledgebase,
│                       blog, dashboard, skills, locations, messaging, realtime
├── frontend/           React SPA
│   ├── src/            app · pages · widgets · features · entities · shared
│   ├── messages/       chuỗi giao diện vi/en
│   └── tests/e2e/      Playwright
├── ml/                 dữ liệu, huấn luyện và đánh giá mô hình đối sánh
├── docs/               phân tích, kiến trúc, ADR, API, hướng dẫn, triển khai
├── scripts/            cổng chất lượng (check_*), tiện ích máy dev
│   ├── ci/             tiện ích riêng của GitHub Actions
│   ├── deploy/         triển khai, sao lưu, khôi phục trên VPS
│   └── loadtest/       kịch bản k6
├── docker-compose.yml       môi trường dev
└── docker-compose.prod.yml  môi trường production
```

## Bắt đầu nhanh

**Yêu cầu:** Docker Desktop (hoặc Docker Engine + Compose v2). Cài không dùng Docker
xem [hướng dẫn cài đặt](docs/05-huong-dan/huong-dan-cai-dat.md).

```bash
git clone https://github.com/VanhauDAU/ai-recruitment-platform.git
cd ai-recruitment-platform
cp backend/.env.example backend/.env
docker compose up -d
```

Dựng dữ liệu nền (kỹ năng, địa điểm, ngành nghề, mẫu CV…); thêm `--demo` để có
tin tuyển dụng và bài viết mẫu:

```bash
./scripts/reset_local_db.sh --demo
```

Tạo tài khoản quản trị đầu tiên:

```bash
docker compose exec backend python manage.py createsuperuser
```

| Dịch vụ | Địa chỉ |
| --- | --- |
| Website | http://localhost:5173 |
| Cổng nhà tuyển dụng | http://localhost:5173/tuyendung |
| Cổng quản trị | http://localhost:5173/quan-tri |
| API | http://localhost:8000/api |
| Swagger UI · ReDoc | http://localhost:8000/api/docs/ · http://localhost:8000/api/redoc/ |
| PostgreSQL (từ máy host) | `localhost:5433` · DB `ai_career_coach` |

> [!NOTE]
> PostgreSQL trong Docker mở ở cổng **5433** để không trùng PostgreSQL cài sẵn trên
> máy. Lệnh `manage.py` nên chạy qua `docker compose exec backend`.

<details>
<summary><b>Tùy chọn: quét mã độc thật và đối sánh bằng mô hình thật</b></summary>

ClamAV cần khoảng 3–4 GB RAM nên nằm trong profile riêng:

```bash
docker compose --profile scanner up -d clamav
```

Mặc định `ml-worker` dùng encoder `hashing` (không cần mô hình, dùng cho test).
Để chạy mô hình thật: xuất mô hình bằng `ml/scripts/export_model.py`, đặt
`MATCHING_ENCODER_BACKEND=sentence_transformers` trong `backend/.env`, rồi:

```bash
docker compose up -d --build ml-worker
docker compose exec ml-worker python manage.py matching_backfill --inline
```

Chi tiết: [Docker Compose](docs/06-deployment/docker-compose.md) ·
[biến môi trường](docs/05-huong-dan/cau-hinh-env.md).

</details>

## Kiểm thử và chất lượng

Một lệnh chạy toàn bộ cổng kiểm tra giống CI:

```bash
./scripts/check_all.sh
```

| Phần | Lệnh chính | Cổng chặn |
| --- | --- | --- |
| Backend | `ruff check .` · `lint-imports` · `pytest --cov` | Lint, ranh giới layer, migration, schema OpenAPI, coverage ≥ 84% |
| Frontend | `npm run lint` · `npm run check:architecture` · `npm run test:coverage` | Lint + i18n, ranh giới layer, coverage, ngân sách bundle |
| E2E | `npm run test:e2e:smoke` | Smoke test desktop, tablet, mobile |
| Bảo mật | Security CI | Quét bí mật, pip-audit, Bandit, Semgrep, Trivy cho image, zizmor cho workflow |
| Tài liệu | `python scripts/check_markdown_links.py` | Không có link hỏng |

Cách viết test và ngân sách thời gian: [tiêu chuẩn kiểm thử](docs/05-huong-dan/tieu-chuan-kiem-thu.md).

## Quy trình phát triển

```text
feat/* · fix/* · docs/* · refactor/*  ──PR──▶  dev  ──PR──▶  main  ──▶  production
```

- Mỗi thay đổi một nhánh tạo từ `dev`, commit theo
  [Conventional Commits](https://www.conventionalcommits.org/), mở PR vào `dev`
  theo [mẫu PR](.github/pull_request_template.md).
- `main` là bản ổn định, chỉ cập nhật bằng PR từ `dev` khi CI xanh.
- Trước khi sửa code, đọc [`AGENTS.md`](AGENTS.md) và
  [quy trình pull request](docs/05-huong-dan/quy-trinh-pull-request.md).

## Tài liệu

| Chủ đề | Tài liệu |
| --- | --- |
| Mục lục toàn bộ tài liệu | [docs/README.md](docs/README.md) |
| Tổng quan hệ thống | [tong-quan-he-thong.md](docs/02-tong-quan/tong-quan-he-thong.md) |
| Phân tích yêu cầu | [phan-tich-yeu-cau.md](docs/01-phan-tich/phan-tich-yeu-cau.md) |
| Thiết kế cơ sở dữ liệu | [thiet-ke-database.md](docs/03-database/thiet-ke-database.md) |
| API | [tai-lieu-api.md](docs/04-api/tai-lieu-api.md) · [openapi.yaml](docs/04-api/openapi.yaml) |
| Thuật toán AI | [thuat-toan-ai.md](docs/07-algorithms/thuat-toan-ai.md) |
| Quyết định kiến trúc (ADR) | [docs/adr](docs/adr) |
| Kiến trúc frontend | [frontend/ARCHITECTURE.md](frontend/ARCHITECTURE.md) |
| Triển khai production | [huong-dan-deployment.md](docs/06-deployment/huong-dan-deployment.md) |
| Vận hành và cờ tính năng | [van-hanh-va-kill-switch.md](docs/06-deployment/van-hanh-va-kill-switch.md) |
| Tiến độ dự án | [TIEN-DO-DU-AN.md](docs/TIEN-DO-DU-AN.md) |
| Nhật ký thay đổi | [CHANGELOG.md](CHANGELOG.md) |

## Tác giả

Đồ án tốt nghiệp ngành Công nghệ thông tin, thực hiện bởi
[VanhauDAU](https://github.com/VanhauDAU).

Dự án phục vụ mục đích học tập và nghiên cứu, hiện chưa gắn giấy phép mã nguồn mở.
