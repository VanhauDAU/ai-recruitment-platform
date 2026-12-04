# Chuỗi giao diện vi/en (Paraglide, ADR-0023)

Mỗi thư mục lá có `vi.json` (gốc) và `en.json` cùng bộ khóa. Paraglide gộp tất cả
thành một không gian khóa phẳng (`m.<khóa>()`), nên chuyển khóa giữa các tệp không
phải sửa `src/`. **Tiền tố khóa quyết định tệp:**

| Thư mục | Tiền tố khóa | Dùng ở |
| --- | --- | --- |
| `shared/common` | `common_`, `api_`, `auth_`, `session_`, `title_`, `notification_` | mọi cổng |
| `shared/ui` | `ui_`, `mascot_`, `banner_` | `shared/ui`, design system |
| `shared/entities` | `job_`, `application_`, `campaign_`, `company_`, `employer_profile_`, `location_`, `fit_` | `entities/*` |
| `shared/account` | `account_` | đăng nhập, mật khẩu, phiên — mọi cổng |
| `shared/legal` | `cookie_`, `privacy_` | chính sách cookie, quyền riêng tư |
| `shared/connect` | `connect_` | ProCV Connect (ứng viên + NTD) |
| `candidate` | `candidate_`, `company_follow_`, `company_jobs_` | cổng ứng viên |
| `employer/marketing` | `marketing_` | trang giới thiệu NTD |
| `employer/account` | `employer_account_` | tài khoản NTD |
| `employer/company` | `employer_company_` | hồ sơ công ty |
| `employer/job` | `employer_job_` | tin tuyển dụng |
| `employer/campaign` | `employer_campaign_` | chiến dịch |
| `employer/workspace` | `employer_workspace_`, `employer_page_` | bảng điều khiển, hồ sơ ứng tuyển |
| `employer/interview` | `interview_`, `review_` | lịch phỏng vấn, đánh giá |
| `admin` | `admin_` | cổng quản trị |

Thêm thư mục mới thì khai trong `project.inlang/settings.json` (`pathPattern`).
`npm run check:i18n` kiểm vi/en khớp khóa và tham số.
