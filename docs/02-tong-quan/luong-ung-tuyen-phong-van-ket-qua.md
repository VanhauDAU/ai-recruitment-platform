# Luồng nộp hồ sơ, phỏng vấn, đánh giá và quyết định

Tài liệu này mô tả đầy đủ vòng đời một hồ sơ ứng tuyển trên ProCV, từ lúc ứng viên bấm "Ứng tuyển" đến khi hồ sơ có kết quả và được dọn:

- ai tham gia, mỗi người làm được gì ở bước nào;
- hệ thống tự làm gì, khi nào và theo luật nào;
- các tình huống thực tế (bấm nhầm, không trả lời, đổi giờ, rút hồ sơ, người phụ trách nghỉ việc…) được xử lý ra sao;
- ai nhận email, ai nhận thông báo trong app, vào lúc nào.

Tài liệu bám theo mã nguồn hiện tại (sau ADR-0045, 05/12/2026). Chi tiết thiết kế từng phần:
[đặc tả lịch phỏng vấn](../01-phan-tich/dac-ta-lich-phong-van.md),
[ProCV Connect](../01-phan-tich/dac-ta-procv-connect.md),
[ADR-0034](../adr/adr-0034-recruiter-application-deletion.md) (xóa hồ sơ),
[ADR-0042](../adr/adr-0042-interview-round-reviews.md) /
[ADR-0043](../adr/adr-0043-interview-flow-unification.md) (đánh giá theo vòng, thống nhất luồng),
[ADR-0045](../adr/adr-0045-one-hr-reviewers-by-email.md) (một HR phụ trách, người chấm theo email),
[ADR-0046](../adr/adr-0046-company-leave-and-unlink.md) (rời công ty).

Mốc thời gian đánh dấu *(cấu hình)* do admin chỉnh ở **Cấu hình hệ thống** (nhóm "Ứng tuyển & SLA" và "Tính năng"). Số ghi trong tài liệu là giá trị mặc định.

---

## Mục lục

1. [Người tham gia](#1-người-tham-gia)
2. [Bức tranh tổng thể](#2-bức-tranh-tổng-thể)
3. [Nộp hồ sơ](#3-nộp-hồ-sơ)
4. [Trạng thái hồ sơ và quyết định của NTD](#4-trạng-thái-hồ-sơ-và-quyết-định-của-ntd)
5. [Khi NTD chưa trả lời: nhắc việc và tự từ chối](#5-khi-ntd-chưa-trả-lời-nhắc-việc-và-tự-từ-chối)
6. [Đánh giá hồ sơ (chặng Sàng lọc)](#6-đánh-giá-hồ-sơ-chặng-sàng-lọc)
7. [Phỏng vấn](#7-phỏng-vấn)
8. [Đánh giá theo vòng phỏng vấn](#8-đánh-giá-theo-vòng-phỏng-vấn)
9. [Ra quyết định cuối và đóng hồ sơ](#9-ra-quyết-định-cuối-và-đóng-hồ-sơ)
10. [Sau khi hồ sơ đóng](#10-sau-khi-hồ-sơ-đóng)
11. [Người phụ trách rời công ty, tài khoản bị khóa](#11-người-phụ-trách-rời-công-ty-tài-khoản-bị-khóa)
12. [Ma trận email](#12-ma-trận-email)
13. [Ma trận thông báo trong app](#13-ma-trận-thông-báo-trong-app)
14. [Tác vụ nền](#14-tác-vụ-nền)
15. [Giá trị cấu hình](#15-giá-trị-cấu-hình)
16. [Kịch bản mẫu từ đầu đến cuối](#16-kịch-bản-mẫu-từ-đầu-đến-cuối)
17. [Tra cứu nhanh tình huống](#17-tra-cứu-nhanh-tình-huống)

---

## 1. Người tham gia

| Vai trò | Là ai | Làm được gì | Không làm được gì |
|---|---|---|---|
| **Ứng viên (UV)** | Tài khoản ứng viên | Nộp, theo dõi, nhắc NTD, rút hồ sơ, nộp lại; nhận / từ chối / xin đổi giờ phỏng vấn; nhắn tin ProCV Connect | Xem điểm, phiếu đánh giá, ghi chú nội bộ; thấy quyết định trước khi hết khoảng hoàn tác |
| **HR phụ trách** | Người đăng tin (`job.posted_by`). Mỗi tin **chỉ một** HR phụ trách; đổi người qua bàn giao | Mọi thao tác trên hồ sơ của tin: đọc CV, ra quyết định, hoàn tác, đặt / đổi / hủy lịch, kết thúc buổi, chấm phiếu Sàng lọc và phiếu vòng, mời / nhắc / thu hồi người chấm, nhập phiếu thay, ghi chú riêng, chặn UV, xóa hồ sơ đã đóng | Thao tác hồ sơ của tin người khác |
| **HR khác cùng công ty** | Thành viên đã liên kết công ty | Xem **lịch cả công ty ở chế độ chỉ đọc**: giờ, tên UV, vị trí, nơi phỏng vấn, HR phụ trách, tên người chấm và phiếu đã chấm | Thấy liên hệ UV, link chấm; thao tác trên buổi của người khác. Muốn chấm thì được mời qua email như người ngoài |
| **Owner công ty** | Quản lý công ty | Như HR khác; thêm: duyệt yêu cầu rời công ty, chọn bàn giao, gỡ chặn UV do người khác chặn; nhận nhắc việc thay khi HR phụ trách không còn hoạt động | Ra quyết định thay HR phụ trách khi chưa bàn giao |
| **Người chấm** | Bất kỳ ai có **email** được HR mời: sếp, trưởng nhóm, HR khác, chuyên gia ngoài công ty | Mở link cá nhân `/d/<12 ký tự>` (không cần đăng nhập), đọc CV đã nộp + hồ sơ trích xuất + kết quả AI + thông tin tin, gửi / sửa **một** phiếu | Thấy phiếu của người khác, liên hệ UV; chấm vòng trước giờ bắt đầu |
| **Admin** | Quản trị hệ thống | Chỉnh cấu hình mốc thời gian, gỡ liên kết NTD khỏi công ty, khóa tài khoản | Can thiệp quyết định của hồ sơ |
| **Hệ thống** | Celery beat + tín hiệu nội bộ | Ghi "Đã xem", nhắc việc, tự từ chối, gửi email / thông báo, nhắc giờ, tự hủy vòng treo, hủy vòng khi hồ sơ đóng, phân tích AI | Ra kết quả phỏng vấn (không bao giờ tự từ chối sau phỏng vấn) |

> **Vì sao chỉ một HR phụ trách?** Trước ADR-0045 có ba đường để người khác tham gia (đồng nghiệp cùng phỏng vấn, đồng nghiệp chấm trong app, người ngoài chấm qua link). Cùng một người có thể bị tính hai lần, nhận nhắc trùng, quyền xem CV khác nhau. Nay mọi người ngoài HR phụ trách đều chấm qua link email — một người, một link, một mục tiêu.

---

## 2. Bức tranh tổng thể

```mermaid
flowchart LR
    A[UV nộp hồ sơ] --> B{NTD mở CV?}
    B -- Có --> C[Đã xem]
    B -- Không, quá hạn --> X1[Tự từ chối<br/>+ email sau 3 ngày ân hạn]
    C --> D[Đánh giá Sàng lọc<br/>phiếu HR + người chấm qua link]
    D --> E{Quyết định}
    E -- Phù hợp --> F[Phù hợp]
    E -- Gửi lịch PV --> G[Phỏng vấn]
    F --> G
    G --> H[Vòng 1, 2, ...<br/>UV nhận / từ chối / xin đổi giờ]
    H --> I[Chấm theo vòng]
    I --> J{Kết quả}
    E -- Không phù hợp --> R[Không phù hợp]
    J -- Trúng tuyển --> K[Trúng tuyển]
    J -- Không phù hợp --> R
    A -. UV rút bất kỳ lúc nào trước khi thấy kết quả .-> W[Đã rút]
    K & R & W --> Z[Đóng: hủy vòng chưa diễn ra,<br/>thu hồi link chấm, giữ lịch sử]
```

Ba nguyên tắc xuyên suốt:

1. **Quyết định luôn đi tới.** NTD được bỏ qua bước nhưng không quay lại bước trước; hồ sơ đã đóng không mở lại. Muốn "làm lại" thì UV nộp lại (hồ sơ mới).
2. **UV chỉ thấy điều đã được báo.** Mọi luật phía UV đọc `candidate_visible_status()` — trạng thái đã thông báo, không phải trạng thái thật. Nhờ vậy khoảng hoàn tác 15 giây và 3 ngày ân hạn của tự từ chối không làm lộ quyết định.
3. **Mọi việc hệ thống tự làm đều có dấu vết.** Lịch sử trạng thái (`ApplicationStatusHistory`), nhắc việc (`ApplicationReminder`), tin hệ thống trong chat, nhật ký truy cập CV (`CvAccessLog`).

---

## 3. Nộp hồ sơ

### 3.1 Điểm vào

- Nút **Ứng tuyển** ở trang chi tiết tin (cả từ link chiến dịch có `campaign_ref` — hệ thống ghi nhận kênh để báo cáo chiến dịch).
- Lời mời ứng tuyển của NTD (thông báo "{Công ty} mời bạn ứng tuyển") dẫn về cùng trang tin.

### 3.2 UV điền gì

| Trường | Bắt buộc | Ghi chú |
|---|---|---|
| CV | Có | Một CV của chính UV: CV dựng trên web (đã bấm Lưu ít nhất một lần) hoặc CV tải lên |
| Phiên bản CV | Có | Phiên bản bất biến của CV đó; không được nộp lại một bản chụp hồ sơ cũ |
| Nơi làm việc mong muốn | Có nếu tin có địa điểm | Chỉ chọn trong các tỉnh/thành tin tuyển |
| Thư giới thiệu | Không | Tối đa 10.000 ký tự |
| Họ tên, email, SĐT liên hệ | Không | Bỏ trống thì lấy từ tài khoản. CV tải lên bắt buộc có đủ liên hệ |
| Đồng ý xử lý dữ liệu | **Có** | Không tick thì không nộp được |
| Cho phép AI phân tích | Không | Tick thì hệ thống trích xuất hồ sơ và đối sánh CV–JD; không tick thì NTD không thấy kết quả AI của hồ sơ này |

### 3.3 Hệ thống kiểm tra (theo thứ tự)

| # | Điều kiện | Câu báo khi vi phạm |
|---|---|---|
| 1 | Tin còn công khai và đang nhận hồ sơ | "Tin tuyển dụng này hiện không nhận hồ sơ." |
| 2 | NTD đăng tin còn đủ điều kiện xem dữ liệu ứng viên (đã xác thực, tài khoản không bị khóa) | như trên |
| 3 | CV thuộc UV, đã lưu, **không đang phân tích**, đủ thông tin tối thiểu | "CV đang được phân tích…" / "CV chưa đủ thông tin để ứng tuyển: thiếu …" |
| 4 | Không có hồ sơ hiện hành đang chờ xử lý cho tin này | "Bạn đã ứng tuyển tin này. Muốn nộp CV khác, hãy rút hồ sơ rồi ứng tuyển lại." |
| 5 | Hồ sơ hiện hành không ở giữa quy trình (Phù hợp/Phỏng vấn/Trúng tuyển) | "Hồ sơ của bạn đang được nhà tuyển dụng xử lý nên chưa thể nộp lại." |
| 6 | Tổng số lần nộp vào tin < 3 *(cấu hình)* | "Bạn đã dùng hết 2 lượt ứng tuyển lại cho công việc này." |
| 7 | Cách lần nộp gần nhất ≥ 5 phút *(cấu hình)* | "Vui lòng chờ đủ 5 phút…" |
| 8 | UV không bị công ty chặn | "Bạn không thể ứng tuyển vào tin này lúc này." (câu trung lập, không nói là bị chặn) |

Kiểm tra chạy trong transaction có **khóa ghi tài khoản UV**, nên bấm "Ứng tuyển" hai lần liên tiếp chỉ tạo một hồ sơ.

### 3.4 Hệ thống làm gì khi nộp thành công

1. Chụp **bản CV bất biến** (`submitted_cv_version`). NTD luôn đọc bản này; UV sửa hay xóa CV gốc sau đó không ảnh hưởng.
2. Tạo hồ sơ `submitted`, ghi dòng lịch sử đầu tiên. Hồ sơ cũ của cùng tin (nếu có) chuyển `is_current = false` và chỉ còn là lịch sử.
3. Tăng đếm số hồ sơ của tin (chỉ ở lần nộp đầu của UV vào tin đó).
4. Tin thuộc chiến dịch: ghi hoạt động "Nhận hồ sơ" kèm kênh.
5. **Báo UV:** thông báo "Hồ sơ đã được tiếp nhận" + email chúc mừng (theo cài đặt của UV).
6. **Báo HR phụ trách:** chuông realtime "Có hồ sơ mới cho vị trí X" + email (xem 3.5).
7. UV đồng ý AI: đẩy việc trích xuất hồ sơ và đối sánh CV–JD vào hàng đợi `ml-worker`.

### 3.5 Email "hồ sơ mới" cho NTD

- Gửi tới **địa chỉ nhận hồ sơ** cấu hình ở tin (nhiều email được); không cấu hình thì gửi email người đăng tin.
- **Hồ sơ đầu tiên** gửi ngay sau khi lưu. Hồ sơ đến tiếp trong 3 giờ *(cấu hình 0–24)* được **gom** vào một email ở lượt quét kế (5 phút/lần), nhóm theo tin.
- Email **chỉ nêu tên tin, không nêu tên UV** — dữ liệu cá nhân nằm sau đăng nhập.
- Không gửi nếu: HR đã đọc chuông đó trong app, HR tắt "Email hồ sơ mới", admin tắt `email_notify_new_application`, UV đã rút, tài khoản HR bị khóa.

**Ví dụ:** Tin "Kế toán tổng hợp" nhận hồ sơ lúc 09:00, 09:20, 10:10. HR nhận email lúc 09:00 ("Có hồ sơ ứng tuyển mới cho vị trí Kế toán tổng hợp"). 09:20 và 10:10 không có email riêng; khoảng 12:00 HR nhận một email "Bạn có 2 hồ sơ ứng tuyển mới". Nếu 11:00 HR đã mở chuông và đọc cả hai thì 12:00 không có email.

### 3.6 Nộp lại

- Chỉ được nộp lại khi hồ sơ hiện hành **đã báo "Không phù hợp"** hoặc **đã rút**.
- Tối đa **3 lần nộp** cho một tin (tức 2 lần nộp lại), cách nhau ít nhất 5 phút.
- Muốn **đổi CV** khi hồ sơ còn "Mới/Đã xem": rút rồi nộp lại (tốn một lượt).
- Hồ sơ đang Phù hợp / Phỏng vấn / Trúng tuyển thì không nộp lại được.

---

## 4. Trạng thái hồ sơ và quyết định của NTD

### 4.1 Bảy trạng thái

| Mã | Nhãn | Ai đặt | Kết thúc? |
|---|---|---|---|
| `submitted` | Mới | UV nộp | |
| `viewed` | Đã xem | Hệ thống, khi HR mở CV lần đầu | |
| `shortlisted` | Phù hợp | HR | |
| `interviewed` | Phỏng vấn | HR, hoặc tự động khi gửi lịch phỏng vấn đầu tiên | |
| `accepted` | Trúng tuyển | HR | ✔ |
| `rejected` | Không phù hợp | HR, hệ thống tự từ chối, hoặc do chặn UV | ✔ |
| `withdrawn` | Đã rút | UV | ✔ |

```mermaid
stateDiagram-v2
    [*] --> submitted: UV nộp
    submitted --> viewed: HR mở CV lần đầu
    submitted --> shortlisted
    submitted --> interviewed
    viewed --> shortlisted
    viewed --> interviewed: Gửi lịch PV
    shortlisted --> interviewed: Gửi lịch PV
    submitted --> accepted
    viewed --> accepted
    shortlisted --> accepted
    interviewed --> accepted
    submitted --> rejected: HR / tự từ chối / chặn
    viewed --> rejected
    shortlisted --> rejected
    interviewed --> rejected
    submitted --> withdrawn: UV rút
    viewed --> withdrawn
    shortlisted --> withdrawn
    interviewed --> withdrawn
    accepted --> [*]
    rejected --> [*]
    withdrawn --> [*]
```

### 4.2 "Đã xem"

- Ghi khi HR phụ trách mở CV lần đầu (drawer hồ sơ). Lần mở sau không ghi lại.
- UV được báo **ngay** ("Nhà tuyển dụng đã xem hồ sơ của bạn"), không có khoảng hoàn tác vì đây là sự thật, không phải quyết định.
- Người chấm mở link **không** làm hồ sơ thành "Đã xem".
- UV có tài khoản bị hạn chế: không ghi "Đã xem", không báo.
- HR **tải CV** (xuất PDF): UV được báo "Nhà tuyển dụng đã tải CV của bạn" (theo cài đặt của UV).

### 4.3 Ra quyết định và hoàn tác 15 giây

Mỗi lần HR chọn Phù hợp / Phỏng vấn / Trúng tuyển / Không phù hợp:

1. Hồ sơ đổi trạng thái ngay, ghi lịch sử (ai, lúc nào, từ đâu sang đâu).
2. Thông báo cho UV được **hẹn giờ sau 15 giây** *(cấu hình 0–60)*. Trong khoảng này UV vẫn thấy trạng thái cũ.
3. HR thấy thanh "Hoàn tác". Bấm hoàn tác → hủy thông báo đang chờ, trả hồ sơ về trạng thái trước.
4. Quyết định mới trong khoảng chờ **thay** thông báo cũ (UV chỉ nhận thông báo cuối).
5. Hết 15 giây: thông báo phát ra, không hoàn tác được nữa ("Ứng viên đã nhận thông báo về thay đổi này nên không thể hoàn tác").

Chỉ hoàn tác được **quyết định mới nhất của chính mình**.

**Ví dụ bấm nhầm:** 14:00:00 HR định kéo hồ sơ A sang "Phù hợp" nhưng thả nhầm vào "Không phù hợp". 14:00:06 HR bấm "Hoàn tác". UV không nhận gì, hồ sơ về "Đã xem". Nếu đây là hồ sơ sắp tự từ chối, hạn tự từ chối được lùi để HR còn ít nhất 3 ngày (xem 5.3).

**Ví dụ đổi ý liên tiếp:** HR chọn "Phù hợp" (14:00:00) rồi "Không phù hợp" (14:00:08). UV chỉ nhận một thông báo "Kết quả ứng tuyển…" lúc 14:00:23. HR hoàn tác "Không phù hợp" lúc 14:00:15 → thông báo "Phù hợp" được khôi phục và phát sau 15 giây kể từ lúc hoàn tác.

### 4.4 Các trường hợp đặc biệt khi ra quyết định

| Tình huống | Xử lý |
|---|---|
| Tài khoản UV bị khóa / hạn chế | HR chỉ chọn được "Không phù hợp" |
| Chuyển hàng loạt nhiều hồ sơ | Mỗi hồ sơ một transaction, một khoảng hoàn tác, một thông báo; hồ sơ không hợp lệ (sai bước, UV bị hạn chế) bị bỏ qua và báo số lượng |
| Hồ sơ vừa bị **tự từ chối** nhưng UV chưa nhận email (trong 3 ngày ân hạn) | HR vẫn chuyển sang Phù hợp / Phỏng vấn / Trúng tuyển được; dấu tự từ chối được xóa |
| Gửi lịch phỏng vấn đầu tiên | Hồ sơ tự sang "Phỏng vấn" và báo UV **ngay** (không chờ 15 giây) vì thẻ mời đã hiện trong chat |
| Hồ sơ đã kết thúc | Không đổi được nữa |
| NTD chưa xác thực / bị khóa | Không đọc CV, không ra quyết định |

### 4.5 Chặn ứng viên

- HR chặn UV từ một hồ sơ: lý do, ghi chú, thời hạn (hoặc vĩnh viễn). Áp dụng cho **mọi tin của công ty**.
- Tùy chọn "Từ chối các hồ sơ đang chờ": mọi hồ sơ Mới/Đã xem của UV ở công ty chuyển "Không phù hợp" qua đúng luồng quyết định (UV được báo như từ chối thường, **không** biết bị chặn).
- UV bị chặn nộp hồ sơ mới thì nhận câu trung lập; chat với công ty bị khóa với câu "Cuộc trò chuyện hiện không nhận tin nhắn".
- Gỡ chặn: người đã chặn hoặc owner công ty.

---

## 5. Khi NTD chưa trả lời: nhắc việc và tự từ chối

### 5.1 Hệ thống nhắc HR

- Hồ sơ Mới/Đã xem quá **3 ngày** và **7 ngày** *(cấu hình danh sách mốc)* kể từ lúc nộp → chuông "N hồ sơ vị trí X đang chờ bạn phản hồi" (gom theo tin).
- Chỉ nhắc khi tin **còn nhận hồ sơ**.
- UV vừa tự nhắc trong 24 giờ thì mốc hệ thống được ghi nhận im lặng (không nhắc trùng).
- Người nhận: HR phụ trách nếu còn ở công ty và tài khoản hoạt động; không thì owner; không còn owner thì mọi HR còn hoạt động của công ty.

### 5.2 UV tự nhắc ("Nhắc nhà tuyển dụng")

| Giai đoạn | Mở từ | Khoảng cách | Tối đa |
|---|---|---|---|
| Hồ sơ Mới/Đã xem (tin còn tuyển) | 3 ngày sau khi nộp | 3 ngày | 2 lần |
| Hồ sơ "Phỏng vấn" chờ kết quả | 3 ngày sau buổi PV kết thúc (không có lịch: sau lúc mời PV) | 3 ngày | 2 lần (tính lại từ mốc phỏng vấn) |

Mỗi lần nhắc tạo chuông cho HR và hiện trên dòng thời gian hồ sơ của UV.

### 5.3 Tự từ chối hồ sơ quá hạn

Chỉ khi tin bật **"Tự từ chối hồ sơ quá hạn"** (mặc định bật) và hồ sơ vẫn **Mới/Đã xem**.

```mermaid
sequenceDiagram
    participant HT as Hệ thống
    actor HR as HR phụ trách
    actor UV as Ứng viên
    Note over HT: Ngày 0: UV nộp (hạn = ngày 21, tin chọn 2/3/4/6 tuần)
    HT->>HR: Ngày 18: chuông "N hồ sơ sẽ tự chuyển Không phù hợp" (+ email tổng hợp 8:00 hôm sau nếu chưa đọc)
    HT->>HT: Ngày 21: chuyển "Không phù hợp" (ghi chú "quá hạn xử lý")
    Note over HR,UV: Ngày 21–24: ân hạn 3 ngày, UV chưa biết, HR vẫn đổi được sang Phù hợp/Phỏng vấn/Trúng tuyển
    HT->>UV: Ngày 24: email kết quả (nội dung NTD soạn ở tin) + thông báo trong app
```

- Hạn tính từ **lúc nộp**, mở CV không làm chạy lại.
- HR hoàn tác về Mới/Đã xem khi gần hạn: hạn được lùi để còn ít nhất 3 ngày *(cấu hình)* và nhắc lại.
- Email tự từ chối dùng **nội dung NTD soạn ở tin** (`{job_title}`, `{company_name}`, `{auto_reject_weeks}`), gửi tới email liên hệ trong hồ sơ, nút "Tìm việc làm phù hợp khác".
- **Không bao giờ tự từ chối sau phỏng vấn.** Hồ sơ "Phỏng vấn" chỉ được nhắc ra kết quả (5.4).

### 5.4 Nhắc ra kết quả sau phỏng vấn

- Hồ sơ ở "Phỏng vấn" quá **3 ngày** *(cấu hình)* kể từ buổi PV đã nhận kết thúc muộn nhất (không có lịch: từ lúc mời PV) → chuông "Ứng viên đang chờ kết quả phỏng vấn" một lần.
- Chuông chưa đọc được gom vào **email tổng hợp hằng ngày lúc 08:00** *(cấu hình giờ)*.
- Đổi giờ hoặc thêm vòng làm mốc tính lại.

---

## 6. Đánh giá hồ sơ (chặng Sàng lọc)

Tab **Đánh giá** của drawer hồ sơ gồm: dòng tổng hợp (số phiếu, sao trung bình, phân bố đề xuất), bảng các chặng (Sàng lọc, Vòng 1, Vòng 2…, mỗi chặng có tiến độ, điểm trung bình, đề xuất, nút "Xem chi tiết") và **ghi chú riêng** (chỉ HR phụ trách thấy, không bao giờ gửi UV).

### 6.1 Mẫu phiếu (dùng chung mọi chặng)

- **Đề xuất** (bắt buộc): Rất nên tuyển / Nên tuyển / Chưa nên / Không nên.
- **Sao** 1–5 (không bắt buộc).
- **Điểm mạnh**, **Điều còn băn khoăn** (văn bản).

### 6.2 Ai chấm Sàng lọc

| Người chấm | Ở đâu | Quy tắc |
|---|---|---|
| HR phụ trách | Mục Sàng lọc, "Phiếu của bạn" | Một phiếu, sửa được bất cứ lúc nào khi hồ sơ còn mở |
| Người được mời qua email | Trang `/d/<mã>` | Link có hạn do HR chọn (mặc định 7 ngày, tối đa 30 *(cấu hình)*); một email một link |
| Người chỉ nhận xét miệng | HR **nhập thay** trong popup chi tiết | Ghi tên người nhận xét; phiếu có nhãn "HR nhập thay"; sửa/xóa được |

### 6.3 Mời đánh giá

Hộp thoại **Mời đánh giá** (chung cho Hồ sơ và Vòng N):

- **Đánh giá cho:** Hồ sơ (Sàng lọc) hoặc Vòng N.
- **Người nhận:** tên + email, tối đa 10 mỗi lần. Ô email gợi ý người từng chấm (chỉ email đã được xác nhận thật — người nhận đã mở link hoặc đã chấm).
- **Kiểm tra email trước khi lưu:** sai cấu trúc, đuôi miền gõ nhầm (gợi ý sửa `gmial.com` → `gmail.com`), email của chính UV, email của chính HR (HR chấm ngay trong ProCV) đều bị từ chối; một email chỉ mời một lần trong cùng hộp thoại.
- **Ô "Gửi email"** (mặc định tắt): bật thì người nhận nhận email mời; tắt thì HR tự sao chép link gửi qua Zalo/Teams.
- **Mời lại cùng email cùng mục tiêu** → trả lại link cũ còn hiệu lực, không tạo link thứ hai, không gửi thư lần nữa. Muốn gửi lại thì bấm **"Gửi link qua email"** (tối đa 1 lần / 24 giờ).

HR quản lý link: **Sao chép**, **Nhắc** (email, 1 lần / 24 giờ, chỉ khi người đó chưa chấm), **Thu hồi** (link chết ngay, phiếu đã gửi vẫn giữ).

### 6.4 Trang người chấm `/d/<mã>`

- Ba tab: **Thông tin hồ sơ** (CV gốc hoặc CV dựng + hồ sơ trích xuất), **Đánh giá AI** (nếu UV đồng ý), **Thông tin tuyển dụng**. Nhãn "Còn N ngày".
- Mỗi lần mở được đếm và ghi nhật ký truy cập CV (kênh "link chia sẻ").
- Link sai, hết hạn hay đã thu hồi đều trả cùng một trang 404 — không lộ link nào từng tồn tại.
- Gửi phiếu lần đầu → HR phụ trách nhận chuông "{Người chấm} đã gửi đánh giá "Nên tuyển" cho hồ sơ…". Sửa phiếu sau đó không báo lại.

### 6.5 Đánh giá AI

- Chỉ có khi UV tick "Cho phép AI phân tích".
- Gồm hồ sơ trích xuất (theo mục) và điểm đối sánh CV–JD; HR dùng để xếp hạng danh sách hồ sơ.
- **Chỉ tham khảo**, không chặn hay tự ra quyết định.

---

## 7. Phỏng vấn

### 7.1 Đặt lịch

Ba điểm vào cùng mở một form:

- tab **Phỏng vấn** trong drawer hồ sơ;
- trang **Lịch phỏng vấn**: bấm một ngày (từ hôm nay trở đi, giờ mặc định 09:00) hoặc nút "Đặt lịch";
- kéo / chuyển hồ sơ sang cột "Phỏng vấn".

| Trường | Ràng buộc |
|---|---|
| Tên vòng | Tùy chọn, ≤ 100 ký tự (vd "Vòng 1 – Chuyên môn") |
| Giờ bắt đầu | Ít nhất 5 phút sau hiện tại |
| Thời lượng | 15–480 phút, mặc định 60 |
| Hình thức | Trực tiếp (bắt buộc địa chỉ) / Online (bắt buộc link họp) / Điện thoại |
| Ghi chú cho UV | Hiện trong thẻ mời và tệp `.ics` |
| Ghi chú nội bộ | Chỉ HR/owner thấy, in trong bản xuất lịch; **không bao giờ** gửi UV |
| Người chấm (email) | Tối đa 10 người một vòng, cùng quy tắc email như 6.3; kèm ô "Gửi email mời" (mặc định tắt) |

**Đặt nhiều hồ sơ một lần** (trang lịch): tối đa 20 hồ sơ, phần chung (thời lượng, hình thức, nơi, ghi chú) giống nhau, giờ riêng từng hồ sơ. Mỗi hồ sơ một transaction: hồ sơ lỗi (đã có kết quả, trùng giờ…) không kéo hồ sơ khác; kết quả trả từng dòng.

**Trùng giờ:**

| Trường hợp | Xử lý |
|---|---|
| Hai vòng còn hiệu lực của **cùng hồ sơ** chồng giờ | **Chặn**: "Trùng giờ với một vòng khác của hồ sơ này." |
| HR phụ trách có buổi khác chồng giờ | Cảnh báo, vẫn lưu được |
| Một email người chấm đang giữ link ở buổi khác chồng giờ (bất kể HR nào phụ trách, trong cả công ty) | Cảnh báo ghi rõ tên người chấm, vị trí, HR phụ trách; vẫn lưu được |

**Ví dụ trùng giờ người chấm:** HR An (tin "Backend Dev") mời sếp Cường (`cuong@acme.vn`) chấm buổi 09:00 thứ Bảy. HR Bình (tin "QA") đặt buổi 09:30 cùng ngày và nhập `cuong@acme.vn`. Form của Bình hiện cảnh báo "Cường đang có buổi phỏng vấn Backend Dev (HR An) trùng giờ". Bình tự quyết đổi giờ hay vẫn lưu.

### 7.2 Hệ thống làm gì khi gửi lịch

1. Mở (hoặc dùng lại) hội thoại **ProCV Connect** giữa HR và UV cho hồ sơ, gửi **thẻ mời** vào đó.
2. Hồ sơ chưa ở "Phỏng vấn" → chuyển sang, UV nhận thông báo "Bạn được mời phỏng vấn" ngay.
   Hồ sơ đã ở "Phỏng vấn" (vòng 2, 3…) → UV nhận thông báo "{Công ty} mời bạn phỏng vấn" + **email ngay**.
3. Tạo link chấm cho từng email người chấm. Nếu "Gửi email mời" bật, email **chờ tới khi UV nhận lịch** (`pending_email`), để người chấm không nhận một giờ còn có thể đổi.

### 7.3 Trạng thái một vòng

| Lưu (`status`) | Hiển thị theo giờ hiện tại |
|---|---|
| `proposed` | **Chờ xác nhận** → quá giờ hẹn chưa trả lời: **Hết hạn** (rồi tự hủy, 7.7) |
| `accepted` | **Đã xác nhận** → **Đang diễn ra** (từ giờ bắt đầu) → **Đã diễn ra** (qua giờ kết thúc hoặc khi bấm "Kết thúc") |
| `reschedule_requested` | **UV xin đổi giờ** → quá giờ hẹn chưa có giờ mới: **Hết hạn** (rồi tự hủy) |
| `declined` | **UV từ chối** |
| `cancelled` | **Đã hủy** (HR hủy, hệ thống tự hủy, hoặc hồ sơ đóng) |
| `superseded` | **Đã thay** bằng lịch mới (Đổi giờ) |

```mermaid
stateDiagram-v2
    [*] --> proposed: HR gửi lịch
    proposed --> accepted: UV nhận
    proposed --> declined: UV từ chối
    proposed --> reschedule_requested: UV xin đổi giờ
    reschedule_requested --> superseded: HR gửi giờ mới
    proposed --> superseded: HR đổi giờ
    accepted --> superseded: HR đổi giờ (trước khi buổi kết thúc)
    proposed --> cancelled: HR hủy / quá giờ chưa trả lời / hồ sơ đóng
    reschedule_requested --> cancelled: HR hủy / quá giờ chưa có giờ mới / hồ sơ đóng
    accepted --> cancelled: HR hủy / hồ sơ đóng
    accepted --> accepted: Kết thúc sớm (ended_at)
```

### 7.4 UV trả lời lịch

UV trả lời trên thẻ mời trong chat hoặc ở trang **Lịch phỏng vấn** của tài khoản (`/tai-khoan/lich-phong-van`), kèm lời nhắn tùy chọn (≤ 1000 ký tự).

| Hành động | Khi nào được | Hệ thống làm gì |
|---|---|---|
| **Nhận** | Lịch đang chờ và chưa tới giờ | Vòng → `accepted`; gửi **email kèm `.ics`** cho UV và HR; phát các email mời/đổi giờ đang chờ cho người chấm (kèm `.ics` riêng của người chấm); mốc chờ kết quả cập nhật |
| **Từ chối** | Lịch đang chờ và chưa tới giờ | Vòng → `declined`; thu hồi link chấm của vòng; người chấm **đã nhận email mời** nhận thư hủy |
| **Xin đổi giờ** | Lịch đang chờ và chưa tới giờ (lời nhắn bắt buộc) | Vòng → `reschedule_requested`; HR gửi giờ mới bằng "Đổi giờ" |

Mọi phản hồi: tin hệ thống trong chat, chuông cho HR ("Ứng viên đã nhận / từ chối / đề nghị đổi giờ…").

**Lịch đã nhận là đã chốt.** UV không còn nút nhận / từ chối / xin đổi giờ trên lịch đó. Muốn đổi, UV bấm **Mở cuộc trò chuyện** trên thẻ lịch (hoặc nhắn ngay dưới thẻ lịch trong ProCV Connect) để trao đổi với HR; HR quyết định và dùng **Đổi giờ** (hoặc Hủy). Nhờ vậy một buổi đã xác nhận không bao giờ tự quay về trạng thái treo hay bị hệ thống tự hủy chỉ vì HR chưa kịp đọc đề nghị.

### 7.5 HR đổi giờ, sửa, hủy

| Thao tác | Điều kiện | Kết quả |
|---|---|---|
| **Đổi giờ** (gửi lịch mới thay vòng cũ) | Vòng còn hiệu lực, chưa kết thúc | Vòng cũ → `superseded`; vòng mới `proposed`, UV phải xác nhận lại; link chấm **giữ nguyên** và chuyển sang vòng mới; người chấm đã nhận email sẽ nhận thư "Đổi giờ" **khi UV nhận giờ mới**; vòng cũ đã nhận → `.ics` CANCEL cho UV và HR |
| **Sửa chi tiết** (tên vòng, ghi chú, ghi chú nội bộ, địa điểm, link họp) | Vòng còn hiệu lực, chưa kết thúc | Không cần UV xác nhận lại. Đổi **địa điểm / link họp**: UV nhận thông báo + email "Lịch phỏng vấn đã thay đổi"; vòng đã nhận thì gửi `.ics` cập nhật; người chấm đã nhận email mời nhận thư "Cập nhật địa điểm" |
| Đổi giờ hoặc hình thức | — | Không sửa tại chỗ: phải dùng **Đổi giờ** |
| **Hủy** (kèm lý do tùy chọn) | Vòng chờ / xin đổi / đã nhận | Vòng → `cancelled`; thu hồi link chấm (người đã nhận email mời nhận thư hủy); UV nhận thông báo + email; vòng đã nhận → `.ics` CANCEL |

### 7.6 Nhắc giờ phỏng vấn

Chỉ cho vòng **đã nhận** của hồ sơ chưa đóng:

- **24 giờ trước** và **1 giờ trước**: UV nhận thông báo + email "Sắp đến giờ phỏng vấn"; HR phụ trách nhận chuông (nếu còn ở công ty, tài khoản hoạt động).
- Lịch đặt sát giờ (< 1 giờ) chỉ nhận lần nhắc 1 giờ.

### 7.7 Lời mời không được trả lời

```mermaid
sequenceDiagram
    actor HR
    participant HT as Hệ thống
    actor UV
    HR->>UV: Gửi lịch (thứ Hai 10:00) cho buổi thứ Năm 09:00
    HT->>UV: Thứ Tư 09:00 (24 giờ trước): nhắc trả lời (thông báo + email)
    HT->>HR: Thứ Năm 07:00 (2 giờ trước): "UV chưa trả lời… quá giờ hẹn sẽ tự hủy"
    HT->>HT: Thứ Năm 09:00: quá giờ, tự hủy vòng
    HT->>UV: Thông báo + email "Lịch phỏng vấn đã thay đổi"
    HT->>HT: Thu hồi link chấm, thư hủy cho người chấm đã nhận email mời
```

- Nhắc UV **một lần**, ở mốc muộn hơn giữa "24 giờ trước giờ hẹn" và "nửa thời gian từ lúc gửi đến giờ hẹn" (lịch gửi sát giờ thì nhắc ở nửa thời gian còn lại).
- Báo HR **một lần** khi còn 2 giờ, chỉ với lịch đã gửi từ trước đó (lịch đặt sát giờ thì HR tự biết là gấp).
- Áp dụng tương tự với vòng UV **xin đổi giờ mà HR chưa gửi giờ mới**: báo HR "UV xin đổi giờ nhưng chưa có giờ mới", quá giờ hẹn thì tự hủy.
- HR **không phải dọn tay** vòng treo.

### 7.8 Trong buổi phỏng vấn

- **Kết thúc sớm:** chỉ HR phụ trách, khi buổi đã nhận và đang diễn ra. Mọi nơi tính giờ kết thúc đều dùng `interview_ends_at()` (lúc bấm Kết thúc nếu có, không thì giờ bắt đầu + thời lượng).
- **Chấm ngay trong buổi:** từ giờ bắt đầu, HR chấm trong app, người chấm gửi phiếu trên link.
- **Đọc CV trên lịch:** HR phụ trách đọc CV gốc và hồ sơ trích xuất ở khung xem nhanh. HR khác và owner chỉ thấy thông tin rút gọn.

### 7.9 Tệp lịch `.ics`

| Ai | Khi nhận | Đặc điểm |
|---|---|---|
| UV và HR phụ trách | UV nhận lịch; đổi địa điểm/link của vòng đã nhận; vòng đã nhận bị hủy hoặc thay giờ | Cùng UID qua mọi lần cập nhật; hủy thì `METHOD:CANCEL` → lịch Google/Outlook tự xóa |
| Người chấm (có email) | Thư mời / đổi giờ / cập nhật / hủy của vòng | UID theo link nên đổi giờ, đổi vòng vẫn đè cùng một sự kiện; không đính kèm ở thư nhắc |

### 7.10 Xuất lịch (Excel / PDF A4)

- Ba phạm vi: **Buổi tôi phụ trách**, **Cả công ty**, **Theo người chấm** (email).
- Excel tải ngay; PDF A4 dựng nền (Chromium), kèm **mã QR** mở link chấm.
- Liên hệ UV chỉ có ở buổi người xuất phụ trách. Bản "Theo người chấm" có link + QR của người đó, ghi chú nội bộ, cờ "Trùng giờ"; không có liên hệ UV và điểm của người khác.
- Xuất **không bao giờ tạo link mới** và không gửi thư. Buổi chưa có link ghi "Chưa có link chấm: <lý do>".
- Mỗi lần xuất ghi nhật ký truy cập dữ liệu cá nhân (`pii_access`).

---

## 8. Đánh giá theo vòng phỏng vấn

| Ai | Chấm ở đâu | Từ khi nào | Ghi chú |
|---|---|---|---|
| HR phụ trách | Trong app (popup "Đánh giá Vòng N", hoặc từ trang lịch) | Từ **giờ bắt đầu** của vòng đã nhận | Một phiếu, sửa được |
| Người chấm qua link vòng | `/d/<mã>` | Đọc CV **ngay khi được mời** (chuẩn bị trước buổi); gửi phiếu từ **giờ bắt đầu** | Trước giờ: "Buổi phỏng vấn chưa bắt đầu. Bạn gửi được đánh giá từ lúc buổi bắt đầu." |
| HR nhập thay | Popup chi tiết vòng | Sau khi buổi **kết thúc** | Ghi tên người nhận xét miệng |

- **Mời và nhắc tự động:** khi buổi kết thúc, HR (nếu chưa chấm) nhận chuông "Buổi phỏng vấn … đã kết thúc, mời bạn đánh giá". Sau **24 giờ** hệ thống nhắc **một lần**: chuông cho HR chưa chấm và email nhắc cho mọi người giữ link chưa chấm (tôn trọng giãn cách 24 giờ).
- **Nhắc tay:** nút "Nhắc" trên link vòng chỉ dùng được **sau khi buổi kết thúc**, tối đa 1 lần / 24 giờ.
- **Chấm độc lập:** người chấm qua link không thấy phiếu của ai khác. HR phụ trách và owner thấy tất cả.
- **Hạn link vòng:** 7 ngày sau khi buổi kết thúc. Đổi giờ thì hạn tính lại theo giờ mới.
- **Giới hạn:** tối đa 10 link còn hiệu lực mỗi vòng.
- **Phiếu chỉ tham khảo:** không phiếu nào chặn hay tự ra quyết định. Hộp xác nhận quyết định hiện số phiếu đã có và số người chưa chấm để HR cân nhắc.

**Vòng đời email của một người chấm (vòng):**

```mermaid
flowchart TD
    A[HR nhập email người chấm,<br/>bật 'Gửi email mời'] --> B{UV đã nhận lịch?}
    B -- Chưa --> C[Giữ thư chờ: pending_email = invited]
    B -- Rồi --> D[Gửi thư mời + .ics]
    C -- UV nhận --> D
    C -- UV từ chối / HR hủy / quá giờ --> E[Thu hồi link,<br/>KHÔNG gửi thư vì chưa từng nhận email]
    D -- HR đổi giờ --> F[pending_email = rescheduled]
    F -- UV nhận giờ mới --> G[Thư 'Đổi giờ' + .ics cập nhật]
    D -- HR đổi địa điểm/link --> H[Thư 'Cập nhật địa điểm' + .ics]
    D -- UV từ chối / HR hủy / quá giờ / hồ sơ đóng --> I[Thu hồi link + thư 'Đã hủy' + .ics CANCEL]
    D -- Buổi kết thúc 24h mà chưa chấm --> J[Thư nhắc 1 lần]
```

Người chấm **chỉ** nhận thư đổi giờ / cập nhật / hủy nếu **đã từng nhận email mời**. HR chọn không gửi email (chỉ sao chép link) thì hệ thống cũng không tự gửi các thư này.

---

## 9. Ra quyết định cuối và đóng hồ sơ

### 9.1 Trúng tuyển / Không phù hợp

```mermaid
sequenceDiagram
    actor HR
    participant HT as Hệ thống
    actor UV
    HR->>HT: Trúng tuyển / Không phù hợp
    Note over HT: Hộp xác nhận: liệt kê vòng chưa diễn ra sẽ tự hủy,<br/>số phiếu đã có, số người chưa chấm
    Note over HT: Chờ 15s (HR hoàn tác được, lịch không mất)
    HT->>UV: Thông báo + email kết quả
    HT->>HT: application_closed (sau khoảng hoàn tác)
    HT->>HT: Hủy vòng chưa kết thúc, thu hồi link chấm,<br/>.ics CANCEL, thư hủy cho người chấm, tin hệ thống "Hồ sơ đã có kết quả"
```

- Vòng **đã diễn ra** giữ nguyên cùng phiếu chấm. Chỉ vòng chưa kết thúc bị hủy.
- Lượt quét 5 phút là lưới an toàn: mọi đường đóng hồ sơ (tự từ chối, chặn UV, admin) đều được dọn vòng.

### 9.2 UV rút hồ sơ

- Rút được khi UV **chưa thấy** kết quả — kể cả khi tin đã ngừng tuyển (phỏng vấn có thể vẫn đang chạy).
- Quyết định HR vừa ra nhưng UV chưa được báo (trong 15 giây, hoặc tự từ chối trong 3 ngày ân hạn) **bị bỏ**: thông báo bị hủy, lịch sử ghi "Ứng viên rút hồ sơ trước khi nhận kết quả". Rút hồ sơ **không làm lộ** quyết định.
- HR nhận chuông "Một ứng viên đã rút hồ sơ khỏi vị trí X" (không email).
- Vòng chưa kết thúc bị hủy **ngay**, ghi chú "Ứng viên đã rút hồ sơ."; người chấm đã nhận email nhận thư hủy.
- Chat chỉ đọc cho đến khi UV nộp lại.

**Ví dụ:** 16:00:00 HR chọn "Không phù hợp". 16:00:05 UV (chưa biết) bấm "Rút hồ sơ". Kết quả: hồ sơ "Đã rút", UV không bao giờ nhận thông báo từ chối; lịch sử phía HR thấy quyết định bị gạch kèm ghi chú.

---

## 10. Sau khi hồ sơ đóng

| Việc | Quy tắc |
|---|---|
| **Chat ProCV Connect** | "Không phù hợp" đã báo UV → đóng gửi tin hai bên, vẫn xem lịch sử. "Trúng tuyển" → vẫn nhắn được (ngày đi làm, giấy tờ). "Đã rút" → chỉ đọc đến khi nộp lại |
| **Nút trên hồ sơ** | Đặt lịch, mời chấm, nhập thay, kết thúc buổi đều tắt |
| **Nộp lại** | Theo 3.6 (chỉ sau Không phù hợp / Đã rút) |
| **Kho ứng viên** | HR có thể lưu UV vào kho tiềm năng; UV nhận thông báo và tự gỡ được |
| **NTD xóa hồ sơ** ([ADR-0034](../adr/adr-0034-recruiter-application-deletion.md)) | Chỉ hồ sơ đã đóng **và UV đã nhận kết quả**. Hủy vĩnh viễn: bản CV đã nộp và tệp, thư giới thiệu, liên hệ, ghi chú, phiếu và link chấm (cả các vòng), mục kho ứng viên; các lần nộp trước vào cùng tin bị xóa theo. Giữ: dòng hồ sơ (cho lịch sử UV, giới hạn nộp lại, báo cáo), tin nhắn chat, lịch phỏng vấn, nhật ký truy cập. UV thấy dòng "đã bị nhà tuyển dụng xóa" |

---

## 11. Người phụ trách rời công ty, tài khoản bị khóa

### 11.1 Rời công ty ([ADR-0046](../adr/adr-0046-company-leave-and-unlink.md))

| Trường hợp | Luồng |
|---|---|
| HR gửi yêu cầu rời, công ty có owner hoạt động | Owner nhận chuông, duyệt trong **72 giờ** và chọn: **Bàn giao** (mặc định: tin, chiến dịch, hồ sơ, lịch, chat sang thành viên được chọn, mặc định owner) hoặc **Đóng tin đang mở**. Quá 72 giờ: hệ thống tự hoàn tất kiểu "đóng tin" |
| Công ty một người, hoặc không còn owner hoạt động | Rời ngay một bước, tự đóng tin/chiến dịch đang mở |
| Owner / admin gỡ thành viên | Chọn như trên; điều kiện chặn duy nhất: owner còn thành viên khác thì phải chuyển quyền owner trước |

Khi người rời đi khỏi công ty:

- mất mọi link chấm của công ty có email của họ (thu hồi, không gửi thư);
- nếu tin **không được bàn giao**: các vòng chưa diễn ra của tin đó bị hủy với ghi chú "Người phụ trách tuyển dụng đã thay đổi; công ty sẽ liên hệ đặt lại lịch nếu cần" — UV được báo như hủy thường;
- dữ liệu ở lại công ty cũ; sang công ty mới không thấy dữ liệu cũ (lọc theo `company_id` hiện tại).

### 11.2 HR phụ trách bị khóa hoặc đang chờ bàn giao

- Nhắc việc (hồ sơ chờ phản hồi, chờ kết quả) chuyển cho **owner**; không có owner thì cho mọi HR còn hoạt động.
- Nhắc giờ phỏng vấn, email `.ics` không gửi cho HR không còn "trực".
- Chat khóa với lý do "Đang bàn giao" cho tới khi bàn giao xong.
- NTD bị khóa / chưa xác thực: tin không nhận hồ sơ mới, không đọc CV.

### 11.3 UV bị khóa tài khoản

- HR chỉ chọn được "Không phù hợp"; không ghi "Đã xem".
- UV không nhận email (bỏ qua với lý do `account_restricted`).
- Chat khóa; mở lại khi tài khoản được mở.

---

## 12. Ma trận email

**Chung cho mọi email:**

- Admin tắt "Email nghiệp vụ" (`business_emails_enabled`) → không email nghiệp vụ nào được gửi.
- Email gửi UV đứng **tên và logo công ty**; email gửi NTD đứng tên ProCV.
- Môi trường local đặt `EMAIL_BACKEND` console: email chỉ in ra log worker.

### 12.1 Email gửi Ứng viên

| # | Sự kiện | Tiêu đề (ví dụ) | Gửi khi | Tắt được? | Gom / ngay |
|---|---|---|---|---|---|
| U1 | Nộp hồ sơ thành công | "Chúc mừng bạn đã ứng tuyển thành công vị trí X" | Ngay sau khi nộp | Có ("Hồ sơ được tiếp nhận") | Gom |
| U2 | HR xem CV | "Nhà tuyển dụng đã xem hồ sơ của bạn" | Ngay khi HR mở CV lần đầu | Có ("Hoạt động CV") | Gom |
| U3 | HR tải CV | "Nhà tuyển dụng đã tải CV của bạn" | Khi HR xuất CV | Có ("Hoạt động CV") | Gom |
| U4 | Phù hợp | "Hồ sơ của bạn được đánh giá phù hợp" | Sau 15 giây hoàn tác | **Không** | Gom |
| U5 | Mời phỏng vấn (lần đầu chuyển sang "Phỏng vấn") | "Bạn được mời phỏng vấn" | Ngay khi gửi lịch đầu tiên | Không | Gom |
| U6 | Trúng tuyển | "Chúc mừng, bạn đã trúng tuyển" | Sau 15 giây | Không | Gom |
| U7 | Không phù hợp (HR chọn hoặc do chặn) | "Kết quả ứng tuyển vị trí X" | Sau 15 giây | Không | Gom |
| U8 | **Tự từ chối** | "Kết quả ứng tuyển vị trí X" (nội dung NTD soạn ở tin) | 3 ngày sau khi tự từ chối, nếu HR không đổi | Không | Riêng |
| U9 | Lịch phỏng vấn mới (vòng 2+, đổi giờ) | "{Công ty} mời bạn phỏng vấn" | Ngay | Không | **Ngay** |
| U10 | Nhắc trả lời lịch | (cùng loại U9) | 24 giờ trước giờ hẹn (hoặc nửa thời gian còn lại) | Không | Ngay |
| U11 | Lịch thay đổi: đổi địa điểm/link, HR hủy, tự hủy vì không trả lời | "Lịch phỏng vấn vị trí X đã thay đổi" | Ngay | Không | Ngay |
| U12 | Nhắc giờ | "Sắp đến giờ phỏng vấn vị trí X" | 24 giờ và 1 giờ trước (vòng đã nhận) | Không | Ngay |
| U13 | Tệp lịch `.ics` | "Lịch phỏng vấn vị trí X" / "Đã hủy lịch phỏng vấn vị trí X" | UV nhận lịch; đổi nơi; vòng đã nhận bị hủy/thay giờ/UV xin đổi | Không | Ngay |
| U14 | Kho ứng viên, lời mời ứng tuyển, lời mời kết nối | … | Khi HR thao tác | Có | Gom |
| U15 | Tin nhắn chưa đọc | Tổng hợp tin nhắn ProCV Connect | 30 phút sau tin chưa đọc *(cấu hình)*, mỗi người tối đa 1 email / 6 giờ | Có | Gom theo người |

**Luật "Gom":** mỗi UV nhận tối đa **1 email cập nhật / 3 giờ** *(cấu hình 0–24)*; các thông báo đến trong khoảng đó đi chung một email tổng hợp. Thông báo phỏng vấn (U9–U12) luôn đi **ngay, riêng**. Bộ điều phối chạy mỗi phút.

**Email bị bỏ qua khi:** UV chưa xác thực email, tài khoản bị hạn chế, **đã đọc thông báo đó trong app** trước khi email đi, hoặc tắt loại đó trong cài đặt (chỉ với loại "Tắt được").

### 12.2 Email gửi Nhà tuyển dụng (HR phụ trách)

| # | Sự kiện | Gửi tới | Khi nào | Tắt được? |
|---|---|---|---|---|
| N1 | Hồ sơ mới | Địa chỉ nhận hồ sơ của tin (mặc định email người đăng) | Hồ sơ đầu ngay; sau đó gom mỗi 3 giờ *(cấu hình)*; bỏ nếu đã đọc chuông | Có ("Email hồ sơ mới") + công tắc admin |
| N2 | Tổng hợp nhắc việc | HR (hoặc owner khi HR không trực) | **08:00 hằng ngày** *(cấu hình)*, gồm chuông chưa đọc 24 giờ qua về "sắp tự từ chối" và "chờ kết quả phỏng vấn"; tối đa 1 email/ngày | Có ("Email nhắc việc") |
| N3 | Tệp lịch `.ics` | HR phụ trách (khi còn trực) | Như U13 | Không |
| N4 | Tin nhắn chưa đọc | HR phụ trách | Như U15 | Có |

Các chuông khác của NTD (UV trả lời lịch, rút hồ sơ, có phiếu mới, mời chấm, nhắc 3/7 ngày, UV tự nhắc) **chỉ trong app**, không email.

### 12.3 Email gửi Người chấm

| # | Loại | Tiêu đề | Khi nào | Kèm `.ics` |
|---|---|---|---|---|
| R1 | Mời (Sàng lọc) | "Mời bạn đánh giá ứng viên vị trí X" | Ngay khi HR mời (bật "Gửi email") | Không |
| R2 | Mời (Vòng) | như trên | Khi UV **nhận** lịch (nếu mời lúc lịch còn chờ) hoặc ngay (nếu vòng đã nhận) | Có |
| R3 | Nhắc | "Nhắc: mời bạn đánh giá ứng viên vị trí X" | Tự động 24 giờ sau khi buổi kết thúc (1 lần); HR bấm Nhắc (≤ 1/24 giờ) | Không |
| R4 | Đổi giờ | "Đổi giờ phỏng vấn vị trí X" | Khi UV nhận giờ mới — chỉ người đã nhận R2 | Có |
| R5 | Cập nhật địa điểm | "Cập nhật địa điểm phỏng vấn vị trí X" | HR đổi địa điểm/link — chỉ người đã nhận R2 | Có |
| R6 | Hủy | "Đã hủy buổi phỏng vấn vị trí X" | UV từ chối, HR hủy, tự hủy vì không trả lời, hồ sơ đóng — chỉ người đã nhận R2 và **chưa chấm** | Có (CANCEL) |
| R7 | Gửi lại link | như R1 | HR bấm "Gửi link qua email" (≤ 1/24 giờ) | Có nếu là link vòng |

---

## 13. Ma trận thông báo trong app

### 13.1 Ứng viên (chuông + trang Hồ sơ ứng tuyển)

Nộp thành công · NTD xem CV · NTD tải CV · Phù hợp · Mời phỏng vấn · Trúng tuyển · Không phù hợp · Lịch mới / thay đổi / nhắc giờ · Lưu vào kho · Lời mời ứng tuyển / kết nối. Thẻ lịch và tin hệ thống trong ProCV Connect cập nhật realtime.

### 13.2 HR phụ trách (chuông realtime)

| Sự kiện | Nội dung |
|---|---|
| Hồ sơ mới | "Có hồ sơ mới cho vị trí X." |
| UV rút hồ sơ | "Một ứng viên đã rút hồ sơ khỏi vị trí X." |
| Chờ phản hồi (3/7 ngày, UV tự nhắc) | "N hồ sơ vị trí X đang chờ bạn phản hồi." |
| Sắp tự từ chối | "N hồ sơ vị trí X sẽ tự động chuyển sang "Không phù hợp"…" |
| Chờ kết quả phỏng vấn | "Ứng viên đang chờ kết quả phỏng vấn vị trí X." |
| UV trả lời lịch | "Ứng viên đã nhận / từ chối / đề nghị đổi giờ phỏng vấn vị trí X." |
| Lịch sắp tới mà UV chưa trả lời | "Ứng viên chưa trả lời lịch phỏng vấn… Quá giờ hẹn… buổi sẽ tự hủy." |
| Nhắc giờ | "Sắp đến giờ phỏng vấn vị trí X (HH:MM dd/mm)." |
| Buổi kết thúc / nhắc chấm | "Buổi phỏng vấn … đã kết thúc, mời bạn đánh giá." |
| Có phiếu mới qua link | "{Người chấm} đã gửi đánh giá "Nên tuyển" cho hồ sơ …" |
| Yêu cầu rời công ty (cho owner) | Yêu cầu chờ duyệt |

---

## 14. Tác vụ nền

| Tác vụ | Nhịp | Làm gì |
|---|---|---|
| `dispatch-candidate-notifications` | 1 phút | Phát thông báo UV đến hạn (hết 15 giây / 3 ngày ân hạn), gửi email theo luật gom |
| `process-automatic-application-rejections` | 5 phút | Báo trước 3 ngày → tự từ chối → email sau 3 ngày ân hạn |
| `send-new-application-emails` | 5 phút | Email hồ sơ mới gom theo NTD |
| `send-interview-reminders` | 5 phút | (1) hủy vòng của hồ sơ đã đóng; (2) nhắc giờ 24h/1h; (3) nhắc UV trả lời, báo HR còn 2 giờ, tự hủy vòng treo; (4) mời/nhắc chấm vòng vừa kết thúc |
| `send-unread-message-emails` | 5 phút | Email tin nhắn chưa đọc |
| `send-unanswered-application-reminders` | 1 giờ | Nhắc HR mốc 3/7 ngày |
| `send-interview-decision-reminders` | 1 giờ | Nhắc ra kết quả sau phỏng vấn |
| `send-recruiter-reminder-digests` | 1 giờ (gửi sau 08:00) | Email tổng hợp nhắc việc hằng ngày |
| `process-due-company-leave-requests` | 15 phút | Tự hoàn tất yêu cầu rời công ty quá 72 giờ |
| `close_application_rounds` (hẹn giờ) | Theo sự kiện | Hủy vòng sau khi hồ sơ đóng + khoảng hoàn tác |

Thao tác người dùng (gửi email lịch, email người chấm, email hồ sơ mới đầu tiên) đẩy vào hàng đợi **sau khi transaction ghi xong**; lỗi hàng đợi không chặn thao tác — lượt quét định kỳ gửi bù.

---

## 15. Giá trị cấu hình

| Khóa | Mặc định | Khoảng | Ý nghĩa |
|---|---|---|---|
| `application_max_per_job` | 3 | 1–10 | Số lần nộp tối đa vào một tin |
| `application_reapply_cooldown_minutes` | 5 | 0–1440 | Chờ giữa hai lần nộp |
| `candidate_status_notify_delay_seconds` | 15 | 0–60 | Khoảng hoàn tác quyết định |
| `candidate_reminder_after_days` / `_interval_days` / `_max` | 3 / 3 / 2 | — | Nút "Nhắc nhà tuyển dụng" |
| `recruiter_reminder_days` | [3, 7] | 1–60 | Mốc hệ thống nhắc HR |
| `recruiter_reminders_enabled` | bật | — | Bật/tắt nhắc HR |
| `recruiter_reminder_digest_hour` | 8 | 0–23 | Giờ email tổng hợp nhắc việc |
| `auto_reject_min_notice_days` | 3 | 1–14 | Báo trước tự từ chối; hạn tối thiểu sau hoàn tác |
| `auto_reject_email_grace_days` | 3 | 0–14 | Ân hạn trước khi email tự từ chối |
| Tin: `auto_reject_after_days` | 21 | 14/21/28/42 | Hạn tự từ chối của tin |
| `interview_decision_reminder_days` | 3 | 1–30 | Nhắc ra kết quả sau PV |
| `new_application_email_cooldown_hours` | 3 | 0–24 | Gom email hồ sơ mới |
| `candidate_notification_email_cooldown_hours` | 3 | 0–24 | Gom email cập nhật cho UV |
| `review_link_max_days` | 30 | 1–90 | Hạn tối đa link chấm hồ sơ |
| `connect_unread_email_delay_minutes` / `_cooldown_hours` | 30 / 6 | — | Email tin nhắn chưa đọc |
| Cố định trong mã | — | — | Đặt lịch trước ≥ 5 phút; nhắc giờ 24h/1h; báo HR lịch chưa trả lời 2 giờ trước; link vòng hết hạn 7 ngày sau buổi; ≤ 10 người chấm/vòng; ≤ 20 hồ sơ/lần đặt hàng loạt; nhắc / gửi lại link ≤ 1 lần/24 giờ; yêu cầu rời công ty tự hoàn tất sau 72 giờ |

---

## 16. Kịch bản mẫu từ đầu đến cuối

Bối cảnh chung: Công ty **ACME**, HR **An** (`an@acme.vn`) đăng tin **"Backend Developer"** (tự từ chối sau 3 tuần). Sếp kỹ thuật **Cường** (`cuong@acme.vn`, cũng có tài khoản HR) và chuyên gia ngoài **Dũng** (`dung@gmail.com`) tham gia chấm. Ứng viên **Hà**.

### 16.1 Luồng chuẩn: nộp → sàng lọc → 2 vòng → trúng tuyển

| Thời điểm | Ai | Việc | Hệ thống | Email |
|---|---|---|---|---|
| T2 01/12 09:00 | Hà | Nộp CV "Backend 2026", tick đồng ý dữ liệu và AI | Chụp CV, tạo hồ sơ Mới, đẩy việc AI | Hà: "Chúc mừng bạn đã ứng tuyển…" · An: "Có hồ sơ ứng tuyển mới…" |
| 09:40 | An | Mở CV | Hồ sơ → Đã xem | Hà: "Nhà tuyển dụng đã xem hồ sơ" (gom; nếu Hà đã đọc trong app thì không email) |
| 10:00 | An | Chấm phiếu Sàng lọc "Nên tuyển", 4★; mời Cường chấm hồ sơ (link 7 ngày, bật Gửi email) | Tạo link `/d/aB3…` | Cường: "Mời bạn đánh giá ứng viên vị trí Backend Developer" |
| 14:00 | Cường | Mở link, chấm "Rất nên tuyển" | Ghi phiếu | — (An nhận chuông) |
| T3 02/12 09:00 | An | Đặt **Vòng 1** T5 04/12 09:00, Online, link Meet; người chấm Cường, bật "Gửi email mời" | Hồ sơ → Phỏng vấn; thẻ mời trong chat; link vòng cho Cường, thư **chờ** | Hà: "Bạn được mời phỏng vấn" (gom) |
| 02/12 20:00 | Hà | Bấm **Nhận** | Vòng → đã nhận; phát thư chờ | Hà + An: "Lịch phỏng vấn…" kèm `.ics` · Cường: thư mời vòng kèm `.ics` |
| T4 03/12 09:00 | HT | Nhắc 24 giờ | | Hà: "Sắp đến giờ phỏng vấn…" · An: chuông |
| T5 04/12 08:00 | HT | Nhắc 1 giờ | | Hà: email · An: chuông |
| 09:00–09:45 | An, Cường | Phỏng vấn; 09:45 An bấm **Kết thúc** | Chấm mở từ 09:00 | — |
| 09:50 | Cường | Chấm Vòng 1 "Nên tuyển" trên link | | — (An nhận chuông) |
| 10:00 | An | Đặt **Vòng 2** T2 08/12 14:00 Trực tiếp tại văn phòng; mời Dũng (bật email) | Thẻ mời mới; thư Dũng chờ | Hà: "ACME mời bạn phỏng vấn" (**ngay**, vì hồ sơ đã ở Phỏng vấn) |
| T6 05/12 | Hà | Nhận lịch | | Hà + An: `.ics` · Dũng: thư mời + `.ics` |
| T2 08/12 14:00–15:00 | | Vòng 2 diễn ra, hết giờ tự "Đã diễn ra" | An nhận chuông "Buổi… đã kết thúc, mời bạn đánh giá" (nếu chưa chấm) | — |
| T3 09/12 15:00 | HT | Dũng chưa chấm sau 24 giờ | Nhắc một lần | Dũng: "Nhắc: mời bạn đánh giá…" |
| 09/12 16:00 | An | Chọn **Trúng tuyển** (hộp xác nhận: Vòng 2 có 1 phiếu HR, Dũng chưa chấm) | Chờ 15 giây → báo Hà; đóng hồ sơ (không vòng nào chưa diễn ra) | Hà: "Chúc mừng, bạn đã trúng tuyển" |

Chat vẫn mở để trao đổi ngày đi làm. Link của Dũng hết hạn 15/12 (7 ngày sau buổi).

### 16.2 HR không trả lời → tự từ chối

| Thời điểm | Diễn biến |
|---|---|
| 01/12 | Hà nộp vào tin "QA" (hạn 3 tuần → 22/12) |
| 04/12, 08/12 | An nhận chuông "hồ sơ đang chờ bạn phản hồi" (mốc 3, 7 ngày) |
| 04/12 trở đi | Hà thấy nút "Nhắc nhà tuyển dụng"; bấm 04/12 và 07/12 (hết 2 lượt) |
| 19/12 | An nhận chuông "sẽ tự chuyển Không phù hợp"; 20/12 08:00 email tổng hợp nếu chưa đọc |
| 22/12 | Hệ thống chuyển "Không phù hợp" (Hà chưa biết) |
| 23/12 | An xem lại, thấy phù hợp → chuyển "Phù hợp" (được, vì còn ân hạn). Hà nhận "Hồ sơ của bạn được đánh giá phù hợp" |
| *Nhánh khác:* 25/12 | An không làm gì → Hà nhận email kết quả với nội dung An soạn ở tin; từ đây Hà có thể nộp lại (lượt 2/3) |

### 16.3 UV xin đổi giờ, rồi không ai chốt

1. An đặt Vòng 1 T5 09:00, mời Cường (bật email). Thư Cường chờ.
2. T3 Hà bấm **Xin đổi giờ** kèm "Em bận thi đến 11h". An nhận chuông.
3. An bận, không gửi giờ mới. T5 07:00 An nhận chuông "UV xin đổi giờ nhưng chưa có giờ mới. Quá giờ hẹn, buổi sẽ tự hủy."
4. T5 09:00 hệ thống tự hủy vòng: Hà nhận "Lịch phỏng vấn đã thay đổi"; link Cường bị thu hồi, **không có thư** vì Cường chưa từng nhận thư mời.
5. Hồ sơ vẫn "Phỏng vấn"; An đặt lại vòng mới khi cần.

*Nếu ở bước 3 An gửi giờ mới T6 14:00:* vòng cũ → "Đã thay", vòng mới chờ Hà; link Cường chuyển sang vòng mới; khi Hà nhận, Cường nhận **thư mời** (thư đầu tiên của Cường) kèm `.ics` T6 14:00.

### 16.4 UV đã nhận lịch rồi muốn đổi

- Vòng T5 09:00 đã nhận. T4 Hà bị ốm: thẻ lịch không còn nút "Xin đổi giờ", Hà bấm **Mở cuộc trò chuyện** và báo An.
- An dùng **Đổi giờ** sang T2 tuần sau: vòng cũ "Đã thay", Hà và An nhận `.ics` CANCEL giờ cũ; vòng mới chờ Hà xác nhận; Cường (đã nhận thư mời) nhận thư "Đổi giờ" khi Hà nhận giờ mới.
- An không đọc tin kịp: buổi T5 09:00 **vẫn giữ nguyên** (không tự hủy); sau buổi An hủy hoặc đặt lại.

### 16.5 Ra kết quả khi còn vòng sắp tới

Hồ sơ có Vòng 1 (đã diễn ra) và Vòng 2 (T2 tuần sau, đã nhận, Dũng đã nhận thư mời). An chọn "Không phù hợp" ngay:

- Hộp xác nhận: "Các vòng chưa diễn ra sẽ tự hủy: Vòng 2 – T2 08/12 14:00".
- Sau 15 giây Hà nhận "Kết quả ứng tuyển…". Vòng 2 bị hủy (ghi "Hồ sơ đã có kết quả."); Hà và An nhận `.ics` CANCEL; Dũng nhận thư "Đã hủy buổi phỏng vấn…" + CANCEL; chat có tin hệ thống; chat đóng hai bên.
- Nếu An **hoàn tác** trong 15 giây: không gì bị hủy, Vòng 2 giữ nguyên.

### 16.6 UV rút hồ sơ giữa chừng

Hà đã nhận Vòng 1 ngày mai, hôm nay nhận offer nơi khác và bấm **Rút hồ sơ**:

- Hồ sơ → Đã rút; An nhận chuông.
- Vòng 1 hủy ngay (ghi "Ứng viên đã rút hồ sơ."), `.ics` CANCEL cho Hà và An, Cường nhận thư hủy, link thu hồi.
- Chat chỉ đọc. Hà còn nộp lại được (nếu chưa hết lượt) sau 5 phút.

### 16.7 HR An nghỉ việc

- An gửi yêu cầu rời ACME; owner Mai nhận chuông.
- *Mai duyệt trong 72 giờ, chọn Bàn giao cho Bình:* mọi tin, hồ sơ, lịch, chat sang Bình; buổi sắp tới **giữ nguyên**, Bình là HR phụ trách mới; link chấm của khách giữ nguyên; link mà An là người nhận bị thu hồi.
- *Mai không xử lý:* sau 72 giờ hệ thống tự hoàn tất: đóng tin đang mở, kết thúc chiến dịch đang chạy, hủy vòng sắp tới của tin An (UV được báo kèm ghi chú "Người phụ trách tuyển dụng đã thay đổi…"); An tách khỏi công ty.
- Trong thời gian chờ: nhắc việc của tin An gửi Mai; chat khóa "Đang bàn giao".

### 16.8 Bấm nhầm và hoàn tác

- An kéo 10 hồ sơ sang "Không phù hợp" hàng loạt, nhận ra nhầm cột. Mỗi hồ sơ có khoảng hoàn tác riêng 15 giây; An hoàn tác từng hồ sơ kịp thì UV không nhận gì. Hồ sơ nào quá 15 giây thì UV đã nhận kết quả, không sửa được (UV có thể nộp lại).

### 16.9 Công ty chặn ứng viên

UV Tú gửi tin nhắn quấy rối. An chặn Tú 90 ngày, tick "Từ chối các hồ sơ đang chờ". Tú có hồ sơ "Mới" ở tin của Bình: hồ sơ chuyển "Không phù hợp", Tú nhận thông báo kết quả bình thường (không biết bị chặn). Tú nộp tin khác của ACME: "Bạn không thể ứng tuyển vào tin này lúc này." Sau 90 ngày chặn tự hết.

---

## 17. Tra cứu nhanh tình huống

| Tình huống | Kết quả |
|---|---|
| UV bấm "Ứng tuyển" hai lần liên tiếp | Một hồ sơ (khóa ghi tài khoản); lần hai báo đã ứng tuyển |
| UV muốn đổi CV đã nộp | Rút rồi nộp lại (tốn một lượt, chờ 5 phút) |
| UV sửa/xóa CV sau khi nộp | NTD vẫn đọc bản chụp lúc nộp |
| CV đang được phân tích | Không nộp được, chờ vài giây |
| Tin hết hạn / bị ẩn khi UV đang điền | Báo "Tin tuyển dụng này hiện không nhận hồ sơ." |
| Tin ngừng tuyển sau khi UV nộp | Hồ sơ vẫn xử lý bình thường; UV vẫn rút được; mốc nhắc 3/7 ngày dừng; tự từ chối vẫn chạy |
| UV không đồng ý AI | NTD không thấy hồ sơ trích xuất/điểm AI của hồ sơ đó; người chấm thấy tab AI trống |
| NTD bấm nhầm quyết định | Hoàn tác trong 15 giây, UV không biết |
| NTD muốn quay "Phỏng vấn" về "Phù hợp" | Không được (chỉ đi tới) |
| UV bị khóa tài khoản | NTD chỉ chọn "Không phù hợp" |
| Hồ sơ vừa tự từ chối, NTD đổi ý | Được trong 3 ngày ân hạn |
| UV rút đúng lúc NTD vừa từ chối | Rút thắng, quyết định bị bỏ, UV không bao giờ biết |
| UV không trả lời lịch | Nhắc 1 lần → báo HR 2 giờ trước → tự hủy khi quá giờ |
| UV xin đổi giờ, HR im lặng | Báo HR 2 giờ trước → tự hủy khi quá giờ |
| UV đã nhận lịch rồi muốn đổi | Không có nút; nhắn tin HR, HR dùng Đổi giờ. Buổi giữ nguyên tới khi HR đổi |
| HR đổi giờ vòng đã nhận | Vòng mới chờ UV xác nhận lại; `.ics` CANCEL giờ cũ; người chấm nhận thư đổi giờ khi UV chốt |
| HR đổi địa điểm vòng đã nhận | Không cần xác nhận lại; UV + người chấm (đã nhận email) được báo; `.ics` cập nhật |
| Hai vòng cùng hồ sơ trùng giờ | Bị chặn |
| Người chấm có buổi khác trùng giờ | Chỉ cảnh báo |
| Người chấm mở link trước buổi | Đọc được CV, chưa gửi phiếu được |
| Người chấm nhập email của UV | Bị từ chối |
| HR nhập email của chính mình làm người chấm | Bị từ chối (HR chấm trong app) |
| Mời lại cùng email | Trả lại link cũ, không gửi thư lần hai |
| Link hết hạn / thu hồi | Trang 404 chung; phiếu đã gửi vẫn giữ |
| Ra kết quả khi còn vòng sắp tới | Vòng tự hủy sau 15 giây, mọi bên được báo |
| Ra kết quả khi người chấm chưa chấm | Được; phiếu chỉ tham khảo |
| Sau phỏng vấn HR không ra kết quả | Nhắc sau 3 ngày + email tổng hợp; **không** tự từ chối |
| Trúng tuyển | Chat vẫn mở |
| Không phù hợp | Chat đóng hai bên (sau khi UV được báo); UV nộp lại được nếu còn lượt |
| NTD muốn xóa hồ sơ đang xét | Không được; chỉ xóa hồ sơ đã đóng và UV đã nhận kết quả |
| HR phụ trách nghỉ việc | Bàn giao (buổi giữ nguyên) hoặc đóng tin (buổi sắp tới bị hủy); quá 72 giờ tự đóng |
| HR phụ trách bị khóa | Nhắc việc chuyển owner; chat khóa "Đang bàn giao" |
| HR khác trong công ty xem lịch | Thấy toàn công ty, chỉ đọc, không có liên hệ UV/link |
| Admin tắt email nghiệp vụ | Không email nào đi; thông báo trong app vẫn có |
