# Đặc tả: Lịch phỏng vấn

Quyết định kiến trúc: [ADR-0035](../adr/adr-0035-interview-calendar.md); kết thúc sớm và đánh
giá theo vòng: [ADR-0042](../adr/adr-0042-interview-round-reviews.md); thống nhất người chấm và
vòng đời: [ADR-0043](../adr/adr-0043-interview-flow-unification.md); xuất lịch phỏng vấn chuẩn A4
(Excel & PDF): [ADR-0044](../adr/adr-0044-interview-schedule-export.md). Lịch hẹn vẫn thuộc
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
| Ứng viên | Lịch của mình (sắp tới / đã qua) | Lịch còn chờ: nhận, xin đổi giờ, từ chối. Lịch đã nhận: chỉ tải `.ics` và nhắn tin NTD (không tự đổi) |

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
- Hai loại ghi chú: "Ghi chú cho ứng viên" (`note`, ứng viên thấy trong thẻ hẹn và `.ics`) và "Ghi chú
  nội bộ" (`internal_note`, chỉ người trong công ty thấy, in trên tờ lịch bàn giao).
- Sửa chi tiết (tên vòng, địa điểm, link, ghi chú) không bắt ứng viên xác nhận lại; đổi giờ hay hình
  thức phải đề xuất lại.
- Một HR phụ trách (ADR-0045): người đăng tin là người duy nhất thao tác trên hồ sơ và các vòng. Mọi
  HR trong công ty xem lịch cả công ty ở chế độ chỉ đọc: thấy giờ, tên ứng viên, vị trí, nơi gặp,
  người phụ trách và tên người chấm; không thấy liên hệ ứng viên, không có thao tác.
- Người chấm (email): nhập ở form đặt lịch, mỗi buổi tối đa 10 người. Email phải đúng cấu trúc và
  không gõ nhầm đuôi phổ biến; không được là email của ứng viên hay của chính HR phụ trách.
- Trùng giờ chỉ cảnh báo, xét trên cả công ty: buổi của chính HR phụ trách, và buổi khác mà một email
  người chấm đang giữ link (ghi tên người chấm, vị trí, HR phụ trách; không lộ ứng viên).
- Trang lịch đọc tối đa 92 ngày mỗi lần; lọc theo một hồ sơ hoặc một buổi thì bỏ giới hạn ngày.
- Nhắc giờ 24 giờ và 1 giờ trước buổi đã nhận cho ứng viên và HR phụ trách.
- Giờ kết thúc là `ended_at` nếu đã kết thúc sớm, không thì giờ bắt đầu cộng thời lượng. Kết thúc sớm
  chỉ khi buổi đã nhận đang diễn ra; thẻ hiện "Kết thúc sớm lúc HH:MM".
- Đánh giá vòng: mỗi người một phiếu (đề xuất, sao, điểm mạnh, điều còn băn khoăn), mở từ giờ bắt đầu
  của buổi đã nhận để ghi ngay trong buổi, sửa được tới khi hồ sơ có kết quả. HR phụ trách chấm trong
  ProCV; mọi người khác chấm qua link. Mỗi vòng tối đa 10 link còn hiệu lực.
- Link chấm của người ngoài hết hạn 7 ngày sau giờ kết thúc; đổi giờ thì link và người được mời chấm
  chuyển sang vòng mới và người chấm nhận thư báo giờ mới; hủy hoặc ứng viên từ chối thì link bị thu
  hồi và người chấm nhận thư báo hủy.
- Một email, một link, một vòng (không phân biệt hoa thường). Chỉ form đặt lịch và "Mời đánh giá" tạo
  link; mời lại thì dùng lại link, không tự gửi thư; muốn gửi lại thì bấm "Gửi link qua email" (tối đa
  một lần mỗi 24 giờ). Gợi ý email chỉ lấy người đã mở link hoặc đã chấm.
- Buổi kết thúc thì HR phụ trách nhận lời mời đánh giá; sau 24 giờ tự nhắc một lần (cả link có email
  chưa chấm). Nút "Nhắc" tối đa một lần mỗi 24 giờ cho mỗi link.
- Xuất lịch ba phạm vi: buổi tôi phụ trách, cả công ty (bản điều phối, liên hệ ứng viên chỉ ở buổi của
  mình) và theo một người chấm (`reviewer_email`: mọi buổi trong công ty email đó giữ link, kèm link và
  QR sẵn có, cờ "Trùng giờ"). Xuất không tạo link.
- Ra kết quả không cần đủ phiếu: hộp xác nhận chỉ hiện số phiếu và cảnh báo người chưa chấm.
- `.ics`: gửi khi ứng viên nhận lịch và khi nơi gặp đổi (`SEQUENCE` tăng); hủy hay thay giờ lịch đã
  nhận gửi `METHOD:CANCEL` cùng UID.

## 5. API

| Method | Đường dẫn | Ghi chú |
|---|---|---|
| GET | `/api/employer/interviews/` | `date_from`, `date_to` (hoặc `application`, `interview`), `status`, `mode`, `q`, `scope`, `member`, `reviewer_email`, `exclude_inactive` |
| POST | `/api/employer/interviews/` | Đặt lịch cho hồ sơ `application`, tự mở hội thoại; `reviewers: [{name, email}]` mời người chấm |
| POST | `/api/employer/interviews/export/` | Xuất lịch 1 trang tính `.xlsx` chuẩn A4 Ngang (`scope`, `reviewer_email`, `exclude_inactive`) |
| POST | `/api/employer/interviews/export/pdf/` | Xếp hàng tạo PDF A4 Ngang kèm mã QR mở CV/chấm điểm (`cv-export` worker) |
| GET | `/api/employer/interviews/export/pdf/{token}/` | Hỏi trạng thái PDF; `?download=1` tải tệp khi sẵn sàng |
| GET | `/api/employer/interviews/summary/` | Hôm nay, tuần, tháng, sắp tới, chờ xác nhận, xin đổi giờ, `company_scope` |
| GET | `/api/employer/interviews/conflicts/` | Buổi trùng giờ của HR phụ trách và của email người chấm (`reviewers`) trong công ty |
| PATCH | `/api/employer/interviews/{itv}/` | Sửa chi tiết |
| GET | `/api/employer/interviews/{itv}/calendar.ics` | Tải tệp lịch |
| POST | `/api/employer/interviews/{itv}/cancel/` | Hủy (có từ ADR-0032) |
| POST | `/api/employer/interviews/{itv}/end/` | Kết thúc sớm (HR phụ trách) |
| GET | `/api/employer/interviews/{itv}/reviews/` | Bảng phiếu của vòng: `summary`, `results`, `mine`, `links`, `actions` |
| PUT | `/api/employer/interviews/{itv}/reviews/mine/` | Gửi hoặc sửa phiếu của mình |
| POST | `/api/employer/interviews/{itv}/reviews/` | HR nhập thay (`reviewer_name`) |
| PATCH, DELETE | `/api/employer/interviews/{itv}/reviews/{id}/` | Sửa, xóa phiếu nhập thay |
| POST | `/api/employer/applications/{id}/review-links/` | Mời chấm qua link email: cả hồ sơ, hoặc một vòng với `interview` (`reviewer_name`, `email`, `message`); link chỉ trả một lần |
| POST | `/api/employer/applications/{id}/review-links/{link}/revoke/` | Thu hồi link (hồ sơ hoặc vòng) |
| POST | `/api/employer/applications/{id}/review-links/{link}/send/` | Gửi lại link đã có qua email (24 giờ một lần) |
| GET | `/api/employer/review-contacts/` | Gợi ý email người chấm đã mở link hoặc đã chấm (`q`) |
| GET | `/api/candidate/interviews/` | `when=upcoming|past` |
| GET | `/api/candidate/interviews/{itv}/calendar.ics` | Tải tệp lịch |
| POST | `/api/candidate/interviews/{itv}/respond/` | Nhận / xin đổi giờ / từ chối (có từ ADR-0032) |

## 6. Ngoài phạm vi

Đồng bộ Google/Outlook, tự tạo link họp, ứng viên tự chọn khung giờ, trạng thái vắng mặt, chấm theo
nhiều tiêu chí, ứng viên xem kết quả chấm.
