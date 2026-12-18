import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { formatNumber } from '@/shared/lib/format'
import { formatPercent, ratio } from '../model/dashboard-model'

function DonutTooltip({ active, payload, total }) {
  if (!active || !payload?.length) return null
  const item = payload[0].payload
  return (
    <div className="adash-tooltip">
      <p><span className="adash-swatch adash-swatch--dot" style={{ background: item.color }} />{item.label}</p>
      <p><strong>{formatNumber(item.value)}</strong> · {formatPercent(ratio(item.value, total))}</p>
    </div>
  )
}

export default function DonutChart({ items, total }) {
  const data = items.filter((item) => item.value > 0)
  return (
    <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 144, height: 144 }}>
      <PieChart>
        <Tooltip content={<DonutTooltip total={total} />} />
        <Pie
          data={data}
          dataKey="value"
          nameKey="label"
          innerRadius="66%"
          outerRadius="100%"
          startAngle={90}
          endAngle={-270}
          paddingAngle={1.5}
          stroke="var(--ds-surface)"
          strokeWidth={1}
          isAnimationActive={false}
        >
          {data.map((item) => <Cell key={item.key} fill={item.color} />)}
        </Pie>
      </PieChart>
    </ResponsiveContainer>
  )
}
