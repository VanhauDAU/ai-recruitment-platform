# 03 - Thiết kế database

Tài liệu mô tả schema **hiện hành** của backend (PostgreSQL, Django ORM). Nguồn
sự thật là model trong `backend/apps/<app>/models/`; khi tài liệu và model lệch
nhau, model đúng. Tài liệu chỉ liệt kê bảng, mục đích, field then chốt, quan hệ
và ràng buộc — không liệt kê đủ mọi cột.

Tài liệu liên quan:

- Quy tắc nghiệp vụ tin/chiến dịch: [đặc tả chiến dịch và tin tuyển dụng](../01-phan-tich/dac-ta-chien-dich-va-tin-tuyen-dung.md),
  [ADR-0014](../adr/adr-0014-job-post-moderation.md),
  [ADR-0015](../adr/adr-0015-remove-commercial-services.md).
- Nhà tuyển dụng/công ty: [đặc tả nhà tuyển dụng](../01-phan-tich/dac-ta-nha-tuyen-dung.md),
  [decision log](../archive/decision-log/employer-remediation-decision-log.md).
- CV Builder: [kiến trúc CV Builder](../02-tong-quan/kien-truc-cv-builder.md).
- Media/storage key và API: [tài liệu API](../04-api/tai-lieu-api.md).

## 1. Quy ước chung

| Quy ước | Nội dung |
| --- | --- |
| Tên bảng | Mặc định của Django `<app>_<model>` (vd `accounts_user`, `jobs_job`, `employers_company`, `cvs_usercv`). Ngoại lệ đặt `db_table` tường minh: `candidate_*` (preference/consent/email settings), `candidate_hidden_jobs`, `upload_sessions`, `upload_assets`, `upload_scan_attempts`, `ai_invocations`, `ai_usage_daily`. |
| Khóa | `id` BigAutoField chỉ dùng nội bộ. `AuthSession.id` là UUID (nhúng vào claim `sid`). |
| `public_id` | Định danh lộ ra URL/API, sinh bởi `common.db.public_id.generate_public_id(prefix)` dạng `<prefix>_<12 hex>` (vd `co_`, `jb_`, `app_`, `cvv_`). Riêng `users.public_id` là mã tài khoản 8 chữ số ngẫu nhiên (`apps.accounts.domain.account_code`, ràng buộc `chk_users_public_id_digits`). API không bao giờ nhận/trả `id` nội bộ. |
| `code` | Mã hiển thị đọc được qua điện thoại cho hỗ trợ/tra cứu, tách khỏi `public_id`: `jobs_job.code` = `J` + 7 chữ số (`chk_jobs_code_format`), `employers_company.code` = `C` + 6 chữ số (`chk_companies_code_format`). Sinh ngẫu nhiên bởi `common.db.readable_code`, unique. |
| `slug` | Unique, tự sinh khi trống. `Job.slug = slugify(title)-<public_id>` để không trùng; slug blog sinh bởi `friendly_post_slug` (ngắn, không gắn `public_id`) và admin được sửa tay; slug bài knowledgebase unique theo `(category, slug)`. |
| Soft delete | Chỉ `User` và `UserCv` có `is_deleted` + `deleted_at`. Các aggregate nội dung dùng trạng thái `archived` thay cho xóa mềm. Bảng bằng chứng (event/history/report) chặn xóa. |
| JSONB | Chỉ cho dữ liệu không cần ràng buộc quan hệ hoặc lọc: document CV (`content_json`/`layout_json`/`style_json`), snapshot/payload audit, `SiteSetting.value`, cấu hình template, danh sách nhỏ có thứ tự (`Job.application_reasons`, `Job.work_types`, `Company.markets`). Taxonomy, kỹ năng, địa điểm, quyền lợi luôn là bảng quan hệ, không lưu JSON hay chuỗi phân cách. |
| Status | `CharField` + `TextChoices`, giá trị lưu tiếng Anh ổn định, nhãn tiếng Việt. Các status quan trọng có `CheckConstraint` (`chk_users_status`, `chk_jobs_status`, `chk_applications_status`, `chk_user_cvs_status`, `chk_blog_post_status`…). |
| Tên constraint | `uq_*`/`uniq_*` cho unique, `chk_*` cho check. Unique theo điều kiện dùng partial `UniqueConstraint(condition=...)` (một bản ghi "đang hiệu lực"/"mặc định"/"đang mở"). |
| Media | Cột ảnh/file (`avatar_url`, `Company.logo_url`/`cover_image_url`, `CompanyImage.image_url`, `CompanyDocument.file_url`, `JobCategory.logo_url`, `Banner.image_url`, `Post.thumbnail_url`, `UserCv.*_url`) lưu **storage key**, API resolve thành URL public theo domain/CDN hiện tại. Ảnh chèn trong HTML bài blog lưu URL cuối cùng. |
| Bảng append-only | Event/history/evidence không được sửa: `save()` chặn update khi đã có `pk` và/hoặc `delete()` raise (vd `AccountStatusTransition`, `JobModerationEvent`, `JobReport`, `CvVersion`, `*Event` của employers). Mọi ghi audit đi cùng transaction với thay đổi nghiệp vụ. |
| Khóa đồng thời | Aggregate sửa đồng thời có `lock_version`/`revision_token`/`edit_revision` (optimistic CAS, trả `409` khi lệch). Workflow quản trị nguy hiểm dùng impact token + `select_for_update`. |

## 2. Sơ đồ quan hệ lõi

```mermaid
erDiagram
    USER ||--o| CANDIDATE_PROFILE : "role=candidate"
    USER ||--o| RECRUITER_PROFILE : "role=employer"
    USER ||--o{ ADMIN_MEMBERSHIP : "role=admin"
    ADMIN_MEMBERSHIP }o--|| ADMIN_ROLE : role
    ADMIN_ROLE }o--|| DEPARTMENT : thuoc
    ADMIN_ROLE }o--o{ ADMIN_PERMISSION : grants
    COMPANY ||--o{ RECRUITER_PROFILE : recruiters
    RECRUITER_PROFILE ||--o| EMPLOYER_VERIFICATION_CASE : verification
    RECRUITER_PROFILE ||--o{ RECRUITMENT_CAMPAIGN : owns
    COMPANY ||--o{ JOB : publishes
    USER ||--o{ JOB : posted_by
    RECRUITMENT_CAMPAIGN ||--o{ JOB : groups
    JOB ||--o{ JOB_CATEGORY_ASSIGNMENT : classified
    JOB_CATEGORY ||--o{ JOB_CATEGORY_ASSIGNMENT : assigned
    JOB ||--o{ JOB_LOCATION : works_at
    LOCATION ||--o{ JOB_LOCATION : ward
    JOB ||--o{ JOB_SKILL : requires
    SKILL ||--o{ JOB_SKILL : skill
    JOB ||--o{ APPLICATION : receives
    USER ||--o{ APPLICATION : candidate
    APPLICATION }o--|| CV_VERSION : submitted_cv_version
    USER ||--o{ USER_CV : owns
    USER_CV ||--o{ CV_VERSION : versions
    USER_CV ||--o| CV_DRAFT : draft
    CV_VERSION }o--o| CV_TEMPLATE_VERSION : renders_with
    CV_TEMPLATE ||--o{ CV_TEMPLATE_VERSION : versions
```

## 3. Tài khoản, phiên và quản trị (`accounts`)

| Bảng (model) | Mục đích, field then chốt và ràng buộc |
| --- | --- |
| `User` | Custom user (`AbstractUser`, không có `username`/`first_name`/`last_name`), đăng nhập bằng `email`. `role` ∈ candidate/employer/admin, `status` ∈ active/inactive/banned/pending, `provider` (local/google/facebook/linkedin/github), `email_verified`, `auth_revision` (tăng đơn điệu để vô hiệu mọi phiên/artifact cũ). Email **không** unique toàn cục: `uniq_users_email_role_lower` unique `(Lower(email), role)` — mỗi cổng một tài khoản độc lập, cùng email được dùng ở cổng khác. |
| `SocialAccount` | Liên kết OAuth; `raw_profile` JSON; unique `(provider, provider_user_id, user)`. |
| `AuthSession` | Một phiên/thiết bị: `portal`, `refresh_jti` (unique, chỉ lưu jti), `auth_revision`, `expires_at`, `revoked_at`. Access token bắt buộc có `sid` trỏ tới phiên còn hiệu lực. |
| `AuthEmailJob` | Outbox email bảo mật (verification, welcome, reset mật khẩu, mời admin, thông báo đổi email/trạng thái); `status` pending→sending→sent/failed/cancelled; tối đa một email welcome mỗi user. |
| `AccountStatusTransition` | Bằng chứng bất biến cho mỗi quyết định trạng thái tài khoản (mục 3.2). |
| `AdminInvitation` | Lời mời admin do superuser tạo (pending/accepted/revoked/expired), `token_version`, `expires_at`; tối đa một lời mời pending mỗi user. Không gắn chức danh (ADR-0018). |
| `AdminAccessAuditLog` | Nhật ký thao tác quản trị dùng chung toàn hệ thống; luôn ghi trong cùng transaction, payload chỉ chứa public ID và before/after thực sự đổi — không chứa OTP, secret, token, mật khẩu. |

### 3.1. Hai cấp quản trị

- Không còn phòng ban/chức danh/mã quyền
  ([ADR-0018](../adr/adr-0018-remove-admin-rbac.md)). Mọi tài khoản
  `role=admin` còn truy cập được dùng chức năng nghiệp vụ; `is_superuser=True`
  thêm thao tác nhạy cảm (tài khoản quản trị, lời mời, site settings, cấu hình
  AI, cấm tài khoản, gỡ policy hold, audit toàn hệ thống). Ranh giới bảo mật là
  `AdminPortalPermission` + `require_superuser` ở backend; frontend chỉ ẩn menu.
- Action nguy hiểm trên tài khoản bắt buộc impact preview: token ký 10 phút gồm
  revision (id audit mới nhất) + operation + resource + payload hash; confirm
  khóa resource, tính lại rồi mới ghi; token cũ trả `409`.

### 3.2. Trạng thái tài khoản

```mermaid
stateDiagram-v2
  [*] --> active
  active --> inactive: Tạm khóa
  inactive --> active: Mở lại (khi không còn ban/legacy hold)
  active --> banned: Cấm (superuser)
  inactive --> banned: Cấm (superuser)
  banned --> inactive: Bắt đầu khôi phục (superuser)
```

- Không có cạnh `banned → active`; tài khoản `pending` đi qua workflow lời mời,
  admin không tự đổi trạng thái của chính mình.
- Trạng thái tài khoản là lớp kiểm soát truy cập, **không** ghi đè
  `RecruitmentCampaign.status`, `Job.status` hay `Application.status`. Tin và
  chiến dịch chưa kết thúc của recruiter bị gắn `policy_hold`
  (`temporary_lock` tự gỡ khi mở lại; `ban_review`/`legacy_lock` cần workflow gỡ
  hold riêng — `AccountStatusTransition.Kind.RELEASE_RESOURCE_HOLDS`) kèm
  `policy_hold_transition` → `AccountStatusTransition` (PROTECT).
- Khóa/cấm chỉ ảnh hưởng recruiter mục tiêu; công ty và recruiter khác giữ nguyên.
- Với ứng viên: CV, version, application được giữ; nhà tuyển dụng chỉ được
  chuyển hồ sơ của ứng viên không active sang `rejected`.
- Mọi chuyển sang inactive/banned tăng `auth_revision`, revoke `AuthSession`/
  refresh, hủy `AuthEmailJob` đang chờ; email thông báo đi qua outbox và không
  chứa lý do/evidence nội bộ. Mutation recruiter-owned khóa `User` trước rồi mới
  khóa resource. Preview/confirm dùng impact token như mục 3.1.

## 4. Nhà tuyển dụng và công ty (`employers`)

| Nhóm | Bảng (model) | Mục đích, field then chốt và ràng buộc |
| --- | --- | --- |
| Công ty | `Company` | Pháp nhân/hồ sơ công ty dùng chung cho nhiều recruiter: `business_type`, `tax_code` (chuẩn hóa 10/13 chữ số ở API, **không unique** trong DB), tên đăng ký/tên thương mại + cột `*_search` có index trigram, logo/cover, quy mô, mô tả, `markets`/`target_customers` JSON, `created_by` (PROTECT). Company **không có** trạng thái xác thực (ER-D52); các cột legacy `verification_status`/`verification_source`/`verified_at`/`rejected_reason` đã bỏ khỏi model, cột vật lý còn chờ contract migration. |
| | `Industry`, `CompanyIndustry` | Lĩnh vực; M2M through với `is_primary`; unique `(company, industry)` và tối đa một lĩnh vực chính mỗi công ty. |
| | `CompanyImage` | Ảnh giới thiệu, `sort_order` (tỉ lệ 3:2 validate ở API). |
| | `CompanyMediaUpload` | Audit liên kết logo/cover/gallery public (derivative) với `UploadAsset` private gốc đã quét, actor và update request/revision. |
| | `CompanyDomainClaim`, `CompanyDomainClaimEvent` | Chứng minh công ty sở hữu domain email (DNS TXT hoặc admin duyệt); status pending/verified/grace/rejected/revoked/expired/legacy_inferred; unique `(company, domain)` và mỗi domain chỉ một claim ở trạng thái verified/grace trên toàn hệ thống. Event append-only. |
| Recruiter | `RecruiterProfile` | 1-1 `User`; FK `company` (PROTECT, nullable cho tới khi chọn/tạo công ty; chỉ set khi đang null — admin gỡ liên kết qua workflow riêng), `company_role` owner/member, thông tin đăng ký, `verified_phone` (partial unique: một SĐT chỉ một recruiter), các mốc DPA và cửa sổ gia hạn DPA (check `employer_dpa_grace_state_consistent`). Các bước onboarding suy ra từ dữ liệu, không có bảng riêng. |
| | `EmployerCompanyLinkEvent` | Append-only: admin gỡ liên kết recruiter–công ty kèm `impact_snapshot`. |
| | `PhoneOtp`, `EmployerPhoneVerificationEvent` | Challenge OTP SMS theo purpose (initial/phone_change/reverify): OTP lưu HMAC, đích mã hóa chỉ tồn tại tới khi worker gửi rồi bị purge; event không chứa SĐT/OTP, giữ 24 tháng. |
| | `EmployerDpaAcceptance` | Bằng chứng append-only recruiter chấp nhận đúng một văn bản DPA (version + SHA-256, phiên đăng nhập); unique `(recruiter, policy_version, document_sha256)`. `dpa_accepted_at` cũ không có dòng tương ứng được coi là `legacy_unversioned`. |
| Xác thực | `EmployerVerificationCase` | 1-1 recruiter: chứng minh recruiter được đại diện **một** công ty. `verification_method` (GPKD hoặc ủy quyền + định danh), `status` draft → pending → in_review → approved/rejected, thêm changes_requested/revoked/expired; `decision_source` (explicit_admin/legacy_auto/legacy_unknown), `decision_snapshot`, đếm từ chối cuối và khóa nộp lại, `lock_version`. Quyết định không thay đổi `Company`. |
| | `EmployerVerificationEvent`, `EmployerVerificationNotification` | Timeline append-only và outbox thông báo kết quả (dedupe theo case–recipient–sự kiện). |
| | `CompanyDocument` | Giấy tờ (ĐKDN, tên thương mại, ủy quyền, định danh, văn bản DLCN): gắn `company`, hoặc `recruiter` khi là DLCN (check `company_document_requires_company_unless_dpa`); có `verification_case`/`update_request`/`update_revision`, chuỗi phiên bản `supersedes` + `is_current` (unique giấy tờ current theo loại), `sha256`, `upload_asset` 1-1; `uploaded_by` SET_NULL. |
| | `CompanyUpdateRequest`, `CompanyUpdateRevision`, `CompanyUpdateEvent` | Sửa công ty sau khi tạo phải chờ admin duyệt. Request (pending/submitted/in_review/changes_requested/approved/rejected/withdrawn/cancelled) giữ `changes`, `base_values`, `current_revision`; partial unique `uniq_co_requester_pending_upd`: mỗi `(company, requested_by)` chỉ một request đang mở, nên nhiều member gửi song song được. Revision là snapshot bất biến; đổi MST/tên bắt buộc lý do + giấy tờ. |
| | `CompanyTaxLookupEvidence` | Bằng chứng tra cứu MST (VietQR) bất biến cho từng revision/case. |
| | `EmployerComplianceHold` (+ `…HoldCampaign`, `…HoldJob`) | Hạn chế tuân thủ theo nguồn (verification bị thu hồi/hết hạn, DPA lỗi thời/quá hạn); một hold active mỗi recruiter–nguồn; link tới campaign/job giữ làm evidence, chỉ link của hold active có hiệu lực. |
| Chiến dịch | `RecruitmentCampaign` | Do **một recruiter sở hữu** (`owner` → `RecruiterProfile`); `company` chỉ là ngữ cảnh, không cấp quyền. Một đợt tuyển: khoảng thời gian/`is_continuous`, ngân sách, ghi chú; vị trí/cấp bậc/số lượng nằm ở từng `Job` (chỉ tiêu `headcount` = tổng `Job.number_of_vacancies`, annotate khi đọc; `position_category`, `position_level`, `headcount_target` đã gỡ ở `employers.0066`); `status` draft/scheduled/active/paused/completed/cancelled, `policy_hold`; mốc chạy `first_activated_at`, `activated_at`, `active_seconds_accumulated`, `ended_at`, `ended_by`. CheckConstraint `emp_camp_target_after_start`, `emp_camp_budget_range`. Trang tuyển dụng công khai: `slug` (unique, đóng băng sau lần chạy đầu), `landing_intro`, `landing_enabled`. |
| | `CampaignActivity` | Audit nhà tuyển dụng thấy được cho chiến dịch (nhóm campaign/job/application), `metadata` JSON. |
| | `CampaignChannel` (`apps.campaigns`) | Một nơi phân phối của chiến dịch: `kind` (fanpage, nhóm Facebook, LinkedIn, Zalo, TikTok, email, website, tờ rơi/QR, khác), `label` (unique trong chiến dịch), `code` 8 ký tự cho các link `/r/<code>[/<mã tin>|/cong-ty]`; bài đang soạn: `jobs` (M2M tin đưa vào bài, rỗng = tin mới nhất đang mở) và `target` landing/job/company (link trong bài dẫn tới đâu), `content` JSON {headline, body, hashtags, call_to_action} + `content_source` ai/template/manual, `posted_at`, `posted_url`. |
| | `CampaignChannelCost` (`apps.campaigns`) | Sổ chi phí nhập tay theo kênh: `amount` (VNĐ), `incurred_on`, `note`. |
| | `CampaignChannelClickDaily` (`apps.campaigns`) | Đếm theo kênh và ngày giờ VN: `click_count`, `unique_click_count`, `preview_count` (crawler), `inactive_click_count` (bấm khi chiến dịch không chạy). Không lưu danh tính người bấm. |
| | `SocialAccountConnection` (`apps.campaigns`) | Tài khoản mạng xã hội NTD đã kết nối: `owner` → `RecruiterProfile`, `network` (`facebook_page`, `instagram`, `threads`, `linkedin`), `simulated` (kết nối qua provider giả lập), `account_id`, `account_name`, `account_picture_url`, `token_ciphertext` (token của tài khoản, mã hóa Fernet), `token_expires_at` (mạng có token hết hạn: Threads, LinkedIn), `status` connected/expired/revoked, `last_error_code`. Unique (`owner`, `network`, `simulated`, `account_id`). Xem ADR-0025. |
| | `ScheduledSocialPost` (`apps.campaigns`) | Bài hẹn đăng của một kênh lên một tài khoản mạng xã hội đã kết nối: `message`, `link` (link theo dõi của kênh), `scheduled_for`, `status` scheduled/publishing/published/postponed/failed/cancelled/deleted/delete_failed, `attempts`, `next_attempt_at`, `external_post_id`, `permalink`, `published_at`, `deleted_at`. Index (`status`, `next_attempt_at`). |
| | `CampaignHealthSnapshot` (`apps.campaigns`) | Ảnh chụp sức khỏe mỗi ngày VN: `campaign`, `date`, `status` achieved/on_track/at_risk/off_track/insufficient_data/no_target, `metrics` (JSON của `campaign_health`), `open_alerts` `{mã: {since, notified}}` để chỉ báo khi cảnh báo mới mở. Unique (`campaign`, `date`). |
| | `CampaignReportDelivery` (`apps.campaigns`) | Email báo cáo tuần đã gửi: `campaign`, `week_start` (thứ Hai), `sent_at`. Unique (`campaign`, `week_start`) chống gửi trùng. |
| | `CampaignLaunchPlan` (`apps.campaigns`) | 1–1 với chiến dịch: phiên bản cam kết đã chấp nhận khi kích hoạt/lên lịch (`accepted_statement_version`, `accepted_at`, `accepted_by`), lỗi kích hoạt theo lịch gần nhất (`last_error` JSON có `fingerprint`, `last_error_at`). |
| | `CampaignLaunchJob` (`apps.campaigns`) | Tin sẽ xử lý khi kích hoạt: `action` = `publish` (tin nháp của chiến dịch) hoặc `attach` (tin đang hiển thị). Unique (`plan`, `job`); xóa sau khi kích hoạt thành công. |
| Thông báo | `EmployerNotification`, `EmployerActivity`, `EmployerNotificationPreference` | Thông báo trên web ghi cùng transaction nghiệp vụ (dedupe theo recipient), hoạt động không chứa PII, preference email (quyết định xác thực quan trọng luôn bật; `campaign_weekly_report_email` bật/tắt báo cáo tuần của chiến dịch; `recruiter_reminder_email` bật/tắt email tổng hợp nhắc việc hằng ngày, `reminder_digest_sent_at` là lần gửi gần nhất để mỗi người nhận tối đa một email mỗi ngày; `new_application_emailed_at` là lần gửi email hồ sơ mới gần nhất, mốc giãn cách và mốc "hồ sơ đã báo"; `connect_message_email` bật/tắt email tin nhắn ProCV Connect chưa đọc, ứng viên có cờ cùng tên trong `CandidateEmailNotificationSettings`). |

## 5. Tin tuyển dụng (`jobs`)

### 5.1. `Job`

- **Sở hữu:** `company` (pháp nhân công khai), `posted_by` (HR đăng — ranh giới
  quyền: chỉ người đăng xem/sửa tin và hồ sơ ứng tuyển của tin), `campaign`
  (SET_NULL, tùy chọn).
- **Nội dung:** `title`, `description`/`requirements`/`benefits` (rich-text đã
  sanitize), `application_reasons` (JSON tối đa 3 lý do, không trùng),
  `work_schedule_note`.
- **Phân loại/kỳ vọng:** `work_type` + `work_types` JSON (nhiều hình thức;
  `work_type` giữ giá trị đầu tiên cho bộ lọc), `employment_type`,
  `experience_years`, `position_level`, `education_level` ("từ … trở lên"),
  `gender_requirement`, `age_min`/`age_max`, `number_of_vacancies` (null = không
  giới hạn).
- **Lương:** `salary_type` negotiable/range/fixed/from/up_to, `salary_min`/
  `salary_max`, `currency` VND/USD, `income_display_type`. "Thỏa thuận" là một
  `salary_type`, không phải cờ ẩn lương.
- **Vòng đời:** `status` ∈ **draft/active/closed** (ADR-0014: tin public ngay khi
  recruiter publish, không có duyệt trước). `deadline`, `requested_visibility_days`
  (1–90), `visibility_starts_at`/`visibility_ends_at`, `first_approved_at`,
  `submitted_at`/`published_at`/`closed_at`. Cột `approved_at`/`approved_snapshot`
  giữ tên cũ nhưng nay ghi lần publish gần nhất và nội dung đã public để admin
  diff. `responsibility_accepted_at` + `responsibility_statement_version` là bằng
  chứng cam kết khi publish. Tự từ chối hồ sơ quá hạn:
  `auto_reject_stale_applications`, `auto_reject_after_days`, `auto_rejection_email_body`.
- **Lớp phủ hiển thị:** `policy_hold` (trạng thái tài khoản), `moderation_hold`
  (`manual_review`/`confirmed_violation` — admin tạm ẩn/khôi phục tin active sau
  báo cáo). Không đổi `status`.
- **Nhãn:** không có hạng tin hay nhãn gán tay (`tier`, `is_hot`, `is_urgent` đã xóa
  ở `jobs.0009`, ADR-0030). `has_flash_badge` (Huy hiệu Sấm Chớp) do task mỗi giờ tính
  từ mức phản hồi của người đăng tin (ADR-0027), không ai sửa tay; nhãn "Sắp hết hạn"
  tính lúc trả API từ `deadline`. Nhà tuyển dụng không ghi được các field này, cũng như
  counter và mốc vòng đời.
- **Counter:** `view_count`, `impression_count`, `application_count`; số liệu
  theo ngày ở `JobEngagementDaily`.
- **Ràng buộc DB:** `chk_jobs_status`, tuổi trong 15–100 và `age_max ≥ age_min`,
  `number_of_vacancies ≥ 1` khi có, `salary_type=range` cần đủ hai đầu với
  max ≥ min, `chk_jobs_visibility_days_range`, `visibility_ends_at > visibility_starts_at`.
  Index theo status/published_at, status/visibility_ends_at, company/status,
  campaign/status, posted_by, hold và các cột bộ lọc.

**Bất biến công khai.** Mọi đường candidate-facing (danh sách, chi tiết, lưu,
gợi ý, email, tracking) dùng một predicate `publicly_available_job_filter`
(`jobs/models/querysets.py`, xem [ADR-0019](../adr/adr-0019-job-effective-state.md)):
tin `active`, không `policy_hold`/`moderation_hold`, không compliance hold
active (tin, NTD, chiến dịch); người đăng active, chưa xóa, vẫn thuộc đúng
`company` của tin, có verification case **đã duyệt** cho company đó và DPA hiện
hành; trang công ty không bị `content_policy_hold`; còn hạn `deadline` theo
lịch Việt Nam và trong cửa sổ visibility; chiến dịch (nếu có) active, không hold
và chủ chiến dịch active.

### 5.2. Bảng chi tiết tin

| Bảng (model) | Mục đích và ràng buộc |
| --- | --- |
| `JobCategory` | Taxonomy 3 cấp (`parent`), `category_type` occupation_group/domain/specialization, `status`, `public_id`, slug unique. Picker CV dùng loại `specialization`. |
| `JobCategoryLocalization` | Tên hiển thị/alias tìm kiếm theo `locale` (`vi-VN`, `en-US`); unique `(category, locale)`. |
| `JobCategoryAssignment` | Một `primary_specialization` (partial unique mỗi job) và nhiều `domain_knowledge`; unique `(job, category, role)`; category PROTECT. |
| `JobLocation` | Địa điểm + `address_detail`; ghi mới bắt buộc cấp phường/xã (tỉnh suy ra từ `location.parent`), liên kết cấp tỉnh cũ được giữ; unique `(job, location, address_detail)`. Tọa độ cho "Việc làm gần tôi" (ADR-0029): `latitude`/`longitude` (index ghép, check trong khoảng hợp lệ), `coordinate_precision` exact/ward/province, `coordinate_source` employer_pin/geocoder/ward_centroid, `geocode_pending` (địa chỉ chờ Celery geocode). |
| `JobWorkSchedule` | Khung ngày/giờ có cấu trúc (`weekday_from/to` 1–7, giờ, `is_overnight`, note). |
| `JobSkill` | Kỹ năng required/preferred + mức tối thiểu; unique `(job, skill)`. |
| `Benefit`, `JobBenefit` | Danh mục quyền lợi chuẩn hóa (có nhóm), quan hệ theo tin; unique `(job, benefit)`, benefit PROTECT. |
| `Language`, `JobLanguageRequirement` | Yêu cầu ngoại ngữ: trình độ, chứng chỉ, `is_required`; unique `(job, language)`. |
| `JobApplicationContact`, `JobApplicationEmail` | Người nhận hồ sơ nội bộ (1-1 job) và tối đa 5 email (giới hạn ở service trong transaction, unique `(contact, email)`). Không bao giờ trả qua public API. |
| `JobStatusHistory` | Lịch sử publish/close/reopen/duplicate với `actor_role` employer/admin/system. |
| `JobReport`, `JobReportResolutionEvent` | Báo cáo tin (một lần mỗi reporter–job), status pending/upheld/dismissed, snapshot `job_public_id`/company/poster; không xóa được. Chỉ báo cáo `upheld` ảnh hưởng huy hiệu xác thực. Event lưu mọi lần kết luận/đảo kết luận. |
| `JobModerationEvent` | Bằng chứng bất biến cho quyết định admin: `hide`/`restore` (`approve`/`reject` chỉ còn là dữ liệu lịch sử), lý do, hold trước/sau, `content_fingerprint`, báo cáo nguồn. |
| `JobAiGeneration` | Vòng đời một lần sinh nháp tin bằng AI (owner/company, mode brief/JD, phase, input đã làm sạch, kết quả, diff áp dụng, feedback); unique idempotency theo owner. |
| `SavedJob`, `CandidateHiddenJob` | Tin ứng viên lưu (unique candidate–job) và tin ứng viên ẩn khỏi gợi ý theo nguồn. |
| `JobAlert`, `JobAlertCategory` | Đăng ký nhận tin mới theo từ khóa/ngành/tỉnh-xã/lương/tần suất; unique theo fingerprint mỗi ứng viên. |
| `CandidateJobDigestSchedule`, `CandidateJobDigest`, `CandidateJobDigestItem` | Lịch và outbox email tổng hợp (alert + việc làm phù hợp), retry được; mỗi job xuất hiện một lần mỗi digest. |
| `CandidateJobEmailReceipt`, `CandidateJobEmailSuppression` | Biên nhận gửi 90 ngày và sổ chặn vĩnh viễn để một job không bị email hai lần cho cùng ứng viên. |
| `JobEngagementDaily` | Counter impression/view theo `(job, date)`, không lưu người xem hay sự kiện thô. |

## 6. Ứng tuyển (`applications`)

| Bảng (model) | Mục đích và ràng buộc |
| --- | --- |
| `Application` | Một lần nộp của ứng viên vào tin. **Không** unique `(candidate, job)`: tối đa 3 lần nộp mỗi tin (`MAX_APPLICATIONS_PER_JOB`, kiểm ở service). `submitted_cv_version` (PROTECT, chỉ rỗng khi `recruiter_deleted_at` có giá trị) trỏ `CvVersion` kind `application_snapshot`; `cv` chỉ là con trỏ thư viện, SET_NULL khi ứng viên xóa CV. Thông tin liên hệ, thư xin việc, `preferred_locations` M2M, consent AI/DLCN, `source` applied/recommended/invited, `campaign_channel` (FK `CampaignChannel`, SET_NULL: kênh chiến dịch đưa ứng viên tới) và `acquisition_channel` (bản chụp loại kênh, giữ nguyên khi kênh bị xóa), `status` submitted/viewed/shortlisted/interviewed/rejected/accepted (`chk_applications_status`; `considering` gộp vào `viewed` ở migration 0013) cùng các mốc thời gian và mốc tự từ chối. |
| `TalentPoolEntry`, `TalentPoolInvitation` | Kho ứng viên tiềm năng theo NTD: unique (recruiter, candidate) khi đang mở, `source_application` (tin dùng để đối sánh), `note`, `tags` JSON ≤ 5, `expires_at` = +12 tháng, `removed_at` (NTD gỡ), `withdrawn_at` (ứng viên rút); lời mời unique (entry, job). `CandidateSearchInvitation` (`recruiter`, `candidate`, `job`, unique (candidate, job)) là lời mời ứng tuyển gửi từ Tìm CV, cho người chưa từng ứng tuyển vào tin của NTD. |
| `CandidateBlock` | Danh sách đen theo NTD: (recruiter, candidate) unique khi chưa gỡ, `reason`, `note`, `expires_at` (NULL = tới khi gỡ), `lifted_at`. Hằng `MASS_APPLY_WINDOW_DAYS=14`, `MASS_APPLY_MIN_JOBS=5` cho cảnh báo nộp hàng loạt. |
| `ApplicationReviewLink`, `ApplicationReview` | Link mời đánh giá (token chỉ lưu hash, `expires_at` ≤ 30 ngày, `revoked_at`, đếm lượt mở) và phiếu đánh giá 1-1 theo link (`recommendation`, `rating` 1–5, điểm mạnh, băn khoăn). |
| `RecruiterResponsiveness` | Ảnh chụp mức phản hồi của một người đăng tin (unique `(company, recruiter)`) cho Huy hiệu Sấm Chớp (ADR-0027): `matured_count`, `on_time_count`, `avg_response_hours`, `last_decision_at`, `overdue_count`, `qualified`, `qualified_since`, `computed_at`. Task `refresh-flash-badges` ghi mỗi giờ rồi chiếu xuống `Job.has_flash_badge`. |
| `ApplicationStatusHistory` | Timeline đổi trạng thái (actor SET_NULL, note nội bộ, `reverted_at` khi NTD hoàn tác). Mỗi dòng là khóa `application-status:<pk>` của thông báo nó tạo; ứng viên chỉ thấy dòng chưa hoàn tác có thông báo đã giao (hoặc không có thông báo). |

Quyền đọc: nhà tuyển dụng chỉ thấy application của tin mình đăng
(`job.posted_by`), và chỉ đọc nội dung CV qua `submitted_cv_version`.

## 7. CV và mẫu CV (`cvs`, `cv_templates`)

Chi tiết contract document, renderer và API ở
[kiến trúc CV Builder](../02-tong-quan/kien-truc-cv-builder.md).

| Bảng (model) | Mục đích và ràng buộc |
| --- | --- |
| `UserCv` | Aggregate CV của ứng viên (builder hoặc upload): metadata, `lifecycle_status`, `processing_status`, `visibility`, con trỏ `current_template_version`/`latest_version`/`published_version`, `lock_version`, `is_default` (partial unique: một CV mặc định chưa xóa mỗi user), `recruiter_searchable` (partial unique `uq_user_searchable_cv`: mỗi user chỉ một CV chưa xóa được bật cho NTD tìm kiếm), soft delete. Trường matching cùng từ vựng với `Job`: `experience_years` (`Job.ExperienceYears`, tính từ mục kinh nghiệm khi tạo version), `education_level` (`Job.EducationLevel` cao nhất trong mục học vấn, tính khi tạo version), `position_level` (`Job.PositionLevel`, ứng viên chọn) và `position` (FK `JobCategory`). Không lưu văn bản thô của file upload. |
| `CvVersion` | Document canonical **bất biến** (`content_json`, `layout_json`, `style_json`, `schema_version`, `content_hash`), `version_kind` initial/manual_save/published/application_snapshot/export_snapshot/imported, ghim `template_version`; unique `(cv, version_number)`. Sửa row đã lưu raise `ImmutableCvVersionError`. |
| `CvDraft` | Một draft autosave mutable mỗi CV (1-1), `base_version`, `document_hash`, optimistic lock. |
| `CvAsset` | Ảnh avatar/background bất biến, document chỉ tham chiếu public ID; owner null = asset hệ thống. |
| `CvSharedLink` | Link chia sẻ bearer gắn một version; chỉ lưu `token_hash` (unique), có `expires_at`/`revoked_at`. |
| `CvExport` | Job + artifact PDF gắn version; unique theo version + `render_config`; `storage_key` nội bộ, tải qua endpoint có phân quyền. Export snapshot ứng tuyển của NTD có `cv=NULL` (khóa theo version) nên còn sau khi ứng viên xóa CV. |
| `CvImportJob` | Job nhập PDF/DOCX → canonical (1-1 CV), unique `(user, idempotency_key)`, `result_version`. |
| `CvAccessLog` | Audit tối thiểu truy cập CV (owner/recruiter/admin/anonymous theo kênh), không lưu payload hay PII thô. NTD xem (`application`) hoặc tải (`export`) snapshot ghi một dòng `cv=NULL` gắn version; NTD mở hồ sơ trích xuất ẩn danh ở Tìm CV ghi kênh `recruiter_search`, cũng `cv=NULL` gắn version. |
| `CvSkill` | Kỹ năng theo CV trỏ taxonomy `skills.Skill` (cùng bảng với `JobSkill`); unique `(cv, skill)`. Nguồn `manual` được đồng bộ mỗi lần tạo version từ mục kỹ năng và trường riêng `maps_to=skills` (khớp tên chuẩn hóa hoặc alias, mức 1–5 → `beginner/intermediate/advanced`); tên ngoài taxonomy bị bỏ qua. |
| `CvTemplate` | Identity/catalogue mẫu: slug, tên/mô tả/SEO song ngữ `display_name_vi/en`, `description_vi/en`, `seo_title_vi/en`, `seo_description_vi/en` (rỗng ở ngôn ngữ nào thì không hiện ở kho ngôn ngữ đó), `lifecycle_status` draft/published/archived (nguồn duy nhất cho hiển thị công khai), `current_published_version`, `is_premium`; M2M category/color qua bảng link, ảnh xem trước theo từng màu nằm ở `CvTemplateColorLink`. |
| `CvTemplateVersion` | Contract renderer bất biến sau publish: `renderer_key` (khóa layout trong registry `apps/cv_templates/domain/layouts.json`), `renderer_version`, schema/default layout/style, `capabilities`, `content_contract`, `version_status` draft/published/retired; unique `(template, version_number)`. |
| `CvSectionDefinition`, `CvTemplateSection` | Registry section key canonical và cấu hình section theo region của từng version (unique version–section). |
| `CvCategory`, `CvTemplateCategoryLink` | Taxonomy style/feature/position/audience (unique `(category_type, slug)`), link có thứ tự. |
| `CvColor`, `CvTemplateColorLink` | Palette dùng lại; link giữ thumbnail/preview, thứ tự, tối đa một màu mặc định mỗi template. |
| `CvPositionProfile` | Cấu hình CV của một vị trí chuyên môn: 1-1 `JobCategory(specialization)`, `section_preset` (JSON thứ tự/bật section), `keywords` (≤ 30 từ khóa kỹ năng), `is_active`, `sort_order`. Tên/slug lấy từ `JobCategory`. |
| `CvPositionField` | Trường riêng của vị trí: `key` (unique trong profile), nhãn/placeholder `*_vi`/`*_en`, `field_type`, `options` (`[{vi, en}]` cho select), `maps_to` (`none`/`skills`, chỉ cho thẻ/chọn nhiều), `is_required_hint`, `is_active`, `sort_order`. Được chụp vào section `position_details` của document khi dựng CV nên sửa/xóa không ảnh hưởng CV cũ. |
| `CvSampleGeneration` | Một lượt sinh nội dung mẫu bằng AI: `batch_id`, `position_profile`, `locale`, `experience_band`, `status` (`queued/processing/completed/failed`), `failure_code`, FK `sample`, FK `ai_core.AiInvocation`, `requested_by`. Không lưu prompt hay phản hồi. |
| `CvSampleContent` | Nội dung khởi tạo theo `(position_profile, locale, experience_band)`; `position_profile` null là nội dung chung (token `{position}`); mỗi tổ hợp chỉ có một bản `published` (partial unique), nháp/chờ duyệt/lưu trữ cùng tồn tại được. `status` `draft/in_review/published/archived`, `origin` `manual/ai/import`, `reviewed_by`/`reviewed_at`; `locale` thuộc `CvLanguage`, `experience_band` thuộc `entry/junior/mid/senior`. Không chứa danh tính. |

## 8. Ứng viên (`candidates`)

| Bảng | Mục đích và ràng buộc |
| --- | --- |
| `CandidateProfile` | 1-1 user candidate, tạo rỗng khi đăng ký; thông tin cá nhân, mục tiêu nghề nghiệp, `job_preferences_configured`. Các text field preference cũ là legacy. |
| `candidate_job_preferences` | Nhu cầu tìm việc hiện hành (1-1 profile): lương mong muốn (> 0 khi có), kinh nghiệm, sẵn sàng chuyển nơi ở. |
| `candidate_desired_specializations`, `candidate_desired_position_others`, `candidate_preferred_provinces`, `candidate_preferred_skills` | Lựa chọn chuẩn hóa (tối đa 5 vị trí chuyên môn; vị trí tự nhập không tạo `JobCategory`; chỉ tỉnh/thành; kỹ năng taxonomy), mỗi bảng unique theo preference–đối tượng. Nguồn cho onboarding và gợi ý việc làm. |
| `candidate_consents`, `candidate_consent_events` | Quyết định hiện hành theo mục đích (`ai_recommendation`, `recruiter_visibility`; unique profile–loại) và audit trail bất biến (policy, nguồn, đường dẫn, CV). |
| `candidate_email_notification_settings` | Cài đặt nhận thông báo theo kênh (1-1 profile): hồ sơ ứng tuyển có cặp `*_email`/`*_web` (`application_received`, `cv_activity`) và `similar_jobs_in_application_email`; ba email việc làm (gợi ý phù hợp mặc định tắt). Migration `candidates/0010` đổi `employer_viewed_cv` → `cv_activity_email` và xóa 9 cột không có nơi đọc. Producer kiểm tra field email ngay trước khi gửi, field web lúc phát. |
| `CandidateNotification` | Thông báo trong chuông kiêm outbox email của ứng viên. Unique `(recipient, dedupe_key)`; `deliver_after` hẹn giao, `delivered_at` xor `cancelled_at` (`superseded`/`undone`), `show_in_inbox` (kênh web), `supersede_key` gom các thông báo chỉ cần bản mới nhất; `email_status` pending/sending/sent/failed/skipped. Beat 60s giao và gửi email; giữ 730 ngày. |

## 9. Nội dung (`blog`, `knowledgebase`, `sitecontent`)

### 9.1. Cẩm nang nghề nghiệp (`blog`)

| Bảng (model) | Mục đích và ràng buộc |
| --- | --- |
| `PostCategory` | Danh mục phẳng một cấp (thanh danh mục `/blog`), `order`, `is_active`, SEO; seed bằng `seed_blog`. Tách biệt với `JobCategory`. |
| `Post` | Bài viết: `title`, `slug` unique, `category` (PROTECT), `author` (SET_NULL), `summary`, `thumbnail_url` (storage key), `content` HTML, `related_job_category` → `JobCategory` (SET_NULL, nguồn khối việc làm liên quan), M2M `tags`, `status` draft → published → archived (ADR-0024), `published_at`, `view_count`, SEO, `edit_revision`. Check `chk_blog_post_status` và bài `published` bắt buộc có `published_at`. |
| `PostWorkingCopy` | Bản sửa nháp duy nhất (1-1) cho bài đang public; bị xóa sau khi xuất bản/hủy — bản public vẫn nằm trên `Post`. |
| `PostStatusHistory` | Timeline nghiệp vụ (autosave không ghi). |
| `Tag` | Thẻ có slug unique. |
| `PinnedPost` | Bài ghim theo `placement` (`support_docs` — "Tài liệu hỗ trợ tìm việc"); unique `(placement, post)`; chỉ hiện bài published. |
| `BlogMediaAsset` | Metadata ảnh dùng lại trong editor (`storage_key` unique). |

Mục lục, breadcrumb và nút chia sẻ suy ra ở frontend, không lưu DB. Banner
sidebar blog dùng `sitecontent.Banner` (placement `blog_sidebar`/`blog_inline`).
API quản trị mở cho mọi admin (ADR-0018); Django
admin vẫn dùng permission `blog.can_publish_post` và các group `blog_editor`/
`blog_manager` do `seed_blog` tạo.

### 9.2. Trung tâm trợ giúp (`knowledgebase`)

| Bảng (model) | Mục đích và ràng buộc |
| --- | --- |
| `KnowledgeCategory` | Danh mục FAQ/hướng dẫn: slug unique, `review_interval_days` 30–365, `revision_token`. |
| `KnowledgeArticle` | Identity bài (FAQ/GUIDE), unique `(category, slug)`, `lifecycle_state` ACTIVE/ARCHIVED, `published_revision`, `review_due_at`. |
| `KnowledgeArticleRevision` | Nội dung theo revision: DRAFT → PUBLISHED (ADR-0024), `body` + `body_plain_text` + `content_hash`, `source_reference` bắt buộc; unique `(article, number)` và tối đa một bản nháp mỗi bài. |
| `KnowledgeMediaAsset` | Ảnh dùng trong bài. |

Quy tắc chi tiết: [đặc tả trung tâm trợ giúp](../01-phan-tich/dac-ta-trung-tam-tro-giup.md).

### 9.3. Cấu hình site và thông báo đa cổng (`sitecontent`)

| Bảng (model) | Mục đích và ràng buộc |
| --- | --- |
| `SiteSetting` | Kho key-value (`value` JSON) theo `group`/`value_type`, cho mọi cấu hình admin sửa không cần deploy. Danh sách key: [cấu hình site settings](../05-huong-dan/cau-hinh-site-settings.md). |
| `LinkGroup`, `LinkItem` | Cụm link footer (nhập tay hoặc tự sinh từ locations/categories). |
| `Banner` | Banner theo `placement` (home_hero, job_detail_sidebar, blog_sidebar, blog_inline, job_empty, job_list_inline, employer_dashboard…), CTA chính/phụ. `kind` (`image` ảnh + link, `promo` bố cục chữ, `company` nhà tuyển dụng nổi bật, `ai` gợi ý việc làm), `company` (FK `employers.Company`, `SET_NULL`), lịch `starts_at`/`ends_at`. API công khai chỉ trả banner đang bật, trong lịch và (với `company`) công ty không bị giữ nội dung. |
| `Feedback` | Góp ý từ nút nổi; khách được gửi (`user` null), admin xử lý bằng `status`. |
| `Announcement` | Identity thông báo: `lifecycle_state` draft/published/paused/archived, `active_revision`, `revision_token`, `dismissal_version`. |
| `AnnouncementRevision` | Nội dung + targeting (surface, audience, role, path prefix), lịch, ưu tiên, dismiss mode, theme; check lịch hợp lệ, `critical` phải có thời điểm kết thúc. |
| `AnnouncementUserState`, `AnnouncementDailyMetric` | Trạng thái đóng/tạm ẩn theo user–thông báo (một trạng thái, đúng `dismissal_version`) và metric ngày theo revision–surface. |

Quy tắc chi tiết: [đặc tả thông báo đa cổng](../01-phan-tich/dac-ta-thong-bao-da-cong.md).

## 10. Danh mục dùng chung (`skills`, `locations`)

| Bảng | Mục đích và ràng buộc |
| --- | --- |
| `SkillGroup` | Taxonomy nhóm kỹ năng mở (có `parent`), thay cho choices IT cố định. |
| `Skill` | Nguồn kỹ năng duy nhất: `name`, `slug`, `normalized_name` (đều unique), `aliases` JSON, `group`. CV, preference và tin tuyển dụng đều tham chiếu `skill_id`. Nhà tuyển dụng không tạo skill mới khi gõ. |
| `Location` | Đơn vị hành chính 2 cấp (34 tỉnh/thành, 3.321 phường/xã, không còn cấp huyện từ 01/07/2025): `code` chính thức unique (mã phường đệm 5 chữ số để không trùng mã tỉnh), `level`, `parent`, `merged_from`, tâm `latitude`/`longitude` + `centroid_source`. Seed bằng `seed_locations` rồi `seed_location_coordinates` (từ `seed_data/centroids.json`), không gọi API lúc chạy. |
| `GeocodeCache` | Kết quả geocoding theo khóa địa chỉ chuẩn hóa (`query_key` unique): `status` found/not_found, tọa độ, `provider`, `expires_at` (180 ngày / 7 ngày khi không thấy). Tránh gọi lại nhà cung cấp khi tin được lưu lại. |

## 11. Upload, quyền riêng tư và AI (`uploads`, `privacy`, `ai_core`)

| Bảng | Mục đích và ràng buộc |
| --- | --- |
| `upload_sessions` | Upload tạm theo owner, bytes chưa tin cậy tới khi quét: state uploading → quarantined → scanning → clean/rejected/error/expired, lease upload/scan, `lock_version`, legal hold. |
| `upload_assets` | Object private bền vững chỉ sinh từ session sạch (1-1); business app chỉ dùng qua **claim một lần** (`claim_scope`, `claim_reference`); retention/legal hold; check claim/release/hold đầy đủ và asset chưa xóa phải có checksum. |
| `upload_scan_attempts` | Bằng chứng tối thiểu cho từng lần quét malware (unique theo session–attempt). |
| `ai_invocations` | Một lần gọi provider AI (use case, provider/backend Gemini Developer hoặc Vertex, model, hash prompt/schema, token, chi phí, latency, lỗi); không lưu prompt hay output. |
| `ai_usage_daily` | Tổng hợp theo ngày cho `(date, use_case, provider, backend, model)`. |

App `privacy` **không có bảng**: consent cookie (necessary/preferences/
analytics/marketing) lưu trong cookie ký (`django.core.signing`) và đọc
fail-closed; xem [cookie consent và job view tracking](../04-api/dong-y-cookie-va-luot-xem-tin.md).
Consent nghiệp vụ của ứng viên nằm ở `candidate_consents` (mục 8).

### 11.1. Đối sánh ngữ nghĩa CV–JD (`matching`)

Cần extension `vector` (pgvector); migration `matching.0001` tự bật.

| Bảng | Mục đích và ràng buộc |
| --- | --- |
| `matching_matchdocument` | Hồ sơ đã chuẩn hóa (`profile_json`) và vector 768 chiều của một phiên bản CV **hoặc** một nội dung tin (check: đúng một nguồn theo `kind`). Unique theo (nguồn, `content_hash`, `extractor_version`, `model_version`), nên đổi nội dung hay đổi mô hình thì sinh hàng mới; hàng cũ là cache. `is_current` đánh dấu bản mới nhất của nguồn với cùng phiên bản (unique có điều kiện; chỉ mục có điều kiện `is_current AND status = ready` cho tìm việc theo vector). |
| `matching_matchchunk` | Từng đoạn của tài liệu kèm vector, unique theo (`document`, `position`); điểm ngữ nghĩa tính ở mức đoạn. |
| `matching_matchanalysis` | Một lần phân tích độ phù hợp: queued → processing → succeeded/failed, `overall_score` 0–100, `result_json`. `purpose` = `candidate_self` (ứng viên tự xem, chấm phiên bản mới nhất của CV) hoặc `application_ranking` (xếp hạng hồ sơ cho NTD, chấm bản chụp CV đã nộp; nối với hồ sơ qua `Application.submitted_cv_version`, chỉ mục (`cv_version`, `purpose`, `created_at`)). Unique theo khóa cache (`cv_version`, `job`, `job_content_hash`, `model_version`, `scoring_version`). Xóa `MatchDocument` chỉ gỡ con trỏ, không xóa kết quả. |

## 12. Bất biến xuyên domain

1. **Ranh giới tenant nhà tuyển dụng là cá nhân recruiter**: tin theo
   `posted_by`, chiến dịch theo `owner`; cùng công ty không cấp quyền xem tin,
   chiến dịch hay hồ sơ của nhau.
2. **Không có duyệt tin trước** (ADR-0014): `Job.status` chỉ draft/active/
   closed; admin chỉ tạm ẩn/khôi phục qua `moderation_hold` và luôn ghi
   `JobModerationEvent`.
3. **Ba lớp hold độc lập** — `policy_hold` (tài khoản), `moderation_hold` (nội
   dung), `EmployerComplianceHold` (xác thực/DPA) — không ghi đè nhau và không
   ghi đè `status`; mọi đường public kiểm tra cả ba qua cùng một predicate.
4. **Xác thực thuộc recruiter, không thuộc công ty**: `Company` luôn là hồ sơ
   tìm kiếm/liên kết được; chỉ `EmployerVerificationCase` mang trạng thái.
5. **Hồ sơ đã nộp bất biến**: nhà tuyển dụng đọc `submitted_cv_version`; xóa CV
   chỉ tách con trỏ `Application.cv`. NTD xóa hồ sơ đã đóng thì bản chụp bị hủy,
   `recruiter_deleted_at` được ghi và dòng hồ sơ ở lại làm lịch sử ứng viên (ADR-0034).
6. **Không còn dịch vụ thương mại** (ADR-0015): không có bảng gói dịch vụ,
   entitlement, đơn hàng, làm mới tin hay lead tư vấn; app `services` đã bị gỡ.
   `tier`/`is_hot`/`is_urgent` chỉ do admin gán; `has_flash_badge` do hệ thống tính
   (ADR-0027).
7. **Bằng chứng không bị viết lại**: event/history/report/transition chỉ thêm;
   thay đổi nghiệp vụ và bản ghi audit luôn commit cùng transaction.

## 13. Việc còn mở

- Contract migration xóa vật lý các cột verification legacy của
  `employers_company` (đang giữ với DB default sau `employers.0044`).
