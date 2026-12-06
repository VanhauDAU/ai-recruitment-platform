import { ContextMenu as BaseContextMenu } from '@base-ui/react/context-menu'
import { MoreHorizontalIcon } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import { Menu } from '@/shared/ui/core'

export function MessageContextMenu({ items = [], children }) {
  if (!items.length) return children
  return (
    <BaseContextMenu.Root>
      <BaseContextMenu.Trigger render={<div className="pc-msg__ctx" />}>
        {children}
      </BaseContextMenu.Trigger>
      <BaseContextMenu.Portal>
        <BaseContextMenu.Positioner className="ds-positioner" sideOffset={4} collisionPadding={8}>
          <BaseContextMenu.Popup className="ds-popup ds-list" style={{ minWidth: 176 }}>
            {items.map((item, index) => {
              if (item.type === 'separator') {
                return <BaseContextMenu.Separator key={item.key ?? `sep-${index}`} className="ds-separator" />
              }
              return (
                <BaseContextMenu.Item
                  key={item.key}
                  className={cx('ds-option', item.danger && 'ds-option--danger')}
                  onClick={item.onSelect}
                >
                  {item.icon && <span className="ds-option__icon">{item.icon}</span>}
                  <span className="ds-option__text">{item.label}</span>
                </BaseContextMenu.Item>
              )
            })}
          </BaseContextMenu.Popup>
        </BaseContextMenu.Positioner>
      </BaseContextMenu.Portal>
    </BaseContextMenu.Root>
  )
}

export function MessageActionTrigger({ items = [], mine }) {
  if (!items.length) return null
  return (
    <Menu
      items={items}
      side="top"
      align={mine ? 'end' : 'start'}
      width={176}
      trigger={(
        <button
          type="button"
          className="pc-react__trigger"
          aria-label={m.connect_msg_actions()}
          title={m.connect_msg_actions()}
        >
          <MoreHorizontalIcon aria-hidden />
        </button>
      )}
    />
  )
}
