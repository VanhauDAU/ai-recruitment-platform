import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import { m } from '@/shared/config/i18n'

// Circular prev/next arrow (brand-color outline, hover-fill). Shared by carousels & paginators.
const CLASS =
  'w-8 h-8 shrink-0 flex items-center justify-center rounded-full border transition-all duration-150 ' +
  'disabled:border-gray-100 disabled:text-gray-300 disabled:cursor-not-allowed ' +
  'enabled:border-[var(--brand-primary)] enabled:text-[var(--brand-primary)] enabled:cursor-pointer ' +
  'enabled:hover:bg-[var(--brand-primary)] enabled:hover:text-white enabled:hover:shadow-md enabled:hover:shadow-[var(--brand-primary)]/25 enabled:active:scale-90'

export default function ArrowButton({ dir = 'left', className = '', ...props }) {
  return (
    <button
      type="button"
      aria-label={dir === 'left' ? m.ui_arrow_previous() : m.ui_arrow_next()}
      className={`${CLASS} ${className}`}
      {...props}
    >
      {dir === 'left' ? <ChevronLeftIcon className="text-xs" /> : <ChevronRightIcon className="text-xs" />}
    </button>
  )
}
