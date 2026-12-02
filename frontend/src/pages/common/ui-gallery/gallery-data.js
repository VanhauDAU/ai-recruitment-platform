// Dữ liệu mẫu của trang /__ui (chỉ có ở môi trường dev).
export const CITY_OPTIONS = [
  { value: 'hn', label: 'Hà Nội' },
  { value: 'hcm', label: 'TP. Hồ Chí Minh' },
  { value: 'dn', label: 'Đà Nẵng' },
  { value: 'hp', label: 'Hải Phòng' },
  { value: 'ct', label: 'Cần Thơ' },
]

export const SKILL_OPTIONS = ['React', 'Node.js', 'Python', 'Django', 'PostgreSQL', 'Docker', 'Figma', 'Tiếng Anh giao tiếp']
  .map((label) => ({ value: label, label }))

export const LEVEL_OPTIONS = [
  { value: 'intern', label: 'Thực tập sinh' },
  { value: 'employee', label: 'Nhân viên' },
  { value: 'lead', label: 'Trưởng nhóm', description: 'Quản lý 3–10 người' },
  { value: 'manager', label: 'Trưởng/Phó phòng' },
]

export const STATUS = {
  active: { tone: 'success', label: 'Đang hiển thị' },
  draft: { tone: 'neutral', label: 'Bản nháp' },
  expired: { tone: 'warning', label: 'Hết hạn' },
  closed: { tone: 'danger', label: 'Đã đóng' },
}

export const JOBS = [
  { public_id: 'j1', code: 'TD-1042', title: 'Lập trình viên Frontend (React)', status: 'active', city: 'Hà Nội', applications: 48, new: 6, deadline: '2026-12-31', views: 1820 },
  { public_id: 'j2', code: 'TD-1038', title: 'Chuyên viên Tuyển dụng IT', status: 'active', city: 'TP. Hồ Chí Minh', applications: 21, new: 0, deadline: '2026-12-20', views: 940 },
  { public_id: 'j3', code: 'TD-1031', title: 'Kế toán tổng hợp', status: 'expired', city: 'Đà Nẵng', applications: 12, new: 0, deadline: '2026-11-28', views: 410 },
  { public_id: 'j4', code: 'TD-1027', title: 'Nhân viên Kinh doanh B2B', status: 'draft', city: 'Hà Nội', applications: 0, new: 0, deadline: '', views: 0 },
  { public_id: 'j5', code: 'TD-1019', title: 'Data Engineer', status: 'closed', city: 'TP. Hồ Chí Minh', applications: 63, new: 0, deadline: '2026-11-01', views: 2510 },
]

export const IMAGES = [
  { src: '/images/loading/procv-loader-static.webp', alt: 'Linh vật ProCV' },
  { src: '/favicon-32.png', alt: 'Biểu tượng ProCV' },
]
