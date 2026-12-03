import { sanitizeHtml } from '@/shared/lib/sanitize-html'

const isEmpty = (value) => value === null || value === undefined || value === '' || (Array.isArray(value) && !value.length)

function Value({ kind, value, side }) {
  if (isEmpty(value)) return <span className="italic text-fg-faint">Trống</span>
  if (kind === 'html') {
    return <div className="max-h-60 overflow-auto" dangerouslySetInnerHTML={{ __html: sanitizeHtml(value) }} />
  }
  if (kind === 'image' || kind === 'images') {
    const urls = kind === 'image' ? [value] : value
    return (
      <div className="flex flex-wrap gap-1.5">
        {urls.map((url, index) => (
          <img key={url} src={url} alt={`Ảnh ${side} ${index + 1}`} loading="lazy" className="h-16 w-24 rounded-md bg-subtle object-cover" />
        ))}
      </div>
    )
  }
  if (kind === 'list') return <ul className="m-0 list-disc pl-5">{value.map((item) => <li key={item}>{item}</li>)}</ul>
  return <p className="m-0">{value}</p>
}

function Side({ caption, after = false, children }) {
  return (
    <dd className={`m-0 min-w-0 rounded-lg border px-2.5 py-2 [overflow-wrap:anywhere] ${after ? 'border-success/40 bg-success-soft' : 'border-line bg-subtle'}`}>
      <span className="mb-1 block text-xs text-fg-muted">{caption}</span>
      {children}
    </dd>
  )
}

/** Từng trường đã đổi, trước và sau, đúng như đang/đã hiển thị trên trang công ty. */
export default function ContentChangeDiff({ fields }) {
  return (
    <dl className="m-0 grid gap-3 text-sm">
      {fields.map(({ field, label, kind, before, after }) => (
        <div key={field} className="grid gap-2 md:grid-cols-[140px_minmax(0,1fr)_minmax(0,1fr)] md:items-start">
          <dt className="font-semibold">{label}</dt>
          <Side caption="Trước"><Value kind={kind} value={before} side="trước" /></Side>
          <Side caption="Sau" after><Value kind={kind} value={after} side="sau" /></Side>
        </div>
      ))}
    </dl>
  )
}
