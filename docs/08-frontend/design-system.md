# Design system ProCV

Bộ giao diện chung của cả ba cổng (ADR-0036, ADR-0038), thay antd. Phong cách tối giản trung tính: nền trắng/xám rất nhạt,
chữ đậm rõ, màu thương hiệu chỉ cho hành động chính và trạng thái chọn, viền mảnh, bóng chỉ ở
lớp nổi. Xem trực quan mọi component ở `/__ui` khi chạy `npm run dev`.

## Bố cục mã

```text
shared/ui/theme/      tokens.css (biến --ds-*), tailwind-theme.css (utility bg-surface…),
                      candidate-skin.css (token cổng ứng viên), workspace-utilities.css (utility
                      của cổng NTD và quản trị, tải lười)
shared/ui/core/       component nguyên tử trên Base UI; mỗi component tự import CSS của nó
shared/ui/data-table/ DataTable (+ ordering.js)
shared/ui/layout/     AppShell, NavMenu, Page, PageHeader, Panel, Toolbar, StatTiles,
                      FilterChips, StickyActions
shared/lib/           format.js, phone.js, text.js, forms.js, cx.js
shared/hooks/         use-list-params.js, use-smart-back.js
```

Import component qua barrel: `import { Button, Dialog } from '@/shared/ui/core'`,
`import { Page, PageHeader } from '@/shared/ui/layout'`; DataTable import thẳng
`@/shared/ui/data-table/DataTable`.

## Token

| Nhóm | Biến CSS | Utility Tailwind |
| --- | --- | --- |
| Nền | `--ds-canvas`, `--ds-surface`, `--ds-subtle` | `bg-canvas`, `bg-surface`, `bg-subtle` |
| Viền | `--ds-line`, `--ds-line-strong` | `border-line`, `border-line-strong` |
| Chữ | `--ds-fg`, `--ds-fg-muted`, `--ds-fg-subtle`, `--ds-fg-faint` | `text-fg`, `text-fg-muted`, … |
| Thương hiệu | `--ds-brand`, `--ds-brand-strong` (nền nút chính, chữ nhấn), `--ds-brand-soft` | `bg-brand-soft`, `text-brand-strong` |
| Trạng thái | `--ds-{success,warning,danger,info,progress}` và `-soft` | `text-danger`, `bg-warning-soft`… |
| Bo / bóng | `--ds-radius` 8px, `--ds-radius-panel` 12px, `--ds-shadow-overlay` | `rounded-lg`, `rounded-xl`, `shadow-overlay` |
| Cỡ control | `--ds-control-sm/--ds-control/--ds-control-lg` = 32/36/40px | — |

Tone dùng chung cho Badge, StatusDot, Alert, Progress: `neutral`, `brand`, `success`,
`warning`, `danger`, `info`, `progress` (bước đang diễn ra, vd. đang phỏng vấn).

## Cần X → dùng Y

| Cần | Dùng | Không dùng |
| --- | --- | --- |
| Khung trang workspace | `Page` + `PageHeader` (tiêu đề h1, `back`/`onBack`, `actions`) | thanh tiêu đề trong layout |
| Nhóm nội dung có viền | `Panel` (không lồng Panel trong Panel) | Card lồng Card |
| Danh sách có lọc | `useListParams` + `Toolbar` + `StatTiles`/`FilterChips` + `DataTable` + `Pagination` + `QueryState` | lọc tự viết trong page |
| Sắp xếp | tiêu đề cột của DataTable (`sortField`, `aria-sort`); danh sách server trả trọn thì `shared/lib/sort-rows.js` | Select sắp xếp riêng |
| Tải lại / xuất Excel / in một bảng | `DataActions` (`shared/ui/data-table`) ở `end` của `Toolbar`; nút xuất riêng của trang dùng `ExportButton` (`tone="excel"` xanh Excel, `tone="print"` xanh dương) | nút tự dựng từng màn |
| Hành động quản trị cần lý do/tác động | `ActionDialog` (truyền `form` của `useAppForm`) + `ReasonField` + `ImpactFacts` (`shared/ui/confirm-action`) | Dialog + Textarea tự dựng |
| Trạng thái domain | `ApplicationStatusBadge`, `JobStatusBadge`, `CampaignStatusBadge`, `InterviewStub` (entity) | map màu riêng từng màn |
| Tải / lỗi / trống | `QueryState` (skeleton, Alert + Thử lại, `EmptyState`) | Skeleton/Alert/Empty viết tay |
| Thông báo trong trang | `Alert` một dòng; gộp nhiều cảnh báo cùng chỗ thành một | Alert chồng nhau |
| Form | `useAppForm` + `FormProvider` + `FormField`; lỗi server `applyServerErrors` | antd Form |
| Lưu form dài | `StickyActions` | nút lưu cuối trang |
| Xác nhận có/không | `ConfirmAction` / `useConfirmAction` (`shared/ui/confirm-action`) | Dialog tự dựng, `window.confirm` |
| Hộp thoại có form | `Dialog` (tự thành bottom sheet dưới 640px) | Modal antd |
| Xem chi tiết không rời danh sách | `Sheet` (`size="content"` phủ vùng nội dung) | Drawer antd |
| Menu trượt trái / tấm thao tác đáy trên điện thoại | `Sheet side="left"` / `Sheet side="bottom"` (thanh kéo, tối đa 85dvh) | Drawer antd, `BottomSheet` |
| Cả trang không có gì để hiện (404, không có quyền, lỗi tải) | `ResultState` (`status` 404/403 có minh họa; error/success/warning/info dùng icon) | Result antd |
| Chọn số bằng thanh trượt | `Slider` (`onChange` khi kéo, `onChangeComplete` khi thả, `formatValue`, `dots`) | Slider antd |
| Thao tác "…" | `Menu` + `IconButton` | Dropdown antd |
| Chọn ngắn / dài | `Select` / `Combobox` (lọc không dấu, `multiple`, `creatable`, `onSearch`) | Select antd |
| Ngày / khoảng ngày | `DatePicker` / `DateRangePicker` (giá trị `YYYY-MM-DD`); tính ngày bằng `shared/lib/date-time` (`startOfDay`, `addDays`, `daysBetween`) | DatePicker antd + dayjs |
| Tệp | `FileDrop` (lọc định dạng/cỡ; tải lên do nơi dùng) | Upload antd |
| Ảnh phóng to | `Lightbox` | Image preview antd |
| Liên kết dạng nút / trong chữ | `LinkButton` / `TextLink` | `<Link><Button/></Link>` |
| Icon | `lucide-react` tên có hậu tố `Icon` (`SearchIcon`), logo mạng xã hội `BrandIcon` | `@ant-design/icons` |
| Ngày giờ, số, tiền, chữ cái avatar | `shared/lib/date-time.js`, `shared/lib/format.js` | helper chép trong slice |
| Số điện thoại VN | `shared/lib/phone.js` | regex riêng |
| Biểu đồ phễu (giai đoạn nối tiếp) | `shared/ui/funnel-chart/FunnelChart` (`stages` có `tone`); trang tải lười bằng `lazy` + `Skeleton` | phễu SVG/Progress tự dựng từng cổng |
| Biểu đồ đường, cột, tròn | `recharts` trong file riêng import bằng `lazy` (vd. `widgets/admin/dashboard/ui/TrendChart.jsx`) | thư viện chart khác |

## Skin cổng ứng viên

Cổng ứng viên đổi sang design system nhưng **giữ nguyên giao diện cũ**. `PortalSkin`
(`app/router`) đặt `data-skin="candidate"` lên `<html>` khi route thuộc cổng ứng viên;
`candidate-skin.css` ghi đè token (`:root[data-skin='candidate']`): nút chính màu thương hiệu thô,
control 32/24/40px, chữ nút thường, viền/chữ trung tính và màu trạng thái như antd cũ. Đặt ở
`<html>` để Dialog/Popover/Sheet portal ra `body` cũng nhận.

- Component core đọc thêm biến điều chỉnh có mặc định giữ nguyên cổng NTD: `--ds-btn-weight`,
  `--ds-btn-px[-sm|-lg]`, `--ds-btn-font-sm|lg`, `--ds-btn-shadow`, `--ds-btn-primary-shadow`,
  `--ds-btn-hover-border|bg|fg`, `--ds-brand-hover`, `--ds-control-px`, `--ds-control-hover-border`,
  `--ds-focus-ring`, `--ds-radius-sheet`. Cần dáng khác thì thêm biến hoặc biến thể, không sửa CSS
  core cho một màn.
- Skin cũng dựng lại phần antd từng áp cho cả ứng dụng: kiểu chữ của `.ant-app` (14px, line-height
  1.5714285714, màu chữ 0.88) trên `#root`, reset thẻ `a` (màu link #1677ff, nền trong suốt, độ ưu
  tiên 0,0,1 nên class CSS riêng vẫn thắng nhưng utility Tailwind trong layer thì không).
- Vùng vốn đã dùng design system trước khi bỏ antd (form đăng nhập/quên mật khẩu, chọn danh mục nghề,
  cookie, Connect, lịch phỏng vấn, bảo mật tài khoản…) đặt class `ds-native` để giữ dáng mặc định:
  `tokens.css` khai lại token trên `.ds-native`, quy tắc component của skin bị gỡ bằng
  `revert-layer`. Component có CSS core ngoài layer (nút, lớp nổi, lịch) thì quy tắc skin của nó tự
  loại `:not(.ds-native *)`. Component mới viết cho cổng ứng viên dùng skin, không cần `ds-native`.
- Trang `/__ui` có nút chuyển skin "Mặc định" / "Ứng viên".
- So ảnh trước/sau: `frontend/playwright.visual.config.js` (chạy tay, ngoài CI). Phản hồi API ghi
  HAR từ backend local rồi phát lại; ảnh và HAR không commit. Dev server phải chạy cùng cổng lúc
  ghi và lúc so (`VISUAL_BASE_URL`, mặc định `http://localhost:5193`) vì HAR khớp URL đầy đủ.

## Viết style

- Component core dùng class `ds-*` trong CSS đặt cạnh component; CSS chỉ tải theo chunk dùng
  nó. Không sửa CSS core để chữa một màn: thêm biến thể vào component hoặc class riêng của slice.
- Trang/widget/feature NTD và quản trị dùng utility Tailwind (kể cả token `bg-surface`,
  `text-fg-muted`…). Utility trong `pages|widgets|features/employer|admin` và
  `app/layouts/Employer*|Admin*` nằm ở `workspace-utilities.css` (tải lười), không vào CSS khởi
  tạo của trang ứng viên.
- CSS riêng của slice chỉ cho thứ Tailwind không diễn đạt gọn (lịch tháng, khung xem trước).
  Không còn selector `.ant-*`.
- Responsive theo vùng chứa: DataTable tự đổi sang thẻ dưới 640px bề ngang vùng chứa;
  lưới dùng `sm:`/`md:`/`lg:`; không cố định bề ngang làm tràn màn.

## Form

```jsx
const form = useAppForm({ defaultValues })
const save = useMutation({ mutationFn: saveJob, onError: (error) => {
  if (!applyServerErrors(form, error).length) toast.error(getApiErrorMessage(error))
} })
return (
  <FormProvider {...form}>
    <form noValidate onSubmit={form.handleSubmit((values) => save.mutate(values))}>
      <FormField name="title" label="Vị trí" rules={{ required: 'Nhập vị trí' }}><Input /></FormField>
      <StickyActions><Button type="submit" variant="primary" loading={save.isPending}>Lưu</Button></StickyActions>
    </form>
  </FormProvider>
)
```

- `rules` của antd đổi 1:1 sang rule react-hook-form; `dependencies` → `validate: (value, values) => …`
  kèm `trigger`; `Form.List` → `useFieldArray`; truyền `form` qua prop → `useFormContext`.
- Control bật/tắt dùng `valueProp="checked"`. Nhãn bắt buộc/không bắt buộc vẽ bằng CSS.

## Kiểm thử

- Truy vấn theo role/nhãn (`getByRole('dialog', { name })`, `aria-sort`), không theo class.
- Popup Base UI mở bất đồng bộ: dùng `findByRole`; trước khi gõ trong hộp thoại vừa mở, chờ
  focus vào trong (`waitFor(() => expect(dialog).toContainElement(document.activeElement))`).
- oxlint (`npm run lint`) chặn import `antd`, `@ant-design/*` và `dayjs` (đã gỡ khỏi dự án).
- Thông báo dùng `toast` từ `@/shared/lib/toast` (Sonner); mock trong test: `vi.mock('@/shared/lib/toast', () => ({ toast: … }))`.
