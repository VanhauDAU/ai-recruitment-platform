import { useEffect, useMemo, useState } from 'react'

/**
 * URL xem trước cho tệp vừa chọn: tạo trong effect và thu hồi khi danh sách đổi hoặc component
 * gỡ, nên không rò bộ nhớ dù render lại nhiều lần. `files` phải giữ nguyên tham chiếu khi không đổi.
 */
export function useObjectUrls(files) {
  const [urls, setUrls] = useState([])
  useEffect(() => {
    const next = files.map((file) => (file && typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : ''))
    // URL là tài nguyên ngoài React: tạo và thu hồi cùng một effect (đúng cả khi StrictMode chạy hai lần).
    // oxlint-disable-next-line react/set-state-in-effect
    setUrls(next)
    return () => next.forEach((url) => url && URL.revokeObjectURL(url))
  }, [files])
  return urls
}

/** URL xem trước của một tệp (hoặc '' khi không có tệp). */
export function useObjectUrl(file) {
  const files = useMemo(() => (file ? [file] : []), [file])
  return useObjectUrls(files)[0] || ''
}
