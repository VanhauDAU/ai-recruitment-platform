import { CheckIcon } from 'lucide-react'
import { cx } from '@/shared/lib/cx'
import { Panel } from '@/shared/ui/layout'

const STEPS = ['Đổi email', 'Gửi link mật khẩu', 'Người dùng hoàn tất']

function stepDotClass(index, done) {
  if (index < done) return 'border-brand bg-brand text-white'
  if (index === done) return 'border-brand bg-surface text-brand-strong ring-4 ring-brand-soft'
  return 'border-line bg-surface text-fg-faint'
}

/**
 * Tiến trình khôi phục quyền truy cập: đổi email → gửi link đặt mật khẩu → người dùng tự hoàn tất.
 * Chỉ hiện khi đã bắt đầu (đã đổi email); gồm thanh 3 bước và đúng một việc tiếp theo cùng nút của nó.
 */
export default function IdentityRecoveryGuide({
  account,
  emailCompleted = false,
  passwordResetAction,
  passwordResetSent = false,
}) {
  const emailDone = emailCompleted || (
    account.email_verified === false
    && account.has_usable_password === false
  )
  const userCompleted = passwordResetSent
    && account.email_verified
    && account.has_usable_password
  // Số bước đã xong: 0 chưa bắt đầu, 1 đã đổi email, 2 đã gửi link, 3 hoàn tất.
  const done = userCompleted ? 3 : (passwordResetSent ? 2 : (emailDone ? 1 : 0))
  if (done === 0) return null

  const next = [
    null,
    {
      title: 'Tiếp theo: gửi link đặt lại mật khẩu',
      description: `Người dùng sẽ tự đặt mật khẩu mới qua ${account.email}.`,
      action: passwordResetAction,
    },
    {
      title: 'Đã gửi link — đang chờ người dùng',
      description: 'Người dùng đặt mật khẩu, đăng nhập lại rồi liên kết lại OAuth nếu cần.',
    },
    {
      title: 'Khôi phục danh tính đã hoàn tất',
      description: 'Email đã được xác minh và người dùng đã có mật khẩu mới.',
    },
  ][done]

  return (
    <Panel
      title="Khôi phục quyền truy cập"
      description="Không có mật khẩu tạm — người dùng tự đặt mật khẩu mới qua email."
      bodyClassName="grid gap-4"
    >
      <div className="relative">
        <span aria-hidden className="absolute inset-x-[16.67%] top-3.5 h-0.5 rounded-full bg-line" />
        <span
          aria-hidden
          className="absolute left-[16.67%] top-3.5 h-0.5 rounded-full bg-brand transition-[width] duration-500 motion-reduce:transition-none"
          style={{ width: `${(Math.min(done, 2) / 2) * 66.67}%` }}
        />
        <ol className="relative m-0 grid list-none grid-cols-3 p-0">
          {STEPS.map((label, index) => (
            <li
              key={label}
              className="flex flex-col items-center gap-1.5 text-center"
              aria-current={index === done ? 'step' : undefined}
            >
              <span className={cx('flex size-7 items-center justify-center rounded-full border-2 text-xs font-bold', stepDotClass(index, done))}>
                {index < done ? <CheckIcon aria-hidden className="size-3.5" /> : index + 1}
              </span>
              <span className={cx('text-xs', index === done ? 'font-semibold text-fg' : index < done ? 'text-fg-muted' : 'text-fg-faint')}>
                {label}
              </span>
            </li>
          ))}
        </ol>
      </div>
      <div
        role="status"
        className={cx(
          'flex flex-wrap items-center gap-x-4 gap-y-2.5 rounded-lg border px-3.5 py-3',
          done === 3 ? 'border-success/30 bg-success-soft' : 'border-line bg-subtle',
        )}
      >
        <div className="grid min-w-0 flex-[1_1_260px] gap-0.5">
          <strong className="text-sm text-fg">{next.title}</strong>
          <span className="text-[13px] text-fg-muted">{next.description}</span>
        </div>
        {next.action}
      </div>
    </Panel>
  )
}
