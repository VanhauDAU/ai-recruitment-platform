// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { updateAdminSettings } from './manage-site-settings.api'

const mocks = vi.hoisted(() => ({
  patch: vi.fn(),
}))

vi.mock('@/shared/api/client', () => ({
  default: { patch: mocks.patch },
}))

// Cấu hình công khai được làm mới ở trang quản trị qua `useSiteSettings().retry()` (react-query).
describe('manage site settings API', () => {
  beforeEach(() => {
    mocks.patch.mockReset()
  })

  it('sends the updated values as JSON when there are no files', async () => {
    const response = {
      updated: ['brand_primary_color'],
      values: { brand_primary_color: '#7c3aed' },
    }
    mocks.patch.mockResolvedValue({ data: response })

    await expect(updateAdminSettings({ brand_primary_color: '#7c3aed' })).resolves.toEqual(response)

    expect(mocks.patch).toHaveBeenCalledWith('/admin/site/settings/', {
      values: { brand_primary_color: '#7c3aed' },
    })
  })

  it('propagates a failed update', async () => {
    mocks.patch.mockRejectedValue(new Error('Update failed'))

    await expect(updateAdminSettings({ brand_primary_color: '#7c3aed' })).rejects.toThrow('Update failed')
  })
})
