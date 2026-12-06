import { useConversationLabels, LabelIcon } from '@/entities/messaging/conversation'
import { m } from '@/shared/config/i18n'
import { Select } from '@/shared/ui/core'

/** Lọc danh sách theo một nhãn của tôi; ẩn khi chưa có nhãn nào. */
export default function LabelFilter({ portal, value, onChange }) {
  const { data: labels = [] } = useConversationLabels(portal)
  if (!labels.length) return null
  return (
    <Select
      size="sm"
      className="pc-list__label-filter"
      aria-label={m.connect_labels_filter()}
      value={value}
      onChange={(next) => onChange(next || '')}
      options={[
        { value: '', label: m.connect_labels_filter_all() },
        ...labels.map((label) => ({ value: label.public_id, label: label.name, icon: <LabelIcon color={label.color} /> })),
      ]}
    />
  )
}
