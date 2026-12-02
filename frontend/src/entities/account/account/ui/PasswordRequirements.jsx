import { CircleCheckIcon, CircleIcon } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { passwordChecks } from '../model/password-policy'
import './password-requirements.css'

const STRENGTH = {
  strong: { tone: 'success', label: () => m.account_auth_req_strong() },
  medium: { tone: 'warning', label: () => m.account_auth_req_medium() },
  weak: { tone: 'danger', label: () => m.account_auth_req_weak() },
}

/** Độ mạnh và từng điều kiện của mật khẩu đang gõ (`policy`: default | employer). */
export default function PasswordRequirements({ password, policy = 'default', className = '' }) {
  if (!password) return null
  const checks = passwordChecks(password, policy)
  const passed = checks.filter((check) => check.passed).length
  const strength = STRENGTH[passed === checks.length ? 'strong' : passed >= 2 ? 'medium' : 'weak']

  return (
    <section aria-label={m.account_auth_req_aria()} aria-live="polite" className={`pw-req ${className}`} data-tone={strength.tone}>
      <p className="pw-req__status">{strength.label()}</p>
      <div className="pw-req__bars" role="img" aria-label={m.account_password_strength_aria({ passed, total: checks.length })}>
        {checks.map((check, index) => <span key={check.key} data-on={index < passed || undefined} />)}
      </div>
      <ul className="pw-req__list">
        {checks.map((check) => (
          <li key={check.key} data-passed={check.passed || undefined}>
            {check.passed ? <CircleCheckIcon aria-hidden /> : <CircleIcon aria-hidden />}
            {check.label}
          </li>
        ))}
      </ul>
    </section>
  )
}
