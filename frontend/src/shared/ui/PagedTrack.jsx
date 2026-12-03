// Track trượt ngang theo trang, hỗ trợ offset khi đang kéo (đi cùng `usePagedDrag`).
// Trang đang ẩn được `inert` để Tab và trình đọc màn hình bỏ qua.
export default function PagedTrack({ groups, page, dragOffset, isDragging, className = 'px-px pb-2 pt-1', children }) {
  return (
    <div className={`overflow-hidden ${className}`} style={{ touchAction: 'pan-y' }}>
      <div
        className="flex"
        style={{
          transform: `translateX(calc(${-page * 100}% + ${dragOffset}px))`,
          transition: isDragging ? 'none' : 'transform 320ms ease',
        }}
      >
        {groups.map((group, index) => (
          <div key={index} className="min-w-full" aria-hidden={index !== page || undefined} inert={index !== page || undefined}>
            {children(group, index)}
          </div>
        ))}
      </div>
    </div>
  )
}
