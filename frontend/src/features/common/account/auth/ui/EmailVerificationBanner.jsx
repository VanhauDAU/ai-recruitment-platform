import { TriangleAlertIcon } from 'lucide-react'
import { Link } from 'react-router'
import { useSession } from '@/entities/account/session'
import { m } from '@/shared/config/i18n'

export default function EmailVerificationBanner({ verificationPath }) {
  const { user } = useSession()

  // `provider` không còn có trong dữ liệu user từ API. Tài khoản OAuth đã được
  // backend đánh dấu xác thực khi đăng nhập, nên chỉ cần dựa vào trạng thái này.
  if (!user || user.email_verified) return null

  return (
    <div className="relative bg-red-600 text-white">
      <div className="mx-auto flex max-w-7xl items-center justify-center gap-2 px-10 py-2.5 text-center text-sm">
        <TriangleAlertIcon aria-hidden className="shrink-0 text-white/90" />
        <span>
          {m.account_auth_email_unverified()}{' '}
          <Link
            to={verificationPath}
            className="font-semibold !text-white !underline underline-offset-2 hover:!text-white"
          >
            {m.account_auth_email_unverified_link()}
          </Link>
          .
        </span>
      </div>
    </div>
  )
}
