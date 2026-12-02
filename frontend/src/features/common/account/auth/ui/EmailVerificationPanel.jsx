import { CircleCheckIcon, CircleXIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useSession } from '@/entities/account/session'
import { m } from '@/shared/config/i18n'
import { LinkButton, Spinner } from '@/shared/ui/core'
import { confirmVerification } from '../api/auth.api'
import AuthResult from './AuthResult'
import RequestEmailVerification from './RequestEmailVerification'
import './auth.css'

// Xác nhận email bằng token trong liên kết (không cần đăng nhập).
function ConfirmEmailToken({ token, homePath, loginPath, verificationPath, actionLabel }) {
  const { user, refreshSession } = useSession()
  const [status, setStatus] = useState('loading')
  const [detail, setDetail] = useState('')
  const ran = useRef(false)

  useEffect(() => {
    if (ran.current) return
    ran.current = true
    confirmVerification(token)
      .then(async (res) => {
        setStatus('success')
        setDetail(res.detail || m.account_verify_confirmed())
        try {
          await refreshSession()
        } catch {
          // Tab này chưa đăng nhập: không sao, token đã được xác nhận trên server.
        }
      })
      .catch((err) => {
        setStatus('error')
        setDetail(err.response?.data?.detail || m.account_verify_link_invalid())
      })
  }, [token, refreshSession])

  if (status === 'loading') {
    return (
      <div className="auth-result">
        <Spinner size={28} />
        <p className="auth-result__text">{m.account_verify_confirming()}</p>
      </div>
    )
  }
  if (status === 'success') {
    return (
      <AuthResult
        icon={<CircleCheckIcon />}
        title={m.account_verify_success_title()}
        actions={<LinkButton to={homePath} variant="primary" size="lg" block>{actionLabel}</LinkButton>}
      >
        {detail}
      </AuthResult>
    )
  }
  return (
    <AuthResult
      icon={<CircleXIcon />}
      tone="danger"
      title={m.account_verify_failed_title()}
      actions={<LinkButton to={user ? verificationPath : loginPath} variant="primary" size="lg" block>{m.account_verify_resend()}</LinkButton>}
    >
      {detail}
    </AuthResult>
  )
}

/**
 * Trang xác thực email dùng chung hai cổng: có `?token=` thì xác nhận liên kết trong email,
 * không có thì là màn gửi/gửi lại email xác thực cho tài khoản đang đăng nhập.
 */
export default function EmailVerificationPanel({
  homePath = '/',
  loginPath = '/dang-nhap',
  verificationPath = '/tai-khoan/xac-thuc-email',
  successActionLabel = m.account_verify_home(),
  verifiedActionLabel = m.account_verify_home(),
}) {
  const [params] = useSearchParams()
  const token = params.get('token')

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 py-10 sm:py-16">
      {token ? (
        <section className="rounded-xl border border-line bg-surface p-6 sm:p-8">
          <ConfirmEmailToken
            token={token}
            homePath={homePath}
            loginPath={loginPath}
            verificationPath={verificationPath}
            actionLabel={successActionLabel}
          />
        </section>
      ) : (
        <RequestEmailVerification
          homePath={homePath}
          loginPath={loginPath}
          initiallySent={params.get('registered') === '1'}
          actionLabel={verifiedActionLabel}
        />
      )}
    </div>
  )
}
