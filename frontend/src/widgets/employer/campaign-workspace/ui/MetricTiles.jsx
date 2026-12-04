import HelpTip from '@/shared/ui/HelpTip'
import { StatTiles } from '@/shared/ui/layout'
import { explainLabel } from './campaign-overview-options'

export default function MetricTiles({ items, ariaLabel, className }) {
  return (
    <StatTiles
      ariaLabel={ariaLabel}
      className={className}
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
