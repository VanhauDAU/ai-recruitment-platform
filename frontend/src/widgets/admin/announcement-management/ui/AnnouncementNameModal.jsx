import { useEffect } from 'react'
import { FormProvider } from 'react-hook-form'
import { m } from '@/shared/config/i18n'
import { useAppForm } from '@/shared/lib/forms'
import { Button, Dialog, FormField, Input } from '@/shared/ui/core'

const FORM_ID = 'announcement-name-form'

/** Đổi tên vận hành hoặc nhân bản thông báo (cả hai chỉ cần một tên mới). */
export default function AnnouncementNameModal({ initialValue = '', mode, onClose, onSubmit, open, pending }) {
  const form = useAppForm({ defaultValues: { internal_name: initialValue } })
  const { reset } = form

  useEffect(() => {
    if (open) reset({ internal_name: initialValue })
  }, [initialValue, open, reset])

  return (
    <Dialog
      open={open}
      onClose={onClose}
      dismissible={!pending}
      title={mode === 'rename' ? 'Đổi tên vận hành' : 'Nhân bản thông báo'}
      footer={(
        <>
          <Button disabled={pending} onClick={onClose}>{m.ui_cancel()}</Button>
          <Button type="submit" form={FORM_ID} variant="primary" loading={pending}>
            {mode === 'rename' ? 'Lưu tên' : 'Tạo bản sao'}
          </Button>
        </>
      )}
    >
      <FormProvider {...form}>
        <form id={FORM_ID} noValidate onSubmit={form.handleSubmit(onSubmit)}>
          <FormField
            name="internal_name"
            label="Tên vận hành"
            rules={{
              validate: (value) => Boolean(value?.trim()) || 'Nhập tên vận hành.',
              maxLength: { value: 200, message: 'Tên tối đa 200 ký tự.' },
            }}
            required
          >
            <Input autoFocus maxLength={200} />
          </FormField>
        </form>
      </FormProvider>
    </Dialog>
  )
}
