import { ensureBasicEditorDocument, getCv, getCvDraft } from '@/entities/cv/cv'

export function signature(document) {
  return JSON.stringify(document)
}

export function newEditorSessionId() {
  return globalThis.crypto?.randomUUID?.() || `cv-editor-${Date.now()}`
}

export function documentFromDraft(draft) {
  return {
    schema_version: draft.schema_version,
    content_json: draft.content_json,
    layout_json: draft.layout_json,
    style_json: draft.style_json,
  }
}

export async function loadEditorDraft(publicId) {
  const [cv, draft] = await Promise.all([getCv(publicId), getCvDraft(publicId)])
  const rawDocument = documentFromDraft(draft)
  const document = ensureBasicEditorDocument(rawDocument)
  const documentSignature = signature(document)
  const savedSignature = signature(rawDocument)
  return { cv, draft, document, documentSignature, savedSignature, needsNormalizationSync: documentSignature !== savedSignature }
}
