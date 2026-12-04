import { FlagIcon } from 'lucide-react'
import { useState } from 'react'
import { useCandidateAudience } from '@/entities/account/session'
import ReportCompanyModal from './ReportCompanyModal'

export default function ReportCompanyButton({ company, sections, onRequireLogin }) {
  const audience = useCandidateAudience()
  const [open, setOpen] = useState(false)
  if (!audience) return null

  return (
    <>
      <button
        type="button"
        onClick={() => (audience === 'guest' ? onRequireLogin(() => setOpen(true)) : setOpen(true))}
        className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-500 underline-offset-2 hover:text-red-600 hover:underline"
      >
        <FlagIcon aria-hidden="true" /> Báo cáo thông tin sai
      </button>
      <ReportCompanyModal company={company} sections={sections} open={open} onClose={() => setOpen(false)} />
    </>
  )
}
