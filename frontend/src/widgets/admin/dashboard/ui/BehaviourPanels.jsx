import { useState } from 'react'
import { Link } from 'react-router'
import { m } from '@/shared/config/i18n'
import { formatNumber } from '@/shared/lib/format'
import { Avatar } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import { DASHBOARD_LINKS, formatHourRange, formatPercent, hourGrid, periodChange, ratio, WEEKDAYS } from '../model/dashboard-model'
import { Fact, Facts } from './Facts'

const HOUR_TICKS = new Set([0, 3, 6, 9, 12, 15, 18, 21])
const HOURS = Array.from({ length: 24 }, (_, hour) => hour)
// Thang một màu: ô trống giữ nền xám, ô có số đậm dần theo tỷ lệ với ô cao nhất.
const cellColor = (value, max) => (value > 0
  ? `color-mix(in oklab, var(--ds-info) ${Math.round(12 + (value / max) * 88)}%, var(--ds-subtle))`
  : undefined)

export function ApplicationHeatmap({ cells, days }) {
  const { grid, total, max, peak, busiestDay, officeShare } = hourGrid(cells)
  const [focus, setFocus] = useState(null)
  const describe = ({ weekday, hour }) => m.admin_dash_heatmap_cell({
    day: WEEKDAYS[weekday - 1].long,
    hours: formatHourRange(hour),
    count: formatNumber(grid[weekday - 1][hour]),
  })
  return (
    <Panel
      title={m.admin_dash_heatmap_title()}
      description={peak
        ? m.admin_dash_heatmap_peak({ slot: `${WEEKDAYS[peak.weekday - 1].long}, ${formatHourRange(peak.hour)}`, day: WEEKDAYS[busiestDay - 1].long })
        : m.admin_dash_heatmap_desc({ days })}
    >
      {total === 0 ? (
        <p className="adash-empty">{m.admin_dash_heatmap_empty()}</p>
      ) : (
        <>
          <div className="adash-heatmap-scroll">
            <div className="adash-heatmap" role="img" aria-label={m.admin_dash_heatmap_aria({ peak: describe(peak) })} onMouseLeave={() => setFocus(null)}>
              {WEEKDAYS.map((day) => (
                <div key={day.value} className="adash-heatmap__row">
                  <span className="adash-heatmap__day">{day.short}</span>
                  {HOURS.map((hour) => (
                    <span
                      key={hour}
                      className="adash-heatmap__cell"
                      style={{ background: cellColor(grid[day.value - 1][hour], max) }}
                      onMouseEnter={() => setFocus({ weekday: day.value, hour })}
                    />
                  ))}
                </div>
              ))}
              <div className="adash-heatmap__row adash-heatmap__axis" aria-hidden>
                <span />
                {HOURS.map((hour) => <span key={hour}>{HOUR_TICKS.has(hour) ? `${hour}h` : ''}</span>)}
              </div>
            </div>
          </div>
          <div className="adash-heatmap__foot">
            <span aria-live="polite">{focus ? describe(focus) : m.admin_dash_heatmap_hint({ share: formatPercent(officeShare) })}</span>
            <span className="adash-scale" aria-hidden>{m.admin_dash_heatmap_low()}<span className="adash-scale__ramp" />{m.admin_dash_heatmap_high()}</span>
          </div>
        </>
      )}
    </Panel>
  )
}

export function TopCompanies({ companies, days }) {
  const max = Math.max(1, ...companies.map((item) => item.applications))
  return (
    <Panel flush title={m.admin_dash_companies_title()} description={m.admin_dash_companies_desc({ days })}>
      {companies.length === 0 ? (
        <p className="adash-empty adash-empty--padded">{m.admin_dash_companies_empty()}</p>
      ) : (
        <ol className="adash-leaders">
          {companies.map((company, index) => (
            <li key={company.public_id}>
              <Link to={DASHBOARD_LINKS.company(company.public_id)} className="adash-leader">
                <span className="adash-leader__rank">{index + 1}</span>
                <Avatar variant="logo" size="sm" src={company.logo_url || undefined} name={company.company_name} />
                <span className="adash-leader__name">
                  <span>{company.company_name}</span>
                  <span className="adash-leader__track" aria-hidden>
                    <span className="adash-bar__fill" style={{ width: `${(company.applications / max) * 100}%` }} />
                  </span>
                </span>
                <span className="adash-leader__stats">
                  <span><strong>{formatNumber(company.applications)}</strong> {m.admin_dash_unit_applications()}</span>
                  <span>{m.admin_dash_companies_jobs({ count: formatNumber(company.active_jobs) })}</span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  )
}

function trend(comparison, days) {
  const change = periodChange(comparison)
  if (change === null) return m.admin_dash_change_new({ days })
  if (change === 0) return m.admin_dash_trend_flat({ days })
  const value = formatPercent(Math.abs(change))
  return change > 0 ? m.admin_dash_trend_up({ value, days }) : m.admin_dash_trend_down({ value, days })
}

export function Engagement({ engagement, totals, days }) {
  const { active_users: active, cvs_created: cvs, messages, interviews } = engagement
  return (
    <Panel title={m.admin_dash_usage_title()} description={m.admin_dash_usage_desc({ days })}>
      <Facts>
        <Fact
          label={m.admin_dash_usage_candidates()}
          value={formatNumber(active.candidates)}
          note={m.admin_dash_usage_candidates_share({ share: formatPercent(ratio(active.candidates, totals.candidates)) })}
        />
        <Fact
          label={m.admin_dash_usage_employers()}
          value={formatNumber(active.employers)}
          note={m.admin_dash_usage_employers_share({ share: formatPercent(ratio(active.employers, totals.employers)) })}
        />
        <Fact label={m.admin_dash_usage_cvs()} value={formatNumber(cvs.current)} note={trend(cvs, days)} />
        <Fact label={m.admin_dash_usage_messages()} value={formatNumber(messages.current)} note={trend(messages, days)} />
        <Fact label={m.admin_dash_usage_interviews()} value={formatNumber(interviews.current)} note={trend(interviews, days)} />
      </Facts>
    </Panel>
  )
}
