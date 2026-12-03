import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { getRendererContract, paginateMeasuredProjection, projectDocumentForRenderer } from '../model/renderer-contracts'
import { getCvFontStack } from '../model/document'
import { formatPositionValue } from '../model/position-details'
import { contactValues, hasItemContent, hasValue, sectionHasVisibleContent } from '../model/visibility'
import { getCvUiText, getSectionDefinition, getSectionDisplayName } from '../model/section-registry'
import './cv-fonts.css'
import './CvDocumentPreview.css'

function RichTextContent({ value }) {
  if (!value?.content) return null
  return value.content.map((block, blockIndex) => {
    const runs = value.format === 'rich_text_v2' ? block.runs || [] : [{ text: block.text || '' }]
    const content = runs.map((run, runIndex) => {
      const marks = run.marks || {}
      const style = {
        color: marks.color,
        fontFamily: marks.font_family ? getCvFontStack(marks.font_family) : undefined,
        fontSize: marks.font_size_pt ? `${marks.font_size_pt}pt` : undefined,
        fontWeight: marks.bold ? 700 : undefined,
        fontStyle: marks.italic ? 'italic' : undefined,
        textDecoration: marks.underline ? 'underline' : undefined,
      }
      return <span key={`${blockIndex}-${runIndex}`} style={style}>{run.text}</span>
    })
    const align = block.align ? { textAlign: block.align } : undefined
    return block.type === 'bullet'
      ? <ul key={blockIndex} className="ml-4 list-disc"><li style={align}>{content}</li></ul>
      : <p key={blockIndex} className="whitespace-pre-line" style={align}>{content}</p>
  })
}

function fieldStyle(marks) {
  return {
    color: marks?.color,
    fontFamily: marks?.font_family ? getCvFontStack(marks.font_family) : undefined,
    fontSize: marks?.font_size_pt ? `${marks.font_size_pt}pt` : undefined,
    fontWeight: marks?.bold ? 700 : undefined,
    fontStyle: marks?.italic ? 'italic' : undefined,
    textDecoration: marks?.underline ? 'underline' : undefined,
    textAlign: marks?.align,
  }
}

function avatarObjectPosition(personal) {
  const rawX = Number(personal.avatar_position?.x)
  const rawY = Number(personal.avatar_position?.y)
  const x = Math.min(100, Math.max(0, Number.isFinite(rawX) ? rawX : 50))
  const y = Math.min(100, Math.max(0, Number.isFinite(rawY) ? rawY : 50))
  return `${x}% ${y}%`
}

function avatarSize(personal) {
  const rawSize = Number(personal.avatar_size_mm)
  return Math.min(80, Math.max(20, Number.isFinite(rawSize) ? rawSize : 28))
}

function avatarZoom(personal) {
  const rawZoom = Number(personal.avatar_zoom)
  return Math.min(3, Math.max(1, Number.isFinite(rawZoom) ? rawZoom : 1))
}

function PreviewContact({ personal, inlineTextStyles = {} }) {
  const fields = contactValues(personal)
  if (!fields.length) return null
  return <div className="cv-document-preview__contact text-slate-600">{fields.map((field) => <span key={field} className="min-w-0 break-words" style={fieldStyle(inlineTextStyles[`personal:${field}`])}>{personal[field]}</span>)}</div>
}

function SectionContent({ section, personal, assets, locale, inlineTextStyles = {} }) {
  if (section.section_key === 'nameplate') return <div>{personal.full_name && <div className="text-2xl font-extrabold text-slate-900" style={fieldStyle(inlineTextStyles['personal:full_name'])}>{personal.full_name}</div>}{personal.headline && <div className="font-semibold text-[var(--cv-theme)]" style={fieldStyle(inlineTextStyles['personal:headline'])}>{personal.headline}</div>}</div>
  if (section.section_key === 'contact') return <PreviewContact personal={personal} inlineTextStyles={inlineTextStyles} />
  if (section.section_key === 'avatar') {
    const avatar = assets?.[personal.avatar_asset_id]
    const size = avatarSize(personal)
    const position = avatarObjectPosition(personal)
    return avatar?.url ? <div className="mx-auto overflow-hidden rounded-full" style={{ width: `${size}mm`, height: `${size}mm` }}><img src={avatar.url} alt={getCvUiText('upload_avatar', locale)} className="h-full w-full object-cover" style={{ objectPosition: position, transform: `scale(${avatarZoom(personal)})`, transformOrigin: position }} /></div> : null
  }
  const itemAttribute = (item) => `${section.instance_id}:${item.item_id}`
  // Định dạng ô ngắn (đậm, nghiêng, cỡ chữ…) đặt trong editor phải ra cả bản in.
  const styleOf = (item, field) => fieldStyle(inlineTextStyles[`item:${section.instance_id}:${item.item_id}:${field}`])
  const dates = (item, Tag = 'div') => (item.start_date || item.end_date) && <Tag className="text-slate-600">{item.start_date && <span style={styleOf(item, 'start_date')}>{item.start_date}</span>}{item.start_date && item.end_date && ' – '}{item.end_date && <span style={styleOf(item, 'end_date')}>{item.end_date}</span>}</Tag>
  if (section.section_key === 'summary') return <div className="text-slate-700">{section.items.map((item) => hasValue(item.description) ? <div key={item.item_id} data-cv-item-id={itemAttribute(item)}><RichTextContent value={item.description} /></div> : <p key={item.item_id} data-cv-item-id={itemAttribute(item)} style={styleOf(item, 'value')}>{item.value}</p>)}</div>
  if (section.section_key === 'experience') return <div className="space-y-3">{section.items.filter(hasItemContent).map((item) => <div key={item.item_id} data-cv-item-id={itemAttribute(item)}>{dates(item)}{item.role && <div className="font-semibold text-slate-800" style={styleOf(item, 'role')}>{item.role}</div>}{item.company && <div className="text-slate-600" style={styleOf(item, 'company')}>{item.company}</div>}<div className="mt-1 text-slate-700">{hasValue(item.description) ? <RichTextContent value={item.description} /> : item.value}</div></div>)}</div>
  if (section.section_key === 'skills') return <div className="space-y-4">{section.items.filter((item) => item.name || item.value).map((item) => {
    const level = Math.min(5, Math.max(0, Number(item.level) || 0))
    return <div key={item.item_id} data-cv-item-id={itemAttribute(item)} className="flex items-start justify-between gap-3"><span className="min-w-0 break-words text-slate-700" style={styleOf(item, item.name ? 'name' : 'value')}>{item.name || item.value}</span>{level > 0 && <span className="mt-1 flex shrink-0 gap-0.5" aria-label={`Mức độ ${level} trên 5`}>{[1, 2, 3, 4, 5].map((number) => <span key={number} className={`h-1.5 w-3 rounded-full ${number <= level ? 'bg-[var(--cv-theme)]' : 'bg-slate-200'}`} />)}</span>}</div>
  })}</div>
  if (section.section_key === 'position_details') return <dl className="space-y-2">{section.items.filter(formatPositionValue).map((item) => <div key={item.item_id} data-cv-item-id={itemAttribute(item)}><dt className="text-xs font-semibold text-slate-500">{item.label}</dt><dd className="break-words text-slate-700">{formatPositionValue(item)}</dd></div>)}</dl>
  const headingField = (item) => ['name', 'degree', 'title'].find((field) => item[field])
  const subField = (item) => ['institution', 'issuer', 'organization', 'role'].find((field) => item[field])
  return <div className="space-y-3">{section.items.filter(hasItemContent).map((item) => {
    const heading = headingField(item)
    const sub = subField(item)
    return <div key={item.item_id} data-cv-item-id={itemAttribute(item)}>{dates(item, 'p')}{(heading || item.value) && <p className="font-semibold text-slate-800" style={styleOf(item, heading || 'value')}>{heading ? item[heading] : item.value}</p>}{heading && item.value && <p className="break-words text-slate-600" style={styleOf(item, 'value')}>{item.value}</p>}{sub && <p className="text-slate-600" style={styleOf(item, sub)}>{item[sub]}</p>}<div className="text-slate-700">{hasValue(item.description) ? <RichTextContent value={item.description} /> : null}</div></div>
  })}</div>
}

function PreviewSection({ section, themeColor, personal, assets, locale, inlineTextStyles }) {
  if (!section.enabled || !sectionHasVisibleContent(section, personal, assets)) return null
  const definition = getSectionDefinition(section.section_key)
  return <section data-section-id={section.instance_id} data-section-key={section.section_key} className="cv-document-preview__section mb-5 break-inside-avoid last:mb-0">{!definition?.personalInfoBacked && <h3 className="mb-3 border-b pb-2.5 text-sm font-bold uppercase tracking-wide" style={{ color: themeColor, borderColor: `${themeColor}55`, textAlign: inlineTextStyles?.[`section:${section.instance_id}:title`]?.align }}><span style={fieldStyle(inlineTextStyles?.[`section:${section.instance_id}:title`])}>{section.title || getSectionDisplayName(section.section_key, locale)}</span></h3>}<SectionContent section={section} personal={personal} assets={assets} locale={locale} inlineTextStyles={inlineTextStyles} /></section>
}

function regionClassName(region) {
  return ['cv-region', `cv-region--${region.tone || 'plain'}`, region.arrange === 'inline' ? 'cv-region--inline' : ''].join(' ')
}

// Hàng cuối là thân CV (nội dung chảy sang trang sau); các hàng trên chỉ ở trang 1.
function RegionRows({ regions, document, assets, renderRegion, pageNumber }) {
  const personal = document.content_json.personal_info || {}
  const rows = [...new Set(regions.map((region) => region.row ?? 0))].sort((left, right) => left - right)
  const bodyRow = rows.at(-1)
  return rows.map((row) => {
    const rowRegions = regions.filter((region) => (region.row ?? 0) === row)
    if (row !== bodyRow && pageNumber !== 1) return null
    return <div key={row} data-cv-row={row === bodyRow ? 'body' : 'top'} className="cv-row grid" style={{ gridTemplateColumns: rowRegions.map((region) => `${region.widthPercent || 100}fr`).join(' ') }}>{rowRegions.map((region) => <div key={region.id} data-cv-region={region.id} className={regionClassName(region)}>{renderRegion
      ? renderRegion(region, pageNumber)
      : region.sections.map((section) => <PreviewSection key={section.instance_id} section={section} themeColor={document.style_json.theme_color} personal={personal} assets={assets} locale={document.content_json.locale} inlineTextStyles={document.content_json.inline_text_styles} />)}</div>)}</div>
  })
}

// Tài liệu tạo trước CVT-2 không có section `nameplate` (layout cũ tự vẽ khối tên);
// vẫn hiển thị khối tên để version và snapshot ứng tuyển bất biến không mất tên.
function LegacyNameBlock({ document, assets }) {
  const { content_json, style_json } = document
  const personal = content_json.personal_info || {}
  if (content_json.sections.some((section) => section.section_key === 'nameplate')) return null
  if (!sectionHasVisibleContent({ section_key: 'nameplate' }, personal, assets) && contactValues(personal).length === 0) return null
  return <header data-cv-row="top" className="mb-6 border-l-4 pl-4" style={{ borderColor: style_json.theme_color }}>
    {personal.full_name && <h2 className="text-2xl font-extrabold text-slate-900" style={fieldStyle(content_json.inline_text_styles?.['personal:full_name'])}>{personal.full_name}</h2>}
    {personal.headline && <p className="mt-1 font-semibold" style={{ ...fieldStyle(content_json.inline_text_styles?.['personal:headline']), color: content_json.inline_text_styles?.['personal:headline']?.color || style_json.theme_color }}>{personal.headline}</p>}
    <div className="mt-2"><PreviewContact personal={personal} inlineTextStyles={content_json.inline_text_styles} /></div>
  </header>
}

// Cỡ chữ gốc của trang CV là giá trị tuyệt đối: trước đây `em` theo phần tử cha nên
// builder (cha 14px) và trang in PDF (body 16px) ra hai cỡ chữ khác nhau, PDF to hơn
// ~14% và ngắt dòng/ngắt trang khác builder. 14px là cỡ ứng viên vẫn thấy khi soạn.
const CV_BASE_FONT_PX = 14

function A4Page({ page, document, contract, assets, renderRegion, renderHeader, pageAriaLabel, pageLabelVariant, editable = false, measureOnly = false }) {
  const { style_json } = document
  const background = assets?.[style_json.background_asset_id]
  const pageMargin = Math.min(16, Math.max(5, Number(document.layout_json?.page?.margin_mm) || 10))
  // Trang trong editor không cắt nội dung: ngắt trang lấy từ bản in (lớp đo), ô
  // trống đang hiện để điền có thể làm trang dài tạm thời nhưng không mất chữ.
  const sizing = editable ? 'min-h-[297mm] overflow-visible' : 'h-[297mm] overflow-hidden'

  return (
    <div className="cv-document-preview__page-wrap relative mb-5">
      {pageLabelVariant !== 'none' && <p className={`cv-document-preview__page-label text-xs font-semibold ${pageLabelVariant === 'badge' ? 'absolute -left-3 bottom-2 z-10 rounded-sm bg-emerald-400 px-1.5 py-0.5 text-white' : 'mb-1 text-center text-slate-500'}`}>Trang {page.number}</p>}
      <article
        aria-label={measureOnly ? undefined : pageAriaLabel?.(page.number) || `Xem trước CV ${contract.key} trang ${page.number}`}
        data-cv-page={page.number}
        data-cv-variant={contract.variant}
        className={`cv-document-preview__page relative mx-auto flex w-[210mm] flex-col bg-white shadow-lg ${sizing}`}
        style={{ padding: `${pageMargin}mm`, fontFamily: getCvFontStack(style_json.font_family), fontSize: `${CV_BASE_FONT_PX * (Number(style_json.font_scale) || 1)}px`, lineHeight: style_json.line_height, backgroundImage: background?.url ? `url(${background.url})` : undefined, backgroundSize: 'cover', '--cv-theme': style_json.theme_color, '--cv-page-margin': `${pageMargin}mm` }}
      >
        {page.number === 1 && (renderHeader ? renderHeader(page.number) : <LegacyNameBlock document={document} assets={assets} />)}
        <RegionRows regions={page.regions} document={document} assets={assets} renderRegion={renderRegion} pageNumber={page.number} />
      </article>
    </div>
  )
}

function margin(element, edge) {
  return Number.parseFloat(globalThis.getComputedStyle(element)[edge]) || 0
}

// Tailwind 4 đặt khoảng cách `space-y-*` ở margin dưới: cộng cả hai phía.
function outerHeight(element) {
  return element.offsetHeight + margin(element, 'marginTop') + margin(element, 'marginBottom')
}

function measureLayout(root, projection, paginateItems) {
  const firstPage = root.querySelector('[data-cv-page="1"]')
  // jsdom/đang ẩn: không có layout (clientHeight = 0) → để bộ chia trang ước lượng.
  if (!firstPage?.clientHeight) return { sections: {}, items: {}, page: undefined, reserved: 0 }
  // Section cuối vùng không có margin (`last:mb-0`): cộng cùng một khoảng cách
  // cho mọi section để chiều cao không đổi khi section chuyển trang.
  const sectionElements = [...root.querySelectorAll('[data-section-id]')]
  const gap = Math.max(0, ...sectionElements.map((element) => margin(element, 'marginBottom')))
  // Section không có trong DOM là section bản in ẩn (trống): cao 0.
  const sections = Object.fromEntries(projection.regions.flatMap((region) => region.sections.map((section) => [section.instance_id, 0])))
  for (const element of sectionElements) {
    sections[element.dataset.sectionId] = (sections[element.dataset.sectionId] || 0) + Math.ceil(element.offsetHeight + gap)
  }
  // Sức chứa đo trên chính trang A4 (cùng hệ toạ độ với section, đúng cả khi
  // preview bị thu phóng); phần trên thân CV ở trang 1 được trừ ra.
  const firstBody = firstPage.querySelector('[data-cv-row="body"]')
  const padding = Number.parseFloat(globalThis.getComputedStyle(firstPage).paddingTop) || 0
  return {
    sections,
    items: paginateItems ? Object.fromEntries([...root.querySelectorAll('[data-cv-item-id]')].map((element) => [element.dataset.cvItemId, Math.ceil(outerHeight(element))])) : {},
    page: Math.floor(firstPage.clientHeight - 2 * padding) - 4,
    // Hàng thân tràn mép (lề âm) có offsetTop < lề trang: không có gì chiếm chỗ.
    reserved: firstBody ? Math.max(0, Math.ceil(firstBody.offsetTop - padding)) : 0,
  }
}

// Đo → chia trang → đo lại phải hội tụ. Nếu chiều cao đo được vẫn phụ thuộc vị trí
// trên trang, hai cách chia trang có thể đổi qua lại mãi; dừng sau vài lượt đổi
// của cùng một document thay vì lặp tới khi React ném lỗi #185 (trắng trang).
const MAX_MEASUREMENT_CHANGES = 12

export default function CvDocumentPreview({ document, rendererKey, assets = {}, renderRegion, renderHeader, pageAriaLabel, className = '', paginateItems = true, editorChrome = true, pageLabelVariant = 'heading' }) {
  const projection = useMemo(() => projectDocumentForRenderer(document, rendererKey), [document, rendererKey])
  const contract = getRendererContract(rendererKey)
  const previewRef = useRef(null)
  const printLayerRef = useRef(null)
  const changes = useRef({ document: null, count: 0, last: '' })
  const [measurements, setMeasurements] = useState({ sections: {}, items: {} })
  // Editor (renderRegion) chia trang theo đúng markup của bản in/PDF, dựng ẩn ở
  // lớp đo, để số trang và điểm ngắt trong builder trùng với file xuất ra. Chỉ bật
  // khi trình duyệt có layout thật (jsdom: clientHeight = 0).
  const editable = Boolean(renderRegion)
  const [hasLayout, setHasLayout] = useState(false)
  const measureFromPrintLayer = editable && hasLayout
  const pages = useMemo(() => paginateMeasuredProjection(projection, measurements, { page: measurements.page, firstPageReserved: measurements.reserved }), [measurements, projection])
  useLayoutEffect(() => {
    const preview = previewRef.current
    if (!preview) return undefined
    const measure = () => {
      if (editable && !hasLayout) {
        if (preview.querySelector('[data-cv-page="1"]')?.clientHeight) setHasLayout(true)
      }
      const root = measureFromPrintLayer ? printLayerRef.current : preview
      if (!root) return
      const next = measureLayout(root, projection, paginateItems)
      const tracker = changes.current
      if (tracker.document !== document) Object.assign(tracker, { document, count: 0, last: '' })
      const serialized = JSON.stringify(next)
      if (serialized === tracker.last || tracker.count >= MAX_MEASUREMENT_CHANGES) return
      Object.assign(tracker, { count: tracker.count + 1, last: serialized })
      setMeasurements(next)
    }
    measure()
    // Đo ở khung hình sau: setState ngay trong callback gây cảnh báo "ResizeObserver loop".
    let frame = 0
    const Observer = globalThis.ResizeObserver
    const observer = Observer ? new Observer(() => {
      globalThis.cancelAnimationFrame?.(frame)
      frame = globalThis.requestAnimationFrame ? globalThis.requestAnimationFrame(measure) : measure()
    }) : null
    observer?.observe(preview)
    if (printLayerRef.current) observer?.observe(printLayerRef.current)
    const fonts = globalThis.document.fonts
    fonts?.ready?.then(measure)
    // Font về muộn (đổi font lần đầu) vẫn đo lại; `ready` chỉ chờ font đang tải.
    fonts?.addEventListener?.('loadingdone', measure)
    return () => {
      observer?.disconnect()
      globalThis.cancelAnimationFrame?.(frame)
      fonts?.removeEventListener?.('loadingdone', measure)
    }
  }, [document, editable, hasLayout, measureFromPrintLayer, pages.length, paginateItems, projection])
  return (
    <div ref={previewRef} className={`cv-document-preview ${editorChrome ? 'overflow-auto rounded-xl bg-slate-200 p-3 shadow-inner' : 'overflow-visible bg-transparent p-0'} ${className}`}>
      {pages.map((page) => <A4Page key={page.number} page={page} document={document} contract={contract} assets={assets} renderRegion={renderRegion} renderHeader={renderHeader} pageAriaLabel={pageAriaLabel} pageLabelVariant={pageLabelVariant} editable={editable} />)}
      {measureFromPrintLayer && <div ref={printLayerRef} aria-hidden="true" inert className="cv-document-preview__print-layer">
        {pages.map((page) => <A4Page key={page.number} page={page} document={document} contract={contract} assets={assets} pageLabelVariant="none" measureOnly />)}
      </div>}
    </div>
  )
}
