// Chuyển đổi giữa bản nháp máy chủ và tài liệu trình sửa CV (hàm thuần + lần tải đầu).
import { ensureBasicEditorDocument, getCv, getCvDraft } from '@/entities/cv/cv'

// Chữ ký nội dung để so "đã lưu chưa" và bỏ qua thay đổi không làm khác tài liệu.
export function signature(document) {
  return JSON.stringify(document)
}

export function newEditorSessionId() {
  return globalThis.crypto?.randomUUID?.() || `cv-editor-${Date.now()}`
}

// Bản nháp máy chủ trả về → tài liệu editor (bỏ khóa phiên bản, asset, thời điểm).
export function documentFromDraft(draft) {
  return {
    schema_version: draft.schema_version,
    content_json: draft.content_json,
    layout_json: draft.layout_json,
    style_json: draft.style_json,
  }
}

// Tải CV + bản nháp. Bản nháp cũ thiếu cấu trúc cơ bản được chuẩn hóa; khi đó chữ ký
// "đã lưu" vẫn là bản gốc để editor đồng bộ bản chuẩn hóa lên máy chủ một lần.
export async function loadEditorDraft(publicId) {
  const [cv, draft] = await Promise.all([getCv(publicId), getCvDraft(publicId)])
  const rawDocument = documentFromDraft(draft)
  const document = ensureBasicEditorDocument(rawDocument)
  const documentSignature = signature(document)
  const savedSignature = signature(rawDocument)
  return { cv, draft, document, documentSignature, savedSignature, needsNormalizationSync: documentSignature !== savedSignature }
}
