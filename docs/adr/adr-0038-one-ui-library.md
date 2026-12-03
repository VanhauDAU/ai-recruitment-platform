# ADR-0038: Một thư viện giao diện cho toàn frontend, cổng ứng viên giữ nhìn qua skin

**Trạng thái:** Chấp nhận
**Ngày:** 03/12/2026
**Owner:** Frontend (`shared/ui`, `app/layouts`)
**Mở rộng:** [ADR-0036](adr-0036-design-system.md) (design system ProCV, ban đầu chỉ cổng NTD)

## Bối cảnh

Sau ADR-0036 cổng nhà tuyển dụng chạy trên design system tự sở hữu (Base UI + Tailwind), nhưng
phần còn lại của frontend vẫn chồng hai thư viện và khoảng mười hệ style:

- 374 tệp còn import `antd`, 292 tệp dùng `@ant-design/icons` song song `lucide-react`.
- `ConfigProvider` + `App` của antd nằm ở provider gốc nên mọi trang (kể cả trang chủ) tải antd;
  bundle đầu sát trần 268 KiB gzip.
- Bốn `ConfigProvider` với độ bo khác nhau, `admin-dashboard.css` 1.236 dòng, `workspace-list`,
  `workspace-page`, hàng trăm selector `.ant-*` và utility `!` chỉ để đè antd.

## Quyết định

1. **Một thư viện cho mọi cổng.** Ứng viên, NTD, quản trị dùng chung `shared/ui/core`,
   `shared/ui/layout`, `shared/ui/data-table`. Gỡ hẳn `antd`, `@ant-design/icons` và `dayjs`
   (ngày giờ qua `shared/lib/date-time.js` dựa trên `Intl` + `Date`); oxlint
   `no-restricted-imports` chặn import lại.
2. **Cổng ứng viên đổi thư viện nhưng giữ nguyên giao diện.** Skin token
   `:root[data-skin='candidate']` (`candidate-skin.css`) đặt lại màu, cỡ control, bo góc, kiểu chữ
   như antd cũ; đặt trên `<html>` để lớp nổi portal ra `body` cũng nhận. So ảnh trước/sau 15 trang
   × 3 khung màn hình (`playwright.visual.config.js`, chạy tay).
3. **Cổng quản trị chuyển hẳn sang khuôn design system** như cổng NTD: `AdminWorkspaceLayout` trên
   `AppShell`, mỗi trang tự đặt `Page` + `PageHeader`, danh sách theo khuôn `useListParams` +
   `Toolbar` + `DataTable` (sort phía server) + `Pagination` + `QueryState`, chi tiết trong `Sheet`,
   hành động cần lý do qua `ActionDialog` + `ReasonField`.
4. **Utility Tailwind theo cổng.** CSS khởi tạo chỉ chứa utility phía ứng viên; utility của cổng
   NTD và quản trị ở `workspace-utilities.css`, tải lười cùng layout.
5. **API thông báo** là `toast` (Sonner) từ `shared/lib/toast`, bỏ bí danh `message` của antd.

## Hệ quả

- Không còn tệp nào import antd; bundle khởi tạo 260,5 → 162,4 KiB JS và 33,7 → 32,3 KiB CSS
  (gzip); các route quản trị nhẹ đi một nửa trở lên (tổng quan 251 → 44 KiB).
- CSS riêng của cổng quản trị từ khoảng 9.000 dòng còn khoảng 400.
- Cần giữ kỷ luật skin: component mới cho cổng ứng viên dùng skin, vùng vốn là design system đặt
  `ds-native`; sửa dáng bằng biến/biến thể của component, không sửa CSS core cho một màn.
- Vài bảng quản trị gộp cột phụ vào dòng phụ để vừa màn 1024–1440px, nên mất sắp xếp riêng
  cho các trường đã gộp.

## Phương án đã cân nhắc

- **Giữ antd cho cổng ứng viên, chỉ đổi NTD/quản trị:** vẫn tải antd ở bundle đầu (trang chủ),
  vẫn hai hệ style; loại.
- **Thiết kế lại giao diện ứng viên cùng lúc:** rủi ro lớn trước bảo vệ đồ án, user hài lòng với
  giao diện hiện tại; loại, dùng skin để tách việc đổi thư viện khỏi việc đổi nhìn.
