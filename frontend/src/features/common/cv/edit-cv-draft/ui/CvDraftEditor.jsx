import { GripVerticalIcon, PlusIcon, XIcon } from 'lucide-react'
import { DndContext, DragOverlay, KeyboardSensor, PointerSensor, TouchSensor, useSensor, useSensors } from '@dnd-kit/core'
import { createPortal } from 'react-dom'
import { message } from '@/shared/lib/toast'
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable'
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
  getSectionDisplayName,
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
  validateCvDocument,
} from '@/entities/cv/cv'
import { useSiteSettings } from '@/entities/system/site-settings'
import { useMediaQuery } from '@/shared/hooks/use-media-query'
import useConfirmAction from '@/shared/ui/confirm-action/use-confirm-action'
import { fitZoom, useBuilderUi } from '../model/use-builder-ui'
import { BUILDER_TOOLS } from '../model/builder-tools'
import useCvDraftEditor from '../model/use-cv-draft-editor'
import { useFlipMove } from '../model/use-flip-move'
import { DropHintContext, cvCollisionDetection, dropPosition, parseDndId } from '../model/drop-hint'
import AddSectionsPanel from './panels/AddSectionsPanel'
import AiSuggestPanel from './panels/AiSuggestPanel'
import CvProfilePanel from './panels/CvProfilePanel'
import DesignFontPanel from './panels/DesignFontPanel'
import LayoutPanel from './panels/LayoutPanel'
import CvLegacyDraftEditor from './CvLegacyDraftEditor'
import SampleLibraryPanel from './panels/SampleLibraryPanel'
import BuilderTopBar from './BuilderTopBar'
import CvEditableCanvas from './canvas/CvEditableCanvas'
import CanvasZoomControls from './canvas/CanvasZoomControls'
import FormatToolbar from './canvas/FormatToolbar'
import EditorSaveState from './EditorSaveState'
import TemplateSwitcher from './TemplateSwitcher'
import ToolSidebar from './ToolSidebar'
import { Alert, Dialog, Input, Sheet, SkeletonBlock } from '@/shared/ui/core'

// Toạ độ dọc của con trỏ trong lúc kéo (chuột hoặc chạm).
function pointerY({ activatorEvent, delta }) {
  const start = activatorEvent?.touches?.[0]?.clientY ?? activatorEvent?.clientY
  return start == null ? null : start + (delta?.y || 0)
}

function hintFor(event) {
  const { active, over } = event
  if (!over || parseDndId(active.id).type === 'item') return null
  const target = parseDndId(over.id)
  return { overId: over.id, position: ['region', 'mini-region'].includes(target.type) ? 'end' : dropPosition(over, pointerY(event)) }
}

function hasCvValue(value) {
  if (typeof value === 'string') return Boolean(value.trim())
  if (!value || typeof value !== 'object') return Boolean(value)
  if (Array.isArray(value)) return value.some(hasCvValue)
  if (Array.isArray(value.content)) return value.content.some((block) => hasCvValue(block.text) || hasCvValue(block.runs))
  return Object.entries(value).some(([key, entry]) => key !== 'item_id' && hasCvValue(entry))
}

function incompleteCvSections(document) {
  const content = document?.content_json || {}
  const personal = content.personal_info || {}
  const sectionHasContent = (sectionKey, fields) => {
    const section = content.sections?.find((candidate) => candidate.section_key === sectionKey && candidate.enabled !== false)
    return Boolean(section?.items?.some((item) => fields.some((field) => hasCvValue(item[field]))))
  }
  return [
    !hasCvValue(personal.headline) && 'Vị trí ứng tuyển',
    !sectionHasContent('summary', ['value', 'description']) && 'Mục tiêu nghề nghiệp',
    !sectionHasContent('education', ['degree', 'institution', 'name', 'title', 'value', 'description']) && 'Học vấn',
    !sectionHasContent('experience', ['role', 'company', 'name', 'title', 'value', 'description']) && 'Kinh nghiệm việc làm',
  ].filter(Boolean)
}

function ToolPanel({ title, children, onClose, fullHeight = false }) {
  return <section className={`grid min-h-0 grid-rows-[auto_minmax(0,1fr)] overflow-hidden bg-white ${fullHeight ? 'h-full' : 'max-h-[calc(100vh-5.5rem)]'}`}>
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
  const [selection, setSelection] = useState(null)
  const [pendingFocus, setPendingFocus] = useState(null)
  const [activeDrag, setActiveDrag] = useState(null)
  // Chỗ sẽ thả: trước/sau một mục hoặc cuối một vùng — vẽ vạch chỉ báo trên CV.
  const [dropHint, setDropHint] = useState(null)
  const canvasAreaRef = useRef(null)
  const flip = useFlipMove(canvasAreaRef, builderUi.zoom)
  // Sau khi document đổi (đã render chỗ mới), cho mục vừa lên/xuống trượt tới chỗ mới.
  useLayoutEffect(() => { flip.play() }, [editor.document, flip])
  const dndSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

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

  useEffect(() => {
    if (!pendingFocus) return
    const target = pendingFocus.itemId
      ? globalThis.document.querySelector(`[data-cv-item-id="${pendingFocus.sectionId}:${pendingFocus.itemId}"] [role="textbox"]`)
      : globalThis.document.getElementById(`cv-section-${pendingFocus.sectionId}`)
    if (!target) return
    target.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
    if (pendingFocus.itemId) target.focus()
    setPendingFocus(null)
  }, [editor.document, pendingFocus])

  useEffect(() => {
    if (!selection || !editor.document) return
    if (selection.sectionId === 'personal') return
    const section = editor.document.content_json.sections.find((candidate) => candidate.instance_id === selection.sectionId)
    if (!section) setSelection(null)
    else if (selection.itemId && !section.items.some((item) => item.item_id === selection.itemId)) setSelection({ sectionId: selection.sectionId, itemId: null })
  }, [editor.document, selection])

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
      setPendingFocus({ sectionId: instanceId, itemId })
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
    setPendingFocus({ sectionId: instanceId, itemId: firstItemId })
  }

  // Chỗ thả: vào vùng thì cuối vùng; vào mục thì ngay trước hoặc ngay sau mục đó
  // (theo nửa trên/dưới mà con trỏ đang nằm).
  const dropTarget = (target, position) => {
    if (['region', 'mini-region'].includes(target.type)) {
      const region = regions.find((candidate) => candidate.id === target.sectionId)
      return region ? { regionId: region.id, index: region.section_instance_ids.length } : null
    }
    const region = regions.find((candidate) => (candidate.section_instance_ids || []).includes(target.sectionId))
    if (!region) return null
    return { regionId: region.id, index: region.section_instance_ids.indexOf(target.sectionId) + (position === 'after' ? 1 : 0) }
  }

  const endDrag = () => {
    setActiveDrag(null)
    setDropHint(null)
  }

  const handleDragEnd = (event) => {
    const { active, over } = event
    const hint = hintFor(event)
    endDrag()
    if (!over || active.id === over.id) return
    const source = parseDndId(active.id)
    const target = parseDndId(over.id)
    if (source.type === 'new') {
      const placement = dropTarget(target, hint?.position)
      if (placement) addSectionAndSelect(source.sectionId, undefined, placement)
    } else if (['section', 'mini-section'].includes(source.type)) {
      const placement = dropTarget(target, hint?.position)
      if (placement) moveSectionToTargetRegion(source.sectionId, placement.regionId, placement.index)
    } else if (source.type === 'item' && target.type === 'item' && source.sectionId === target.sectionId) {
      const section = content.sections.find((candidate) => candidate.instance_id === source.sectionId)
      const targetIndex = getOrderedItems(editor.document, section).findIndex((item) => item.item_id === target.itemId)
      changeDocument((document) => moveItemToIndexInLayout(document, source.sectionId, source.itemId, targetIndex), 'Kéo item')
    }
  }

  const updateDropHint = (event) => {
    const next = hintFor(event)
    setDropHint((current) => (current?.overId === next?.overId && current?.position === next?.position ? current : next))
  }

  const dragPreview = activeDrag && (() => {
    const source = parseDndId(activeDrag)
    if (source.type === 'new') return getSectionDisplayName(source.sectionId, content.locale)
    const section = content.sections.find((candidate) => candidate.instance_id === source.sectionId)
    if (['section', 'mini-section'].includes(source.type)) return section?.title || getSectionDisplayName(section?.section_key, content.locale) || 'Mục CV'
    const item = section?.items.find((candidate) => candidate.item_id === source.itemId)
    return item?.role || item?.name || item?.title || item?.value || 'Nội dung CV'
  })()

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
      message.success('Đã tải ảnh. Hãy căn chỉnh vùng hiển thị.')
      return uploaded
    } catch {
      message.error('Không thể tải ảnh đại diện')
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
  const persistCv = async () => {
    const version = await editor.saveVersion()
    if (version) {
      if (onSaved) onSaved({ cv: editor.cv, document: editor.document, version })
      else message.success('Lưu CV thành công')
    } else message.error('Không thể lưu phiên bản CV. Vui lòng thử lại.')
    return version
  }
  const confirmIncompleteCv = (snapshot) => {
    const incompleteSections = incompleteCvSections(snapshot)
    if (!incompleteSections.length) {
      persistCv()
      return
    }
    requestConfirmation({
      title: 'Lưu CV chưa hoàn thiện',
      description: <p>Một số mục trong CV của bạn chưa có nội dung: <strong>{incompleteSections.join(', ')}</strong>. Các mục trống sẽ tự động được ẩn khi xem hoặc tải CV.</p>,
      cancelText: 'Hoàn thiện tiếp',
      confirmText: 'Lưu CV, tôi sẽ hoàn thiện sau',
      onConfirm: async () => {
        const version = await persistCv()
        if (!version) throw new Error('cv_save_failed')
        return version
      },
    })
  }
  const hasUntitledCv = () => {
    const title = editor.cv?.title?.trim().toLocaleLowerCase('vi')
    return !title || title === 'cv chưa đặt tên'
  }
  const requestCvTitle = (snapshot) => {
    let title = ''
    const incompleteSections = incompleteCvSections(snapshot)
    requestConfirmation({
      title: 'Đặt tên cho CV',
      description: <div><p className="mb-3 text-slate-600">Tên CV giúp bạn dễ nhận biết khi quản lý và ứng tuyển.</p><Input autoFocus aria-label="Tên CV mới" placeholder="Ví dụ: CV Marketing - Nguyễn An" maxLength={120} onChange={(event) => { title = event.target.value }} />{incompleteSections.length > 0 && <p className="mt-4 text-amber-700">Một số mục chưa có nội dung: <strong>{incompleteSections.join(', ')}</strong>. Các mục trống sẽ tự động được ẩn khi xem hoặc tải CV.</p>}</div>,
      cancelText: 'Quay lại',
      confirmText: 'Lưu và tiếp tục',
      onConfirm: async () => {
        const normalizedTitle = title.trim()
        if (!normalizedTitle) {
          message.warning('Vui lòng nhập tên CV.')
          throw new Error('cv_title_required')
        }
        try {
          await editor.rename(normalizedTitle)
          await persistCv()
        } catch (renameError) {
          if (renameError?.message === 'cv_title_required') throw renameError
          message.error('Không thể cập nhật tên CV. Vui lòng thử lại.')
          throw renameError
        }
      },
    })
  }
  const saveCv = () => {
    const snapshot = editor.flushPendingEdits() || editor.document
    const personal = snapshot.content_json.personal_info || {}
    const requiredFields = [
      ['email', 'Email'],
      ['address', 'Địa chỉ'],
      ['phone', 'Số điện thoại'],
    ]
    const missingRequired = requiredFields.filter(([field]) => !hasCvValue(personal[field])).map(([, label]) => label)
    if (missingRequired.length) {
      requestConfirmation({
        title: 'Chưa thể lưu CV',
        description: <>Vui lòng nhập đầy đủ <strong>{missingRequired.join(', ')}</strong> trước khi lưu.</>,
        confirmText: 'Đã hiểu',
        cancelText: null,
      })
      return
    }
    const validationErrors = validateCvDocument(snapshot)
    if (validationErrors.length) {
      requestConfirmation({
        title: 'Thông tin CV chưa hợp lệ',
        description: <ul className="list-disc pl-5">{validationErrors.map((validationError) => <li key={validationError}>{validationError}</li>)}</ul>,
        confirmText: 'Kiểm tra lại',
        cancelText: null,
      })
      return
    }
    if (hasUntitledCv()) {
      requestCvTitle(snapshot)
      return
    }
    confirmIncompleteCv(snapshot)
  }

  return <DndContext sensors={dndSensors} collisionDetection={cvCollisionDetection} autoScroll={{ threshold: { x: 0, y: 0.12 }, acceleration: 6 }} onDragStart={({ active }) => setActiveDrag(active.id)} onDragMove={updateDropHint} onDragOver={updateDropHint} onDragCancel={endDrag} onDragEnd={handleDragEnd}><DropHintContext value={activeDrag ? dropHint : null}><div className="flex h-full min-h-0 flex-col overflow-hidden bg-[#eef0f3]">
    <BuilderTopBar editor={editor} onSave={saveCv} onPreview={() => { setPreviewDocument(editor.flushPendingEdits() || editor.document); setPreviewOpen(true) }} />
    {['failed', 'conflict'].includes(editor.phase) && <div className="z-30 border-b border-slate-200 bg-white px-4 py-2"><EditorSaveState phase={editor.phase} error={editor.error} savedAt={editor.savedAt} onRetry={editor.retrySave} onReload={editor.reloadDraft} /></div>}
    <div className="flex min-h-0 flex-1 gap-3 px-3 pb-3">
      {isDesktop && <><ToolSidebar activeTool={builderUi.activeTool} onChange={chooseTool} />{desktopPanelOpen && <aside className="mt-4 w-[22rem] shrink-0 self-start overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">{activePanel}</aside>}</>}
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
    <Dialog open={previewOpen} onClose={() => { setPreviewOpen(false); setPreviewDocument(null) }} className="[--ds-dialog-width:1000px] !max-w-[96vw]" bodyClassName="max-h-[82vh] overflow-auto !bg-slate-200 !p-6" title="Xem trước CV"><CvDocumentPreview document={previewDocument || editor.document} rendererKey={editor.cv.template_renderer_key || editor.cv.template_version} assets={editor.assets} /></Dialog>
  </div></DropHintContext>{globalThis.document && createPortal(<DragOverlay dropAnimation={null} zIndex={1200}>{/* Bóng kéo nằm dưới con trỏ để không che vạch chỉ báo chỗ thả. */}{dragPreview && <div className="mt-7 flex w-max max-w-64 cursor-grabbing items-center gap-2 rounded-lg border-2 border-emerald-500 bg-white/95 px-3 py-1.5 text-sm font-bold text-slate-800 shadow-xl">{parseDndId(activeDrag).type === 'new' ? <PlusIcon className="shrink-0 text-emerald-600" /> : <GripVerticalIcon className="shrink-0" />}<span className="truncate">{dragPreview}</span></div>}</DragOverlay>, globalThis.document.body)}</DndContext>
}

export default function CvDraftEditor({ publicId, onSaved }) {
  const { settings } = useSiteSettings()
  return settings.cv_builder_wysiwyg_enabled === false
    ? <CvLegacyDraftEditor publicId={publicId} />
    : <CvWysiwygDraftEditor publicId={publicId} onSaved={onSaved} />
}
