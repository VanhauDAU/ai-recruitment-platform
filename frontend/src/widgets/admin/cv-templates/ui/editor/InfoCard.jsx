import { useQuery } from '@tanstack/react-query'
import { useEffect, useEffectEvent, useRef } from 'react'
import { FormProvider } from 'react-hook-form'
import { adminCvKeys, adminCvCategories } from '@/entities/cv/cv-template'
import { m } from '@/shared/config/i18n'
import { useAppForm } from '@/shared/lib/forms'
import { Checkbox, Combobox, FormField, Input, Textarea } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import { templateNameRules } from '../../model/templates'

const CATEGORY_GROUPS = { style: m.admin_cv_category_style, feature: m.admin_cv_category_feature, audience: m.admin_cv_category_audience }
const FIELDS = ['display_name_vi', 'display_name_en', 'category_public_ids', 'description_vi', 'description_en', 'slug', 'is_premium']
const AUTOSAVE_DELAY_MS = 800

const pickFields = (template) => Object.fromEntries(FIELDS.map((key) => [key, template[key] ?? (key === 'category_public_ids' ? [] : key === 'is_premium' ? false : '')]))

// Tên, danh mục (và phần phụ: mô tả, đường dẫn, nổi bật). Tự lưu khi ngừng gõ.
export default function InfoCard({ template, onSave }) {
  const form = useAppForm({ defaultValues: pickFields(template) })
  const timer = useRef(null)
  const categories = useQuery({ queryKey: adminCvKeys.library('categories'), queryFn: () => adminCvCategories.list() })
  const options = (categories.data || []).map((category) => ({
    value: category.public_id,
    label: category.name,
    description: CATEGORY_GROUPS[category.category_type]?.(),
  }))

  const commit = useEffectEvent(async () => {
    if (!(await form.trigger())) return
    const values = form.getValues()
    const current = pickFields(template)
    const changed = Object.fromEntries(FIELDS.filter((key) => JSON.stringify(values[key]) !== JSON.stringify(current[key])).map((key) => [key, values[key]]))
    if (changed.slug === '') delete changed.slug
    if (changed.display_name_vi) changed.name = changed.display_name_vi.trim()
    if (Object.keys(changed).length) onSave(changed)
  })
  useEffect(() => {
    const subscription = form.watch((_, { type }) => {
      if (type !== 'change') return
      clearTimeout(timer.current)
      timer.current = setTimeout(() => commit(), AUTOSAVE_DELAY_MS)
    })
    return () => {
      subscription.unsubscribe()
      clearTimeout(timer.current)
    }
  }, [form])

  return (
    <Panel title={m.admin_cv_info()} description={m.admin_cv_info_hint()}>
      <FormProvider {...form}>
        <form noValidate className="grid gap-4" onSubmit={(event) => event.preventDefault()}>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField name="display_name_vi" label={m.admin_cv_name_vi()} rules={templateNameRules(m.admin_cv_name_vi_required())}><Input /></FormField>
            <FormField name="display_name_en" label={m.admin_cv_name_en()} rules={templateNameRules(m.admin_cv_name_en_required())}><Input /></FormField>
          </div>
          <FormField name="category_public_ids" label={m.admin_cv_categories()}>
            <Combobox multiple options={options} loading={categories.isLoading} placeholder={m.admin_cv_categories_placeholder()} />
          </FormField>
          <details className="text-sm">
            <summary className="cursor-pointer text-fg-muted hover:text-fg">{m.admin_cv_info_more()}</summary>
            <div className="mt-3 grid gap-4">
              <FormField name="description_vi" label={m.admin_cv_description_vi()}><Textarea rows={2} /></FormField>
              <FormField name="description_en" label={m.admin_cv_description_en()}><Textarea rows={2} /></FormField>
              <FormField name="slug" label={m.admin_cv_slug()}><Input prefix={<span className="text-fg-subtle">/mau-cv/chi-tiet/</span>} /></FormField>
              <FormField name="is_premium" valueProp="checked"><Checkbox>{m.admin_cv_premium()}</Checkbox></FormField>
            </div>
          </details>
        </form>
      </FormProvider>
    </Panel>
  )
}
