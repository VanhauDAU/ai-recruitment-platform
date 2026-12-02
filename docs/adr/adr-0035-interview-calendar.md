# ADR-0035: Lịch phỏng vấn — người phỏng vấn cùng công ty và một luồng đặt lịch

**Trạng thái:** Chấp nhận
**Ngày:** 02/12/2026

## Bối cảnh

Lịch hẹn phỏng vấn (`InterviewAppointment`, ADR-0032) chỉ đặt được trong hội thoại ProCV
Connect và chỉ người đăng tin thấy. NTD không có chỗ xem các buổi theo ngày, đồng nghiệp
không cùng phỏng vấn được, ứng viên phải lục từng cuộc trò chuyện. Trong không gian hồ sơ
đã có hai đường tới trạng thái "Phỏng vấn" (đặt lịch, hoặc đổi trạng thái tay) nên hồ sơ
có thể ở "Phỏng vấn" mà không có giờ.

## Quyết định

1. **Một form, một nơi quản lý.** Mọi điểm vào (drawer hồ sơ, menu ⋯, Kanban, dropdown
   trạng thái, trang lịch, Connect) mở cùng một form bằng một lần bấm. Nơi quản lý một buổi
   là tab Phỏng vấn của drawer hồ sơ; trang lịch mở drawer đó ngay tại chỗ.
2. **Thẻ mời vẫn đi qua Connect.** `POST /employer/interviews/` nhận mã hồ sơ, tự mở hoặc
   lấy hội thoại rồi gửi thẻ mời trong đó; ứng viên trả lời ở chat hoặc trang lịch của mình.
3. **Chuyển sang "Phỏng vấn" mở form**, kèm lựa chọn "Chỉ chuyển trạng thái, đặt lịch sau";
   hồ sơ ở "Phỏng vấn" chưa có giờ hiện nhãn "Chưa có lịch".
4. **Người phỏng vấn cùng công ty** (`interviewers`, tối đa 10): phải là NTD đang hoạt
   động của cùng công ty và qua cổng dữ liệu ứng viên (DPA). Họ thấy buổi đó trên lịch của
   mình, nhận thông báo và nhắc giờ, nhận tệp `.ics`, nhưng chỉ ở dạng rút gọn: không email
   ứng viên, không mở hồ sơ hay hội thoại, không thao tác.
5. **Owner xem cả công ty** (`scope=company`) ở cùng dạng rút gọn, lọc theo thành viên.
   Dữ liệu CV và hội thoại vẫn riêng của người đăng tin như trước.
6. **Nhiều vòng song song.** Một hồ sơ có thể có nhiều vòng sắp diễn ra cùng lúc (bỏ ràng
   buộc "một lịch chờ" của ADR-0032). "Thêm vòng" tạo buổi mới; "Đổi giờ" gửi `replaces` và
   chỉ thay đúng vòng đó. Hai vòng còn hiệu lực của cùng hồ sơ không được chồng giờ. Mốc chờ
   kết quả `interview_ended_at` là lúc kết thúc của vòng đã nhận muộn nhất; nút Trúng tuyển /
   Không phù hợp chỉ hiện khi vòng đó đã qua.
7. **Một bộ nhãn trạng thái** tính ở server (`display_status`): chờ xác nhận, đã xác nhận,
   đang diễn ra, đã diễn ra, xin đổi giờ, từ chối, đã hủy, đã thay, quá giờ chưa trả lời.
8. **Tệp lịch giữ một UID** qua mọi lần cập nhật (`ics_sequence`); hủy hay thay giờ một
   lịch đã nhận gửi `METHOD:CANCEL`; hai phía tải lại được `.ics` bất kỳ lúc nào.

## Hệ quả

- Không thêm vắng mặt hay phiếu đánh giá: sau buổi phỏng vấn vẫn là quyết định Trúng tuyển
  / Không phù hợp sẵn có.
- `GET /employer/applications/{id}/interviews/` bị gỡ; tab Phỏng vấn đọc
  `GET /employer/interviews/?application=`.
- Danh sách hồ sơ của NTD và của ứng viên trả `next_interview` (prefetch, thêm một truy vấn
  phẳng).
- Thông báo lịch hẹn của ứng viên trỏ về `/tai-khoan/lich-phong-van`; của người tổ chức về
  tab Phỏng vấn của hồ sơ; của người phỏng vấn được mời về `/lich-phong-van?itv=`.
- Form dùng bộ khối connect-kit (style đi kèm bộ khối) thay cho antd để Connect, drawer và
  trang lịch trông như nhau.
