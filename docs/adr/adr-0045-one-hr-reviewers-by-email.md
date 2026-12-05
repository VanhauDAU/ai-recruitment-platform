# ADR-0045: Một HR phụ trách, người chấm theo email, lịch công ty chỉ đọc

**Trạng thái:** Chấp nhận
**Ngày:** 05/12/2026
**Thay thế một phần:** [ADR-0043](adr-0043-interview-flow-unification.md) (đồng nghiệp tham gia buổi, đồng nghiệp chấm trong ProCV, lịch cả công ty chỉ owner xem) và [ADR-0044](adr-0044-interview-schedule-export.md) (mục 2–3, 6: `purpose`, người nhận là đồng nghiệp, xuất tạo link)

## Bối cảnh

Người dùng cổng NTD gần như toàn là HR. Ở ADR-0043/0044 có ba cách để một người khác tham gia một buổi: đồng nghiệp cùng tham gia (M2M `interviewers`), đồng nghiệp chấm trong ProCV (link gắn tài khoản `recipient`), và người ngoài chấm qua link email. Ba đường này chồng chéo nhau: cùng một người có thể được tính hai lần, lời nhắc bị gửi trùng, quyền xem CV khác nhau tùy đường. Bản xuất lịch thì vừa có `purpose` vừa có người nhận, lại có thể tự tạo link.

Có một ca thực tế chưa xử lý được: HR A (tin 1) và HR B (tin 2) cùng xếp Sếp C phỏng vấn lúc 9:00 thứ Bảy. Không ai được cảnh báo trùng giờ, và cũng không xuất được "lịch của Sếp C".

## Quyết định

1. **Một HR phụ trách mỗi tin.** Người đăng tin là người duy nhất thao tác trên hồ sơ và các vòng của tin đó: đặt lịch, sửa, hủy, mời chấm, nhắc, nhập phiếu thay, ra quyết định. Khi người này rời công ty thì bàn giao như ADR-0043. Gỡ bỏ M2M `interviewers` (migration `messaging.0013`) và `ApplicationReviewLink.recipient` (migration `applications.0015`; email/tên được chép sang trước khi xóa cột).
2. **Mọi người khác chấm qua link cá nhân, nhận diện bằng email.** Áp dụng cho sếp, HR khác và người ngoài công ty; không cần đăng nhập. Mỗi email có một link cho mỗi đối tượng (phiếu sàng lọc hoặc một vòng). Mời lại cùng email thì dùng lại link cũ và không gửi thư lần hai; nút "Gửi link qua email" được bấm tối đa một lần trong 24 giờ.
3. **Chỉ hai chỗ tạo link:** ô "Người chấm (email)" trong form đặt lịch (`reviewers: [{name, email}]`, tối đa 10 người một buổi) và hộp "Mời đánh giá". Xuất lịch chỉ đọc link sẵn có, không bao giờ tạo link.
4. **Email phải sạch trước khi lưu.** Dùng `common.email.address.clean_recipient_email`, frontend kiểm tra theo cùng quy tắc trong `shared/lib/email-input.emailProblem`. Các trường hợp bị từ chối:
   - email sai cấu trúc: dấu chấm ở đầu, ở cuối hoặc hai dấu liền nhau; nhãn tên miền sai; đuôi miền không phải 2–24 chữ cái;
   - đuôi phổ biến bị gõ nhầm, kèm gợi ý sửa (vd `gmial.com` gợi ý `gmail.com`);
   - email của chính ứng viên, hoặc của chính HR phụ trách (người này chấm ngay trong ProCV).

   Ô gợi ý email (`GET /api/employer/review-contacts/`) chỉ đưa ra những email đã được xác nhận là thật, tức người nhận đã mở link hoặc đã chấm. Nhờ vậy một email gõ nhầm không bám mãi trong danh sách gợi ý.
5. **Trùng giờ chỉ cảnh báo, không chặn, và xét trên cả công ty.** Hai trường hợp được cảnh báo:
   - buổi của chính HR phụ trách bị chồng giờ;
   - một email người chấm đang giữ link chấm ở buổi khác trùng giờ, dù buổi đó do HR nào phụ trách. Cảnh báo ghi rõ tên người chấm, vị trí tuyển và HR phụ trách.

   Hai vòng của cùng một hồ sơ chồng giờ nhau thì vẫn bị chặn.
6. **Lịch cả công ty mở cho mọi HR, ở chế độ chỉ đọc.** Với buổi của HR khác, chỉ hiện: giờ, tên ứng viên, vị trí tuyển, nơi phỏng vấn, người phụ trách, tên người chấm và các phiếu đã chấm. Không có liên hệ ứng viên, không có link chấm, không có thao tác nào.
7. **Báo người chấm qua email khi buổi thay đổi** (sửa đổi 05/12/2026: chỉ báo người đã nhận email mời; HR chọn gửi hay không bằng ô "Gửi email mời", mặc định không).
   - Thư mời và thư đổi giờ chờ ứng viên chốt giờ (`ApplicationReviewLink.pending_email`), để người chấm không nhận giờ còn có thể đổi.
   - Thư có hình thức, địa điểm, link họp và tệp `.ics` theo link; đổi địa điểm hoặc link họp thì gửi thư cập nhật (`review_updated`).
   - Đổi giờ: link chuyển sang vòng mới, người chấm nhận thư giờ mới (`review_rescheduled`) khi ứng viên nhận giờ đó.
   - Ứng viên từ chối, HR hủy, hoặc lời mời quá giờ hẹn mà không được trả lời (hệ thống tự hủy): link bị thu hồi, người chấm nhận thư hủy (`review_cancelled`).
   - Hồ sơ đã có kết quả: đóng chấm, thu hồi link.
   - Link vòng hết hạn sau 7 ngày kể từ khi buổi kết thúc.
   - Tự nhắc một lần sau 24 giờ; nút "Nhắc" bấm tay tối đa một lần trong 24 giờ.
8. **Xuất lịch có ba phạm vi, bỏ lựa chọn `purpose`:**
   - *Buổi tôi phụ trách* hoặc *Cả công ty*: ra bản điều phối. Liên hệ ứng viên chỉ có ở buổi người xuất phụ trách; kèm tiến độ chấm.
   - *Theo người chấm* (`reviewer_email`): lấy mọi buổi trong công ty mà email đó đang giữ link. Mỗi dòng có link và mã QR sẵn có của họ, HR phụ trách, ghi chú nội bộ và cờ "Trùng giờ". Không có liên hệ ứng viên, không có điểm của người khác.

## Hệ quả

- Gỡ các endpoint `GET /employer/interviewers/`, `GET /employer/review-links/<link>/` và `POST /employer/interviews/<id>/reviews/remind/`.
- Lịch (`GET /employer/interviews/`) nhận thêm `reviewer_email`; trường `reviewers` thay cho `interviewers` trong dữ liệu trả về.
- Task `send_review_link_email(link_id, kind=...)` và `send_interview_calendar(..., cancelled=...)` đổi chữ ký hàm. Khi deploy phải dừng các worker cũ trước khi chạy migration.
- Hai migration xóa dữ liệu, phải `pg_dump` trước khi deploy. Đồng nghiệp đang là "người cùng tham gia" sẽ không còn thấy buổi trong lịch của mình; muốn họ chấm thì mời lại bằng email.
