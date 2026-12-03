import { useEffect, useState } from 'react'
import { useConsent } from './consent-context'

const STORAGE_KEY = 'color-scheme'

export function useConsentedColorScheme() {
  const { consent, status } = useConsent()
  // Không còn lựa chọn đã lưu thì luôn quay về nền sáng. Không tự suy từ
  // giao diện hệ điều hành, để việc xóa `color-scheme` có kết quả rõ ràng.
  const [scheme, setScheme] = useState('light')
  const canStore = status === 'ready' && consent.preferences
  // Vừa được phép lưu (đồng ý cookie tùy chọn): lấy lại lựa chọn cũ ngay trong lần vẽ này.
  const [restoredFor, setRestoredFor] = useState(false)
  if (canStore !== restoredFor) {
    setRestoredFor(canStore)
    const stored = canStore ? localStorage.getItem(STORAGE_KEY) : null
    if (stored === 'light' || stored === 'dark') setScheme(stored)
  }

  useEffect(() => {
    if (status === 'ready' && !consent.preferences) localStorage.removeItem(STORAGE_KEY)
  }, [consent.preferences, status])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', scheme === 'dark')
    if (status === 'ready' && consent.preferences) localStorage.setItem(STORAGE_KEY, scheme)
  }, [consent.preferences, scheme, status])

  // Chỉ AuthLayout có giao diện tối: rời trang đăng nhập (điều hướng trong SPA) thì
  // gỡ `.dark`, nếu không popup đăng nhập ở trang nền sáng bị chữ trắng trên nền trắng.
  useEffect(() => () => document.documentElement.classList.remove('dark'), [])

  return [scheme, () => setScheme((current) => (current === 'dark' ? 'light' : 'dark'))]
}
