import { useQuery } from '@tanstack/react-query'
import { ArrowLeftIcon } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { employerProfileKeys, getCompanyJoinRequests, resolveEmployerVerificationState } from '@/entities/account/employer-profile'
import { m } from '@/shared/config/i18n'
import { EMPLOYER_VERIFY_URL } from '@/shared/config/portals'
import { Alert, Button, Field, LinkButton, RadioGroup, SkeletonText, Tabs } from '@/shared/ui/core'
import { nextVerificationStep, useCompanySettings } from '../model/use-company-settings'
import { useMyUpdateRequest } from '../model/use-my-update-request'
import CompanyForm from './CompanyForm'
import CompanyMembersPanel from './CompanyMembersPanel'
import CompanySearchPanel from './CompanySearchPanel'
import LinkedCompanyPanel from './LinkedCompanyPanel'
import PendingCompanyJoin from './PendingCompanyJoin'

const FLOWS = [
  { value: 'search', label: m.employer_company_flow_search_title(), description: m.employer_company_flow_search_description() },
  { value: 'create', label: m.employer_company_flow_create_title(), description: m.employer_company_flow_create_description() },
]

/** Chưa liên kết: tìm hồ sơ có sẵn để xin tham gia, hoặc tạo công ty mới. */
function CompanyLinkFlow({ catalogs, industries, onLinked }) {
  const [flow, setFlow] = useState('search')
  return (
    <div className="grid gap-5">
      <Field label={m.employer_company_flow_options_label()} group>
        <RadioGroup variant="card" options={FLOWS} value={flow} onChange={setFlow} />
      </Field>
      {flow === 'search'
        ? <CompanySearchPanel onLinked={onLinked} onCreateInstead={() => setFlow('create')} />
        : <CompanyForm catalogs={catalogs} industries={industries} onCompleted={onLinked} />}
    </div>
  )
}

/** Vừa liên kết công ty ngoài luồng xác thực: báo bước xác thực kế tiếp. */
function linkedNotice(profile) {
  const state = resolveEmployerVerificationState(profile)
  if (state.verificationApproved) return null
  const nextStep = nextVerificationStep(profile)
  return (
    <Alert
      tone="success"
      title={m.employer_company_linked_next_title()}
      action={(
        <div className="flex flex-wrap gap-2">
          <LinkButton size="sm" to={EMPLOYER_VERIFY_URL}>{m.employer_company_join_back_to_verify()}</LinkButton>
          {nextStep && <LinkButton size="sm" variant="primary" to={nextStep.to}>{m.employer_company_linked_next_cta({ step: nextStep.shortTitle })}</LinkButton>}
        </div>
      )}
    >
      {nextStep ? m.employer_company_linked_next_desc({ step: nextStep.label }) : m.employer_account_flow_all_submitted()}
    </Alert>
  )
}

/** Quản lý công ty làm việc trong hai tab (giữ ở `?tab=members`): thông tin công ty và thành viên. */
function ManagerTabs({ info, onRefresh }) {
  const [params, setParams] = useSearchParams()
  const requestsQuery = useQuery({ queryKey: employerProfileKeys.companyJoinRequests, queryFn: getCompanyJoinRequests })
  const pending = Array.isArray(requestsQuery.data) ? requestsQuery.data.length : 0
  return (
    <Tabs
      ariaLabel={m.employer_company_tab_info()}
      value={params.get('tab') === 'members' ? 'members' : 'info'}
      onChange={(tab) => setParams((next) => {
        if (tab === 'members') next.set('tab', 'members')
        else next.delete('tab')
        return next
      }, { replace: true })}
      panelClassName="pt-4"
      items={[
        { value: 'info', label: m.employer_company_tab_info(), content: info },
        { value: 'members', label: m.employer_company_tab_members(), count: pending || undefined, content: <CompanyMembersPanel onRefresh={onRefresh} /> },
      ]}
    />
  )
}

/**
 * Công ty đang liên kết: xem (quản lý có thêm tab Thành viên) hoặc sửa khi URL có `?update=true`
 * — link "bước công ty" của luồng xác thực dùng chính tham số này. Đang thẩm định thì luôn xem.
 */
function LinkedCompany({ profile, catalogs, industries, justLinked, onRefresh }) {
  const [params, setParams] = useSearchParams()
  const request = useMyUpdateRequest({ enabled: Boolean(profile.company), onChanged: onRefresh })
  const owner = profile.company_role === 'owner'
  const setEditing = (editing) => setParams((next) => {
    if (editing) next.set('update', 'true')
    else next.delete('update')
    return next
  })

  if (params.get('update') === 'true' && !request.inReview) {
    return (
      <div className="grid gap-4">
        {/* Tiêu đề trang (h1 của khung cài đặt) đã là "Cập nhật thông tin công ty": chỉ cần nút về chế độ xem. */}
        <Button variant="ghost" size="sm" icon={<ArrowLeftIcon aria-hidden />} className="w-fit" onClick={() => setEditing(false)}>
          {m.employer_company_form_back_to_info()}
        </Button>
        <CompanyForm
          company={profile.company}
          pendingRequest={request.editable}
          catalogs={catalogs}
          industries={industries}
          canManageMedia={owner}
          disabled={request.writeLocked}
          notice={request.query.isError && (
            <Alert
              tone="danger"
              title={m.employer_company_update_load_error()}
              action={<Button size="sm" loading={request.query.isFetching} onClick={() => request.query.refetch()}>{m.employer_company_retry()}</Button>}
            >
              {m.employer_company_update_load_error_hint()}
            </Alert>
          )}
          onCompleted={async () => {
            setEditing(false)
            await onRefresh()
          }}
          onCancel={() => setEditing(false)}
        />
      </div>
    )
  }

  const info = (
    <LinkedCompanyPanel
      profile={profile}
      request={request}
      notice={justLinked ? linkedNotice(profile) : null}
      onEdit={() => setEditing(true)}
    />
  )
  return owner ? <ManagerTabs info={info} onRefresh={onRefresh} /> : info
}

/**
 * Cài đặt công ty theo trạng thái liên kết: chưa liên kết (tìm/tạo), chờ duyệt tham gia, đã
 * liên kết (xem/sửa) và quản lý công ty (thêm tab Thành viên).
 */
export default function EmployerCompanySettings() {
  const settings = useCompanySettings()
  const { profile, catalogs, industries, joinRequestQuery, refresh } = settings

  if (settings.isPending) return <SkeletonText lines={10} />
  if (settings.isError) {
    return (
      <Alert
        tone="danger"
        title={m.employer_company_settings_load_error()}
        action={<Button size="sm" onClick={settings.retry}>{m.employer_company_retry()}</Button>}
      />
    )
  }
  if (settings.linked) {
    return <LinkedCompany profile={profile} catalogs={catalogs} industries={industries} justLinked={settings.justLinked} onRefresh={() => refresh()} />
  }
  if (joinRequestQuery.isPending) return <SkeletonText lines={4} />
  if (joinRequestQuery.data?.public_id) return <PendingCompanyJoin joinRequest={joinRequestQuery.data} onChanged={() => refresh()} />
  return <CompanyLinkFlow catalogs={catalogs} industries={industries} onLinked={() => refresh({ fromCompletion: true })} />
}
