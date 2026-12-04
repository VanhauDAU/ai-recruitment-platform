import { ArrowLeft, CircleHelp } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import Button, { IconButton, LinkButton } from '@/shared/ui/core/Button'
import Popover from '@/shared/ui/core/Popover'
import './layout.css'

/**
 * Đầu trang do chính page điền: `back` (đường dẫn) hoặc `onBack` (vd. `useSmartBack`) cho nút
 * quay lại, tiêu đề (h1), `help` (danh sách câu giải thích trang, mở bằng nút "?" cạnh tiêu đề),
 * `badge` cạnh tiêu đề, mô tả, `meta` (dòng phụ), `actions` (nút chính đặt cuối).
 */
export default function PageHeader({ title, description, back, onBack, backLabel = m.ui_back(), help, badge, meta, actions, className }) {
  return (
    <header className={cx('ds-page-header', className)}>
      {back && !onBack && (
        <LinkButton to={back} variant="ghost" size="sm" icon={<ArrowLeft aria-hidden />} className="ds-page-header__back">
          {backLabel}
        </LinkButton>
      )}
      {onBack && (
        <Button variant="ghost" size="sm" icon={<ArrowLeft aria-hidden />} className="ds-page-header__back" onClick={onBack}>
          {backLabel}
        </Button>
      )}
      <div className="ds-page-header__row">
        <div className="ds-page-header__heading">
          <div className="ds-page-header__title-line">
            <h1 className="ds-page-header__title">{title}</h1>
            {help?.length > 0 && <PageHelp items={help} />}
            {badge}
          </div>
          {description && <p className="ds-page-header__description">{description}</p>}
          {meta && <div className="ds-page-header__meta">{meta}</div>}
        </div>
        {actions && <div className="ds-page-header__actions">{actions}</div>}
      </div>
    </header>
  )
}

// Popover thay Tooltip: giải thích dài, cần bấm/chạm được trên mobile.
function PageHelp({ items }) {
  return (
    <Popover
      openOnHover
      width={360}
      title={m.ui_page_help_title()}
      trigger={(
        <IconButton label={m.ui_page_help_label()} title={undefined} size="sm" className="ds-page-header__help">
          <CircleHelp aria-hidden />
        </IconButton>
      )}
    >
      <ul className="ds-page-help">
        {items.map((item) => <li key={item}>{item}</li>)}
      </ul>
    </Popover>
  )
}
