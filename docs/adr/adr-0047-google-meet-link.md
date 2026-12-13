# ADR-0047: Tạo link Google Meet bằng tài khoản Google của nhà tuyển dụng

**Trạng thái:** Chấp nhận
**Ngày:** 13/12/2026

## Bối cảnh

Hẹn phỏng vấn trực tuyến (ADR-0035, ADR-0043) bắt NTD tự mở Google Meet, tạo phòng rồi dán link vào ô "Link họp". Việc này chậm và hay dán nhầm link cũ. NTD cần một nút tạo phòng Meet ngay trong form hẹn, sau khi kết nối tài khoản Google một lần ở **Cài đặt › Kết nối tài khoản** (`/cai-dat/tich-hop`).

## Quyết định

1. **Chỉ tạo phòng bằng Meet REST API `spaces.create`**, xin đúng một quyền `https://www.googleapis.com/auth/meetings.space.created` (cộng `openid email` để biết tài khoản nào đã kết nối). Không dùng Calendar API: tạo sự kiện lịch phải xin `calendar.events`, phải đồng bộ khi đổi giờ/hủy/kết thúc buổi, trong khi ProCV đã gửi thông báo và file `.ics` cho ứng viên.
2. **Phòng mở (`accessType: OPEN`)** để ứng viên không phải "xin vào"; Google từ chối cấu hình này (HTTP 400) thì tạo phòng với cấu hình mặc định.
3. **App riêng `apps/integrations`**, model `GoogleConnection` (một kết nối mỗi tài khoản NTD). OAuth theo cùng cách với kết nối mạng xã hội của chiến dịch (ADR-0025): `state` ký bằng `django.core.signing` + nonce dùng một lần trong cache 10 phút, callback backend `GET /api/employer/integrations/google/callback/` chuyển về trang Kết nối tài khoản với `?google=connected|denied|expired|scope_missing|provider`.
4. **Chỉ lưu refresh token, mã hóa Fernet** bằng key riêng `GOOGLE_INTEGRATION_TOKEN_ENCRYPTION_KEY`; access token chỉ giữ trong cache (đã mã hóa) tới trước lúc hết hạn 60 giây. Google trả `invalid_grant` thì kết nối chuyển `expired`, API trả `google_reconnect_required` để giao diện mời kết nối lại.
5. **Ngắt kết nối = thu hồi ở Google + xóa hàng.** Yêu cầu xóa dữ liệu của NTD (`apps.privacy`) cũng gọi `disconnect`. Link Meet đã gửi cho ứng viên vẫn dùng được.
6. **Dùng chung OAuth client đăng nhập Google** (`OAUTH_GOOGLE_CLIENT_ID/SECRET`, project Google Cloud `aiprocv`). Tính năng tự ẩn (`available=false`) khi chưa có client, hoặc khi production chưa đặt key mã hóa, nên deploy không vỡ khi thiếu biến môi trường.

## Hệ quả

- API mới (cổng NTD, `IsEmployer`): `GET/DELETE /api/employer/integrations/google/`, `POST .../authorize/`, `GET .../callback/`, `POST .../meet-links/` (throttle `google_meet_link` 30/giờ).
- Scope `meetings.space.created` thuộc loại *Sensitive*: ứng dụng chưa qua xác minh của Google sẽ hiện cảnh báo "Google hasn't verified this app" và giới hạn 100 người dùng. Xác minh cần trang chính sách bảo mật công khai (`/chinh-sach-bao-mat`, có mục dữ liệu Google và cam kết Limited Use) và video luồng cấp quyền.
- Cấu hình Google Cloud Console và biến môi trường: [tich-hop-google-meet.md](../06-deployment/tich-hop-google-meet.md).
