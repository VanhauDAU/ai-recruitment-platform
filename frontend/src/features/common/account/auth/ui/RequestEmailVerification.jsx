import { CircleCheckIcon, MailIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { useSession } from '@/entities/account/session'
import { DEFAULT_SITE_SETTINGS, SupportContact, useSiteSetting, useSiteSettings } from '@/entities/system/site-settings'
import { m } from '@/shared/config/i18n'
import { Alert, Button, LinkButton, Spinner, TextLink } from '@/shared/ui/core'
import { sendVerificationEmail } from '../api/auth.api'
import AuthResult from './AuthResult'
import ChangeEmailDialog from './ChangeEmailDialog'

const FEEDBACK_TONES = { success: 'success', info: 'info', error: 'danger' }
const CARD = 'rounded-xl border border-line bg-surface p-6 sm:p-8'

// Màn gửi / gửi lại email xác thực cho tài khoản đang đăng nhập.
export default function RequestEmailVerification({ homePath, loginPath, initiallySent, actionLabel }) {
  const { user, loading, refreshSession } = useSession()
  const { siteName } = useSiteSettings()
  const supportEmail = useSiteSetting('support_email', DEFAULT_SITE_SETTINGS.support_email)
  const navigate = useNavigate()
  const [cooldown, setCooldown] = useState(0)
  const [sending, setSending] = useState(false)
  const [feedback, setFeedback] = useState(initiallySent ? { type: 'success', msg: m.account_verify_registered() } : null)
  const [changing, setChanging] = useState(false)

  useEffect(() => {
    if (!loading && !user) navigate(loginPath)
  }, [loading, user, navigate, loginPath])

  useEffect(() => {
    if (cooldown <= 0) return undefined
    const id = setInterval(() => setCooldown((seconds) => (seconds <= 1 ? 0 : seconds - 1)), 1000)
    return () => clearInterval(id)
  }, [cooldown])

  if (loading || !user) {
    return <section className={CARD}><div className="flex justify-center py-6"><Spinner size={28} /></div></section>
  }

  if (user.email_verified) {
    return (
      <section className={CARD}>
        <AuthResult
          icon={<CircleCheckIcon />}
          title={m.account_verify_already_title()}
          actions={<LinkButton to={homePath} variant="primary" size="lg" block>{actionLabel}</LinkButton>}
        >
          {m.account_verify_already_desc({ email: user.email })}
        </AuthResult>
      </section>
    )
  }

  async function send() {
    setSending(true)
    setFeedback(null)
    try {
      const res = await sendVerificationEmail()
      setFeedback({ type: 'success', msg: res.detail })
      setCooldown(res.retry_after || 60)
    } catch (err) {
      if (err.response?.status === 429) {
        setCooldown(err.response.data?.retry_after || 60)
        setFeedback({ type: 'info', msg: err.response.data?.detail })
      } else {
        setFeedback({ type: 'error', msg: err.response?.data?.detail || m.account_verify_send_failed() })
      }
    } finally {
      setSending(false)
    }
  }

  async function handleChanged() {
    await refreshSession()
    setCooldown(60)
    setFeedback({ type: 'success', msg: m.account_verify_changed() })
  }

  return (
    <>
      <section className={CARD}>
        <AuthResult icon={<MailIcon />} title={m.account_verify_title()}>
          {m.account_verify_desc({ email: user.email, siteName })}
        </AuthResult>
        {feedback && (
          <div className="mt-5">
            <Alert tone={FEEDBACK_TONES[feedback.type]} title={feedback.msg} onClose={() => setFeedback(null)} />
          </div>
        )}
        <div className="mt-5 flex flex-col gap-2">
          <Button variant="primary" size="lg" block loading={sending} disabled={cooldown > 0} onClick={send}>
            {cooldown > 0 ? m.account_verify_resend_in({ seconds: cooldown }) : m.account_verify_send()}
          </Button>
          <Button variant="ghost" block onClick={() => setChanging(true)}>{m.account_verify_change_email()}</Button>
        </div>
      </section>

      <section className="rounded-xl border border-line bg-subtle p-5 text-sm text-fg-muted">
        <h3 className="text-sm font-semibold text-fg">{m.account_verify_help_title()}</h3>
        <ol className="mt-3 list-decimal space-y-2 pl-5">
          <li>
            {m.account_verify_help_wrong_email()}{' '}
            <Button variant="link" size="sm" onClick={() => setChanging(true)}>{m.account_verify_help_change()}</Button>
          </li>
          <li>
            {m.account_verify_help_spam()}{' '}
            <Button variant="link" size="sm" disabled={cooldown > 0} onClick={send}>{m.account_verify_help_resend()}</Button>
          </li>
        </ol>
        <p className="mt-4 border-t border-line pt-3 text-xs leading-5">
          {m.account_verify_support({ siteName })}{' '}
          <SupportContact className="font-semibold text-brand-strong hover:underline" /> &middot;{' '}
          <TextLink href={`mailto:${supportEmail}`} className="font-semibold">{supportEmail}</TextLink>
        </p>
      </section>

      <ChangeEmailDialog open={changing} onClose={() => setChanging(false)} onChanged={handleChanged} />
    </>
  )
}
