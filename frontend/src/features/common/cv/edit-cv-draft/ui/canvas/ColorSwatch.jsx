// Ô chọn màu nhỏ trên thanh định dạng (thay ColorPicker antd): bấm mở hộp chọn màu của trình
// duyệt. `openRef` báo cho vùng soạn biết hộp chọn đang mở để không đóng thanh khi mất focus.
export default function ColorSwatch({ label, value, onChange, openRef }) {
  const color = /^#[0-9a-f]{6}$/i.test(value || '') ? value : '#1F2937'
  const close = () => { if (openRef) openRef.current = false }
  return (
    <label className="relative inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded border border-[#d9d9d9] bg-white p-[3px]">
      <span aria-hidden className="h-full w-full rounded-sm" style={{ background: color }} />
      <input
        type="color"
        aria-label={label}
        value={color}
        className="absolute inset-0 cursor-pointer opacity-0"
        onClick={() => { if (openRef) openRef.current = true }}
        onChange={(event) => onChange?.(event.target.value)}
        onBlur={close}
      />
    </label>
  )
}
