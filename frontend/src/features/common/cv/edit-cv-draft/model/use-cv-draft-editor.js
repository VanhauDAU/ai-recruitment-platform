import { useCallback, useEffect, useRef, useState } from 'react'
import {
  createDocumentHistory,
  applyCvSample,
  publishCvVersion,
  renameCv,
  updateCvProfile,
  recordDocumentCommand,
  redoDocumentCommand,
  saveCvVersion,
  switchCvTemplate,
  undoDocumentCommand,
  updateCvDraft,
  validateCvDocument,
} from '@/entities/cv/cv'
import { documentFromDraft, loadEditorDraft, newEditorSessionId, signature } from './cv-draft-document'
import { useUnsavedChangesGuard } from './use-unsaved-changes-guard'

export default function useCvDraftEditor(publicId) {
  const [document, setDocument] = useState(null)
  const [cv, setCv] = useState(null)
  const [phase, setPhaseState] = useState('loading')
  const [error, setError] = useState(null)
  const [lastVersion, setLastVersion] = useState(null)
  const [validationErrors, setValidationErrors] = useState([])
  const [assets, setAssets] = useState({})
  const [savedAt, setSavedAt] = useState(null)
  const [history, setHistoryState] = useState(() => createDocumentHistory())
  const documentRef = useRef(null)
  const lockVersionRef = useRef(null)
  const lastSavedSignatureRef = useRef(null)
  const currentSignatureRef = useRef(null)
  const inFlightRef = useRef(null)
  const phaseRef = useRef('loading')
  const [clientSessionId] = useState(newEditorSessionId)
  const historyRef = useRef(createDocumentHistory())
  const loadGenerationRef = useRef(0)
  const pendingEditFlushersRef = useRef(new Set())

  const flushPendingEdits = useCallback(() => {
    for (const flush of [...pendingEditFlushersRef.current]) flush()
    // Field commits update documentRef synchronously, while React state updates
    // on the next render. Consumers opening a modal need this newest snapshot.
    return documentRef.current
  }, [])

  const registerPendingEdit = useCallback((flush) => {
    pendingEditFlushersRef.current.add(flush)
    return () => pendingEditFlushersRef.current.delete(flush)
  }, [])

  const setSavePhase = useCallback((nextPhase) => {
    phaseRef.current = nextPhase
    setPhaseState(nextPhase)
  }, [])

  const setHistory = useCallback((nextHistory) => {
    historyRef.current = nextHistory
    setHistoryState(nextHistory)
  }, [])

  // Lỗi khi ghi lên máy chủ: 409 là xung đột phiên bản (khóa editor), còn lại là lỗi lưu.
  const reportSaveFailure = useCallback((failure) => {
    const conflict = failure.response?.status === 409
    setError(conflict ? failure.response.data : failure)
    setSavePhase(conflict ? 'conflict' : 'failed')
  }, [setSavePhase])

  // Máy chủ đã thay bản nháp (đổi mẫu, áp nội dung mẫu): nhận nó làm bản đã lưu mới nhất.
  const adoptServerDraft = useCallback((draft, nextDocument, nextHistory) => {
    const nextSignature = signature(nextDocument)
    documentRef.current = nextDocument
    currentSignatureRef.current = nextSignature
    lockVersionRef.current = draft.lock_version
    lastSavedSignatureRef.current = nextSignature
    setHistory(nextHistory)
    setDocument(nextDocument)
    setAssets(draft.assets || {})
    setSavedAt(new Date())
    setSavePhase('saved')
  }, [setHistory, setSavePhase])

  // Chỉ chạy khi người dùng lưu (hoặc trước thao tác cần bản nháp mới nhất trên
  // máy chủ): editor không còn tự động lưu sau mỗi lần sửa.
  const persistDraft = useCallback(() => {
    if (inFlightRef.current) return inFlightRef.current
    if (!documentRef.current || phaseRef.current === 'conflict') return Promise.resolve(false)
    const snapshot = documentRef.current
    const snapshotSignature = signature(snapshot)
    if (snapshotSignature === lastSavedSignatureRef.current) return Promise.resolve(true)

    setError(null)
    setSavePhase('saving')
    const request = updateCvDraft(
      publicId,
      snapshot,
      lockVersionRef.current,
      clientSessionId,
    ).then((draft) => {
      lockVersionRef.current = draft.lock_version
      lastSavedSignatureRef.current = snapshotSignature
      if (draft.assets) setAssets((current) => ({ ...current, ...draft.assets }))
      setSavedAt(new Date())
      const hasNewerChanges = signature(documentRef.current) !== snapshotSignature
      setSavePhase(hasNewerChanges ? 'unsaved' : 'saved')
      return true
    }).catch((saveError) => {
      reportSaveFailure(saveError)
      return false
    }).finally(() => {
      if (inFlightRef.current === request) inFlightRef.current = null
    })
    inFlightRef.current = request
    return request
  }, [clientSessionId, publicId, reportSaveFailure, setSavePhase])

  // Lần tải mới nhất thắng: kết quả của lần tải cũ hơn về sau bị bỏ qua.
  const fetchDraft = useCallback(() => {
    const generation = ++loadGenerationRef.current
    return loadEditorDraft(publicId).then((loaded) => {
      if (generation !== loadGenerationRef.current) return
      const { draft } = loaded
      documentRef.current = loaded.document
      currentSignatureRef.current = loaded.documentSignature
      lockVersionRef.current = draft.lock_version
      lastSavedSignatureRef.current = loaded.savedSignature
      setDocument(loaded.document)
      setCv(loaded.cv)
      setAssets(draft.assets || {})
      setSavedAt(draft.updated_at ? new Date(draft.updated_at) : null)
      setHistory(createDocumentHistory())
      setSavePhase(loaded.needsNormalizationSync ? 'unsaved' : 'saved')
      if (loaded.needsNormalizationSync) persistDraft()
    }).catch((loadError) => {
      if (generation !== loadGenerationRef.current) return
      setError(loadError)
      setSavePhase('failed')
    })
  }, [persistDraft, publicId, setHistory, setSavePhase])

  // Lần đầu state khởi tạo đã là "đang tải" (trang đặt key theo publicId nên đổi CV là
  // mount mới); tải lại theo yêu cầu (sau xung đột) thì xóa trạng thái cũ trước.
  useEffect(() => { fetchDraft() }, [fetchDraft])
  const reloadDraft = useCallback(() => {
    setSavePhase('loading')
    setError(null)
    setLastVersion(null)
    setValidationErrors([])
    return fetchDraft()
  }, [fetchDraft, setSavePhase])

  useUnsavedChangesGuard({
    documentRef,
    lastSavedSignatureRef,
    phaseRef,
    signature,
    flushPendingEdits,
  })

  // Một chỗ đặt document mới: trạng thái lưu so với bản đã lưu (hoàn tác về đúng
  // bản đã lưu thì hiện lại "Đã lưu"), mỗi lần đổi chỉ JSON hoá một lần.
  const showDocument = useCallback((next, nextSignature = signature(next)) => {
    documentRef.current = next
    currentSignatureRef.current = nextSignature
    setDocument(next)
    setValidationErrors([])
    setSavePhase(nextSignature === lastSavedSignatureRef.current ? 'saved' : 'unsaved')
  }, [setSavePhase])

  const updateDocument = useCallback((updater, commandLabel = 'Cập nhật CV', options = {}) => {
    if (phaseRef.current === 'conflict') return
    const current = documentRef.current
    if (!current) return
    const next = typeof updater === 'function' ? updater(current) : updater
    if (next === current) return
    const nextSignature = signature(next)
    if (nextSignature === (currentSignatureRef.current ?? signature(current))) return
    setHistory(recordDocumentCommand(historyRef.current, current, next, commandLabel, undefined, options))
    showDocument(next, nextSignature)
  }, [setHistory, showDocument])

  const travel = useCallback((move) => {
    flushPendingEdits()
    if (phaseRef.current === 'conflict') return
    const result = move(historyRef.current)
    if (!result.document) return
    setHistory(result.history)
    showDocument(result.document)
  }, [flushPendingEdits, setHistory, showDocument])

  const undo = useCallback(() => travel(undoDocumentCommand), [travel])
  const redo = useCallback(() => travel(redoDocumentCommand), [travel])

  const retrySave = useCallback(async () => {
    if (phaseRef.current === 'conflict') return Promise.resolve(false)
    setSavePhase('unsaved')
    const saved = await persistDraft()
    if (saved && signature(documentRef.current) === lastSavedSignatureRef.current) {
      setError(null)
      setSavePhase('saved')
    }
    return saved
  }, [persistDraft, setSavePhase])

  const saveDraft = useCallback(async () => {
    flushPendingEdits()
    if (phaseRef.current === 'conflict') return false

    // If a save was already in flight, wait for it and persist any newer
    // canvas edits before reporting that the explicit save has completed.
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const saved = await persistDraft()
      if (!saved) return false
      if (signature(documentRef.current) === lastSavedSignatureRef.current) return true
    }
    return false
  }, [flushPendingEdits, persistDraft])

  const commitVersion = useCallback(async (publish) => {
    flushPendingEdits()
    if (phaseRef.current === 'conflict') return null
    const nextValidationErrors = validateCvDocument(documentRef.current)
    if (nextValidationErrors.length) {
      setValidationErrors(nextValidationErrors)
      return null
    }
    const didPersist = await persistDraft()
    if (!didPersist) return null
    setError(null)
    try {
      const version = await (publish ? publishCvVersion : saveCvVersion)(publicId, lockVersionRef.current)
      setLastVersion(version)
      setSavedAt(new Date())
      setSavePhase('saved')
      return version
    } catch (saveError) {
      reportSaveFailure(saveError)
      return null
    }
  }, [flushPendingEdits, publicId, persistDraft, reportSaveFailure, setSavePhase])

  const switchTemplate = useCallback(async (templatePublicId) => {
    flushPendingEdits()
    if (phaseRef.current === 'conflict' || !templatePublicId) return null
    const didPersist = await persistDraft()
    if (!didPersist) return null
    setError(null)
    setSavePhase('saving')
    try {
      const result = await switchCvTemplate(
        publicId,
        templatePublicId,
        lockVersionRef.current,
        clientSessionId,
      )
      adoptServerDraft(result.draft, documentFromDraft(result.draft), createDocumentHistory())
      setCv(result.cv)
      setValidationErrors([])
      return result
    } catch (switchError) {
      reportSaveFailure(switchError)
      return null
    }
  }, [adoptServerDraft, clientSessionId, flushPendingEdits, publicId, persistDraft, reportSaveFailure, setSavePhase])

  const applySample = useCallback(async (sampleContentPublicId) => {
    flushPendingEdits()
    if (phaseRef.current === 'conflict' || !sampleContentPublicId) return null
    const didPersist = await persistDraft()
    if (!didPersist) return null
    const before = documentRef.current
    setSavePhase('saving')
    try {
      const draft = await applyCvSample(
        publicId,
        sampleContentPublicId,
        lockVersionRef.current,
        clientSessionId,
      )
      const nextDocument = documentFromDraft(draft)
      adoptServerDraft(draft, nextDocument, recordDocumentCommand(historyRef.current, before, nextDocument, 'Áp dụng nội dung mẫu'))
      return draft
    } catch (sampleError) {
      if (sampleError.response?.status === 409) setSavePhase('conflict')
      else setSavePhase('failed')
      setError(sampleError.response?.data || sampleError)
      return null
    }
  }, [adoptServerDraft, clientSessionId, flushPendingEdits, publicId, persistDraft, setSavePhase])

  const rename = useCallback(async (title) => {
    const nextCv = await renameCv(publicId, title)
    setCv(nextCv)
    return nextCv
  }, [publicId])

  const updateProfile = useCallback(async (changes) => {
    const nextCv = await updateCvProfile(publicId, changes)
    setCv(nextCv)
    return nextCv
  }, [publicId])

  const rememberAsset = useCallback((asset) => {
    if (!asset?.public_id) return
    setAssets((current) => ({ ...current, [asset.public_id]: asset }))
  }, [])

  return {
    cv,
    updateProfile,
    assets,
    document,
    phase,
    error,
    lastVersion,
    validationErrors,
    savedAt,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    updateDocument,
    registerPendingEdit,
    flushPendingEdits,
    undo,
    redo,
    retrySave,
    reloadDraft,
    saveDraft,
    saveVersion: () => commitVersion(false),
    publishVersion: () => commitVersion(true),
    switchTemplate,
    applySample,
    rename,
    rememberAsset,
  }
}
