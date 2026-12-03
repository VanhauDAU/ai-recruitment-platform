import { XIcon } from 'lucide-react'
import { Link } from 'react-router'
import { m } from '@/shared/config/i18n'
import { Button, IconButton } from '@/shared/ui/core'

// Thanh đồng ý cookie (nằm trong bundle đầu của trang ứng viên): ba lựa chọn ngang hàng.
export default function CookieConsentBanner({ onAcceptAll, onCustomize, onDismiss, onRejectOptional, saving }) {
  return (
    <section className="ds-native fixed inset-x-0 bottom-0 z-[1100] border-t border-line bg-surface shadow-overlay" aria-label={m.account_cookie_banner_aria()}>
      <div className="relative mx-auto flex max-w-6xl flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-6 lg:px-8">
        {/* Banner chiếm khá nhiều màn hình điện thoại nên cho đóng tạm. */}
        <IconButton label={m.account_cookie_dismiss_banner()} size="sm" onClick={onDismiss} className="absolute right-2 top-2 sm:hidden">
          <XIcon aria-hidden />
        </IconButton>
        <p className="pr-8 text-xs leading-5 text-fg-muted sm:pr-0 sm:text-sm">
          {m.account_cookie_banner_desc()}{' '}
          <Link to="/chinh-sach-cookie" className="font-semibold text-fg underline underline-offset-2">{m.account_cookie_learn_more()}</Link>
        </p>
        <div className="grid shrink-0 grid-cols-3 gap-2 sm:flex">
          <Button size="sm" onClick={onRejectOptional} loading={saving}>{m.account_cookie_reject_optional()}</Button>
          <Button size="sm" onClick={onCustomize} disabled={saving}>{m.account_cookie_customize()}</Button>
          <Button size="sm" variant="primary" onClick={onAcceptAll} loading={saving}>{m.account_cookie_accept_all()}</Button>
        </div>
      </div>
    </section>
  )
}
