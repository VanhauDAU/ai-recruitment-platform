import { XIcon } from 'lucide-react'
import { toast } from '@/shared/lib/toast'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Navigate } from 'react-router'
import {
  addItem,
  addSection,
  applyPositionDetails,
  availableSectionKeys,
  changeContentLocale,
  CvDocumentPreview,
  getEditorCapabilities,
  getOrderedItems,
  getOrderedSections,
  getSectionDefinition,
  moveItemInLayout,
  moveItemToIndexInLayout,
  moveSectionToRegion,
  moveSection,
  removeItem,
  removeSection,
  renameSection,
  resizeRegionPair,
  syncItemOrder,
  updateItem,
  updateInlineTextStyle,
  updatePersonalInfo,
  updateStyle,
  uploadCvAsset,
} from '@/entities/cv/cv'
import { useSiteSettings } from '@/entities/system/site-settings'
import { useMediaQuery } from '@/shared/hooks/use-media-query'
import useConfirmAction from '@/shared/ui/confirm-action/use-confirm-action'
import { fitZoom, useBuilderUi } from '../model/use-builder-ui'
import { BUILDER_TOOLS } from '../model/builder-tools'
import useCvDraftEditor from '../model/use-cv-draft-editor'
import { useFlipMove } from '../model/use-flip-move'
import { createSaveCvHandler } from '../model/save-cv-flow'
import BuilderDndContext from './BuilderDndContext'
import AddSectionsPanel from './panels/AddSectionsPanel'
import AiSuggestPanel from './panels/AiSuggestPanel'
import CvProfilePanel from './panels/CvProfilePanel'
import DesignFontPanel from './panels/DesignFontPanel'
import LayoutPanel from './panels/LayoutPanel'
import CvLegacyDraftEditor from './CvLegacyDraftEditor'
import SampleLibraryPanel from './panels/SampleLibraryPanel'
import BuilderTopBar from './BuilderTopBar'
import CvEditableCanvas from './canvas/CvEditableCanvas'
import CvTitleDialog from './CvTitleDialog'
import CanvasZoomControls from './canvas/CanvasZoomControls'
import FormatToolbar from './canvas/FormatToolbar'
import EditorSaveState from './EditorSaveState'
import TemplateSwitcher from './TemplateSwitcher'
import ToolSidebar from './ToolSidebar'
import { Alert, Dialog, Sheet, SkeletonBlock } from '@/shared/ui/core'

// Mục/nội dung đang chọn không còn trong tài liệu (vừa xóa, hoàn tác) → bỏ chọn
// (nội dung mất thì giữ chọn mục chứa nó). Trả về đúng đối tượng cũ khi vẫn hợp lệ.
function selectionInDocument(selection, document) {
  if (!selection || !document || selection.sectionId === 'personal') return selection
  const section = document.content_json.sections.find((candidate) => candidate.instance_id === selection.sectionId)
  if (!section) return null
  if (selection.itemId && !section.items.some((item) => item.item_id === selection.itemId)) return { sectionId: selection.sectionId, itemId: null }
  return selection
}

function ToolPanel({ title, children, onClose, fullHeight = false }) {
  return <section className={`grid min-h-0 grid-rows-[auto_minmax(0,1fr)] overflow-hidden bg-white ${fullHeight ? 'h-full' : ''}`}>
    <header className="flex h-[52px] shrink-0 items-center justify-between border-b border-slate-100 px-4">
      <h2 className="text-[15px] font-extrabold text-slate-800">{title}</h2>
      <button type="button" aria-label="Đóng bảng công cụ" onClick={onClose} className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-slate-100 text-slate-500 transition hover:bg-slate-200 hover:text-slate-800"><XIcon /></button>
    </header>
    <div className="min-h-0 overflow-y-auto p-4">{children}</div>
  </section>
}

function CvWysiwygDraftEditor({ publicId, onSaved }) {
  const editor = useCvDraftEditor(publicId)
  const isDesktop = useMediaQuery('(min-width: 1024px)')
  const builderUi = useBuilderUi(fitZoom(isDesktop))
  const { confirmationModal, requestConfirmation } = useConfirmAction()
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false)
  const [desktopPanelOpen, setDesktopPanelOpen] = useState(true)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [previewDocument, setPreviewDocument] = useState(null)
  const [titleRequest, setTitleRequest] = useState(null)
  const [selection, setSelection] = useState(null)
  const validSelection = selectionInDocument(selection, editor.document)
  if (validSelection !== selection) setSelection(validSelection)
  // Ô cần focus sau khi thêm mục/nội dung; chỉ đọc trong effect nên không cần render lại.
  const pendingFocusRef = useRef(null)
  const canvasAreaRef = useRef(null)
  const flip = useFlipMove(canvasAreaRef, builderUi.zoom)
  // Sau khi document đổi (đã render chỗ mới), cho mục vừa lên/xuống trượt tới chỗ mới.
  useLayoutEffect(() => { flip.play() }, [editor.document, flip])

  // iOS phóng to khi focus chữ < 16px và không thu lại; ô sửa CV giữ cỡ chữ thật của
  // CV (để ngắt dòng như bản in) nên chặn phóng tự động trong lúc ở builder.
  // iOS ≥ 10 vẫn cho người dùng chụm hai ngón để phóng to.
  useEffect(() => {
    const viewport = globalThis.document.querySelector('meta[name="viewport"]')
    if (!viewport) return undefined
    const original = viewport.getAttribute('content') || ''
    if (!/maximum-scale/.test(original)) viewport.setAttribute('content', `${original}, maximum-scale=1`)
    return () => viewport.setAttribute('content', original)
  }, [])

  // Mục/nội dung vừa thêm đã vẽ lên CV → cuộn tới và đặt con trỏ vào ô đầu tiên.
  useEffect(() => {
    const pendingFocus = pendingFocusRef.current
    if (!pendingFocus) return
    const target = pendingFocus.itemId
      ? globalThis.document.querySelector(`[data-cv-item-id="${pendingFocus.sectionId}:${pendingFocus.itemId}"] [role="textbox"]`)
      : globalThis.document.getElementById(`cv-section-${pendingFocus.sectionId}`)
    if (!target) return
    target.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
    if (pendingFocus.itemId) target.focus()
    pendingFocusRef.current = null
  }, [editor.document])

  if (editor.phase === 'loading' || !editor.document) return <div className="mx-auto max-w-7xl px-4 py-10"><SkeletonBlock rows={12} /></div>
  if (!editor.cv) return <div className="mx-auto max-w-3xl px-4 py-12"><Alert tone="error" title="Không thể tải CV" description="Hãy thử tải lại trang hoặc kiểm tra quyền truy cập của bạn." /></div>
  // CV tải lên giữ nguyên tệp gốc; bản đọc từ tệp không phải để sửa tay.
  if (editor.cv.cv_type === 'uploaded') return <Navigate to={`/cv/${editor.cv.public_id}/xem`} replace />

  const { content_json: content } = editor.document
  const orderedSections = getOrderedSections(editor.document)
  const regions = editor.document.layout_json.regions
  const capabilities = getEditorCapabilities(editor.cv.template_capabilities)
  const isBlocked = editor.phase === 'conflict'
  const changeDocument = (updater, label, options) => editor.updateDocument(updater, label, options)
  const changeContent = (updater, label, options) => changeDocument((document) => ({ ...document, content_json: updater(document.content_json) }), label, options)
  const changeStyle = (patch) => changeDocument((document) => ({ ...document, style_json: updateStyle(document.style_json, patch) }), 'Đổi phong cách CV')
  const updateCollectionContent = (instanceId, updater, label) => changeDocument((document) => {
    const nextContent = updater(document.content_json)
    return syncItemOrder({ ...document, content_json: nextContent }, instanceId)
  }, label)
  const moveSectionToTargetRegion = (instanceId, targetRegionId, targetIndex) => changeDocument(
    (document) => moveSectionToRegion(document, instanceId, targetRegionId, targetIndex),
    'Di chuyển section',
  )
  const updatePersonal = (patch, uploadedAsset) => {
    if (uploadedAsset) editor.rememberAsset(uploadedAsset)
    changeContent((current) => updatePersonalInfo(current, patch), 'Cập nhật thông tin cá nhân', { coalesceKey: `personal:${Object.keys(patch).join(',')}` })
  }
  const updateInlineStyle = (styleId, marks) => changeContent((current) => updateInlineTextStyle(current, styleId, marks), 'Định dạng văn bản', { coalesceKey: `inline-style:${styleId}` })
  // Chọn lại đúng mục đang chọn không render lại cả canvas.
  const selectContent = (nextSelection) => setSelection((current) => (
    current?.sectionId === nextSelection?.sectionId && current?.itemId === nextSelection?.itemId ? current : nextSelection
  ))
  const addCollectionItem = (instanceId, afterItemId = null) => {
    let itemId = null
    changeDocument((document) => {
      const nextContent = addItem(document.content_json, instanceId)
      itemId = nextContent.sections.find((section) => section.instance_id === instanceId)?.items.at(-1)?.item_id || null
      let next = syncItemOrder({ ...document, content_json: nextContent }, instanceId)
      if (afterItemId && itemId) {
        const section = next.content_json.sections.find((candidate) => candidate.instance_id === instanceId)
        const anchorIndex = getOrderedItems(next, section).findIndex((item) => item.item_id === afterItemId)
        if (anchorIndex >= 0) next = moveItemToIndexInLayout(next, instanceId, itemId, anchorIndex + 1)
      }
      return next
    }, 'Thêm item')
    if (itemId) {
      selectContent({ sectionId: instanceId, itemId })
      pendingFocusRef.current = { sectionId: instanceId, itemId }
    }
  }
  const removeCollectionItem = (instanceId, itemId) => {
    const section = content.sections.find((candidate) => candidate.instance_id === instanceId)
    const item = section?.items.find((candidate) => candidate.item_id === itemId)
    const hasContent = item && Object.entries(item).some(([key, value]) => key !== 'item_id' && (typeof value === 'string' ? value.trim() : value?.content?.some((block) => block.text?.trim())))
    const remove = () => {
      updateCollectionContent(instanceId, (current) => removeItem(current, instanceId, itemId), 'Xóa item')
      if (selection?.itemId === itemId) setSelection({ sectionId: instanceId, itemId: null })
    }
    if (!hasContent) remove()
    else requestConfirmation({
      title: 'Xóa nội dung',
      description: <>Bạn có chắc muốn xóa một nội dung trong mục <strong>{section?.title}</strong> không?<br />Dữ liệu sẽ bị xóa; bạn có thể dùng Hoàn tác ngay sau đó nếu cần.</>,
      confirmText: 'Xóa',
      cancelText: 'Giữ lại',
      danger: true,
      onConfirm: remove,
    })
  }

  const addSectionAndSelect = (sectionKey, title, placement = null) => {
    let instanceId = null
    let firstItemId = null
    const personalInfoBacked = getSectionDefinition(sectionKey)?.personalInfoBacked
    changeDocument((document) => {
      const knownIds = new Set(document.content_json.sections.map((section) => section.instance_id))
      let next = addSection(document, sectionKey)
      const added = next.content_json.sections.find((section) => !knownIds.has(section.instance_id))
      if (!added) return next
      instanceId = added.instance_id
      firstItemId = added.items?.[0]?.item_id || null
      if (title) next = renameSection(next, instanceId, title)
      if (placement?.regionId) {
        // Dropped straight onto the canvas or the layout mini-map.
        const region = next.layout_json.regions.find((candidate) => candidate.id === placement.regionId)
        if (region) next = moveSectionToRegion(next, instanceId, placement.regionId, placement.index ?? region.section_instance_ids.length)
        return next
      }
      // Personal-info blocks (avatar) keep their smart default position instead
      // of following the current selection down the page.
      const activeRegion = personalInfoBacked ? null : next.layout_json.regions.find((region) => region.section_instance_ids.includes(selection?.sectionId))
      if (activeRegion) {
        const activeIndex = activeRegion.section_instance_ids.indexOf(selection.sectionId)
        next = moveSectionToRegion(next, instanceId, activeRegion.id, activeIndex + 1)
      }
      return next
    }, title ? 'Thêm mục tùy chỉnh' : 'Thêm section')
    if (!instanceId) return
    selectContent({ sectionId: instanceId, itemId: firstItemId })
    pendingFocusRef.current = { sectionId: instanceId, itemId: firstItemId }
  }

  const requestRemoveSection = (instanceId) => {
    const section = content.sections.find((candidate) => candidate.instance_id === instanceId)
    if (!section) return
    const hasContent = section.items.some((item) => Object.entries(item).some(([key, value]) => key !== 'item_id' && (typeof value === 'string' ? value.trim() : value?.content?.some((block) => block.text?.trim()))))
    const remove = () => {
      changeDocument((document) => removeSection(document, instanceId), 'Xóa section')
      if (selection?.sectionId === instanceId) setSelection(null)
    }
    if (!hasContent) remove()
    else requestConfirmation({
      title: 'Xóa mục CV',
      description: <><span>Bạn có chắc muốn xóa mục <strong>{section.title}</strong> không?</span><br />Toàn bộ nội dung trong mục sẽ bị xóa. Bạn có thể dùng Hoàn tác ngay sau đó nếu cần.</>,
      confirmText: 'Xóa mục',
      cancelText: 'Giữ lại',
      danger: true,
      onConfirm: remove,
    })
  }

  const uploadAvatar = async (file) => {
    try {
      const uploaded = await uploadCvAsset(file)
      editor.rememberAsset(uploaded)
      toast.success('Đã tải ảnh. Hãy căn chỉnh vùng hiển thị.')
      return uploaded
    } catch {
      toast.error('Không thể tải ảnh đại diện')
      return null
    }
  }

  const locateSection = (instanceId) => {
    globalThis.document.getElementById(`cv-section-${instanceId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    selectContent({ sectionId: instanceId, itemId: null })
  }

  const panelByTool = {
    design: <DesignFontPanel editor={editor} onStyle={changeStyle} onLocale={(locale) => changeContent((current) => changeContentLocale(current, locale), 'Đổi ngôn ngữ CV')} />,
    sections: <AddSectionsPanel locale={content.locale} availableKeys={availableSectionKeys(content)} sections={orderedSections} onAdd={(sectionKey) => addSectionAndSelect(sectionKey)} onAddCustom={(title) => addSectionAndSelect('custom', title)} onLocate={locateSection} />,
    layout: <LayoutPanel regions={regions} capabilities={capabilities} sections={orderedSections} onLocate={locateSection} pageMargin={Number(editor.document.layout_json.page?.margin_mm) || 8} onPageMarginChange={(margin_mm) => changeDocument((document) => ({ ...document, layout_json: { ...document.layout_json, page: { ...document.layout_json.page, margin_mm } } }), 'Đổi lề trang', { coalesceKey: 'page-margin' })} onResize={(regionId, width) => changeDocument((document) => resizeRegionPair(document, regionId, width, capabilities), 'Đổi tỷ lệ cột')} />,
    templates: <TemplateSwitcher currentTemplatePublicId={editor.cv.template_public_id} locale={content.locale} currentSections={content.sections} disabled={isBlocked || editor.phase === 'saving'} onSwitch={editor.switchTemplate} />,
    profile: <CvProfilePanel cv={editor.cv} locale={content.locale} disabled={isBlocked} onUpdate={editor.updateProfile} onPositionDetails={(skeleton) => changeDocument((document) => applyPositionDetails(document, skeleton), 'Cập nhật thông tin chuyên môn')} />,
    suggest: <AiSuggestPanel />,
    samples: <SampleLibraryPanel locale={content.locale} disabled={isBlocked || editor.phase === 'saving'} onApply={editor.applySample} />,
  }
  const activeTitle = BUILDER_TOOLS.find((tool) => tool.key === builderUi.activeTool)?.label
  const activePanel = <ToolPanel fullHeight={!isDesktop} title={activeTitle} onClose={() => isDesktop ? setDesktopPanelOpen(false) : setMobilePanelOpen(false)}>{panelByTool[builderUi.activeTool]}</ToolPanel>
  const chooseTool = (tool) => {
    builderUi.setActiveTool(tool)
    if (isDesktop) setDesktopPanelOpen(true)
    else setMobilePanelOpen(true)
  }
  const saveCv = createSaveCvHandler({ editor, onSaved, requestConfirmation, requestCvTitle: setTitleRequest })

  // Khung dùng overflow-clip (không phải hidden): focus/scrollIntoView không thể cuộn
  // ngầm nó, nếu không thanh Lưu CV trượt khuất sau header website.
  return <BuilderDndContext
    document={editor.document}
    onAddSection={(sectionKey, placement) => addSectionAndSelect(sectionKey, undefined, placement)}
    onMoveSection={(instanceId, placement) => moveSectionToTargetRegion(instanceId, placement.regionId, placement.index)}
    onMoveItem={(instanceId, itemId, targetIndex) => changeDocument((document) => moveItemToIndexInLayout(document, instanceId, itemId, targetIndex), 'Kéo item')}
  ><div className="flex h-full min-h-0 flex-col overflow-clip bg-[#eef0f3]">
    <BuilderTopBar editor={editor} onSave={saveCv} onPreview={() => { setPreviewDocument(editor.flushPendingEdits() || editor.document); setPreviewOpen(true) }} />
    {['failed', 'conflict'].includes(editor.phase) && <div className="z-30 border-b border-slate-200 bg-white px-4 py-2"><EditorSaveState phase={editor.phase} error={editor.error} savedAt={editor.savedAt} onRetry={editor.retrySave} onReload={editor.reloadDraft} /></div>}
    <div className="flex min-h-0 flex-1 gap-3 px-3 pb-3">
      {isDesktop && <><ToolSidebar activeTool={builderUi.activeTool} onChange={chooseTool} />{desktopPanelOpen && <aside className="mt-4 flex max-h-[calc(100%-1rem)] w-[22rem] shrink-0 flex-col self-start overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">{activePanel}</aside>}</>}
      <main ref={canvasAreaRef} className="relative min-w-0 flex-1 overflow-auto px-4 pb-24 pt-3 lg:px-8" onClick={(event) => { if (event.target === event.currentTarget) setSelection(null) }}>
        <FormatToolbar className="sticky top-0 z-30 mx-auto mb-3 max-w-full" style={{ width: `max(${210 * builderUi.zoom}mm, 22rem)` }} />
        <CvEditableCanvas
          editor={editor}
          zoom={builderUi.zoom}
          onMoveItemDirection={(instanceId, itemId, direction) => {
            flip.capture(`item:${instanceId}:${itemId}`)
            changeDocument((document) => moveItemInLayout(document, instanceId, itemId, direction), 'Đổi thứ tự item')
          }}
          onMoveSectionDirection={(instanceId, direction) => {
            flip.capture(`section:${instanceId}`)
            changeDocument((document) => moveSection(document, instanceId, direction), 'Đổi thứ tự section')
          }}
          onRenameSection={(instanceId, title) => changeDocument((document) => renameSection(document, instanceId, title), 'Đổi tiêu đề section', { coalesceKey: `section-title:${instanceId}` })}
          onItemChange={(instanceId, itemId, patch) => changeContent((current) => updateItem(current, instanceId, itemId, patch), 'Cập nhật item', { coalesceKey: `item:${instanceId}:${itemId}:${Object.keys(patch).join(',')}` })}
          onAddItem={addCollectionItem}
          onRemoveItem={removeCollectionItem}
          onRemoveSection={requestRemoveSection}
          onPersonalChange={updatePersonal}
          onInlineTextStyle={updateInlineStyle}
          selection={selection}
          onSelect={selectContent}
          onAvatarUpload={uploadAvatar}
        />
        <CanvasZoomControls zoom={builderUi.zoom} onIn={builderUi.zoomIn} onOut={builderUi.zoomOut} onFit={() => builderUi.fit(fitZoom(isDesktop))} />
      </main>
    </div>
    {!isDesktop && <div className="fixed inset-x-0 bottom-0 z-40"><ToolSidebar mobile activeTool={builderUi.activeTool} onChange={chooseTool} /></div>}
    <Sheet side="bottom" closePlacement="start" flush title={activeTitle} open={!isDesktop && mobilePanelOpen} onClose={() => setMobilePanelOpen(false)} className="h-[736px] max-h-[85dvh]">{activePanel}</Sheet>
    {confirmationModal}
    {titleRequest && <CvTitleDialog request={titleRequest} onClose={() => setTitleRequest(null)} />}
    <Dialog open={previewOpen} onClose={() => { setPreviewOpen(false); setPreviewDocument(null) }} className="[--ds-dialog-width:1000px] !max-w-[96vw]" bodyClassName="max-h-[82vh] overflow-auto !bg-slate-200 !p-6" title="Xem trước CV"><CvDocumentPreview document={previewDocument || editor.document} rendererKey={editor.cv.template_renderer_key || editor.cv.template_version} assets={editor.assets} /></Dialog>
  </div></BuilderDndContext>
}

export default function CvDraftEditor({ publicId, onSaved }) {
  const { settings } = useSiteSettings()
  return settings.cv_builder_wysiwyg_enabled === false
    ? <CvLegacyDraftEditor publicId={publicId} />
    : <CvWysiwygDraftEditor publicId={publicId} onSaved={onSaved} />
}
