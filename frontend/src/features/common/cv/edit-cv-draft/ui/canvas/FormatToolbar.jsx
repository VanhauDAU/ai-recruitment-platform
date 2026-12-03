import { useEffect, useId, useRef, useState } from 'react'
import { AlignCenterIcon, AlignJustifyIcon, AlignLeftIcon, AlignRightIcon, BoldIcon, ChevronDownIcon, ItalicIcon, ListIcon, MinusIcon, PlusIcon, UnderlineIcon } from 'lucide-react'
import { CV_FONT_FAMILIES, getCvFontStack } from '@/entities/cv/cv'
import { m } from '@/shared/config/i18n'
import { Popover } from '@/shared/ui/core'
import { getFormatTarget, holdFormatTarget, isFormatToolbarFocus, registerFormatToolbar, useFormatTarget } from '../../model/format-target'

const MIN_SIZE = 8
const MAX_SIZE = 32
const ALIGN_OPTIONS = [
  { value: 'left', icon: <AlignLeftIcon />, label: m.common_cv_format_align_left },
  { value: 'center', icon: <AlignCenterIcon />, label: m.common_cv_format_align_center },
  { value: 'right', icon: <AlignRightIcon />, label: m.common_cv_format_align_right },
  { value: 'justify', icon: <AlignJustifyIcon />, label: m.common_cv_format_align_justify },
]
const CUSTOM_COLOR_HOLDER = 'custom-color'
const PRESET_COLORS = ['#1F2937', '#475569', '#94A3B8', '#B91C1C', '#C2410C', '#047857', '#0E7490', '#1D4ED8', '#6D28D9']

// Bấm nút trên thanh không được lấy focus/vùng chọn khỏi ô chữ đang sửa.
const keepSelection = (event) => event.preventDefault()

function ToolButton({ label, pressed, disabled, onClick, children, className = '' }) {
  return <button type="button" aria-label={label} title={label} aria-pressed={pressed} disabled={disabled} onMouseDown={keepSelection} onClick={onClick} className={`flex h-7 min-w-7 cursor-pointer items-center justify-center rounded-md px-1 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40 aria-pressed:bg-[color:var(--format-accent)] aria-pressed:text-white ${className}`}>{children}</button>
}

// Popover giữ đích định dạng trong lúc mở (nội dung nằm ở portal, ngoài thanh).
function HoldingPopover({ trigger, label, children, width }) {
  const holder = useId()
  const [open, setOpen] = useState(false)
  const change = (next) => {
    holdFormatTarget(holder, next)
    setOpen(next)
  }
  useEffect(() => () => holdFormatTarget(holder, false), [holder])
  return <Popover open={open} onOpenChange={change} trigger={trigger} title={label} width={width}>{children(() => change(false))}</Popover>
}

function FontSizeControl({ value, disabled, onChange }) {
  // Cha đặt key theo cỡ chữ hiện tại nên bản nháp tự về giá trị mới sau khi áp.
  const [draft, setDraft] = useState(String(value))
  const apply = (next) => {
    const size = Math.min(MAX_SIZE, Math.max(MIN_SIZE, Math.round(Number(next))))
    if (Number.isFinite(size)) onChange(size)
  }
  return <div className="flex items-center rounded-md border border-slate-200">
    <ToolButton label={m.common_cv_format_size_down()} disabled={disabled || value <= MIN_SIZE} onClick={() => apply(value - 1)}><MinusIcon /></ToolButton>
    <input
      aria-label={m.common_cv_format_size()}
      inputMode="numeric"
      disabled={disabled}
      value={disabled ? '' : draft}
      onChange={(event) => setDraft(event.target.value.replace(/[^\d]/g, '').slice(0, 2))}
      // Chỉ áp khi Enter: gõ "14" không áp "1" giữa chừng; rời ô thì trả lại giá trị cũ.
      onKeyDown={(event) => {
        if (event.key === 'Enter') { event.preventDefault(); apply(draft) }
        if (event.key === 'Escape') setDraft(String(value))
      }}
      onBlur={() => setDraft(String(value))}
      className="h-7 w-8 border-x border-slate-200 bg-transparent text-center text-xs tabular-nums text-slate-800 outline-none focus:bg-slate-50"
    />
    <ToolButton label={m.common_cv_format_size_up()} disabled={disabled || value >= MAX_SIZE} onClick={() => apply(value + 1)}><PlusIcon /></ToolButton>
  </div>
}

export default function FormatToolbar({ className = '', style }) {
  const target = useFormatTarget()
  const rootRef = useRef(null)
  const customColorRef = useRef(null)
  useEffect(() => {
    registerFormatToolbar(rootRef.current)
    return () => registerFormatToolbar(null)
  }, [])
  const disabled = !target
  const marks = target?.marks || {}
  const fontFamily = marks.font_family || target?.defaults?.font_family || 'Roboto'
  const fontSize = Number(marks.font_size_pt || target?.defaults?.font_size_pt || 11)
  const color = /^#[0-9a-f]{6}$/i.test(marks.color || '') ? marks.color : (target?.defaults?.color || '#1F2937')
  // Hộp chọn màu của trình duyệt bắn `input` liên tục khi kéo: chỉ áp một lần ở `change`.
  // Ô màu luôn nằm trong thanh (không trong popover) để còn nhận `change` sau khi đóng.
  useEffect(() => {
    const input = customColorRef.current
    const commit = () => getFormatTarget()?.onMark('color', input.value.toUpperCase())
    input?.addEventListener('change', commit)
    return () => input?.removeEventListener('change', commit)
  }, [])
  const openCustomColor = () => {
    const input = customColorRef.current
    if (!input) return
    input.value = color
    holdFormatTarget(CUSTOM_COLOR_HOLDER, true)
    const release = () => {
      holdFormatTarget(CUSTOM_COLOR_HOLDER, false)
      globalThis.document.removeEventListener('pointerdown', release, true)
    }
    globalThis.document.addEventListener('pointerdown', release, true)
    input.click()
  }
  // Rời thanh mà không quay lại ô chữ (bấm ra ngoài): đóng đích định dạng.
  const leaveWhenFocusOutside = () => globalThis.requestAnimationFrame?.(() => {
    const current = getFormatTarget()
    const active = globalThis.document.activeElement
    if (!current || isFormatToolbarFocus(active) || current.element?.contains(active)) return
    current.onLeave?.()
  })

  return <div ref={rootRef} role="toolbar" aria-label={m.common_cv_format_toolbar()} data-format-toolbar onBlurCapture={leaveWhenFocusOutside} className={`relative flex h-10 items-center gap-1 overflow-x-auto rounded-lg border border-slate-200 bg-white px-1.5 shadow-sm [--format-accent:#059669] ${className}`} style={style}>
    <HoldingPopover label={m.common_cv_format_font()} width={200} trigger={<button type="button" aria-label={m.common_cv_format_font()} disabled={disabled} onMouseDown={keepSelection} className="flex h-7 w-32 shrink-0 cursor-pointer items-center justify-between gap-1 rounded-md border border-slate-200 px-2 text-xs text-slate-800 disabled:cursor-not-allowed disabled:opacity-40" style={{ fontFamily: getCvFontStack(fontFamily) }}><span className="truncate">{disabled ? 'Font' : fontFamily}</span><ChevronDownIcon className="shrink-0 text-slate-400" /></button>}>
      {(close) => <div className="flex flex-col py-1">{CV_FONT_FAMILIES.map((font) => <button key={font} type="button" onMouseDown={keepSelection} onClick={() => { close(); target?.onMark('font_family', font) }} aria-pressed={font === fontFamily} className="cursor-pointer rounded-md px-3 py-1.5 text-left text-sm hover:bg-slate-100 aria-pressed:font-semibold aria-pressed:text-emerald-700" style={{ fontFamily: getCvFontStack(font) }}>{font}</button>)}</div>}
    </HoldingPopover>
    <FontSizeControl key={fontSize} value={fontSize} disabled={disabled} onChange={(size) => target?.onMark('font_size_pt', size)} />
    <HoldingPopover label={m.common_cv_format_color()} width={196} trigger={<button type="button" aria-label={m.common_cv_format_color()} disabled={disabled} onMouseDown={keepSelection} className="flex h-7 w-7 shrink-0 cursor-pointer flex-col items-center justify-center rounded-md hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"><span className="text-xs font-bold leading-none text-slate-700">A</span><span className="mt-0.5 h-1 w-4 rounded-full" style={{ background: color }} /></button>}>
      {(close) => <div className="grid grid-cols-5 gap-1.5 p-1">
        {PRESET_COLORS.map((preset) => <button key={preset} type="button" aria-label={m.common_cv_format_color_preset({ color: preset })} aria-pressed={preset === color.toUpperCase()} onMouseDown={keepSelection} onClick={() => { close(); target?.onMark('color', preset) }} className="h-7 w-7 cursor-pointer rounded-md border border-slate-200 aria-pressed:ring-2 aria-pressed:ring-emerald-500 aria-pressed:ring-offset-1" style={{ background: preset }} />)}
        <button type="button" aria-label={m.common_cv_format_color_custom()} title={m.common_cv_format_color_custom()} onMouseDown={keepSelection} onClick={() => { close(); openCustomColor() }} className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-dashed border-slate-300 text-slate-500 hover:bg-slate-50"><PlusIcon /></button>
      </div>}
    </HoldingPopover>
    <span className="mx-0.5 h-5 w-px shrink-0 bg-slate-200" aria-hidden="true" />
    <ToolButton label={m.common_cv_format_bold()} pressed={Boolean(marks.bold)} disabled={disabled} onClick={() => target?.onToggle('bold')}><BoldIcon /></ToolButton>
    <ToolButton label={m.common_cv_format_italic()} pressed={Boolean(marks.italic)} disabled={disabled} onClick={() => target?.onToggle('italic')}><ItalicIcon /></ToolButton>
    <ToolButton label={m.common_cv_format_underline()} pressed={Boolean(marks.underline)} disabled={disabled} onClick={() => target?.onToggle('underline')}><UnderlineIcon /></ToolButton>
    {target?.onBullets && <ToolButton label={m.common_cv_format_bullets()} onClick={() => target.onBullets()}><ListIcon /></ToolButton>}
    <span className="mx-0.5 h-5 w-px shrink-0 bg-slate-200" aria-hidden="true" />
    {ALIGN_OPTIONS.map((option) => <ToolButton key={option.value} label={option.label()} pressed={!disabled && (target.align || 'left') === option.value} disabled={disabled || !target.onAlign} onClick={() => target?.onAlign?.(option.value)}>{option.icon}</ToolButton>)}
    <input ref={customColorRef} type="color" tabIndex={-1} aria-hidden="true" className="pointer-events-none absolute h-0 w-0 opacity-0" />
    {disabled && <span className="ml-1 truncate text-xs text-slate-400">{m.common_cv_format_idle_hint()}</span>}
    {target?.kind === 'rich' && !target.hasSelection && <span className="ml-1 truncate text-xs text-slate-400">{m.common_cv_format_selection_hint()}</span>}
  </div>
}
