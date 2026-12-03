# Xác thực SĐT nhà tuyển dụng: adapter SMS và quy trình bật thật (ER-6A)

## 1. Phạm vi và trạng thái

Tài liệu này mô tả hạ tầng provider-neutral và live workflow SMS. Code đã chuyển
endpoint/UI phone verification sang exact challenge; production vẫn tắt cho tới
khi hoàn tất gateway sandbox và rollout gate. Cụ thể:

- adapter `http` trung lập, cộng adapter `speedsms` (SpeedSMS.vn) gọi thẳng API của nhà cung cấp;
- kênh `firebase` (ADR-0039): trình duyệt nhờ Firebase Phone Auth gửi và kiểm mã, server
  chỉ kiểm ID token — xem mục "Kênh `firebase`" bên dưới;
- endpoint/UI dùng challenge ID; employer account PATCH không được đổi phone;
- production giữ `EMPLOYER_SMS_OTP_ENABLED=False` cho tới khi Product/Ops duyệt
  gateway, sender và template;
- khi flag tắt, dispatch SMS fail closed và không fallback email;
- account cũ không bị gắn marker, deadline, hold hoặc thay đổi phone proof;
- account mới, đổi số và self-reverify đều dùng SMS challenge; không còn email
  OTP fallback.

## 2. Boundary dữ liệu

`PhoneOtp` được mở rộng thành challenge có `public_id`, `purpose` và state
dispatch. Purpose chỉ gồm `initial_verification`, `phone_change`, `reverify`;
kênh OTP email cũ (`legacy_email`, cột plaintext `phone`) đã bị gỡ ở migration
`employers.0071` và không được dùng làm fallback.

Challenge SMS mới:

- chỉ nhận số di động Việt Nam và chuẩn hóa thành `+84[35789]xxxxxxxx`;
- mã hóa riêng destination và OTP bằng Fernet key dành cho SMS;
- lưu OTP hash bằng HMAC gắn với `challenge.public_id`, không dùng SHA-256 trần;
- Celery chỉ nhận `challenge_public_id`, không nhận phone, OTP hoặc ciphertext;
- dùng chính public ID làm idempotency key khi gọi adapter;
- xóa OTP ciphertext ngay khi provider nhận thành công;
- xóa toàn bộ phone/ciphertext/hash/provider message ID của challenge sau 30
  ngày.

`RecruiterProfile.verified_phone` chuyển sang nullable cho bản ghi mới nhưng
migration không backfill/normalize dữ liệu cũ. Migration chỉ vô hiệu OTP legacy
chưa dùng và còn hạn tại thời điểm cutover; `verified_phone` và
`phone_verified_at` hiện hữu giữ nguyên.

`EmployerPhoneVerificationEvent` là evidence append-only, không chứa phone,
OTP, ciphertext, hash hoặc provider response. Event giữ 730 ngày (xấp xỉ 24
tháng), sau đó retention task mới được phép xóa.

## 3. Hợp đồng HTTP trung lập

Live API contract:

- `POST /api/employer/phone/send-otp/` nhận `phone` (không hỏi lại mật khẩu từ
  ADR-0039), trả `202` với trạng thái challenge redacted, `channel` và với kênh
  `firebase` thêm cấu hình web Firebase;
- `GET /api/employer/phone/challenges/{public_id}/` chỉ actor sở hữu được poll;
- `POST /api/employer/phone/verify/` nhận exact `challenge_id` cùng `code` (kênh
  `sms`) hoặc `firebase_id_token` (kênh `firebase`);
- cooldown 60 giây, TTL 10 phút, tối đa năm lần sai; resend vô hiệu challenge
  active cũ;
- số đã được NTD khác xác thực bị từ chối ngay ở `send-otp` (`409
  PHONE_UNAVAILABLE`, không tạo challenge, không gửi SMS) và được kiểm lại sau khi
  mã đúng trong transaction.

Adapter `http` gửi request provider như sau:

Adapter `http` gửi `POST` tới `EMPLOYER_SMS_ENDPOINT_URL`:

```http
Authorization: Bearer <EMPLOYER_SMS_API_TOKEN>
Content-Type: application/json
Idempotency-Key: <challenge_public_id>
```

```json
{
  "to": "+84912345678",
  "sender": "<approved-sender>",
  "template_id": "<approved-template>",
  "template_parameters": {
    "code": "123456",
    "ttl_minutes": "10"
  }
}
```

Gateway adapter nội bộ phải trả response 2xx:

```json
{"message_id": "opaque-provider-message-id"}
```

HTTP `429` và `5xx` là lỗi tạm thời; timeout/connection error cũng retry tối đa
ba lần với backoff, đồng thời global dispatch budget là bốn lần kể cả recovery
sau worker crash. Adapter không follow redirect để tránh gửi token/phone/OTP sang
host khác. Các lỗi `4xx`, payload response sai hoặc cấu hình sai là lỗi terminal.
Lần retry cuối chuyển row sang `failed/provider_retries_exhausted`;
worker không claim lại row terminal. Muốn thử lại phải tạo challenge mới, challenge
cũ bị invalidated.

Không ghi provider response body vào log vì body có thể phản chiếu phone/OTP.

### Adapter `speedsms` (SpeedSMS.vn)

Chọn bằng `EMPLOYER_SMS_PROVIDER=speedsms`. Backend gọi thẳng
`POST https://api.speedsms.vn/index.php/sms/send`, Basic auth
`<EMPLOYER_SMS_API_TOKEN>:x` (access token lấy ở connect.speedsms.vn → Settings →
Profile):

```json
{"to": ["84912345678"], "content": "<EMPLOYER_SMS_CONTENT_TEMPLATE đã điền>", "sms_type": 4, "sender": ""}
```

- `EMPLOYER_SMS_SPEEDSMS_TYPE`: `4` = brandname mặc định "Verify" (750đ/tin, không
  đăng ký brandname); `2` = đầu số ngẫu nhiên (250–300đ/tin). Giá tra 26/11/2026,
  đã gồm VAT.
- `EMPLOYER_SMS_CONTENT_TEMPLATE`: chỉ dùng `{code}`, `{ttl_minutes}`; phải không dấu
  và ≤ 160 ký tự sau khi điền (một tin). Readiness báo lỗi nếu sai.
- `ENDPOINT_URL`, `SENDER`, `TEMPLATE_ID` không dùng cho adapter này.
- Response `status=success` → `message_id = speedsms-<tranId>`. Mã lỗi `500` là
  lỗi tạm (retry); `300` (hết số dư) → `provider_insufficient_balance`, `105` (số
  sai) → `provider_invalid_destination`, `007`/`008`/`009` → IP bị khóa / tài khoản
  bị khóa / không được gọi API, lỗi chỉ có `message: "sender not found"` (tài khoản
  chưa được gán người gửi, gặp 03/12/2026) → `provider_sender_not_found`, còn lại
  `provider_rejected`.
- SpeedSMS không có idempotency key: lần retry sau lỗi tạm có thể tạo tin trùng,
  nhưng cùng mã OTP nên không làm hỏng xác thực.

### Kênh `firebase` (Firebase Phone Auth, ADR-0039)

Chọn bằng `EMPLOYER_SMS_PROVIDER=firebase`. Không có SmsProvider phía server và
không qua Celery:

1. `send-otp` tạo challenge `channel=firebase`, `status=sent`, không sinh OTP; trả
   `firebase: {api_key, auth_domain, project_id}`.
2. Trình duyệt tải lười `@firebase/auth`, chạy reCAPTCHA ẩn và
   `signInWithPhoneNumber(+84…)`; Google gửi SMS. Người dùng nhập mã,
   `confirm(code)` trả ID token; tài khoản Firebase bị xóa ngay sau đó.
3. `verify` nhận `firebase_id_token`; server kiểm chữ ký theo JWKS
   `securetoken@system.gserviceaccount.com`, `aud`/`iss` theo `FIREBASE_PROJECT_ID`,
   `phone_number` trùng số challenge, `auth_time` không sớm hơn lúc tạo challenge.
   Sai = một lần thử sai; Google không phản hồi = `503 PHONE_PROVIDER_UNAVAILABLE`.

Thiết lập trên Firebase Console: bật Authentication → Sign-in method → Phone; thêm
authorized domains `procv.site`, `tuyendung.procv.site`, `localhost`; Settings → SMS
region policy chỉ cho phép Việt Nam; thêm số điện thoại thử cho demo; gửi SMS thật có
thể cần gói Blaze (đặt cảnh báo ngân sách). Web API key lấy ở Project settings →
General.

## 4. Cấu hình

```dotenv
EMPLOYER_SMS_OTP_ENABLED=False
EMPLOYER_SMS_PROVIDER=disabled
EMPLOYER_SMS_ENDPOINT_URL=
EMPLOYER_SMS_API_TOKEN=
EMPLOYER_SMS_SENDER=
EMPLOYER_SMS_TEMPLATE_ID=
EMPLOYER_SMS_SPEEDSMS_TYPE=4
EMPLOYER_SMS_CONTENT_TEMPLATE=
EMPLOYER_SMS_PAYLOAD_ENCRYPTION_KEY=
EMPLOYER_SMS_CHALLENGE_HMAC_KEY=
EMPLOYER_SMS_CONNECT_TIMEOUT_SECONDS=2
EMPLOYER_SMS_READ_TIMEOUT_SECONDS=5
EMPLOYER_SMS_DISPATCH_STALE_SECONDS=300
FIREBASE_PROJECT_ID=
FIREBASE_WEB_API_KEY=
FIREBASE_AUTH_DOMAIN=
```

Yêu cầu production khi bật flag:

- provider phải là `firebase`, `http` hoặc `speedsms`; `fake`/`console` chỉ dùng
  development/test;
- `firebase` cần `FIREBASE_PROJECT_ID` và `FIREBASE_WEB_API_KEY`; `http`/`speedsms` cần
  token, riêng `http` còn cần endpoint HTTPS, sender, template;
- encryption key là Fernet key riêng;
- HMAC key riêng có ít nhất 32 ký tự;
- không dùng lại `SECRET_KEY` hoặc JWT signing key.

Production settings fail startup nếu flag bật mà thiếu/sai bất kỳ điều kiện
nào. Kiểm tra cấu hình trước deploy, không gửi SMS thật:

```bash
cd backend
python manage.py check_employer_sms_readiness
python manage.py check_employer_sms_readiness --require-enabled
```

Lệnh đầu trả `DISABLED` thành công khi flag tắt. Lệnh thứ hai dùng cho release
gate và fail nếu chưa bật/readiness chưa đạt.

## 5. Worker, recovery và retention

- Queue riêng: `auth-sms`.
- `dispatch_employer_sms_challenge(challenge_public_id)`: claim một row, gọi
  provider, ghi state/event/metric redacted.
- `recover_stale_employer_sms_dispatches`: mỗi phút đưa row `dispatching` quá
  stale threshold về `retry_pending`, rồi enqueue lại với cùng idempotency key.
- `purge_employer_sms_verification_data`: mỗi ngày xóa PII/ciphertext challenge
  quá 30 ngày và event quá 730 ngày theo batch.

Metrics được phép: `employer_sms_dispatch`, `employer_sms_recovery`,
`employer_sms_retention`. Tag chỉ gồm state/purpose/failure code ổn định; cấm raw
phone, OTP, ciphertext, authorization header và provider response.

## 6. Thứ tự rollout/rollback

1. Deploy expand migration trong khi SMS flag vẫn tắt.
2. Xác nhận migration report: OTP legacy còn hạn bị invalidated, phone proof cũ
   không đổi.
3. Chạy worker có queue `auth-sms` và Celery beat mới.
4. Chọn gateway/sender/template qua quyết định Product/Ops riêng; cấu hình secret
   ở secret manager.
5. Chạy readiness command và smoke bằng provider `fake` ở non-production, sau đó
   gateway sandbox/staging.
6. Xác nhận live endpoint/UI đã deploy trong khi flag vẫn tắt và response
   `PHONE_SMS_DISABLED` hiển thị fail-closed.
7. Chỉ bật production sau gate outage/retry/replay/throttle/uniqueness và smoke
   sandbox đạt.

Rollback: tắt `EMPLOYER_SMS_OTP_ENABLED`; không reverse migration và không xóa
event/challenge. Dispatch mới dừng fail closed, không giả thành công và không
chuyển mã qua email.

Xác nhận rendered Compose trước rollout:

```bash
docker compose config
docker compose config | grep 'default,auth-email,auth-sms,cv-export,upload-scan'
```

## 7. Xác minh thủ công khi SMS còn tắt

Khi `EMPLOYER_SMS_OTP_ENABLED=False`, nhà tuyển dụng mới không tự chứng minh được số
điện thoại, nên hồ sơ xác thực không duyệt được (`phone_verified` là điều kiện bắt
buộc). Quản trị viên gọi đến đúng số NTD khai, xác nhận người nghe là chủ tài khoản
(không hỏi mật khẩu hay OTP), rồi ghi nhận:

```bash
scripts/deploy/compose.sh exec backend python manage.py verify_employer_phone <email-ntd> --phone 09xxxxxxxx --reason "Gọi xác nhận ngày ... với ..." --actor-email <email-admin>
```

- Ghi giống một lần xác thực SMS thành công: số liên hệ, số đã xác thực và số đăng
  nhập thành cùng một số chuẩn `+84…`, nên mọi cổng chặn vẫn dùng
  `RecruiterProfile.has_verified_phone`. Số đã được NTD khác xác thực bị từ chối.
- Ghi `EmployerPhoneVerificationEvent` (`reason_code=admin_attested`) và nhật ký quản
  trị `employer_phone_verified_by_admin` (actor, lý do, 3 số cuối — không lưu cả số).
- Lệnh **từ chối chạy khi SMS đã bật**: lúc đó NTD tự xác thực bằng OTP.
