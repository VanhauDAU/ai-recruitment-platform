import { useCallback } from 'react'
import { useLocation, useNavigate } from 'react-router'

export function useSmartBack(fallback) {
  const navigate = useNavigate()
  const { key } = useLocation()
  return useCallback(() => {
    if (key && key !== 'default') navigate(-1)
    else navigate(fallback)
  }, [fallback, key, navigate])
}
