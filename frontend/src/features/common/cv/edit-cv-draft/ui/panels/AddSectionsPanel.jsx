import { ChevronRightIcon, GripVerticalIcon, PlusIcon } from 'lucide-react'
import { useDraggable } from '@dnd-kit/core'
import { useState } from 'react'
import { getSectionDisplayName } from '@/entities/cv/cv'
import { m } from '@/shared/config/i18n'
import { Button, Input } from '@/shared/ui/core'
import { getRegionLabel } from '../../model/region-labels'

const SECTION_HINTS = {
  summary: m.common_cv_section_hint_summary,
  experience: m.common_cv_section_hint_experience,
  education: m.common_cv_section_hint_education,
  skills: m.common_cv_section_hint_skills,
  projects: m.common_cv_section_hint_projects,
  certifications: m.common_cv_section_hint_certifications,
  languages: m.common_cv_section_hint_languages,
  awards: m.common_cv_section_hint_awards,
  activities: m.common_cv_section_hint_activities,
  references: m.common_cv_section_hint_references,
  interests: m.common_cv_section_hint_interests,
  portfolio: m.common_cv_section_hint_portfolio,
  publications: m.common_cv_section_hint_publications,
  avatar: m.common_cv_section_hint_avatar,
}

// Một dòng mục có sẵn: kéo cả dòng (tay nắm ⠿) vào CV, hoặc bấm "Thêm" để chèn
// ngay sau mục đang chọn. Nút "Thêm" tách riêng để bấm không bị hiểu thành kéo.
function SectionRow({ sectionKey, locale, onAdd }) {
  const draggable = useDraggable({ id: `new:${sectionKey}` })
  const name = getSectionDisplayName(sectionKey, locale)
  return <li ref={draggable.setNodeRef} className={`flex items-center gap-2 py-2 pl-1 pr-2 transition ${draggable.isDragging ? 'opacity-40' : ''}`}>
    <button type="button" aria-label={m.common_cv_add_drag_label({ name })} className="flex h-9 w-6 shrink-0 cursor-grab touch-none items-center justify-center rounded text-slate-400 hover:bg-slate-100 hover:text-slate-700 active:cursor-grabbing" {...draggable.attributes} {...draggable.listeners}><GripVerticalIcon /></button>
    <div className="min-w-0 flex-1 cursor-grab touch-none active:cursor-grabbing" {...draggable.listeners}>
      <p className="truncate text-sm font-semibold text-slate-800">{name}</p>
      {SECTION_HINTS[sectionKey] && <p className="truncate text-xs text-slate-500">{SECTION_HINTS[sectionKey]()}</p>}
    </div>
    <Button size="xs" aria-label={m.common_cv_add_button_label({ name })} icon={<PlusIcon />} onClick={() => onAdd(sectionKey)} className="shrink-0">{m.common_cv_add_button()}</Button>
  </li>
}

export default function AddSectionsPanel({ locale, availableKeys, sections, onAdd, onAddCustom, onLocate }) {
  const [customTitle, setCustomTitle] = useState('')
  const standardKeys = availableKeys.filter((key) => key !== 'custom')
  const addCustom = () => {
    if (!customTitle.trim()) return
    onAddCustom(customTitle.trim())
    setCustomTitle('')
  }
  // Mục trên CV nhóm theo cột/vùng theo đúng thứ tự trên CV.
  const groups = []
  for (const { section, regionId } of sections) {
    const key = regionId || 'hidden'
    let group = groups.find((candidate) => candidate.key === key)
    if (!group) groups.push(group = { key, label: regionId ? getRegionLabel(regionId) : m.common_cv_add_current_hidden(), sections: [] })
    group.sections.push(section)
  }
  return <div className="space-y-5">
    <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs leading-5 text-emerald-800">{m.common_cv_add_how()}</p>
    <section>
      <h3 className="mb-2 text-sm font-bold text-slate-800">{m.common_cv_add_standard_title()}</h3>
      {standardKeys.length
        ? <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">{standardKeys.map((key) => <SectionRow key={key} sectionKey={key} locale={locale} onAdd={onAdd} />)}</ul>
        : <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-500">{m.common_cv_add_standard_empty()}</p>}
    </section>
    <section>
      <h3 className="text-sm font-bold text-slate-800">{m.common_cv_add_custom_title()}</h3>
      <p className="mb-2 text-xs text-slate-500">{m.common_cv_add_custom_hint()}</p>
      <div className="flex gap-2">
        <Input aria-label={m.common_cv_add_custom_label()} value={customTitle} placeholder={m.common_cv_add_custom_placeholder()} onChange={(event) => setCustomTitle(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') addCustom() }} />
        <Button aria-label={m.common_cv_add_custom_button_label()} variant="primary" icon={<PlusIcon />} disabled={!customTitle.trim()} onClick={addCustom}>{m.common_cv_add_button()}</Button>
      </div>
    </section>
    <section>
      <h3 className="text-sm font-bold text-slate-800">{m.common_cv_add_current_title()}</h3>
      <p className="mb-2 text-xs text-slate-500">{m.common_cv_add_current_hint()}</p>
      <div className="space-y-3">{groups.map((group) => <div key={group.key}>
        <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-slate-400">{group.label}</p>
        <ol className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">{group.sections.map((section, index) => {
          const name = section.title || getSectionDisplayName(section.section_key, locale)
          return <li key={section.instance_id}><button type="button" aria-label={m.common_cv_add_locate_label({ name })} onClick={() => onLocate(section.instance_id)} className="flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left text-sm transition hover:bg-emerald-50">
            <span className="w-4 shrink-0 text-xs tabular-nums text-slate-400">{index + 1}</span>
            <span className="min-w-0 flex-1 truncate font-medium text-slate-700">{name}</span>
            <ChevronRightIcon className="shrink-0 text-slate-300" aria-hidden="true" />
          </button></li>
        })}</ol>
      </div>)}</div>
    </section>
  </div>
}
