import { Link2Icon } from 'lucide-react'
import { DescriptionList, TextLink } from '@/shared/ui/core'
import RichContent from '@/shared/ui/rich-text/RichContent'
import { displayProfileValue, isProfileValueEmpty, isScalarProfileField } from '../model/profile-value'

const LINK_FIELDS = new Set(['website_url', 'portfolio_url', 'github_url', 'linkedin_url'])

function FieldValue({ field, value }) {
  if (isProfileValueEmpty(value)) return <span className="text-fg-faint">{displayProfileValue(field, value)}</span>
  if (LINK_FIELDS.has(field)) {
    return (
      <TextLink href={String(value)} target="_blank" rel="noreferrer noopener" className="inline-flex max-w-full items-baseline gap-1.5 [overflow-wrap:anywhere]">
        <Link2Icon aria-hidden className="size-3.5 shrink-0 self-center" />
        {String(value)}
      </TextLink>
    )
  }
  return displayProfileValue(field, value)
}

/** Nhãn trên, giá trị dưới; số cột theo bề ngang khối thay vì bảng cố định. */
export function ProfileFieldGrid({ data, labels }) {
  const entries = Object.entries(labels).filter(([key]) => isScalarProfileField(data?.[key]))
  if (!entries.length) return <p className="m-0 text-sm text-fg-faint">Chưa có dữ liệu</p>
  return (
    <DescriptionList
      className="grid-cols-[repeat(auto-fill,minmax(200px,1fr))]"
      items={entries.map(([key, label]) => ({ key, label, value: <FieldValue field={key} value={data[key]} /> }))}
    />
  )
}

/** Một nhóm trường trong khối; tiêu đề là heading để khối đọc như dàn ý. */
export function ProfileFieldSection({ title, extra, children }) {
  return (
    <section className="grid gap-2.5 border-t border-line pt-4 first:border-t-0 first:pt-0">
      <div className="flex items-center justify-between gap-2">
        <h3 className="m-0 text-xs font-bold uppercase tracking-wide text-fg-muted">{title}</h3>
        {extra}
      </div>
      {children}
    </section>
  )
}

/** Đoạn văn thuần (giới thiệu, mục tiêu nghề nghiệp): giữ xuống dòng của người viết. */
export function ProfileTextBlock({ label, text }) {
  return (
    <ProfileFieldSection title={label}>
      {isProfileValueEmpty(text)
        ? <p className="m-0 text-sm text-fg-faint">{displayProfileValue('', text)}</p>
        : <p className="m-0 max-h-[340px] overflow-auto whitespace-pre-line text-sm leading-relaxed text-fg [overflow-wrap:anywhere]">{text}</p>}
    </ProfileFieldSection>
  )
}

export function ProfileRichTextBlock({ label, html }) {
  return (
    <ProfileFieldSection title={label}>
      {isProfileValueEmpty(html)
        ? <p className="m-0 text-sm text-fg-faint">Chưa cập nhật</p>
        : <RichContent html={html} className="max-h-[340px] overflow-auto rounded-lg border border-line bg-subtle px-3.5 py-3 [overflow-wrap:anywhere]" />}
    </ProfileFieldSection>
  )
}
