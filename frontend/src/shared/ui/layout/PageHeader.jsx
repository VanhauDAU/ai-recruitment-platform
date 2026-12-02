import { ArrowLeft } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import Button, { LinkButton } from '@/shared/ui/core/Button'
import './layout.css'

/**
 * Đầu trang do chính page điền: `back` (đường dẫn) hoặc `onBack` (vd. `useSmartBack`) cho nút
 * quay lại, tiêu đề (h1), `badge` cạnh tiêu đề, mô tả, `meta` (dòng phụ), `actions` (nút chính
 * đặt cuối).
 */
export default function PageHeader({ title, description, back, onBack, backLabel = m.ui_back(), badge, meta, actions, className }) {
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
