import { DndContext, PointerSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core'
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { ArrowDownIcon, ArrowUpIcon, GripVerticalIcon, LockIcon } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import { Badge, IconButton, Switch } from '@/shared/ui/core'
import { LIST_CLASS, ROW_CLASS } from './list-classes'

const GROUP_TITLE = 'mb-2 text-xs font-semibold tracking-wide text-fg-subtle uppercase'

function SectionRow({ section, hidden, empty, disabled, onToggle, moves, handle, rowRef, style, dragging }) {
  return (
    <li ref={rowRef} style={style} className={cx(ROW_CLASS, dragging && 'relative z-10 shadow-overlay')}>
      {handle}
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
        <span className="min-w-0 text-sm font-medium break-words text-fg">{section.title}</span>
        {empty && <Badge>{m.employer_company_section_empty()}</Badge>}
      </div>
      {moves && (
        <>
          <IconButton size="sm" label={m.employer_company_section_move_up({ title: section.title })} disabled={disabled || !moves.up} onClick={moves.up}>
            <ArrowUpIcon aria-hidden />
          </IconButton>
          <IconButton size="sm" label={m.employer_company_section_move_down({ title: section.title })} disabled={disabled || !moves.down} onClick={moves.down}>
            <ArrowDownIcon aria-hidden />
          </IconButton>
        </>
      )}
      {section.always_on ? (
        <span className="inline-flex shrink-0 items-center gap-1 text-xs text-fg-muted">
          <LockIcon aria-hidden className="size-3.5" /> {m.employer_company_section_always_on()}
        </span>
      ) : (
        <Switch
          checked={!hidden}
          disabled={disabled}
          aria-label={m.employer_company_section_show({ title: section.title })}
          onChange={(checked) => onToggle(section.key, checked)}
        />
      )}
    </li>
  )
}

function SortableSectionRow(props) {
  const { setNodeRef, transform, transition, listeners, isDragging } = useSortable({
    id: props.section.key,
    disabled: props.disabled,
  })
  return (
    <SectionRow
      {...props}
      rowRef={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      dragging={isDragging}
      // Tay nắm chỉ dành cho chuột/cảm ứng; bàn phím dùng hai nút mũi tên.
      handle={(
        <span className="inline-flex shrink-0 cursor-grab touch-none p-1 text-fg-faint" aria-hidden="true" {...listeners}>
          <GripVerticalIcon className="size-4" />
        </span>
      )}
    />
  )
}

/**
 * Thứ tự và hiển thị các khối của trang công ty. `sections` là registry;
 * `order` chỉ gồm khối cột chính (kéo thả hoặc nút mũi tên), khối sidebar giữ
 * thứ tự cố định. `onChange` nhận phần bố cục thay đổi.
 */
export default function SectionOrderList({ sections, order, hidden, contentKeys, disabled = false, onChange }) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))
  const main = order.map((key) => sections.find((section) => section.key === key)).filter(Boolean)
  const sidebar = sections.filter((section) => section.zone === 'sidebar')
  const move = (fromKey, toKey) => onChange({
    section_order: arrayMove(order, order.indexOf(fromKey), order.indexOf(toKey)),
  })
  const rowProps = (section) => ({
    section,
    disabled,
    hidden: hidden.includes(section.key),
    empty: !contentKeys.has(section.key),
    onToggle: (key, visible) => onChange({
      hidden_sections: visible ? hidden.filter((item) => item !== key) : [...hidden, key],
    }),
  })

  return (
    <div className="grid gap-4">
      <div>
        <h3 className={GROUP_TITLE}>{m.employer_company_section_main()}</h3>
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={({ active, over }) => { if (over && active.id !== over.id) move(active.id, over.id) }}
        >
          <SortableContext items={main.map((section) => section.key)} strategy={verticalListSortingStrategy}>
            <ol className={LIST_CLASS} aria-label={m.employer_company_section_main_list()}>
              {main.map((section, index) => (
                <SortableSectionRow
                  key={section.key}
                  {...rowProps(section)}
                  moves={{
                    up: index > 0 ? () => move(section.key, main[index - 1].key) : null,
                    down: index < main.length - 1 ? () => move(section.key, main[index + 1].key) : null,
                  }}
                />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
      </div>
      {sidebar.length > 0 && (
        <div>
          <h3 className={GROUP_TITLE}>{m.employer_company_section_sidebar()}</h3>
          <ul className={LIST_CLASS} aria-label={m.employer_company_section_sidebar_list()}>
            {sidebar.map((section) => <SectionRow key={section.key} {...rowProps(section)} />)}
          </ul>
        </div>
      )}
    </div>
  )
}
