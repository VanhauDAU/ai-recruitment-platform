import { useState } from 'react'
import { FittedCvPreview, getSectionDisplayName } from '@/entities/cv/cv'
import { m } from '@/shared/config/i18n'
import { Button, Combobox, Field, Input, Select, Sheet, Textarea } from '@/shared/ui/core'
import { sampleDocument } from '../model/catalog'

const TEXT_FIELDS = {
  role: m.admin_cv_item_role,
  company: m.admin_cv_item_company,
  name: m.admin_cv_item_name,
  degree: m.admin_cv_item_degree,
  institution: m.admin_cv_item_institution,
  title: m.admin_cv_item_title,
  issuer: m.admin_cv_item_issuer,
  organization: m.admin_cv_item_organization,
  value: m.admin_cv_item_value,
  start_date: m.admin_cv_item_start,
  end_date: m.admin_cv_item_end,
}
const linesOf = (description) => (description?.content || []).map((block) => block.text).join('\n')
const toRichText = (text, format) => ({
  format: format || 'rich_text_v1',
  content: text.split('\n').filter((line) => line.trim()).map((line) => ({ type: 'bullet', text: line.trim() })),
})

function DetailValue({ item, onChange }) {
  const options = (item.options || []).map((option) => ({ value: option, label: option }))
  if (item.field_type === 'select') return <Select value={item.value || null} options={options} onChange={(value) => onChange({ value: value ?? '' })} />
  if (['multi_select', 'tags'].includes(item.field_type)) {
    return <Combobox multiple creatable={item.field_type === 'tags'} value={item.value || []} options={options} onChange={(value) => onChange({ value })} />
  }
  return (
    <Input
      value={item.value ?? ''}
      onChange={(event) => onChange({ value: item.field_type === 'number' && event.target.value !== '' ? Number(event.target.value) || item.value : event.target.value })}
    />
  )
}

function ItemEditor({ section, item, onChange }) {
  if (section.section_key === 'position_details') return <Field label={item.label}><DetailValue item={item} onChange={onChange} /></Field>
  if (section.section_key === 'summary') {
    return <Textarea aria-label={m.admin_cv_item_summary()} rows={3} value={item.value || ''} onChange={(event) => onChange({ value: event.target.value })} />
  }
  const fields = Object.keys(TEXT_FIELDS).filter((field) => field in item && (typeof item[field] === 'string' || item[field] === null))
  return (
    <div className="grid gap-2">
      <div className="grid gap-2 sm:grid-cols-2">
        {fields.map((field) => (
          <Field key={field} label={TEXT_FIELDS[field]()}>
            <Input size="sm" value={item[field] || ''} onChange={(event) => onChange({ [field]: field.endsWith('_date') ? event.target.value || null : event.target.value })} />
          </Field>
        ))}
      </div>
      {item.description && (
        <Textarea
          aria-label={m.admin_cv_item_description()}
          rows={3}
          placeholder={m.admin_cv_item_description_placeholder()}
          value={linesOf(item.description)}
          onChange={(event) => onChange({ description: toRichText(event.target.value, item.description.format) })}
        />
      )}
    </div>
  )
}

// Sửa nội dung gợi ý theo từng mục (không sửa JSON), xem trước cạnh bên. Bản đang
// dùng được sửa trực tiếp nên thay đổi đến ứng viên ngay khi lưu.
export default function SampleEditorDrawer({ sample, onClose, onSave, saving }) {
  const [draft, setDraft] = useState(sample)
  const content = draft.content_json
  const update = (sectionIndex, patch, itemIndex) => {
    const next = structuredClone(content)
    const section = next.sections[sectionIndex]
    if (itemIndex === undefined) Object.assign(section, patch)
    else Object.assign(section.items[itemIndex], patch)
    setDraft({ ...draft, content_json: next })
  }
  return (
    <Sheet
      open
      size="content"
      onClose={onClose}
      title={m.admin_cv_sample_edit_title({ title: draft.title })}
      actions={(
        <Button size="sm" variant="primary" loading={saving} onClick={() => onSave(draft)}>
          {draft.status === 'published' ? m.admin_cv_sample_save_live() : m.admin_cv_sample_save_draft()}
        </Button>
      )}
    >
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="grid min-w-0 content-start gap-4">
          <Field label={m.admin_cv_sample_name()}>
            <Input value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} />
          </Field>
          <Field label={m.admin_cv_item_headline()}>
            <Input
              value={content.personal_info?.headline || ''}
              onChange={(event) => setDraft({ ...draft, content_json: { ...content, personal_info: { ...content.personal_info, headline: event.target.value } } })}
            />
          </Field>
          {content.sections.map((section, sectionIndex) => (
            <section key={section.instance_id} className="grid gap-3 rounded-lg border border-line p-3">
              <Field label={getSectionDisplayName(section.section_key, content.locale)}>
                <Input size="sm" value={section.title} onChange={(event) => update(sectionIndex, { title: event.target.value })} />
              </Field>
              {section.items.map((item, itemIndex) => (
                <ItemEditor key={item.item_id} section={section} item={item} onChange={(patch) => update(sectionIndex, patch, itemIndex)} />
              ))}
            </section>
          ))}
        </div>
        <div className="hidden lg:block">
          <div className="sticky top-0 rounded-lg bg-subtle p-3">
            <FittedCvPreview document={sampleDocument(content)} rendererKey="single_column_v1" />
          </div>
        </div>
      </div>
    </Sheet>
  )
}
