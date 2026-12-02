import { ChevronDownIcon } from 'lucide-react'
import { useId, useState } from 'react'
import { SupportContact, useSiteSettings } from '@/entities/system/site-settings'
import { m } from '@/shared/config/i18n'
import { useMediaQuery } from '@/shared/hooks/use-media-query'

/** Quy định đăng ký NTD, mở sẵn trên màn rộng và thu gọn trên điện thoại. */
export default function RegistrationRules() {
  const { siteName } = useSiteSettings()
  const isDesktop = useMediaQuery('(min-width: 640px)')
  const [expanded, setExpanded] = useState(isDesktop)
  const contentId = useId()

  return (
    <section className="overflow-hidden rounded-lg border border-line bg-surface">
      <button
        type="button"
        aria-controls={contentId}
        aria-expanded={expanded}
        onClick={() => setExpanded((current) => !current)}
        className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-4 px-4 py-2.5 text-left text-sm font-semibold text-fg hover:bg-subtle"
      >
        {m.employer_account_register_rules_title()}
        <ChevronDownIcon aria-hidden className={`transition-transform ${expanded ? 'rotate-180' : ''}`} />
      </button>
      {expanded && (
        <div id={contentId} className="flex flex-col gap-2 border-t border-line px-4 pb-4 pt-3 text-sm leading-6 text-fg-muted">
          <p>{m.employer_account_register_rules_1_before()}<strong className="text-fg">{siteName}</strong>{m.employer_account_register_rules_1_after()}</p>
          <p>{m.employer_account_register_rules_2({ siteName })}</p>
          <p>{m.employer_account_register_rules_3({ siteName })}</p>
          <p className="flex flex-wrap items-center gap-x-2 font-medium text-fg">
            {m.employer_account_register_rules_hotline()}
            <SupportContact className="font-semibold text-brand-strong hover:underline" />
          </p>
        </div>
      )}
    </section>
  )
}
