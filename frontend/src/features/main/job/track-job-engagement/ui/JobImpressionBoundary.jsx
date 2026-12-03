import { useCallback } from 'react'
import { useJobImpression } from '../model/use-job-impression'

/** Bọc phần tử đếm lượt hiển thị tin; ghép ref với ref nơi dùng truyền vào (vd. Tooltip). */
export default function JobImpressionBoundary({ as: Component = 'div', slug, ref, ...props }) {
  const impressionRef = useJobImpression(slug)
  const setRef = useCallback((node) => {
    impressionRef.current = node
    if (typeof ref === 'function') ref(node)
    else if (ref) ref.current = node
  }, [impressionRef, ref])
  return <Component ref={setRef} {...props} />
}
