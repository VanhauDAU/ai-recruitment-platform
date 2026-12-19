# ADR-0048: Dữ liệu mô phỏng hoạt động hằng ngày trên production

**Trạng thái:** Chấp nhận
**Ngày:** 19/12/2026

## Bối cảnh

ProCV dùng để demo và bảo vệ đồ án. Dữ liệu seed cũ đứng yên: email `@demo.local`, slug `…-demo`, vài công ty mang tên thương hiệu thật (FPT, Viettel, Shopee…), không có hồ sơ mới mỗi ngày. Cần trang chạy như một website có nhiều người dùng: công ty mới, tin mới, ứng viên mới có CV, hồ sơ đi qua các trạng thái, chat giữa NTD và ứng viên, lịch phỏng vấn, bài cẩm nang mới. Dữ liệu phải trông thật nhưng không giả mạo tổ chức có thật và không đụng tới người dùng thật.

## Quyết định

1. **App riêng `apps.showcase`**, chỉ gọi service sẵn có của các app khác (nộp hồ sơ, đổi trạng thái, nhắn tin, hẹn phỏng vấn, tạo/xuất bản CV và bài viết), nên mọi ràng buộc nghiệp vụ, lịch sử trạng thái và thông báo chạy như người dùng thật.
2. **Đánh dấu bằng dữ liệu, không bằng cờ ẩn trên giao diện.** Công ty mô phỏng có `Company.is_showcase`. Tài khoản mô phỏng dùng hộp thư `@hopthu.procv.site` (`SHOWCASE_EMAIL_DOMAIN`). Mọi truy vấn của engine lọc cả hai điều kiện, nên engine không xử lý hồ sơ của ứng viên thật hay tin của NTD thật. Người thật vẫn xem và ứng tuyển tin mô phỏng như bình thường; không có chú thích "dữ liệu mẫu" trên giao diện.
3. **Không gửi email ra ngoài.** Miền `hopthu.procv.site` nằm trong `EMAIL_SUPPRESSED_DOMAINS`; `send_html_email` bỏ qua trước bước tính hạn mức nên không tiêu hạn mức gửi hằng ngày.
4. **Tin mô phỏng không lên Google.** Trang SEO của tin thuộc công ty `is_showcase` có `robots: noindex, follow`, không có JobPosting JSON-LD và không vào sitemap. Trang công ty, trang chủ và blog vẫn được lập chỉ mục.
5. **Nhịp theo giờ.** Celery beat chạy `run_showcase_tick` 10 phút một lần. Engine chỉ làm việc trong 7h–22h giờ Việt Nam và rải số lượng theo trọng số giờ (NTD làm giờ hành chính, ứng viên tối nhiều hơn, cuối tuần ít). Mục tiêu mỗi ngày là các khóa cấu hình nhóm *Vận hành › Dữ liệu mô phỏng*; `showcase_activity_enabled` mặc định tắt.
6. **Nội dung thật, không ngẫu nhiên vô nghĩa.** Họ tên, trường, số điện thoại theo phân bố Việt Nam. Thương hiệu công ty ghép từ âm tiết tự đặt và chặn danh sách thương hiệu thật. Hội thoại, thư ngỏ, ghi chú NTD và lời mời phỏng vấn lấy từ kho mẫu câu có xưng hô theo giới và tuổi. 24 bài cẩm nang viết sẵn trong repo, mỗi tuần đăng vài bài. Ảnh bìa là ảnh Pexels chọn tay theo nhóm ngành, chỉ lưu mã ảnh trong repo và tải về R2 ở lần dùng đầu. Logo vẽ bằng SVG.
7. **Công ty mới lên lịch trước** (`ShowcasePlannedCompany`) kèm tài khoản NTD và mật khẩu, để quản trị nhận danh sách đăng nhập trước ngày công ty xuất hiện. Lệnh `showcase roster` ghi danh sách tài khoản NTD ra tệp, chỉ đặt lại mật khẩu cho tài khoản mô phỏng.
8. **Dọn dữ liệu seed cũ một lần bằng `showcase naturalize`**: đánh dấu công ty mà mọi thành viên là tài khoản seed, đổi công ty mang tên thương hiệu thật sang thương hiệu tự đặt (kèm tên thương hiệu trong tin cũ), bỏ slug `-demo`, đổi email seed sang hộp thư mô phỏng theo họ tên. Mặc định chỉ xem trước; `--apply` mới ghi.

## Hệ quả

- Dữ liệu hằng ngày tăng đều: vài chục hồ sơ, vài chục tin nhắn, vài lịch phỏng vấn. Tắt bằng một khóa cấu hình, không cần deploy.
- Thống kê sản phẩm và bảng điều khiển quản trị gộp cả hoạt động mô phỏng. Muốn tách, lọc theo `company__is_showcase` hoặc miền email mô phỏng.
- Hồ sơ của ứng viên thật nộp vào tin mô phỏng không được NTD mô phỏng xử lý; chúng nằm ở trạng thái đã nộp cho tới khi quản trị xử lý.
- Lệnh vận hành: `python manage.py showcase status|tick|naturalize|roster` (xem `--help`).
