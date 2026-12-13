# Cấu hình tạo link Google Meet cho nhà tuyển dụng

Tính năng: NTD kết nối Google ở **Cài đặt › Kết nối tài khoản**, sau đó bấm **Tạo link Google Meet** trong form hẹn phỏng vấn. Quyết định thiết kế: [ADR-0047](../adr/adr-0047-google-meet-link.md).

## 1. Google Cloud Console (project `aiprocv`)

1. **APIs & Services › Library**: bật **Google Meet REST API**.
2. **Google Auth Platform › Branding**:
   - App home page: `https://procv.site`
   - Privacy policy: `https://procv.site/chinh-sach-bao-mat`
   - Terms of service: `https://tuyendung.procv.site/dieu-khoan-dich-vu`
   - Authorized domains: `procv.site` (đã xác minh trong Search Console).
3. **Data Access › Add or remove scopes**: thêm `https://www.googleapis.com/auth/meetings.space.created` (cùng `openid`, `email`).
4. **Clients**: mở OAuth client loại *Web application* đang dùng cho đăng nhập Google, thêm **Authorized redirect URIs**:
   - `https://procv.site/api/employer/integrations/google/callback/`
   - `http://localhost:5173/api/employer/integrations/google/callback/` (phát triển local, qua proxy Vite)
5. **Audience**:
   - *Testing*: chỉ tài khoản trong danh sách test user dùng được, refresh token hết hạn sau 7 ngày (NTD phải kết nối lại).
   - *In production* chưa xác minh: ai cũng dùng được nhưng thấy cảnh báo "Google hasn't verified this app", tối đa 100 người dùng.
   - Bỏ cảnh báo: gửi xác minh (Verification Center) kèm trang chính sách bảo mật và video quay luồng kết nối Google + tạo link.

## 2. Biến môi trường backend

| Biến | Bắt buộc | Ghi chú |
| --- | --- | --- |
| `OAUTH_GOOGLE_CLIENT_ID`, `OAUTH_GOOGLE_CLIENT_SECRET` | có | Dùng chung với đăng nhập Google |
| `GOOGLE_INTEGRATION_TOKEN_ENCRYPTION_KEY` | production | Fernet key riêng: `python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"`. Thiếu thì tính năng tự ẩn; không được trùng secret khác |
| `GOOGLE_INTEGRATION_REDIRECT_URI` | không | Mặc định `{FRONTEND_URL}/api/employer/integrations/google/callback/`; production phải HTTPS |
| `GOOGLE_INTEGRATION_HTTP_TIMEOUT_SECONDS` | không | Mặc định 10 |

Đổi key mã hóa làm mọi kết nối hiện có không đọc được: NTD sẽ được mời kết nối lại.

## 3. Kiểm tra sau khi deploy

1. Đăng nhập cổng NTD › Cài đặt › Kết nối tài khoản › **Kết nối Google**, cấp quyền tạo phòng Meet.
2. Mở hẹn phỏng vấn, chọn **Trực tuyến**, bấm **Tạo link Google Meet**: ô link nhận `https://meet.google.com/xxx-xxxx-xxx`.
3. Mở link bằng một tài khoản Google khác: vào thẳng phòng, không phải "xin vào".
4. Lỗi `google_meet_unavailable`: kiểm tra Meet REST API đã bật và scope đã khai ở mục 1.
