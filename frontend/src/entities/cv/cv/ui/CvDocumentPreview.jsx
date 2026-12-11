import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { getRendererContract, projectDocumentForRenderer } from '../model/renderer-contracts'
import { buildPages, estimatePageCuts } from '../model/page-flow'
import { isInsideRichTextBlock, sliceRichText } from '../model/rich-text'
import { getCvFontStack } from '../model/document'
import { focusSignature, measurePageCuts } from './page-flow-measure'
import { formatPositionValue } from '../model/position-details'
import { contactValues, hasItemContent, hasValue, sectionHasVisibleContent } from '../model/visibility'
import { getCvUiText, getSectionDefinition, getSectionDisplayName } from '../model/section-registry'
import './cv-fonts.css'
import './CvDocumentPreview.css'

// `slice`: phần mô tả nằm trên trang này khi một nội dung dài được chia qua hai trang.
function RichTextContent({ value, slice }) {
  if (!value?.content) return null
  const shown = slice ? sliceRichText(value, slice.start, slice.end ?? undefined) : value
  const continued = Boolean(slice?.start) && isInsideRichTextBlock(value, slice.start)
  let offset = 0
  return shown.content.map((block, blockIndex) => {
    const runs = shown.format === 'rich_text_v2' ? block.runs || [] : [{ text: block.text || '' }]
    const blockOffset = offset
    offset += runs.reduce((length, run) => length + (run.text || '').length, 0) + 1
    const measure = slice ? {} : { 'data-cv-block': blockOffset }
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
      ? <ul key={blockIndex} className="ml-4 list-disc"><li {...measure} data-cv-continued={continued && blockIndex === 0 ? '' : undefined} style={align}>{content}</li></ul>
      : <p key={blockIndex} {...measure} className="whitespace-pre-line" style={align}>{content}</p>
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
  const sliceOf = (item) => section.slices?.[item.item_id]
  const continued = (item) => Boolean(sliceOf(item)?.start)
  const itemProps = (item) => ({ 'data-cv-item-id': itemAttribute(item), 'data-cv-continued': continued(item) ? '' : undefined })
  const styleOf = (item, field) => fieldStyle(inlineTextStyles[`item:${section.instance_id}:${item.item_id}:${field}`])
  const dates = (item, Tag = 'div') => (item.start_date || item.end_date) && <Tag className="text-slate-600">{item.start_date && <span style={styleOf(item, 'start_date')}>{item.start_date}</span>}{item.start_date && item.end_date && ' – '}{item.end_date && <span style={styleOf(item, 'end_date')}>{item.end_date}</span>}</Tag>
  if (section.section_key === 'summary') return <div className="text-slate-700">{section.items.map((item) => hasValue(item.description) ? <div key={item.item_id} {...itemProps(item)}><RichTextContent value={item.description} slice={sliceOf(item)} /></div> : <p key={item.item_id} {...itemProps(item)} style={styleOf(item, 'value')}>{item.value}</p>)}</div>
  if (section.section_key === 'experience') return <div className="space-y-3">{section.items.filter(hasItemContent).map((item) => <div key={item.item_id} {...itemProps(item)}>{!continued(item) && <>{dates(item)}{item.role && <div className="font-semibold text-slate-800" style={styleOf(item, 'role')}>{item.role}</div>}{item.company && <div className="text-slate-600" style={styleOf(item, 'company')}>{item.company}</div>}</>}<div className={`cv-item-description text-slate-700 ${continued(item) ? '' : 'mt-1'}`}>{hasValue(item.description) ? <RichTextContent value={item.description} slice={sliceOf(item)} /> : item.value}</div></div>)}</div>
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
    return <div key={item.item_id} {...itemProps(item)}>{!continued(item) && <>{dates(item, 'p')}{(heading || item.value) && <p className="font-semibold text-slate-800" style={styleOf(item, heading || 'value')}>{heading ? item[heading] : item.value}</p>}{heading && item.value && <p className="break-words text-slate-600" style={styleOf(item, 'value')}>{item.value}</p>}{sub && <p className="text-slate-600" style={styleOf(item, sub)}>{item[sub]}</p>}</>}<div className="text-slate-700">{hasValue(item.description) ? <RichTextContent value={item.description} slice={sliceOf(item)} /> : null}</div></div>
  })}</div>
}

function PreviewSection({ section, themeColor, personal, assets, locale, inlineTextStyles }) {
  if (!section.enabled || !sectionHasVisibleContent(section, personal, assets)) return null
  const definition = getSectionDefinition(section.section_key)
  return <section data-section-id={section.instance_id} data-section-key={section.section_key} className="cv-document-preview__section mb-5 break-inside-avoid last:mb-0">{!definition?.personalInfoBacked && !section.continued && <h3 className="mb-3 border-b pb-2.5 text-sm font-bold uppercase tracking-wide" style={{ color: themeColor, borderColor: `${themeColor}55`, textAlign: inlineTextStyles?.[`section:${section.instance_id}:title`]?.align }}><span style={fieldStyle(inlineTextStyles?.[`section:${section.instance_id}:title`])}>{section.title || getSectionDisplayName(section.section_key, locale)}</span></h3>}<SectionContent section={section} personal={personal} assets={assets} locale={locale} inlineTextStyles={inlineTextStyles} /></section>
}

function regionClassName(region) {
  return ['cv-region', `cv-region--${region.tone || 'plain'}`, region.arrange === 'inline' ? 'cv-region--inline' : ''].join(' ')
}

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

const CV_BASE_FONT_PX = 14

// `flow`: trang đo ẩn — 'flow' là toàn bộ CV không chia trang, 'first'/'next' là khung trống để đo sức chứa.
function A4Page({ page, document, contract, assets, renderRegion, renderHeader, pageAriaLabel, pageLabelVariant, editable = false, flow }) {
  const { style_json } = document
  const background = assets?.[style_json.background_asset_id]
  const pageMargin = Math.min(16, Math.max(5, Number(document.layout_json?.page?.margin_mm) || 10))
  const sizing = flow === 'flow' ? 'h-auto' : editable ? 'min-h-[297mm] overflow-visible' : 'h-[297mm] overflow-hidden'

  return (
    <div className="cv-document-preview__page-wrap relative mb-5">
      {pageLabelVariant !== 'none' && <p className={`cv-document-preview__page-label text-xs font-semibold ${pageLabelVariant === 'badge' ? 'absolute -left-3 bottom-2 z-10 rounded-sm bg-emerald-400 px-1.5 py-0.5 text-white' : 'mb-1 text-center text-slate-500'}`}>Trang {page.number}</p>}
      <article
        aria-label={flow ? undefined : pageAriaLabel?.(page.number) || `Xem trước CV ${contract.key} trang ${page.number}`}
        data-cv-page={flow ? undefined : page.number}
        data-cv-flow={flow}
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

function withEmptyBody(projection, number) {
  const row = Math.max(...projection.regions.map((region) => region.row ?? 0))
  return { number, regions: projection.regions.map((region) => ((region.row ?? 0) === row ? { ...region, sections: [] } : region)) }
}

export default function CvDocumentPreview({ document, rendererKey, assets = {}, renderRegion, renderHeader, pageAriaLabel, className = '', editorChrome = true, pageLabelVariant = 'heading', holdLayout }) {
  const projection = useMemo(() => projectDocumentForRenderer(document, rendererKey), [document, rendererKey])
  const contract = getRendererContract(rendererKey)
  const previewRef = useRef(null)
  const flowRef = useRef(null)
  const focusRef = useRef(null)
  const [measurable, setMeasurable] = useState(false)
  const pagesRef = useRef(null)
  const [cuts, setCuts] = useState(null)
  const editable = Boolean(renderRegion)
  const pages = useMemo(() => buildPages(projection, cuts || estimatePageCuts(projection)), [cuts, projection])
  useLayoutEffect(() => { pagesRef.current = pages }, [pages])
  // Lớp đo chỉ dựng khi khung xem trước có kích thước thật (đang hiển thị, có layout).
  useLayoutEffect(() => {
    const preview = previewRef.current
    if (!preview || measurable) return undefined
    const check = () => { if (preview.offsetWidth > 0) setMeasurable(true) }
    check()
    const observer = globalThis.ResizeObserver ? new ResizeObserver(check) : null
    observer?.observe(preview)
    return () => observer?.disconnect()
  }, [measurable])
  useLayoutEffect(() => {
    const flowRoot = flowRef.current
    if (!flowRoot) return undefined
    let held = false
    const measure = () => {
      const next = measurePageCuts(flowRoot, projection)
      if (!next) return
      const focused = focusRef.current
      held = Boolean(editable && focused?.isConnected && holdLayout?.()
        && focusSignature(pagesRef.current, focused) !== focusSignature(buildPages(projection, next), focused))
      if (held) return
      setCuts((current) => (JSON.stringify(current) === JSON.stringify(next) ? current : next))
    }
    measure()
    let frame = 0
    const schedule = () => {
      globalThis.cancelAnimationFrame?.(frame)
      frame = globalThis.requestAnimationFrame ? globalThis.requestAnimationFrame(measure) : measure()
    }
    const release = () => { if (held) schedule() }
    const observer = globalThis.ResizeObserver ? new ResizeObserver(schedule) : null
    observer?.observe(flowRoot)
    const fonts = globalThis.document.fonts
    fonts?.ready?.then(schedule)
    fonts?.addEventListener?.('loadingdone', schedule)
    globalThis.document.addEventListener('focusin', release)
    globalThis.document.addEventListener('focusout', release)
    return () => {
      observer?.disconnect()
      globalThis.cancelAnimationFrame?.(frame)
      fonts?.removeEventListener?.('loadingdone', schedule)
      globalThis.document.removeEventListener('focusin', release)
      globalThis.document.removeEventListener('focusout', release)
    }
  }, [editable, holdLayout, measurable, projection])
  const pageProps = { document, contract, assets, pageAriaLabel }
  return (
    <div ref={previewRef} className={`cv-document-preview ${editorChrome ? 'overflow-auto rounded-xl bg-slate-200 p-3 shadow-inner' : 'overflow-visible bg-transparent p-0'} ${className}`} onFocusCapture={(event) => { if (event.target.isContentEditable) focusRef.current = event.target }}>
      {pages.map((page) => <A4Page key={page.number} page={page} {...pageProps} renderRegion={renderRegion} renderHeader={renderHeader} pageLabelVariant={pageLabelVariant} editable={editable} />)}
      {measurable && <div ref={flowRef} aria-hidden="true" inert className="cv-document-preview__flow-layer">
        <A4Page flow="flow" page={{ number: 1, regions: projection.regions }} {...pageProps} pageLabelVariant="none" />
        <A4Page flow="first" page={withEmptyBody(projection, 1)} {...pageProps} pageLabelVariant="none" />
        <A4Page flow="next" page={withEmptyBody(projection, 2)} {...pageProps} pageLabelVariant="none" />
      </div>}
    </div>
  )
}
