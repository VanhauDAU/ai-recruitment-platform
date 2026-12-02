import { CameraIcon, CircleCheckIcon, DownloadIcon, MailIcon, MapPinIcon, PhoneIcon } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { FormProvider } from 'react-hook-form'
import { Link } from 'react-router'
import { COMPANY_VALUE_LABELS, employerProfileKeys, getEmployerProfile } from '@/entities/account/employer-profile'
import { useSession } from '@/entities/account/session'
import { AvatarEditorModal, updateProfile } from '@/features/common/account/edit-profile'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { getIntlLocale, m } from '@/shared/config/i18n'
import { EMPLOYER_COMPANY_SETTINGS_URL, EMPLOYER_PHONE_VERIFY_URL } from '@/shared/config/portals'
import { useUnsavedChanges } from '@/shared/hooks/use-unsaved-changes'
import { triggerBlobDownload } from '@/shared/lib/download-blob'
import { applyServerErrors, useAppForm } from '@/shared/lib/forms'
import { isVietnameseMobile } from '@/shared/lib/phone'
import { message } from '@/shared/lib/toast'
import { Avatar, Badge, Button, Field, FormField, Input, QueryState, Select, SkeletonText, TextLink } from '@/shared/ui/core'
import { Panel, StickyActions } from '@/shared/ui/layout'

const GENDER_OPTIONS = Object.entries(COMPANY_VALUE_LABELS.gender).map(([value, label]) => ({ value, label }))
const formatDate = (value) => (value ? new Date(value).toLocaleDateString(getIntlLocale()) : '')

function Verified() {
  return <Badge tone="success" icon={<CircleCheckIcon aria-hidden />}>{m.employer_account_info_verified()}</Badge>
}

/** Ai đang dùng tài khoản: ảnh, tên, vai trò, liên hệ và công ty. */
function ProfileSummary({ user, profile, onChangeAvatar, onExport }) {
  const company = profile?.company
  const phone = profile?.verified_phone || user?.phone
  const name = user?.full_name || m.employer_workspace_employer_fallback_name()
  return (
    <Panel>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <div className="relative w-fit shrink-0">
          <Avatar src={user?.avatar_url || undefined} name={user?.full_name || user?.email} size={80} />
          <button
            type="button"
            aria-label={m.employer_account_info_change_avatar()}
            onClick={onChangeAvatar}
            className="absolute -bottom-1 -right-1 flex size-8 cursor-pointer items-center justify-center rounded-full border border-line bg-surface text-fg-muted shadow-overlay hover:text-brand-strong"
          >
            <CameraIcon aria-hidden />
          </button>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold text-fg">{name}</h2>
            {profile?.company_role && <Badge tone="brand">{COMPANY_VALUE_LABELS.company_role[profile.company_role]}</Badge>}
          </div>
          {profile?.position_title && <p className="text-sm text-fg-subtle">{profile.position_title}</p>}
          <ul className="mt-2 flex flex-col gap-1.5 text-sm text-fg-muted">
            {user?.email && <li className="flex flex-wrap items-center gap-2"><MailIcon aria-hidden /><span className="break-all">{user.email}</span>{user.email_verified && <Verified />}</li>}
            {phone && <li className="flex flex-wrap items-center gap-2"><PhoneIcon aria-hidden /><span>{phone}</span>{profile?.phone_verified_at && <Verified />}</li>}
            {profile?.work_location?.name && <li className="flex items-center gap-2"><MapPinIcon aria-hidden /><span>{profile.work_location.name}</span></li>}
          </ul>
        </div>
        <Button icon={<DownloadIcon aria-hidden />} onClick={onExport} className="self-start">{m.employer_account_info_export()}</Button>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4 text-sm">
        <Link to={EMPLOYER_COMPANY_SETTINGS_URL} className="flex min-w-0 items-center gap-2 font-semibold text-fg hover:text-brand-strong">
          {company && <Avatar variant="logo" src={company.logo_url || undefined} name={company.trade_name || company.company_name} size="lg" />}
          <span className="truncate">{company ? company.trade_name || company.company_name : m.employer_account_info_no_company()}</span>
        </Link>
        {profile?.created_at && <span className="text-fg-subtle">{m.employer_account_info_joined({ date: formatDate(profile.created_at) })}</span>}
      </div>
    </Panel>
  )
}

/** Thông tin cá nhân của tài khoản NTD: tóm tắt hồ sơ, sửa họ tên/số điện thoại, xuất dữ liệu. */
export default function EmployerAccountInformation() {
  const { user, setCurrentUser } = useSession()
  const profileQuery = useQuery({ queryKey: employerProfileKeys.profile, queryFn: getEmployerProfile })
  const [avatarOpen, setAvatarOpen] = useState(false)
  const [phoneEditing, setPhoneEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const form = useAppForm({ defaultValues: { full_name: user?.full_name || '', phone: user?.phone || '' } })
  const dirty = form.formState.isDirty
  useUnsavedChanges(dirty)

  useEffect(() => {
    form.reset({ full_name: user?.full_name || '', phone: user?.phone || '' })
  }, [form, user?.full_name, user?.phone])

  async function save(values) {
    setSaving(true)
    try {
      const updated = await updateProfile({ full_name: values.full_name.trim(), phone: (values.phone || '').trim() })
      setCurrentUser(updated)
      form.reset({ full_name: updated.full_name, phone: updated.phone || '' })
      setPhoneEditing(false)
      message.success(m.employer_account_info_saved())
    } catch (error) {
      if (!applyServerErrors(form, error, { fields: ['full_name', 'phone'] }).length) {
        message.error(getApiErrorMessage(error, m.employer_account_info_save_failed()))
      }
    } finally {
      setSaving(false)
    }
  }

  function cancel() {
    form.reset()
    setPhoneEditing(false)
  }

  function exportData() {
    const data = {
      full_name: user?.full_name || '',
      email: user?.email || '',
      phone: user?.phone || '',
      gender: profileQuery.data?.gender || '',
      exported_at: new Date().toISOString(),
    }
    triggerBlobDownload(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), 'thong-tin-tai-khoan.json')
  }

  return (
    <>
      <QueryState query={profileQuery} skeleton={<Panel><SkeletonText lines={4} /></Panel>} isEmpty={() => false}>
        {(profile) => <ProfileSummary user={user} profile={profile} onChangeAvatar={() => setAvatarOpen(true)} onExport={exportData} />}
      </QueryState>
      <AvatarEditorModal open={avatarOpen} onClose={() => setAvatarOpen(false)} />

      <FormProvider {...form}>
        <form noValidate onSubmit={form.handleSubmit(save)}>
          <Panel title={m.employer_account_info_personal()}>
            <div className="grid gap-4 md:grid-cols-2">
              <FormField
                name="full_name"
                label={m.employer_account_info_full_name()}
                rules={{
                  required: m.employer_account_info_full_name_required(),
                  validate: (value) => value.trim().length > 0 || m.employer_account_info_full_name_required(),
                  minLength: { value: 2, message: m.employer_account_info_full_name_min() },
                  maxLength: { value: 255, message: m.employer_account_info_full_name_max() },
                }}
              >
                <Input placeholder={m.employer_account_info_full_name_placeholder()} />
              </FormField>
              <Field label={m.employer_account_info_gender()}>
                <Select disabled value={profileQuery.data?.gender || null} placeholder={m.employer_account_docs_not_updated()} options={GENDER_OPTIONS} />
              </Field>
              <Field label={m.account_auth_email()}>
                <Input value={user?.email || ''} disabled />
              </Field>
              <FormField
                name="phone"
                label={m.employer_account_info_phone()}
                description={(
                  <span className="flex flex-wrap gap-3">
                    <Button variant="link" size="sm" onClick={() => setPhoneEditing((value) => !value)}>
                      {phoneEditing ? m.employer_account_info_lock() : m.employer_account_info_update()}
                    </Button>
                    <TextLink to={EMPLOYER_PHONE_VERIFY_URL} className="text-sm">{m.employer_account_info_verify()}</TextLink>
                  </span>
                )}
                rules={{ validate: (value) => !value || isVietnameseMobile(value) || m.employer_account_info_phone_invalid() }}
              >
                <Input disabled={!phoneEditing} inputMode="tel" placeholder={m.employer_account_info_phone_placeholder()} />
              </FormField>
            </div>
          </Panel>
          <StickyActions status={dirty ? m.employer_account_info_unsaved() : undefined}>
            <Button onClick={cancel} disabled={!dirty || saving}>{m.employer_account_docs_cancel()}</Button>
            <Button type="submit" variant="primary" loading={saving} disabled={!dirty}>{m.employer_account_info_save()}</Button>
          </StickyActions>
        </form>
      </FormProvider>
    </>
  )
}
