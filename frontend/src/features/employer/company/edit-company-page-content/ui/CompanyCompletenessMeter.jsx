import { CheckIcon, ChevronDownIcon } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { Button, Menu, Progress } from '@/shared/ui/core'
import { completenessCardId } from '../model/content-form'

/** Độ hoàn thiện trang công ty; mục chưa xong mở thẳng thẻ nội dung tương ứng qua `onOpenItem(cardId)`. */
export default function CompanyCompletenessMeter({ completeness, onOpenItem }) {
  const score = Math.max(0, Math.min(100, Number(completeness?.score) || 0))
  const items = completeness?.items || []
  const missing = items.filter((item) => !item.done)

  return (
    <section className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1" aria-label={m.employer_company_completeness_label()}>
      <Progress value={score} showValue tone="success" label={m.employer_company_completeness_bar()} className="w-36" />
      <span className="text-fg-muted">{m.employer_company_completeness_summary({ done: items.length - missing.length, total: items.length })}</span>
      {missing.length > 0 ? (
        <Menu
          align="start"
          trigger={<Button variant="link" size="sm" iconRight={<ChevronDownIcon aria-hidden />}>{m.employer_company_completeness_missing({ count: missing.length })}</Button>}
          items={items.map((item) => (item.done
            ? { key: item.key, label: item.label, icon: <CheckIcon aria-hidden className="text-success" />, disabled: true }
            : { key: item.key, label: m.employer_company_completeness_add_item({ item: item.label.toLowerCase() }), onSelect: () => onOpenItem(completenessCardId(item.key)) }))}
        />
      ) : items.length > 0 && (
        <span className="inline-flex items-center gap-1 text-success"><CheckIcon aria-hidden className="size-4" />{m.employer_company_completeness_all_done()}</span>
      )}
    </section>
  )
}
