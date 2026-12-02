import { CircleHelp } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import Tooltip from '@/shared/ui/core/Tooltip'

// Style nội tuyến: file nằm ngoài vùng utility của cổng NTD, không thêm CSS khởi tạo.
const BUTTON_STYLE = {
  display: 'inline-flex',
  alignItems: 'center',
  marginLeft: 4,
  padding: 0,
  border: 0,
  background: 'none',
  color: 'var(--ds-fg-faint)',
  cursor: 'help',
  verticalAlign: 'middle',
  lineHeight: 1,
}

// Icon "?" cạnh một chỉ số: rê chuột hoặc focus bằng bàn phím để đọc giải thích.
export default function HelpTip({ children, label = m.ui_help_tip_label() }) {
  return (
    <Tooltip content={children}>
      <button type="button" style={BUTTON_STYLE} aria-label={label} onClick={(event) => event.stopPropagation()}>
        <CircleHelp aria-hidden width="1em" height="1em" />
      </button>
    </Tooltip>
  )
}
