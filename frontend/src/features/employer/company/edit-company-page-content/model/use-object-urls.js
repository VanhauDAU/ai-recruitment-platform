import { useEffect, useState } from 'react'

/**
 * URL xem trước cho các tệp vừa chọn: tạo trong effect và thu hồi khi danh sách đổi
 * hoặc component gỡ, nên không rò bộ nhớ dù render lại nhiều lần. `files` phải giữ
 * nguyên tham chiếu khi không đổi.
 */
export function useObjectUrls(files) {
  const [urls, setUrls] = useState([])
  useEffect(() => {
    const next = files.map((file) => (typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : ''))
    // URL là tài nguyên ngoài React: tạo và thu hồi cùng một effect (đúng cả khi StrictMode chạy effect hai lần).
    // oxlint-disable-next-line react/set-state-in-effect
    setUrls(next)
    return () => next.forEach((url) => url && URL.revokeObjectURL(url))
  }, [files])
  return urls
}
