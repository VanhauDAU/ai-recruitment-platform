import {
  prepareEmployerUpload,
  uploadEmployerBusinessDocument,
  uploadEmployerCompanyDocument,
} from '@/entities/account/employer-profile'

export function savedDocumentsFromResponse(response) {
  return (Array.isArray(response) ? response : [response]).filter(Boolean)
}

export function replaceCachedDocuments(cachedDocuments, savedDocuments, selectedMethod) {
  const savedIds = new Set(savedDocuments.map((document) => document.id))
  const savedTypes = new Set(selectedMethod
    ? ['business_registration', 'authorization_letter', 'identity_document']
    : savedDocuments.map((document) => document.doc_type))
  const currentDocuments = Array.isArray(cachedDocuments) ? cachedDocuments : []

  return [
    ...savedDocuments,
    ...currentDocuments.filter(
      (document) => document.update_request || (
        !savedIds.has(document.id) && !savedTypes.has(document.doc_type)
      ),
    ),
  ]
}

export function currentDocumentSet(documents) {
  const verificationDocuments = documents.filter(
    (document) => !document.update_request && document.is_current !== false,
  )
  const business = verificationDocuments.filter(
    (document) => document.doc_type === 'business_registration',
  )
  if (business.length) {
    return { method: 'business_registration', documents: business.slice(0, 1) }
  }

  const authorization = verificationDocuments.filter(
    (document) => document.doc_type === 'authorization_letter',
  )
  const identity = verificationDocuments.filter(
    (document) => document.doc_type === 'identity_document',
  )
  return authorization.length && identity.length
    ? { method: 'authorization_and_id', documents: [...authorization, ...identity] }
    : { method: null, documents: [] }
}

export function documentStatus(documents) {
  if (!documents.length) return null
  if (documents.some((document) => document.status === 'rejected')) return 'rejected'
  if (documents.some((document) => document.status === 'changes_requested')) {
    return 'changes_requested'
  }
  if (documents.some((document) => document.status === 'pending')) return 'pending'
  return 'approved'
}

export async function uploadDocumentSet(docType, files, verificationMethod, options = {}) {
  const savedDocuments = []
  for (const [index, file] of files.entries()) {
    const documentOptions = {
      onUploadStateChange: options.onUploadStateChange,
      uploadSession: options.uploadSessions?.get(file),
    }
    if (index === 0 && verificationMethod) {
      documentOptions.verificationMethod = verificationMethod
    }
    if (index > 0) documentOptions.append = true
    const savedDocument = Object.values(documentOptions).some(Boolean)
      ? await uploadEmployerCompanyDocument(docType, file, documentOptions)
      : await uploadEmployerCompanyDocument(docType, file)
    savedDocuments.push(savedDocument)
  }
  return savedDocuments
}

const idsOf = (documents) => new Set(documents.flatMap((document) => [document.id, document.public_id].filter(Boolean)))

/**
 * Gửi bộ giấy tờ đã chọn. `replacements` (thay từng tệp bị yêu cầu bổ sung) và
 * `preserveExisting` (sửa trong cùng phương thức) giữ các tệp còn lại; ngược lại thay cả bộ.
 */
export async function submitBusinessDocuments({
  selectedMethod,
  businessFile,
  authorizationFiles,
  identityFiles,
  replacements,
  preserveExisting,
  onUploadStateChange,
}) {
  const keepOthers = preserveExisting || replacements.length > 0
  const filesToPrepare = keepOthers
    ? [...replacements.map(({ file }) => file), ...identityFiles]
    : selectedMethod === 'business_registration'
      ? [businessFile]
      : [...authorizationFiles, ...identityFiles]
  const uploadSessions = new Map(await Promise.all(
    filesToPrepare.filter(Boolean).map(async (file) => [
      file,
      await prepareEmployerUpload(file, 'employer_verification', { onStateChange: onUploadStateChange }),
    ]),
  ))
  if (keepOthers) {
    const saved = []
    for (const { document, file } of replacements) {
      saved.push(document.doc_type === 'business_registration'
        ? await uploadEmployerBusinessDocument(file, {
          replaceDocument: document.public_id,
          uploadSession: uploadSessions.get(file),
        })
        : await uploadEmployerCompanyDocument(document.doc_type, file, {
          replaceDocument: document.public_id,
          verificationMethod: selectedMethod,
          uploadSession: uploadSessions.get(file),
        }))
    }
    for (const file of identityFiles) {
      saved.push(await uploadEmployerCompanyDocument('identity_document', file, {
        append: true,
        uploadSession: uploadSessions.get(file),
      }))
    }
    return saved
  }
  if (selectedMethod === 'business_registration') {
    return uploadEmployerBusinessDocument(businessFile, { uploadSession: uploadSessions.get(businessFile) })
  }
  return [
    ...await uploadDocumentSet('authorization_letter', authorizationFiles, undefined, { uploadSessions }),
    ...await uploadDocumentSet('identity_document', identityFiles, 'authorization_and_id', { uploadSessions }),
  ]
}

/** Danh sách giấy tờ trong cache sau khi gửi: tệp mới thay tệp cũ hoặc thay cả bộ. */
export function mergeSubmittedDocuments(cachedDocuments, uploadedDocuments, { selectedMethod, replacements, preserveExisting }) {
  if (!preserveExisting) return replaceCachedDocuments(cachedDocuments, uploadedDocuments, selectedMethod)
  const replacedIds = idsOf(replacements.map(({ document }) => document))
  const uploadedIds = idsOf(uploadedDocuments)
  return [
    ...uploadedDocuments,
    ...(Array.isArray(cachedDocuments) ? cachedDocuments : []).filter((document) => (
      ![document.id, document.public_id].some((id) => replacedIds.has(id) || uploadedIds.has(id))
    )),
  ]
}
