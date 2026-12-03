# ADR-0036: Design system ProCV thay antd

**Trạng thái:** Chấp nhận
**Ngày:** 02/12/2026

## Bối cảnh

Frontend chồng sáu kiểu giao diện: component antd (646/1074 tệp JSX), bộ connect-kit của
ProCV Connect (`--pc-*`), khung admin (`--admin-*`, hơn 1.200 dòng CSS đè `.ant-menu`), bộ
workspace-list (`--wt-*`), utility Tailwind trộn slate/gray, và 45 tệp CSS với 376 selector
`.ant-*` để chữa antd. Mỗi layout có `ConfigProvider` riêng (bo 8/10/12). Màn cùng loại
(danh sách, form, hộp xác nhận, trạng thái trống) được dựng mỗi nơi một kiểu; pill trạng
thái, map lỗi DRF, định dạng ngày/tiền, chữ cái avatar bị chép nhiều nơi.

## Quyết định

1. **Phong cách tối giản trung tính.** Nền trắng/xám rất nhạt, chữ đậm rõ, màu thương hiệu
   chỉ cho hành động chính và trạng thái chọn, viền mảnh, bóng chỉ ở lớp nổi. Token một nơi
   (`shared/ui/theme/tokens.css`); màu thương hiệu vẫn do site settings đặt lúc chạy. Nền nút
   chính là `--ds-brand-strong` (trộn 30% đen) để chữ trắng đạt tương phản 4,5:1.
2. **Base UI + component tự sở hữu.** Base UI (headless) lo hành vi khó: bàn phím, focus,
   ARIA, định vị popup, khóa cuộn. Lớp giao diện là `shared/ui/core`, `data-table`, `layout`.
   Kèm react-hook-form (form), lucide-react (icon), react-day-picker (lịch, tải lười), Simple
   Icons (logo mạng xã hội), qrcode (QR, tải lười). Không dùng thư viện có sẵn giao diện vì sẽ
   lại phải viết CSS đè như antd.
3. **CSS theo component, utility theo cổng.** Component core dùng class `ds-*` trong CSS đặt
   cạnh nó nên chunk chỉ tải style của thứ nó dùng. Utility Tailwind của cổng NTD và cổng quản
   trị sinh vào `workspace-utilities.css` tải lười (tên cũ `employer-portal.css`; quét toàn bộ
   `src` để giữ đúng thứ tự cascade); CSS khởi tạo của trang ứng viên chỉ còn utility phía ứng
   viên.
4. **Khuôn trang chuẩn.** Trang workspace tự đặt `Page` + `PageHeader` (tiêu đề, quay lại,
   hành động chính); danh sách ghép `useListParams` + `Toolbar`/`StatTiles`/`FilterChips` +
   `DataTable` (sắp xếp server ở tiêu đề cột, `aria-sort`, thẻ khi vùng chứa hẹp) +
   `Pagination` + `QueryState`; form dài dùng `StickyActions`; chi tiết cạnh danh sách là
   `Sheet`. Bảng "Cần X → dùng Y" ở `docs/08-frontend/design-system.md`.
5. **Trình bày domain ở entity.** Badge trạng thái tin/hồ sơ/chiến dịch, ô ứng viên, chọn
   tin, nhãn trạng thái phỏng vấn nằm ở entity tương ứng với tone chung (`neutral`, `brand`,
   `success`, `warning`, `danger`, `info`, `progress`).
6. **Bỏ antd theo cổng, có ratchet.** Đợt 1 làm trọn cổng NTD và các khối common/entity nó
   dùng; cổng ứng viên và quản trị làm ở đợt sau trên cùng nền. `scripts/check-antd-usage.mjs`
   (trong `npm run lint`) chỉ cho số tệp import antd mỗi vùng giảm; design system không được
   import antd.

## Hệ quả

- Hai hệ giao diện cùng tồn tại tới khi cổng ứng viên và quản trị chuyển xong; các khối dùng
  chung (hộp xác nhận, Connect, toast, form đăng nhập) đã theo design system ở mọi cổng.
- Test truy vấn theo role/nhãn thay vì class antd; popup Base UI mở bất đồng bộ.
- Trang `/__ui` (chỉ khi dev) là nơi xem và soát mọi component.
- Guard theo năng lực NTD tải lười: bundle đầu của trang ứng viên giảm khoảng 11 KiB gzip.
