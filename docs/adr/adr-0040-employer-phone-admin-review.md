# ADR-0040: Xác minh SĐT NTD do admin duyệt qua Telegram khi không gửi được SMS

**Trạng thái:** Chấp nhận
**Ngày:** 03/12/2026
**Owner:** Backend `apps.employers` (phone challenge), frontend `verify-employer-account`, cổng quản trị
**Thay thế một phần:** [ADR-0039](adr-0039-firebase-phone-verification.md) (kênh Firebase)

## Bối cảnh

- SpeedSMS trả "sender not found" (tài khoản chưa có người gửi); các kênh SMS khác ở Việt
  Nam cần brandname và giấy phép công ty.
- Firebase Phone Auth (ADR-0039) chạy được với số thử, nhưng số thật bị Google trả
  `BILLING_NOT_ENABLED`: project phải gắn thẻ thanh toán (gói Blaze), chủ dự án không gắn
  được thẻ.
- Nhà tuyển dụng vẫn phải có số điện thoại đã xác minh mới được duyệt hồ sơ. Trước đây chỉ
  có lệnh `verify_employer_phone` trên máy chủ, và lệnh này từ chối chạy khi SMS bật.
- Dự án đã có bot Telegram (góp ý, cảnh báo bảo mật) gửi vào điện thoại chủ dự án.

## Quyết định

1. **Gỡ hẳn Firebase**: `@firebase/*`, `FIREBASE_*`, kiểm ID token (PyJWT), trường
   `firebase` trong API. Migration `employers.0018` vô hiệu yêu cầu kênh `firebase` còn mở và
   đổi `PhoneOtp.channel` thành `sms | admin_review`.
2. **Ba chế độ** (`phone_verification_mode` trong hồ sơ NTD): `sms` khi bật OTP;
   `admin_review` khi tắt OTP mà có bot Telegram và chat duyệt; `unavailable` khi không có gì,
   trang chỉ hiện hotline/email hỗ trợ.
3. **Admin duyệt qua Telegram**: NTD gửi yêu cầu (vẫn chặn số trùng, chờ 60 giây, hạn 24 giờ),
   bot nhắn vào chat duyệt kèm nút Xác minh/Từ chối. Admin gọi tới số đó xác nhận rồi bấm.
   Telegram gọi webhook `POST /api/public/webhooks/telegram/phone-review/`; webhook chỉ nhận
   khi header `X-Telegram-Bot-Api-Secret-Token` khớp `TELEGRAM_WEBHOOK_SECRET` và nút bấm
   trong đúng chat duyệt. Trang NTD hỏi trạng thái mỗi 10 giây.
4. **Một đường ghi**: nút Telegram, nút "Xác minh" ở chi tiết NTD trong cổng quản trị
   (`POST /api/admin/accounts/{id}/verify-phone/`, cần lý do) và lệnh CLI đều gọi
   `verify_phone_by_admin`, dùng được cả khi SMS bật; nhật ký ghi `source`
   `telegram`/`api`/`management_command`.

## Hệ quả

- NTD xác minh được số mà không cần nhà mạng hay thẻ thanh toán; đổi lại phải có người trực
  Telegram và gọi điện xác nhận, không tự động như OTP.
- Số điện thoại, email, tên NTD đi qua Telegram tới chat của quản trị viên (bên xử lý thứ
  ba), cần nêu trong chính sách quyền riêng tư.
- Ai bấm nút trong chat duyệt đều xác minh được: chat duyệt nên là chat riêng của quản trị
  viên, không phải nhóm đông người. Người bấm được ghi `telegram:<id>:@<username>`.
- Webhook dùng chung bot với góp ý/cảnh báo; chỉ nhận `callback_query`. Đổi domain hoặc
  secret thì chạy lại `manage.py set_telegram_webhook`.
- Khi có gateway SMS có brandname, bật `EMPLOYER_SMS_OTP_ENABLED` với provider `http`: trang
  tự quay về chế độ nhập mã, không sửa code.
