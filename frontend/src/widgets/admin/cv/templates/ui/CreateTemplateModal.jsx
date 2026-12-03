import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useId } from 'react'
import { FormProvider } from 'react-hook-form'
import { useNavigate } from 'react-router'
import { DEFAULT_LAYOUT_KEY } from '@/entities/cv/cv'
import { adminCvKeys, adminCvTemplates } from '@/entities/cv/cv-template'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { adminPath } from '@/shared/config/portals'
import { applyServerErrors, useAppForm } from '@/shared/lib/forms'
import { toast } from '@/shared/lib/toast'
import { Button, Dialog, FormField, Input } from '@/shared/ui/core'
import { templateNameRules } from '../model/templates'
import LayoutPicker from './LayoutPicker'

const DEFAULTS = { display_name_vi: '', display_name_en: '', renderer_key: DEFAULT_LAYOUT_KEY }

// Tạo mẫu chỉ cần tên hai ngôn ngữ và bố cục; backend dựng sẵn các mục và bảng
// màu nên mẫu xem trước được ngay ở trang chỉnh sửa.
export default function CreateTemplateModal({ open, onClose }) {
  const formId = useId()
  const form = useAppForm({ defaultValues: DEFAULTS })
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const create = useMutation({
    mutationFn: (values) => adminCvTemplates.create({ ...values, name: values.display_name_vi.trim() }),
    onSuccess: (template) => {
      queryClient.invalidateQueries({ queryKey: adminCvKeys.templates })
      queryClient.setQueryData(adminCvKeys.template(template.public_id), template)
      navigate(adminPath(`/cv/mau-cv/${template.public_id}`))
    },
    onError: (error) => {
      if (!applyServerErrors(form, error).length) toast.error(getApiErrorMessage(error, m.admin_cv_create_failed()))
    },
  })
  const close = () => {
    form.reset(DEFAULTS)
    onClose()
  }
  return (
    <Dialog
      open={open}
      onClose={close}
      size="lg"
      title={m.admin_cv_create_template()}
      description={m.admin_cv_create_hint()}
      dismissible={!create.isPending}
      footer={(
        <>
          <Button onClick={close} disabled={create.isPending}>{m.common_action_cancel()}</Button>
          <Button type="submit" form={formId} variant="primary" loading={create.isPending}>{m.admin_cv_create_submit()}</Button>
        </>
      )}
    >
      <FormProvider {...form}>
        <form id={formId} noValidate className="grid gap-4" onSubmit={form.handleSubmit((values) => create.mutate(values))}>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField name="display_name_vi" label={m.admin_cv_name_vi()} rules={templateNameRules(m.admin_cv_name_vi_required())}>
              <Input autoFocus placeholder={m.admin_cv_name_vi_placeholder()} />
            </FormField>
            <FormField name="display_name_en" label={m.admin_cv_name_en()} rules={templateNameRules(m.admin_cv_name_en_required())}>
              <Input placeholder={m.admin_cv_name_en_placeholder()} />
            </FormField>
          </div>
          <FormField name="renderer_key" label={m.admin_cv_layout()} group>
            <LayoutPicker />
          </FormField>
        </form>
      </FormProvider>
    </Dialog>
  )
}
