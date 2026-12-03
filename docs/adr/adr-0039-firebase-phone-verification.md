# ADR-0039: Xác thực số điện thoại NTD qua Firebase Phone Auth, bỏ bước nhập lại mật khẩu

**Trạng thái:** Thay thế một phần bởi [ADR-0040](adr-0040-employer-phone-admin-review.md):
kênh Firebase đã gỡ cùng ngày (Google không gửi SMS thật khi project chưa gắn thanh toán);
quyết định 2 (bỏ nhập lại mật khẩu) và 3 (chặn số trùng từ bước gửi) vẫn giữ.
**Ngày:** 03/12/2026
**Owner:** Backend `apps.employers` (phone challenge), frontend `verify-employer-account`
**Sửa một phần:** hạ tầng SMS ER-6A ([nha-cung-cap-sms.md](../06-deployment/nha-cung-cap-sms.md))

## Bối cảnh

- Production bật SMS với SpeedSMS nhưng mọi lượt gửi đều thất bại: SpeedSMS trả
  `{"status":"error","message":"sender not found"}` cho cả `sms_type` 4 (Verify/Notify) và 2,
  tức tài khoản chưa được gán người gửi. Lỗi không có `code` nên log chỉ còn `provider_rejected`.
- Ở Việt Nam, gần như mọi kênh SMS (eSMS, Twilio, AWS, Vonage) bắt đăng ký brandname và mẫu tin
  kèm giấy phép kinh doanh có dấu công ty, xét duyệt 2–6 tháng. Đồ án không có pháp nhân.
- Firebase Phone Auth do Google gửi SMS, không cần brandname, có số điện thoại thử với mã cố định.
- Trước khi gửi mã, NTD phải nhập lại mật khẩu; tài khoản Google chưa có mật khẩu bị dẫn đi đặt
  mật khẩu trước. Bước này làm luồng dài mà không thêm bảo đảm: chính mã SMS mới là bằng chứng sở
  hữu số.
- Số đã thuộc NTD khác chỉ bị chặn sau khi nhập đúng mã (chống dò số). Hệ quả: vẫn tốn một tin SMS
  và chủ thật của số nhận tin rác mỗi khi người khác nhập số của họ.

## Quyết định

1. **Thêm kênh `firebase` cho `PhoneOtp`** (cột `channel`, mặc định `sms`), chọn bằng
   `EMPLOYER_SMS_PROVIDER=firebase` cùng `FIREBASE_PROJECT_ID`, `FIREBASE_WEB_API_KEY`,
   `FIREBASE_AUTH_DOMAIN`. Backend vẫn giữ yêu cầu xác thực, thời gian chờ 60 giây, TTL 10 phút,
   5 lần thử, nhật ký sự kiện; chỉ đổi người gửi và kiểm mã.
   - `send-otp` tạo challenge `sent` không có OTP, không qua Celery, trả cấu hình web Firebase
     (không phải bí mật) để frontend khỏi cần biến môi trường riêng.
   - Trình duyệt tải lười `@firebase/app` + `@firebase/auth`, reCAPTCHA ẩn,
     `signInWithPhoneNumber`, xác nhận mã, lấy ID token rồi xóa tài khoản Firebase (phiên lưu trong
     bộ nhớ).
   - `verify` nhận `firebase_id_token`. Server kiểm chữ ký bằng JWKS của Google (PyJWT
     `PyJWKClient`, cache 1 giờ), `aud`/`iss` đúng project, `phone_number` trùng số của challenge,
     `auth_time` không sớm hơn lúc tạo challenge (chống dùng lại token cũ). Sai là một lần thử sai;
     Google không phản hồi trả `503 PHONE_PROVIDER_UNAVAILABLE`, không tính lượt.
   - Gỡ adapter `speedsms` (cùng `EMPLOYER_SMS_SPEEDSMS_TYPE`, `EMPLOYER_SMS_CONTENT_TEMPLATE`);
     adapter `http` trung lập giữ lại cho gateway có brandname sau này.
2. **Bỏ bước nhập lại mật khẩu** khi gửi mã: phiên đăng nhập là đủ. Gỡ hộp mật khẩu, hộp "đặt mật
   khẩu trước" ở checklist và bảng tin, mã lỗi `PHONE_REAUTH_*`.
3. **Chặn số đã thuộc NTD khác ngay ở bước gửi mã** (`409 PHONE_UNAVAILABLE`, không tạo
   challenge, không gửi SMS); bước xác nhận vẫn kiểm lại để chặn hai người xác thực cùng lúc.

## Hệ quả

- NTD xác thực được số mà không cần brandname; buổi demo dùng số thử của Firebase.
- Google là bên xử lý số điện thoại (cần nêu trong chính sách quyền riêng tư). Tài khoản Firebase
  bị xóa ngay sau khi lấy token, ProCV vẫn chỉ lưu số đã mã hóa như trước.
- Có thể dò xem một số đã được NTD khác xác thực hay chưa (câu báo lỗi chung, có giới hạn tần
  suất). Chấp nhận vì số liên hệ NTD vốn công khai trên tin tuyển dụng, và cái giá của cách cũ
  (tin rác tới chủ số, tốn SMS) lớn hơn.
- Bỏ hỏi mật khẩu nên phiên bị lộ có thể đổi số đã xác thực; số cũ vẫn giữ tới khi số mới nhập
  đúng mã, và người dùng vẫn phải có SMS của số mới.
- SDK Firebase (~36 KiB gzip) nằm trong chunk riêng, chỉ tải khi bấm gửi mã; bundle khởi tạo
  không đổi.
- Việc của Ops: tạo project Firebase, bật Phone, thêm authorized domains (`procv.site`,
  `tuyendung.procv.site`, `localhost`), giới hạn vùng SMS chỉ Việt Nam, thêm số thử, có thể cần gói
  Blaze và cảnh báo ngân sách.
