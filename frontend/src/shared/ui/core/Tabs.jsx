import { Tabs as BaseTabs } from '@base-ui/react/tabs'
import { cx } from '@/shared/lib/cx'
import './display.css'

/**
 * Tab. `items`: `[{ value, label, icon?, count?, disabled?, content? }]`. Mục có `content`
 * thì Tabs tự render panel (chỉ panel đang mở); không có thì chỉ là thanh chọn điều khiển nội
 * dung bên ngoài. `variant`: line (mặc định) hoặc pill. Dải tab quá rộng tự cuộn ngang.
 */
export default function Tabs({ items = [], value, onChange, variant = 'line', ariaLabel, className, listClassName, panelClassName }) {
  const withPanels = items.some((item) => item.content !== undefined)
  return (
    <BaseTabs.Root
      value={value}
      onValueChange={(next) => onChange?.(next)}
      className={cx('ds-tabs', `ds-tabs--${variant}`, className)}
    >
      <BaseTabs.List aria-label={ariaLabel} className={cx('ds-tabs__list', listClassName)}>
        {items.map((item) => (
          <BaseTabs.Tab key={item.value} value={item.value} disabled={item.disabled} className="ds-tab">
            {item.icon}
            {item.label}
            {item.count !== undefined && item.count !== null && <span className="ds-tab__count">{item.count}</span>}
          </BaseTabs.Tab>
        ))}
        {variant === 'line' && <BaseTabs.Indicator className="ds-tabs__indicator" />}
      </BaseTabs.List>
      {withPanels && items.map((item) => (
        <BaseTabs.Panel key={item.value} value={item.value} className={cx('ds-tabs__panel', panelClassName)}>
          {item.content}
        </BaseTabs.Panel>
      ))}
    </BaseTabs.Root>
  )
}
