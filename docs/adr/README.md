# Quyết định kiến trúc (ADR)

Mỗi ADR ghi một quyết định có tác động lâu dài, gồm bối cảnh, lựa chọn đã cân nhắc
và hệ quả. ADR không sửa nội dung sau khi chấp nhận. Khi quyết định thay đổi,
viết ADR mới và cập nhật cột "Thay thế bởi" ở bảng dưới.

## Danh sách

| Số | Quyết định | Trạng thái | Thay thế bởi |
| --- | --- | --- | --- |
| [0012](adr-0012-job-services-architecture.md) | Vòng đời tin và dịch vụ gia tăng tuyển dụng | Thay thế một phần | 0014 (duyệt tin), 0015 (dịch vụ), 0030 (§2.5 thứ tự và nhãn) |
| [0013](adr-0013-public-companies-api.md) | API công khai cho danh bạ công ty | Chấp nhận | |
| [0014](adr-0014-job-post-moderation.md) | Hậu kiểm tin tuyển dụng thay cho duyệt trước | Chấp nhận | |
| [0015](adr-0015-remove-commercial-services.md) | Gỡ dịch vụ thương mại và yêu cầu tư vấn | Chấp nhận | |
| [0016](adr-0016-remove-two-factor-auth.md) | Gỡ xác thực hai bước (2FA/MFA) | Chấp nhận | |
| [0017](adr-0017-company-page.md) | Trang công ty công khai và quyền biên tập trang | Chấp nhận | |
| [0018](adr-0018-remove-admin-rbac.md) | Gỡ phân quyền theo phòng ban/chức danh, còn hai cấp quản trị | Chấp nhận | |
| [0019](adr-0019-job-effective-state.md) | Một trạng thái hiệu lực cho mỗi tin tuyển dụng | Chấp nhận | |
| [0020](adr-0020-campaign-lifecycle-and-distribution.md) | Vòng đời chiến dịch mở rộng và app `campaigns` | Chấp nhận | |
| [0021](adr-0021-campaign-facebook-page.md) | Đăng bài chiến dịch lên Facebook Page qua provider adapter | Chấp nhận | 0025 mở rộng sang nhiều mạng |
| [0022](adr-0022-backend-structure.md) | Cấu trúc backend: bố cục app, luật phụ thuộc, URL theo cổng | Chấp nhận | |
| [0023](adr-0023-i18n-vi-en.md) | Song ngữ vi/en cho cả ba cổng | Chấp nhận | |
| [0024](adr-0024-content-publish-without-review.md) | Nội dung admin tự soạn đi thẳng Nháp → Xuất bản | Chấp nhận | |
| [0025](adr-0025-campaign-social-networks.md) | Tự đăng bài chiến dịch lên nhiều mạng xã hội | Chấp nhận | |
| [0026](adr-0026-settings-contract.md) | Hợp đồng cấu hình hệ thống (SiteSetting) | Chấp nhận | |
| [0027](adr-0027-flash-badge-responsiveness.md) | Huy hiệu Sấm Chớp tính từ mức phản hồi thật | Chấp nhận | |
| [0028](adr-0028-realtime-notifications.md) | Thông báo thời gian thực qua WebSocket, hoàn tác 15 giây | Chấp nhận | |
| [0029](adr-0029-nearby-jobs-geo.md) | Việc làm gần bạn: tọa độ không PostGIS, geocoding qua adapter (Geoapify) | Chấp nhận | |
| [0030](adr-0030-fair-job-listing.md) | Thứ tự và nhãn tin tuyển dụng công bằng | Chấp nhận | |
| [0031](adr-0031-account-write-throttle.md) | Trần ghi theo tài khoản cho mọi API ghi | Chấp nhận | |
| [0032](adr-0032-procv-connect-messaging.md) | ProCV Connect: nhắn tin NTD ↔ ứng viên qua REST + WebSocket | Chấp nhận | |
| [0033](adr-0033-portal-session-policy.md) | Hạn phiên đăng nhập riêng theo cổng | Chấp nhận | |
| [0034](adr-0034-recruiter-application-deletion.md) | NTD xóa hẳn hồ sơ đã đóng, ứng viên giữ lịch sử | Chấp nhận | |
| [0035](adr-0035-interview-calendar.md) | Lịch phỏng vấn: người phỏng vấn cùng công ty, một luồng đặt lịch | Chấp nhận | Phần "không phiếu đánh giá" thay bởi 0042 |
| [0036](adr-0036-design-system.md) | Design system ProCV thay antd (Base UI + component tự sở hữu) | Chấp nhận | |
| [0037](adr-0037-security-center.md) | Trung tâm bảo mật quản trị: sự kiện bảo mật, audit nối chuỗi băm, TOTP admin | Chấp nhận | Sửa một phần 0016, 0033 |
| [0038](adr-0038-one-ui-library.md) | Một thư viện giao diện cho toàn frontend, cổng ứng viên giữ nhìn qua skin | Chấp nhận | Mở rộng 0036 |
| [0039](adr-0039-firebase-phone-verification.md) | Xác thực số điện thoại NTD qua Firebase Phone Auth, bỏ bước nhập lại mật khẩu | Thay thế một phần | Kênh Firebase thay bởi 0040 |
| [0040](adr-0040-employer-phone-admin-review.md) | Xác minh SĐT NTD do admin duyệt qua Telegram khi không gửi được SMS | Chấp nhận | Thay thế một phần 0039 |
| [0041](adr-0041-matching-vector-retention-halfvec.md) | Dọn tài liệu đối sánh của phiên bản cũ và lưu vector bằng halfvec | Chấp nhận | |
| [0042](adr-0042-interview-round-reviews.md) | Kết thúc sớm và đánh giá theo vòng phỏng vấn (mỗi người một phiếu, một luồng mời đánh giá, người nhận xem CV gốc) | Thay thế một phần | Mục 2, 4, 9 (`evaluators`) thay bởi 0043 |
| [0043](adr-0043-interview-flow-unification.md) | Thống nhất luồng phỏng vấn và đánh giá: người chấm là link cá nhân, phiếu Sàng lọc, hủy vòng khi hồ sơ đóng, bàn giao khi rời công ty, xuất Excel | Thay thế một phần | Thay thế một phần 0042; mục 7 thay bởi 0044; mục 6 thay bởi 0046 |
| [0044](adr-0044-interview-schedule-export.md) | Xuất lịch phỏng vấn 1 trang tính chuẩn A4 (Excel & PDF kèm mã QR, tách bàn giao phỏng vấn và điều phối HR) | Thay thế một phần | Thay thế mục 7 của 0043; mục 2–3, 6 thay bởi 0045 |
| [0045](adr-0045-one-hr-reviewers-by-email.md) | Một HR phụ trách mỗi tin, người chấm theo email (link cá nhân), trùng giờ cảnh báo toàn công ty, lịch công ty chỉ đọc, xuất theo người chấm | Chấp nhận | Thay thế một phần 0043, 0044 |
| [0046](adr-0046-company-leave-and-unlink.md) | NTD rời công ty (duyệt bởi owner / tự hoàn tất sau 72h), bàn giao hoặc tự đóng tin mở, siết cô lập `company_id` | Chấp nhận | Thay thế một phần mục 6 của 0043 |
| [0047](adr-0047-google-meet-link.md) | NTD kết nối Google để tạo link Google Meet (Meet REST API `spaces.create`, refresh token mã hóa) | Chấp nhận | |
| [0048](adr-0048-showcase-activity.md) | Dữ liệu mô phỏng hoạt động hằng ngày trên production (`apps.showcase`, `Company.is_showcase`, hộp thư mô phỏng, tin mô phỏng không lên Google) | Chấp nhận | |

## Vì sao không có 0001–0011

ADR-0001 đến ADR-0010 thuộc đợt đại tu 07/2026, nằm ở `docs/adr/` cũ. Commit
`327ae807` (24/07/2026) gỡ chúng cùng tài liệu refactor đã xong; file vẫn còn trong
lịch sử git. Hai quyết định còn hiệu lực đã được viết lại thành luật kiểm tự động:
ADR-0002 (mọi HTTP qua `shared/api`) nằm trong `npm run check:architecture`, còn
ADR-0010 (layout Django app) được [ADR-0022](adr-0022-backend-structure.md) thay thế.
Số 0011 không được dùng. Số thứ tự không dùng lại, để tham chiếu cũ trong commit và
CHANGELOG không trỏ nhầm sang quyết định khác.

## Viết ADR mới

1. Lấy số kế tiếp (hiện là 0048). Tên file `adr-NNNN-<slug-ngắn>.md`.
2. Bắt đầu bằng các dòng `**Trạng thái:**`, `**Ngày:**`, và `**Thay thế:**` nếu có.
3. Thêm một dòng vào bảng trên và link từ đặc tả hoặc tài liệu kiến trúc liên quan.
