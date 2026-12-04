# ADR-0044: Xuất lịch phỏng vấn 1 trang tính chuẩn A4 (Excel & PDF kèm mã QR)

**Trạng thái:** Chấp nhận
**Ngày:** 05/12/2026
**Thay thế một phần:** [ADR-0043](adr-0043-interview-flow-unification.md) (mục 7 "Xuất Excel")

## Bối cảnh

Bản xuất Excel của ADR-0043 dùng khuôn bảng thô hai trang tính (`Lịch phỏng vấn` 14 cột và `Người đánh giá` 12 cột), phát sinh bất cập khi nhà tuyển dụng bàn giao lịch thực tế:

- **Không in được ra giấy A4 để đọc trực tiếp:** 14 cột dàn ngang bị ép co chữ nhỏ khi in, ngày lặp lại ở từng dòng thay vì nhóm theo Thứ/Ngày, thiếu khoảng trống để người phỏng vấn ghi chú tay và thiếu chỗ ghi lưu ý chuẩn bị cho người phỏng vấn (trường `note` có sẵn là lời nhắn gửi ứng viên).
- **Trộn lẫn nhu cầu theo đối tượng đọc:** bản bàn giao cho cấp trên/người trực tiếp phỏng vấn không cần số điện thoại, email riêng của ứng viên và không được lộ điểm/đề xuất đã chấm của thành viên khác (đảm bảo nguyên tắc chấm độc lập của ADR-0042/0043); ngược lại, HR điều phối lại cần liên hệ ứng viên, trạng thái xác nhận và tiến độ chấm.
- **Popup chọn người mơ hồ:** chọn một đồng nghiệp nhận lịch nhưng vẫn xuất toàn bộ buổi đang lọc của HR (kể cả buổi đồng nghiệp không tham gia hoặc buổi đã hủy/từ chối), đồng thời cạnh nút xuất còn nút `In` bảng thô rời rạc trên thanh công cụ.
- **Xem nhanh trên thiết bị di động:** gửi qua Zalo/Teams hoặc in thẳng cần thêm định dạng PDF cố định khổ giấy A4 kèm mã QR quét mở hồ sơ.

## Quyết định

1. **Một bố cục 6 cột chuẩn khổ giấy A4 Ngang, nhóm theo Thứ/Ngày trên đúng 1 trang tính.**
   - Bỏ trang tính thứ hai `Người đánh giá`.
   - Gom các buổi theo ngày lịch Việt Nam với dòng tiêu đề nhóm (`Thứ ..., dd/mm/yyyy — N buổi (Sáng: x · Chiều: y)`), bên trong mỗi ô trình bày đa dòng phân cấp đậm/nhạt và tự tính chiều cao dòng.
   - Tối giản màu sắc (nền trắng, tiêu đề xám nhạt, chữ đen/xám đậm) để tiết kiệm mực và rõ nét khi in giấy A4.

2. **Tách hai mục đích sử dụng (`purpose`):**
   - `briefing` (*Bàn giao phỏng vấn*, mặc định): ẩn SĐT/email ứng viên và ẩn kết quả đánh giá của người khác; hiển thị ghi chú nội bộ (`internal_note`, xem mục 5), đường dẫn ngắn mở CV & chấm điểm và cột rộng **Ghi chú / Đánh giá nhanh** để ghi tay hoặc gõ nhận xét.
   - `operations` (*Điều phối HR*): hiển thị liên hệ ứng viên (ở các buổi người xuất tổ chức), trạng thái xác nhận kèm lời nhắn ứng viên (`candidate_note`), và gộp tiến độ cùng chi tiết từng người chấm vào cột cuối trên cùng trang tính.

3. **Chỉnh phạm vi rõ ràng ngay trong hộp thoại xuất:**
   - Cho chỉnh lại khoảng ngày, bật mặc định `exclude_inactive=true` (bỏ buổi đã hủy, từ chối hoặc quá giờ chưa phản hồi), và hiển thị trực tiếp số buổi/số ngày khớp bộ lọc trước khi tải.
   - Khi chọn người nhận là đồng nghiệp, mặc định `recipient_scope='participating'` (chỉ lấy buổi đồng nghiệp đó tổ chức, phỏng vấn hoặc đã được mời chấm); cho phép chuyển sang `all` khi muốn bàn giao toàn bộ đợt và tạo/dùng lại link chấm.

4. **Hỗ trợ đồng thời Excel (`.xlsx`) và PDF A4 (`.pdf`), gộp nút In rời:**
   - `POST /api/employer/interviews/export/` trả tệp `.xlsx` trực tiếp.
   - `POST /api/employer/interviews/export/pdf/` xác thực quyền, ghi `pii_access`, tạo/dùng lại link chấm trong giao dịch hiện tại rồi đẩy tác vụ `apps.messaging.tasks.render_interview_schedule_pdf` sang hàng đợi Celery `cv-export` (Chromium headless); `GET /api/employer/interviews/export/pdf/<token>/?download=1` chỉ trả tệp cho đúng `user_id` đã yêu cầu.
   - Bản PDF nhúng mã QR dạng `<svg>` nội tuyến (`segno`, không gọi mạng ngoài) cạnh đường dẫn ngắn để người cầm tờ giấy A4 quét điện thoại mở ngay CV và phiếu chấm.
   - Ẩn nút `In` bảng phẳng rời rạc trên `InterviewToolbar`.

5. **Ghi chú nội bộ riêng cho mỗi buổi (`internal_note`).** Trường `note` là "Ghi chú cho ứng viên" (gửi trong thẻ hẹn, `.ics`), không dùng để ghi câu hỏi cần đào sâu. Thêm `InterviewAppointment.internal_note`: nhập ở form đặt/sửa lịch, trả cho người tổ chức, người phỏng vấn, owner và thẻ hẹn phía NTD; không bao giờ có trong API, thẻ chat hay `.ics` của ứng viên. Bản `briefing` in `internal_note`; bản `operations` in cả hai, kèm nhãn "Gửi ứng viên".
6. **Một người, một link, một vòng — dù mời hay xuất lịch.** Xuất lịch cho người nhận gọi đúng `invite_reviewers(..., notify=False)` như nút "Mời đánh giá", nên hai luồng không tạo hai link cho cùng một người:
   - Nhận diện đồng nghiệp theo tài khoản, người ngoài theo email (không phân biệt hoa thường). Mời lại cùng người cùng vòng thì dùng lại link còn hiệu lực (`created=false`), không tự gửi thư lần nữa; màn hình kết quả hiện "đã có link từ …" và nút "Gửi link qua email" (`POST .../review-links/{link}/send/`, tối đa một lần mỗi 24 giờ).
   - Xuất cho người ngoài bắt buộc email, chỉ để nhận diện; khi xuất không gửi thư nào. Email trùng tài khoản đồng nghiệp thì hộp thoại đề nghị chuyển sang "Đồng nghiệp".
   - Buổi không tạo được link (hết chỗ, vòng đã đóng…) vẫn in ra, ô ghi "Chưa có link chấm: <lý do>"; số buổi thiếu trả qua header `X-Missing-Review-Links` (Excel) hoặc `missing_links` (PDF) để hộp thoại cảnh báo sau khi tải.
   - Ô email (mời và xuất) gợi ý người ngoài công ty từng mời (`GET /api/employer/review-contacts/?q=`) cùng đồng nghiệp, sửa đuôi email gõ nhầm và tách "Tên <email>" khi dán.

## Hệ quả

- Cả tệp Excel mở trên máy tính lẫn tệp PDF gửi qua tin nhắn nội bộ / in giấy A4 đều dùng chung một nguồn chuẩn hóa dữ liệu (`prepare_interview_schedule`), giữ nguyên ngân sách truy vấn phẳng `O(1)` và ranh giới quyền dữ liệu ứng viên.
- Thêm phụ thuộc thuần Python không kéo gói con `segno` cho mã QR SVG ở backend.
