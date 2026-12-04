import { keepPreviousData, useQuery } from '@tanstack/react-query'
import useDebouncedValue from '@/shared/hooks/use-debounced-value'
import { Autocomplete } from '@/shared/ui/core'
import { getReviewContacts } from '../api/application.api'
import { applicationKeys } from '../api/application.keys'
import { reviewerSuggestions } from '../lib/reviewer-suggestions'

/** Ô email người chấm: gợi ý người đã nhận link trước đây; chọn gợi ý thì báo cả tên qua ``onPick``. */
export default function ReviewerEmailInput({ value, onChange, onPick, ...props }) {
  const typed = String(value ?? '')
  const query = useDebouncedValue(typed.trim(), 250)
  const contacts = useQuery({
    queryKey: applicationKeys.reviewContacts(query),
    queryFn: () => getReviewContacts(query),
    staleTime: 60_000,
    placeholderData: keepPreviousData,
  })
  const suggestions = reviewerSuggestions({ contacts: contacts.data, typed }).map((contact) => ({
    value: contact.email,
    contact,
    label: (
      <span className="flex min-w-0 flex-col">
        <span className="truncate">{contact.name || contact.email}</span>
        <span className="truncate text-xs text-fg-subtle">{contact.email}</span>
      </span>
    ),
  }))
  return (
    <Autocomplete
      {...props}
      value={typed}
      onChange={onChange}
      suggestions={suggestions}
      onSelect={(_, item) => item && onPick?.(item.contact)}
    />
  )
}
