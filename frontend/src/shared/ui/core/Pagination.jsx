import { ChevronLeft, ChevronRight } from 'lucide-react'
import { getIntlLocale, m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import { pageWindow } from './page-window'
import Select from './Select'
import './display.css'

/**
 * Phân trang phía server. Hiện "1–20 trên 120" và các trang; trên mobile chỉ còn trước/sau
 * và trang hiện tại. `pageSizeOptions` + `onPageSizeChange` cho phép đổi số dòng.
 * `showRange={false}` bỏ dòng khoảng; `simple` chỉ còn trước / "trang / tổng" / sau (khi chỗ
 * hẹp); `size="sm"` ô trang 24px.
 */
export default function Pagination({
  page,
  pageSize,
  total,
  onChange,
  pageSizeOptions,
  onPageSizeChange,
  showRange = true,
  simple = false,
  size,
  className,
  'aria-label': label = m.ui_pagination_label(),
}) {
  const pageCount = Math.max(1, Math.ceil((total || 0) / pageSize))
  if (!total) return null
  const number = new Intl.NumberFormat(getIntlLocale())
  const from = (page - 1) * pageSize + 1
  const to = Math.min(page * pageSize, total)
  return (
    <nav aria-label={label} className={cx('ds-pagination', size === 'sm' && 'ds-pagination--sm', className)}>
      {showRange && (
        <span className="ds-pagination__range">
          {m.ui_pagination_range({ from: number.format(from), to: number.format(to), total: number.format(total) })}
        </span>
      )}
      <div className="ds-pagination__pages">
        {pageSizeOptions && onPageSizeChange && (
          <Select
            size="sm"
            className="ds-pagination__size"
            aria-label={m.ui_page_size({ size: pageSize })}
            value={pageSize}
            onChange={(size) => onPageSizeChange(Number(size))}
            options={pageSizeOptions.map((size) => ({ value: size, label: m.ui_page_size({ size }) }))}
          />
        )}
        {pageCount > 1 && (
          <>
            <button type="button" className="ds-pager" disabled={page <= 1} aria-label={m.ui_pagination_prev()} onClick={() => onChange(page - 1)}>
              <ChevronLeft aria-hidden />
            </button>
            {simple && <span className="ds-pager ds-pager--simple" aria-current="page">{number.format(page)} / {number.format(pageCount)}</span>}
            {!simple && pageWindow(page, pageCount).map((item, index) => (item === 'gap'
              ? <span key={`gap-${index}`} className="ds-pager ds-pager--gap" aria-hidden>…</span>
              : (
                <button
                  key={item}
                  type="button"
                  className="ds-pager ds-pager--number"
                  aria-current={item === page ? 'page' : undefined}
                  aria-label={m.ui_pagination_page({ page: item })}
                  onClick={() => item !== page && onChange(item)}
                >
                  {number.format(item)}
                </button>
              )))}
            <button type="button" className="ds-pager" disabled={page >= pageCount} aria-label={m.ui_pagination_next()} onClick={() => onChange(page + 1)}>
              <ChevronRight aria-hidden />
            </button>
          </>
        )}
      </div>
    </nav>
  )
}
