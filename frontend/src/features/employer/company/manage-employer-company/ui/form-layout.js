// Bố cục dùng chung của các section trong form công ty.
export const GRID = 'grid gap-4 md:grid-cols-2'
export const FULL = 'md:col-span-2'

/** Hàm con của FormField nhận thêm `fieldState`: bỏ ra trước khi rải vào control. */
export const controlOf = ({ fieldState: _state, ...props }) => props
