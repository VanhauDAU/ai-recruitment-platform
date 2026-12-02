// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { applyServerErrors } from './forms'

function fakeForm() {
  return { setError: vi.fn() }
}

describe('applyServerErrors', () => {
  it('maps DRF field and nested errors onto form paths', () => {
    const form = fakeForm()
    const error = {
      response: {
        data: {
          title: ['Bắt buộc'],
          detail: 'Bỏ qua',
          work_areas: [{ city: ['Chọn tỉnh'] }, null],
          company: { tax_code: ['Sai mã số thuế'] },
        },
      },
    }
    expect(applyServerErrors(form, error)).toEqual(['title', 'work_areas.0.city', 'company.tax_code'])
    expect(form.setError).toHaveBeenCalledWith('title', { type: 'server', message: 'Bắt buộc' }, { shouldFocus: true })
    expect(form.setError).toHaveBeenCalledWith('work_areas.0.city', { type: 'server', message: 'Chọn tỉnh' }, { shouldFocus: false })
  })

  it('respects aliases and the allowed field list', () => {
    const form = fakeForm()
    const error = { response: { data: { company_name: ['Trùng tên'], phone: ['Sai'] } } }
    expect(applyServerErrors(form, error, { aliases: { company_name: 'name' }, fields: ['name'] })).toEqual(['name'])
  })

  it('ignores responses without field errors', () => {
    expect(applyServerErrors(fakeForm(), { response: { data: ['lỗi'] } })).toEqual([])
    expect(applyServerErrors(fakeForm(), new Error('network'))).toEqual([])
  })
})
