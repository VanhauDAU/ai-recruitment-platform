# ADR-0046: NTD rời công ty, bàn giao linh hoạt và gỡ liên kết không rào cản giả

**Trạng thái:** Chấp nhận
**Ngày:** 05/12/2026
**Thay thế một phần:** [ADR-0043](adr-0043-interview-flow-unification.md) (mục 6: bỏ rào cản `HANDOVER_REQUIRED` bắt buộc khi gỡ thành viên, giữ `COMPLIANCE_HOLDS_EXIST` không chặn gỡ nhưng vẫn lưu vết trên recruiter)

## Bối cảnh

Theo thiết kế trước (ADR-0043 mục 6), quản lý công ty (`owner`) hoặc admin muốn gỡ liên kết một NTD khỏi công ty đều bị chặn cứng bởi nhiều điều kiện gộp: còn tin tuyển dụng đang mở *lẫn đã đóng*, còn chiến dịch đang chạy *lẫn đã hủy*, chưa bàn giao hết sang người nhận cụ thể (`HANDOVER_REQUIRED`). Khi NTD đã nghỉ công ty cũ và cần liên kết sang công ty mới nhưng công ty cũ không còn người nhận, họ vẫn bị kẹt hoàn toàn ngay cả khi mọi tin cũ đều đã đóng.

Ngược lại, nếu cho phép NTD rời đi mà không siết ranh giới `company_id` ở tầng truy vấn, một tài khoản `posted_by` sau khi chuyển sang công ty mới vẫn có thể nhìn thấy tin, chiến dịch hoặc hồ sơ ứng viên của công ty cũ.

## Quyết định

1. **Siết ranh giới dữ liệu NTD theo `company_id` hiện tại (`recruiter_company_ids`).**
   - Mọi selector phía NTD (`jobs`, `campaigns`, `applications`, `application_cv_reader`, `talent_pool`, `conversations`, `interviews`) đều lọc đồng thời theo `posted_by`/`owner` và `company_id__in=recruiter_company_ids(user)` (subquery một truy vấn lồng, không làm tăng query budget).
   - Tin, chiến dịch và hồ sơ đã tạo luôn thuộc pháp nhân công ty đã phát hành (`company_id` cũ), nên khi NTD rời Công ty A sang Công ty B sẽ chỉ thấy dữ liệu của Công ty B và không bao giờ truy cập chéo dữ liệu Công ty A.

2. **Bỏ rào cản `HANDOVER_REQUIRED`, cho chọn hai phương án xử lý tin (Hướng 1).**
   - Quản lý công ty khi duyệt yêu cầu rời công ty hoặc gỡ thành viên (`POST /api/employer/company/members/<member_id>/remove/`, `POST /api/employer/company/leave-requests/<public_id>/approve/`) chọn `resource_action`:
     - `handover` (mặc định): chuyển toàn bộ tin (đang mở lẫn đã đóng) và chiến dịch sang thành viên đã xác thực của công ty (mặc định là `owner` nếu không truyền `handover_to`). Bàn giao cũng gỡ `policy_hold` khóa tạm trên tin của người cũ.
     - `close_open`: giữ nguyên lịch sử tin đã đóng và giữ công ty sở hữu tin; tự động đóng các tin `ACTIVE`, kết thúc các chiến dịch đang chạy và hủy các vòng phỏng vấn sắp tới của những tin chưa bàn giao đó (`release_departed_member(..., cancel_organized_rounds=True)`).
   - Công cụ admin gỡ liên kết (`company_unlink_impact`, `confirm_company_unlink`) chỉ còn **1 điều kiện chặn thật**: `COMPANY_OWNER_WITH_MEMBERS` (owner khi công ty vẫn còn thành viên khác phải chuyển quyền owner trước). Mọi tin/chiến dịch được tự động bàn giao cho owner đủ điều kiện, hoặc tự động đóng tin đang mở nếu không còn ai tiếp quản.

3. **Luồng NTD tự gửi yêu cầu rời công ty kèm cơ chế tự hoàn tất sau 72 giờ.**
   - Thêm model `CompanyLeaveRequest` (`employers.0026_company_leave_requests`) và bộ API `GET/POST/DELETE /api/employer/company/leave/mine/`, `GET /api/employer/company/leave-requests/`, `POST /api/employer/company/leave-requests/<public_id>/approve/`.
   - **Công ty 1 người hoặc không còn owner hoạt động đã xác thực:** rời công ty hoàn tất ngay trong một bước (tự đóng tin đang chạy/chiến dịch mở nếu có).
   - **Công ty có owner hoạt động:** tạo yêu cầu `pending` (tối đa 1 yêu cầu đang chờ/NTD), thông báo tới `owner` (`COMPANY_LEAVE_REQUESTED`). Nếu owner không xử lý trong **72 giờ**, tác vụ Celery beat `process-due-company-leave-requests` (chạy mỗi 15 phút) tự động đóng các tin/chiến dịch đang mở, hủy lịch sắp tới, tách liên kết công ty và gửi thông báo cho cả NTD lẫn owner.
   - Owner vẫn cần chuyển quyền quản lý trước khi rời công ty nếu vẫn còn thành viên khác.

## Hệ quả

- NTD chuyển công ty không còn bị kẹt vĩnh viễn bởi tin đã đóng hay bởi việc thiếu người duyệt ở công ty cũ.
- Dữ liệu tuyển dụng, hồ sơ ứng viên và lịch sử phỏng vấn giữ nguyên tại công ty cũ, tách biệt tuyệt đối khi NTD gia nhập công ty mới.
- Cần chạy migration `employers.0026_company_leave_requests` và khởi động Celery beat cho schedule `process-due-company-leave-requests`.
