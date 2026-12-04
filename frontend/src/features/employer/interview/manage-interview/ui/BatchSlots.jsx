import { ArrowDownIcon, ArrowUpIcon, TriangleAlertIcon, XIcon } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { formatClockTime } from '@/shared/lib/date-time'
import { IconButton } from '@/shared/ui/core'

/**
 * Thứ tự phỏng vấn khi đặt nhiều hồ sơ: mỗi dòng một ứng viên với giờ tính sẵn (theo ngày giờ,
 * thời lượng, nghỉ giữa buổi), đổi thứ tự bằng mũi tên, bỏ bớt bằng dấu ×. `errors` là lỗi
 * server trả cho hồ sơ chưa gửi được ở lần trước; `warnings[i]` là câu trùng lịch của buổi i.
 */
export default function BatchSlots({ items, starts, duration, errors, warnings = [], disabled, onChange }) {
  const move = (index, step) => {
    const next = [...items]
    ;[next[index], next[index + step]] = [next[index + step], next[index]]
    onChange(next)
  }
  return (
    <ol className="iv-batch" aria-label={m.interview_batch_order()}>
      {items.map((item, index) => {
        const start = starts[index]
        const error = errors[item.public_id]
        const warning = warnings[index]
        return (
          <li key={item.public_id} className="iv-batch__row" data-error={error ? true : undefined} data-warning={warning ? true : undefined}>
            <span className="iv-batch__time">
              {start ? `${formatClockTime(start)}–${formatClockTime(new Date(start.getTime() + duration * 60_000))}` : '--:--'}
            </span>
            <span className="iv-batch__who">
              <strong>{item.name}</strong>
              <small>{error || item.job}</small>
              {warning && !error && (
                <span className="iv-batch__warning"><TriangleAlertIcon aria-hidden />{warning}</span>
              )}
            </span>
            <span className="iv-batch__actions">
              <IconButton size="sm" label={m.interview_batch_up({ name: item.name })} disabled={disabled || index === 0} onClick={() => move(index, -1)}>
                <ArrowUpIcon aria-hidden />
              </IconButton>
              <IconButton size="sm" label={m.interview_batch_down({ name: item.name })} disabled={disabled || index === items.length - 1} onClick={() => move(index, 1)}>
                <ArrowDownIcon aria-hidden />
              </IconButton>
              <IconButton
                size="sm"
                label={m.interview_batch_remove({ name: item.name })}
                disabled={disabled || items.length === 1}
                onClick={() => onChange(items.filter((other) => other.public_id !== item.public_id))}
              >
                <XIcon aria-hidden />
              </IconButton>
            </span>
          </li>
        )
      })}
    </ol>
  )
}
