import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { withQueryClient } from '@/test/render-with-query-client'
import CampaignReportExport from './CampaignReportExport'

const mocks = vi.hoisted(() => ({ downloadCampaignReport: vi.fn(), triggerBlobDownload: vi.fn(), toastError: vi.fn() }))
vi.mock('@/entities/campaign/campaign', () => ({ downloadCampaignReport: mocks.downloadCampaignReport }))
vi.mock('@/shared/lib/download-blob', () => ({ triggerBlobDownload: mocks.triggerBlobDownload }))
vi.mock('@/shared/lib/toast', () => ({ toast: { error: mocks.toastError } }))

const CAMPAIGN = { public_id: 'cp_1' }

async function choose(user, name) {
  render(withQueryClient(<CampaignReportExport campaign={CAMPAIGN} />))
  await user.click(screen.getByRole('button', { name: 'Xuất báo cáo' }))
  await user.click(await screen.findByRole('menuitem', { name: name }))
}

describe('CampaignReportExport', () => {
  beforeEach(() => vi.clearAllMocks())

  it('downloads the Excel report chosen from the menu', async () => {
    const blob = new Blob(['x'])
    mocks.downloadCampaignReport.mockResolvedValue(blob)
    await choose(userEvent.setup(), /Excel/)

    await waitFor(() => expect(mocks.triggerBlobDownload).toHaveBeenCalledWith(blob, 'bao-cao-cp_1.xlsx'))
    expect(mocks.downloadCampaignReport).toHaveBeenCalledWith('cp_1', 'xlsx')
  })

  it('shows the PDF-specific error when the PDF cannot be built', async () => {
    mocks.downloadCampaignReport.mockRejectedValue(new Error('failed'))
    await choose(userEvent.setup(), /PDF/)

    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledWith('Chưa tạo được PDF, hãy thử lại sau ít phút.'))
    expect(mocks.triggerBlobDownload).not.toHaveBeenCalled()
  })
})
