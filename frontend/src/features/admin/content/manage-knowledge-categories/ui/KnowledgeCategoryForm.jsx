import { useMutation } from '@tanstack/react-query'
import { useEffect } from 'react'
import { FormProvider } from 'react-hook-form'
import {
  KNOWLEDGE_AUDIENCES,
  createAdminKnowledgeCategory,
  knowledgeAudienceLabel,
  knowledgeErrorMessage,
  updateAdminKnowledgeCategory,
} from '@/entities/content/knowledgebase'
import { m } from '@/shared/config/i18n'
import { applyServerErrors, useAppForm } from '@/shared/lib/forms'
import { toast } from '@/shared/lib/toast'
import { Button, FormField, Input, NumberField, Select, Textarea } from '@/shared/ui/core'

const DEFAULTS = { name: '', slug: '', description: '', audience: 'candidate', review_interval_days: 180, seo_title: '', seo_description: '' }
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const valuesOf = (category) => Object.fromEntries(Object.entries(DEFAULTS).map(([key, value]) => [key, category?.[key] ?? value]))

function categoryPayload(values) {
  return {
    name: values.name.trim(),
    slug: values.slug.trim(),
    description: values.description?.trim() || '',
    audience: values.audience,
    review_interval_days: values.review_interval_days,
    seo_title: values.seo_title?.trim() || '',
    seo_description: values.seo_description?.trim() || '',
  }
}

export default function KnowledgeCategoryForm({ editing, onDone }) {
  const form = useAppForm({ defaultValues: DEFAULTS })
  useEffect(() => {
    form.reset(valuesOf(editing))
  }, [editing, form])

  const saveMutation = useMutation({
    mutationFn: (values) => editing
      ? updateAdminKnowledgeCategory(editing.public_id, { ...categoryPayload(values), revision_token: editing.revision_token })
      : createAdminKnowledgeCategory(categoryPayload(values)),
    onSuccess: () => {
      toast.success(editing ? 'Đã cập nhật chuyên mục.' : 'Đã tạo chuyên mục.')
      form.reset(DEFAULTS)
      onDone()
    },
    onError: (error) => {
      if (!applyServerErrors(form, error, { fields: Object.keys(DEFAULTS) }).length) toast.error(knowledgeErrorMessage(error))
    },
  })

  return (
    <FormProvider {...form}>
      <form noValidate className="grid gap-4" onSubmit={form.handleSubmit((values) => saveMutation.mutate(values))}>
        <div className="flex items-center justify-between gap-2">
          <h3 className="m-0 text-sm font-semibold">{editing ? `Sửa “${editing.name}”` : 'Tạo chuyên mục mới'}</h3>
          {editing && <Button size="sm" variant="link" onClick={onDone}>Hủy chỉnh sửa</Button>}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField name="name" label="Tên chuyên mục" rules={{ required: 'Nhập tên chuyên mục.' }}>
            <Input maxLength={120} placeholder="Ví dụ: Tài khoản và đăng nhập" />
          </FormField>
          <FormField name="slug" label="Slug" rules={{ required: 'Nhập slug.', pattern: { value: SLUG, message: 'Slug chỉ gồm chữ thường, số và dấu gạch ngang.' } }}>
            <Input maxLength={160} placeholder="tai-khoan-va-dang-nhap" />
          </FormField>
        </div>
        <FormField name="description" label="Mô tả ngắn">
          <Textarea rows={2} maxLength={300} showCount />
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField name="audience" label={m.admin_knowledge_category_audience_label()}>
            <Select options={KNOWLEDGE_AUDIENCES.map(({ value }) => ({ value, label: knowledgeAudienceLabel(value) }))} />
          </FormField>
          <FormField name="review_interval_days" label="Rà soát lại sau (ngày)" rules={{ required: 'Nhập số ngày rà soát.' }}>
            <NumberField min={30} max={365} format={{ maximumFractionDigits: 0 }} />
          </FormField>
        </div>
        <FormField name="seo_title" label="SEO title">
          <Input maxLength={200} />
        </FormField>
        <FormField name="seo_description" label="SEO description">
          <Textarea rows={2} maxLength={300} showCount />
        </FormField>
        <Button type="submit" variant="primary" className="justify-self-start" loading={saveMutation.isPending}>
          {editing ? 'Lưu thay đổi' : 'Tạo chuyên mục'}
        </Button>
      </form>
    </FormProvider>
  )
}
