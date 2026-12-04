import { m } from '@/shared/config/i18n'

const DOCUMENT_LABELS = {
  business_registration: m.employer_company_doc_business_registration(),
  trade_name_proof: m.employer_company_doc_trade_name_proof(),
  authorization_letter: m.employer_company_doc_authorization_letter(),
  identity_document: m.employer_company_doc_identity_document(),
}

const NEEDS_ACTION = new Set(['changes_requested', 'rejected'])

export const documentLabel = (document) => document.doc_type_label || DOCUMENT_LABELS[document.doc_type] || document.doc_type

export function documentsNeedingAction(request) {
  return (request?.documents || []).filter((document) => document.is_current && NEEDS_ACTION.has(document.status))
}

export function retainedDocumentTypes(request) {
  return new Set((request?.documents || [])
    .filter((document) => document.is_current && !NEEDS_ACTION.has(document.status))
    .map((document) => document.doc_type))
}

export function sensitiveProofError({ proofType, files, request }) {
  const retained = proofType === request?.proof_type ? retainedDocumentTypes(request) : new Set()
  const has = (type) => Boolean(files[type]) || retained.has(type)
  if (proofType === 'business_registration' && !has('business_registration')) {
    return m.employer_company_form_business_proof_required()
  }
  if (proofType === 'authorization_and_id' && !(has('authorization_letter') && has('identity_document'))) {
    return m.employer_company_form_authorization_proof_required()
  }
  return ''
}
