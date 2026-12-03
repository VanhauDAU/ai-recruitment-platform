import { useEffect, useRef, useState } from 'react'

export const FEED_SIZE = 3
const ROTATE_MS = 10000
const FEED_EXIT_MS = 420

function seedFeed(jobs, enabled) {
  if (!enabled) return []
  return jobs.slice(0, FEED_SIZE).map((job, i) => ({ uid: `${job.public_id}-seed-${i}`, job }))
}

// Feeds `jobs` in one at a time at the top, pushing existing entries down;
// the entry pushed past FEED_SIZE plays an exit animation before being dropped.
// `jobs` phải giữ nguyên tham chiếu khi không đổi (useMemo ở nơi gọi).
export function useLatestJobsFeed(jobs, enabled) {
  const [feed, setFeed] = useState([])
  const indexRef = useRef(0)
  const timeoutRef = useRef(null)
  // Danh sách hoặc trạng thái bật đổi: dựng lại vài tin đầu ngay trong lần vẽ này.
  const [seededFrom, setSeededFrom] = useState({ jobs: null, enabled: false })
  if (seededFrom.jobs !== jobs || seededFrom.enabled !== enabled) {
    setSeededFrom({ jobs, enabled })
    setFeed(seedFeed(jobs, enabled))
  }

  // Bộ hẹn giờ đẩy tin tiếp theo vào đầu danh sách (chỉ khi có nhiều hơn số ô hiển thị).
  useEffect(() => {
    if (!enabled || jobs.length <= FEED_SIZE) return undefined
    indexRef.current = FEED_SIZE

    const timer = setInterval(() => {
      const job = jobs[indexRef.current % jobs.length]
      const uid = `${job.public_id}-${indexRef.current}`
      indexRef.current += 1
      setFeed((prev) => [
        { uid, job },
        ...prev.map((item, i) => (i === prev.length - 1 ? { ...item, exiting: true } : item)),
      ])
      clearTimeout(timeoutRef.current)
      timeoutRef.current = setTimeout(() => {
        setFeed((prev) => prev.filter((item) => !item.exiting))
      }, FEED_EXIT_MS)
    }, ROTATE_MS)

    return () => {
      clearInterval(timer)
      clearTimeout(timeoutRef.current)
    }
  }, [jobs, enabled])

  return feed
}
