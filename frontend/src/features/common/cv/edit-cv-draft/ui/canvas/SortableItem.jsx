import { ArrowDownIcon, ArrowUpIcon, GripVerticalIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { getCvUiText, hasItemContent } from '@/entities/cv/cv'
import { EDUCATION_LEVEL_LABELS } from '@/entities/job/job'
import { Combobox, Tooltip } from '@/shared/ui/core'
import CanvasActionButton from './CanvasActionButton'
import InlineText from './InlineText'
import RichTextArea from './RichTextArea'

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

// Một nội dung (item) của mục trên canvas: các ô sửa tại chỗ theo đúng bố cục bản in,
// tay kéo và thanh thao tác lên/xuống/xóa/thêm.
export default function SortableItem({ item, section, sectionLabel, locale, position, total, selected, onSelect, onChange, onRemove, onMove, onAddAfter, registerPendingEdit, inlineTextStyles, onInlineTextStyle }) {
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
