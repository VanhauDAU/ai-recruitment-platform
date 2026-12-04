import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { CalendarCheckIcon, FileTextIcon, MapPinIcon, PhoneIcon } from 'lucide-react'
import { useDeferredValue, useMemo, useState } from 'react'
import {
  applicationKeys,
  ApplicationStatusBadge,
  getRecruiterApplicationPage,
  getRecruiterApplicationSummary,
  RECRUITER_APPLICATION_STATUS_LABELS,
} from '@/entities/application/application'
import { FIT_BANDS, FitScoreChip } from '@/entities/application/job-fit'
import { campaignKeys, getCampaignOptions } from '@/entities/campaign/campaign'
import { EmployerJobSelect } from '@/entities/job/job'
import { useSiteSettings } from '@/entities/system/site-settings'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import { formatDate, formatNumber } from '@/shared/lib/format'
import { Avatar, Badge, Button, Checkbox, Combobox, Dialog, EmptyState, Pagination, SearchInput, Select, SkeletonText } from '@/shared/ui/core'
import { FilterChips } from '@/shared/ui/layout'
import './schedule-picker.css'

// Trùng `MAX_BATCH_INTERVIEWS` của API đặt lịch hàng loạt.
const MAX_PICK = 20
const PAGE_SIZE = 10
// Hồ sơ chưa có kết quả; rỗng là cả nhóm `open` của API.
const OPEN_STATUSES = ['submitted', 'viewed', 'shortlisted', 'interviewed']
const EMPTY_FILTERS = { q: '', job: '', campaign: '', status: '', interview: '', minScore: '', ordering: '' }

function unavailable(application) {
  if (application.candidate_blocked) return m.interview_pick_blocked()
  if (application.candidate_account_restricted) return m.interview_pick_restricted()
  return ''
}

/** Một hồ sơ: ô chọn, ứng viên, mức phù hợp, trạng thái và các thông tin giúp quyết định mời. */
function PickRow({ application, checked, disabled, onToggle }) {
  const reason = unavailable(application)
  const name = application.candidate_name || application.candidate_email
  const facts = [
    application.contact_phone && { icon: <PhoneIcon aria-hidden />, text: application.contact_phone },
    application.preferred_location_names?.length > 0 && { icon: <MapPinIcon aria-hidden />, text: application.preferred_location_names.join(', ') },
    (application.submitted_cv_title || application.cv_title) && { icon: <FileTextIcon aria-hidden />, text: application.submitted_cv_title || application.cv_title },
  ].filter(Boolean)
  return (
    <li className="sp-row" data-checked={checked || undefined} data-disabled={disabled || undefined}>
      <label className="sp-row__main">
        <Checkbox checked={checked} disabled={disabled} aria-label={m.interview_pick_select({ name })} onChange={onToggle} />
        <Avatar name={name} size="sm" />
        <span className="sp-row__body">
          <span className="sp-row__head">
            <strong>{name}</strong>
            {application.ai_match_status && (
              <FitScoreChip compact status={application.ai_match_status} score={application.ai_match_score} level={application.ai_match_level} />
            )}
            <ApplicationStatusBadge status={application.status} variant="dot" />
          </span>
          <span className="sp-row__line">
            {[
              application.job_title,
              m.interview_pick_applied({ date: formatDate(application.applied_at) }),
              application.submission_number > 1 && m.interview_pick_submission({ number: application.submission_number }),
              application.candidate_email !== name && application.candidate_email,
            ].filter(Boolean).join(' · ')}
          </span>
          {facts.length > 0 && (
            <span className="sp-row__facts">
              {facts.map((fact) => <span key={fact.text}>{fact.icon}{fact.text}</span>)}
            </span>
          )}
          <span className="sp-row__tags">
            {application.next_interview && (
              <Badge tone="warning" icon={<CalendarCheckIcon aria-hidden />}>
                {m.interview_pick_has_round({ time: formatDateTime(application.next_interview.starts_at) })}
              </Badge>
            )}
            {application.campaign_channel_label && <Badge>{application.campaign_channel_label}</Badge>}
            {application.in_talent_pool && <Badge tone="info">{m.interview_pick_talent_pool()}</Badge>}
            {reason && <Badge tone="danger">{reason}</Badge>}
          </span>
        </span>
      </label>
    </li>
  )
}

/**
 * "Đặt lịch phỏng vấn" từ trang lịch: lọc hồ sơ còn đang xét (tin, chiến dịch, trạng thái,
 * đã/chưa có lịch, mức phù hợp AI), chọn một hoặc nhiều (tối đa 20, giữ qua các trang) rồi mở
 * form đặt lịch. `onPick(applications)` nhận danh sách theo thứ tự đã chọn; `dateLabel` là
 * ngày bấm trên lịch tháng.
 */
export default function SchedulePicker({ dateLabel = '', onPick, onClose }) {
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [page, setPage] = useState(1)
  const [picked, setPicked] = useState(() => new Map())
  const rankingEnabled = useSiteSettings().settings.ai_application_ranking_enabled === true
  const q = useDeferredValue(filters.q.trim())
  const shared = {
    q: q || undefined,
    job: filters.job || undefined,
    campaign: filters.campaign || undefined,
    interview: filters.interview || undefined,
    min_score: (rankingEnabled && filters.minScore) || undefined,
  }
  const params = {
    ...shared,
    status: filters.status || 'open',
    ordering: filters.ordering || undefined,
    page,
    page_size: PAGE_SIZE,
  }
  const list = useQuery({
    queryKey: applicationKeys.recruiterList(params),
    queryFn: () => getRecruiterApplicationPage(params),
    placeholderData: keepPreviousData,
  })
  const summary = useQuery({
    queryKey: applicationKeys.recruiterSummary(shared),
    queryFn: () => getRecruiterApplicationSummary(shared),
    placeholderData: keepPreviousData,
  })
  const campaigns = useQuery({ queryKey: campaignKeys.options, queryFn: getCampaignOptions, staleTime: 60_000 })
  const campaignOptions = useMemo(
    () => (Array.isArray(campaigns.data) ? campaigns.data : []).map((item) => ({ value: item.public_id, label: item.name })),
    [campaigns.data],
  )

  const rows = list.data?.results || []
  const counts = summary.data?.by_status
  const full = picked.size >= MAX_PICK
  const eligible = rows.filter((item) => !unavailable(item))
  const pageChecked = eligible.length > 0 && eligible.every((item) => picked.has(item.public_id))
  const pageSome = eligible.some((item) => picked.has(item.public_id))
  const hasFilters = Object.entries(filters).some(([key, value]) => key !== 'q' && value)

  const update = (patch) => {
    setFilters((current) => ({ ...current, ...patch }))
    setPage(1)
  }
  const toggle = (application) => setPicked((current) => {
    const next = new Map(current)
    if (next.has(application.public_id)) next.delete(application.public_id)
    else if (next.size < MAX_PICK) next.set(application.public_id, application)
    return next
  })
  const togglePage = () => setPicked((current) => {
    const next = new Map(current)
    if (pageChecked) eligible.forEach((item) => next.delete(item.public_id))
    else eligible.forEach((item) => next.size < MAX_PICK && next.set(item.public_id, item))
    return next
  })

  const statusItems = [
    { value: '', label: m.interview_pick_status_open(), count: counts && OPEN_STATUSES.reduce((sum, key) => sum + (counts[key] || 0), 0) },
    ...OPEN_STATUSES.map((value) => ({ value, label: RECRUITER_APPLICATION_STATUS_LABELS[value], count: counts?.[value] })),
  ].map((item) => ({ ...item, count: item.count === undefined ? undefined : formatNumber(item.count) }))

  return (
    <Dialog
      open
      size="xl"
      title={dateLabel ? m.interview_pick_title_on({ date: dateLabel }) : m.interview_pick_title()}
      description={m.interview_pick_hint({ max: MAX_PICK })}
      onClose={onClose}
      footerStart={(
        <span className="sp-picked" aria-live="polite">
          {m.interview_pick_count({ count: picked.size, max: MAX_PICK })}
          {picked.size > 0 && <Button size="sm" variant="ghost" onClick={() => setPicked(new Map())}>{m.interview_pick_clear()}</Button>}
        </span>
      )}
      footer={(
        <>
          <Button onClick={onClose}>{m.interview_close()}</Button>
          <Button variant="primary" disabled={!picked.size} onClick={() => onPick([...picked.values()])}>
            {picked.size > 1 ? m.interview_pick_continue_many({ count: picked.size }) : m.interview_pick_continue()}
          </Button>
        </>
      )}
    >
      <div className="sp">
        <SearchInput
          value={filters.q}
          onChange={(value) => update({ q: value })}
          placeholder={m.interview_pick_search()}
          aria-label={m.interview_pick_search()}
        />
        <div className="sp-filters">
          {/* Chiến dịch trước tin: chọn chiến dịch thì ô tin chỉ còn tin của chiến dịch đó. */}
          <Combobox
            aria-label={m.interview_pick_campaign()}
            placeholder={m.interview_pick_all_campaigns()}
            loading={campaigns.isPending}
            options={campaignOptions}
            value={filters.campaign}
            onChange={(value) => update({ campaign: value || '', job: '' })}
          />
          <EmployerJobSelect
            aria-label={m.interview_pick_job()}
            placeholder={m.interview_pick_all_jobs()}
            params={filters.campaign ? { campaign: filters.campaign } : undefined}
            value={filters.job}
            onChange={(value) => update({ job: value || '' })}
          />
          <Select
            aria-label={m.interview_pick_interview()}
            value={filters.interview}
            onChange={(value) => update({ interview: value })}
            options={[
              { value: '', label: m.interview_pick_interview_any() },
              { value: 'none', label: m.interview_pick_interview_none() },
              { value: 'scheduled', label: m.interview_pick_interview_scheduled() },
            ]}
          />
          {rankingEnabled && (
            <Select
              aria-label={m.interview_pick_min_score()}
              value={filters.minScore}
              onChange={(value) => update({ minScore: value })}
              options={[
                { value: '', label: m.interview_pick_min_score_any() },
                ...FIT_BANDS.filter((band) => band.from > 0).reverse().map((band) => ({
                  value: String(band.from),
                  label: m.interview_pick_min_score_from({ level: band.label(), score: band.from }),
                })),
              ]}
            />
          )}
          <Select
            aria-label={m.interview_pick_sort()}
            value={filters.ordering}
            onChange={(value) => update({ ordering: value })}
            options={[
              { value: '', label: m.interview_pick_sort_newest() },
              { value: 'oldest', label: m.interview_pick_sort_oldest() },
              { value: 'name', label: m.interview_pick_sort_name() },
              ...(rankingEnabled ? [{ value: 'ai_match', label: m.interview_pick_sort_ai() }] : []),
            ]}
          />
        </div>
        <div className="sp-bar">
          <FilterChips
            ariaLabel={m.interview_pick_status()}
            value={filters.status}
            onChange={(value) => update({ status: value })}
            items={statusItems}
          />
          {hasFilters && (
            <Button size="sm" variant="ghost" onClick={() => update({ ...EMPTY_FILTERS, q: filters.q })}>{m.interview_clear_filters()}</Button>
          )}
        </div>
        {/* Khung danh sách cao cố định (đang tải, trống hay vài dòng đều vậy) để hộp thoại
            không co dãn theo kết quả lọc — nút bấm đứng yên, khó bấm nhầm. */}
        <div className="sp-list" aria-busy={list.isFetching}>
          <div className="sp-list__head">
            <Checkbox
              checked={pageChecked}
              indeterminate={!pageChecked && pageSome}
              disabled={!eligible.length || (full && !pageSome)}
              onChange={togglePage}
            >
              {m.interview_pick_select_page()}
            </Checkbox>
            <span>{m.interview_pick_total({ count: formatNumber(list.data?.count || 0) })}</span>
          </div>
          {list.isLoading && <SkeletonText lines={5} className="sp-list__state" />}
          {!list.isLoading && rows.length === 0 && (
            <div className="sp-list__state"><EmptyState compact title={m.interview_pick_empty()} /></div>
          )}
          {rows.length > 0 && (
            <ul className="sp-list__rows">
              {rows.map((application) => {
                const checked = picked.has(application.public_id)
                return (
                  <PickRow
                    key={application.public_id}
                    application={application}
                    checked={checked}
                    disabled={Boolean(unavailable(application)) || (full && !checked)}
                    onToggle={() => toggle(application)}
                  />
                )
              })}
            </ul>
          )}
        </div>
        <div className="sp-pages">
          <Pagination simple size="sm" page={page} pageSize={PAGE_SIZE} total={list.data?.count || 0} onChange={setPage} />
        </div>
      </div>
    </Dialog>
  )
}
