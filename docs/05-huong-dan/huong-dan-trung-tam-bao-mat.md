# Hướng dẫn dùng và kiểm thử Trung tâm bảo mật

Tài liệu cho người vận hành và người kiểm thử trên máy local (Docker Compose). Thiết kế và lý do: [ADR-0037](../adr/adr-0037-security-center.md).

## 1. Bản đồ giao diện

Mọi thứ nằm trong **một** mục sidebar: **Bảo mật & dữ liệu** (`/quan-tri/bao-mat`). Bên trong có menu mục như trang Cấu hình hệ thống. Badge trên sidebar là tổng số cảnh báo đang mở và yêu cầu dữ liệu đang chờ.

| Khu | Mục | Ai thấy | Dùng để |
|---|---|---|---|
| Giám sát | Tổng quan bảo mật | superuser | Chỉ số 24 giờ, biểu đồ 14 ngày, checklist cấu hình còn thiếu |
| | Cảnh báo mối đe dọa | superuser | Xử lý cảnh báo do hệ thống tự phát hiện |
| | Phiên & thiết bị | superuser | Xem ai đang đăng nhập, thu hồi phiên, đăng xuất toàn cổng |
| Kiểm toán | Nhật ký kiểm toán | mọi admin | Admin thường xem thao tác của mình; superuser xem toàn hệ thống, xuất CSV, xem sự kiện đăng nhập |
| Truy cập | Kiểm soát truy cập | superuser | Quản trị viên và người đang được mời (mời, gửi lại, thu hồi, đặt lại TOTP), quy tắc IP, ma trận quyền, chính sách |
| Dữ liệu cá nhân | Yêu cầu dữ liệu | mọi admin | Xử lý yêu cầu xóa tài khoản / xuất dữ liệu (hạn 72 giờ) |
| | Truy cập dữ liệu cá nhân | mọi admin | Ai đã xem/xuất dữ liệu cá nhân của ai |

Link cũ (`/quan-tri/yeu-cau-du-lieu-ca-nhan`, `/quan-tri/tai-khoan?tab=admin|invitations`) tự chuyển về đúng mục mới.

Mỗi loại tài khoản quản lý ở **đúng một chỗ**: ứng viên ở nhóm **Ứng viên** (`/quan-tri/tai-khoan`), nhà tuyển dụng ở **Doanh nghiệp**, quản trị viên ở **Bảo mật & dữ liệu → Kiểm soát truy cập**.

## 2. Chuẩn bị môi trường local

```bash
docker compose up -d
```

- **Email chạy ở chế độ console.** Nếu `backend/.env` đặt `EMAIL_BACKEND=django.core.mail.backends.console.EmailBackend`, email (lời mời quản trị, thiết bị mới, đặt lại mật khẩu) **không gửi ra ngoài** mà in vào log worker. Xem bằng:

  ```bash
  docker compose logs worker --since 10m | grep -o "http[^ \"]*loi-moi[^ \"\\\\]*"
  ```

  Log là JSON nên khi copy dễ dính `\n` vào cuối token. Cách chắc ăn để lấy link lời mời quản trị còn hiệu lực:

  ```bash
  docker compose exec backend python manage.py admin_invitation_link <email-được-mời>
  ```

  Muốn gửi thật: để trống `EMAIL_BACKEND=` (khi có `EMAIL_HOST_USER` sẽ dùng SMTP) rồi `docker compose restart backend worker`.
- **TOTP bắt buộc cho admin** (`ADMIN_MFA_REQUIRED=True`). Cần một app xác thực trên điện thoại: Google Authenticator, Microsoft Authenticator, 1Password…
- **Telegram (tuỳ chọn):** đặt `TELEGRAM_BOT_TOKEN` và `SECURITY_TELEGRAM_CHAT_ID` trong `backend/.env`, rồi restart backend và worker.

## 3. Kiểm thử từng phần

### 3.1 Đăng nhập admin với TOTP

1. Mở `/quan-tri/dang-nhap`, nhập email và mật khẩu admin.
2. Lần đầu, màn **Bật xác thực hai bước** hiện mã QR. Quét bằng app, nhập mã 6 số.
3. Màn **Lưu mã dự phòng** hiện 10 mã. Bấm **Tải xuống (.txt)** hoặc **Sao chép tất cả**, rồi **Tôi đã lưu, tiếp tục**.
4. Đăng xuất, đăng nhập lại: lần này chỉ cần nhập mã 6 số.

Kiểm tra thêm:

- Nhập lại đúng mã vừa dùng: bị từ chối (chống dùng lại).
- Nhập sai 5 lần: phải đăng nhập lại từ đầu.
- Nhập một mã dự phòng: vào được, và mã đó không dùng lại được nữa.
- **Tài khoản của tôi → Bảo mật** hiển thị "Đang bật · còn N mã dự phòng"; nút **Tạo lại mã dự phòng** cần mã TOTP hiện tại.
- Mất điện thoại: superuser vào **Kiểm soát truy cập → Quản trị viên → Đặt lại TOTP**, hoặc chạy lệnh:

  ```bash
  docker compose exec backend python manage.py reset_admin_mfa <email> --reason "mất điện thoại"
  ```

### 3.2 Xác thực lại trước thao tác nhạy cảm

Các thao tác **Xuất CSV** nhật ký, đổi **Cấu hình hệ thống**, thêm/gỡ **quy tắc IP**, **Đặt lại TOTP**, **Đăng xuất toàn cổng** và **thu hồi mọi phiên từ một IP** đòi mã TOTP nếu lần xác thực gần nhất đã quá 10 phút.

Cách thử: đăng nhập, đợi hơn 10 phút (hoặc đặt `ADMIN_REAUTH_MAX_AGE_MINUTES=1` rồi restart backend), bấm **Xuất CSV**. Hộp **Xác thực lại** hiện ra; nhập mã xong thì file tự tải, không cần bấm lại.

### 3.3 Mời quản trị viên

1. **Kiểm soát truy cập → Quản trị viên → Mời quản trị viên**: nhập email, họ tên, lý do. Người được mời hiện ngay trong danh sách với trạng thái **Chờ nhận lời mời**.
2. Lấy link bằng `manage.py admin_invitation_link <email>` (mục 2), mở ở cửa sổ ẩn danh, đặt mật khẩu.
   Mỗi lần **Gửi lại** hoặc **Thu hồi**, link cũ hết hiệu lực: luôn dùng link mới nhất.
3. Người mới đăng nhập sẽ phải đăng ký TOTP ngay; trạng thái chuyển sang **Đang hoạt động**.
4. **Thu hồi** lời mời của người chưa từng kích hoạt: tài khoản chờ bị xóa khỏi danh sách (lịch sử vẫn trong nhật ký). Nếu là cựu quản trị viên được mời lại, tài khoản chỉ bị khóa.
5. Bấm tên một quản trị viên để mở chi tiết; nút quay lại đưa về đúng trang Kiểm soát truy cập.

### 3.4 Nhật ký kiểm toán

- Làm vài thao tác quản trị (đổi một cấu hình, duyệt một yêu cầu…), mở **Nhật ký kiểm toán**: mỗi dòng có thời điểm, người làm, đối tượng, IP và thiết bị. Bấm vào dòng để xem chi tiết.
- Lọc theo thao tác, khoảng ngày; chuyển **Toàn hệ thống / Của tôi**.
- Tab **Sự kiện bảo mật** (superuser) liệt kê đăng nhập đúng/sai, bị throttle, bị từ chối quyền…
- Kiểm tra chuỗi băm chống sửa:

  ```bash
  docker compose exec backend python manage.py verify_audit_chain
  ```

  Thử sửa lén một dòng bằng SQL rồi chạy lại: lệnh báo đúng dòng bị sửa.

### 3.5 Cảnh báo mối đe dọa

Muốn tạo cảnh báo mà không làm khoá IP thật của máy mình, giả lập sự kiện từ một IP giả:

```bash
docker compose exec backend python manage.py shell -c "
from common.security.signals import emit_security_event
class R: META = {'REMOTE_ADDR': '203.0.113.9', 'HTTP_USER_AGENT': 'attack-test', 'HTTP_CF_IPCOUNTRY': 'US'}
for i in range(20):
    emit_security_event('login_failed', request=R(), identifier=f'victim{i}@example.com', portal='candidate')
"
```

Kết quả mong đợi:

- Mục **Cảnh báo mối đe dọa** có cảnh báo **"Một IP thử nhiều tài khoản"** mức Cao, và badge trên sidebar tăng ngay (realtime).
- **Kiểm soát truy cập → Quy tắc IP** có dòng chặn tự động `203.0.113.9` trong 60 phút.
- Nếu đã cấu hình Telegram, nhóm chat nhận tin kèm link mở thẳng cảnh báo.
- Trong chi tiết cảnh báo: thử **Tiếp nhận**, **Đã xử lý** (kèm ghi chú), **Nâng thành sự cố** (hiện hạn thông báo 72 giờ). Mỗi bước có một dòng trong nhật ký.

Các luật khác:

| Luật | Cách thử |
|---|---|
| Dò mật khẩu một tài khoản | 10 lần `login_failed` cùng `identifier` |
| Phát lại refresh token | `emit_security_event('refresh_reuse', user=<user>)` |
| Admin đăng nhập nơi lạ | Đăng nhập admin hai lần từ hai IP khác nhau, hoặc với `HTTP_CF_IPCOUNTRY` khác `VN` |

**Lưu ý:** đừng thử credential stuffing bằng cách đăng nhập sai thật 20 lần từ trình duyệt. Luật sẽ chặn chính IP Docker của bạn (khoảng 172.x) trong 60 phút. Lỡ bị chặn thì gỡ bằng:

```bash
docker compose exec backend python manage.py shell -c "from apps.security.models import IPRule; IPRule.objects.filter(source='auto').delete()"
```

### 3.6 Quy tắc IP

- **Chặn:** thêm `198.51.100.0/24`, thời hạn 1 giờ. Request từ dải đó nhận 403 `ip_blocked`.
- **Cho phép vào quản trị:** chỉ cần có một quy tắc loại này là API quản trị chỉ nhận IP trong các dải đã khai. Hệ thống không cho bạn tạo hay gỡ quy tắc nào khiến chính bạn bị khóa ngoài.
- Gỡ quy tắc: nút **Gỡ** trên dòng (cần TOTP).

### 3.7 Phiên & thiết bị

1. Đăng nhập một tài khoản ứng viên ở trình duyệt khác. Phiên mới xuất hiện ở mục **Phiên & thiết bị**, có thiết bị, IP và quốc gia.
2. Bấm **Thu hồi**: thao tác tiếp theo ở trình duyệt kia bị đẩy về trang đăng nhập.
3. **Đăng xuất toàn cổng**: chọn cổng, ghi lý do, nhập TOTP. Mọi tài khoản của cổng đó bị đăng xuất, trừ bạn.
4. **Email thiết bị mới:** ứng viên đã có lịch sử đăng nhập, rồi đăng nhập bằng một trình duyệt khác. Email "Đăng nhập … từ thiết bị mới" xuất hiện trong log worker.

### 3.8 Dữ liệu cá nhân

- Mở chi tiết một tài khoản ứng viên, bấm **xem dữ liệu nhạy cảm**. Mục **Truy cập dữ liệu cá nhân** ghi lại ai xem, dữ liệu gì, của ai, lúc nào.
- Nhà tuyển dụng tải PDF CV hoặc xuất Excel hồ sơ ứng tuyển cũng được ghi; superuser thấy toàn bộ.
- Mục **Yêu cầu dữ liệu**: ứng viên gửi yêu cầu xóa/xuất dữ liệu ở **Cài đặt bảo mật**, admin xử lý ở đây.

### 3.9 Tổng quan bảo mật

Sau các bước trên, mục **Tổng quan bảo mật** phản ánh số đăng nhập sai, số cảnh báo, số request bị chặn và số phiên. **Cấu hình bảo mật** đánh dấu **Cần xử lý** cho mục còn thiếu, ví dụ admin chưa đăng ký TOTP, Telegram chưa cấu hình hay ClamAV đang tắt.

## 4. Phần chỉ kiểm được trên production (GĐ6)

| Hạng mục | Cách kiểm |
|---|---|
| Giới hạn tần suất ở nginx | Gọi dồn `curl` vào `/api/auth/…` phải nhận 429. Image dev không dùng nginx prod |
| CSP | Header `Content-Security-Policy-Report-Only` (mặc định) hoặc `Content-Security-Policy` khi build với `CSP_MODE=enforce` |
| Redis mật khẩu, `cap_drop`, `no-new-privileges` | `docker inspect` trên VPS |
| Bandit, semgrep, trivy, zizmor | Chạy trong workflow `security-ci` trên GitHub |
| Chặn mật khẩu đã lộ (HIBP) | Đăng ký với mật khẩu như `Password123!` bị từ chối khi `PASSWORD_BREACH_CHECK_ENABLED=True` |
