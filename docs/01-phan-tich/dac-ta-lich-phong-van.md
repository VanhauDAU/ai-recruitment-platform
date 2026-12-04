# Đặc tả: Lịch phỏng vấn

Quyết định kiến trúc: [ADR-0035](../adr/adr-0035-interview-calendar.md); kết thúc sớm và đánh
giá theo vòng: [ADR-0042](../adr/adr-0042-interview-round-reviews.md). Lịch hẹn vẫn thuộc
ProCV Connect ([ADR-0032](../adr/adr-0032-procv-connect-messaging.md),
[đặc tả](dac-ta-procv-connect.md)): mỗi buổi gắn một hội thoại và một hồ sơ ứng tuyển.

## 1. Vai trò

| Vai trò | Thấy | Làm được |
|---|---|---|
| Người tổ chức (người đăng tin) | Đủ thông tin, email ứng viên, hồ sơ, hội thoại, mọi phiếu đánh giá | Đặt lịch, đổi giờ, sửa chi tiết, hủy, kết thúc sớm, chấm, mời chấm, nhập thay, nhắc, ra kết quả |
| Người phỏng vấn được mời (cùng công ty) | Buổi hẹn rút gọn: ứng viên, vị trí, giờ, nơi gặp, người tham gia (tên, chức danh, email); CV đã nộp và hồ sơ trích xuất (chỉ đọc, khi vòng còn hiệu lực); phiếu người khác sau khi gửi phiếu của mình | Tham gia cuộc gọi, tải `.ics`, kết thúc sớm, chấm vòng |
| Người được mời chấm (cùng công ty, không dự buổi) | Như người phỏng vấn được mời | Chấm vòng |
| Người ngoài (link hồ sơ hoặc link gắn vòng, không tài khoản) | CV gốc ứng viên đã nộp, hồ sơ trích xuất, tên vòng và giờ | Chấm trên link tới khi hết hạn; link gắn vòng nhận phiếu từ giờ bắt đầu của buổi |
| Owner công ty (`scope=company`) | Mọi buổi của công ty, rút gọn, lọc theo thành viên; mọi phiếu | Tham gia cuộc gọi, tải `.ics` |
| Ứng viên | Lịch của mình (sắp tới / đã qua) | Nhận, xin đổi giờ, từ chối, tải `.ics` |

## 2. Điểm vào và kết quả

| Đang ở | Thao tác | Kết quả (không rời trang) |
|---|---|---|
| Header drawer hồ sơ | "Đặt lịch phỏng vấn" / "Thêm vòng phỏng vấn" | Mở form; lưu xong drawer sang tab Phỏng vấn |
| Tab Phỏng vấn | "Thêm vòng" (luôn có); trên từng vòng: Tham gia, Đổi giờ, Sửa, Thêm vào lịch, Hủy, Mời đánh giá; đang diễn ra: Kết thúc & đánh giá; từ giờ bắt đầu: Đánh giá / Sửa đánh giá; vòng đã diễn ra: Trúng tuyển / Không phù hợp | Form hoặc xác nhận tại chỗ |
| Tab Phỏng vấn: vòng đang hoặc đã diễn ra | Khối "Đánh giá vòng này" | Tiến độ "n/m đã đánh giá", tóm tắt đề xuất, các phiếu, người chấm kèm "Nhắc", link ngoài kèm "Thu hồi", "Nhập đánh giá thay" |
| Thanh trạng thái, kéo thẻ Kanban vào "Phỏng vấn" | Chọn "Phỏng vấn" | Mở form, có "Chỉ chuyển trạng thái, đặt lịch sau" |
| Bảng, thẻ Kanban | Nhãn "PV Th 5, 03/12 · 10:30" hoặc "Chưa có lịch" | Mở tab Phỏng vấn, hoặc mở form |
| Menu ⋯ | "Đặt lịch phỏng vấn" / "Xem lịch phỏng vấn" | Mở form / tab Phỏng vấn |
| Trang `/lich-phong-van` | "Đặt lịch phỏng vấn" | Chọn hồ sơ đang xét, rồi mở form |
| Trang lịch: bấm một buổi | Người tổ chức | Drawer hồ sơ mở ngay trên trang (tab Phỏng vấn), ‹ › qua các hồ sơ |
| Trang lịch: bấm một buổi | Người được mời, owner | Khung xem nhanh: kết thúc sớm và chấm theo quyền, khối "Đánh giá vòng này" khi đang hoặc đã diễn ra |
| Tab Phỏng vấn (ngoài trang lịch) | "Xem trên lịch phỏng vấn" | Trang lịch ở đúng tháng/ngày, buổi đó được tô sáng (`highlight=`); không mở drawer hay popup |
| Chat Connect | Thẻ lịch | Đổi giờ, Hủy, ra kết quả như trước; Kết thúc & đánh giá, Đánh giá, Mời đánh giá |
| Thông báo | Ứng viên → `/tai-khoan/lich-phong-van?itv=`; người tổ chức → tab Phỏng vấn của hồ sơ; người được mời → `/lich-phong-van?itv=` | Mở đúng buổi |
| Thông báo "mời bạn đánh giá" | Mọi thành viên → `/lich-phong-van?itv=…&review=1` | Người tổ chức: tab Phỏng vấn, phiếu mở sẵn; người khác: khung xem nhanh kèm phiếu |
| Email link chấm (người ngoài) | Link `/danh-gia-ho-so/<token>` | Đọc CV trước buổi, chấm từ giờ bắt đầu |

## 3. Trạng thái hiển thị

`display_status` do server tính từ trạng thái lưu và giờ hẹn:

| Trạng thái lưu | Giờ | Hiển thị |
|---|---|---|
| `proposed` | trước giờ hẹn | Chờ xác nhận |
| `proposed`, `reschedule_requested` | đã qua giờ hẹn | Quá giờ, chưa trả lời |
| `accepted` | trước giờ / trong giờ / sau giờ hoặc đã kết thúc sớm | Đã xác nhận / Đang diễn ra / Đã diễn ra |
| `reschedule_requested` | trước giờ hẹn | Xin đổi giờ |
| `declined`, `cancelled`, `superseded` | — | Đã từ chối, Đã hủy, Đã thay bằng lịch mới |

## 4. Quy tắc

- Đặt lịch đưa hồ sơ sang "Phỏng vấn" (nếu chưa). Một hồ sơ có nhiều vòng song song: "Thêm vòng"
  luôn tạo vòng mới; "Đổi giờ" (`replaces=<itv>`) chỉ thay đúng vòng đó. Hai vòng còn hiệu lực của
  cùng hồ sơ không được trùng giờ.
- Nút Trúng tuyển / Không phù hợp hiện trên vòng đã nhận đã diễn ra, khi không còn vòng đã nhận nào
  kết thúc muộn hơn (`interview_ended_at` = vòng đã nhận muộn nhất).
- Sửa chi tiết (tên vòng, người phỏng vấn, địa điểm, link, ghi chú) không bắt ứng viên xác nhận lại;
  đổi giờ hay hình thức phải đề xuất lại.
- Người phỏng vấn: tối đa 10, cùng công ty, tài khoản đang hoạt động và qua cổng dữ liệu ứng viên
  (đã xác thực, DPA hiện hành). `GET /employer/interviewers/` trả cờ `eligible`; form hiện mờ người
  chưa đủ điều kiện thay vì để server từ chối sau khi gửi.
- Trùng giờ chỉ cảnh báo (tên người bận và khung giờ, không lộ ứng viên của đồng nghiệp).
- Trang lịch đọc tối đa 92 ngày mỗi lần; lọc theo một hồ sơ hoặc một buổi thì bỏ giới hạn ngày.
- Nhắc giờ 24 giờ và 1 giờ trước buổi đã nhận cho ứng viên, người tổ chức và người phỏng vấn.
- Giờ kết thúc là `ended_at` nếu đã kết thúc sớm, không thì giờ bắt đầu cộng thời lượng. Kết thúc sớm
  chỉ khi buổi đã nhận đang diễn ra; thẻ hiện "Kết thúc sớm lúc HH:MM".
- Đánh giá vòng: mỗi người một phiếu (đề xuất, sao, điểm mạnh, điều còn băn khoăn), mở từ giờ bắt đầu
  của buổi đã nhận để ghi ngay trong buổi, sửa được tới khi hồ sơ có kết quả. Người phỏng vấn và người được mời chấm chỉ thấy phiếu người khác sau khi gửi phiếu
  của mình. Người phỏng vấn cộng người được mời chấm tối đa 10 người mỗi vòng; link ngoài tối đa 10 link
  còn hiệu lực.
- Link chấm của người ngoài hết hạn 7 ngày sau giờ kết thúc; đổi giờ thì link và người được mời chấm
  chuyển sang vòng mới; hủy hoặc ứng viên từ chối thì link bị thu hồi.
- Buổi kết thúc thì thành viên chưa chấm nhận lời mời đánh giá; sau 24 giờ tự nhắc một lần (cả link có
  email). Nút "Nhắc" tối đa một lần mỗi 24 giờ cho mỗi người.
- Ra kết quả không cần đủ phiếu: hộp xác nhận chỉ hiện số phiếu và cảnh báo người chưa chấm.
- `.ics`: gửi khi ứng viên nhận lịch và khi nơi gặp đổi (`SEQUENCE` tăng); hủy hay thay giờ lịch đã
  nhận gửi `METHOD:CANCEL` cùng UID.

## 5. API

| Method | Đường dẫn | Ghi chú |
|---|---|---|
| GET | `/api/employer/interviews/` | `date_from`, `date_to` (hoặc `application`, `interview`), `status`, `mode`, `q`, `scope`, `member` |
| POST | `/api/employer/interviews/` | Đặt lịch cho hồ sơ `application`, tự mở hội thoại |
| GET | `/api/employer/interviews/summary/` | Hôm nay, tuần, tháng, sắp tới, chờ xác nhận, xin đổi giờ, `company_scope` |
| GET | `/api/employer/interviews/conflicts/` | Buổi trùng giờ của người tổ chức và người phỏng vấn |
| PATCH | `/api/employer/interviews/{itv}/` | Sửa chi tiết |
| GET | `/api/employer/interviews/{itv}/calendar.ics` | Tải tệp lịch |
| POST | `/api/employer/interviews/{itv}/cancel/` | Hủy (có từ ADR-0032) |
| GET | `/api/employer/interviewers/` | Đồng nghiệp mời được |
| POST | `/api/employer/interviews/{itv}/end/` | Kết thúc sớm (người tổ chức, người phỏng vấn) |
| GET | `/api/employer/interviews/{itv}/reviews/` | Bảng phiếu của vòng: `summary`, `results`, `mine`, `hidden_count`, `members`, `links`, `actions` |
| PUT | `/api/employer/interviews/{itv}/reviews/mine/` | Gửi hoặc sửa phiếu của mình |
| POST | `/api/employer/interviews/{itv}/reviews/` | HR nhập thay (`reviewer_name`) |
| PATCH, DELETE | `/api/employer/interviews/{itv}/reviews/{id}/` | Sửa, xóa phiếu nhập thay |
| POST | `/api/employer/interviews/{itv}/reviews/remind/` | Nhắc `{member}` hoặc `{link}` |
| POST | `/api/employer/interviews/{itv}/evaluators/` | Mời đồng nghiệp chấm |
| POST | `/api/employer/applications/{id}/review-links/` | Mời người ngoài chấm qua link: cả hồ sơ, hoặc một vòng với `interview` (`reviewer_name`, `email`, `message`); link chỉ trả một lần |
| POST | `/api/employer/applications/{id}/review-links/{link}/revoke/` | Thu hồi link (hồ sơ hoặc vòng) |
| GET | `/api/candidate/interviews/` | `when=upcoming|past` |
| GET | `/api/candidate/interviews/{itv}/calendar.ics` | Tải tệp lịch |
| POST | `/api/candidate/interviews/{itv}/respond/` | Nhận / xin đổi giờ / từ chối (có từ ADR-0032) |

## 6. Ngoài phạm vi

Đồng bộ Google/Outlook, tự tạo link họp, ứng viên tự chọn khung giờ, trạng thái vắng mặt, chấm theo
nhiều tiêu chí, ứng viên xem kết quả chấm.
