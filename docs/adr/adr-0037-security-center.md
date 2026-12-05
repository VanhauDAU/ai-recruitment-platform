# ADR-0037: Trung tâm bảo mật quản trị

**Trạng thái:** Chấp nhận (đang triển khai theo giai đoạn)
**Ngày:** 02/12/2026
**Owner:** Bảo mật (`apps/security`, `apps/accounts`)
**Sửa một phần:** [ADR-0016](adr-0016-remove-two-factor-auth.md) (TOTP trở lại, chỉ cho admin),
[ADR-0033](adr-0033-portal-session-policy.md) (mức AAL3 của cổng admin cần TOTP)

## Bối cảnh

Lớp bảo vệ đã có khá đủ nhưng nằm rải rác và chỉ phản ứng, không phát hiện:

- Đăng nhập thành công/thất bại không được lưu (bộ đếm backoff chỉ nằm trong Redis), nên không
  truy vết được một vụ dò mật khẩu hay credential stuffing.
- `AdminAccessAuditLog` không có IP/User-Agent, không có hạn lưu, chỉ lọc theo `action`, và
  ai có quyền SQL thì sửa được mà không để lại dấu vết.
- Không có cảnh báo, không chặn IP trong ứng dụng.
- Cổng admin chỉ có mật khẩu; kiểm tra Cloudflare Access tự tắt khi thiếu biến môi trường,
  trong khi ADR-0033 xếp cổng này vào AAL3.
- Phiên, nhật ký và lịch sử đăng nhập chỉ là tab trong "Tài khoản của tôi".

## Quyết định

1. **Giữ hai cấp quản trị** (ADR-0018). "Kiểm soát truy cập" siết cách vào hệ thống (TOTP,
   reauth, quy tắc IP, ma trận quyền chỉ đọc sinh từ code), không dựng lại RBAC.
2. **App `apps/security`** giữ sự kiện, cảnh báo và quy tắc IP. Nơi phát sự kiện không phụ
   thuộc app này: chúng gọi `common.security.signals.emit_security_event(kind, …)`, receiver của
   `apps.security` ghi `SecurityEvent`. Lỗi của receiver chỉ được log, không làm hỏng request.
3. **`SecurityEvent` chỉ thêm.** Đăng nhập sai lưu HMAC của email (`identifier_hash`), không lưu
   email thô. Quốc gia lấy từ header `CF-IPCountry`. Throttle và 403 ở `/api/admin/` được gộp
   trùng theo cửa sổ để không tự làm phình bảng. Hạn lưu `SECURITY_EVENT_RETENTION_DAYS`
   (mặc định 180 ngày).
4. **Nhật ký quản trị bất biến và nối chuỗi băm.** Mỗi dòng mang IP, User-Agent, `sid` (đọc từ
   request hiện tại qua `common.http.request_context`), `prev_hash` và `row_hash` (SHA-256).
   Chèn tuần tự bằng `pg_advisory_xact_lock`. `save()` trên dòng cũ và `delete()` của model
   đều báo lỗi; chỉ tác vụ dọn theo `ADMIN_AUDIT_RETENTION_DAYS` (mặc định 730 ngày) xóa bằng
   queryset, luôn từ đầu chuỗi. `manage.py verify_audit_chain` chỉ ra dòng bị sửa hoặc mất.
   Chuỗi không chống được việc xóa cả phần đuôi; mục tiêu là phát hiện sửa lén.
5. **TOTP bắt buộc cho admin** (GĐ3), ứng viên và NTD không đổi. Production bắt buộc cấu hình
   Cloudflare Access, chỉ bỏ qua khi khai báo tường minh.

   Cập nhật 05/12/2026: production đã bỏ Cloudflare Access (xóa application trên Zero
   Trust, để trống `CLOUDFLARE_ACCESS_TEAM_DOMAIN`/`CLOUDFLARE_ACCESS_AUD`, đặt
   `CLOUDFLARE_ACCESS_OPTIONAL=True`). Lý do: TOTP bắt buộc đã là lớp MFA của admin, còn
   Access buộc thêm email từng quản trị viên mới vào policy nên lời mời không tự dùng
   được. Còn lại: mật khẩu, TOTP, xác thực lại, giới hạn tần suất, quy tắc IP và cảnh
   báo. Mã kiểm JWT (`apps/accounts/services/cf_access.py`) giữ nguyên để bật lại.
6. **Cảnh báo** đi qua thông báo realtime trong app cho superuser và Telegram (chỉ mức cao).
7. **Một mục sidebar "Bảo mật & dữ liệu"** (`/quan-tri/bao-mat/<mục>`), bên trong có menu mục như
   Cấu hình hệ thống: Giám sát (tổng quan, cảnh báo, phiên), Kiểm toán (nhật ký), Truy cập (quản trị
   viên + TOTP, lời mời, quy tắc IP, ma trận quyền, chính sách), Dữ liệu cá nhân (yêu cầu, lịch sử truy
   cập). Badge = cảnh báo đang mở + yêu cầu dữ liệu đang chờ. Mục chỉ dành cho superuser được ẩn ngay
   trong trang. Quản trị viên và lời mời không còn là tab ở trang Người dùng. "Cấu hình hệ thống" là mục đơn.

## Lộ trình

| GĐ | Nội dung |
|---|---|
| 1 | `SecurityEvent`, audit nối chuỗi băm + lọc/xuất CSV + hạn lưu, trang Nhật ký kiểm toán, sidebar |
| 2 | Luật phát hiện, `SecurityAlert`, quy tắc IP (middleware), kênh cảnh báo |
| 3 | TOTP bắt buộc cho admin, reauth thao tác nhạy cảm, trang Kiểm soát truy cập |
| 4 | Phiên & thiết bị toàn hệ thống, thu hồi theo cổng, email đăng nhập thiết bị mới |
| 5 | Tổng quan bảo mật (posture), nhật ký truy cập dữ liệu cá nhân |
| 6 | Hardening hạ tầng: nginx `limit_req`, CSP enforce, compose, Redis, sudo deploy, SAST/scan image |

## Hệ quả

- Mỗi lần đăng nhập ghi thêm một dòng `SecurityEvent`; mỗi dòng audit thêm một lần khóa
  advisory và một truy vấn đọc `row_hash` cuối.
- Dòng audit cũ (trước migration `accounts.0008`) không có hash và được `verify_audit_chain`
  bỏ qua.
- Đổi mật khẩu phát token mới qua `start_session` nên cũng sinh một sự kiện `login_success`.
- Test hay code nào sửa dòng audit qua `save()` sẽ lỗi; dữ liệu test cần đổi thời gian thì
  dùng `queryset.update()`.
