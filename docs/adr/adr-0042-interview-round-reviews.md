# ADR-0042: Kết thúc sớm và đánh giá theo vòng phỏng vấn

**Trạng thái:** Chấp nhận
**Ngày:** 04/12/2026
**Thay thế một phần:** [ADR-0035](adr-0035-interview-calendar.md) (mục "Không thêm vắng mặt hay phiếu đánh giá")

## Bối cảnh

Một buổi phỏng vấn chỉ "Đã diễn ra" khi qua `starts_at + duration_minutes`. Hệ thống không có nút
kết thúc và không có nơi ghi nhận xét cho từng vòng. Chỉ người tổ chức (người đăng tin) thao tác được.

Ở nhiều công ty chỉ HR có tài khoản ProCV, còn người phỏng vấn thật (trưởng nhóm, quản lý) ở ngoài
hệ thống. Vì vậy người chấm một vòng thường không phải người bấm nút trên ProCV.

Phiếu đánh giá qua link cho người ngoài đã có sẵn ở mức hồ sơ (`ApplicationReviewLink`, `ApplicationReview`).

## Quyết định

1. **Kết thúc sớm.**
   - Buổi đã nhận đang diễn ra có nút "Kết thúc & đánh giá" cho người tổ chức và người phỏng vấn.
   - Bấm thì lưu `ended_at` và `ended_by`. Mọi nơi tính giờ kết thúc đều đi qua `interview_ends_at()`:
     trạng thái hiển thị, mốc `interview_ended_at`, chồng giờ, nhắc giờ, `.ics`.
   - Không thêm trạng thái "vắng mặt"; ứng viên vắng thì ghi vào nhận xét.
2. **Mỗi người một phiếu cho mỗi vòng.** Ai chấm được:
   - người tổ chức;
   - người phỏng vấn (`interviewers`);
   - đồng nghiệp chỉ được mời chấm (`evaluators`, M2M mới, không dự buổi);
   - người ngoài qua link gắn vòng.

   Tổng người phỏng vấn và người được mời chấm tối đa 10. Người được mời chấm phải qua cổng dữ liệu
   ứng viên như người phỏng vấn.
3. **Một mẫu phiếu dùng chung.** Phiếu theo vòng vẫn là `ApplicationReview` (đề xuất 4 mức, sao 1–5,
   điểm mạnh, điều còn băn khoăn), thêm:
   - `interview`;
   - `source`: `link`, `member` hoặc `proxy`;
   - `author`: thành viên tự chấm, hoặc HR đã nhập thay;
   - `reviewer_name`: tên người đã nhận xét, khi HR nhập thay.

   `link` thành có thể rỗng. Ràng buộc kiểm tra `source` khớp với trường đang có giá trị. Mỗi thành
   viên chỉ có một phiếu cho một vòng (unique `(interview, author)` khi `source='member'`).
4. **Chấm độc lập.**
   - Người tổ chức và owner thấy mọi phiếu.
   - Người phỏng vấn và người được mời chấm chỉ thấy phiếu người khác sau khi đã gửi phiếu của mình;
     trước đó API chỉ trả số phiếu đang ẩn (`hidden_count`).
5. **Người ngoài: link gắn vòng.**
   - Người tổ chức tạo link cho một vòng bất cứ lúc nào sau khi đặt lịch. Người nhận đọc CV trước buổi
     và chấm trên cùng link sau buổi.
   - Link hết hạn 7 ngày sau giờ kết thúc, không quá hạn tối đa của link đánh giá. Mỗi vòng tối đa 10
     link còn hiệu lực.
   - Có email thì hệ thống gửi link. Token suy ra bằng HMAC từ `token_nonce`, nên thư nhắc gửi lại đúng
     link cũ mà server vẫn chỉ lưu mã băm. Không có email thì link thô hiện một lần để HR sao chép.
   - Đổi giờ thì người được mời chấm và link còn hiệu lực chuyển sang vòng mới. Hủy hoặc ứng viên từ
     chối thì link của vòng bị thu hồi.
6. **HR nhập thay.** Người tổ chức nhập phiếu cho người chỉ nhận xét miệng, ghi tên người đó. Phiếu
   hiện nhãn "HR nhập thay".
7. **Mời và nhắc chấm.**
   - Khi buổi kết thúc, do bấm sớm hoặc Celery phát hiện đã qua giờ, mọi thành viên chưa có phiếu nhận
     thông báo `INTERVIEW_REVIEW_REQUESTED` (trừ người vừa bấm kết thúc).
   - Sau 24 giờ hệ thống tự nhắc một lần cả thành viên và link có email.
   - Người tổ chức có thêm nút "Nhắc", mỗi người tối đa một lần mỗi 24 giờ.
   - Buổi đã kết thúc quá một ngày khi bản này chạy lần đầu thì không bị gửi bù.
8. **Quyết định vẫn là của người tổ chức.** Nút Trúng tuyển / Không phù hợp giữ nguyên. Hộp xác nhận
   hiện số phiếu của vòng và số người chưa chấm, chỉ để cảnh báo, không chặn.

## Hệ quả

- **Quyền theo vai trò một chỗ.** `InterviewAccess` có bốn giá trị: `organizer`, `interviewer`,
  `evaluator`, `company`. `interview_round_actions()` tính các cờ `end`, `review`, `invite_reviewers`
  và `proxy_review` trong payload lịch, thẻ chat và tab Phỏng vấn. Không đi qua
  `lock_recruiter_application` (hàm đó chỉ cho người đăng tin).
- **API mới dưới `/api/employer/interviews/{itv}/`:**
  - `end/`;
  - `reviews/` (GET bảng phiếu, POST nhập thay);
  - `reviews/mine/`;
  - `reviews/{id}/`;
  - `reviews/remind/`;
  - `evaluators/`;
  - `review-links/` và `review-links/{id}/revoke/`.

  Endpoint công khai `application-reviews/<token>/` trả thêm khối `interview`.
- **Trang lịch và lịch sử vòng của một hồ sơ** gắn `reviews: {count, mine}` bằng subquery
  (`with_review_state`), nên không thêm truy vấn theo từng buổi. Ô số liệu không gắn.
- **Thông báo "mời bạn đánh giá"** trỏ về `/lich-phong-van?itv=…&review=1`:
  - người tổ chức được chuyển sang drawer hồ sơ, tab Phỏng vấn, phiếu mở sẵn;
  - người khác mở khung xem nhanh kèm phiếu.
- **Xóa hồ sơ** (ADR-0034) xóa cả phiếu không qua link.
- **Ngoài phạm vi:** chấm theo nhiều tiêu chí, ứng viên xem kết quả chấm, chặn quyết định khi chưa đủ phiếu.
