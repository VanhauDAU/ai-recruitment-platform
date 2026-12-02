import { Alert, TextLink } from '@/shared/ui/core'

const SEVERITY = ['danger', 'warning', 'info', 'success']

function Details({ item }) {
  return (
    <>
      {item.description && <p className="m-0">{item.description}</p>}
      {item.links?.length > 0 && (
        <ul className="m-0 mt-1 list-disc space-y-0.5 pl-4">
          {item.links.map((link) => (
            <li key={link.key}>
              {link.text}
              {link.to && <> <TextLink to={link.to} className="font-semibold">{link.label}</TextLink></>}
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

/**
 * Vùng thông báo duy nhất ở đầu form: gộp lỗi lưu, tin bị giữ, danh mục chưa tải được và
 * hạn mức đăng tin thành MỘT Alert. Mục nặng nhất làm tiêu đề, các mục khác thành danh sách.
 * `items`: `[{ key, tone, title, description?, links?, action? }]`.
 */
export default function FormNotices({ items = [] }) {
  const visible = items.filter(Boolean)
  if (!visible.length) return null
  const ordered = [...visible].sort((left, right) => SEVERITY.indexOf(left.tone) - SEVERITY.indexOf(right.tone))
  const [main, ...rest] = ordered
  return (
    <Alert tone={main.tone} title={main.title} action={main.action}>
      {(main.description || main.links?.length || rest.length > 0) && (
        <>
          <Details item={main} />
          {rest.length > 0 && (
            <ul className="m-0 mt-2 list-none space-y-2 border-t border-line p-0 pt-2">
              {rest.map((item) => (
                <li key={item.key}>
                  <p className="m-0 font-semibold text-fg">{item.title}</p>
                  <Details item={item} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Alert>
  )
}
