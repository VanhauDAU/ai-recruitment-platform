import { ArrowDownIcon, ArrowUpIcon, GripVerticalIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import { useDroppable } from '@dnd-kit/core'
import { memo, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { CONTACT_FIELDS, CvDocumentPreview, getCvUiText, getOrderedItems, getSectionDefinition, getSectionDisplayName, hasItemContent, sectionHasVisibleContent } from '@/entities/cv/cv'
import './editor-canvas.css'
import { EDUCATION_LEVEL_LABELS } from '@/entities/job/job'
import { DropHintContext } from '../../model/drop-hint'
import { getRegionLabel } from '../../model/region-labels'
import InlineText from './InlineText'
import PositionDetailField from './PositionDetailField'
import RichTextArea from './RichTextArea'
import AvatarUploadModal from './AvatarUploadModal'
import { m } from '@/shared/config/i18n'
import { Button, Combobox, Tooltip } from '@/shared/ui/core'

const CANVAS_ACTION_TONES = {
  default: 'border-slate-200 text-slate-600 hover:border-[var(--cv-theme)] hover:bg-[color:var(--cv-theme)] hover:text-white',
  danger: 'border-rose-200 text-rose-600 hover:border-rose-500 hover:bg-rose-500 hover:text-white',
  primary: 'border-emerald-300 text-emerald-700 hover:border-emerald-600 hover:bg-emerald-600 hover:text-white',
}

function CanvasActionButton({ label, ariaLabel = label, tone = 'default', compact = false, className = '', children, ...props }) {
  return <Tooltip content={label}><button type="button" aria-label={ariaLabel} className={`flex ${compact ? 'h-6 min-w-6' : 'h-7 min-w-7'} cursor-pointer items-center justify-center gap-1 rounded-md border bg-white px-1 text-xs font-semibold shadow-sm transition disabled:cursor-not-allowed disabled:opacity-30 ${CANVAS_ACTION_TONES[tone]} ${className}`} {...props}>{children}</button></Tooltip>
}

// Bậc học dùng chung từ vựng với tin tuyển dụng (matching CVT-3).
const DEGREE_LEVEL_OPTIONS = Object.entries(EDUCATION_LEVEL_LABELS).filter(([value]) => value !== 'none').map(([value, label]) => ({ value, label }))

function SkillLevelPicker({ value, itemId, onChange }) {
  const level = Number(value) || 0
  // Chấm cao 6px như bản in (mt-1); nút bấm cao hơn nhưng lề âm nên không đẩy hàng.
  return <div className={`mt-1 flex shrink-0 gap-0.5 ${level ? '' : 'cv-skill-level--empty'}`} role="group" aria-label={`Mức độ thành thạo ${itemId}`}>
    {[1, 2, 3, 4, 5].map((notch) => <Tooltip key={notch} content={level === notch ? 'Bấm để bỏ mức độ' : `Mức ${notch}/5`}>
      <button type="button" aria-label={`Mức độ ${notch} trên 5 ${itemId}`} aria-pressed={level >= notch} onClick={(event) => { event.stopPropagation(); onChange(level === notch ? '' : notch) }} className="-my-1.5 flex h-[18px] w-3 cursor-pointer items-center justify-center">
        <span className={`h-1.5 w-3 rounded-full transition ${level >= notch ? 'bg-[var(--cv-theme)]' : 'bg-slate-200 hover:bg-slate-400'}`} />
      </button>
    </Tooltip>)}
  </div>
}

function personalStyleId(field) {
  return `personal:${field}`
}

function hasRichTextContent(value) {
  return value?.content?.some((block) => block.text?.trim() || block.runs?.some((run) => run.text?.trim()))
}

const DESCRIPTION_HINT_KEYS = {
  experience: 'description_hint_experience',
  education: 'description_hint_education',
  projects: 'description_hint_projects',
}

function descriptionHint(sectionKey, locale) {
  return getCvUiText(DESCRIPTION_HINT_KEYS[sectionKey] || 'description_hint', locale)
}

function clampAvatarSize(value) {
  const number = Number(value)
  return Math.min(80, Math.max(20, Number.isFinite(number) ? number : 28))
}

function avatarPosition(value) {
  const number = Number(value)
  return Math.min(100, Math.max(0, Number.isFinite(number) ? number : 50))
}

function avatarZoom(value) {
  const number = Number(value)
  return Math.min(3, Math.max(1, Number.isFinite(number) ? number : 1))
}

function ResizableAvatar({ avatar, personal, locale, onOpen, onSizeChange }) {
  const storedSize = clampAvatarSize(personal.avatar_size_mm)
  const [size, setSize] = useState(storedSize)
  const resizeRef = useRef(null)

  useEffect(() => setSize(storedSize), [storedSize])

  const startResize = (event) => {
    event.preventDefault()
    event.stopPropagation()
    const rect = event.currentTarget.parentElement.getBoundingClientRect()
    resizeRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startSize: size,
      nextSize: size,
      pixelsPerMm: Math.max(rect.width / size, 0.1),
    }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  const resize = (event) => {
    const state = resizeRef.current
    if (!state || state.pointerId !== event.pointerId) return
    const nextSize = clampAvatarSize(Math.round((state.startSize + ((event.clientX - state.startX) / state.pixelsPerMm)) * 2) / 2)
    state.nextSize = nextSize
    setSize(nextSize)
  }
  const finishResize = (event) => {
    const state = resizeRef.current
    if (!state || state.pointerId !== event.pointerId) return
    resizeRef.current = null
    event.currentTarget.releasePointerCapture?.(event.pointerId)
    onSizeChange(state.nextSize)
  }

  const position = {
    x: avatarPosition(personal.avatar_position?.x),
    y: avatarPosition(personal.avatar_position?.y),
  }
  const zoom = avatarZoom(personal.avatar_zoom)

  return <div className="group/avatar relative mx-auto" style={{ width: `${size}mm`, height: `${size}mm` }}>
    <button type="button" aria-label="Cập nhật ảnh đại diện" onClick={onOpen} className="h-full w-full cursor-pointer overflow-hidden rounded-full focus:ring-2 focus:ring-[var(--cv-theme)]">
      {avatar?.url
        ? <img src={avatar.url} alt={getCvUiText('upload_avatar', locale)} draggable={false} className="h-full w-full object-cover" style={{ objectPosition: `${position.x}% ${position.y}%`, transform: `scale(${zoom})`, transformOrigin: `${position.x}% ${position.y}%` }} />
        : <span className="flex h-full w-full items-center justify-center rounded-full bg-slate-200 px-2 text-center text-xs">{getCvUiText('upload_avatar', locale)}</span>}
    </button>
    <Tooltip content="Kéo để đổi kích thước ảnh">
      <button
        type="button"
        aria-label="Thay đổi kích thước ảnh đại diện"
        className="cv-avatar-resize-handle absolute -bottom-1.5 -right-1.5 z-20 flex h-6 w-6 touch-none cursor-nwse-resize items-center justify-center rounded-full border-2 border-white bg-[var(--cv-theme)] text-xs font-black text-white shadow-md"
        onPointerDown={startResize}
        onPointerMove={resize}
        onPointerUp={finishResize}
        onPointerCancel={finishResize}
      >↘</button>
    </Tooltip>
  </div>
}

function ContactInputs({ personal, locale, onPersonalChange, registerPendingEdit, inlineTextStyles, onInlineTextStyle }) {
  return <div className="cv-contact-list text-slate-600">{CONTACT_FIELDS.map((field) => <div key={field} className={`min-w-0 break-words ${personal[field] ? '' : 'cv-empty-field'}`}><InlineText value={personal[field] || ''} placeholder={getCvUiText(field, locale)} ariaLabel={`${getCvUiText(field, locale)} inline`} className="block" onCommit={(value) => onPersonalChange({ [field]: value })} registerPendingEdit={registerPendingEdit} marks={inlineTextStyles?.[personalStyleId(field)]} onMarksChange={(marks) => onInlineTextStyle(personalStyleId(field), marks)} /></div>)}</div>
}

// Một nội dung có được in hay không — cùng quy tắc với CvDocumentPreview, để nội
// dung trống chỉ hiện khi đang chọn mục (cv-empty-field) và không làm builder dài
// hơn bản in.
function itemIsPrinted(section, item) {
  if (section.section_key === 'summary') return true
  if (section.section_key === 'skills') return Boolean(item.name || item.value)
  return hasItemContent(item)
}

const HEADING_FIELDS = ['name', 'degree', 'title']
const SUB_FIELDS = ['institution', 'issuer', 'organization', 'role']

function SortableItem({ item, section, sectionLabel, locale, position, total, selected, onSelect, onChange, onRemove, onMove, onAddAfter, registerPendingEdit, inlineTextStyles, onInlineTextStyle }) {
  const id = `item:${section.instance_id}:${item.item_id}`
  const sortable = useSortable({ id })
  const itemLabel = `nội dung ${position + 1} của ${sectionLabel}`
  const styleId = (field) => `item:${section.instance_id}:${item.item_id}:${field}`
  const field = (name, { className = '', placeholder } = {}) => <div key={name} className={`${className} ${item[name] ? '' : 'cv-empty-field'}`}><InlineText value={item[name] || ''} placeholder={placeholder || getCvUiText(name, locale)} ariaLabel={`${name} ${item.item_id}`} className="block" onCommit={(value) => onChange({ [name]: value })} registerPendingEdit={registerPendingEdit} marks={inlineTextStyles?.[styleId(name)]} onMarksChange={(marks) => onInlineTextStyle(styleId(name), marks)} /></div>
  const dateField = (name) => <InlineText value={item[name] || ''} placeholder={getCvUiText(name, locale)} ariaLabel={`${name === 'start_date' ? 'Từ' : 'Đến'} ${item.item_id}`} className={item[name] ? '' : 'cv-empty-field'} onCommit={(value) => onChange({ [name]: value || null })} registerPendingEdit={registerPendingEdit} marks={inlineTextStyles?.[styleId(name)]} onMarksChange={(marks) => onInlineTextStyle(styleId(name), marks)} />
  const hasDates = 'start_date' in item || 'end_date' in item
  // Ngày in thành "từ – đến" trên một dòng; dấu gạch chỉ in khi có đủ hai đầu.
  const dates = hasDates && <div className={`text-slate-600 ${item.start_date || item.end_date ? '' : 'cv-empty-field'}`}>{dateField('start_date')}<span className={item.start_date && item.end_date ? '' : 'cv-empty-field'}>{' – '}</span>{dateField('end_date')}</div>
  const description = 'description' in item && (section.section_key !== 'summary' || hasRichTextContent(item.description))
    && <RichTextArea value={item.description} ariaLabel={`Mô tả ${item.item_id}`} placeholder={descriptionHint(section.section_key, locale)} className={hasRichTextContent(item.description) ? '' : 'cv-empty-field'} onCommit={(next) => onChange({ description: next })} registerPendingEdit={registerPendingEdit} />
  let body
  if (section.section_key === 'summary') {
    body = <>{'value' in item && field('value', { placeholder: getCvUiText('summary_hint', locale) })}{description}</>
  } else if (section.section_key === 'skills') {
    // Cùng hàng với bản in: tên bên trái, mức độ bên phải; nút mức độ có vùng bấm
    // rộng nhưng lề âm nên hàng không cao hơn dòng chữ.
    body = <div className="flex items-start justify-between gap-3 text-slate-700">{field('name', { className: 'min-w-0 flex-1 break-words' })}<SkillLevelPicker value={item.level} itemId={item.item_id} onChange={(level) => onChange({ level })} /></div>
  } else if (section.section_key === 'experience') {
    body = <>{dates}{'role' in item && field('role', { className: 'font-semibold text-slate-800' })}{'company' in item && field('company', { className: 'text-slate-600' })}<div className={`mt-1 text-slate-700 ${hasRichTextContent(item.description) || item.value ? '' : 'cv-empty-field'}`}>{description}</div></>
  } else {
    body = <>{dates}{HEADING_FIELDS.filter((name) => name in item).map((name) => field(name, { className: 'font-semibold text-slate-800' }))}{'value' in item && field('value', { className: 'break-words text-slate-600' })}{SUB_FIELDS.filter((name) => name in item).map((name) => field(name, { className: 'text-slate-600' }))}{section.section_key === 'education' && <Combobox size="xs" aria-label={`Bậc học ${item.item_id}`} placeholder="Bậc học (không in lên CV, dùng để gợi ý việc làm)" value={item.degree_level || undefined} options={DEGREE_LEVEL_OPTIONS} onChange={(degree_level) => onChange({ degree_level: degree_level || '' })} className="cv-active-only my-1 w-full text-slate-500" />}<div className="text-slate-700">{description}</div></>
  }
  const itemSelection = { sectionId: section.instance_id, itemId: item.item_id }
  return <div ref={sortable.setNodeRef} role="group" tabIndex={0} aria-label={`Nội dung ${position + 1} của ${sectionLabel}`} data-active={selected} data-cv-item-id={`${section.instance_id}:${item.item_id}`} onClick={(event) => {
    event.stopPropagation()
    onSelect(itemSelection, { openPanel: !event.target.closest?.('[contenteditable="true"],button,input,textarea,[role="combobox"]') })
  }} onFocus={(event) => { if (event.currentTarget === event.target) onSelect(itemSelection, { openPanel: false }) }} onKeyDown={(event) => {
    if (event.currentTarget !== event.target || !['Enter', ' '].includes(event.key)) return
    event.preventDefault()
    onSelect(itemSelection)
  }} style={{ transform: CSS.Transform.toString(sortable.transform), transition: sortable.transition }} className={`cv-editor-item group/item relative rounded-[2px] outline-none ${itemIsPrinted(section, item) ? '' : 'cv-empty-field'} ${sortable.isDragging ? 'opacity-35' : ''}`}>
    <Tooltip content="Kéo để di chuyển nội dung"><button type="button" aria-label={`Kéo ${itemLabel}`} className="absolute -left-7 top-0 flex h-6 w-6 cursor-grab items-center justify-center text-slate-400 opacity-100 lg:pointer-events-none lg:opacity-0 lg:group-hover/item:pointer-events-auto lg:group-hover/item:opacity-100 lg:group-focus-within/item:pointer-events-auto lg:group-focus-within/item:opacity-100" {...sortable.attributes} {...sortable.listeners}><GripVerticalIcon /></button></Tooltip>
    {body}
    {/* Nằm hẳn phía trên nội dung (không đè dòng đang sửa, vd. chấm mức độ kỹ năng ở cột hẹp). */}
    <div className="cv-item-toolbar absolute bottom-full right-0 z-20 flex items-center gap-0.5 rounded-md bg-white/95 p-0.5 shadow-md ring-1 ring-slate-200"><CanvasActionButton compact label="Di chuyển lên trên" ariaLabel={`Đưa ${itemLabel} lên`} disabled={position === 0} onClick={() => onMove(-1)}><ArrowUpIcon /></CanvasActionButton><CanvasActionButton compact label="Di chuyển xuống dưới" ariaLabel={`Đưa ${itemLabel} xuống`} disabled={position === total - 1} onClick={() => onMove(1)}><ArrowDownIcon /></CanvasActionButton><CanvasActionButton compact label="Xóa nội dung" ariaLabel={`Xóa ${itemLabel}`} tone="danger" onClick={onRemove}><Trash2Icon /></CanvasActionButton><CanvasActionButton compact label="Thêm nội dung ngay sau" ariaLabel={`Thêm nội dung sau ${itemLabel}`} tone="primary" onClick={onAddAfter}><PlusIcon /></CanvasActionButton></div>
  </div>
}

// Vạch chèn khi kéo mục/khối mới: nằm ở khoảng trống trên hoặc dưới mục, không đè chữ.
function DropLine({ position }) {
  return <div aria-hidden="true" className={`pointer-events-none absolute inset-x-0 z-30 flex items-center ${position === 'after' ? '-bottom-3' : '-top-3'}`}>
    <span className="h-0.5 flex-1 rounded-full bg-emerald-500" />
    <span className="mx-1 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white shadow">{position === 'after' ? m.common_cv_drop_after() : m.common_cv_drop_before()}</span>
    <span className="h-0.5 flex-1 rounded-full bg-emerald-500" />
  </div>
}

function SectionToolbar({ sortable, sectionLabel, position, total, definition, onMoveSection, onRemoveSection }) {
  return <div className="cv-section-toolbar absolute -top-3.5 right-0 z-10 flex items-center gap-1">
    <Tooltip content="Kéo để di chuyển mục"><button type="button" aria-label={`Kéo mục ${sectionLabel}`} className="flex h-7 w-7 cursor-grab items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 shadow-sm transition hover:border-[var(--cv-theme)] hover:bg-[color:var(--cv-theme)] hover:text-white" {...sortable.attributes} {...sortable.listeners}><GripVerticalIcon /></button></Tooltip>
    <CanvasActionButton label="Di chuyển mục lên trên" ariaLabel={`Đưa mục ${sectionLabel} lên`} disabled={position === 0} onClick={() => onMoveSection(-1)}><ArrowUpIcon /></CanvasActionButton>
    <CanvasActionButton label="Di chuyển mục xuống dưới" ariaLabel={`Đưa mục ${sectionLabel} xuống`} disabled={position === total - 1} onClick={() => onMoveSection(1)}><ArrowDownIcon /></CanvasActionButton>
    {definition?.deletable !== false && <CanvasActionButton label="Xóa mục" ariaLabel={`Xóa mục ${sectionLabel}`} tone="danger" onClick={onRemoveSection}><Trash2Icon /><span>Xóa</span></CanvasActionButton>}
  </div>
}

function SortableSectionView({ section, document, personal, assets, pageNumber, regionKey, position, total, selection, actions, inlineTextStyles }) {
  const { onSelect, registerPendingEdit, onPersonalChange, onInlineTextStyle } = actions
  const id = section.instance_id
  const onRename = (title) => actions.onRenameSection(id, title)
  const onItemChange = (itemId, patch) => actions.onItemChange(id, itemId, patch)
  const onAddItem = (afterItemId) => actions.onAddItem(id, afterItemId)
  const onRemoveItem = (itemId) => actions.onRemoveItem(id, itemId)
  const onMoveItem = (itemId, direction) => actions.onMoveItem(id, itemId, direction)
  const onMoveSection = (direction) => actions.onMoveSectionDirection(id, direction)
  const onRemoveSection = () => actions.onRemoveSection(id)
  const onOpenAvatarEditor = actions.onOpenAvatarEditor
  const hint = useContext(DropHintContext)
  const dropLine = hint?.overId === `section:${id}:${pageNumber}` && <DropLine position={hint.position} />
  // regionKey: kéo vào khoảng trống của vùng thì chọn mục gần nhất trong vùng đó.
  const sortable = useSortable({ id: `section:${section.instance_id}:${pageNumber}`, data: { regionKey } })
  const style = { transform: CSS.Transform.toString(sortable.transform), transition: sortable.transition }
  const definition = getSectionDefinition(section.section_key)
  // Trang này có thể chỉ chứa một phần các nội dung của mục (mục bị chia trang);
  // vị trí lên/xuống tính trên toàn mục.
  const fullSection = document.content_json.sections.find((candidate) => candidate.instance_id === section.instance_id) || section
  const allItems = getOrderedItems(document, fullSection)
  const items = getOrderedItems(document, section)
  const locale = document.content_json.locale
  const sectionLabel = section.title || definition?.displayName || getSectionDisplayName(section.section_key, locale)
  const selected = selection?.sectionId === section.instance_id
  const sectionSelection = { sectionId: section.instance_id, itemId: null }
  const printed = section.enabled !== false && sectionHasVisibleContent(section, personal, assets)
  const sectionClass = `cv-editor-section cv-document-preview__section group/section relative mb-5 rounded-[2px] outline-none last:mb-0 ${printed ? '' : 'cv-unprinted-section'} ${sortable.isDragging ? 'opacity-35' : ''}`
  const sectionProps = {
    // Mục bị chia trang: chỉ phần đầu mang id để "định vị mục" cuộn tới đúng chỗ.
    id: !items.length || items[0].item_id === allItems[0]?.item_id ? `cv-section-${section.instance_id}` : undefined,
    ref: sortable.setNodeRef,
    tabIndex: 0,
    style,
    'data-active': selected,
    'data-section-id': section.instance_id,
    'data-section-key': section.section_key,
    onClick: (event) => {
      onSelect(sectionSelection, { openPanel: !event.target.closest?.('[contenteditable="true"],button,input,textarea,[role="combobox"]') })
    },
    onFocus: (event) => {
      if (event.currentTarget === event.target) onSelect(sectionSelection, { openPanel: false })
    },
    onKeyDown: (event) => {
      if (event.currentTarget !== event.target || !['Enter', ' '].includes(event.key)) return
      event.preventDefault()
      onSelect(sectionSelection)
    },
  }
  const nameStyle = (field) => ({ marks: inlineTextStyles?.[personalStyleId(field)], onMarksChange: (marks) => onInlineTextStyle(personalStyleId(field), marks) })

  if (section.section_key === 'nameplate') return <section {...sectionProps} aria-label="Mục CV Danh thiếp" className={sectionClass}>{dropLine}<div className={`text-2xl font-extrabold text-slate-900 ${personal.full_name ? '' : 'cv-empty-field'}`}><InlineText value={personal.full_name || ''} placeholder={getCvUiText('full_name', locale)} ariaLabel="Họ và tên inline" className="block" onCommit={(full_name) => onPersonalChange({ full_name })} registerPendingEdit={registerPendingEdit} {...nameStyle('full_name')} /></div><div className={`font-semibold text-[var(--cv-theme)] ${personal.headline ? '' : 'cv-empty-field'}`}><InlineText value={personal.headline || ''} placeholder={getCvUiText('headline', locale)} ariaLabel="Chức danh inline" className="block" onCommit={(headline) => onPersonalChange({ headline })} registerPendingEdit={registerPendingEdit} {...nameStyle('headline')} /></div></section>
  if (section.section_key === 'contact') return <section {...sectionProps} aria-label="Mục CV Thông tin liên hệ" className={`${sectionClass} text-slate-600`}>{dropLine}<ContactInputs personal={personal} locale={locale} onPersonalChange={onPersonalChange} registerPendingEdit={registerPendingEdit} inlineTextStyles={inlineTextStyles} onInlineTextStyle={onInlineTextStyle} /></section>
  if (section.section_key === 'avatar') {
    const avatar = assets?.[personal.avatar_asset_id]
    return <section {...sectionProps} aria-label="Mục CV Ảnh đại diện" className={`${sectionClass} flex justify-center`}>
      {dropLine}
      <ResizableAvatar avatar={avatar} personal={personal} locale={locale} onOpen={onOpenAvatarEditor} onSizeChange={(avatar_size_mm) => onPersonalChange({ avatar_size_mm })} />
      <SectionToolbar sortable={sortable} sectionLabel={sectionLabel} position={position} total={total} definition={definition} onMoveSection={onMoveSection} onRemoveSection={onRemoveSection} />
    </section>
  }

  const titleStyleId = `section:${section.instance_id}:title`
  return <section {...sectionProps} aria-label={`Mục CV ${section.title}`} className={sectionClass}>
    {dropLine}
    <h3 className="mb-3 border-b pb-2.5 text-sm font-bold uppercase tracking-wide text-[var(--cv-theme)]" style={{ borderColor: `${document.style_json.theme_color}55` }}><InlineText value={section.title || definition?.displayName || ''} placeholder={getCvUiText('section_title', locale)} ariaLabel={`Tiêu đề ${section.instance_id}`} className="block" onCommit={onRename} registerPendingEdit={registerPendingEdit} marks={inlineTextStyles?.[titleStyleId]} onMarksChange={(marks) => onInlineTextStyle(titleStyleId, marks)} /></h3>
    <SectionToolbar sortable={sortable} sectionLabel={sectionLabel} position={position} total={total} definition={definition} onMoveSection={onMoveSection} onRemoveSection={onRemoveSection} />
    {definition?.positionBacked && <dl className="space-y-2">{items.map((item) => <PositionDetailField key={item.item_id} item={item} sectionId={section.instance_id} locale={locale} onChange={(patch) => onItemChange(item.item_id, patch)} registerPendingEdit={registerPendingEdit} />)}</dl>}
    {!definition?.positionBacked && <SortableContext items={items.map((item) => `item:${section.instance_id}:${item.item_id}`)} strategy={verticalListSortingStrategy}><div className={section.section_key === 'skills' ? 'space-y-4' : section.section_key === 'summary' ? 'text-slate-700' : 'space-y-3'}>{items.map((item) => {
      const itemPosition = allItems.findIndex((candidate) => candidate.item_id === item.item_id)
      return <SortableItem key={item.item_id} item={item} section={section} sectionLabel={sectionLabel} locale={locale} position={itemPosition} total={allItems.length} selected={selected && selection?.itemId === item.item_id} onSelect={onSelect} onChange={(patch) => onItemChange(item.item_id, patch)} onRemove={() => onRemoveItem(item.item_id)} onMove={(direction) => onMoveItem(item.item_id, direction)} onAddAfter={() => onAddItem(item.item_id)} registerPendingEdit={registerPendingEdit} inlineTextStyles={inlineTextStyles} onInlineTextStyle={onInlineTextStyle} />
    })}</div></SortableContext>}
    {!printed && <p className="cv-unprinted-hint text-[10px] text-slate-400">Mục trống — sẽ ẩn khi xem và tải CV</p>}
    {!definition?.personalInfoBacked && !definition?.positionBacked && <Button size="xs" variant="primary" aria-label={`${getCvUiText('add_item', locale)} vào mục ${sectionLabel}`} icon={<PlusIcon />} onClick={(event) => { event.stopPropagation(); onAddItem() }} className="cv-section-add !absolute left-1/2 top-full z-10 !h-5 -translate-x-1/2 !border-emerald-600 !bg-emerald-600 !px-2 !text-[10px] !shadow-md hover:!border-emerald-700 hover:!bg-emerald-700">{getCvUiText('add_item', locale)}</Button>}
  </section>
}

// Chữ ký những gì một mục hiển thị: mục không đổi thì không render lại khi sửa chỗ
// khác (mọi hàm sửa trả về document mới nên không so được bằng tham chiếu).
function sectionRenderKey({ section, document, personal, assets, pageNumber, position, total, selection, inlineTextStyles }) {
  const id = section.instance_id
  const personalBacked = getSectionDefinition(section.section_key)?.personalInfoBacked
  const styles = Object.entries(inlineTextStyles || {}).filter(([key]) => key.startsWith(`item:${id}:`) || key === `section:${id}:title` || (personalBacked && key.startsWith('personal:')))
  const selected = selection?.sectionId === id
  return JSON.stringify([
    section,
    document.layout_json.item_orders?.[id],
    document.content_json.sections.find((candidate) => candidate.instance_id === id)?.items?.map((item) => item.item_id),
    document.content_json.locale,
    document.style_json.theme_color,
    personalBacked ? personal : null,
    section.section_key === 'avatar' ? assets?.[personal.avatar_asset_id]?.url : null,
    styles,
    pageNumber, position, total,
    selected ? selection.itemId || true : false,
  ])
}

const SortableSection = memo(SortableSectionView, (previous, next) => previous.renderKey === next.renderKey)

function EditableRegion({ region, document, pageNumber, actions, ...props }) {
  const droppable = useDroppable({ id: `region:${region.id}:${pageNumber}` })
  const hint = useContext(DropHintContext)
  const dropAtEnd = hint?.overId === `region:${region.id}:${pageNumber}`
  // Lên/xuống tính trên thứ tự đầy đủ của vùng, không theo phần nằm trên trang này.
  const regionOrder = document.layout_json.regions.find((candidate) => candidate.id === region.id)?.section_instance_ids || region.sections.map((section) => section.instance_id)
  return <div key={`${region.id}:${pageNumber}`} ref={droppable.setNodeRef} className="cv-region-body min-w-0 rounded-[2px]"><SortableContext items={region.sections.map((section) => `section:${section.instance_id}:${pageNumber}`)} strategy={verticalListSortingStrategy}>{region.sections.map((section) => {
    const sectionProps = { ...props, section, document, pageNumber, regionKey: `region:${region.id}:${pageNumber}`, position: regionOrder.indexOf(section.instance_id), total: regionOrder.length }
    return <SortableSection key={section.instance_id} {...sectionProps} actions={actions} renderKey={sectionRenderKey(sectionProps)} />
  })}</SortableContext>{dropAtEnd && <div aria-hidden="true" className="pointer-events-none mt-2 rounded-md border-2 border-dashed border-emerald-500 bg-emerald-50 py-2 text-center text-[10px] font-bold text-emerald-700">{m.common_cv_drop_region_end({ region: getRegionLabel(region.id).toLowerCase() })}</div>}</div>
}

const ACTION_NAMES = ['onSelect', 'onRenameSection', 'onItemChange', 'onAddItem', 'onRemoveItem', 'onMoveItem', 'onMoveSectionDirection', 'onRemoveSection', 'registerPendingEdit', 'onPersonalChange', 'onOpenAvatarEditor', 'onInlineTextStyle']

export default function CvEditableCanvas({ editor, zoom, selection, onSelect, onMoveItemDirection, onMoveSectionDirection, onRenameSection, onItemChange, onAddItem, onRemoveItem, onRemoveSection, onPersonalChange, onAvatarUpload, onInlineTextStyle }) {
  const rendererKey = editor.cv.template_renderer_key || editor.cv.template_version
  const personal = editor.document.content_json.personal_info || {}
  const locale = editor.document.content_json.locale
  const inlineTextStyles = editor.document.content_json.inline_text_styles || {}
  const [avatarEditorOpen, setAvatarEditorOpen] = useState(false)
  // Hàm xử lý ổn định (đọc bản mới nhất qua ref) để mục đã memo vẫn gọi đúng.
  const latestActions = useRef(null)
  useLayoutEffect(() => {
    latestActions.current = { onSelect, onRenameSection, onItemChange, onAddItem, onRemoveItem, onMoveItem: onMoveItemDirection, onMoveSectionDirection, onRemoveSection, registerPendingEdit: editor.registerPendingEdit, onPersonalChange, onOpenAvatarEditor: () => setAvatarEditorOpen(true), onInlineTextStyle }
  })
  const actions = useMemo(() => Object.fromEntries(ACTION_NAMES.map((name) => [name, (...args) => latestActions.current[name](...args)])), [])
  const historyKey = (event) => {
    if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'z') return
    event.preventDefault()
    if (event.shiftKey) editor.redo()
    else editor.undo()
  }
  const personalSelection = { sectionId: 'personal', itemId: null }
  // Chỉ tài liệu tạo trước CVT-2 (chưa có section `nameplate`) mới cần header
  // riêng; mọi layout mới đặt tên/liên hệ thành section trong vùng.
  const hasNameplate = editor.document.content_json.sections.some((section) => section.section_key === 'nameplate')
  const header = () => <header tabIndex={0} aria-label="Thông tin cá nhân trên CV" data-active={selection?.sectionId === 'personal'} onClick={() => onSelect(personalSelection)} onFocus={(event) => { if (event.currentTarget === event.target) onSelect(personalSelection, { openPanel: false }) }} onKeyDown={(event) => {
    if (event.currentTarget !== event.target || !['Enter', ' '].includes(event.key)) return
    event.preventDefault()
    onSelect(personalSelection)
  }} className="cv-editor-header mb-6 rounded-[2px] border-l-4 pl-4 outline-none transition hover:ring-1 hover:ring-[color:var(--cv-theme)] focus-within:ring-2 focus-within:ring-[color:var(--cv-theme)] data-[active=true]:ring-2 data-[active=true]:ring-[color:var(--cv-theme)]" style={{ borderColor: editor.document.style_json.theme_color }}><div className={`text-2xl font-extrabold text-slate-900 ${personal.full_name ? '' : 'cv-empty-field'}`}><InlineText value={personal.full_name || ''} placeholder={getCvUiText('full_name', locale)} ariaLabel="Họ và tên inline" className="block" onCommit={(full_name) => onPersonalChange({ full_name })} registerPendingEdit={editor.registerPendingEdit} marks={inlineTextStyles[personalStyleId('full_name')]} onMarksChange={(marks) => onInlineTextStyle(personalStyleId('full_name'), marks)} /></div><div className={`mt-1 font-semibold text-[var(--cv-theme)] ${personal.headline ? '' : 'cv-empty-field'}`}><InlineText value={personal.headline || ''} placeholder={getCvUiText('headline', locale)} ariaLabel="Chức danh inline" className="block" onCommit={(headline) => onPersonalChange({ headline })} registerPendingEdit={editor.registerPendingEdit} marks={inlineTextStyles[personalStyleId('headline')]} onMarksChange={(marks) => onInlineTextStyle(personalStyleId('headline'), marks)} /></div><div className="mt-2"><ContactInputs personal={personal} locale={locale} onPersonalChange={onPersonalChange} registerPendingEdit={editor.registerPendingEdit} inlineTextStyles={inlineTextStyles} onInlineTextStyle={onInlineTextStyle} /></div></header>

  return <><div aria-label="CV A4 có thể chỉnh sửa" onKeyDownCapture={historyKey} className="mx-auto origin-top" style={{ width: `${210 * zoom}mm` }}><div className="origin-top-left" style={{ width: '210mm', transform: `scale(${zoom})` }}><CvDocumentPreview
    document={editor.document}
    rendererKey={rendererKey}
    assets={editor.assets}
    editorChrome={false}
    pageLabelVariant="badge"
    renderHeader={hasNameplate ? undefined : header}
    renderRegion={(region, pageNumber) => <EditableRegion key={`${region.id}:${pageNumber}`} region={region} pageNumber={pageNumber} document={editor.document} personal={personal} assets={editor.assets} selection={selection} inlineTextStyles={inlineTextStyles} actions={actions} />}
  /></div></div>
  <AvatarUploadModal
    open={avatarEditorOpen}
    avatar={editor.assets?.[personal.avatar_asset_id]}
    position={personal.avatar_position}
    zoom={personal.avatar_zoom}
    onClose={() => setAvatarEditorOpen(false)}
    onAvatarUpload={onAvatarUpload}
    onComplete={({ avatar, removed, position: avatar_position, zoom: avatar_zoom }) => onPersonalChange({
      avatar_asset_id: removed ? null : (avatar?.public_id || personal.avatar_asset_id),
      avatar_position,
      avatar_zoom,
    }, avatar)}
  />
  </>
}
