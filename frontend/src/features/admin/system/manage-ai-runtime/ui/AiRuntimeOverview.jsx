import { RotateCwIcon } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { getAiRuntimeOverview } from '@/entities/system/ai-runtime'
import { m } from '@/shared/config/i18n'
import { formatNumber } from '@/shared/lib/format'
import { Alert, Badge, Button, DescriptionList, LoadingState, SkeletonText } from '@/shared/ui/core'
import { Panel, StatTiles } from '@/shared/ui/layout'

const EMPTY_OBJECT = Object.freeze({})

function asObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : EMPTY_OBJECT
}

function firstNumber(...values) {
  const value = values.find((candidate) => candidate !== '' && candidate != null && Number.isFinite(Number(candidate)))
  return value == null ? 0 : Number(value)
}

function firstText(...values) {
  const value = values.find((candidate) => typeof candidate === 'string' && candidate.trim())
  return value?.trim() || '—'
}

const formatInteger = (value) => formatNumber(firstNumber(value), { maximumFractionDigits: 0 })

// Chi phí nhà cung cấp tính bằng USD nên giữ cách viết "$0.0812" bất kể ngôn ngữ giao diện.
const formatUsd = (value) => new Intl.NumberFormat('en-US', {
  currency: 'USD',
  maximumFractionDigits: 4,
  minimumFractionDigits: 2,
  style: 'currency',
}).format(firstNumber(value))

function formatRate(value) {
  const number = firstNumber(value)
  return `${formatNumber(number > 1 ? number : number * 100, { maximumFractionDigits: 1 })}%`
}

function runtimeStatus(runtime) {
  if (typeof runtime.status === 'string' && runtime.status.trim()) return runtime.status.trim().toLowerCase()
  if (runtime.enabled === false) return 'disabled'
  if (runtime.enabled === true) return 'ready'
  return 'unknown'
}

function statusTone(status) {
  if (['ready', 'healthy', 'enabled'].includes(status)) return 'success'
  if (['disabled', 'off'].includes(status)) return 'neutral'
  if (['degraded', 'recovering'].includes(status)) return 'warning'
  return 'danger'
}

function isCancelled(error, signal) {
  return signal?.aborted || error?.name === 'AbortError' || error?.name === 'CanceledError' || error?.code === 'ERR_CANCELED'
}

const periodOf = (overview, days) => ({
  usage: asObject(asObject(overview.usage)[`days_${days}`]),
  generations: asObject(asObject(overview.generations)[`days_${days}`]),
})

function periodCounts(overview, days) {
  const { usage, generations } = periodOf(overview, days)
  return {
    failures: firstNumber(generations.failed, generations.error_count, usage.failure_count, usage.error_count),
    successes: firstNumber(generations.completed, generations.success_count, usage.success_count),
  }
}

function OverviewBody({ overview }) {
  const runtime = asObject(overview.runtime)
  const queue = asObject(overview.queue)
  const policy = asObject(overview.policy)
  const week = periodCounts(overview, 7)
  const month = periodCounts(overview, 30)
  const { usage, generations } = periodOf(overview, 30)
  const status = runtimeStatus(runtime)
  const totalTokens = firstNumber(usage.total_tokens, firstNumber(usage.input_tokens) + firstNumber(usage.output_tokens))

  const tiles = [
    { key: 'success-7', label: m.admin_ai_runtime_success_7(), count: formatInteger(week.successes) },
    { key: 'failure-7', label: m.admin_ai_runtime_failure_7(), count: formatInteger(week.failures) },
    { key: 'success-30', label: m.admin_ai_runtime_success_30(), count: formatInteger(month.successes) },
    { key: 'failure-30', label: m.admin_ai_runtime_failure_30(), count: formatInteger(month.failures) },
    { key: 'latency', label: m.admin_ai_runtime_latency_30(), count: `${formatInteger(firstNumber(usage.p95_latency_ms, usage.latency_ms_p95))} ms` },
    { key: 'tokens', label: m.admin_ai_runtime_tokens_30(), count: formatInteger(totalTokens) },
    { key: 'cost', label: m.admin_ai_runtime_cost_30(), count: formatUsd(firstNumber(usage.cost_usd, usage.estimated_cost_usd)) },
    { key: 'apply-rate', label: m.admin_ai_runtime_apply_rate_30(), count: formatRate(generations.apply_rate) },
  ]
  const details = [
    { key: 'runtime', label: 'Runtime', value: <Badge tone={statusTone(status)}>{status}</Badge> },
    { key: 'provider', label: 'Provider', value: firstText(runtime.provider, policy.provider) },
    { key: 'backend', label: 'Backend', value: firstText(runtime.provider_backend, runtime.backend, policy.provider_backend) },
    { key: 'model', label: 'Model', value: firstText(runtime.model, policy.model) },
    {
      key: 'queue',
      label: 'Queue',
      value: m.admin_ai_runtime_queue_detail({
        name: firstText(queue.name, runtime.queue, 'ai-generation'),
        active: formatInteger(firstNumber(queue.active, queue.processing, queue.in_progress)),
        waiting: formatInteger(firstNumber(queue.waiting, queue.queued, queue.pending)),
      }),
    },
    { key: 'quota', label: m.admin_ai_runtime_quota_rejections_30(), value: formatInteger(usage.quota_rejection_count) },
  ]
  return (
    <div className="grid gap-4">
      <StatTiles items={tiles} />
      <DescriptionList columns={3} items={details} />
    </div>
  )
}

/** Số liệu vận hành AI tạo tin tuyển dụng (nhóm cấu hình AI): kết quả 7/30 ngày, chi phí, hàng đợi. */
export default function AiRuntimeOverview() {
  const [overview, setOverview] = useState(null)
  const [failed, setFailed] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

  const load = useCallback(async (signal) => {
    setRefreshing(true)
    try {
      const response = await getAiRuntimeOverview({ signal })
      if (!signal?.aborted) {
        setOverview(asObject(response))
        setFailed(false)
      }
    } catch (error) {
      if (!isCancelled(error, signal)) setFailed(true)
    } finally {
      if (!signal?.aborted) setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    load(controller.signal)
    return () => controller.abort()
  }, [load])

  const retry = <Button size="sm" onClick={() => load()}>{m.admin_ai_runtime_retry()}</Button>
  if (!overview && !failed) return <LoadingState delay={600} fallback={<SkeletonText lines={5} />} />
  if (!overview) {
    return <Alert tone="warning" title={m.admin_ai_runtime_load_failed()} description={m.admin_ai_runtime_load_failed_hint()} action={retry} />
  }

  return (
    <Panel
      title={m.admin_ai_runtime_title()}
      actions={(
        <Button size="sm" aria-label={m.admin_ai_runtime_refresh_label()} icon={<RotateCwIcon aria-hidden />} loading={refreshing} onClick={() => load()}>
          {m.admin_ai_runtime_refresh()}
        </Button>
      )}
    >
      {failed && <Alert tone="warning" title={m.admin_ai_runtime_load_failed()} action={retry} className="mb-4" />}
      <OverviewBody overview={overview} />
    </Panel>
  )
}
