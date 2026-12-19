# Mascot ProCV

## Trạng thái phase 1

Phase 1 tích hợp mascot vào portal ứng viên đã gồm:

- rig ghép layer với năm cảm xúc (`neutral`, `happy`, `thinking`, `success`,
  `error`), bảy pose (`neutral`, `wave`, `thumbsUp`, `checklist`,
  `frameGrip`, `coverEyes`, `peek`), hướng nhìn xuống,
  blink, talk, float và hai loại shadow;
- mascot ở hero trang chủ với patrol animation phía trên cụm tìm kiếm, tự đổi
  cảm xúc/pose; cùng các empty state tìm việc, việc đã lưu, CV, hồ sơ đã ứng
  tuyển và việc làm phù hợp;
- robot dẫn cuộc phỏng vấn onboarding ứng viên, đổi mắt/miệng theo trả lời đúng,
  thiếu thông tin hay đang lưu;
- blink và talk đều dùng hai animation nghịch đảo: lớp mắt thường ẩn đúng lúc
  lớp mắt nhắm xuất hiện, lớp miệng theo cảm xúc ẩn đúng lúc lớp miệng mở xuất
  hiện — tránh chồng hai bộ mắt hoặc hai khẩu hình (rõ nhất ở `success`);
- tôn trọng `prefers-reduced-motion`;
- form đăng nhập/đăng ký ứng viên: mắt nhìn xuống khi nhập email, che hai mắt
  khi nhập mật khẩu ẩn và hé một mắt khi người dùng bật hiển thị mật khẩu; robot
  nằm ngoài card và dùng hai bàn tay bám vào mép trên nên không chiếm chỗ form;
- unit/regression test cho rig mascot.

Trợ lý mẫu sticky (`widgets/candidate-assistant`) từng thuộc phase 1 đã bị gỡ
ngày 2026-11-14.

Phase này không thay đổi backend, API payload, route, auth guard, storage token
hoặc `BrandLoader`.
Onboarding phỏng vấn cũng giữ nguyên payload `PUT /api/candidate/job-preferences/`
và cờ `job_preferences_configured`.

## Tái tạo asset

Từ 2026-12-18, bộ lớp được render từ mô hình 3D `procv-robot-final.blend`
(Blender 5.3) thay cho bộ PNG vẽ tay trước đó. Mô hình, PNG nguồn và script không
được commit; chúng nằm cùng nhau ở `~/Downloads/procv-mascot-3d/`:

| Bước | Lệnh / file | Kết quả |
| ---- | ----------- | ------- |
| Render lớp | `Blender -b procv-robot-final.blend --python tools/web_layers.py -- <thư mục làm việc>` | PNG 1000×1000 nền trong suốt theo từng lớp, camera trực giao chính diện, kèm `points.json` (vị trí khớp trên ảnh) |
| Đặt vào khung 500×500 | `python tools/web_place.py <thư mục làm việc> frontend/public/images/mascot web-layers` | PNG đúng tên nguồn của script build, đỉnh ăng-ten ở y=16 và đáy chân ở y=466 như bộ cũ; in điểm xoay để đối chiếu `mascot.css` |
| Sinh WebP | `cd frontend && npm run build:mascot-assets` (mặc định đọc `web-layers`) | 41 WebP 500×500 |

Cách tách lớp:

- Mỗi lớp là một lượt render chỉ bật nhóm khối của nó (thân, đầu, mắt, miệng,
  từng tay, đạo cụ). Tay render với thân làm *holdout* để phần bị thân che bị cắt
  đúng như khi ghép. Bàn tay phía trước (`*-front`) dùng đạo cụ làm holdout.
- Tư thế lấy từ các đoạn hoạt cảnh của mô hình (`idle`, `wave`, `thumbs_up`,
  `hold_cv`, `search`, `cover_eyes`), ghép chuỗi xương tay vào thân của tư thế
  đứng nên mọi lớp tay khớp cùng một thân.
- `coverEyes`: đoạn gốc chỉ che mép trên kính, nên script xoay khuỷu và vai quanh
  trục nhìn để tâm lòng bàn tay trùng tâm mắt. Tay bám mép thẻ (`frameGrip`) là
  bàn tay che mắt xoay 180°, đặt vào đúng vị trí hai bàn tay cũ.
- Mô hình cầm kính lúp bằng tay phải còn rig web dùng tay trái, nên tay, bàn tay
  phía trước và kính lúp được lật gương quanh tâm robot.
- Mắt/miệng `success` giữ màu xanh lá và `error` giữ màu đỏ như bộ 2D để giữ ngữ
  nghĩa trạng thái; các cảm xúc khác dùng màu cyan của mô hình.
- Mô hình không có bóng đổ, huy hiệu và cà vạt: `base/robot-shadow-*`,
  `props/robot-prop-badge` và `props/robot-prop-tie` giữ bản 2D. Sau khi build,
  khôi phục bốn file này bằng `git checkout` để không nén lại lần hai.
- Cảnh (`scenes/`) render nguyên robot nghiêng 14° với đạo cụ tương ứng (CV,
  checklist, kính lúp, micro, cặp).

Điểm xoay trong `mascot.css` theo khớp của mô hình: vai 35%/65% × 60%, cổ 50% × 52%.

Pipeline WebP dùng `cwebp` với quality 82, alpha quality 90 và method 6. Mỗi output
được kiểm tra bằng `webpinfo` và phải có canvas 500×500. Script vẫn chuẩn hóa hai
tên file nguồn lỗi của bộ cũ (`web_place.py` ghi đúng các tên đó) và giữ fallback
pad trong suốt cho bàn tay 415×491 cũ.

## Avatar mặc định

Người dùng chưa có ảnh đại diện hiện mascot 3D (`shared/ui/core/Avatar.jsx` +
`mascot-avatar.js`). Bộ 16 biến thể nằm ở `public/images/mascot/avatars/`:
`<chuyển động>-<1|2>.webp` (ảnh tĩnh ở tư thế đặc trưng) và `.mp4` (H.264,
lặp vòng từ tư thế đặc trưng qua hết đoạn rồi đứng yên 2 giây). Nền màu nướng
vào ảnh nên video không cần alpha. Biến thể chọn bằng băm FNV-1a của `seed`
(mặc định là tên), nên phải truyền cùng một giá trị ở mọi màn hình: tên đầy đủ,
không có thì email.

- `motion="hover"` (mặc định): chỉ gắn `<video>` khi rê chuột, rời chuột thì gỡ.
- `motion="loop"`: luôn phát, dùng cho avatar lớn của chính người dùng.
- `fallback="initials"`: giữ chữ cái đầu cho thứ không phải người (Fanpage,
  công ty không có logo) và tài khoản quản trị.

Dựng lại bộ avatar:

```bash
# 1. Render khung hình 192×192, 20 khung/giây (~10 phút, EEVEE)
cd ~/Downloads/procv-mascot-3d
/Applications/Blender.app/Contents/MacOS/Blender -b procv-robot-final.blend \
  --python tools/avatar_render.py -- all avatar/frames
# 2. Ghép nền, xuất webp + mp4 (cần ffmpeg, cwebp)
cd <repo>/frontend && npm run build:mascot-avatars
```

Đoạn `peek` render gộp `cover_eyes` + `peek` vì `peek` bắt đầu ở tư thế che
mắt. Khung tư thế đặc trưng và màu nền khai báo trong
`scripts/build-mascot-avatars.mjs`; thứ tự chuyển động phải khớp
`mascot-avatar.js`. Đổi nội dung file thì tăng `VERSION` trong
`mascot-avatar.js` vì `/images/*` không băm tên và bị Cloudflare giữ cache.

## Hướng phase tiếp theo

Các mục sau được chủ động để ngoài phase 1:

1. Kết nối conversation API/LLM, streaming và cơ chế safety/feedback.
2. Các pose đạo cụ còn lại: `carry` và các đạo cụ chưa nối (`badge`,
   `briefcase`, `cv`, `magnifier`, `tie`); scene interview coach. Bộ tay `hold`
   đã dùng cho pose `checklist`.
3. Telemetry có consent cho open rate, quick action và helpfulness.
4. Thử nghiệm nội dung/chuyển động theo ngữ cảnh trước khi mở rộng sang portal
   nhà tuyển dụng hoặc admin.
