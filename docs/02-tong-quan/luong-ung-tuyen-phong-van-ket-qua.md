# Luồng ứng tuyển, phỏng vấn và kết quả

Tài liệu này mô tả một hồ sơ ứng tuyển đi từ lúc nộp đến khi có kết quả:

- ai làm gì và lúc nào;
- hệ thống tự làm gì;
- ứng viên thấy gì.

Chi tiết từng phần nằm ở [đặc tả lịch phỏng vấn](../01-phan-tich/dac-ta-lich-phong-van.md), [ProCV Connect](../01-phan-tich/dac-ta-procv-connect.md), [ADR-0042](../adr/adr-0042-interview-round-reviews.md) và [ADR-0043](../adr/adr-0043-interview-flow-unification.md).

Các mốc thời gian đánh dấu *(cấu hình)* được admin chỉnh ở Cấu hình hệ thống, nhóm "Ứng tuyển & SLA". Giá trị ghi trong tài liệu là mặc định.

## 1. Vai trò

| Vai trò | Là ai | Làm được gì |
|---|---|---|
| Ứng viên | Người nộp hồ sơ | Nộp, theo dõi, nhắc NTD, rút hồ sơ; nhận, từ chối hoặc xin đổi lịch phỏng vấn; nhắn tin |
| Người phụ trách | Người đăng tin (`job.posted_by`); đổi người khi bàn giao | Xem CV, ra quyết định, đặt/đổi/hủy lịch, mời đánh giá, nhập phiếu thay, ghi chú riêng |
| Người phỏng vấn | Đồng nghiệp cùng công ty được thêm vào một vòng (tối đa 10) | Thấy lịch, đọc CV khi vòng còn hiệu lực, kết thúc buổi, chấm phiếu vòng |
| Người chấm | Đồng nghiệp hoặc người ngoài nhận **link cá nhân** | Đọc CV và chấm trên trang `/d/<mã>` (Hồ sơ hoặc Vòng N) |
| Owner công ty | Quản lý công ty | Xem lịch toàn công ty (dạng rút gọn), bàn giao khi có người rời đi |
| Hệ thống | Celery và tín hiệu nội bộ | Nhắc việc, tự từ chối, hủy vòng khi hồ sơ đóng, gửi thông báo và email |

## 2. Trạng thái hồ sơ

| Mã | Nhãn | Ai đặt |
|---|---|---|
| `submitted` | Mới | Ứng viên nộp |
| `viewed` | Đã xem | Hệ thống, khi NTD mở CV lần đầu |
| `shortlisted` | Phù hợp | NTD |
| `interviewed` | Phỏng vấn | NTD, hoặc tự động khi gửi lịch phỏng vấn đầu tiên |
| `accepted` | Trúng tuyển | NTD (kết thúc) |
| `rejected` | Không phù hợp | NTD, hoặc hệ thống tự từ chối (kết thúc) |
| `withdrawn` | Đã rút | Ứng viên (kết thúc) |

```mermaid
stateDiagram-v2
    [*] --> submitted: Ứng viên nộp
    submitted --> viewed: NTD mở CV lần đầu
    submitted --> shortlisted
    submitted --> interviewed
    viewed --> shortlisted
    viewed --> interviewed: Gửi lịch PV
    shortlisted --> interviewed: Gửi lịch PV
    submitted --> accepted
    viewed --> accepted
    shortlisted --> accepted
    interviewed --> accepted
    submitted --> rejected: NTD hoặc tự từ chối
    viewed --> rejected
    shortlisted --> rejected
    interviewed --> rejected
    submitted --> withdrawn: Ứng viên rút
    viewed --> withdrawn
    shortlisted --> withdrawn
    interviewed --> withdrawn
    accepted --> [*]
    rejected --> [*]
    withdrawn --> [*]
```

Quy tắc:

- **Chỉ đi tới.** NTD được bỏ qua bước, nhưng không quay lại bước trước. Hồ sơ đã kết thúc thì không mở lại.
- **Tài khoản ứng viên bị hạn chế.** NTD chỉ còn chọn được "Không phù hợp".
- **Hoàn tác 15 giây** *(cấu hình, 0–60 giây)*:
  - Mỗi quyết định chỉ báo cho ứng viên sau khoảng chờ này, nên NTD bấm nhầm thì hoàn tác được.
  - Trong lúc chờ, ứng viên vẫn thấy trạng thái cũ (`candidate_visible_status`).
- **Gửi lịch phỏng vấn = mời phỏng vấn.** Hồ sơ chưa ở "Phỏng vấn" thì tự chuyển sang, và ứng viên được báo ngay (không chờ hoàn tác), vì lịch đã hiện trong chat.
- **Nộp lại.** Ứng viên chỉ được nộp lại sau khi bị "Không phù hợp" hoặc đã rút:
  - phải chờ 5 phút *(cấu hình)*;
  - tối đa 3 lần cho một tin *(cấu hình)*.

## 3. Từ lúc nộp đến khi NTD trả lời

```mermaid
sequenceDiagram
    actor UV as Ứng viên
    participant HT as Hệ thống
    actor NTD as Người phụ trách
    UV->>HT: Nộp hồ sơ (CV snapshot bất biến)
    HT->>NTD: Thông báo hồ sơ mới (realtime + chuông)
    HT-->>HT: Phân tích AI (khi ứng viên đồng ý): hồ sơ trích xuất, đối sánh CV–JD
    NTD->>HT: Mở CV → "Đã xem" (báo ứng viên sau 15s)
    Note over HT,NTD: Ngày 3, 7 sau khi nộp: nhắc NTD còn hồ sơ chưa trả lời (cấu hình)
    UV->>HT: "Nhắc nhà tuyển dụng" (sau 3 ngày, cách 3 ngày, tối đa 2 lần)
    alt Quá hạn chưa trả lời (14/21/28 ngày, mặc định 21)
        HT->>NTD: Báo trước 3 ngày
        HT->>HT: Tự chuyển "Không phù hợp"
        HT->>UV: Email từ chối sau 3 ngày ân hạn (NTD còn mở lại được)
    end
```

- **CV snapshot.** NTD luôn đọc bản CV lúc nộp. Ứng viên sửa hay xóa CV sau đó cũng không ảnh hưởng.
- **Tự từ chối** chỉ áp dụng khi tin bật "Tự từ chối hồ sơ quá hạn" và hồ sơ vẫn ở "Mới" hoặc "Đã xem". Hạn tính từ lúc nộp (`applied_at`) và không chạy lại.
- **NTD hoàn tác về "Mới" hoặc "Đã xem"** khi gần hạn: hạn được lùi để NTD còn ít nhất 3 ngày *(cấu hình)* kèm lời nhắc.
- **Hồ sơ bị tự từ chối mà ứng viên chưa nhận email** (trong 3 ngày ân hạn): NTD vẫn chuyển sang Phù hợp, Phỏng vấn hoặc Trúng tuyển được.

## 4. Đánh giá hồ sơ (trước phỏng vấn)

Tab **Đánh giá** của hồ sơ gồm:

- **Tổng hợp:** số phiếu, điểm trung bình, phân bố đề xuất.
- **Bảng các chặng:**
  - Sàng lọc hồ sơ;
  - từng vòng phỏng vấn.

  Mỗi chặng có tiến độ, điểm trung bình, đề xuất và nút "Xem chi tiết".
- **Ghi chú riêng:** chỉ người phụ trách thấy.

Phiếu đánh giá dùng một mẫu chung cho mọi nơi:

- đề xuất: Rất nên tuyển / Nên tuyển / Chưa nên / Không nên;
- sao 1–5;
- điểm mạnh;
- điều còn băn khoăn.

| Ai chấm | Ở đâu | Ghi chú |
|---|---|---|
| Người phụ trách | Mục Sàng lọc, "Phiếu của bạn" | Mỗi người một phiếu |
| Người chấm qua link Hồ sơ | Trang `/d/<mã>` | Link hết hạn sau số ngày người mời chọn (tối đa 30, *cấu hình*) |
| HR nhập thay | Popup chi tiết | Ghi tên người đã nhận xét miệng; phiếu có nhãn "HR nhập thay" |

**Mời đánh giá** dùng một hộp thoại chung cho cả Hồ sơ và Vòng N:

- **Đánh giá cho:** Hồ sơ hoặc Vòng N.
- **Người nhận:** đồng nghiệp và/hoặc người ngoài.
- Mỗi người nhận có một **link cá nhân** dạng `/d/<12 ký tự>`:
  - Đồng nghiệp nhận thông báo trong app (mở ở tab mới) kèm email.
  - Người ngoài có email thì nhận email. Không có email thì NTD sao chép link.
- Trang người chấm có ba tab: **Thông tin hồ sơ** (CV gốc, hồ sơ trích xuất), **Đánh giá AI**, **Thông tin tuyển dụng**. Đầu trang có nhãn "Còn N ngày".
- **Người phụ trách quản lý link:** sao chép, nhắc (cách nhau ít nhất 24 giờ) hoặc thu hồi link bất cứ lúc nào.

## 5. Phỏng vấn

### 5.1 Đặt lịch

Có ba điểm vào, cùng mở một form:

- tab Phỏng vấn của hồ sơ;
- trang Lịch phỏng vấn (bấm vào một ngày, hoặc nút "Đặt lịch");
- kéo hoặc chuyển trạng thái hồ sơ sang "Phỏng vấn".

Form gồm:

- tên vòng, giờ bắt đầu (ít nhất 5 phút sau hiện tại), thời lượng;
- hình thức: Trực tiếp (địa chỉ), Online (link họp) hoặc Điện thoại;
- người phỏng vấn cùng công ty (tối đa 10);
- ghi chú.

Khi đặt lịch:

- Hệ thống mở (hoặc dùng lại) hội thoại **ProCV Connect** và gửi **thẻ mời** vào đó.
- Một hồ sơ có thể có nhiều vòng nhưng giờ không được chồng nhau.
- Người phỏng vấn được báo là đã được thêm vào vòng.

### 5.2 Trạng thái một vòng

| Lưu (`status`) | Hiển thị theo giờ hiện tại |
|---|---|
| `proposed` | Chờ xác nhận; quá giờ hẹn mà chưa trả lời thì thành **Hết hạn** |
| `accepted` | Đã xác nhận → **Đang diễn ra** (từ giờ bắt đầu) → **Đã diễn ra** (qua giờ kết thúc, hoặc khi bấm "Kết thúc") |
| `reschedule_requested` | Ứng viên xin đổi giờ; quá giờ hẹn thì **Hết hạn** |
| `declined` | Ứng viên từ chối |
| `cancelled` | NTD hủy, hoặc hệ thống hủy khi hồ sơ đóng |
| `superseded` | Đã được thay bằng lịch mới ("Đổi giờ") |

```mermaid
stateDiagram-v2
    [*] --> proposed: NTD gửi lịch
    proposed --> accepted: UV nhận
    proposed --> declined: UV từ chối
    proposed --> reschedule_requested: UV xin đổi giờ
    reschedule_requested --> superseded: NTD gửi giờ mới
    proposed --> superseded: NTD đổi giờ
    accepted --> superseded: NTD đổi giờ
    proposed --> cancelled: NTD hủy / hồ sơ đóng
    accepted --> cancelled: NTD hủy / hồ sơ đóng
    reschedule_requested --> cancelled
    accepted --> accepted: Kết thúc sớm (ended_at)
```

### 5.3 Trong và sau buổi

- **Nhắc giờ.** Trước 24 giờ và 1 giờ, hệ thống nhắc ứng viên, người phụ trách và người phỏng vấn. Người đã rời công ty hoặc có tài khoản bị khóa không được nhắc.
- **Lịch cá nhân (.ics).** Lịch đã nhận được gửi kèm tệp `.ics`. Khi đổi giờ hoặc hủy, hệ thống gửi `.ics` CANCEL.
- **Đọc CV.**
  - Người phỏng vấn đọc CV gốc và hồ sơ trích xuất ngay trong khung xem nhanh trên lịch.
  - Quyền đọc chỉ có khi vòng còn hiệu lực, và là chỉ đọc: không tải, không xuất, không đánh dấu "đã xem".
- **Kết thúc & đánh giá.** Khi buổi đang diễn ra, người phụ trách hoặc người phỏng vấn có thể bấm kết thúc sớm. Mọi nơi tính giờ kết thúc đều dùng `interview_ends_at()`.
- **Chấm theo vòng.**
  - Ai chấm được:
    - người phụ trách và người phỏng vấn, trong app, từ giờ bắt đầu của buổi (ghi phiếu ngay trong lúc phỏng vấn);
    - người chấm qua link vòng, trên trang `/d/<mã>`. Link vòng đọc CV được ngay, nhưng **chỉ nhận phiếu từ giờ bắt đầu của buổi**.
  - **Chấm độc lập:** người phỏng vấn chỉ thấy phiếu của người khác sau khi đã gửi phiếu của mình. Người phụ trách và owner thấy tất cả.
  - Khi buổi kết thúc, người chưa chấm được mời. Sau 24 giờ hệ thống tự nhắc một lần.
- **Popup "Đánh giá Vòng N"** có hai mục:
  - **Phiếu.**
  - **Người chấm**, chia cột: người, liên hệ (kèm "Còn N ngày"), tình trạng, thao tác.

### 5.4 Ứng viên trả lời lịch

Ứng viên trả lời ngay trên thẻ mời trong chat, hoặc ở trang `/tai-khoan/lich-phong-van`:

- **Nhận:** lịch vào trạng thái `accepted`.
- **Từ chối:** link chấm của vòng bị thu hồi.
- **Xin đổi giờ:** NTD gửi lịch mới (`superseded` lịch cũ). Người phỏng vấn và link chấm chuyển sang vòng mới.

Ứng viên chỉ trả lời được khi lịch còn chờ và chưa tới giờ.

## 6. Kết quả

```mermaid
sequenceDiagram
    actor NTD as Người phụ trách
    participant HT as Hệ thống
    actor UV as Ứng viên
    NTD->>HT: Trúng tuyển / Không phù hợp
    Note over HT: Chờ 15s (hoàn tác được)
    HT->>UV: Thông báo + email kết quả
    HT->>HT: application_closed
    HT->>HT: Hủy vòng chưa diễn ra, thu hồi link chấm, .ics CANCEL, báo người PV, tin hệ thống trong chat
```

- **Nhắc ra kết quả.** Sau buổi phỏng vấn 3 ngày *(cấu hình)* mà chưa có kết quả thì hệ thống nhắc NTD. Ứng viên cũng được dùng nút nhắc từ mốc đó.
- **Hộp xác nhận quyết định** (trên thẻ vòng) cảnh báo trước: "Các vòng chưa diễn ra sẽ tự hủy…" kèm danh sách vòng. Hộp này cũng cho biết số phiếu đã có và số người chưa chấm.
- **Ứng viên rút hồ sơ.**
  - Ứng viên rút được khi chưa *thấy* kết quả. Quyết định đang chờ báo sẽ bị bỏ, nên rút hồ sơ không làm lộ quyết định đó.
  - NTD được báo. Các vòng chưa diễn ra bị hủy ngay.
- **NTD xóa hồ sơ** cũng hủy các vòng tương tự.
- Sau khi hồ sơ kết thúc:
  - chat vẫn mở theo quy tắc của ProCV Connect;
  - mọi nút đặt lịch, mời chấm và nhập thay tắt (`open_application = false`).

## 7. Khi người phụ trách rời công ty

- **Gỡ thành viên bắt buộc bàn giao.** Thành viên còn tin, chiến dịch hoặc hồ sơ mở thì owner phải chọn người nhận (`HANDOVER_REQUIRED`). Admin gỡ liên kết cũng theo quy tắc này.
- **Những gì được chuyển:** tin, chiến dịch, hồ sơ, lịch và chat chuyển theo `posted_by`. Khóa tin sinh từ trạng thái tài khoản người cũ được gỡ.
- **Người rời đi:**
  - bị gỡ khỏi `interviewers` của các vòng chưa diễn ra;
  - mất các link chấm mà họ là người nhận;
  - không còn nhận nhắc việc.
- **Trong lúc chờ bàn giao:**
  - chat khóa với lý do "Đang bàn giao";
  - nhắc việc chuyển cho owner;
  - danh sách "Cần bàn giao" có cả tài khoản bị khóa.

## 8. Xuất lịch phỏng vấn

Endpoint là `POST /api/employer/interviews/export/`. Bộ lọc giống bộ lọc của trang lịch, tối đa 92 ngày. File gồm hai sheet:

- **Lịch phỏng vấn:** ngày, giờ, ứng viên, vị trí, vòng, hình thức, người tổ chức, người phỏng vấn, trạng thái, phiếu.
- **Người đánh giá:** mỗi dòng là một cặp (buổi, người chấm), kèm vai trò, tình trạng, đề xuất, sao và link.

Liên hệ ứng viên và link chấm chỉ có ở những dòng do người xuất tổ chức. Ô **"Gửi cho"** tạo (hoặc dùng lại) link chấm cho người nhận ở mỗi vòng do người xuất tổ chức.

## 9. Thông báo chính

| Sự kiện | Ứng viên | NTD / đồng nghiệp |
|---|---|---|
| Nộp hồ sơ | — | Người phụ trách: hồ sơ mới (realtime) |
| Đổi trạng thái | Sau 15 giây: Đã xem, Phù hợp, Phỏng vấn, kết quả | — |
| Gửi, đổi hoặc hủy lịch | Thẻ trong chat + thông báo | Người phỏng vấn: được thêm, đổi giờ, hủy |
| Ứng viên trả lời lịch | — | Người phụ trách và người phỏng vấn |
| Nhắc giờ (24 giờ, 1 giờ trước) | Có | Người phụ trách và người phỏng vấn |
| Mời đánh giá | — | Đồng nghiệp nhận link (mở tab mới); người ngoài qua email |
| Có phiếu mới | — | Người phụ trách |
| Ứng viên rút hồ sơ | — | Người phụ trách |
| Sắp tự từ chối / chưa ra kết quả | Nút nhắc NTD | Người phụ trách (hoặc owner nếu người phụ trách không còn hoạt động) |

> Môi trường local đặt `EMAIL_BACKEND` là console: email chỉ in ra log worker, không gửi thật.
