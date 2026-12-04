# Vận hành, kill switch và lệnh kiểm tra

Tài liệu tham chiếu vận hành cho các cờ rollout, lệnh quản trị và tín hiệu
giám sát còn tồn tại trong code. Biến môi trường chung xem
[`cau-hinh-env.md`](../05-huong-dan/cau-hinh-env.md); dịch vụ Docker xem
[`docker-compose.md`](./docker-compose.md).

## Nguyên tắc chung

- Cờ backend đọc từ env lúc khởi động (`backend/config/settings/base.py`). Đổi
  cờ phải rolling restart process liên quan (web, `worker`, `ai-worker`).
- Biến `VITE_*` được nhúng lúc build; đổi phải build và deploy lại frontend.
- `production.py` gom lỗi cấu hình và raise `ImproperlyConfigured` một lần: cấu
  hình sai làm process không khởi động thay vì chạy ở trạng thái nửa vời.
- Rollback ưu tiên tắt cờ hoặc rollback code. Không reverse migration, không
  xóa audit/revision/evidence/transition và không dùng SQL để sửa trạng thái
  nghiệp vụ (job, campaign, account).
- Lệnh audit/preflight mặc định chỉ đọc. Lệnh có `--apply`/`--repair`/
  `--confirm` chỉ chạy sau khi người vận hành duyệt báo cáo dry-run và có backup.
- Trên máy dev, chạy `manage.py` qua `docker compose exec backend ...` để vào
  đúng PostgreSQL của stack. Trên VPS production **luôn** dùng
  `scripts/deploy/compose.sh` (nạp env + `docker-compose.prod.yml`); `docker compose`
  trần ở `/srv/procv` đọc file dev và không chạm stack production. Các lệnh dưới
  đây viết cho production.
- Các kiểm soát IDOR, tải file private/quarantine, quyết định xác thực cuối của
  admin và guard trạng thái tài khoản luôn fail-closed, không có kill switch.

Metric sản phẩm ghi qua `common.metrics.record_metric` vào logger
`product.metrics`, chỉ có tag enum/bucket; không chứa PII, raw input, token,
URL hay error message.

## Bảng tổng hợp cờ

| Cờ | Nơi | Mặc định | Giá trị an toàn khi sự cố |
| --- | --- | --- | --- |
| `DJANGO_ADMIN_ENABLED` | backend env | `DEBUG` | `False` (production bắt buộc) |
| `ANNOUNCEMENT_REMOTE_ENABLED_SURFACES` | backend env | rỗng | rỗng hoặc bỏ surface lỗi |
| `VITE_ANNOUNCEMENT_ROLLOUT_SURFACES` | frontend build | rỗng (= `none`) | `none` |
| `KNOWLEDGEBASE_PUBLIC_ENABLED` | backend env | `not IS_PRODUCTION` | `False` |
| `KNOWLEDGEBASE_SEARCH_INDEX_ENABLED` | backend env | `False` | `False` |
| `UPLOAD_QUARANTINE_ENABLED` | backend env | `False` | giữ `True` nếu đã bật; xem mục upload |
| `EMPLOYER_UPLOAD_SESSION_REQUIRED` | backend env | `False` | `False` |
| `CANDIDATE_UPLOAD_SESSION_REQUIRED` | backend env | `False` | `False` |
| `EMPLOYER_SMS_OTP_ENABLED` | backend env | `False` | `False` |
| `AI_RUNTIME_ENABLED` | backend env | `not IS_PRODUCTION` | `False` |
| `ai_job_generation_enabled` | Site Setting | `False` | `False` |
| `ai_enabled` | Site Setting | `True` | `False` (tắt import CV bằng AI) |
| `ai_job_match_enabled` | Site Setting | `True` (seed) | `False` (tắt xem độ phù hợp CV–tin) |
| `MATCHING_PRECOMPUTE_ENABLED` | backend env | `True` | `False` (không tính sẵn vector khi lưu CV/tin) |

## Quyền admin và tài khoản

### Lệnh quản trị (`backend/apps/accounts/management/commands`)

| Lệnh | Mục đích |
| --- | --- |
| `createsuperuser` | Tạo superuser đầu tiên (hoặc break-glass). Admin thường nên được superuser mời qua email. |
| `create_admin_user <email> [--actor-email]` | Tạo admin thường (`is_superuser=False`) từ CLI khi không gửi được lời mời. |
| `verify_admin_email <email> [--actor-email] [--no-input]` | Đánh dấu email admin vừa tạo là đã xác thực. Chỉ dùng khi người vận hành kiểm soát hộp thư; automation phải thêm `--no-input`. |
| `reconcile_account_status_holds [--apply]` | Đối soát hold của campaign/job với trạng thái tài khoản. `--apply` chỉ thêm `ban_review`/`legacy_lock` (fail-closed), không tự gỡ hold của tài khoản active. |
| `seed_admin_account_demo` | Một superuser và một admin thường demo; **không** chạy trên staging/production. |

Trình tự sau khi deploy code có migration `accounts`:

```bash
scripts/deploy/compose.sh exec backend python manage.py migrate
scripts/deploy/compose.sh exec backend python manage.py reconcile_account_status_holds
```

### Cấu hình

- `DJANGO_ADMIN_ENABLED`: production fail-fast nếu `True`; khi tắt, `/admin/`
  trả 404. Mọi quản trị đi qua cổng quản trị (`quantri.procv.site`, dev `/quan-tri`).
- `EMPLOYER_FRONTEND_URL`, `ADMIN_FRONTEND_URL`: khác host với `FRONTEND_URL` thì
  cổng đó chạy trên subdomain riêng; backend tự bỏ tiền tố `/tuyendung`, `/quan-tri`
  khỏi mọi link email/thông báo (`common/portal_paths.py`). Đường dẫn email mời và
  đặt lại mật khẩu suy ra từ đó, không còn biến riêng.
- Worker phải nghe queue `auth-email` (lời mời, reset, thông báo bảo mật,
  `account_status_notice`).

### Quy tắc vận hành còn hiệu lực

- Hai cấp quản trị ([ADR-0018](../adr/adr-0018-remove-admin-rbac.md)):
  admin thường làm nghiệp vụ; superuser quản lý tài khoản quản trị, lời mời,
  site settings, cấu hình AI, cấm tài khoản và gỡ policy hold. Duy trì tối
  thiểu hai superuser độc lập với mật khẩu mạnh, không dùng chung.
- Trang đăng nhập Admin không có "Quên mật khẩu" công khai; reset chỉ qua link
  do workflow quản trị phát hành.
- Khôi phục danh tính (đổi email, gửi reset mật khẩu) và đổi trạng
  thái tài khoản đều theo preview → confirm có lý do/evidence, nghiệp vụ chi tiết
  xem [`flow-audit-2026-07.md`](../archive/audit/flow-audit-2026-07.md) và
  [`thiet-ke-database.md`](../03-database/thiet-ke-database.md). Không bao giờ
  mở `BANNED → ACTIVE` trực tiếp: phải qua `INACTIVE`, gỡ hold, rồi mở lại.
- Break-glass khi mất toàn bộ superuser: người có quyền máy chủ chạy
  `createsuperuser` rồi `verify_admin_email <email> --no-input`; ghi ticket,
  kiểm tra audit `mark_email_verified`, bổ sung superuser dự phòng. Không sửa password hash trực tiếp.

### Rollback

- Rollback code, không reverse migration, không xóa invitation hoặc
  transition. `accounts.0034_remove_admin_rbac` xóa vĩnh viễn phòng ban/chức
  danh/membership: quay lại bản trước ADR-0018 phải khôi phục từ `pg_dump`.
- Trước khi chạy worker cũ không hiểu `account_status_notice`, drain hoặc
  cancel có kiểm soát các job outbox pending loại này.
- Sau rollback chạy `reconcile_account_status_holds` (chỉ đọc) và xác nhận mọi
  account có hold vẫn `is_active=false`.

### Giám sát

- 403 `admin_permission_denied`, 409 `admin_resource_changed`/stale impact,
  400 vi phạm state machine, 403 từ write guard sau khi khóa tài khoản.
- Outbox `AuthEmailJob` theo loại (`admin_invitation`, `email_changed_notice`,
  `account_status_notice`): tỷ lệ `failed`/`cancelled`.
- Số hold `temporary_lock`/`ban_review`/`legacy_lock` theo trạng thái tài khoản.
- Audit có actor, reason/evidence, số ảnh hưởng; không có token, URL reset,
  mật khẩu hay secret.

## Thông báo đa cổng (announcement)

Bốn surface: `admin_workspace`, `employer_marketing`, `employer_workspace`,
`candidate`. Hai lớp điều khiển độc lập:

- `ANNOUNCEMENT_REMOTE_ENABLED_SURFACES` (backend, CSV): kill switch runtime.
  Surface không có trong danh sách trả `remote_enabled=false`, `items=[]` và
  không query bảng announcement. Production fail-fast nếu chứa surface không
  hợp lệ; backend không nhận `all`/`none`.
- `VITE_ANNOUNCEMENT_ROLLOUT_SURFACES` (frontend build): compatibility gate.
  Nhận danh sách, `all` hoặc `none`/rỗng. Surface không bật hiển thị banner
  legacy; error boundary của strip cũng trả về banner legacy khi render lỗi.

Kill switch remote không tắt nhãn hệ thống do code sở hữu (xác thực email, DPA,
nhắc nhu cầu công việc). Nghiệp vụ và quản trị nội dung xem
[`quan-tri-thong-bao-da-cong.md`](../05-huong-dan/quan-tri-thong-bao-da-cong.md)
và [`dai-thong-bao-da-cong.md`](../08-frontend/dai-thong-bao-da-cong.md).

Mở surface theo thứ tự admin → employer
marketing → employer workspace → candidate, bật cả hai lớp cho từng surface.

Rollback:

1. Tắt một surface: bỏ khỏi `ANNOUNCEMENT_REMOTE_ENABLED_SURFACES`, rolling
   restart backend, gọi `GET /api/public/site/announcements/active/?surface=...` xác
   nhận `remote_enabled=false`. Không cần rebuild frontend, không archive dữ
   liệu.
2. Trả toàn bộ về banner legacy: tắt remote backend, build frontend với
   `VITE_ANNOUNCEMENT_ROLLOUT_SURFACES=none`.

Giám sát: `announcement_feed_latency_ms`, `announcement_runtime`
(`feed_error`, `render_error`, `contract_error`), `announcement_analytics`,
`announcement_event_batch_size`, `announcement_throttle`; HTTP feed 5xx/p95,
admin 403/409, event 429. Throttle của hai endpoint telemetry fail-open khi
cache lỗi và phát `announcement_throttle{event=fail_open,reason=cache_error}`;
dedupe analytics vẫn fail-closed nên aggregate không tăng khi Redis lỗi. Dừng
mở surface mới khi `render_error`/`contract_error` > 0, feed 5xx tăng, p95
vượt khoảng 500 ms kéo dài, hoặc có header overlap/mất nhãn hệ thống.

## CV Builder và import CV

Không có cờ rollout riêng. Điều kiện vận hành:

- Worker nghe queue `cv-export` (thumbnail, export PDF, import). Worker cần
  quyền ghi media, Chromium của Playwright (có sẵn trong image) và truy cập được
  trang in `CV_PRINT_URL` của frontend. Trang in chỉ tải tài nguyên cùng origin;
  nếu frontend không phản hồi, export và snapshot báo lỗi, không lộ nội dung CV.
- Beat chạy `dispatch-pending-cv-export-jobs`, `dispatch-pending-cv-import-jobs`
  (60 giây) và `purge-expired-cv-import-sources` (hằng ngày, theo
  `CV_IMPORT_SOURCE_RETENTION_DAYS`, mặc định 30).
- Import CV bằng AI tắt được qua Site Setting `ai_enabled=false` (job import trả
  `ai_disabled`). Khóa provider đọc từ env (`GEMINI_API_KEY`, …), không lưu DB.
  Chi tiết thuật toán xem [`thuat-toan-ai.md`](../07-algorithms/thuat-toan-ai.md).

Lệnh:

| Lệnh | Mục đích |
| --- | --- |
| `seed_cv_templates [--snapshots]` | Seed mẫu CV, phiên bản publish, taxonomy, màu (idempotent). `--snapshots` xếp hàng render thumbnail, cần worker có PDF engine. |
| `seed_cv_catalog` | Seed taxonomy, màu và nội dung mẫu theo vị trí (idempotent). |

Rollback: rollback web/frontend về release trước; không reverse migration. Nếu
render/provider lỗi, dừng worker import/snapshot; draft, version cũ và asset
public cũ không bị thay đổi vì pointer chỉ đổi khi asset mới ghi xong. Chính
sách CV hiện là hard-delete; row archive mềm từ dữ liệu cũ không tự purge.

Giám sát: `cv_preview_latency_ms`, `cv_preview_cache_hit`,
`cv_autosave_conflict`, `cv_import_duration_ms`, `cv_import_failure` (tag
`failure_code`; `scanned_pdf_ocr_unavailable` là giới hạn đã biết, không phải
lỗi hệ thống), `cv_snapshot_duration_ms`, `cv_snapshot_failure`, tuổi queue
`cv-export`.

## Nhà tuyển dụng: upload, SMS, DPA

### Cờ

- `UPLOAD_QUARANTINE_ENABLED`: mở upload session dùng chung (quarantine +
  ClamAV). Chỉ bật khi dịch vụ `clamav` (profile `scanner`) sẵn sàng và worker
  nghe `upload-scan`. Production kiểm tra cấu hình upload khi bật.
- `EMPLOYER_UPLOAD_SESSION_REQUIRED`, `CANDIDATE_UPLOAD_SESSION_REQUIRED`: bắt
  buộc upload qua session đã scan `clean`. Production fail-fast nếu bật mà
  quarantine tắt. Bật lần lượt từng domain, không bật cả hai cùng lúc.
- `EMPLOYER_SMS_OTP_ENABLED`: khi `True`, production bắt buộc
  `EMPLOYER_SMS_PROVIDER=http` (endpoint HTTPS, sender, template, token), khóa
  Fernet `EMPLOYER_SMS_PAYLOAD_ENCRYPTION_KEY` và
  `EMPLOYER_SMS_CHALLENGE_HMAC_KEY` ≥ 32 ký tự, hai khóa không trùng secret khác.
  Worker phải nghe `auth-sms`. Khi `False`, NTD gửi yêu cầu và admin duyệt qua Telegram
  nếu có `TELEGRAM_BOT_TOKEN` + chat duyệt (`EMPLOYER_PHONE_REVIEW_TELEGRAM_CHAT_ID`) và
  `TELEGRAM_WEBHOOK_SECRET`, sau đó chạy `manage.py set_telegram_webhook`. Chi tiết:
  [`nha-cung-cap-sms.md`](nha-cung-cap-sms.md).
- `EMPLOYER_EVENT_RETENTION_DAYS` (mặc định 730): audit chặn nếu < 730.

Ranh giới lưu trữ upload xem
[`ranh-gioi-luu-tru-upload.md`](ranh-gioi-luu-tru-upload.md);
DPA xem [`trien-khai-bang-chung-dpa.md`](trien-khai-bang-chung-dpa.md).

### Lệnh (`backend/apps/employers`, `backend/apps/uploads`)

| Lệnh | Mục đích |
| --- | --- |
| `check_upload_scanner_readiness [--json]` | Probe scanner, không lộ endpoint/version. |
| `check_employer_sms_readiness [--require-enabled]` | Kiểm cấu hình SMS, không gửi tin. |

### Rollback

- Tắt strict flag của domain vừa bật; giữ quarantine và ranh giới phân quyền.
- Scanner lỗi: dừng nhận upload mới, session giữ trạng thái có thể retry;
  không chuyển file sang `clean` thủ công.
- SMS lỗi: `EMPLOYER_SMS_OTP_ENABLED=False`; challenge mới fail-closed, không
  bật lại OTP email legacy.
- DPA: chỉ gỡ đúng hold DPA theo quy trình duyệt, không gỡ hold
  xác thực/tài khoản/kiểm duyệt.
- Sau rollback code chạy lại `check_upload_scanner_readiness` và
  `check_employer_sms_readiness`.

### Giám sát

`upload_scan_result`, `upload_scan_duration_ms`, `upload_session_state`,
`employer_sms_dispatch`, `employer_sms_recovery`, `employer_sms_retention`,
`employer_notification_event`, `employer_notification_retention`. Dừng khi
scanner readiness fail, tuổi queue `upload-scan`/`auth-sms` tăng liên tục, tỷ lệ
scan error/provider retry tăng đột biến, hoặc tin công khai vẫn hiện khi có hold.

## Trung tâm trợ giúp (knowledgebase)

- `KNOWLEDGEBASE_PUBLIC_ENABLED`: mở API `/api/public/knowledgebase/`, SEO shell
  `/tro-giup` và entry point frontend.
- `KNOWLEDGEBASE_SEARCH_INDEX_ENABLED`: cho phép `index, follow` và đưa
  `/sitemaps/knowledgebase.xml` vào sitemap index. Không vượt được public
  switch hay Site Setting `seo_robots_index`.

Frontend không có env flag riêng; nó đọc `knowledgebase_public_enabled` và
`knowledgebase_search_index_enabled` (đã AND với public switch) từ
`GET /api/public/site/settings/`. Đặc tả nghiệp vụ xem
[`dac-ta-trung-tam-tro-giup.md`](../01-phan-tich/dac-ta-trung-tam-tro-giup.md).

Gate trước khi bật:

```bash
python manage.py check_knowledgebase_readiness --json
```

Chỉ tiếp tục khi exit 0 và `ready=true` (đủ category active, không có bài quá
hạn review, link nội bộ lạ, metadata thiếu hay media/alt lỗi). Thứ tự bật:
public (index tắt) → smoke → index.

Rollback theo thứ tự giảm ảnh hưởng: tắt index trước (trở lại `noindex`, gỡ
sitemap), sau đó tắt public nếu cần (API và `/tro-giup` trả 404/`noindex`).
Admin workspace vẫn hoạt động, nội dung và revision không đổi; bật lại trả về
đúng dữ liệu cũ. Phải tắt index ngay khi lộ draft hoặc canonical sai.

Giám sát: `knowledgebase_public_request`, `knowledgebase_public_latency_ms`,
error status, search `result_bucket=zero`. Chưa có ngưỡng cứng; đặt alert theo
baseline production.

## Đối sánh CV–tin chạy local

Kiến trúc xem mục 7 của [`thuat-toan-ai.md`](../07-algorithms/thuat-toan-ai.md).
Không gọi dịch vụ ngoài; mô hình chạy trong service `ml-worker`.

- Tắt nhanh: Site Setting `ai_job_match_enabled = False` (API trả 403, không tạo
  phân tích mới). Dừng hẳn tính toán: `scripts/deploy/compose.sh stop ml-worker`; yêu cầu
  đang chờ quá 10 phút tự chuyển `failed` (`analysis_timeout`).
- Beat chạy `recover_stale_analyses` mỗi 60 giây: gửi lại phân tích chờ quá 30
  giây, đưa phân tích đang xử lý quá 60 giây (worker chết) về hàng chờ.
- Đổi mô hình: xem "Bật mô hình đã huấn luyện" bên dưới. Quay lui: đặt lại các biến về
  bản cũ (vector và kết quả cũ vẫn còn, vì cả hai lưu theo phiên bản mô hình).
- `MATCHING_ENCODER_BACKEND=hashing` chỉ để thử luồng khi chưa có mô hình; điểm
  không có ý nghĩa.

### Bật mô hình đã huấn luyện (`e5-base-wise-v1` + `req-ce-v1`)

Production dùng cấu hình mới từ 27/11/2026 (`docker-compose.prod.yml`). Mặc định của mã
(local chưa đặt biến, CI) vẫn là mô hình gốc `e5-base-zs-v1`, không cross-encoder. Số đo của
cấu hình mới ở mục 7 của [`thuat-toan-ai.md`](../07-algorithms/thuat-toan-ai.md).

| Biến | Mặc định của mã | Cấu hình mới (production) |
| --- | --- | --- |
| `MATCHING_MODEL_PATH` | `/models/multilingual-e5-base/zs-v1` | `/models/multilingual-e5-base/wise-v1` |
| `MATCHING_MODEL_VERSION` | `e5-base-zs-v1` | `e5-base-wise-v1` |
| `MATCHING_RERANKER_BACKEND` | `none` | `cross_encoder` |
| `MATCHING_RERANKER_PATH` | `/models/mmarco-mMiniLMv2-L12/req-ce-v1` | giữ |
| `MATCHING_RERANKER_VERSION` | `req-ce-v1` | giữ |

Đường dẫn và phiên bản phải đổi **cùng lúc**: `manage.py check` báo lỗi khi phiên bản chưa có
mốc quy đổi, và `ml-worker` dừng lúc nạp nếu `model_card.json` trong thư mục mô hình ghi phiên
bản khác. Hai biến mô hình phải giống nhau ở mọi service backend (web đọc vector theo
`MATCHING_MODEL_VERSION`); ở production chúng nằm trong khối `x-prod-env` của
`docker-compose.prod.yml`, compose ghi đè giá trị trong `.env`.

Local: sửa năm biến trong `backend/.env`, rồi

```bash
docker compose up -d --force-recreate backend ml-worker
docker compose exec ml-worker python manage.py matching_backfill --inline
```

Production (thứ tự đã dùng khi bật 27/11; lặp lại khi đổi sang mô hình khác, để không có lúc
nào web thiếu vector):

1. Trên máy dev, đẩy hai thư mục mô hình:
   `MODEL=multilingual-e5-base/wise-v1 scripts/deploy/sync_ml_models.sh deploy@<ip>` và
   `MODEL=mmarco-mMiniLMv2-L12/req-ce-v1 scripts/deploy/sync_ml_models.sh deploy@<ip>`
   (1,1 GB và 465 MB). Thư mục mô hình gốc để nguyên.
2. Tính sẵn vector của mô hình mới bằng container riêng, hệ thống đang chạy không đổi gì:
   `scripts/deploy/compose.sh run --rm -e MATCHING_MODEL_PATH=/models/multilingual-e5-base/wise-v1
   -e MATCHING_MODEL_VERSION=e5-base-wise-v1 ml-worker python manage.py matching_backfill --inline`.
3. Sửa `docker-compose.prod.yml`: ba biến ở bảng trên trong `x-prod-env`, và `mem_limit` của
   `ml-worker` từ `1792m` lên `2560m`. Đo trên máy dev 27/11: hai mô hình cùng nạp đạt đỉnh
   2,05–2,14 GB khi chấm (chỉ bi-encoder: 1,48 GB), healthcheck thêm khoảng 75 MB, nên giới hạn
   1.792 MB sát trần. Không muốn nâng bộ nhớ thì để `MATCHING_RERANKER_BACKEND=none`: vẫn được bi-encoder mới, mất phần phán
   từng yêu cầu (Spearman validation 0,815 thay vì 0,822, NDCG@5 0,874 thay vì 0,921).
4. Deploy, rồi chạy lại `matching_backfill --inline` trong `ml-worker` cho CV và tin lưu
   trong lúc chuyển. `--only applications` chấm lại hồ sơ ứng tuyển theo công thức mới.
5. Kiểm: `docker stats` của `ml-worker` lúc backfill; bấm "Xem độ phù hợp" với một CV đúng
   nghề và một CV khác ngành; `result_json.meta` ghi `model_version` và `reranker_version` mới.

Quay lui: trả ba biến về cột "Mặc định của mã" (và `mem_limit` về `1792m` nếu cần) rồi deploy. Kết quả cũ không bị ghi đè
(khóa cache gồm phiên bản mô hình và `hybrid-v3` hoặc `hybrid-v3+req-ce-v1`). Chỉ xóa thư mục
`multilingual-e5-base/zs-v1` trên máy chủ (1,1 GB đĩa) khi không còn cần đường quay lui này;
xóa nó **không** giảm RAM, vì `ml-worker` mỗi lúc chỉ nạp một bi-encoder.

### Đổi phiên bản trích xuất (`EXTRACTOR_VERSION`)

Phiên bản trích xuất nằm trong khóa của `MatchDocument`, nên sau khi deploy một phiên bản mới
(gần nhất: `extract-v6`, 02/12) mọi hồ sơ trích xuất cũ không còn được dùng: trang "Hồ sơ NTD
nhìn thấy", tab hồ sơ trích xuất của NTD và Tìm CV hiện "đang xử lý"/trống cho tới khi trích
lại. Ngay sau deploy:

```bash
scripts/deploy/compose.sh exec ml-worker python manage.py matching_backfill --inline
scripts/deploy/compose.sh exec ml-worker python manage.py matching_backfill --only applications --inline
```

Lệnh đầu trích lại tin và phiên bản mới nhất của mọi CV; lệnh sau chấm lại hồ sơ ứng tuyển và
dựng lại hồ sơ trích xuất của bản CV đã nộp (CV tải lên đọc lại tệp từ R2). Local dùng
`docker compose exec ml-worker …` với cùng tham số.

### Dọn vector của phiên bản cũ (ADR-0041)

Đổi mô hình hay phiên bản trích xuất không xóa tài liệu cũ: chúng vẫn chiếm chỗ (vector là
phần lớn dung lượng DB) mà không đường đọc nào dùng tới. Khi đã chắc không quay lui (quay lui
sau khi dọn thì phải chạy lại `matching_backfill` cho mô hình cũ), chạy:

```bash
scripts/deploy/compose.sh exec backend python manage.py matching_prune_documents          # xem
scripts/deploy/compose.sh exec backend python manage.py matching_prune_documents --apply  # xóa
scripts/deploy/compose.sh exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" \
  -c "VACUUM (FULL, ANALYZE) matching_matchchunk, matching_matchdocument"'
```

Lệnh liệt kê số tài liệu và chunk theo (loại, mô hình, bản trích xuất) và cảnh báo nếu backfill
của phiên bản đang chạy chưa đủ. Nó xóa tài liệu khác phiên bản đang chạy và bản đã bị thay
(nội dung CV/tin đổi) quá một ngày. Phân tích đã lưu giữ nguyên vì kết quả nằm trong
`result_json`. `VACUUM FULL` khóa hai bảng trong lúc chạy (vài chục giây): tránh giờ cao điểm
và khung sao lưu 03:00–03:35.

## AI tạo tin tuyển dụng

Kiến trúc xem [`ai-tao-tin-tuyen-dung.md`](../07-algorithms/ai-tao-tin-tuyen-dung.md)
và [`thuat-toan-ai.md`](../07-algorithms/thuat-toan-ai.md).

### Hai lớp switch

- `AI_RUNTIME_ENABLED` (env): hard switch của toàn bộ runtime `ai_core`; Site
  Setting không vượt qua được.
- Site Setting tab AI: `ai_job_generation_enabled` (soft switch),
  `ai_job_generation_model`, `ai_job_generation_model_allowlist` (chỉ thu hẹp
  env allowlist), `ai_job_generation_daily_limit` (không vượt env cap),
  `ai_job_generation_rollout_percent` (0–100, bucket ổn định theo SHA-256
  `public_id` công ty), `ai_job_generation_company_allowlist` (xét trước tỷ lệ).
  Policy được cache `AI_POLICY_CACHE_SECONDS` (mặc định 60).

### Biến môi trường và ràng buộc production

| Biến | Mặc định | Production |
| --- | --- | --- |
| `AI_PROVIDER_BACKEND` | `gemini_developer` | `gemini_developer` hoặc `vertex`; không fallback |
| `AI_JOB_GENERATION_MODEL` / `_MODEL_ALLOWLIST` | `gemini-3.5-flash-lite` | model phải nằm trong allowlist |
| `AI_JOB_GENERATION_DAILY_LIMIT` | 10 | > 0 |
| `AI_JOB_GENERATION_LEASE_SECONDS` | 85 | đúng 85 |
| `AI_JOB_GENERATION_CONTENT_RETENTION_DAYS` | 90 | đúng 90 |
| `AI_INVOCATION_METADATA_RETENTION_DAYS` | 365 | đúng 365 |
| `AI_PROVIDER_TIMEOUT_SECONDS` | 40 | (0, 40] |
| `AI_PROVIDER_MAX_ATTEMPTS` | 2 | 1 hoặc 2 |
| `AI_PROVIDER_RETRY_BASE_SECONDS` | 0.5 | (0, 5] |
| `AI_MODEL_PRICING_USD` | `{}` | khi bật runtime phải có giá input/output cho model đang dùng |
| `GEMINI_API_KEY` | rỗng | bắt buộc với `gemini_developer` |
| `GOOGLE_CLOUD_PROJECT` / `GOOGLE_CLOUD_LOCATION` | rỗng / `global` | bắt buộc với `vertex` (credential qua ADC/service account) |

Secret không đưa vào Site Setting, frontend, log hay ticket.

### Worker và lịch

- `ai-worker` chỉ nghe queue `ai-generation`, concurrency 2: sinh tin tuyển dụng
  và sinh nội dung CV mẫu (`generate_cv_sample_content`, CVT-3). Tắt
  `AI_RUNTIME_ENABLED` thì endpoint sinh nội dung mẫu trả 503, không xếp hàng.
- Beat: `recover-stale-job-ai-generations` (5 giây),
  `purge-expired-job-ai-generation-content` và
  `purge-expired-ai-runtime-metadata` (hằng ngày).
- Throttle tạo mới `ai_job_generation` 3/phút; quota theo NTD/ngày, retry nội
  bộ cùng generation không trừ lượt.

### Rollback và sự cố

1. Dừng use case: `ai_job_generation_enabled=false`.
2. Nghi lộ dữ liệu/credential: thêm `AI_RUNTIME_ENABLED=False`, rolling restart
   backend và `ai-worker`; nếu provider nguy hiểm, dừng `ai-worker` sau khi tắt
   hard switch.
3. Xác nhận tạo mới trả 503 `job_ai_generation_disabled`, generation đang poll
   đi tới trạng thái terminal, form nhập tay vẫn lưu nháp được.
4. Rotate/revoke credential nếu có khả năng lộ. Không xóa row, không reverse
   migration; retention chạy theo lịch.

### Giám sát

Không có metric `product.metrics` riêng; nguồn quan sát là `AiInvocation`,
`AiUsageDaily` và `GET /api/admin/ai/overview/` (quyền `site_setting.view`):
số lượt, thành công/thất bại, retry, quota rejection, token, chi phí ước tính,
p95 latency. Theo dõi thêm tuổi queue `ai-generation` và số stale recovery.
Dừng rollout khi có PII outbound, trường cấm bị điền, taxonomy ID không tồn
tại, truy cập chéo tenant, generation không terminal trong 90 giây, hoặc chi
phí/latency vượt mục tiêu đã duyệt.
