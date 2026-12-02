import {
  createEmployerCompany,
  createEmployerCompanyUpdateRequest,
  prepareEmployerUpload,
  saveEmployerCompanyTradeNameWebsite,
  uploadEmployerCompanyDocument,
  uploadEmployerCompanyImage,
  uploadEmployerCompanyLogo,
} from '@/entities/account/employer-profile'
import { buildCompanyChanges, isSensitiveCompanyChange, normalizeCompanyValues } from './company-form'
import { documentsNeedingAction } from './company-documents'

const MEDIA_PURPOSE = 'employer_company_update'

/**
 * Tạo công ty mới, hoặc gửi yêu cầu cập nhật công ty đang liên kết, rồi tải tệp vào đó. Mọi tệp
 * được mở phiên tải lên trước khi ghi để lỗi tệp không để lại yêu cầu dở dang. `proof` là
 * `{ reason, proofType, files: { business_registration?, authorization_letter?, identity_document? } }`
 * khi đổi thông tin pháp lý.
 */
export async function saveCompany({ values, company, pendingRequest, uploads, proof }) {
  const normalized = normalizeCompanyValues(values)
  const isEdit = Boolean(company)
  const sensitive = isSensitiveCompanyChange(values, company)
  const documentPurpose = isEdit ? MEDIA_PURPOSE : 'employer_verification'
  const { logoFile, galleryFiles, galleryDeletionIds, tradeProof } = uploads
  const proofDocuments = sensitive && proof
    ? (proof.proofType === 'business_registration'
        ? [['business_registration', proof.files.business_registration]]
        : [['authorization_letter', proof.files.authorization_letter], ['identity_document', proof.files.identity_document]]
      ).filter(([, file]) => file)
    : []
  const tradeProofFile = tradeProof?.source_type === 'file' ? tradeProof.file : null

  const toPrepare = [
    logoFile && [logoFile, MEDIA_PURPOSE],
    ...galleryFiles.map((file) => [file, MEDIA_PURPOSE]),
    tradeProofFile && [tradeProofFile, documentPurpose],
    ...proofDocuments.map(([, file]) => [file, documentPurpose]),
  ].filter(Boolean)
  const sessions = new Map(await Promise.all(toPrepare.map(async ([file, purpose]) => [
    file,
    await prepareEmployerUpload(file, purpose, { onStateChange: uploads.setUploadState }),
  ])))

  let updateRequest = null
  if (isEdit) {
    const changes = buildCompanyChanges(normalized, company, { pendingChanges: pendingRequest?.changes })
    if (logoFile) changes.logo_pending = true
    if (galleryFiles.length) changes.gallery_pending = true
    if (galleryDeletionIds.length) changes.gallery_deletions = galleryDeletionIds
    if (Object.keys(changes).length) {
      updateRequest = await createEmployerCompanyUpdateRequest({
        changes,
        reason: sensitive ? proof?.reason || '' : '',
        proof_type: sensitive ? proof?.proofType || '' : '',
        ...(company.updated_at ? { base_company_updated_at: company.updated_at } : {}),
      })
    }
  } else {
    await createEmployerCompany({ ...normalized, logo_pending: Boolean(logoFile) })
  }

  const replacements = Object.fromEntries(documentsNeedingAction(pendingRequest).map((document) => [document.doc_type, document.public_id]))
  const target = (file, docType = '') => ({
    updateRequest: updateRequest?.public_id,
    uploadSession: sessions.get(file),
    replaceDocument: replacements[docType],
  })
  if (logoFile) await uploadEmployerCompanyLogo(logoFile, target(logoFile))
  for (const file of galleryFiles) await uploadEmployerCompanyImage(file, target(file))
  if (tradeProofFile) await uploadEmployerCompanyDocument('trade_name_proof', tradeProofFile, target(tradeProofFile, 'trade_name_proof'))
  if (tradeProof?.source_type === 'website') {
    await saveEmployerCompanyTradeNameWebsite(tradeProof.file_url, {
      updateRequest: updateRequest?.public_id,
      replaceDocument: replacements.trade_name_proof,
    })
  }
  if (updateRequest) {
    for (const [docType, file] of proofDocuments) await uploadEmployerCompanyDocument(docType, file, target(file, docType))
  }
}
