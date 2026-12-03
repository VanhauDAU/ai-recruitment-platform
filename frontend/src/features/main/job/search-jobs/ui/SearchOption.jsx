import { highlightParts } from '../lib/highlight'

const OPTION_CLASS = 'group flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-gray-50 data-[active=true]:bg-[var(--brand-primary-soft)]'

/** Một lựa chọn duyệt được bằng bàn phím (xem use-option-navigation). */
export function SearchOption({ id, className = '', children, ...props }) {
  return (
    <button type="button" id={`search-option-${id}`} role="option" aria-selected="false" data-search-option="" className={`${OPTION_CLASS} ${className}`} {...props}>
      {children}
    </button>
  )
}

export function Highlight({ text, query }) {
  return highlightParts(text, query).map((part, index) => (
    part.match
      ? <span key={index} data-match="" className="font-semibold text-gray-900">{part.text}</span>
      : part.text
  ))
}

export function SectionTitle({ children, action }) {
  return (
    <div className="mb-1.5 flex items-center justify-between gap-2 px-1">
      <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">{children}</span>
      {action}
    </div>
  )
}
