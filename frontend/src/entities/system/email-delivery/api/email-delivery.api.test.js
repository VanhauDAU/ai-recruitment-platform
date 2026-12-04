// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import api from '@/shared/api/client'
import { getEmailDeliveryOverview } from './email-delivery.api'

vi.mock('@/shared/api/client', () => ({ default: { get: vi.fn() } }))

describe('email delivery API', () => {
  it('loads the admin overview and forwards the abort signal', async () => {
    const controller = new AbortController()
    api.get.mockResolvedValue({ data: { budget: 100 } })

    await expect(getEmailDeliveryOverview({ signal: controller.signal })).resolves.toEqual({ budget: 100 })

    expect(api.get).toHaveBeenCalledWith('/admin/site/email-deliveries/overview/', { signal: controller.signal })
  })
})
