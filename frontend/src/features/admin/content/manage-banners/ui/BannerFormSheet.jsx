import { useMutation } from '@tanstack/react-query'
import { useEffect, useId, useState } from 'react'
import { FormProvider, useWatch } from 'react-hook-form'
import {
  BANNER_KIND_LABELS,
  BANNER_KINDS,
  EMPLOYER_DASHBOARD_PLACEMENT,
  HOME_HERO_PLACEMENT,
  createAdminBanner,
  updateAdminBanner,
} from '@/entities/content/banner'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { applyServerErrors, useAppForm } from '@/shared/lib/forms'
import { toast } from '@/shared/lib/toast'
import { Button, Field, FormField, Input, Segmented, Sheet, Switch, Textarea } from '@/shared/ui/core'
import { bannerFormValues, bannerPayload, emptyBannerValues, previewBanner } from '../model/banner-form'
import BannerImageField from './BannerImageField'
import CompanySelect from './CompanySelect'
import DateTimeField from './DateTimeField'
import ThemePicker from './ThemePicker'

const KIND_HELP = {
  image: () => m.admin_banner_kind_help_image(),
  promo: () => m.admin_banner_kind_help_promo(),
  company: () => m.admin_banner_kind_help_company(),
  ai: () => m.admin_banner_kind_help_ai(),
}

const initialValues = (banner) => (banner.id ? bannerFormValues(banner) : emptyBannerValues(banner.placement))

function Preview({ renderPreview }) {
  const values = useWatch()
  return (
    <div className="flex flex-col gap-2 rounded-lg bg-subtle p-3">
      <p className="text-xs font-semibold text-fg-subtle">{m.admin_banner_preview()}</p>
      {/* Chỉ xem trước bố cục máy tính: breakpoint theo viewport nên khung thu nhỏ không mô phỏng được điện thoại. */}
      <div className="pointer-events-none aspect-[8/3]">{renderPreview(previewBanner(values))}</div>
    </div>
  )
}

/**
 * Sheet tạo/sửa banner. `banner` là bản ghi đang sửa, `{ placement }` khi tạo mới, `null` khi đóng.
 * `renderPreview(banner)` do page truyền vào để xem trước bằng đúng slide của trang chủ.
 */
export default function BannerFormSheet({ banner, onClose, onSaved, renderPreview }) {
  const formId = useId()
  // Giữ banner vừa mở để nội dung không trống trong lúc sheet trượt ra khi đóng.
  const [shown, setShown] = useState(banner)
  if (banner && banner !== shown) setShown(banner)
  const editing = Boolean(shown?.id)
  const form = useAppForm({ defaultValues: shown ? initialValues(shown) : {} })
  useEffect(() => {
    if (banner) form.reset(initialValues(banner))
  }, [banner, form])
  const [placement, kind] = useWatch({ control: form.control, name: ['placement', 'kind'] })
  const isHero = placement === HOME_HERO_PLACEMENT
  // Bảng tin NTD chỉ nhận banner ảnh + link (backend chặn loại khác).
  const isEmployer = placement === EMPLOYER_DASHBOARD_PLACEMENT

  const save = useMutation({
    mutationFn: (values) => (editing ? updateAdminBanner(shown.id, bannerPayload(values)) : createAdminBanner(bannerPayload(values))),
    onSuccess: () => {
      toast.success(editing ? m.admin_banner_saved() : m.admin_banner_created())
      onSaved()
    },
    onError: (error) => {
      applyServerErrors(form, error, { aliases: { image_url: 'image_path' } })
      toast.error(getApiErrorMessage(error, m.admin_banner_save_failed()))
    },
  })

  const titleLabel = kind === 'image' ? m.admin_banner_name() : kind === 'company' ? m.admin_banner_title_override() : m.admin_banner_title()
  // Chỉ carousel trang chủ và Bảng tin NTD có khung cắt; vị trí khác giữ tỉ lệ ảnh gốc.
  const imageHint = isEmployer
    ? m.admin_banner_image_hint_employer()
    : !isHero ? m.admin_banner_image_hint_free()
      : kind === 'image' ? m.admin_banner_image_hint_hero() : m.admin_banner_image_hint_promo()

  return (
    <Sheet
      open={Boolean(banner)}
      onClose={onClose}
      dismissible={!save.isPending}
      size="md"
      title={editing ? m.admin_banner_edit_title() : m.admin_banner_create_title()}
      footer={(
        <>
          <Button disabled={save.isPending} onClick={onClose}>{m.common_action_cancel()}</Button>
          <Button type="submit" form={formId} variant="primary" loading={save.isPending}>
            {editing ? m.admin_banner_save() : m.admin_banner_create()}
          </Button>
        </>
      )}
    >
      <FormProvider {...form}>
        <form id={formId} noValidate className="flex flex-col gap-4" onSubmit={form.handleSubmit((values) => save.mutate(values))}>
          {isHero && renderPreview && <Preview renderPreview={renderPreview} />}
          {isHero && (
            <FormField name="kind" label={m.admin_banner_kind()} description={KIND_HELP[kind || 'image']()} group>
              <Segmented block options={BANNER_KINDS.map((value) => ({ value, label: BANNER_KIND_LABELS[value]() }))} />
            </FormField>
          )}

          {isHero && (kind === 'company' || kind === 'image') && (
            <FormField
              name="company"
              label={kind === 'company' ? m.admin_banner_company() : m.admin_banner_company_optional()}
              description={kind === 'image' ? m.admin_banner_company_link_help() : undefined}
            >
              <CompanySelect initialCompany={shown?.company} onCompany={(company) => form.setValue('company_preview', company)} />
            </FormField>
          )}

          <FormField name="title" label={titleLabel} description={kind === 'image' ? m.admin_banner_name_help() : m.admin_banner_title_help()}>
            <Input maxLength={200} />
          </FormField>

          {(kind === 'image' || kind === 'promo' || !isHero) && (
            <FormField name="image_path" label={m.admin_banner_image()} group>
              <BannerImageField hint={imageHint} />
            </FormField>
          )}

          {kind !== 'image' && (
            <>
              <FormField name="eyebrow" label={m.admin_banner_eyebrow()}>
                <Input maxLength={100} placeholder={m.admin_banner_eyebrow_placeholder()} />
              </FormField>
              <FormField name="subtitle" label={m.admin_banner_subtitle()}>
                <Textarea rows={2} maxLength={300} showCount />
              </FormField>
              <FormField name="theme" label={m.admin_banner_theme()} group>
                <ThemePicker />
              </FormField>
            </>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            {kind !== 'image' && (
              <FormField name="cta_label" label={kind === 'company' ? m.admin_banner_cta_label_company() : m.admin_banner_cta_label()}>
                <Input maxLength={100} />
              </FormField>
            )}
            <FormField
              name="cta_url"
              label={kind === 'image' ? m.admin_banner_link() : m.admin_banner_cta_url()}
              description={isEmployer ? m.admin_banner_url_help_employer() : m.admin_banner_url_help()}
              className={kind === 'image' ? 'sm:col-span-2' : undefined}
            >
              <Input maxLength={300} placeholder={isEmployer ? 'https://procv.site/…' : '/viec-lam?search=IT'} />
            </FormField>
            {!isHero && !isEmployer && (
              <>
                <FormField name="cta_secondary_label" label={m.admin_banner_cta_secondary_label()}>
                  <Input maxLength={100} />
                </FormField>
                <FormField name="cta_secondary_url" label={m.admin_banner_cta_secondary_url()}>
                  <Input maxLength={300} />
                </FormField>
              </>
            )}
          </div>

          <Field label={m.admin_banner_schedule()} description={m.admin_banner_schedule_help()} group>
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField name="starts_at" label={m.admin_banner_schedule_start()}>
                <DateTimeField timeLabel={m.admin_banner_schedule_start_time()} />
              </FormField>
              <FormField
                name="ends_at"
                label={m.admin_banner_schedule_end()}
                rules={{ validate: (value, values) => !value || !values.starts_at || value > values.starts_at || m.admin_banner_schedule_order() }}
              >
                <DateTimeField defaultTime="23:59" timeLabel={m.admin_banner_schedule_end_time()} />
              </FormField>
            </div>
          </Field>
          <FormField name="is_active" label={m.admin_banner_active()} valueProp="checked" inline>
            <Switch />
          </FormField>
        </form>
      </FormProvider>
    </Sheet>
  )
}
