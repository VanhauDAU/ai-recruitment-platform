// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { documentsNeedingAction, retainedDocumentTypes, sensitiveProofError } from './company-documents'
import { isTradeNameRequired, normalizeCompanyValues, validateProofFile } from './company-form'

const REQUEST = {
  proof_type: 'authorization_and_id',
  documents: [
    { doc_type: 'authorization_letter', is_current: true, status: 'approved' },
    { doc_type: 'identity_document', is_current: true, status: 'changes_requested' },
    { doc_type: 'business_registration', is_current: false, status: 'rejected' },
  ],
}

describe('company documents', () => {
  it('splits current documents into returned and retained ones', () => {
    expect(documentsNeedingAction(REQUEST).map((item) => item.doc_type)).toEqual(['identity_document'])
    expect([...retainedDocumentTypes(REQUEST)]).toEqual(['authorization_letter'])
    expect(documentsNeedingAction(null)).toEqual([])
  })

  it('requires every proof file unless the same proof type keeps a valid upload', () => {
    expect(sensitiveProofError({ proofType: 'authorization_and_id', files: {}, request: REQUEST })).toMatch(/giấy ủy quyền/)
    expect(sensitiveProofError({ proofType: 'authorization_and_id', files: { identity_document: {} }, request: REQUEST })).toBe('')
    expect(sensitiveProofError({ proofType: 'business_registration', files: {}, request: REQUEST })).toMatch(/đăng ký doanh nghiệp/)
    expect(sensitiveProofError({ proofType: 'business_registration', files: { business_registration: {} }, request: null })).toBe('')
  })
})

describe('company form helpers', () => {
  it('asks for a legacy trade name only once the user touches it', () => {
    const company = { trade_name: '' }
    const values = { trade_name_same_as_registered: false }
    expect(isTradeNameRequired(values, { company })).toBe(false)
    expect(isTradeNameRequired(values, { company, touched: true })).toBe(true)
    expect(isTradeNameRequired(values, { company: null })).toBe(true)
    expect(isTradeNameRequired({ trade_name_same_as_registered: true }, { company: null })).toBe(false)
  })

  it('normalizes the payload and checks proof files', () => {
    expect(normalizeCompanyValues({ company_name: 'A', trade_name: 'B', trade_name_same_as_registered: true, has_no_website: true, website_url: 'x' }))
      .toMatchObject({ trade_name: 'A', website_url: '', employee_benefits: '' })
    expect(validateProofFile({ name: 'giay.pdf', size: 1024 })).toBe('')
    expect(validateProofFile({ name: 'giay.docx', size: 1024 })).not.toBe('')
    expect(validateProofFile({ name: 'giay.png', size: 6 * 1024 * 1024 })).not.toBe('')
  })
})
