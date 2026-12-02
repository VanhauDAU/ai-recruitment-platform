import { useCallback } from 'react'
import { useLocation, useNavigate } from 'react-router'

/**
 * Quay lại "thông minh": có trang trước trong phiên thì lùi lịch sử (đến từ tin hay chiến
 * dịch đều về đúng chỗ); mở thẳng bằng link thì về `fallback`.
 */
export function useSmartBack(fallback) {
  const navigate = useNavigate()
  const { key } = useLocation()
  return useCallback(() => {
    if (key && key !== 'default') navigate(-1)
    else navigate(fallback)
  }, [fallback, key, navigate])
}
