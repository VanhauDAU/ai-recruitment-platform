import { ArrowDown, ArrowUp, ArrowUpDown, ChevronDown, ChevronRight } from 'lucide-react'
import { Fragment, useEffect, useRef, useState } from 'react'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import Checkbox from '@/shared/ui/core/Checkbox'
import Skeleton from '@/shared/ui/core/Skeleton'
import { nextOrdering, sortState } from './ordering'
import './data-table.css'

function SortButton({ column, ordering, onOrderingChange }) {
  const state = sortState(ordering, column.sortField)
  const Icon = state === 'ascending' ? ArrowUp : state === 'descending' ? ArrowDown : ArrowUpDown
  return (
    <button
      type="button"
      className="ds-sort"
      data-active={state !== 'none' || undefined}
      onClick={() => onOrderingChange(nextOrdering(ordering, column.sortField))}
    >
      {titleOf(column)}
      <Icon aria-hidden />
    </button>
  )
}

/** Cột `key: 'actions'` không cần khai báo `title` (mặc định "Hành động") và luôn ghim mép phải. */
const isActions = (column) => column.key === 'actions'
const titleOf = (column) => column.title || (isActions(column) ? m.ui_col_actions() : null)

const labelOf = (column) => {
  const title = titleOf(column)
  return column.label ?? (typeof title === 'string' ? title : undefined)
}

function cellClass(column) {
  const sticky = column.sticky ?? (isActions(column) ? 'right' : undefined)
  return cx(
    column.align && column.align !== 'left' && `ds-table__cell--${column.align}`,
    sticky && `ds-table__cell--sticky-${sticky}`,
    column.hideBelow && `ds-table__cell--hide-${column.hideBelow}`,
    column.className,
  )
}

/** Đánh dấu vùng cuộn còn nội dung bên phải/trái để cột ghim hiện bóng mờ (không kẻ vạch cứng). */
function useScrollEdges() {
  const ref = useRef(null)
  useEffect(() => {
    const node = ref.current
    if (!node) return undefined
    const update = () => {
      const { scrollLeft, scrollWidth, clientWidth } = node
      node.toggleAttribute('data-more-start', scrollLeft > 1)
      node.toggleAttribute('data-more-end', scrollLeft + clientWidth < scrollWidth - 1)
    }
    update()
    node.addEventListener('scroll', update, { passive: true })
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update)
    observer?.observe(node)
    if (node.firstElementChild) observer?.observe(node.firstElementChild)
    return () => {
      node.removeEventListener('scroll', update)
      observer?.disconnect()
    }
  }, [])
  return ref
}

const keyOf = (row, rowKey) => (typeof rowKey === 'function' ? rowKey(row) : row[rowKey])

/**
 * Bảng dữ liệu (thay Table của antd).
 * - `columns`: `[{ key, title, label?, render?(row), sortField?, align?, width?, sticky?, card?, hideBelow? }]`;
 *   `label`: chữ thuần cho nhãn ô ở chế độ thẻ khi `title` là phần tử. `hideBelow: 'md'` ẩn cột phụ
 *   khi vùng bảng rộng 641–960px để bảng không cuộn ngang (dạng thẻ dưới 640px vẫn hiện đủ).
 *   `card`: 'title' | 'plain' | 'hidden' quyết định cột trong chế độ thẻ. Cột thao tác đặt
 *   `key: 'actions'` (không cần `title`): tiêu đề chung "Hành động" và ghim mép phải, các cột
 *   khác cuộn ngang khi tràn.
 * - Sắp xếp phía server: `ordering` + `onOrderingChange(next)`; tiêu đề có `aria-sort`.
 * - Chọn dòng theo trang: `selectedKeys` + `onSelectionChange(keys)`; `bulkActions` hiện
 *   trên thanh khi có dòng được chọn.
 * - `renderExpanded(row)` thêm nút mở rộng; `onRowClick(row)` cho dòng bấm được (Enter).
 * - `cards` (mặc định bật) đổi sang thẻ khi vùng chứa hẹp hơn 640px.
 */
export default function DataTable({
  columns,
  rows = [],
  rowKey = 'public_id',
  loading = false,
  skeletonRows = 5,
  empty,
  ordering = '',
  onOrderingChange,
  selectedKeys,
  onSelectionChange,
  bulkActions,
  renderExpanded,
  onRowClick,
  activeKey,
  rowProps,
  cards = true,
  caption,
  className,
}) {
  const [expanded, setExpanded] = useState(() => new Set())
  const scrollRef = useScrollEdges()
  const selectable = Boolean(onSelectionChange)
  const selected = new Set(selectedKeys || [])
  const pageKeys = rows.map((row) => keyOf(row, rowKey))
  const selectedOnPage = pageKeys.filter((key) => selected.has(key))
  const allSelected = pageKeys.length > 0 && selectedOnPage.length === pageKeys.length
  const colSpan = columns.length + (selectable ? 1 : 0) + (renderExpanded ? 1 : 0)

  function toggleRow(key, checked) {
    const next = new Set(selected)
    if (checked) next.add(key)
    else next.delete(key)
    onSelectionChange([...next])
  }

  function toggleAll(checked) {
    const next = new Set(selected)
    pageKeys.forEach((key) => (checked ? next.add(key) : next.delete(key)))
    onSelectionChange([...next])
  }

  function toggleExpanded(key) {
    setExpanded((current) => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  return (
    <div className={cx('ds-table-wrap', className)}>
      {selectable && selected.size > 0 && (
        <div className="ds-table__bulk" role="region" aria-label={m.ui_rows_selected({ count: selected.size })}>
          <span>{m.ui_rows_selected({ count: selected.size })}</span>
          <div className="ds-table__bulk-actions">
            {bulkActions}
            <button type="button" className="ds-btn ds-btn--ghost ds-btn--sm" onClick={() => onSelectionChange([])}>
              {m.ui_clear_selection()}
            </button>
          </div>
        </div>
      )}
      <div className="ds-table-scroll" ref={scrollRef}>
        <table className={cx('ds-table', cards && 'ds-table--cards')}>
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead>
            <tr>
              {selectable && (
                <th className="ds-table__cell--select">
                  <Checkbox
                    aria-label={m.ui_select_all_rows()}
                    checked={allSelected}
                    indeterminate={!allSelected && selectedOnPage.length > 0}
                    disabled={!rows.length}
                    onChange={toggleAll}
                  />
                </th>
              )}
              {renderExpanded && <th className="ds-table__cell--expand" aria-label={m.ui_expand_row()} />}
              {columns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  style={{ width: column.width, minWidth: column.minWidth }}
                  className={cellClass(column)}
                  aria-sort={column.sortField && onOrderingChange ? sortState(ordering, column.sortField) : undefined}
                >
                  {column.sortField && onOrderingChange
                    ? <SortButton column={column} ordering={ordering} onOrderingChange={onOrderingChange} />
                    : titleOf(column)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading && !rows.length && Array.from({ length: skeletonRows }, (_, index) => (
              <tr key={`skeleton-${index}`} className="ds-table__skeleton" aria-hidden>
                <td colSpan={colSpan}><Skeleton height={14} width={`${70 - (index % 3) * 15}%`} /></td>
              </tr>
            ))}
            {!loading && !rows.length && empty && (
              <tr><td colSpan={colSpan}>{empty}</td></tr>
            )}
            {rows.map((row) => {
              const key = keyOf(row, rowKey)
              const isSelected = selected.has(key)
              const isExpanded = expanded.has(key)
              const extra = rowProps?.(row) ?? {}
              return (
                <Fragment key={key}>
                  <tr
                    {...extra}
                    data-row-key={key}
                    data-selected={isSelected || undefined}
                    data-active={activeKey === key || undefined}
                    data-selectable={selectable || undefined}
                    data-clickable={onRowClick ? '' : undefined}
                    tabIndex={onRowClick ? 0 : undefined}
                    onClick={onRowClick ? (event) => {
                      // Bỏ qua cú bấm vào nút/link/ô tích bên trong dòng, và cú bấm trong lớp nổi
                      // (Dialog, Menu) mở từ dòng: sự kiện React đi xuyên portal về tới đây.
                      if (!event.currentTarget.contains(event.target)) return
                      if (event.target.closest('button, a, input, textarea, label, [role="checkbox"], [role="menuitem"]')) return
                      onRowClick(row)
                    } : undefined}
                    onKeyDown={onRowClick ? (event) => {
                      if (event.key === 'Enter' && event.target === event.currentTarget) onRowClick(row)
                    } : undefined}
                  >
                    {selectable && (
                      <td className="ds-table__cell--select">
                        <Checkbox aria-label={m.ui_select_row()} checked={isSelected} onChange={(checked) => toggleRow(key, checked)} />
                      </td>
                    )}
                    {renderExpanded && (
                      <td className="ds-table__cell--expand" data-card="plain">
                        <button
                          type="button"
                          className="ds-sort"
                          aria-expanded={isExpanded}
                          aria-label={isExpanded ? m.ui_collapse_row() : m.ui_expand_row()}
                          onClick={() => toggleExpanded(key)}
                        >
                          {isExpanded ? <ChevronDown aria-hidden /> : <ChevronRight aria-hidden />}
                        </button>
                      </td>
                    )}
                    {columns.map((column) => (
                      <td
                        key={column.key}
                        className={cellClass(column)}
                        data-label={column.card ? undefined : labelOf(column)}
                        data-card={column.card}
                      >
                        {column.render ? column.render(row) : row[column.key]}
                      </td>
                    ))}
                  </tr>
                  {renderExpanded && isExpanded && (
                    <tr className="ds-table__expanded">
                      <td colSpan={colSpan}>{renderExpanded(row)}</td>
                    </tr>
                  )}
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
