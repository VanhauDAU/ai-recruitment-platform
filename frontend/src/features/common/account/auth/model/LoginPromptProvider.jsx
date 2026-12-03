import { Suspense, lazy, useCallback, useMemo, useRef, useState } from 'react'
import { m } from '@/shared/config/i18n'
import { Dialog, SkeletonText } from '@/shared/ui/core'
import LoginPromptContext from './login-prompt-context'

// Lazy để reCAPTCHA + form đăng nhập không nằm trong bundle chính (chỉ nạp khi
// mở popup), giữ mọi trang cổng ứng viên nhẹ.
const LazyLoginModalContent = lazy(() => import('../ui/LoginModalContent'))

/**
 * Popup đăng nhập dùng chung cho cả cổng ứng viên: bất kỳ hành động nào cần
 * đăng nhập (lưu tin, ứng tuyển, lưu bộ lọc...) gọi `promptLogin()` để mở modal
 * ngay tại trang, thay vì điều hướng sang /login và mất ngữ cảnh.
 *
 * `promptLogin(onSuccess?)`: onSuccess chạy sau khi đăng nhập thành công (vd. lưu
 * lại bộ lọc vừa bấm). reCAPTCHA chỉ nạp khi popup mở (Dialog chỉ dựng nội dung khi mở).
 */
export default function LoginPromptProvider({ children }) {
  const [open, setOpen] = useState(false)
  const successRef = useRef(null)

  const promptLogin = useCallback((onSuccess) => {
    successRef.current = typeof onSuccess === 'function' ? onSuccess : null
    setOpen(true)
  }, [])

  const close = useCallback(() => {
    successRef.current = null
    setOpen(false)
  }, [])

  const handleSuccess = useCallback(() => {
    const callback = successRef.current
    successRef.current = null
    setOpen(false)
    callback?.()
  }, [])

  const value = useMemo(() => ({ promptLogin }), [promptLogin])

  return (
    <LoginPromptContext.Provider value={value}>
      {children}
      <Dialog open={open} onClose={close} className="ds-native" title={m.account_auth_candidate_welcome()}>
        <Suspense fallback={<SkeletonText lines={6} />}>
          <LazyLoginModalContent onSuccess={handleSuccess} />
        </Suspense>
      </Dialog>
    </LoginPromptContext.Provider>
  )
}
