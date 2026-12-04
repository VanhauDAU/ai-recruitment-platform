# ADR-0043: Thống nhất luồng phỏng vấn và đánh giá

**Trạng thái:** Chấp nhận
**Ngày:** 04/12/2026
**Thay thế một phần:** [ADR-0042](adr-0042-interview-round-reviews.md) (mục 2 "đồng nghiệp chỉ được mời chấm", mục 4 và mục 9 về `evaluators`)

## Bối cảnh

Luồng phỏng vấn ghép qua ba đợt: lịch (ADR-0035), đánh giá theo vòng (ADR-0042), rồi gộp mời đánh giá.
Rà lại mã thì thấy các phần chồng nhau và có chỗ gãy:

- **Hai kiểu người chấm.**
  - Đồng nghiệp "chỉ chấm" (`InterviewAppointment.evaluators`) chỉ dùng được cho một vòng.
  - Đánh giá hồ sơ chỉ mời được người ngoài qua link.
- **Hai mẫu đánh giá.** "Đánh giá nội bộ" (`employer_rating`) nằm tách khỏi phiếu `ApplicationReview`.
- **Lịch tháng.**
  - Không đặt lịch được từ một ngày.
  - Bộ chọn hồ sơ lọc trạng thái ở trình duyệt sau khi đã lấy 8 dòng, nên có lúc rỗng.
- **Hồ sơ đã đóng vẫn giữ vòng sắp tới.** Ứng viên rút hồ sơ hoặc NTD ra quyết định thì vòng sắp tới vẫn nhắc giờ và link vẫn sống.
- **Người phụ trách rời công ty bỏ lại việc dang dở.** Hồ sơ, lịch và chat mở không ai thấy. Tài khoản bị khóa vẫn liên kết, nên không lọt vào danh sách cần bàn giao.

## Quyết định

1. **Vai trò trên một hồ sơ.**

   | Vai trò | Là ai | Quyền |
   |---|---|---|
   | Người phụ trách | `job.posted_by`, đi theo bàn giao | Đặt, đổi, hủy lịch; quyết định; mời chấm; nhập thay; ghi chú riêng |
   | Người phỏng vấn | `interviewers` cùng công ty | Thấy lịch; đọc CV khi vòng còn hiệu lực; kết thúc buổi; chấm độc lập |
   | Người chấm | Link cá nhân cho Hồ sơ hoặc Vòng N | Đọc CV và chấm trên `/d/<mã>`; link vòng chỉ nhận phiếu sau buổi |

   Payload bảng phiếu (vòng và Sàng lọc) có cờ `actions.manage`, chỉ đúng với người phụ trách. Cờ này bật các nút sao chép, nhắc và thu hồi link. Cờ `proxy_review` chỉ còn điều khiển nút nhập thay, vốn tắt khi vòng chưa kết thúc.

2. **Mọi người chấm là một link cá nhân.**
   - Bỏ `evaluators`.
   - `ApplicationReviewLink.recipient` (FK User) đánh dấu đồng nghiệp nhận link.
   - Đồng nghiệp nhận thông báo trong app `APPLICATION_REVIEW_REQUESTED` hoặc `INTERVIEW_REVIEW_REQUESTED`, kèm email. Đồng nghiệp đã có link còn hiệu lực cho cùng mục tiêu thì dùng lại link đó.
   - Migration chuyển mỗi cặp (vòng, evaluator) thành một link vòng có `recipient`.

3. **Phiếu Sàng lọc thay "Đánh giá nội bộ".**
   - Mỗi người phụ trách có một phiếu (`source='member'`, `interview IS NULL`, unique theo `(application, author)`).
   - Migration đổi `employer_rating` thành phiếu theo ánh xạ: 5 → Rất nên tuyển, 4 → Nên tuyển, 3 và 2 → Chưa nên, 1 → Không nên. Sau đó cột này bị bỏ.
   - `employer_note` giữ lại làm ghi chú riêng.

4. **Link ngắn.**
   - Link mới có dạng `tuyendung.procv.site/d/<12 ký tự base62>`, khoảng 71 bit. Mã suy ra bằng HMAC từ `token_nonce` nên thư nhắc gửi lại đúng link cũ.
   - Link 43 ký tự cũ và route `/danh-gia-ho-so/` vẫn mở được.
   - Trang người chấm chia ba tab:
     - Thông tin hồ sơ: CV gốc hoặc hồ sơ trích xuất.
     - Đánh giá AI: kết quả đối sánh, có khi hồ sơ có.
     - Thông tin tuyển dụng: tóm tắt tin, mức lương, địa điểm, mô tả và yêu cầu.

5. **Vòng đời hồ sơ kéo theo vòng phỏng vấn.**
   - Signal `application_closed` phát ra khi ứng viên rút hồ sơ, khi NTD ra kết quả (sau cửa sổ hoàn tác) và trước khi xóa.
   - Receiver của messaging hủy các vòng chưa diễn ra. Mỗi vòng hủy thì thu hồi link của vòng, gửi ICS CANCEL, báo người phỏng vấn và ghi tin hệ thống vào chat.

6. **Rời công ty phải bàn giao.**
   - Gỡ thành viên còn tin, chiến dịch, hồ sơ mở hoặc vòng sắp tới thì phải chọn người nhận (`handover_to`). Thiếu người nhận thì trả 400 `HANDOVER_REQUIRED`. Bàn giao và gỡ chạy trong một transaction.
   - Admin gỡ liên kết theo cùng quy tắc.
   - Bỏ các blocker `ACTIVE_JOBS_EXIST` và `OPEN_CAMPAIGNS_EXIST`. Giữ `COMPLIANCE_HOLDS_EXIST`.
   - Bàn giao gỡ khóa tin (`policy_hold`) sinh từ trạng thái tài khoản người cũ.
   - Signal `recruiter_left_company` gỡ người rời đi khỏi `interviewers` của vòng chưa diễn ra và thu hồi link có `recipient` là họ.
   - Danh sách "Cần bàn giao" gồm cả thành viên còn liên kết mà tài khoản không còn hoạt động.
   - Nhắc việc của người đăng tin không còn hoạt động chuyển sang owner.
   - Chat khóa với lý do `HANDOVER` cho tới khi bàn giao xong.

7. **Xuất Excel.**
   - Endpoint `POST /api/employer/interviews/export/` nhận bộ lọc của lịch (tối đa 92 ngày) và tạo hai sheet: "Lịch phỏng vấn" và "Người đánh giá".
   - Có "Gửi cho" (đồng nghiệp hoặc người ngoài) thì hệ thống tạo hoặc dùng lại link chấm cho mỗi vòng mà người xuất tổ chức.
   - Liên hệ ứng viên và link chỉ có ở những dòng do người xuất tổ chức.
   - Mỗi lần xuất ghi sự kiện `pii_access`.

8. **Lịch và giao diện.**
   - Bấm một ngày từ hôm nay trở đi thì mở "Đặt lịch ngày này". Form nhận sẵn ngày, giờ mặc định 09:00.
   - Bộ chọn hồ sơ lọc ở server bằng `status=open`, tức mọi trạng thái chưa kết thúc.
   - Danh sách buổi có cột Người tổ chức và Người tham gia.
   - Tab "Đánh giá" thay "Bình luận" (`?tab=comments` vẫn nhận):
     - một dòng tổng hợp;
     - bảng các chặng (Sàng lọc, từng vòng), mỗi chặng có tiến độ, điểm trung bình, đề xuất và nút "Xem chi tiết";
     - ghi chú riêng.
   - Tab Phỏng vấn: thẻ vòng với các nút xếp dọc bên phải, tóm tắt đánh giá của vòng nằm cạnh.

## Hệ quả

- Một kiểu người chấm và một mẫu phiếu cho cả hồ sơ lẫn vòng, nên API, giao diện và bản xuất dùng chung bảng phiếu.
- Migration xóa dữ liệu (`evaluators`, `employer_rating`) sau khi đã chuyển dữ liệu. Phải `pg_dump` trước khi deploy.
- Người rời công ty mất quyền đọc CV và chấm ngay khi bị gỡ. Owner phải chọn người nhận trước khi gỡ được.
