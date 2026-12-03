import { useEffect, useState } from 'react'

/**
 * Mốc "bây giờ" (ms) cho nhãn thời gian tương đối ("5 phút trước"): đọc đồng hồ ngoài
 * render và tự cập nhật mỗi `intervalMs`, nên component vẫn thuần mà nhãn không cũ đi.
 */
export function useNow(intervalMs = 60_000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs)
    return () => window.clearInterval(timer)
  }, [intervalMs])
  return now
}
