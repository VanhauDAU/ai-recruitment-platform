import {
  CheckCircleFilled,
  ClockCircleOutlined,
  PlusOutlined,
} from '@ant-design/icons'
import { useState } from 'react'
import { Link } from 'react-router'
import { getIntlLocale, m } from '@/shared/config/i18n'

const fullDateFormatter = new Intl.DateTimeFormat(getIntlLocale(), {
  weekday: 'long',
  day: '2-digit',
  month: 'long',
  year: 'numeric',
})

export default function DashboardHeader({
  displayName,
  account = {},
  jobActionTarget,
  candidateActionTarget,
}) {
  const [todayLabel] = useState(() => fullDateFormatter.format(new Date()))
  const employerVerified = Boolean(account.verification?.representative_verified)

  return (
    <header className="flex min-w-0 flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 shadow-[0_6px_24px_-20px_rgba(15,23,42,.35)] sm:flex-row sm:items-center sm:justify-between sm:px-5">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <ClockCircleOutlined aria-hidden="true" />
            {todayLabel}
          </span>
          <span aria-hidden="true" className="hidden h-1 w-1 rounded-full bg-slate-300 sm:inline-block" />
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-600">
            <CheckCircleFilled className={employerVerified ? 'text-emerald-500' : 'text-amber-500'} />
            {employerVerified ? m.employer_workspace_dash_employer_verified() : m.employer_workspace_dash_verification_in_progress()}
          </span>
        </div>
        <h1 className="mt-1 break-words text-lg font-extrabold tracking-tight text-slate-900 sm:text-xl">
          {m.employer_workspace_dash_greeting({ name: displayName })}
        </h1>
      </div>

      <div className="flex w-full shrink-0 flex-wrap items-center gap-2 sm:w-auto">
        <Link
          to={candidateActionTarget}
          className="inline-flex h-9 flex-1 items-center justify-center whitespace-nowrap rounded-xl border border-slate-200 !bg-slate-50 px-3.5 text-xs font-bold !text-slate-700 transition hover:border-slate-300 hover:!bg-slate-100 hover:!text-slate-900 sm:flex-none"
        >
          {m.employer_workspace_dash_manage_applications()}
        </Link>
        <Link
          to={jobActionTarget}
          className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border employer-dash-button px-3.5 text-xs font-bold shadow-xs transition sm:flex-none"
        >
          <PlusOutlined /> {m.employer_workspace_dash_new_job()}
        </Link>
      </div>
    </header>
  )
}
