import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import CampaignChannelsPanel from './CampaignChannelsPanel'

vi.mock('@/features/employer/campaign/manage-campaign-channels', () => ({
  CampaignChannelsList: ({ campaign }) => <p>Danh sách kênh của {campaign.public_id}</p>,
  ChannelReport: ({ campaignId }) => <p>Bảng nguồn của {campaignId}</p>,
}))

describe('CampaignChannelsPanel', () => {
  it('shows the channel list and the source comparison for the campaign', () => {
    render(<CampaignChannelsPanel campaign={{ public_id: 'camp_1' }} />)

    expect(screen.getByText('Danh sách kênh của camp_1')).toBeInTheDocument()
    expect(screen.getByText('Bảng nguồn của camp_1')).toBeInTheDocument()
  })
})
