// Link cũ trỏ vào tab đã gộp (tab "Hồ sơ NTD" của nhà tuyển dụng nay nằm trong "Tổng quan").
// Chỉ dùng khi vai trò không có tab cùng tên.
const TAB_ALIASES = { profile: 'overview' }

export function resolveActiveAdminAccountTab(tabs, requestedTab) {
  const fallback = tabs[0]?.value || 'overview'
  if (!requestedTab) return fallback
  const has = (value) => tabs.some((tab) => tab.value === value)
  if (has(requestedTab)) return requestedTab
  return has(TAB_ALIASES[requestedTab]) ? TAB_ALIASES[requestedTab] : fallback
}
