# ADR-0034: Nhà tuyển dụng xóa hẳn hồ sơ đã đóng, ứng viên giữ lịch sử

**Trạng thái:** Chấp nhận
**Ngày:** 29/11/2026

## Bối cảnh

Hồ sơ ứng tuyển dồn lại và nhà tuyển dụng (NTD) không dọn được. Hồ sơ là dữ liệu
chung của hai bên: xóa cả dòng `Application` làm ứng viên mất lịch sử, mất giới hạn
nộp lại, lệch báo cáo và cho phép xóa hồ sơ chưa trả lời để làm đẹp tỷ lệ phản hồi.

## Quyết định

- "Xóa" phá hủy mọi thứ NTD đang giữ: bản chụp CV đã nộp cùng file xuất và tệp tải
  lên, thư giới thiệu, thông tin liên hệ, địa điểm mong muốn, ghi chú, đánh giá, link
  và phiếu đánh giá, ghi chú lịch sử, mục kho ứng viên tạo từ hồ sơ đó. Không khôi phục.
- Dòng `Application` ở lại với `recruiter_deleted_at`: tin, công ty, tên CV, trạng
  thái, các mốc ngày. `submitted_cv_version` chỉ được rỗng khi đã xóa (ràng buộc DB).
- Chỉ xóa hồ sơ đã đóng (trúng tuyển, không phù hợp, đã rút) mà ứng viên đã nhận kết
  quả. Các lần nộp trước vào cùng tin bị xóa theo.
- Nhật ký truy cập CV được giữ, chỉ gỡ con trỏ tới bản CV đã hủy.
- Giữ nguyên: CV trong thư viện ứng viên, tin nhắn và CV ứng viên gửi trong ProCV
  Connect, lịch phỏng vấn, số liệu thống kê và báo cáo chiến dịch.

## Hệ quả

- NTD không còn thấy hồ sơ ở danh sách quản lý; ứng viên thấy dòng báo đã bị xóa.
- Quản trị xem tin vẫn thấy dòng hồ sơ nhưng không còn dữ liệu đã hủy.
- Truy vấn danh sách phía NTD phải lọc `recruiter_deleted_at`.
