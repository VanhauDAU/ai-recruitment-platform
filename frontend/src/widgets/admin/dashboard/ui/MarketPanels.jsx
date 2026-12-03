import { lazy, Suspense, useState } from 'react'
import { EMPLOYMENT_TYPE_LABELS, EXPERIENCE_YEARS_LABELS, WORK_TYPE_LABELS } from '@/entities/job/job'
import { m } from '@/shared/config/i18n'
import { formatNumber } from '@/shared/lib/format'
import { Segmented, Skeleton } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import { formatPercent, ratio, SALARY_BANDS, shortProvince } from '../model/dashboard-model'
import BarList from './BarList'

const SalaryChart = lazy(() => import('./SalaryChart'))

const perJob = (applications, jobs) => formatNumber(ratio(applications, jobs), { maximumFractionDigits: 1 })

export function LocationDemand({ locations, days }) {
  const [top] = locations
  return (
    <Panel
      title={m.admin_dash_location_title()}
      description={top
        ? m.admin_dash_location_lead({ name: shortProvince(top.name), count: formatNumber(top.active_jobs) })
        : m.admin_dash_location_desc()}
    >
      <BarList
        unit={m.admin_dash_unit_jobs()}
        empty={m.admin_dash_location_empty()}
        items={locations.map((item) => ({
          key: item.name,
          label: shortProvince(item.name),
          value: item.active_jobs,
          note: m.admin_dash_per_job({ value: perJob(item.applications, item.active_jobs) }),
        }))}
      />
      {top && <p className="adash-footnote">{m.admin_dash_location_note({ days })}</p>}
    </Panel>
  )
}

export function SalaryDistribution({ bands }) {
  const rows = SALARY_BANDS.map((band) => ({ ...band, count: bands.find((item) => item.key === band.key)?.count ?? 0 }))
  const total = rows.reduce((sum, row) => sum + row.count, 0)
  const disclosed = rows.filter((row) => row.key !== 'negotiable')
  const common = disclosed.reduce((best, row) => (row.count > (best?.count ?? 0) ? row : best), null)
  const disclosedTotal = disclosed.reduce((sum, row) => sum + row.count, 0)
  const negotiable = total - disclosedTotal
  return (
    <Panel
      title={m.admin_dash_salary_title()}
      description={common ? m.admin_dash_salary_common({ band: common.full, share: formatPercent(ratio(disclosedTotal, total)) }) : m.admin_dash_salary_desc()}
    >
      {disclosedTotal === 0 ? (
        <p className="adash-empty">{m.admin_dash_salary_empty()}</p>
      ) : (
        <div
          className="adash-chart adash-chart--short"
          role="img"
          aria-label={m.admin_dash_salary_aria({ values: disclosed.map((row) => `${row.full} ${row.count}`).join(', ') })}
        >
          <Suspense fallback={<Skeleton height="100%" />}>
            <SalaryChart bands={disclosed.map((row) => ({ ...row, share: ratio(row.count, disclosedTotal) }))} />
          </Suspense>
        </div>
      )}
      <p className="adash-footnote">
        {negotiable > 0 && <>{m.admin_dash_salary_negotiable({ count: formatNumber(negotiable), share: formatPercent(ratio(negotiable, total)) })} </>}
        {m.admin_dash_salary_note()}
      </p>
    </Panel>
  )
}

const COMPOSITION = [
  { value: 'experience', label: m.admin_dash_composition_experience(), labels: EXPERIENCE_YEARS_LABELS },
  { value: 'employment_types', label: m.admin_dash_composition_employment(), labels: EMPLOYMENT_TYPE_LABELS },
  { value: 'work_types', label: m.admin_dash_composition_work(), labels: WORK_TYPE_LABELS },
]
const COMPOSITION_OPTIONS = COMPOSITION.map(({ value, label }) => ({ value, label }))

export function JobComposition({ market }) {
  const [view, setView] = useState(COMPOSITION[0].value)
  const { labels } = COMPOSITION.find((item) => item.value === view)
  const buckets = market[view]
  const total = buckets.reduce((sum, item) => sum + item.count, 0)
  return (
    <Panel title={m.admin_dash_composition_title()} description={m.admin_dash_composition_desc()}>
      <Segmented size="sm" className="mb-3" value={view} onChange={setView} options={COMPOSITION_OPTIONS} aria-label={m.admin_dash_composition_aria()} />
      <BarList
        unit={m.admin_dash_unit_jobs()}
        empty={m.admin_dash_composition_empty()}
        items={buckets.toSorted((a, b) => b.count - a.count).map((item) => ({
          key: item.key,
          label: labels[item.key] ?? item.key,
          value: item.count,
          note: formatPercent(ratio(item.count, total)),
        }))}
      />
    </Panel>
  )
}

export function TopCategories({ categories, days }) {
  return (
    <Panel title={m.admin_dash_categories_title()} description={m.admin_dash_categories_desc({ days })}>
      <BarList
        unit={m.admin_dash_unit_jobs()}
        empty={m.admin_dash_categories_empty()}
        items={categories.map((item) => ({
          key: item.public_id,
          label: item.name,
          value: item.active_jobs,
          note: m.admin_dash_categories_note({ applications: formatNumber(item.applications), perJob: perJob(item.applications, item.active_jobs) }),
        }))}
      />
    </Panel>
  )
}
