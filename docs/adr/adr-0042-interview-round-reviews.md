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
     và chấm trên cùng link; server chỉ nhận phiếu khi vòng đã nhận và đã tới giờ bắt đầu
     (`can_review`, mục 13), trước đó trả 400.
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

### Bổ sung 04/12 (sau khi gộp bản đầu)

9. **Một luồng "Mời đánh giá".** Mời đánh giá hồ sơ và mời đánh giá một vòng gộp thành một hộp thoại
   và một endpoint:
   - "Đánh giá cho": *Hồ sơ (sàng lọc CV)* hoặc *Vòng N*. "Mời ai": *Người ngoài qua link* hoặc, khi
     chọn vòng, *Đồng nghiệp trên ProCV* (`evaluators`).
   - Link người ngoài luôn tạo qua `POST /api/employer/applications/{id}/review-links/`
     (`reviewer_name`, `email?`, `message?`, `expires_in_days` cho link hồ sơ, `interview?` cho link
     vòng). Bỏ `/api/employer/interviews/{itv}/review-links/`.
   - Một danh sách "Đã mời" cho cả hồ sơ, mỗi link ghi rõ *Hồ sơ* hay tên vòng.
10. **Người nhận link xem CV gốc và hồ sơ trích xuất.** Bỏ bản CV ẩn ảnh, email, SĐT, địa chỉ và mục
    người tham chiếu. Người phỏng vấn cần đúng CV ứng viên đã nộp (kể cả để liên hệ khi HR vắng), và
    trước đây CV tải lên không mời được nếu ứng viên không đồng ý phân tích AI.
    - CV dựng trên hệ thống trả nội dung gốc; CV tải lên trả `has_source_file` và tệp PDF qua
      `GET /api/public/application-reviews/{token}/cv-file/` (`Cache-Control: private, no-store`).
    - Hồ sơ trích xuất đi kèm khi ứng viên đồng ý phân tích AI.
    - Bù lại: link cấp cho một người, hết hạn, thu hồi được, giới hạn theo IP, mỗi lần mở ghi
      `CvAccessLog`; trang nhắc người nhận không chuyển tiếp link.
11. **Người phỏng vấn và người được mời chấm đọc CV.** Khi vòng còn hiệu lực (`proposed`, `accepted`,
    `reschedule_requested`) họ xem CV đã nộp và hồ sơ trích xuất ngay trong khung xem nhanh trên lịch.
    Chỉ đọc: không tải PDF, không xuất, không đánh dấu hồ sơ "đã xem". Quy tắc nằm một chỗ ở
    `cv_reader_scope()` (tầng models của `applications`), dùng cho bản chụp CV, tệp CV, hồ sơ trích
    xuất và ảnh trong CV. Thay ý "người phỏng vấn không mở hồ sơ" của ADR-0035; họ vẫn không mở drawer
    hồ sơ hay hội thoại.
12. **Giao diện gọn.** Dưới mỗi vòng chỉ còn một dòng tóm tắt (tiến độ, số phiếu theo đề xuất, điểm
    trung bình); phiếu, người chấm, nhắc và thu hồi nằm trong popup "Xem chi tiết". Người phỏng vấn
    trên thẻ vòng thu gọn mặc định, mở ra thấy tên, chức danh và email.
13. **Phiếu mở từ giờ bắt đầu, không chờ buổi kết thúc.** Bản đầu chỉ nhận phiếu sau giờ kết thúc, nên
    người phỏng vấn muốn ghi nhận xét trong lúc hỏi phải bấm "Kết thúc & đánh giá", tức là kết thúc
    luôn buổi. Nay:
    - Thành viên (`review`) và link gắn vòng (`can_review`) chấm được khi buổi đã nhận và đã tới
      `starts_at`. Phiếu vẫn sửa được sau đó, nên chấm sớm không mất gì.
    - Những gì đúng nghĩa "sau buổi" giữ nguyên: lời mời chấm khi buổi kết thúc, tự nhắc sau 24 giờ,
      nút "Nhắc" (cả thành viên và link), nhập thay (`proxy_review`), hạn link 7 ngày sau giờ kết thúc.
    - Trang công khai trả `started` thay cho `ended`. Khối "Đánh giá vòng này" hiện cả khi buổi đang
      diễn ra (`hasRoundReviews`).
    - Chấm độc lập không đổi: người phỏng vấn chỉ thấy phiếu người khác sau khi gửi phiếu của mình.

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
  - `evaluators/`.

  Link người ngoài (cả hồ sơ lẫn vòng) đi chung `POST /api/employer/applications/{id}/review-links/`
  với `interview` tùy chọn (mục 9). Endpoint công khai `application-reviews/<token>/` trả thêm khối
  `interview` và có `cv-file/` cho CV tải lên.
- **Trang lịch và lịch sử vòng của một hồ sơ** gắn `reviews: {count, mine}` bằng subquery
  (`with_review_state`), nên không thêm truy vấn theo từng buổi. Ô số liệu không gắn.
- **Thông báo "mời bạn đánh giá"** trỏ về `/lich-phong-van?itv=…&review=1`:
  - người tổ chức được chuyển sang drawer hồ sơ, tab Phỏng vấn, phiếu mở sẵn;
  - người khác mở khung xem nhanh kèm phiếu.
- **Xóa hồ sơ** (ADR-0034) xóa cả phiếu không qua link.
- **Ngoài phạm vi:** chấm theo nhiều tiêu chí, ứng viên xem kết quả chấm, chặn quyết định khi chưa đủ phiếu.
