import { EyeIcon } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { m } from '@/shared/config/i18n'

const RecruiterProfileModal = lazy(() => import('./RecruiterProfileModal'))

/** Mở hộp thoại "Hồ sơ NTD nhìn thấy" của một CV; hộp thoại tải trễ. */
export default function RecruiterProfileButton({ cv, className = '' }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`inline-flex cursor-pointer items-center border-0 font-semibold gap-1.5 bg-transparent p-0 text-xs text-[var(--brand-primary-hover)] hover:underline ${className}`}
      >
        <EyeIcon aria-hidden /> {m.candidate_recruiter_profile_open()}
      </button>
      {open && (
        <Suspense fallback={null}>
          <RecruiterProfileModal cv={cv} onClose={() => setOpen(false)} />
        </Suspense>
      )}
    </>
  )
}
