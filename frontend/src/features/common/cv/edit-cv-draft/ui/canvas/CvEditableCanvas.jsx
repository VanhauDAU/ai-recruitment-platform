import { ArrowDownIcon, ArrowUpIcon, GripVerticalIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import { useDroppable } from '@dnd-kit/core'
import { memo, useContext, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { CONTACT_FIELDS, CvDocumentPreview, getCvUiText, getOrderedItems, getSectionDefinition, getSectionDisplayName, sectionHasVisibleContent } from '@/entities/cv/cv'
import './editor-canvas.css'
import { DropHintContext } from '../../model/drop-hint'
import { getRegionLabel } from '../../model/region-labels'
import CanvasActionButton from './CanvasActionButton'
import InlineText from './InlineText'
import PositionDetailField from './PositionDetailField'
import ResizableAvatar from './ResizableAvatar'
import SortableItem from './SortableItem'
import AvatarUploadModal from './AvatarUploadModal'
import { m } from '@/shared/config/i18n'
import { Button, Tooltip } from '@/shared/ui/core'

function personalStyleId(field) {
  return `personal:${field}`
}

function ContactInputs({ personal, locale, onPersonalChange, registerPendingEdit, inlineTextStyles, onInlineTextStyle }) {
  return <div className="cv-contact-list text-slate-600">{CONTACT_FIELDS.map((field) => <div key={field} className={`min-w-0 break-words ${personal[field] ? '' : 'cv-empty-field'}`}><InlineText value={personal[field] || ''} placeholder={getCvUiText(field, locale)} ariaLabel={`${getCvUiText(field, locale)} inline`} className="block" onCommit={(value) => onPersonalChange({ [field]: value })} registerPendingEdit={registerPendingEdit} marks={inlineTextStyles?.[personalStyleId(field)]} onMarksChange={(marks) => onInlineTextStyle(personalStyleId(field), marks)} /></div>)}</div>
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
