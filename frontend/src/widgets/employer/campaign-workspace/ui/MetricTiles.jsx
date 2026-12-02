import HelpTip from '@/shared/ui/HelpTip'
import { StatTiles } from '@/shared/ui/layout'
import { explainLabel } from './campaign-overview-options'

/** Dải chỉ số chỉ đọc của các tab: nhãn (kèm giải thích nếu có), con số, dòng phụ. */
export default function MetricTiles({ items, ariaLabel }) {
  return (
    <StatTiles
      ariaLabel={ariaLabel}
      items={items.map((item) => ({
        key: item.key,
        icon: item.icon,
        label: item.help ? <>{item.label}<HelpTip label={explainLabel(item.label)}>{item.help}</HelpTip></> : item.label,
        count: item.value,
        hint: item.hint,
      }))}
    />
  )
}
