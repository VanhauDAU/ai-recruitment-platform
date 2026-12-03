import { useMutation, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { adminCvKeys, estimateAdminCvGeneration, generateAdminCvSamples, getAdminCvGenerations } from '@/entities/cv/cv-template'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { formatNumber } from '@/shared/lib/format'
import { Alert, Badge, Button, CheckboxGroup, Combobox, Dialog, Field, Progress } from '@/shared/ui/core'
import { BANDS, LOCALES, bandLabel } from '../model/catalog'

const MAX_BATCH = 16
const FAILURES = {
  runtime_disabled: m.admin_cv_ai_runtime_disabled,
  provider_not_configured: m.admin_cv_ai_provider_missing,
  generation_in_progress: m.admin_cv_ai_busy,
  batch_too_large: () => m.admin_cv_ai_batch_too_large({ count: MAX_BATCH }),
}
const RUN_STATUS = {
  completed: { tone: 'success', label: m.admin_cv_run_completed },
  processing: { tone: 'info', label: m.admin_cv_run_processing },
}
const BAND_OPTIONS = BANDS.map((band) => ({ value: band.value, label: band.label }))
const isDone = (row) => ['completed', 'failed'].includes(row.status)

function RunStatus({ row }) {
  if (row.status === 'failed') return <Badge tone="danger">{m.admin_cv_run_failed({ code: row.failure_code || '—' })}</Badge>
  const status = RUN_STATUS[row.status]
  return <Badge tone={status?.tone}>{status?.label() ?? row.status}</Badge>
}

function Progressing({ rows, positions }) {
  const done = rows.filter(isDone).length
  const nameOf = (id) => positions.find((position) => position.position_public_id === id)?.position_name
  return (
    <div className="grid gap-3">
      <Progress value={rows.length ? (done * 100) / rows.length : 0} showValue label={m.admin_cv_ai_progress()} />
      <ul className="grid max-h-64 gap-1 overflow-y-auto text-sm">
        {rows.map((row) => (
          <li key={row.public_id} className="flex items-center justify-between gap-2">
            <span className="min-w-0 truncate">{[nameOf(row.position_public_id), row.locale, bandLabel(row.experience_band)].join(' · ')}</span>
            <RunStatus row={row} />
          </li>
        ))}
      </ul>
      {rows.length > 0 && done === rows.length && <Alert tone="success" title={m.admin_cv_ai_finished()} />}
    </div>
  )
}

// Nhờ AI viết nội dung gợi ý: chọn vị trí, ngôn ngữ, mức kinh nghiệm; xem số bản
// và chi phí ước tính; theo dõi từng bản. Kết quả chờ admin duyệt.
export default function GenerateSamplesModal({ open, positions, initialPositionIds = [], onClose, onFinished }) {
  const [positionIds, setPositionIds] = useState(initialPositionIds)
  const [locales, setLocales] = useState(LOCALES.map((locale) => locale.value))
  const [bands, setBands] = useState(['junior'])
  const [batchId, setBatchId] = useState(null)
  const count = positionIds.length * locales.length * bands.length
  const tooMany = count > MAX_BATCH
  const estimate = useQuery({ queryKey: adminCvKeys.generationEstimate(count), queryFn: () => estimateAdminCvGeneration(count), enabled: open && count > 0 && !tooMany })
  const generations = useQuery({
    queryKey: adminCvKeys.generations(batchId),
    queryFn: () => getAdminCvGenerations(batchId),
    enabled: Boolean(batchId),
    refetchInterval: (query) => (query.state.data?.every(isDone) ? false : 3000),
  })
  const start = useMutation({
    mutationFn: () => generateAdminCvSamples({ position_public_ids: positionIds, locales, experience_bands: bands }),
    onSuccess: (result) => setBatchId(result.batch_id),
  })
  const rows = generations.data || []
  const close = () => {
    if (rows.length > 0 && rows.every(isDone)) onFinished()
    setBatchId(null)
    start.reset()
    onClose()
  }
  const cost = estimate.data?.estimated_cost_usd
  const failure = FAILURES[start.error?.response?.data?.code]

  return (
    <Dialog
      open={open}
      onClose={close}
      size="lg"
      title={m.admin_cv_ai_title()}
      dismissible={!start.isPending}
      footer={batchId
        ? <Button variant="primary" onClick={close}>{m.ui_close()}</Button>
        : (
            <>
              <Button onClick={close}>{m.common_action_cancel()}</Button>
              <Button variant="primary" disabled={count === 0 || tooMany} loading={start.isPending} onClick={() => start.mutate()}>
                {m.admin_cv_ai_submit({ count })}
              </Button>
            </>
          )}
    >
      {batchId ? <Progressing rows={rows} positions={positions} /> : (
        <div className="grid gap-4">
          <p className="text-sm text-fg-muted">{m.admin_cv_ai_hint()}</p>
          <Field label={m.admin_cv_ai_positions()}>
            <Combobox multiple value={positionIds} onChange={setPositionIds} options={positions.map((position) => ({ value: position.position_public_id, label: position.position_name }))} />
          </Field>
          <Field label={m.admin_cv_ai_locales()} group>
            <CheckboxGroup direction="row" options={LOCALES} value={locales} onChange={setLocales} />
          </Field>
          <Field label={m.admin_cv_ai_bands()} group>
            <CheckboxGroup direction="row" options={BAND_OPTIONS} value={bands} onChange={setBands} />
          </Field>
          <Alert
            tone={tooMany ? 'warning' : 'info'}
            title={tooMany
              ? m.admin_cv_ai_over_limit({ count, max: MAX_BATCH })
              : m.admin_cv_ai_estimate({ count, cost: cost === null || cost === undefined ? m.admin_cv_ai_no_estimate() : formatNumber(cost, { style: 'currency', currency: 'USD' }) })}
          />
          {start.isError && <Alert tone="danger" title={failure ? failure() : getApiErrorMessage(start.error, m.admin_cv_ai_start_failed())} />}
        </div>
      )}
    </Dialog>
  )
}
