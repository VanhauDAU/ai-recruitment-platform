import { ConfigProvider, theme } from 'antd'
import { useState } from 'react'
import { useNavigate, useOutletContext, useSearchParams } from 'react-router'
import { useSession } from '@/entities/account/session'
import { AuthLogo, getReturnUrl, LoginForm } from '@/features/common/account/auth'
import { AdminMfaChallenge } from '@/features/admin/account/verify-admin-mfa'
import { m } from '@/shared/config/i18n'
import { message } from '@/shared/lib/toast'

// Cổng quản trị — sau này chạy trên subdomain riêng (vd. admin.procv.vn).
// Không có link đăng ký: tài khoản admin chỉ tạo qua backend.
// Mật khẩu đúng chỉ mở bước hai: nhập mã TOTP (đăng ký ngay nếu chưa có, ADR-0037).
export default function AdminLogin({ destinationResolver }) {
  const [challenge, setChallenge] = useState(null)
  const { refreshSession } = useSession()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  // AuthLayout không còn ConfigProvider: phần antd còn lại của trang tự theo chế độ sáng/tối.
  const { scheme } = useOutletContext() ?? {}

  async function finish() {
    const user = await refreshSession()
    message.success(m.account_auth_login_success())
    navigate(destinationResolver(user, getReturnUrl(searchParams)), { replace: true })
  }

  return (
    <ConfigProvider theme={{ algorithm: scheme === 'dark' ? theme.darkAlgorithm : theme.defaultAlgorithm, token: { borderRadius: 10 } }}>
      <div className="w-full">
        <div className="login-card mb-7 text-center">
          <AuthLogo className="mb-4" />
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
            Đăng nhập quản trị
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500 dark:text-slate-400">
            Không gian vận hành dành cho tài khoản quản trị đã được cấp quyền.
          </p>
        </div>

        {challenge ? (
          <AdminMfaChallenge challenge={challenge} onDone={finish} onRestart={() => setChallenge(null)} />
        ) : (
          <LoginForm
            portal="admin"
            expectedRoles={['admin']}
            forgotPasswordLink={null}
            passwordHelp={(
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Quên mật khẩu? Liên hệ kỹ thuật
              </span>
            )}
            destinationResolver={destinationResolver}
            onMfaRequired={setChallenge}
          />
        )}
      </div>
    </ConfigProvider>
  )
}
